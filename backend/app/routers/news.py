from fastapi import APIRouter, Query
from datetime import datetime
from ..services.news_service import fetch_news

router = APIRouter(prefix="/api", tags=["news"])


@router.get("/news")
async def get_news(category: str | None = Query(None)):
    data = await fetch_news(category)
    return {
        "data": data,
        "status": {
            "isOpen": True,
            "lastRefreshed": datetime.now().strftime("%H:%M:%S"),
            "dataSource": "Economic Times, Moneycontrol",
        },
        "cached": False,
    }
