import httpx
import logging
from cachetools import TTLCache
from bs4 import BeautifulSoup

logger = logging.getLogger(__name__)

_cache: TTLCache = TTLCache(maxsize=10, ttl=600)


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
        ipos = await _fetch_from_chittorgarh()
        all_ipos.extend(ipos)
    except Exception as e:
        logger.warning(f"Chittorgarh IPO fetch failed: {e}")

    seen_names: set[str] = set()
    unique = []
    for ipo in all_ipos:
        name_key = ipo["name"].lower().replace(" ", "")[:20]
        if name_key not in seen_names:
            seen_names.add(name_key)
            unique.append(ipo)

    _cache["ipos"] = unique
    return unique


async def _fetch_from_nse() -> list[dict]:
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept": "application/json",
        "Referer": "https://www.nseindia.com/",
    }
    async with httpx.AsyncClient(headers=headers, timeout=15.0, follow_redirects=True) as client:
        await client.get("https://www.nseindia.com")
        resp = await client.get("https://www.nseindia.com/api/ipo-current-issue")
        resp.raise_for_status()
        data = resp.json()

    results = []
    for item in data if isinstance(data, list) else data.get("data", []):
        try:
            results.append({
                "name": item.get("companyName", item.get("symbol", "Unknown")),
                "status": _determine_ipo_status(item),
                "type": "mainboard" if item.get("series", "") != "SME" else "sme",
                "priceBand": f"{item.get('issueStartPrice', 'N/A')} - {item.get('issueEndPrice', 'N/A')}",
                "lotSize": int(item.get("minimumLotSize", 0)),
                "openDate": item.get("issueStartDate", ""),
                "closeDate": item.get("issueEndDate", ""),
                "listingDate": item.get("listingDate"),
            })
        except (ValueError, TypeError, KeyError) as e:
            logger.debug(f"Skipping NSE IPO item: {e}")
            continue
    return results


async def _fetch_from_chittorgarh() -> list[dict]:
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    }
    async with httpx.AsyncClient(headers=headers, timeout=15.0) as client:
        resp = await client.get("https://www.chittorgarh.com/report/ipo-in-india-702/1/")
        resp.raise_for_status()

    soup = BeautifulSoup(resp.text, "html.parser")
    table = soup.find("table", {"id": "mainTable"})
    if not table:
        tables = soup.find_all("table")
        table = tables[0] if tables else None
    if not table:
        return []

    rows = table.find_all("tr")[1:]
    results = []
    for row in rows[:15]:
        cols = row.find_all("td")
        if len(cols) < 5:
            continue
        try:
            name = cols[0].get_text(strip=True)
            dates = cols[1].get_text(strip=True) if len(cols) > 1 else ""
            price = cols[2].get_text(strip=True) if len(cols) > 2 else "N/A"
            gmp_text = cols[3].get_text(strip=True) if len(cols) > 3 else ""
            lot_text = cols[4].get_text(strip=True) if len(cols) > 4 else "0"

            gmp_val = None
            try:
                gmp_cleaned = gmp_text.replace("₹", "").replace(",", "").strip()
                if gmp_cleaned and gmp_cleaned not in ("-", "N/A", ""):
                    gmp_val = float(gmp_cleaned)
            except ValueError:
                pass

            lot_val = 0
            try:
                lot_val = int("".join(filter(str.isdigit, lot_text)) or "0")
            except ValueError:
                pass

            date_parts = dates.split("–") if "–" in dates else dates.split("-")
            open_date = date_parts[0].strip() if date_parts else ""
            close_date = date_parts[1].strip() if len(date_parts) > 1 else open_date

            results.append({
                "name": name,
                "status": "upcoming",
                "type": "sme" if "sme" in name.lower() else "mainboard",
                "priceBand": price,
                "lotSize": lot_val,
                "openDate": open_date,
                "closeDate": close_date,
                "gmp": gmp_val,
                "gmpUpdatedAt": "latest from Chittorgarh",
            })
        except Exception as e:
            logger.debug(f"Skipping Chittorgarh row: {e}")
            continue

    return results


def _determine_ipo_status(item: dict) -> str:
    listing_date = item.get("listingDate")
    if listing_date:
        return "listed"
    return "open"
