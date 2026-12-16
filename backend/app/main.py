import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from .routers import market, trading, news, ipo, brief, analytics, technicals, mood, sentiment, deepdive, tradetools, virtual_trader
from .services.nse_service import nse_client

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)

STATIC_DIR = Path(__file__).resolve().parent.parent / "static"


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
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "https://targod.github.io",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(market.router)
app.include_router(trading.router)
app.include_router(news.router)
app.include_router(ipo.router)
app.include_router(brief.router)
app.include_router(analytics.router)
app.include_router(technicals.router)
app.include_router(mood.router)
app.include_router(sentiment.router)
app.include_router(deepdive.router)
app.include_router(tradetools.router)
app.include_router(virtual_trader.router)


@app.get("/api/health")
async def health():
    return {
        "status": "healthy",
        "service": "StockPulse API",
        "market_open": nse_client.is_market_open(),
    }


if STATIC_DIR.is_dir():
    app.mount("/assets", StaticFiles(directory=STATIC_DIR / "assets"), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(request: Request, full_path: str):
        file_path = STATIC_DIR / full_path
        if file_path.is_file():
            return FileResponse(file_path)
        return FileResponse(STATIC_DIR / "index.html")
