import logging
from fastapi import APIRouter, Query
from datetime import datetime
from ..services.nse_service import nse_client
from ..services import yahoo_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/market", tags=["market"])


def _make_status(source: str = "NSE India"):
    return {
        "isOpen": nse_client.is_market_open(),
        "lastRefreshed": datetime.now().strftime("%H:%M:%S"),
        "dataSource": source,
    }


@router.get("/indices")
async def get_indices():
    data = await nse_client.get_indices()
    if data:
        return {"data": data, "status": _make_status("NSE India"), "cached": False}
    logger.info("NSE indices empty, falling back to Yahoo Finance")
    data = await yahoo_service.get_indices()
    return {"data": data, "status": _make_status("Yahoo Finance (delayed ~15 min)"), "cached": False}


@router.get("/gainers")
async def get_gainers(segment: str | None = Query(None)):
    data = await nse_client.get_gainers(segment)
    if data:
        return {"data": data, "status": _make_status("NSE India"), "cached": False}
    logger.info("NSE gainers empty, falling back to Yahoo Finance")
    data = await yahoo_service.get_gainers()
    return {"data": data, "status": _make_status("Yahoo Finance (delayed ~15 min)"), "cached": False}


@router.get("/losers")
async def get_losers(segment: str | None = Query(None)):
    data = await nse_client.get_losers(segment)
    if data:
        return {"data": data, "status": _make_status("NSE India"), "cached": False}
    logger.info("NSE losers empty, falling back to Yahoo Finance")
    data = await yahoo_service.get_losers()
    return {"data": data, "status": _make_status("Yahoo Finance (delayed ~15 min)"), "cached": False}


@router.get("/active")
async def get_most_active():
    data = await nse_client.get_most_active()
    if data:
        return {"data": data, "status": _make_status("NSE India"), "cached": False}
    logger.info("NSE active empty, falling back to Yahoo Finance")
    data = await yahoo_service.get_most_active()
    return {"data": data, "status": _make_status("Yahoo Finance (delayed ~15 min)"), "cached": False}


@router.get("/sectors")
async def get_sectors():
    data = await nse_client.get_sector_performance()
    if data:
        return {"data": data, "status": _make_status("NSE India"), "cached": False}
    logger.info("NSE sectors empty, falling back to Yahoo Finance")
    data = await yahoo_service.get_sector_performance()
    return {"data": data, "status": _make_status("Yahoo Finance (delayed ~15 min)"), "cached": False}
