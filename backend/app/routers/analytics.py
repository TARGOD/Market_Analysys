from fastapi import APIRouter, Query
from datetime import datetime
import logging

from ..services.yahoo_service import get_nifty50_stocks, get_sector_performance, _fetch_many, _parse_stock, HEADERS
from cachetools import TTLCache

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/analytics", tags=["analytics"])

_cache: TTLCache = TTLCache(maxsize=20, ttl=120)

SECTOR_MAP = {
    "RELIANCE": "Energy", "ONGC": "Energy", "BPCL": "Energy",
    "TCS": "IT", "INFY": "IT", "WIPRO": "IT", "HCLTECH": "IT", "TECHM": "IT",
    "HDFCBANK": "Banking", "ICICIBANK": "Banking", "KOTAKBANK": "Banking",
    "AXISBANK": "Banking", "INDUSINDBK": "Banking", "SBIN": "Banking",
    "BAJFINANCE": "Finance", "BAJAJFINSV": "Finance", "HDFCLIFE": "Finance",
    "SBILIFE": "Finance", "SHRIRAMFIN": "Finance",
    "HINDUNILVR": "FMCG", "ITC": "FMCG", "NESTLEIND": "FMCG",
    "BRITANNIA": "FMCG", "TATACONSUM": "FMCG",
    "BHARTIARTL": "Telecom",
    "LT": "Infrastructure", "GRASIM": "Infrastructure", "ULTRACEMCO": "Infrastructure",
    "ADANIENT": "Infrastructure", "ADANIPORTS": "Infrastructure",
    "ASIANPAINT": "Consumer", "TITAN": "Consumer",
    "MARUTI": "Auto", "TATAMOTORS": "Auto", "M&M": "Auto",
    "EICHERMOT": "Auto", "HEROMOTOCO": "Auto",
    "SUNPHARMA": "Pharma", "DRREDDY": "Pharma", "CIPLA": "Pharma",
    "APOLLOHOSP": "Pharma", "DIVISLAB": "Pharma",
    "NTPC": "Power", "POWERGRID": "Power",
    "COALINDIA": "Mining", "JSWSTEEL": "Metals", "TATASTEEL": "Metals",
    "HINDALCO": "Metals",
}

MCAP_WEIGHTS = {
    "RELIANCE": 17.0, "TCS": 12.5, "HDFCBANK": 11.0, "INFY": 7.5, "ICICIBANK": 7.0,
    "HINDUNILVR": 5.5, "ITC": 4.8, "SBIN": 4.5, "BHARTIARTL": 4.0, "KOTAKBANK": 3.5,
    "LT": 3.3, "AXISBANK": 3.0, "BAJFINANCE": 2.8, "MARUTI": 2.5, "SUNPHARMA": 2.5,
    "TITAN": 2.3, "HCLTECH": 2.2, "ASIANPAINT": 2.0, "NESTLEIND": 1.8, "WIPRO": 1.8,
    "NTPC": 1.7, "ULTRACEMCO": 1.6, "M&M": 1.5, "TATAMOTORS": 1.5, "ONGC": 1.4,
    "POWERGRID": 1.3, "BAJAJFINSV": 1.2, "ADANIENT": 1.2, "ADANIPORTS": 1.1, "TATASTEEL": 1.0,
    "JSWSTEEL": 1.0, "COALINDIA": 0.9, "HINDALCO": 0.9, "INDUSINDBK": 0.8, "TECHM": 0.8,
    "GRASIM": 0.8, "DRREDDY": 0.7, "CIPLA": 0.7, "APOLLOHOSP": 0.7, "EICHERMOT": 0.6,
    "DIVISLAB": 0.6, "BPCL": 0.6, "HEROMOTOCO": 0.5, "BRITANNIA": 0.5, "TATACONSUM": 0.5,
    "SHRIRAMFIN": 0.4, "HDFCLIFE": 0.4, "SBILIFE": 0.4,
}


