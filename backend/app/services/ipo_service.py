import httpx
import logging
import re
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
        gmp_ipos = await _fetch_gmp_from_investorgain()
        if gmp_ipos:
            _merge_gmp_data(all_ipos, gmp_ipos)
    except Exception as e:
        logger.warning(f"InvestorGain GMP fetch failed: {e}")

    seen_names: set[str] = set()
    unique = []
    for ipo in all_ipos:
        name_key = _normalize_name(ipo["name"])
        if name_key not in seen_names:
            seen_names.add(name_key)
            unique.append(ipo)

    _cache["ipos"] = unique
    return unique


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

    # Group items by company to get per-category subscription data
    companies: dict[str, dict] = {}
    for item in items:
        name = item.get("companyName", item.get("symbol", "Unknown"))
        category = item.get("category", "").strip()
        sub_times = _safe_float(item.get("noOfTime", 0))
        sub_times_cons = _safe_float(item.get("noOfTotalMeantcons", 0))

        if name not in companies:
            issue_price = item.get("issuePrice", "")
            price_band = _parse_nse_price(issue_price)

            companies[name] = {
                "name": name,
                "symbol": item.get("symbol", ""),
                "status": "open" if item.get("status") == "Active" else _determine_ipo_status(item),
                "type": "sme" if item.get("series") == "SME" or "sme" in name.lower() else "mainboard",
                "priceBand": price_band,
                "lotSize": 0,
                "openDate": item.get("issueStartDate", ""),
                "closeDate": item.get("issueEndDate", ""),
                "listingDate": item.get("listingDate"),
                "issueSize": str(item.get("issueSize", "")) if item.get("issueSize") else None,
                "issueType": item.get("issueType", ""),
                "subscriptions": {},
            }

        cat_lower = category.lower()
        if sub_times_cons > 0:
            sub_val = sub_times_cons
        elif sub_times > 0:
            sub_val = sub_times
        else:
            sub_val = 0

        if "total" in cat_lower:
            companies[name]["subscriptions"]["total"] = sub_val
        elif "retail" in cat_lower or "rii" in cat_lower:
            companies[name]["subscriptions"]["retail"] = sub_val
        elif "nii" in cat_lower or "hni" in cat_lower:
            companies[name]["subscriptions"]["nii"] = sub_val
        elif "qib" in cat_lower:
            companies[name]["subscriptions"]["qib"] = sub_val

    results = []
    for name, co in companies.items():
        entry = {
            "name": co["name"],
            "status": co["status"],
            "type": co["type"],
            "priceBand": co["priceBand"],
            "lotSize": co["lotSize"],
            "openDate": co["openDate"],
            "closeDate": co["closeDate"],
            "listingDate": co["listingDate"],
            "issueSize": co["issueSize"],
        }
        subs = co["subscriptions"]
        if subs.get("total", 0) > 0:
            entry["subscriptionTotal"] = subs["total"]
        if subs.get("retail", 0) > 0:
            entry["subscriptionRetail"] = subs["retail"]
        if subs.get("nii", 0) > 0:
            entry["subscriptionNII"] = subs["nii"]
        if subs.get("qib", 0) > 0:
            entry["subscriptionQIB"] = subs["qib"]
        results.append(entry)
    return results


async def _fetch_gmp_from_investorgain() -> list[dict]:
    url = "https://www.investorgain.com/report/live-ipo-gmp/331/"
    try:
        async with httpx.AsyncClient(
            headers=BROWSER_HEADERS,
            timeout=15.0,
            follow_redirects=True,
        ) as client:
            resp = await client.get(url)
            if resp.status_code != 200:
                logger.info(f"InvestorGain returned {resp.status_code}")
                return []
    except Exception as e:
        logger.warning(f"InvestorGain request failed: {e}")
        return []

    soup = BeautifulSoup(resp.text, "html.parser")
    table = soup.find("table")
    if not table:
        logger.info("No table found on InvestorGain")
        return []

    header_row = table.find("tr")
    col_names = []
    if header_row:
        col_names = [th.get_text(strip=True).lower() for th in header_row.find_all(["th", "td"])]

    gmp_col = -1
    price_col = -1
    lot_col = -1
    size_col = -1
    open_col = -1
    for i, cn in enumerate(col_names):
        if "gmp" in cn:
            gmp_col = i
        elif "price" in cn and "listing" not in cn:
            price_col = i
        elif "lot" in cn:
            lot_col = i
        elif "size" in cn:
            size_col = i
        elif "open" in cn:
            open_col = i

    results = []
    for row in table.find_all("tr")[1:40]:
        cols = row.find_all("td")
        if len(cols) < 2:
            continue
        try:
            raw_name = cols[0].get_text(strip=True)
            if not raw_name or raw_name.lower() in ("total", ""):
                continue

            # Clean name: remove trailing status codes and exchange markers
            # e.g. "Social Worth TechnologiesIPOCT" -> "Social Worth Technologies"
            # e.g. "Apar AdvertisersBSE SMEU" -> "Apar Advertisers"
            # e.g. "OYOIPOO" -> "OYO"
            name = re.sub(r'IPO[A-Z]*\s*$', '', raw_name).strip()
            name = re.sub(r'(BSE\s*SME|NSE\s*SME|SME)\s*[A-Z]*\s*$', '', name).strip()
            if not name or len(name) < 2:
                name = raw_name

            # Parse GMP: format is "₹203(-%)203 ↓ / 203 ↑" — extract first number
            gmp_text = cols[gmp_col].get_text(strip=True) if 0 <= gmp_col < len(cols) else ""
            gmp_val = _parse_investorgain_gmp(gmp_text)

            price_text = cols[price_col].get_text(strip=True) if 0 <= price_col < len(cols) else ""
            lot_text = cols[lot_col].get_text(strip=True) if 0 <= lot_col < len(cols) else ""
            size_text = cols[size_col].get_text(strip=True) if 0 <= size_col < len(cols) else ""
            open_text = cols[open_col].get_text(strip=True) if 0 <= open_col < len(cols) else ""

            entry: dict = {"name": name}
            if gmp_val is not None:
                entry["gmp"] = gmp_val
            if lot_text:
                lv = _safe_int(lot_text)
                if lv > 0:
                    entry["lotSize"] = lv
            if price_text and price_text != "0":
                cleaned_price = price_text.replace(",", "").strip()
                if cleaned_price and cleaned_price != "0":
                    entry["priceBand"] = f"₹{cleaned_price}" if not cleaned_price.startswith("₹") else cleaned_price
            if size_text:
                entry["issueSize"] = size_text
            if open_text:
                entry["openDate"] = open_text

            results.append(entry)
        except Exception as e:
            logger.debug(f"Skipping GMP row: {e}")
    return results


