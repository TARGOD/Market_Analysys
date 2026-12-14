import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .routers import market, trading, news, ipo, brief
from .services.nse_service import nse_client

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logging.info("StockPulse backend starting...")
    yield
    await nse_client.close()
    logging.info("StockPulse backend shutting down.")


app = FastAPI(
    title="StockPulse API",
    description="Indian Stock Market Intelligence Platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(market.router)
app.include_router(trading.router)
app.include_router(news.router)
app.include_router(ipo.router)
app.include_router(brief.router)


@app.get("/api/health")
async def health():
    return {
        "status": "healthy",
        "service": "StockPulse API",
        "market_open": nse_client.is_market_open(),
    }
