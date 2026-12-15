import asyncio
import httpx
import logging
from datetime import datetime
from cachetools import TTLCache

logger = logging.getLogger(__name__)

_cache: TTLCache = TTLCache(maxsize=50, ttl=90)

YAHOO_CHART = "https://query2.finance.yahoo.com/v8/finance/chart"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
}

NIFTY50_SYMBOLS = [
    "RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK", "HINDUNILVR",
    "ITC", "SBIN", "BHARTIARTL", "KOTAKBANK", "LT", "AXISBANK",
    "ASIANPAINT", "MARUTI", "NESTLEIND", "TITAN", "ULTRACEMCO",
    "BAJFINANCE", "BAJAJFINSV", "WIPRO", "SUNPHARMA", "HCLTECH",
    "ONGC", "NTPC", "POWERGRID", "TATAMOTORS", "M&M", "ADANIENT",
    "ADANIPORTS", "COALINDIA", "JSWSTEEL", "TATASTEEL", "INDUSINDBK",
    "TECHM", "HINDALCO", "GRASIM", "DRREDDY", "CIPLA", "APOLLOHOSP",
    "EICHERMOT", "DIVISLAB", "BPCL", "HEROMOTOCO", "BRITANNIA",
    "TATACONSUM", "SHRIRAMFIN", "HDFCLIFE", "SBILIFE",
]

INDEX_MAP = {
    "^NSEI": "NIFTY 50",
    "^NSEBANK": "NIFTY BANK",
    "^BSESN": "SENSEX",
    "^INDIAVIX": "INDIA VIX",
    "^CNXIT": "NIFTY IT",
}

SECTOR_SYMBOLS = {
    "^NSEBANK": "BANK",
    "^CNXIT": "IT",
    "^CNXAUTO": "AUTO",
    "^CNXPHARMA": "PHARMA",
    "^CNXFMCG": "FMCG",
    "^CNXMETAL": "METAL",
    "^CNXREALTY": "REALTY",
    "^CNXENERGY": "ENERGY",
    "^CNXINFRA": "INFRA",
    "^CNXPSE": "PSE",
    "^CNXFIN": "FIN SERVICE",
}


async def _fetch_chart(symbol: str, client: httpx.AsyncClient) -> dict | None:
    cache_key = f"ychart:{symbol}"
    if cache_key in _cache:
        return _cache[cache_key]

    try:
        resp = await client.get(
            f"{YAHOO_CHART}/{symbol}",
            params={"interval": "1d", "range": "1d"},
        )
        resp.raise_for_status()
        data = resp.json()
        result = data.get("chart", {}).get("result", [])
        if result:
            _cache[cache_key] = result[0]
            return result[0]
    except Exception as e:
        logger.warning(f"Yahoo chart error for {symbol}: {e}")
    return None


async def _fetch_many(symbols: list[str]) -> list[dict]:
    results = []
    async with httpx.AsyncClient(headers=HEADERS, timeout=15.0, follow_redirects=True) as client:
        batch_size = 10
        for i in range(0, len(symbols), batch_size):
            batch = symbols[i:i + batch_size]
            tasks = [_fetch_chart(sym, client) for sym in batch]
            batch_results = await asyncio.gather(*tasks, return_exceptions=True)
            for r in batch_results:
                if isinstance(r, dict):
                    results.append(r)
    return results


