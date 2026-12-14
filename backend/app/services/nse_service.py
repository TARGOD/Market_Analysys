import httpx
import logging
from datetime import datetime, timedelta
from cachetools import TTLCache
from typing import Any

logger = logging.getLogger(__name__)

CACHE_TTL = 60
_cache: TTLCache = TTLCache(maxsize=100, ttl=CACHE_TTL)

NSE_BASE = "https://www.nseindia.com"
NSE_API = "https://www.nseindia.com/api"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "en-US,en;q=0.9",
    "Accept-Encoding": "gzip, deflate, br",
    "Referer": "https://www.nseindia.com/",
}


class NSEClient:
    def __init__(self):
        self._client: httpx.AsyncClient | None = None
        self._session_initialized = False

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(
                headers=HEADERS,
                timeout=httpx.Timeout(15.0, connect=10.0),
                follow_redirects=True,
                verify=True,
            )
        if not self._session_initialized:
            try:
                await self._client.get(NSE_BASE)
                self._session_initialized = True
            except Exception as e:
                logger.warning(f"Session init failed: {e}")
        return self._client

    async def _fetch(self, url: str, cache_key: str | None = None) -> dict | list | None:
        if cache_key and cache_key in _cache:
            return _cache[cache_key]

        try:
            client = await self._get_client()
            resp = await client.get(url)
            resp.raise_for_status()
            data = resp.json()
            if cache_key:
                _cache[cache_key] = data
            return data
        except httpx.HTTPStatusError as e:
            logger.error(f"HTTP error fetching {url}: {e.response.status_code}")
            if e.response.status_code == 403:
                self._session_initialized = False
            return None
        except Exception as e:
            logger.error(f"Error fetching {url}: {e}")
            return None

    async def get_indices(self) -> list[dict]:
        data = await self._fetch(f"{NSE_API}/allIndices", "all_indices")
        if not data or "data" not in data:
            return []

        target_indices = {"NIFTY 50", "NIFTY BANK", "NIFTY NEXT 50", "NIFTY IT", "NIFTY MIDCAP 50", "INDIA VIX"}
        results = []
        now_str = datetime.now().strftime("%H:%M:%S")

        for item in data["data"]:
            if item.get("index") in target_indices:
                value = float(item.get("last") or 0)
                pct = float(item.get("percentChange") or 0)
                raw_chg_val = item.get("change")
                raw_chg = float(raw_chg_val) if raw_chg_val is not None else 0.0
                prev_close = item.get("previousClose")
                if (raw_chg == 0 or raw_chg_val is None) and value > 0:
                    if prev_close and float(prev_close) > 0:
                        raw_chg = round(value - float(prev_close), 2)
                    elif pct != 0:
                        raw_chg = round(value - value / (1 + pct / 100), 2)
                results.append({
                    "name": item["index"],
                    "value": value,
                    "change": raw_chg,
                    "changePercent": pct,
                    "lastUpdated": item.get("timeVal", now_str),
                    "dataType": self._get_data_type(),
                })
        return results

    async def get_gainers(self, segment: str | None = None) -> list[dict]:
        data = await self._fetch(f"{NSE_API}/live-analysis-variations?index=gainers", "gainers")
        if not data:
            return []
        items = self._extract_mover_items(data)
        return self._parse_movers(items)

    async def get_losers(self, segment: str | None = None) -> list[dict]:
        data = await self._fetch(f"{NSE_API}/market-data-pre-open?key=FO", "fo_preopen")
        if data and "data" in data and isinstance(data["data"], list):
            losers = []
            for item in data["data"]:
                meta = item.get("metadata", {})
                if not meta:
                    continue
                pct = float(meta.get("pChange", 0) or 0)
                if pct < 0:
                    price = float(meta.get("lastPrice", 0) or 0)
                    prev = float(meta.get("previousClose", 0) or 0)
                    change = round(price - prev, 2) if prev > 0 else float(meta.get("change", 0) or 0)
                    losers.append({
                        "symbol": meta.get("symbol", ""),
                        "name": meta.get("symbol", ""),
                        "price": price,
                        "change": change,
                        "changePercent": pct,
                        "volume": int(meta.get("finalQuantity", 0) or 0),
                        "sector": None,
                    })
            losers.sort(key=lambda x: x["changePercent"])
            if losers:
                return losers[:15]

        data = await self._fetch(f"{NSE_API}/live-analysis-variations?index=gainers", "gainers")
        if not data:
            return []
        all_items = []
        for key in ["NIFTY", "BANKNIFTY", "NIFTYNEXT50", "FOSec"]:
            if key in data and isinstance(data[key], dict):
                all_items.extend(data[key].get("data", []))
        all_parsed = self._parse_movers(all_items)
        seen = set()
        unique = []
        for s in all_parsed:
            if s["symbol"] not in seen:
                seen.add(s["symbol"])
                unique.append(s)
        unique.sort(key=lambda x: x["changePercent"])
        return unique[:15]

    def _extract_mover_items(self, data: dict) -> list[dict]:
        for key in ["NIFTY", "allSec", "FOSec", "BANKNIFTY"]:
            if key in data and isinstance(data[key], dict):
                items = data[key].get("data", [])
                if items:
                    return items
        if "data" in data and isinstance(data["data"], list):
            return data["data"]
        return []

    async def get_most_active(self) -> list[dict]:
        data = await self._fetch(f"{NSE_API}/live-analysis-most-active-securities?index=volume", "active_volume")
        if not data or "data" not in data:
            return []
        return self._parse_movers(data["data"])

    async def get_sector_performance(self) -> list[dict]:
        data = await self._fetch(f"{NSE_API}/allIndices", "all_indices")
        if not data or "data" not in data:
            return []

        sector_keywords = ["NIFTY BANK", "NIFTY IT", "NIFTY AUTO", "NIFTY PHARMA", "NIFTY FMCG",
                          "NIFTY METAL", "NIFTY REALTY", "NIFTY ENERGY", "NIFTY INFRA",
                          "NIFTY PSE", "NIFTY MEDIA", "NIFTY FIN SERVICE"]
        results = []
        for item in data["data"]:
            idx_name = item.get("index", "")
            if idx_name in sector_keywords:
                results.append({
                    "name": idx_name.replace("NIFTY ", ""),
                    "change": float(item.get("percentChange") or 0),
                })
        results.sort(key=lambda x: x["change"], reverse=True)
        return results

    def _parse_movers(self, items: list[dict]) -> list[dict]:
        results = []
        for item in items:
            try:
                price = float(item.get("ltp") or item.get("lastPrice") or 0)
                change_pct = float(item.get("net_price") or item.get("pChange") or item.get("perChange") or 0)
                prev = float(item.get("prev_price") or item.get("previousClose") or 0)
                if prev > 0 and price > 0:
                    raw_change = round(price - prev, 2)
                else:
                    raw_change = round(price * change_pct / 100, 2) if change_pct != 0 else 0

                vol_raw = item.get("trade_quantity", item.get("tradedQuantity", item.get("totalTradedVolume", "0")))
                volume = self._parse_volume(vol_raw)

                results.append({
                    "symbol": item.get("symbol", ""),
                    "name": item.get("symbol", ""),
                    "price": price,
                    "change": raw_change,
                    "changePercent": change_pct,
                    "volume": volume,
                    "sector": item.get("meta", {}).get("industry") if isinstance(item.get("meta"), dict) else None,
                })
            except (ValueError, TypeError):
                continue
        return results

    @staticmethod
    def _parse_volume(vol_raw) -> int:
        if isinstance(vol_raw, (int, float)):
            return int(vol_raw)
        s = str(vol_raw).replace(",", "").strip()
        multiplier = 1
        if s.endswith("L"):
            s = s[:-1].strip()
            multiplier = 100000
        elif s.endswith("Cr"):
            s = s[:-2].strip()
            multiplier = 10000000
        try:
            return int(float(s) * multiplier)
        except (ValueError, TypeError):
            return 0

    def _get_data_type(self) -> str:
        now = datetime.now()
        hour = now.hour
        minute = now.minute
        weekday = now.weekday()
        if weekday >= 5:
            return "eod"
        if (hour == 9 and minute >= 15) or (9 < hour < 15) or (hour == 15 and minute <= 30):
            return "delayed"
        return "eod"

    def is_market_open(self) -> bool:
        now = datetime.now()
        weekday = now.weekday()
        if weekday >= 5:
            return False
        hour = now.hour
        minute = now.minute
        if (hour == 9 and minute >= 15) or (9 < hour < 15) or (hour == 15 and minute <= 30):
            return True
        return False

    async def close(self):
        if self._client and not self._client.is_closed:
            await self._client.aclose()


nse_client = NSEClient()
