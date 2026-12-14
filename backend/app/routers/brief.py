from fastapi import APIRouter
from datetime import datetime
from ..services.nse_service import nse_client
from ..services.analysis_service import get_daily_brief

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
    return {"message": "Refresh triggered"}
