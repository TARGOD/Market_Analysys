from fastapi import APIRouter, Query
from datetime import datetime
from ..services.nse_service import nse_client

router = APIRouter(prefix="/api/market", tags=["market"])


def _make_status():
    return {
        "isOpen": nse_client.is_market_open(),
        "lastRefreshed": datetime.now().strftime("%H:%M:%S"),
        "dataSource": "NSE India",
    }


@router.get("/indices")
async def get_indices():
    data = await nse_client.get_indices()
    return {"data": data, "status": _make_status(), "cached": False}


@router.get("/gainers")
async def get_gainers(segment: str | None = Query(None)):
    data = await nse_client.get_gainers(segment)
    return {"data": data, "status": _make_status(), "cached": False}


@router.get("/losers")
async def get_losers(segment: str | None = Query(None)):
    data = await nse_client.get_losers(segment)
    return {"data": data, "status": _make_status(), "cached": False}


@router.get("/active")
async def get_most_active():
    data = await nse_client.get_most_active()
    return {"data": data, "status": _make_status(), "cached": False}


@router.get("/sectors")
async def get_sectors():
    data = await nse_client.get_sector_performance()
    return {"data": data, "status": _make_status(), "cached": False}
