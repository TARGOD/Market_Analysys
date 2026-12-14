from pydantic import BaseModel
from typing import Optional
from enum import Enum


class DataType(str, Enum):
    LIVE = "live"
    DELAYED = "delayed"
    EOD = "eod"


class MarketStatus(BaseModel):
    is_open: bool
    next_open_time: Optional[str] = None
    last_refreshed: str
    data_source: str


class IndexData(BaseModel):
    name: str
    value: float
    change: float
    change_percent: float
    last_updated: str
    data_type: DataType


class StockMover(BaseModel):
    symbol: str
    name: str
    price: float
    change: float
    change_percent: float
    volume: int
    relative_volume: Optional[float] = None
    sector: Optional[str] = None
    reason: Optional[str] = None


class SectorPerformance(BaseModel):
    name: str
    change: float
    top_gainer: Optional[str] = None
    top_loser: Optional[str] = None


class IntradayOpportunity(BaseModel):
    symbol: str
    name: str
    price: float
    direction: str
    reasoning: str
    entry_zone: str
    stop_loss: float
    targets: list[float]
    risk_reward: str
    confidence: str
    indicators: list[str]
    timestamp: str


class NewsItem(BaseModel):
    id: str
    title: str
    summary: str
    source: str
    source_url: str
    category: str
    affected_companies: list[str]
    impact: str
    published_at: str


class IPOData(BaseModel):
    name: str
    status: str
    type: str
    price_band: str
    lot_size: int
    open_date: str
    close_date: str
    listing_date: Optional[str] = None
    listing_price: Optional[float] = None
    listing_gain: Optional[float] = None
    subscription_qib: Optional[float] = None
    subscription_nii: Optional[float] = None
    subscription_retail: Optional[float] = None
    subscription_total: Optional[float] = None
    gmp: Optional[float] = None
    gmp_updated_at: Optional[str] = None


class ShortTermPick(BaseModel):
    symbol: str
    name: str
    price: float
    horizon: str
    direction: str
    target_price: float
    stop_loss: float
    reasoning: str
    technical_signals: list[str]
    fundamental_factors: list[str]
    confidence: str
    created_at: str


class DailyBrief(BaseModel):
    date: str
    market_direction: str
    strongest_sector: str
    weakest_sector: str
    intraday_watchlist: list[str]
    ipo_watch: list[str]
    key_news: list[str]
    risks: list[str]
    conclusion: str


class ApiResponse(BaseModel):
    data: object
    status: MarketStatus
    cached: bool = False
