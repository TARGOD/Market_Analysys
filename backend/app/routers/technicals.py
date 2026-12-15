from fastapi import APIRouter
from datetime import datetime
import logging
import httpx
from cachetools import TTLCache

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/technicals", tags=["technicals"])
_cache: TTLCache = TTLCache(maxsize=100, ttl=300)

YAHOO_CHART = "https://query2.finance.yahoo.com/v8/finance/chart"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
}

TOP_SYMBOLS = [
    "RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK", "HINDUNILVR",
    "ITC", "SBIN", "BHARTIARTL", "KOTAKBANK", "LT", "AXISBANK",
    "BAJFINANCE", "MARUTI", "SUNPHARMA", "HCLTECH", "WIPRO", "TITAN",
    "TATAMOTORS", "NTPC", "ADANIENT", "NESTLEIND", "ONGC", "POWERGRID",
]


async def _fetch_history(symbol: str, period: str = "6mo", interval: str = "1d"):
    cache_key = f"hist:{symbol}:{period}:{interval}"
    if cache_key in _cache:
        return _cache[cache_key]
    try:
        async with httpx.AsyncClient(headers=HEADERS, timeout=15.0, follow_redirects=True) as client:
            resp = await client.get(
                f"{YAHOO_CHART}/{symbol}.NS",
                params={"range": period, "interval": interval},
            )
            resp.raise_for_status()
            data = resp.json()
            result = data.get("chart", {}).get("result", [])
            if result:
                _cache[cache_key] = result[0]
                return result[0]
    except Exception as e:
        logger.warning(f"History fetch error {symbol}: {e}")
    return None


def _get_closes(chart_data: dict) -> list[float]:
    if not chart_data:
        return []
    indicators = chart_data.get("indicators", {})
    quotes = indicators.get("quote", [{}])
    if not quotes:
        return []
    closes = quotes[0].get("close", [])
    return [c for c in closes if c is not None]


def _calc_rsi(closes: list[float], period: int = 14) -> float | None:
    if len(closes) < period + 1:
        return None
    gains = []
    losses = []
    for i in range(1, len(closes)):
        diff = closes[i] - closes[i - 1]
        gains.append(max(diff, 0))
        losses.append(max(-diff, 0))
    avg_gain = sum(gains[:period]) / period
    avg_loss = sum(losses[:period]) / period
    for i in range(period, len(gains)):
        avg_gain = (avg_gain * (period - 1) + gains[i]) / period
        avg_loss = (avg_loss * (period - 1) + losses[i]) / period
    if avg_loss == 0:
        return 100.0
    rs = avg_gain / avg_loss
    return round(100 - (100 / (1 + rs)), 2)


def _calc_ema(values: list[float], period: int) -> list[float]:
    if len(values) < period:
        return []
    mult = 2 / (period + 1)
    ema = [sum(values[:period]) / period]
    for v in values[period:]:
        ema.append((v - ema[-1]) * mult + ema[-1])
    return ema


def _calc_macd(closes: list[float]):
    ema12 = _calc_ema(closes, 12)
    ema26 = _calc_ema(closes, 26)
    if not ema12 or not ema26:
        return None, None, None
    offset = len(ema12) - len(ema26)
    macd_line = [ema12[i + offset] - ema26[i] for i in range(len(ema26))]
    signal = _calc_ema(macd_line, 9)
    if not signal:
        return None, None, None
    offset2 = len(macd_line) - len(signal)
    histogram = [macd_line[i + offset2] - signal[i] for i in range(len(signal))]
    return round(macd_line[-1], 2), round(signal[-1], 2), round(histogram[-1], 2)


def _calc_sma(closes: list[float], period: int) -> float | None:
    if len(closes) < period:
        return None
    return round(sum(closes[-period:]) / period, 2)


def _interpret_rsi(rsi: float | None) -> dict:
    if rsi is None:
        return {"signal": "neutral", "text": "Insufficient data for RSI calculation"}
    if rsi >= 70:
        return {"signal": "bearish", "text": f"Overbought ({rsi}) — may be overvalued, potential pullback"}
    if rsi >= 60:
        return {"signal": "bullish", "text": f"Strong momentum ({rsi}) — upward trend intact"}
    if rsi <= 30:
        return {"signal": "bullish", "text": f"Oversold ({rsi}) — may be undervalued, potential bounce"}
    if rsi <= 40:
        return {"signal": "bearish", "text": f"Weak momentum ({rsi}) — downward pressure"}
    return {"signal": "neutral", "text": f"Neutral range ({rsi}) — no extreme readings"}


def _interpret_macd(macd, signal, histogram) -> dict:
    if macd is None:
        return {"signal": "neutral", "text": "Insufficient data for MACD"}
    if histogram and histogram > 0 and macd > 0:
        return {"signal": "bullish", "text": "MACD above signal and zero — strong bullish momentum"}
    if histogram and histogram > 0:
        return {"signal": "bullish", "text": "MACD crossing above signal — bullish crossover"}
    if histogram and histogram < 0 and macd < 0:
        return {"signal": "bearish", "text": "MACD below signal and zero — strong bearish momentum"}
    if histogram and histogram < 0:
        return {"signal": "bearish", "text": "MACD crossing below signal — bearish crossover"}
    return {"signal": "neutral", "text": "MACD near signal line — potential trend change"}


