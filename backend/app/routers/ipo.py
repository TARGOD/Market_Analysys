from fastapi import APIRouter
from datetime import datetime
from ..services.ipo_service import fetch_ipos

router = APIRouter(prefix="/api", tags=["ipo"])


@router.get("/ipo")
async def get_ipos():
    data = await fetch_ipos()
    # Round subscription values for cleaner display
    for ipo in data:
        for key in ("subscriptionTotal", "subscriptionRetail", "subscriptionNII", "subscriptionQIB"):
            if key in ipo and isinstance(ipo[key], float):
                ipo[key] = round(ipo[key], 2)
    return {
        "data": data,
        "status": {
            "isOpen": True,
            "lastRefreshed": datetime.now().strftime("%H:%M:%S"),
            "dataSource": "NSE India + InvestorGain",
        },
        "cached": False,
    }
