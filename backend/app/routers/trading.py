from fastapi import APIRouter
from datetime import datetime
from ..services.nse_service import nse_client
from ..services.analysis_service import (
    get_intraday_opportunities, get_short_term_picks,
    get_intraday_opportunities_yahoo, get_short_term_picks_yahoo,
)

router = APIRouter(prefix="/api/trading", tags=["trading"])


def _make_status(source: str = "NSE India + Technical Analysis"):
    return {
        "isOpen": nse_client.is_market_open(),
        "lastRefreshed": datetime.now().strftime("%H:%M:%S"),
        "dataSource": source,
    }


@router.get("/intraday")
async def intraday_opportunities():
    data = await get_intraday_opportunities(nse_client)
    if data:
        return {"data": data, "status": _make_status("NSE India + Technical Analysis"), "cached": False}
    data = await get_intraday_opportunities_yahoo()
    return {"data": data, "status": _make_status("Yahoo Finance + Technical Analysis"), "cached": False}


@router.get("/short-term")
async def short_term_picks():
    data = await get_short_term_picks(nse_client)
    if data:
        return {"data": data, "status": _make_status("NSE India + Technical Analysis"), "cached": False}
    data = await get_short_term_picks_yahoo()
    return {"data": data, "status": _make_status("Yahoo Finance + Technical Analysis"), "cached": False}
