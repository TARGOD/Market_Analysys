from fastapi import APIRouter, Query
from datetime import datetime
import logging
import httpx
import re
from cachetools import TTLCache

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/sentiment", tags=["sentiment"])
_cache: TTLCache = TTLCache(maxsize=20, ttl=300)

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
}

POSITIVE_WORDS = {
    "surge", "rally", "gain", "rise", "jump", "soar", "climb", "boost", "bullish",
    "profit", "growth", "upgrade", "outperform", "buy", "strong", "record", "high",
    "recovery", "positive", "beat", "expand", "dividend", "bonus", "breakout",
    "upbeat", "optimistic", "momentum", "rebound", "uptick", "boom", "thriving",
}

NEGATIVE_WORDS = {
    "fall", "drop", "decline", "crash", "plunge", "sink", "slump", "loss",
    "bearish", "sell", "weak", "downgrade", "underperform", "cut", "low",
    "miss", "concern", "risk", "warning", "fear", "panic", "correction",
    "volatile", "uncertainty", "debt", "default", "layoff", "recession",
    "pessimistic", "downturn", "trouble", "drag", "pressure", "breakdown",
}

STOCK_KEYWORDS = {
    "RELIANCE": ["reliance", "ril", "jio", "mukesh ambani"],
    "TCS": ["tcs", "tata consultancy"],
    "HDFCBANK": ["hdfc bank", "hdfcbank"],
    "INFY": ["infosys", "infy"],
    "ICICIBANK": ["icici bank", "icicibank"],
    "ITC": ["itc limited", "itc"],
    "SBIN": ["sbi", "state bank"],
    "BHARTIARTL": ["airtel", "bharti"],
    "TATAMOTORS": ["tata motors", "tatamotors"],
    "ADANIENT": ["adani", "adani enterprises"],
    "BAJFINANCE": ["bajaj finance"],
    "LT": ["larsen", "l&t"],
    "SUNPHARMA": ["sun pharma", "sunpharma"],
    "MARUTI": ["maruti", "maruti suzuki"],
    "WIPRO": ["wipro"],
    "HCLTECH": ["hcl tech", "hcltech"],
    "KOTAKBANK": ["kotak", "kotak bank"],
    "AXISBANK": ["axis bank"],
    "HINDUNILVR": ["hindustan unilever", "hul"],
    "TITAN": ["titan company", "titan"],
}


def _score_sentiment(text: str) -> dict:
    words = set(re.findall(r'\b\w+\b', text.lower()))
    pos_count = len(words & POSITIVE_WORDS)
    neg_count = len(words & NEGATIVE_WORDS)
    total = pos_count + neg_count
    if total == 0:
        return {"score": 0, "label": "Neutral", "confidence": "low"}
    raw_score = (pos_count - neg_count) / total
    if raw_score > 0.3:
        label = "Positive"
    elif raw_score < -0.3:
        label = "Negative"
    else:
        label = "Neutral"
    confidence = "high" if total >= 3 else ("medium" if total >= 2 else "low")
    return {"score": round(raw_score, 2), "label": label, "confidence": confidence}


def _match_stocks(text: str) -> list[str]:
    text_lower = text.lower()
    matched = []
    for symbol, keywords in STOCK_KEYWORDS.items():
        for kw in keywords:
            if kw in text_lower:
                matched.append(symbol)
                break
    return matched


async def _fetch_google_news_rss(query: str = "Indian stock market") -> list[dict]:
    cache_key = f"gnews:{query}"
    if cache_key in _cache:
        return _cache[cache_key]

    url = f"https://news.google.com/rss/search?q={query}&hl=en-IN&gl=IN&ceid=IN:en"
    try:
        async with httpx.AsyncClient(headers=HEADERS, timeout=10.0, follow_redirects=True) as client:
            resp = await client.get(url)
            resp.raise_for_status()
            xml = resp.text

            items = []
            for match in re.finditer(r'<item>(.*?)</item>', xml, re.DOTALL):
                item_xml = match.group(1)
                title_m = re.search(r'<title>(.*?)</title>', item_xml)
                link_m = re.search(r'<link/>\s*(https?://\S+)', item_xml)
                if not link_m:
                    link_m = re.search(r'<link>(.*?)</link>', item_xml)
                pub_m = re.search(r'<pubDate>(.*?)</pubDate>', item_xml)
                source_m = re.search(r'<source[^>]*>(.*?)</source>', item_xml)

                if title_m:
                    title = title_m.group(1).replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>').replace('&#39;', "'")
                    items.append({
                        "title": title,
                        "link": link_m.group(1) if link_m else "",
                        "published": pub_m.group(1) if pub_m else "",
                        "source": source_m.group(1) if source_m else "Google News",
                    })
                if len(items) >= 30:
                    break

            _cache[cache_key] = items
            return items
    except Exception as e:
        logger.warning(f"Google News RSS error: {e}")
        return []


@router.get("/news")
async def get_sentiment_news(query: str = Query("NSE BSE Indian stock market", description="Search query")):
    cache_key = f"sent_news:{query}"
    if cache_key in _cache:
        return _cache[cache_key]

    raw_news = await _fetch_google_news_rss(query)

    scored_news = []
    for item in raw_news:
        sentiment = _score_sentiment(item["title"])
        stocks = _match_stocks(item["title"])
        scored_news.append({
            **item,
            "sentiment": sentiment,
            "relatedStocks": stocks,
        })

    positive = sum(1 for n in scored_news if n["sentiment"]["label"] == "Positive")
    negative = sum(1 for n in scored_news if n["sentiment"]["label"] == "Negative")
    neutral = sum(1 for n in scored_news if n["sentiment"]["label"] == "Neutral")
    total = len(scored_news)

    if total > 0:
        mood_score = round(((positive - negative) / total) * 100, 1)
    else:
        mood_score = 0

    if mood_score > 20:
        overall = "Positive"
    elif mood_score < -20:
        overall = "Negative"
    else:
        overall = "Mixed"

    result = {
        "news": scored_news,
        "summary": {
            "total": total,
            "positive": positive,
            "negative": negative,
            "neutral": neutral,
            "moodScore": mood_score,
            "overall": overall,
        },
        "methodology": "Sentiment is scored using keyword matching against financial positive/negative word lists. Confidence depends on how many sentiment keywords appear in each headline.",
        "disclaimer": "Sentiment analysis is automated and may not capture nuance, sarcasm, or context. Always read the full article before making decisions.",
        "source": "Google News RSS (publicly available headlines)",
        "timestamp": datetime.utcnow().isoformat(),
    }
    _cache[cache_key] = result
    return result


@router.get("/stock/{symbol}")
async def get_stock_sentiment(symbol: str):
    query = f"{symbol} NSE stock"
    raw_news = await _fetch_google_news_rss(query)

    scored = []
    for item in raw_news:
        sentiment = _score_sentiment(item["title"])
        scored.append({**item, "sentiment": sentiment})

    positive = sum(1 for n in scored if n["sentiment"]["label"] == "Positive")
    negative = sum(1 for n in scored if n["sentiment"]["label"] == "Negative")

    return {
        "symbol": symbol.upper(),
        "news": scored[:15],
        "summary": {
            "total": len(scored),
            "positive": positive,
            "negative": negative,
            "neutral": len(scored) - positive - negative,
        },
        "disclaimer": "Automated sentiment based on headline keywords. Read full articles for accurate context.",
        "source": "Google News RSS",
        "timestamp": datetime.utcnow().isoformat(),
    }