def _normalize_name(name: str) -> str:
    """Normalize IPO name for fuzzy matching."""
    n = name.lower()
    # Remove common suffixes
    for suffix in ["limited", "ltd", "pvt", "private", "technologies", "tech"]:
        n = re.sub(rf'\b{suffix}\b', '', n)
    return re.sub(r'[^a-z0-9]', '', n)[:20]


def _merge_gmp_data(ipos: list[dict], gmp_ipos: list[dict]) -> None:
    gmp_map: dict[str, dict] = {}
    for gi in gmp_ipos:
        key = _normalize_name(gi["name"])
        gmp_map[key] = gi

    matched_keys: set[str] = set()
    for ipo in ipos:
        name_key = _normalize_name(ipo["name"])
        for gmp_key, gmp_entry in gmp_map.items():
            if gmp_key in name_key or name_key in gmp_key:
                if "gmp" in gmp_entry and ipo.get("gmp") is None:
                    ipo["gmp"] = gmp_entry["gmp"]
                    ipo["gmpUpdatedAt"] = "InvestorGain (unofficial)"
                if gmp_entry.get("lotSize", 0) > 0 and ipo.get("lotSize", 0) == 0:
                    ipo["lotSize"] = gmp_entry["lotSize"]
                if gmp_entry.get("priceBand") and ipo.get("priceBand") in ("N/A", ""):
                    ipo["priceBand"] = gmp_entry["priceBand"]
                matched_keys.add(gmp_key)
                break

    for gmp_key, gmp_entry in gmp_map.items():
        if gmp_key in matched_keys:
            continue
        entry: dict = {
            "name": gmp_entry["name"],
            "status": "upcoming",
            "type": "mainboard",
            "priceBand": gmp_entry.get("priceBand", "N/A"),
            "lotSize": gmp_entry.get("lotSize", 0),
            "openDate": "",
            "closeDate": "",
        }
        if "gmp" in gmp_entry:
            entry["gmp"] = gmp_entry["gmp"]
            entry["gmpUpdatedAt"] = "InvestorGain (unofficial)"
        ipos.append(entry)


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
    """Parse GMP from InvestorGain format: '₹203(-%)203 ↓ / 203 ↑' or '₹--(-%)'"""
    if not text:
        return None
    cleaned = text.replace("₹", "").strip()
    if cleaned.startswith("--") or cleaned.startswith("-("):
        return None
    # Extract first number before any parenthesis or special chars
    match = re.match(r'[-+]?\d+\.?\d*', cleaned)
    if match:
        val = float(match.group())
        return val
    return None


def _parse_gmp(text: str) -> float | None:
    if not text:
        return None
    cleaned = text.replace("₹", "").replace(",", "").replace("+", "").strip()
    cleaned = re.sub(r'\(.*?\)', '', cleaned).strip()
    if cleaned in ("-", "N/A", "", "0", "NA", "--", "nil"):
        return None
    try:
        return float(cleaned)
    except ValueError:
        match = re.search(r'[-+]?\d+\.?\d*', cleaned)
        if match:
            return float(match.group())
        return None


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


def _determine_ipo_status(item: dict) -> str:
    if item.get("listingDate"):
        return "listed"
    if item.get("status") == "Active":
        return "open"
    return "upcoming"
