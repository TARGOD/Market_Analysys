"""Stock Deep Dive — combines technicals, sentiment, price action for one stock."""
from fastapi import APIRouter
from cachetools import TTLCache
from ..services.yahoo_service import _fetch_chart, YAHOO_CHART
import httpx, re, math

router = APIRouter(prefix="/api/deepdive", tags=["deepdive"])
_cache: TTLCache = TTLCache(maxsize=64, ttl=300)

HEADERS = {"User-Agent": "Mozilla/5.0"}

def _rsi(closes: list[float], period: int = 14) -> float | None:
    if len(closes) < period + 1:
        return None
    gains, losses = [], []
    for i in range(1, len(closes)):
        d = closes[i] - closes[i - 1]
        gains.append(d if d > 0 else 0)
        losses.append(-d if d < 0 else 0)
    avg_g = sum(gains[:period]) / period
    avg_l = sum(losses[:period]) / period
    for i in range(period, len(gains)):
        avg_g = (avg_g * (period - 1) + gains[i]) / period
        avg_l = (avg_l * (period - 1) + losses[i]) / period
    if avg_l == 0:
        return 100.0
    return round(100 - 100 / (1 + avg_g / avg_l), 1)

def _ema(data: list[float], period: int) -> list[float]:
    if len(data) < period:
        return []
    k = 2 / (period + 1)
    ema = [sum(data[:period]) / period]
    for v in data[period:]:
        ema.append(v * k + ema[-1] * (1 - k))
    return ema

POSITIVE = {"surge","rally","gain","rise","jump","soar","bull","boom","record","profit","growth","upgrade","buy","strong","high","recover","positive","outperform"}
NEGATIVE = {"crash","fall","drop","decline","loss","bear","plunge","sell","weak","low","risk","downgrade","fear","negative","underperform","cut","slash","debt","crisis","fraud"}

def _score_headline(text: str) -> dict:
    words = set(re.findall(r'\w+', text.lower()))
    pos = len(words & POSITIVE)
    neg = len(words & NEGATIVE)
    if pos > neg:
        return {"label": "Positive", "score": min(pos - neg, 5)}
    elif neg > pos:
        return {"label": "Negative", "score": -min(neg - pos, 5)}
    return {"label": "Neutral", "score": 0}


