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


@router.get("/scan")
async def scan_signals():
    """Scan all stocks for active technical events: RSI extremes, MACD crossovers, SMA crosses."""
    if "tech_scan" in _cache:
        return _cache["tech_scan"]

    import asyncio

    async def detect_events(sym):
        chart = await _fetch_history(sym, period="6mo", interval="1d")
        if not chart:
            return []
        closes = _get_closes(chart)
        if len(closes) < 30:
            return []
        meta = chart.get("meta", {})
        price = meta.get("regularMarketPrice", closes[-1])
        name = meta.get("shortName", sym)
        events = []

        # RSI events
        rsi = _calc_rsi(closes)
        if rsi is not None:
            if rsi <= 30:
                events.append({
                    "symbol": sym, "name": name, "price": round(price, 2),
                    "type": "rsi_oversold", "severity": "high",
                    "title": f"{sym} RSI oversold at {rsi}",
                    "description": f"RSI dropped to {rsi} (below 30). Stock may be undervalued — potential bounce opportunity. Check fundamentals before acting.",
                    "value": rsi,
                })
            elif rsi >= 70:
                events.append({
                    "symbol": sym, "name": name, "price": round(price, 2),
                    "type": "rsi_overbought", "severity": "high",
                    "title": f"{sym} RSI overbought at {rsi}",
                    "description": f"RSI climbed to {rsi} (above 70). Stock may be overvalued — potential pullback risk. Consider booking profits if holding.",
                    "value": rsi,
                })

        # MACD crossover detection (compare last 2 bars)
        ema12 = _calc_ema(closes, 12)
        ema26 = _calc_ema(closes, 26)
        if len(ema12) >= 2 and len(ema26) >= 2:
            offset = len(ema12) - len(ema26)
            macd_now = ema12[-1 + offset] - ema26[-1] if offset >= 0 else 0
            macd_prev = ema12[-2 + offset] - ema26[-2] if offset >= 0 else 0
            signal_line = _calc_ema(
                [ema12[i + offset] - ema26[i] for i in range(len(ema26))], 9
            )
            if len(signal_line) >= 2:
                sig_now = signal_line[-1]
                sig_prev = signal_line[-2]
                if macd_prev <= sig_prev and macd_now > sig_now:
                    events.append({
                        "symbol": sym, "name": name, "price": round(price, 2),
                        "type": "macd_bullish_cross", "severity": "medium",
                        "title": f"{sym} MACD bullish crossover",
                        "description": "MACD line crossed above signal line. This often indicates the start of upward momentum. Stronger if accompanied by rising volume.",
                        "value": round(macd_now, 2),
                    })
                elif macd_prev >= sig_prev and macd_now < sig_now:
                    events.append({
                        "symbol": sym, "name": name, "price": round(price, 2),
                        "type": "macd_bearish_cross", "severity": "medium",
                        "title": f"{sym} MACD bearish crossover",
                        "description": "MACD line crossed below signal line. This often indicates the start of downward momentum. Consider stop-losses if holding.",
                        "value": round(macd_now, 2),
                    })

        # Golden Cross / Death Cross (SMA 50 vs 200)
        if len(closes) >= 202:
            sma50_now = sum(closes[-50:]) / 50
            sma50_prev = sum(closes[-51:-1]) / 50
            sma200_now = sum(closes[-200:]) / 200
            sma200_prev = sum(closes[-201:-1]) / 200
            if sma50_prev <= sma200_prev and sma50_now > sma200_now:
                events.append({
                    "symbol": sym, "name": name, "price": round(price, 2),
                    "type": "golden_cross", "severity": "high",
                    "title": f"{sym} Golden Cross detected",
                    "description": "50-day SMA crossed above 200-day SMA. This is a major bullish signal indicating potential long-term uptrend. Historically one of the strongest technical signals.",
                    "value": None,
                })
            elif sma50_prev >= sma200_prev and sma50_now < sma200_now:
                events.append({
                    "symbol": sym, "name": name, "price": round(price, 2),
                    "type": "death_cross", "severity": "high",
                    "title": f"{sym} Death Cross detected",
                    "description": "50-day SMA crossed below 200-day SMA. This is a major bearish signal indicating potential long-term downtrend. Often triggers institutional selling.",
                    "value": None,
                })

        # Volume spike (if volume data available)
        volumes = chart.get("indicators", {}).get("quote", [{}])[0].get("volume", [])
        volumes = [v for v in volumes if v is not None and v > 0]
        if len(volumes) >= 21:
            avg_vol = sum(volumes[-21:-1]) / 20
            if avg_vol > 0 and volumes[-1] > avg_vol * 2:
                events.append({
                    "symbol": sym, "name": name, "price": round(price, 2),
                    "type": "volume_spike", "severity": "medium",
                    "title": f"{sym} unusual volume ({volumes[-1] / avg_vol:.1f}x average)",
                    "description": f"Today's volume is {volumes[-1] / avg_vol:.1f}x the 20-day average. Unusual volume often precedes significant price moves. Check for news or events.",
                    "value": round(volumes[-1] / avg_vol, 1),
                })

        return events

    tasks = [detect_events(s) for s in TOP_SYMBOLS]
    raw = await asyncio.gather(*tasks, return_exceptions=True)
    all_events = []
    for r in raw:
        if isinstance(r, list):
            all_events.extend(r)

    severity_order = {"high": 0, "medium": 1, "low": 2}
    all_events.sort(key=lambda e: severity_order.get(e.get("severity", "low"), 2))

    response = {
        "events": all_events,
        "total": len(all_events),
        "summary": {
            "rsi_oversold": sum(1 for e in all_events if e["type"] == "rsi_oversold"),
            "rsi_overbought": sum(1 for e in all_events if e["type"] == "rsi_overbought"),
            "macd_bullish": sum(1 for e in all_events if e["type"] == "macd_bullish_cross"),
            "macd_bearish": sum(1 for e in all_events if e["type"] == "macd_bearish_cross"),
            "golden_cross": sum(1 for e in all_events if e["type"] == "golden_cross"),
            "death_cross": sum(1 for e in all_events if e["type"] == "death_cross"),
            "volume_spike": sum(1 for e in all_events if e["type"] == "volume_spike"),
        },
        "disclaimer": "Technical signals are pattern-based observations, not predictions. They can and do fail. Never rely on a single indicator. Always combine with fundamental analysis and risk management.",
        "scannedStocks": len(TOP_SYMBOLS),
        "timestamp": datetime.utcnow().isoformat(),
    }
    _cache["tech_scan"] = response
    return response