def _interpret_sma(price: float, sma20, sma50, sma200) -> dict:
    signals = []
    overall = "neutral"
    if sma20 and price > sma20:
        signals.append("Above 20-day SMA — short-term bullish")
    elif sma20:
        signals.append("Below 20-day SMA — short-term bearish")
    if sma50 and price > sma50:
        signals.append("Above 50-day SMA — medium-term bullish")
    elif sma50:
        signals.append("Below 50-day SMA — medium-term bearish")
    if sma200 and price > sma200:
        signals.append("Above 200-day SMA — long-term bullish")
    elif sma200:
        signals.append("Below 200-day SMA — long-term bearish")

    bullish_count = sum(1 for s in signals if "bullish" in s)
    bearish_count = sum(1 for s in signals if "bearish" in s)
    if bullish_count >= 2:
        overall = "bullish"
    elif bearish_count >= 2:
        overall = "bearish"
    return {"signal": overall, "details": signals}


@router.get("/signals/{symbol}")
async def get_signals(symbol: str):
    cache_key = f"signals:{symbol}"
    if cache_key in _cache:
        return _cache[cache_key]

    chart = await _fetch_history(symbol.upper())
    if not chart:
        return {"error": f"Could not fetch data for {symbol}", "symbol": symbol}

    closes = _get_closes(chart)
    meta = chart.get("meta", {})
    price = meta.get("regularMarketPrice", closes[-1] if closes else 0)
    name = meta.get("longName") or meta.get("shortName") or symbol

    rsi = _calc_rsi(closes)
    macd_val, signal_val, hist_val = _calc_macd(closes)
    sma20 = _calc_sma(closes, 20)
    sma50 = _calc_sma(closes, 50)
    sma200 = _calc_sma(closes, 200)

    rsi_interp = _interpret_rsi(rsi)
    macd_interp = _interpret_macd(macd_val, signal_val, hist_val)
    sma_interp = _interpret_sma(price, sma20, sma50, sma200)

    bullish = sum(1 for x in [rsi_interp, macd_interp, sma_interp] if x["signal"] == "bullish")
    bearish = sum(1 for x in [rsi_interp, macd_interp, sma_interp] if x["signal"] == "bearish")
    if bullish > bearish:
        overall = "bullish"
    elif bearish > bullish:
        overall = "bearish"
    else:
        overall = "neutral"

    result = {
        "symbol": symbol.upper(),
        "name": name,
        "price": round(price, 2),
        "indicators": {
            "rsi": {"value": rsi, "interpretation": rsi_interp},
            "macd": {
                "macd": macd_val, "signal": signal_val, "histogram": hist_val,
                "interpretation": macd_interp,
            },
            "sma": {
                "sma20": sma20, "sma50": sma50, "sma200": sma200,
                "interpretation": sma_interp,
            },
        },
        "overall": {
            "signal": overall,
            "bullishCount": bullish,
            "bearishCount": bearish,
            "summary": f"{symbol.upper()} shows {'bullish' if overall == 'bullish' else 'bearish' if overall == 'bearish' else 'mixed'} signals across RSI, MACD, and moving averages",
        },
        "disclaimer": "Technical indicators are mathematical calculations based on historical price data. They do not predict future prices. Always combine with fundamental analysis and your own research.",
        "dataType": "delayed (~15 min)",
        "timestamp": datetime.utcnow().isoformat(),
    }
    _cache[cache_key] = result
    return result


@router.get("/overview")
async def get_overview():
    if "tech_overview" in _cache:
        return _cache["tech_overview"]

    import asyncio
    results = []

    async def process_symbol(sym):
        chart = await _fetch_history(sym)
        if not chart:
            return None
        closes = _get_closes(chart)
        meta = chart.get("meta", {})
        price = meta.get("regularMarketPrice", closes[-1] if closes else 0)
        prev = meta.get("chartPreviousClose", 0)
        change_pct = round((price - prev) / prev * 100, 2) if prev > 0 else 0

        rsi = _calc_rsi(closes)
        macd_val, signal_val, hist_val = _calc_macd(closes)
        sma20 = _calc_sma(closes, 20)
        sma50 = _calc_sma(closes, 50)

        rsi_sig = _interpret_rsi(rsi)["signal"]
        macd_sig = _interpret_macd(macd_val, signal_val, hist_val)["signal"]
        sma_sig = _interpret_sma(price, sma20, sma50, None)["signal"]

        b = sum(1 for s in [rsi_sig, macd_sig, sma_sig] if s == "bullish")
        be = sum(1 for s in [rsi_sig, macd_sig, sma_sig] if s == "bearish")
        overall = "bullish" if b > be else ("bearish" if be > b else "neutral")

        return {
            "symbol": sym,
            "name": meta.get("shortName", sym),
            "price": round(price, 2),
            "changePercent": change_pct,
            "rsi": rsi,
            "rsiSignal": rsi_sig,
            "macdSignal": macd_sig,
            "smaSignal": sma_sig,
            "overall": overall,
        }

    tasks = [process_symbol(s) for s in TOP_SYMBOLS]
    raw = await asyncio.gather(*tasks, return_exceptions=True)
    for r in raw:
        if isinstance(r, dict):
            results.append(r)

    results.sort(key=lambda x: abs(x.get("changePercent", 0)), reverse=True)

    bull = sum(1 for r in results if r["overall"] == "bullish")
    bear = sum(1 for r in results if r["overall"] == "bearish")

    response = {
        "data": results,
        "summary": {
            "total": len(results),
            "bullish": bull,
            "bearish": bear,
            "neutral": len(results) - bull - bear,
        },
        "disclaimer": "Technical signals are based on historical price patterns and do not guarantee future performance.",
        "dataType": "delayed (~15 min)",
        "timestamp": datetime.utcnow().isoformat(),
    }
    _cache["tech_overview"] = response
    return response