@router.get("/stock/{symbol}")
async def deep_dive(symbol: str):
    sym = symbol.upper().replace(".NS", "") + ".NS"
    cache_key = f"dd_{sym}"
    if cache_key in _cache:
        return _cache[cache_key]

    # 1) Price data — 6 months daily
    price_data = {}
    closes: list[float] = []
    volumes: list[float] = []
    try:
        async with httpx.AsyncClient(timeout=12) as c:
            r = await c.get(YAHOO_CHART, params={"symbols": sym, "range": "6mo", "interval": "1d"}, headers=HEADERS)
            chart = r.json().get("chart", {}).get("result", [{}])[0]
            meta = chart.get("meta", {})
            ts = chart.get("indicators", {}).get("quote", [{}])[0]
            closes = [v for v in (ts.get("close") or []) if v is not None]
            volumes = [v for v in (ts.get("volume") or []) if v is not None]
            price_data = {
                "price": round(meta.get("regularMarketPrice", 0), 2),
                "prevClose": round(meta.get("chartPreviousClose", meta.get("previousClose", 0)), 2),
                "name": meta.get("shortName", symbol.upper()),
                "exchange": meta.get("exchangeName", "NSE"),
                "currency": meta.get("currency", "INR"),
            }
            if price_data["prevClose"]:
                ch = price_data["price"] - price_data["prevClose"]
                price_data["change"] = round(ch, 2)
                price_data["changePercent"] = round(ch / price_data["prevClose"] * 100, 2)
            if closes:
                price_data["week52High"] = round(max(closes[-252:] if len(closes) >= 252 else closes), 2)
                price_data["week52Low"] = round(min(closes[-252:] if len(closes) >= 252 else closes), 2)
                price_data["avgVolume"] = int(sum(volumes[-20:]) / max(len(volumes[-20:]), 1)) if volumes else None
    except Exception:
        pass

    # 2) Technicals
    rsi_val = _rsi(closes)
    macd_line = _ema(closes, 12)
    signal_line = _ema(closes, 26)
    macd_val = round(macd_line[-1] - signal_line[-1], 2) if macd_line and signal_line and len(macd_line) >= len(signal_line) else None

    sma20 = round(sum(closes[-20:]) / 20, 2) if len(closes) >= 20 else None
    sma50 = round(sum(closes[-50:]) / 50, 2) if len(closes) >= 50 else None
    sma200 = round(sum(closes[-200:]) / 200, 2) if len(closes) >= 200 else None

    price = price_data.get("price", 0)
    technicals = {
        "rsi": {"value": rsi_val, "signal": "oversold" if rsi_val and rsi_val < 30 else "overbought" if rsi_val and rsi_val > 70 else "neutral"},
        "macd": {"value": macd_val, "signal": "bullish" if macd_val and macd_val > 0 else "bearish" if macd_val and macd_val < 0 else "neutral"},
        "sma20": {"value": sma20, "position": "above" if sma20 and price > sma20 else "below"},
        "sma50": {"value": sma50, "position": "above" if sma50 and price > sma50 else "below"},
        "sma200": {"value": sma200, "position": "above" if sma200 and price > sma200 else "below"},
    }

    # Overall signal
    bull = sum([
        1 if rsi_val and 30 < rsi_val < 50 else 0,
        1 if macd_val and macd_val > 0 else 0,
        1 if sma20 and price > sma20 else 0,
        1 if sma50 and price > sma50 else 0,
        1 if sma200 and price > sma200 else 0,
    ])
    technicals["overall"] = "bullish" if bull >= 3 else "bearish" if bull <= 1 else "neutral"

    # 3) Price performance
    perf = {}
    if closes:
        if len(closes) >= 5:
            perf["5d"] = round((closes[-1] / closes[-5] - 1) * 100, 2)
        if len(closes) >= 20:
            perf["1m"] = round((closes[-1] / closes[-20] - 1) * 100, 2)
        if len(closes) >= 60:
            perf["3m"] = round((closes[-1] / closes[-60] - 1) * 100, 2)
        if len(closes) >= 126:
            perf["6m"] = round((closes[-1] / closes[-126] - 1) * 100, 2)

    # 4) News sentiment
    news_items = []
    try:
        q = symbol.upper().replace(".NS", "") + " NSE stock"
        async with httpx.AsyncClient(timeout=8) as c:
            r = await c.get(f"https://news.google.com/rss/search?q={q}&hl=en-IN&gl=IN&ceid=IN:en", headers=HEADERS)
            items = re.findall(r"<item>(.*?)</item>", r.text, re.DOTALL)[:8]
            for item in items:
                title = re.search(r"<title>(.*?)</title>", item)
                link = re.search(r"<link>(.*?)</link>", item)
                source = re.search(r"<source.*?>(.*?)</source>", item)
                if title:
                    t = title.group(1).replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">")
                    sent = _score_headline(t)
                    news_items.append({
                        "title": t,
                        "link": link.group(1) if link else "",
                        "source": source.group(1) if source else "Google News",
                        "sentiment": sent,
                    })
    except Exception:
        pass

    pos = sum(1 for n in news_items if n["sentiment"]["label"] == "Positive")
    neg = sum(1 for n in news_items if n["sentiment"]["label"] == "Negative")
    news_mood = "Positive" if pos > neg else "Negative" if neg > pos else "Mixed"

    # 5) AI Summary (rule-based plain English)
    summary_parts = []
    name = price_data.get("name", symbol.upper())
    cp = price_data.get("changePercent", 0)
    if cp > 2:
        summary_parts.append(f"{name} is up {cp}% today, showing strong buying interest.")
    elif cp < -2:
        summary_parts.append(f"{name} is down {abs(cp)}% today, facing selling pressure.")
    else:
        summary_parts.append(f"{name} is trading flat today at ₹{price}.")

    if rsi_val:
        if rsi_val > 70:
            summary_parts.append(f"RSI at {rsi_val} suggests the stock is overbought — a pullback may be coming.")
        elif rsi_val < 30:
            summary_parts.append(f"RSI at {rsi_val} indicates oversold conditions — potential bounce ahead.")
        else:
            summary_parts.append(f"RSI at {rsi_val} is in the neutral zone.")

    above_sma = sum(1 for s in [sma20, sma50, sma200] if s and price > s)
    if above_sma == 3:
        summary_parts.append("Price is above all major moving averages — strong uptrend.")
    elif above_sma == 0 and sma20:
        summary_parts.append("Price is below all major moving averages — downtrend territory.")

    if news_mood == "Positive":
        summary_parts.append("Recent news sentiment is positive, which may support the price.")
    elif news_mood == "Negative":
        summary_parts.append("News sentiment is negative — watch for further weakness.")

    # 6) AI Verdict — structured assessment
    score = 0  # -10 to +10 scale
    reasons_bull = []
    reasons_bear = []

    if rsi_val:
        if rsi_val < 30:
            score += 2; reasons_bull.append("RSI oversold — potential bounce")
        elif rsi_val < 40:
            score += 1; reasons_bull.append("RSI approaching oversold")
        elif rsi_val > 70:
            score -= 2; reasons_bear.append("RSI overbought — pullback risk")
        elif rsi_val > 60:
            score -= 1; reasons_bear.append("RSI elevated")

    if macd_val:
        if macd_val > 0:
            score += 1; reasons_bull.append("MACD positive — upward momentum")
        else:
            score -= 1; reasons_bear.append("MACD negative — downward momentum")

    if sma20 and price > sma20:
        score += 1; reasons_bull.append("Above 20-day SMA")
    elif sma20:
        score -= 1; reasons_bear.append("Below 20-day SMA")

    if sma50 and price > sma50:
        score += 1; reasons_bull.append("Above 50-day SMA")
    elif sma50:
        score -= 1; reasons_bear.append("Below 50-day SMA")

    if sma200 and price > sma200:
        score += 2; reasons_bull.append("Above 200-day SMA — long-term uptrend")
    elif sma200:
        score -= 2; reasons_bear.append("Below 200-day SMA — long-term downtrend")

    if news_mood == "Positive":
        score += 1; reasons_bull.append("Positive news sentiment")
    elif news_mood == "Negative":
        score -= 1; reasons_bear.append("Negative news sentiment")

    # Volume trend
    if volumes and len(volumes) >= 10:
        recent_avg = sum(volumes[-5:]) / 5
        older_avg = sum(volumes[-10:-5]) / 5
        if older_avg > 0 and recent_avg > older_avg * 1.5:
            if cp and cp > 0:
                score += 1; reasons_bull.append("Rising volume on up move")
            else:
                score -= 1; reasons_bear.append("Rising volume on down move")

    score = max(-10, min(10, score))
    if score >= 3:
        verdict = "Bullish"
        verdict_text = "Technical indicators and sentiment lean bullish. Consider as a potential opportunity, but always use stop-losses."
    elif score <= -3:
        verdict = "Bearish"
        verdict_text = "Technical indicators and sentiment lean bearish. Caution advised — wait for reversal confirmation before entering."
    else:
        verdict = "Neutral"
        verdict_text = "Mixed signals — no clear direction. Wait for a stronger setup or confirmation before making moves."

    confidence = min(abs(score) * 10, 90)

    ai_verdict = {
        "verdict": verdict,
        "score": score,
        "confidence": confidence,
        "text": verdict_text,
        "bullish_reasons": reasons_bull,
        "bearish_reasons": reasons_bear,
    }

    result = {
        "symbol": symbol.upper().replace(".NS", ""),
        **price_data,
        "technicals": technicals,
        "performance": perf,
        "news": {"items": news_items, "mood": news_mood, "positive": pos, "negative": neg, "neutral": len(news_items) - pos - neg},
        "summary": " ".join(summary_parts),
        "verdict": ai_verdict,
        "disclaimer": "This is automated analysis based on mathematical indicators and keyword sentiment — not investment advice. Never rely solely on automated signals. Data delayed ~15 min via Yahoo Finance.",
    }
    _cache[cache_key] = result
    return result