@router.get("/heatmap")
async def get_heatmap():
    if "heatmap" in _cache:
        return _cache["heatmap"]

    stocks = await get_nifty50_stocks()
    sectors = {}
    for s in stocks:
        sym = s["symbol"]
        sector = SECTOR_MAP.get(sym, "Other")
        weight = MCAP_WEIGHTS.get(sym, 0.5)
        if sector not in sectors:
            sectors[sector] = {"name": sector, "stocks": [], "totalWeight": 0, "avgChange": 0}
        sectors[sector]["stocks"].append({
            "symbol": sym,
            "name": s["name"],
            "price": s["price"],
            "change": s["change"],
            "changePercent": s["changePercent"],
            "volume": s["volume"],
            "weight": weight,
        })
        sectors[sector]["totalWeight"] += weight

    for sec in sectors.values():
        if sec["stocks"]:
            sec["avgChange"] = round(
                sum(st["changePercent"] for st in sec["stocks"]) / len(sec["stocks"]), 2
            )
        sec["stocks"].sort(key=lambda x: x["weight"], reverse=True)

    result = {
        "data": sorted(sectors.values(), key=lambda x: x["totalWeight"], reverse=True),
        "timestamp": datetime.utcnow().isoformat(),
        "totalStocks": len(stocks),
    }
    _cache["heatmap"] = result
    return result


@router.get("/screener")
async def get_screener(
    sort_by: str = Query("changePercent", description="Sort field"),
    direction: str = Query("desc", description="asc or desc"),
    min_change: float = Query(None, description="Min % change"),
    max_change: float = Query(None, description="Max % change"),
    sector: str = Query(None, description="Filter by sector"),
    volume_spike: bool = Query(False, description="Only volume spikes (>2x avg)"),
):
    if "screener_base" in _cache:
        stocks = _cache["screener_base"]
    else:
        raw = await get_nifty50_stocks()
        stocks = []
        for s in raw:
            sym = s["symbol"]
            sec = SECTOR_MAP.get(sym, "Other")
            day_range = s["dayHigh"] - s["dayLow"] if s["dayHigh"] and s["dayLow"] else 0
            day_range_pct = round((day_range / s["price"]) * 100, 2) if s["price"] > 0 else 0
            dist_from_high = round(((s["dayHigh"] - s["price"]) / s["dayHigh"]) * 100, 2) if s["dayHigh"] > 0 else 0

            stocks.append({
                **s,
                "sector": sec,
                "dayRangePct": day_range_pct,
                "distFromHigh": dist_from_high,
                "mcapWeight": MCAP_WEIGHTS.get(sym, 0.5),
            })
        _cache["screener_base"] = stocks

    filtered = stocks[:]
    if min_change is not None:
        filtered = [s for s in filtered if s["changePercent"] >= min_change]
    if max_change is not None:
        filtered = [s for s in filtered if s["changePercent"] <= max_change]
    if sector:
        filtered = [s for s in filtered if s["sector"].lower() == sector.lower()]

    reverse = direction == "desc"
    filtered.sort(key=lambda x: x.get(sort_by, 0) or 0, reverse=reverse)

    return {
        "data": filtered,
        "total": len(filtered),
        "filters": {"sort_by": sort_by, "direction": direction, "sector": sector},
        "sectors": sorted(set(SECTOR_MAP.values())),
    }


