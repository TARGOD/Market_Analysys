from fastapi import APIRouter
from datetime import datetime
from ..services.ipo_service import fetch_ipos

router = APIRouter(prefix="/api", tags=["ipo"])


def _format_issue_size(raw: str | None) -> str | None:
    """Convert raw share count or already-formatted size to readable format."""
    if not raw:
        return None
    # Already formatted (e.g. "₹1225.00 Cr")
    if "Cr" in raw or "₹" in raw:
        return raw
    # Raw number from NSE (share count, not rupees) — just show as-is
    try:
        val = float(raw.replace(",", ""))
        if val >= 10000000:
            return f"{val / 10000000:.2f} Cr shares"
        elif val >= 100000:
            return f"{val / 100000:.2f} L shares"
        return raw
    except ValueError:
        return raw


@router.get("/ipo")
async def get_ipos():
    data = await fetch_ipos()
    for ipo in data:
        # Round subscription values
        for key in ("subscriptionTotal", "subscriptionRetail", "subscriptionNII", "subscriptionQIB"):
            if key in ipo and isinstance(ipo[key], float):
                ipo[key] = round(ipo[key], 2)
        # Format issue size
        if "issueSize" in ipo:
            ipo["issueSize"] = _format_issue_size(ipo["issueSize"])
    return {
        "data": data,
        "status": {
            "isOpen": True,
            "lastRefreshed": datetime.now().strftime("%H:%M:%S"),
            "dataSource": "NSE India + InvestorGain",
        },
        "cached": False,
    }
