from fastapi import APIRouter
from datetime import datetime
from ..services.nse_service import nse_client
from ..services.analysis_service import get_intraday_opportunities, get_short_term_picks

router = APIRouter(prefix="/api/trading", tags=["trading"])


def _make_status():
    return {
        "isOpen": nse_client.is_market_open(),
        "lastRefreshed": datetime.now().strftime("%H:%M:%S"),
        "dataSource": "NSE India + Technical Analysis",
    }


@router.get("/intraday")
async def intraday_opportunities():
    data = await get_intraday_opportunities(nse_client)
    return {"data": data, "status": _make_status(), "cached": False}


@router.get("/short-term")
async def short_term_picks():
    data = await get_short_term_picks(nse_client)
    return {"data": data, "status": _make_status(), "cached": False}
