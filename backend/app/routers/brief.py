from fastapi import APIRouter
from datetime import datetime
from ..services.nse_service import nse_client, _cache as nse_cache
from ..services.analysis_service import get_daily_brief, _cache as analysis_cache
from ..services.news_service import _cache as news_cache
from ..services.ipo_service import _cache as ipo_cache

router = APIRouter(prefix="/api", tags=["brief"])


@router.get("/brief")
async def daily_brief():
    data = await get_daily_brief(nse_client)
    return {
        "data": data,
        "status": {
            "isOpen": nse_client.is_market_open(),
            "lastRefreshed": datetime.now().strftime("%H:%M:%S"),
            "dataSource": "NSE India + Analysis",
        },
        "cached": False,
    }


@router.post("/refresh")
async def refresh_data():
    nse_cache.clear()
    analysis_cache.clear()
    news_cache.clear()
    ipo_cache.clear()
    return {"message": "All caches cleared", "timestamp": datetime.now().isoformat()}
