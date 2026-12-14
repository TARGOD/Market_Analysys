import httpx
import logging
import re
from datetime import datetime, date
from cachetools import TTLCache
from bs4 import BeautifulSoup

logger = logging.getLogger(__name__)

_cache: TTLCache = TTLCache(maxsize=10, ttl=600)

BROWSER_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9,hi;q=0.8",
    "Accept-Encoding": "gzip, deflate, br",
}


async def fetch_ipos() -> list[dict]:
    if "ipos" in _cache:
        return _cache["ipos"]

    all_ipos = []

    try:
        ipos = await _fetch_from_nse()
        all_ipos.extend(ipos)
    except Exception as e:
        logger.warning(f"NSE IPO fetch failed: {e}")

    try:
        ig_ipos = await _fetch_from_investorgain()
        if ig_ipos:
            _merge_investorgain(all_ipos, ig_ipos)
    except Exception as e:
        logger.warning(f"InvestorGain fetch failed: {e}")

    # Deduplicate by normalized name
    seen: set[str] = set()
    unique = []
    for ipo in all_ipos:
        key = _normalize_name(ipo["name"])
        if key not in seen:
            seen.add(key)
            unique.append(ipo)

    # Sort: open first, then closing_soon, upcoming, listed last
    status_order = {"open": 0, "closing_soon": 1, "upcoming": 2, "listed": 3, "closed": 4}
    unique.sort(key=lambda x: status_order.get(x.get("status", "upcoming"), 5))

    _cache["ipos"] = unique
    return unique


# ---------------------------------------------------------------------------
# NSE fetch
# ---------------------------------------------------------------------------
async def _fetch_from_nse() -> list[dict]:
    headers = {
        "User-Agent": BROWSER_HEADERS["User-Agent"],
        "Accept": "application/json",
        "Referer": "https://www.nseindia.com/market-data/all-upcoming-issues-ipo",
    }
    async with httpx.AsyncClient(headers=headers, timeout=15.0, follow_redirects=True) as client:
        await client.get("https://www.nseindia.com")
        resp = await client.get("https://www.nseindia.com/api/ipo-current-issue")
        resp.raise_for_status()
        raw = resp.json()

    items = raw if isinstance(raw, list) else raw.get("data", [])

    # Group by company to aggregate per-category subscription data
    companies: dict[str, dict] = {}
    for item in items:
        name = item.get("companyName", item.get("symbol", "Unknown"))
        category = item.get("category", "").strip()
        sub_times = _safe_float(item.get("noOfTime", 0))
        sub_times_cons = _safe_float(item.get("noOfTotalMeantcons", 0))
        sub_val = sub_times_cons if sub_times_cons > 0 else sub_times

        if name not in companies:
            issue_price = item.get("issuePrice", "")
            price_band = _parse_nse_price(issue_price)
            is_sme = item.get("series") == "SME" or "sme" in name.lower()

            companies[name] = {
                "name": name,
                "symbol": item.get("symbol", ""),
                "status": "open" if item.get("status") == "Active" else _status_from_nse(item),
                "type": "sme" if is_sme else "mainboard",
                "priceBand": price_band,
                "lotSize": 0,
                "openDate": item.get("issueStartDate", ""),
                "closeDate": item.get("issueEndDate", ""),
                "listingDate": item.get("listingDate"),
                "issueSize": str(item.get("issueSize", "")) if item.get("issueSize") else None,
                "issueType": item.get("issueType", ""),
                "subs": {},
            }

        cat_lower = category.lower()
        if "total" in cat_lower:
            companies[name]["subs"]["total"] = sub_val
        elif "retail" in cat_lower or "rii" in cat_lower:
            companies[name]["subs"]["retail"] = sub_val
        elif "nii" in cat_lower or "hni" in cat_lower:
            companies[name]["subs"]["nii"] = sub_val
        elif "qib" in cat_lower:
            companies[name]["subs"]["qib"] = sub_val

    results = []
    for co in companies.values():
        entry: dict = {k: co[k] for k in
                       ("name", "status", "type", "priceBand", "lotSize",
                        "openDate", "closeDate", "listingDate", "issueSize")}
        s = co["subs"]
        if s.get("total", 0) > 0:
            entry["subscriptionTotal"] = s["total"]
        if s.get("retail", 0) > 0:
            entry["subscriptionRetail"] = s["retail"]
        if s.get("nii", 0) > 0:
            entry["subscriptionNII"] = s["nii"]
        if s.get("qib", 0) > 0:
            entry["subscriptionQIB"] = s["qib"]
        results.append(entry)
    return results