def _parse_stock(chart_data: dict) -> dict | None:
    meta = chart_data.get("meta", {})
    symbol = meta.get("symbol", "")
    price = meta.get("regularMarketPrice", 0)
    if not price or price <= 0:
        return None

    prev_close = meta.get("chartPreviousClose", meta.get("previousClose", 0))
    change = round(price - prev_close, 2) if prev_close else 0
    pct = meta.get("regularMarketChangePercent", None)
    if pct is None:
        pct = round((change / prev_close) * 100, 2) if prev_close > 0 else 0
    else:
        pct = round(pct, 2)

    day_high = meta.get("regularMarketDayHigh", price)
    day_low = meta.get("regularMarketDayLow", price)
    volume = meta.get("regularMarketVolume", 0)
    name = meta.get("longName") or meta.get("shortName") or symbol.replace(".NS", "")

    return {
        "symbol": symbol.replace(".NS", ""),
        "name": name,
        "price": round(price, 2),
        "change": change,
        "changePercent": pct,
        "volume": volume or 0,
        "dayHigh": round(day_high, 2) if day_high else round(price, 2),
        "dayLow": round(day_low, 2) if day_low else round(price, 2),
        "prevClose": round(prev_close, 2) if prev_close else 0,
        "sector": None,
    }


def _is_market_open() -> bool:
    now = datetime.utcnow()
    if now.weekday() >= 5:
        return False
    total_minutes = now.hour * 60 + now.minute + 330
    return 555 <= total_minutes <= 930


def _data_type() -> str:
    return "delayed" if _is_market_open() else "eod"


async def get_indices() -> list[dict]:
    if "yf_indices" in _cache:
        return _cache["yf_indices"]

    symbols = list(INDEX_MAP.keys())
    charts = await _fetch_many(symbols)
    results = []
    now_str = datetime.utcnow().strftime("%H:%M:%S")

    for chart in charts:
        meta = chart.get("meta", {})
        sym = meta.get("symbol", "")
        name = INDEX_MAP.get(sym, sym)
        price = meta.get("regularMarketPrice", 0)
        prev_close = meta.get("chartPreviousClose", 0)
        change = round(price - prev_close, 2) if prev_close else 0
        pct = meta.get("regularMarketChangePercent", None)
        if pct is None:
            pct = round((change / prev_close) * 100, 2) if prev_close > 0 else 0

        results.append({
            "name": name,
            "value": round(price, 2),
            "change": change,
            "changePercent": round(pct, 2),
            "lastUpdated": now_str,
            "dataType": _data_type(),
        })

    _cache["yf_indices"] = results
    return results


async def get_nifty50_stocks() -> list[dict]:
    if "yf_n50" in _cache:
        return _cache["yf_n50"]

    ns_symbols = [f"{s}.NS" for s in NIFTY50_SYMBOLS]
    charts = await _fetch_many(ns_symbols)

    stocks = []
    for chart in charts:
        parsed = _parse_stock(chart)
        if parsed:
            stocks.append(parsed)

    _cache["yf_n50"] = stocks
    return stocks


async def get_gainers() -> list[dict]:
    stocks = await get_nifty50_stocks()
    gainers = [s for s in stocks if s["changePercent"] > 0]
    gainers.sort(key=lambda x: x["changePercent"], reverse=True)
    return gainers[:20]


async def get_losers() -> list[dict]:
    stocks = await get_nifty50_stocks()
    losers = [s for s in stocks if s["changePercent"] < 0]
    losers.sort(key=lambda x: x["changePercent"])
    return losers[:20]


async def get_most_active() -> list[dict]:
    stocks = await get_nifty50_stocks()
    active = sorted(stocks, key=lambda x: x["volume"], reverse=True)
    return active[:20]


async def get_sector_performance() -> list[dict]:
    if "yf_sectors" in _cache:
        return _cache["yf_sectors"]

    symbols = list(SECTOR_SYMBOLS.keys())
    charts = await _fetch_many(symbols)
    results = []
    for chart in charts:
        meta = chart.get("meta", {})
        sym = meta.get("symbol", "")
        name = SECTOR_SYMBOLS.get(sym, sym)
        price = meta.get("regularMarketPrice", 0)
        prev_close = meta.get("chartPreviousClose", 0)
        pct = round((price - prev_close) / prev_close * 100, 2) if prev_close > 0 else 0
        results.append({"name": name, "change": pct})

    results.sort(key=lambda x: x["change"], reverse=True)
    _cache["yf_sectors"] = results
    return results
