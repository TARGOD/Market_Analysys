"""Virtual trading API: morning scanner, EOD checker, weekly review.

Endpoints:
  POST /api/trader/scan          — run morning scan (or fetch today's)
  POST /api/trader/eod-check     — run EOD check on today's picks
  GET  /api/trader/journal       — get journal entries (last N days)
  GET  /api/trader/journal/{date} — get specific day's journal
  GET  /api/trader/review        — get performance review (last N days)
  GET  /api/trader/stats          — quick stats (win rate, P&L, equity)
"""

import json
import sys
from datetime import date, datetime, timedelta
from pathlib import Path
from fastapi import APIRouter, Query, HTTPException
from pydantic import BaseModel
from typing import Optional

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent.parent / "trader"))

router = APIRouter(prefix="/api/trader", tags=["virtual-trader"])

JOURNAL_DIR = Path(__file__).resolve().parent.parent.parent.parent / "trader" / "journal"
JOURNAL_DIR.mkdir(parents=True, exist_ok=True)


def _load_journal(d: date) -> dict | None:
    f = JOURNAL_DIR / f"{d.isoformat()}.json"
    if f.exists():
        with open(f) as fh:
            return json.load(fh)
    return None


@router.post("/scan")
async def run_scan():
    """Run morning scanner or return today's existing scan."""
    try:
        from morning_scanner import run_scan as _scan
        result = _scan()
        return {
            "status": "ok",
            "date": result["date"],
            "picks_count": len(result["picks"]),
            "picks": result["picks"],
            "stocks_scanned": result["stocks_scanned"],
            "setups_found": result["setups_found"],
        }
    except Exception as e:
        raise HTTPException(500, f"Scanner error: {str(e)[:200]}")


@router.post("/eod-check")
async def run_eod_check(target_date: Optional[str] = None):
    """Run EOD check on a day's picks."""
    try:
        from eod_checker import run_eod_check as _check
        d = date.fromisoformat(target_date) if target_date else date.today()
        result = _check(d)
        if result is None:
            raise HTTPException(404, f"No journal found for {d.isoformat()}")
        return {
            "status": "ok",
            "date": result["date"],
            "daily_pnl": result["daily_pnl"],
            "results": result["results"],
            "algorithm_scores": result["algorithm_scores"],
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, f"EOD check error: {str(e)[:200]}")


@router.get("/journal")
async def get_journal(days: int = Query(7, ge=1, le=90)):
    """Get journal entries for the last N days."""
    entries = []
    today = date.today()
    for i in range(days):
        d = today - timedelta(days=i)
        j = _load_journal(d)
        if j:
            entries.append({
                "date": j["date"],
                "status": j.get("status", "UNKNOWN"),
                "picks_count": len(j.get("picks", [])),
                "daily_pnl": j.get("daily_pnl", 0),
                "wins": sum(1 for r in j.get("results", []) if r.get("outcome") == "WIN"),
                "losses": sum(1 for r in j.get("results", []) if r.get("outcome") == "LOSS"),
            })
    return {"entries": entries, "total_days": len(entries)}


@router.get("/journal/{target_date}")
async def get_journal_day(target_date: str):
    """Get a specific day's full journal."""
    try:
        d = date.fromisoformat(target_date)
    except ValueError:
        raise HTTPException(400, "Invalid date format. Use YYYY-MM-DD.")
    j = _load_journal(d)
    if not j:
        raise HTTPException(404, f"No journal for {target_date}")
    return j


@router.get("/review")
async def get_review(days: int = Query(7, ge=1, le=90)):
    """Get performance review for the last N days."""
    try:
        from weekly_review import load_journals, compute_review
        end = date.today()
        start = end - timedelta(days=days - 1)
        journals = load_journals(start, end)
        if not journals:
            return {"error": "No closed journal entries found", "trading_days": 0}
        review = compute_review(journals)
        return review
    except Exception as e:
        raise HTTPException(500, f"Review error: {str(e)[:200]}")


@router.get("/stats")
async def get_stats():
    """Quick stats: running totals across all journal entries."""
    today = date.today()
    total_pnl = 0
    total_trades = 0
    wins = 0
    losses = 0
    trading_days = 0
    algo_pnl: dict[str, float] = {}

    for i in range(90):
        d = today - timedelta(days=i)
        j = _load_journal(d)
        if j and j.get("status") == "CLOSED":
            trading_days += 1
            total_pnl += j.get("daily_pnl", 0)
            for r in j.get("results", []):
                if r.get("outcome") in ("WIN", "LOSS", "SCRATCH"):
                    total_trades += 1
                if r.get("outcome") == "WIN":
                    wins += 1
                elif r.get("outcome") == "LOSS":
                    losses += 1
                setup = r.get("setup", "unknown")
                algo_pnl[setup] = algo_pnl.get(setup, 0) + r.get("pnl", 0)

    win_rate = wins / total_trades * 100 if total_trades > 0 else 0

    return {
        "trading_days": trading_days,
        "total_trades": total_trades,
        "wins": wins,
        "losses": losses,
        "win_rate": round(win_rate, 1),
        "total_pnl": round(total_pnl, 2),
        "balance": round(100_000 + total_pnl, 2),
        "best_algorithm": max(algo_pnl, key=algo_pnl.get) if algo_pnl else None,
        "worst_algorithm": min(algo_pnl, key=algo_pnl.get) if algo_pnl else None,
    }