# ---------------------------------------------------------------------------
# InvestorGain fetch — GMP, lot, dates, subscription, issue size
# ---------------------------------------------------------------------------
async def _fetch_from_investorgain() -> list[dict]:
    url = "https://www.investorgain.com/report/live-ipo-gmp/331/"
    try:
        async with httpx.AsyncClient(
            headers=BROWSER_HEADERS, timeout=15.0, follow_redirects=True,
        ) as client:
            resp = await client.get(url)
            if resp.status_code != 200:
                logger.info(f"InvestorGain HTTP {resp.status_code}")
                return []
    except Exception as e:
        logger.warning(f"InvestorGain request failed: {e}")
        return []

    soup = BeautifulSoup(resp.text, "html.parser")
    table = soup.find("table")
    if not table:
        return []

    # Discover column indices from header row
    header_row = table.find("tr")
    col_names = [th.get_text(strip=True).lower()
                 for th in header_row.find_all(["th", "td"])] if header_row else []

    ci: dict[str, int] = {}
    for i, cn in enumerate(col_names):
        if "gmp" in cn and "gmp" not in ci:
            ci["gmp"] = i
        elif "sub" in cn and "sub" not in ci:
            ci["sub"] = i
        elif "price" in cn and "listing" not in cn and "price" not in ci:
            ci["price"] = i
        elif "size" in cn and "size" not in ci:
            ci["size"] = i
        elif "lot" in cn and "lot" not in ci:
            ci["lot"] = i
        elif cn.startswith("open") and "open" not in ci:
            ci["open"] = i
        elif cn.startswith("close") and "close" not in ci:
            ci["close"] = i
        elif cn.startswith("listing") and "listing" not in ci:
            ci["listing"] = i

    today = date.today()
    results = []
    for row in table.find_all("tr")[1:50]:
        cols = row.find_all("td")
        if len(cols) < 5:
            continue
        try:
            # Use link text for clean name, fall back to cell text
            link = cols[0].find("a")
            name = link.get_text(strip=True) if link else cols[0].get_text(strip=True)
            if not name or name.lower() in ("total", ""):
                continue

            def _col(key: str) -> str:
                idx = ci.get(key, -1)
                return cols[idx].get_text(strip=True) if 0 <= idx < len(cols) else ""

            # GMP
            gmp_val = _parse_investorgain_gmp(_col("gmp"))

            # Price
            price_raw = _col("price")
            price_band = "N/A"
            if price_raw and price_raw not in ("0", ""):
                price_band = f"₹{price_raw.replace(',', '').strip()}"

            # Lot size
            lot = _safe_int(_col("lot"))

            # Issue size
            issue_size = _col("size")

            # Subscription
            sub_raw = _col("sub")
            sub_val = _parse_subscription(sub_raw)

            # Dates — may contain "GMP: XX" noise, e.g. "10-DecGMP: 83"
            open_date_str = _clean_date(_col("open"))
            close_date_str = _clean_date(_col("close"))
            listing_date_str = _clean_date(_col("listing"))

            # Determine status from dates
            open_d = _parse_short_date(open_date_str, today.year)
            close_d = _parse_short_date(close_date_str, today.year)
            listing_d = _parse_short_date(listing_date_str, today.year)

            status = _determine_status_from_dates(today, open_d, close_d, listing_d)

            entry: dict = {
                "name": name,
                "status": status,
                "type": "sme" if "sme" in cols[0].get_text(strip=True).lower() else "mainboard",
                "priceBand": price_band,
                "lotSize": lot,
                "openDate": open_date_str,
                "closeDate": close_date_str,
            }
            if listing_date_str:
                entry["listingDate"] = listing_date_str
            if gmp_val is not None:
                entry["gmp"] = gmp_val
                entry["gmpUpdatedAt"] = "InvestorGain (unofficial)"
            if issue_size:
                entry["issueSize"] = issue_size
            if sub_val is not None and sub_val > 0:
                entry["subscriptionTotal"] = sub_val

            results.append(entry)
        except Exception as e:
            logger.debug(f"Skipping InvestorGain row: {e}")
    return results


