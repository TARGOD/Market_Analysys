from fastapi import APIRouter
from datetime import datetime
from ..services.ipo_service import fetch_ipos

router = APIRouter(prefix="/api", tags=["ipo"])


@router.get("/ipo")
async def get_ipos():
    data = await fetch_ipos()
    return {
        "data": data,
        "status": {
            "isOpen": True,
            "lastRefreshed": datetime.now().strftime("%H:%M:%S"),
            "dataSource": "NSE India, Chittorgarh",
        },
        "cached": False,
    }
