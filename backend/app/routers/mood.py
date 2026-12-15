from fastapi import APIRouter
from datetime import datetime
import logging

from ..services.yahoo_service import get_indices, get_nifty50_stocks, get_sector_performance
from cachetools import TTLCache

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/mood", tags=["mood"])
_cache: TTLCache = TTLCache(maxsize=10, ttl=120)


def _vix_score(vix_value: float) -> float:
    if vix_value <= 12:
        return 90
    if vix_value <= 15:
        return 75
    if vix_value <= 20:
        return 55
    if vix_value <= 25:
        return 40
    if vix_value <= 30:
        return 25
    return 10


def _breadth_score(advancing: int, total: int) -> float:
    if total == 0:
        return 50
    ratio = advancing / total
    return round(ratio * 100, 1)


def _momentum_score(stocks: list[dict]) -> float:
    if not stocks:
        return 50
    changes = [s["changePercent"] for s in stocks]
    avg = sum(changes) / len(changes)
    if avg > 1.5:
        return 85
    if avg > 0.5:
        return 70
    if avg > 0:
        return 55
    if avg > -0.5:
        return 45
    if avg > -1.5:
        return 30
    return 15


def _sector_score(sectors: list[dict]) -> float:
    if not sectors:
        return 50
    positive = sum(1 for s in sectors if s.get("change", 0) > 0)
    return round((positive / len(sectors)) * 100, 1)


def _strength_score(stocks: list[dict]) -> float:
    if not stocks:
        return 50
    strong_up = sum(1 for s in stocks if s["changePercent"] > 1)
    strong_down = sum(1 for s in stocks if s["changePercent"] < -1)
    total = strong_up + strong_down
    if total == 0:
        return 50
    return round((strong_up / total) * 100, 1)


def _get_mood_label(score: float) -> dict:
    if score >= 80:
        return {"label": "Extreme greed", "emoji": "🔥", "color": "#16a34a", "description": "Market is very bullish. Caution — extreme greed often precedes corrections."}
    if score >= 60:
        return {"label": "Greed", "emoji": "📈", "color": "#22c55e", "description": "Market sentiment is positive. Most indicators are bullish."}
    if score >= 45:
        return {"label": "Neutral", "emoji": "⚖️", "color": "#eab308", "description": "Market is balanced. No strong directional bias."}
    if score >= 25:
        return {"label": "Fear", "emoji": "📉", "color": "#ef4444", "description": "Market sentiment is negative. Caution is warranted."}
    return {"label": "Extreme fear", "emoji": "😱", "color": "#dc2626", "description": "Market is very bearish. Historically, extreme fear can signal buying opportunities — but always do your own research."}


@router.get("/index")
async def get_mood_index():
    if "mood_index" in _cache:
        return _cache["mood_index"]

    indices = await get_indices()
    stocks = await get_nifty50_stocks()
    sectors = await get_sector_performance()

    vix_val = None
    nifty_change = 0
    for idx in indices:
        if "VIX" in idx.get("name", ""):
            vix_val = idx.get("value", 20)
        if "NIFTY 50" in idx.get("name", ""):
            nifty_change = idx.get("changePercent", 0)

    advancing = sum(1 for s in stocks if s["changePercent"] > 0)
    declining = sum(1 for s in stocks if s["changePercent"] < 0)
    total = len(stocks)

    vix_s = _vix_score(vix_val) if vix_val else 50
    breadth_s = _breadth_score(advancing, total)
    momentum_s = _momentum_score(stocks)
    sector_s = _sector_score(sectors)
    strength_s = _strength_score(stocks)

    composite = round(
        vix_s * 0.30 + breadth_s * 0.25 + momentum_s * 0.20 + sector_s * 0.15 + strength_s * 0.10, 1
    )

    mood_info = _get_mood_label(composite)

    components = [
        {
            "name": "India VIX",
            "value": round(vix_val, 2) if vix_val else None,
            "score": vix_s,
            "weight": "30%",
            "explanation": f"VIX at {round(vix_val, 1) if vix_val else 'N/A'} — {'low fear' if vix_s > 60 else 'elevated fear' if vix_s < 40 else 'moderate volatility'}",
        },
        {
            "name": "Market breadth",
            "value": f"{advancing}/{declining}",
            "score": breadth_s,
            "weight": "25%",
            "explanation": f"{advancing} advancing vs {declining} declining out of {total} NIFTY 50 stocks",
        },
        {
            "name": "Price momentum",
            "value": f"{round(sum(s['changePercent'] for s in stocks) / len(stocks), 2) if stocks else 0}%",
            "score": momentum_s,
            "weight": "20%",
            "explanation": f"Average NIFTY 50 stock change today",
        },
        {
            "name": "Sector trend",
            "value": f"{sum(1 for s in sectors if s.get('change', 0) > 0)}/{len(sectors)}",
            "score": sector_s,
            "weight": "15%",
            "explanation": f"{sum(1 for s in sectors if s.get('change', 0) > 0)} of {len(sectors)} sectors are positive",
        },
        {
            "name": "Move strength",
            "value": f"{sum(1 for s in stocks if s['changePercent'] > 1)} strong up",
            "score": strength_s,
            "weight": "10%",
            "explanation": f"Ratio of stocks with >1% gain vs >1% loss",
        },
    ]

    result = {
        "score": composite,
        "mood": mood_info,
        "components": components,
        "market": {
            "niftyChange": nifty_change,
            "vix": round(vix_val, 2) if vix_val else None,
            "advancing": advancing,
            "declining": declining,
        },
        "methodology": "Composite of 5 indicators: India VIX (30%), market breadth (25%), price momentum (20%), sector trend (15%), and move strength (10%). Score 0-100, where 0 is extreme fear and 100 is extreme greed.",
        "disclaimer": "This is a sentiment gauge, not investment advice. Market mood can shift rapidly. Always do your own research before making investment decisions.",
        "dataType": "delayed (~15 min)",
        "timestamp": datetime.utcnow().isoformat(),
    }
    _cache["mood_index"] = result
    return result