# ---------------------------------------------------------------------------
# Merge InvestorGain data into the NSE list
# ---------------------------------------------------------------------------
def _merge_investorgain(nse_ipos: list[dict], ig_ipos: list[dict]) -> None:
    ig_map: dict[str, dict] = {}
    for gi in ig_ipos:
        key = _normalize_name(gi["name"])
        ig_map[key] = gi

    matched: set[str] = set()
    for ipo in nse_ipos:
        name_key = _normalize_name(ipo["name"])
        for ig_key, ig in ig_map.items():
            if ig_key in name_key or name_key in ig_key:
                # Merge missing fields from InvestorGain
                if ig.get("gmp") is not None and ipo.get("gmp") is None:
                    ipo["gmp"] = ig["gmp"]
                    ipo["gmpUpdatedAt"] = ig.get("gmpUpdatedAt", "InvestorGain (unofficial)")
                if ig.get("lotSize", 0) > 0 and ipo.get("lotSize", 0) == 0:
                    ipo["lotSize"] = ig["lotSize"]
                if ig.get("priceBand", "N/A") != "N/A" and ipo.get("priceBand") == "N/A":
                    ipo["priceBand"] = ig["priceBand"]
                if ig.get("subscriptionTotal") and not ipo.get("subscriptionTotal"):
                    ipo["subscriptionTotal"] = ig["subscriptionTotal"]
                if ig.get("issueSize") and not ipo.get("issueSize"):
                    ipo["issueSize"] = ig["issueSize"]
                if ig.get("listingDate") and not ipo.get("listingDate"):
                    ipo["listingDate"] = ig["listingDate"]
                matched.add(ig_key)
                break

    # Add unmatched InvestorGain entries (upcoming or recently listed)
    for ig_key, ig in ig_map.items():
        if ig_key not in matched:
            nse_ipos.append(ig)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
_ALIASES = {
    "oyo": "oravelstays",
    "oyorooms": "oravelstays",
}


def _normalize_name(name: str) -> str:
    n = name.lower()
    for suffix in ("limited", "ltd", "pvt", "private", "technologies", "tech",
                    "india", "corporation", "enterprises"):
        n = re.sub(rf'\b{suffix}\b', '', n)
    key = re.sub(r'[^a-z0-9]', '', n)[:20]
    return _ALIASES.get(key, key)


def _clean_date(text: str) -> str:
    """Remove GMP noise from date strings like '10-DecGMP: 83'."""
    if not text:
        return ""
    cleaned = re.sub(r'GMP:?\s*[-+]?\d*\.?\d*', '', text).strip()
    cleaned = re.sub(r'[↑↓]', '', cleaned).strip()
    return cleaned


def _parse_short_date(text: str, year: int) -> date | None:
    """Parse '18-Dec' or '18-Dec-2026' into a date object."""
    if not text or text == "-":
        return None
    text = text.strip().rstrip(".")
    for fmt in ("%d-%b-%Y", "%d-%b", "%d-%B-%Y", "%d-%B"):
        try:
            dt = datetime.strptime(text, fmt)
            if dt.year == 1900:
                dt = dt.replace(year=year)
            return dt.date()
        except ValueError:
            continue
    return None


def _determine_status_from_dates(
    today: date,
    open_d: date | None,
    close_d: date | None,
    listing_d: date | None,
) -> str:
    if listing_d and listing_d <= today:
        return "listed"
    if close_d and today > close_d:
        if listing_d:
            return "listed" if listing_d <= today else "closed"
        return "closed"
    if open_d and close_d and open_d <= today <= close_d:
        if close_d == today:
            return "closing_soon"
        return "open"
    if open_d and open_d > today:
        return "upcoming"
    return "upcoming"


def _parse_nse_price(price_str: str) -> str:
    if not price_str:
        return "N/A"
    cleaned = price_str.replace("Rs.", "₹").replace("Rs", "₹").strip()
    if "to" in cleaned:
        parts = cleaned.split("to")
        low = parts[0].strip()
        high = parts[1].strip()
        if not low.startswith("₹"):
            low = f"₹{low}"
        if not high.startswith("₹"):
            high = f"₹{high}"
        return f"{low} - {high}"
    if not cleaned.startswith("₹"):
        cleaned = f"₹{cleaned}"
    return cleaned


def _parse_investorgain_gmp(text: str) -> float | None:
    if not text:
        return None
    cleaned = text.replace("₹", "").strip()
    if cleaned.startswith("--") or cleaned.startswith("-("):
        return None
    match = re.match(r'[-+]?\d+\.?\d*', cleaned)
    if match:
        return float(match.group())
    return None


def _parse_subscription(text: str) -> float | None:
    if not text or text.strip() in ("-", "", "N/A"):
        return None
    cleaned = text.replace("x", "").replace(",", "").strip()
    try:
        return float(cleaned)
    except ValueError:
        match = re.search(r'\d+\.?\d*', cleaned)
        return float(match.group()) if match else None


def _safe_int(val) -> int:
    if isinstance(val, int):
        return val
    s = str(val).replace(",", "").strip()
    digits = "".join(filter(str.isdigit, s))
    return int(digits) if digits else 0


def _safe_float(val) -> float:
    try:
        return float(val)
    except (ValueError, TypeError):
        return 0.0


def _status_from_nse(item: dict) -> str:
    if item.get("listingDate"):
        return "listed"
    if item.get("status") == "Active":
        return "open"
    return "upcoming"