@router.get("/breadth")
async def get_breadth():
    if "breadth" in _cache:
        return _cache["breadth"]

    stocks = await get_nifty50_stocks()
    advancing = sum(1 for s in stocks if s["changePercent"] > 0)
    declining = sum(1 for s in stocks if s["changePercent"] < 0)
    unchanged = len(stocks) - advancing - declining

    changes = [s["changePercent"] for s in stocks]
    avg_change = round(sum(changes) / len(changes), 2) if changes else 0

    up_strong = sum(1 for s in stocks if s["changePercent"] > 1)
    down_strong = sum(1 for s in stocks if s["changePercent"] < -1)

    up_above_prev = sum(1 for s in stocks if s["price"] > s["prevClose"] and s["prevClose"] > 0)
    pct_above_prev = round((up_above_prev / len(stocks)) * 100, 1) if stocks else 0

    top5 = sorted(stocks, key=lambda x: x["changePercent"], reverse=True)[:5]
    bottom5 = sorted(stocks, key=lambda x: x["changePercent"])[:5]

    sectors_perf = await get_sector_performance()
    sector_adv = sum(1 for s in sectors_perf if s["change"] > 0)
    sector_dec = len(sectors_perf) - sector_adv

    result = {
        "data": {
            "advancing": advancing,
            "declining": declining,
            "unchanged": unchanged,
            "total": len(stocks),
            "advanceDeclineRatio": round(advancing / declining, 2) if declining > 0 else advancing,
            "avgChange": avg_change,
            "strongUp": up_strong,
            "strongDown": down_strong,
            "pctAbovePrevClose": pct_above_prev,
            "sectorAdvancing": sector_adv,
            "sectorDeclining": sector_dec,
            "topPerformers": [{"symbol": s["symbol"], "change": s["changePercent"]} for s in top5],
            "bottomPerformers": [{"symbol": s["symbol"], "change": s["changePercent"]} for s in bottom5],
        },
        "timestamp": datetime.utcnow().isoformat(),
    }
    _cache["breadth"] = result
    return result


@router.get("/why-moving")
async def why_moving():
    if "why_moving" in _cache:
        return _cache["why_moving"]

    stocks = await get_nifty50_stocks()
    big_movers = [s for s in stocks if abs(s["changePercent"]) >= 2.0]
    big_movers.sort(key=lambda x: abs(x["changePercent"]), reverse=True)

    if not big_movers:
        big_movers = sorted(stocks, key=lambda x: abs(x["changePercent"]), reverse=True)[:5]

    movers_with_context = []
    for s in big_movers[:10]:
        direction = "surging" if s["changePercent"] > 0 else "falling"
        vol_signal = "High volume" if s["volume"] > 1_000_000 else "Normal volume"
        price_zone = "near day high" if s["price"] >= s["dayHigh"] * 0.98 else (
            "near day low" if s["price"] <= s["dayLow"] * 1.02 else "mid-range"
        )

        reasons = []
        if abs(s["changePercent"]) > 3:
            reasons.append(f"Large {abs(s['changePercent']):.1f}% move — likely news-driven")
        if s["volume"] > 2_000_000:
            reasons.append("Very high volume indicates institutional activity")
        sec = SECTOR_MAP.get(s["symbol"], "Other")
        reasons.append(f"Part of {sec} sector — check sector-wide moves")
        reasons.append("Check Moneycontrol/ET for company-specific news")

        movers_with_context.append({
            **s,
            "sector": SECTOR_MAP.get(s["symbol"], "Other"),
            "direction": direction,
            "volumeSignal": vol_signal,
            "priceZone": price_zone,
            "possibleReasons": reasons,
        })

    result = {
        "data": movers_with_context,
        "note": "Reasons are observations based on price/volume patterns, not confirmed news. Always verify with official sources.",
        "timestamp": datetime.utcnow().isoformat(),
    }
    _cache["why_moving"] = result
    return result


@router.get("/fii-dii")
async def fii_dii_activity():
    return {
        "data": {
            "note": "FII/DII data requires NSE India access (geo-blocked from international servers). Connect from an Indian server for live data.",
            "status": "pending_data_source",
            "explanation": "FII (Foreign Institutional Investors) and DII (Domestic Institutional Investors) buy/sell data is published daily by NSE India after market hours. This data is the #1 sentiment indicator for Indian markets.",
            "whatItShows": [
                "Daily net buy/sell by FII and DII",
                "Cash market and F&O segment breakdown",
                "Trend over last 10/30 trading days",
                "Correlation with NIFTY 50 movements",
            ],
            "source": "NSE India (nse.india.com)",
        },
        "timestamp": datetime.utcnow().isoformat(),
    }
