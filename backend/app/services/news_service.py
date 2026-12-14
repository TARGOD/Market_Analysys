import httpx
import logging
from datetime import datetime
from cachetools import TTLCache
from bs4 import BeautifulSoup
import hashlib
import re

logger = logging.getLogger(__name__)

_cache: TTLCache = TTLCache(maxsize=50, ttl=300)


async def fetch_news(category: str | None = None) -> list[dict]:
    cache_key = f"news_{category or 'all'}"
    if cache_key in _cache:
        return _cache[cache_key]

    all_news = []

    try:
        et_news = await _fetch_et_markets()
        all_news.extend(et_news)
    except Exception as e:
        logger.warning(f"ET Markets fetch failed: {e}")

    try:
        mc_news = await _fetch_moneycontrol()
        all_news.extend(mc_news)
    except Exception as e:
        logger.warning(f"Moneycontrol fetch failed: {e}")

    all_news = _deduplicate(all_news)

    if category:
        all_news = [n for n in all_news if n["category"].lower() == category.lower()]

    all_news.sort(key=lambda x: x["publishedAt"], reverse=True)
    all_news = all_news[:50]

    _cache[cache_key] = all_news
    return all_news


async def _fetch_et_markets() -> list[dict]:
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    }
    async with httpx.AsyncClient(headers=headers, timeout=10.0) as client:
        resp = await client.get("https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms")
        resp.raise_for_status()

    soup = BeautifulSoup(resp.text, "lxml-xml")
    items = soup.find_all("item")
    results = []
    for item in items[:20]:
        title = item.find("title")
        desc = item.find("description")
        link = item.find("link")
        pub_date = item.find("pubDate")
        if title:
            results.append({
                "id": hashlib.md5(title.text.encode()).hexdigest()[:12],
                "title": title.text.strip(),
                "summary": _strip_html(desc.text)[:200] if desc else "",
                "source": "Economic Times",
                "sourceUrl": link.text.strip() if link else "",
                "category": _categorize_news(title.text),
                "affectedCompanies": [],
                "impact": "neutral",
                "publishedAt": pub_date.text.strip() if pub_date else datetime.now().isoformat(),
            })
    return results


async def _fetch_moneycontrol() -> list[dict]:
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    }
    async with httpx.AsyncClient(headers=headers, timeout=10.0) as client:
        resp = await client.get("https://www.moneycontrol.com/rss/marketreports.xml")
        resp.raise_for_status()

    soup = BeautifulSoup(resp.text, "lxml-xml")
    items = soup.find_all("item")
    results = []
    for item in items[:20]:
        title = item.find("title")
        desc = item.find("description")
        link = item.find("link")
        pub_date = item.find("pubDate")
        if title:
            results.append({
                "id": hashlib.md5(title.text.encode()).hexdigest()[:12],
                "title": _strip_html(title.text),
                "summary": _strip_html(desc.text)[:200] if desc else "",
                "source": "Moneycontrol",
                "sourceUrl": link.text.strip() if link else "",
                "category": _categorize_news(title.text),
                "affectedCompanies": [],
                "impact": _assess_impact(title.text),
                "publishedAt": pub_date.text.strip() if pub_date else datetime.now().isoformat(),
            })
    return results


def _strip_html(text: str) -> str:
    clean = re.sub(r'<[^>]+>', '', text)
    clean = clean.replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">")
    clean = clean.replace("&quot;", '"').replace("&#39;", "'").replace("&apos;", "'")
    clean = re.sub(r'#39;', "'", clean)
    clean = re.sub(r'&#?\w+;', ' ', clean)
    return re.sub(r'\s+', ' ', clean).strip()


def _categorize_news(title: str) -> str:
    t = title.lower()
    if any(w in t for w in ["rbi", "reserve bank", "repo rate", "monetary policy"]):
        return "RBI"
    if any(w in t for w in ["global", "us market", "wall street", "dow", "nasdaq", "fed", "china"]):
        return "Global"
    if any(w in t for w in ["q1", "q2", "q3", "q4", "earnings", "profit", "revenue", "result"]):
        return "Earnings"
    if any(w in t for w in ["merger", "acquisition", "buyout", "takeover", "stake"]):
        return "M&A"
    if any(w in t for w in ["sebi", "regulation", "compliance", "policy", "govt", "budget", "tax"]):
        return "Regulatory"
    if any(w in t for w in ["nifty", "sensex", "market", "index", "rally", "crash", "bull", "bear"]):
        return "Markets"
    return "Company"


def _assess_impact(title: str) -> str:
    t = title.lower()
    positive = ["rally", "surge", "gain", "jump", "soar", "rise", "high", "record", "boom", "upgrade"]
    negative = ["crash", "fall", "drop", "decline", "loss", "low", "slump", "down", "sell-off", "downgrade"]
    if any(w in t for w in positive):
        return "positive"
    if any(w in t for w in negative):
        return "negative"
    return "neutral"


def _deduplicate(news: list[dict]) -> list[dict]:
    seen_titles: set[str] = set()
    unique = []
    for item in news:
        normalized = item["title"].lower().strip()[:50]
        if normalized not in seen_titles:
            seen_titles.add(normalized)
            unique.append(item)
    return unique
