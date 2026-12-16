"""Morning scanner: runs before NSE opens (9:00 AM IST).

Scans 50+ NSE stocks using 5 algorithmic setups:
  1. Breakout (20-day high)
  2. Volume surge (1.5x avg volume + price up)
  3. MA reclaim (price crosses back above 20-day SMA)
  4. Oversold bounce (RSI < 30 + green candle)
  5. Bull flag (consolidation after strong move)

Outputs: JSON picks with entry / stop / target / timing / rationale.
Each pick goes into trader/journal/YYYY-MM-DD.json for tracking.

Data: Yahoo Finance via yfinance (~15 min delayed, fine for pre-market scan).
"""

import json
import sys
import os
from datetime import datetime, date, timedelta
from pathlib import Path

try:
    import yfinance as yf
except ImportError:
    print("ERROR: yfinance not installed. Run: pip install yfinance", file=sys.stderr)
    sys.exit(1)

import numpy as np

JOURNAL_DIR = Path(__file__).parent / "journal"
JOURNAL_DIR.mkdir(exist_ok=True)

NSE_UNIVERSE = [
    "RELIANCE.NS", "TCS.NS", "HDFCBANK.NS", "INFY.NS", "ICICIBANK.NS",
    "HINDUNILVR.NS", "ITC.NS", "SBIN.NS", "BHARTIARTL.NS", "KOTAKBANK.NS",
    "LT.NS", "AXISBANK.NS", "BAJFINANCE.NS", "ASIANPAINT.NS", "MARUTI.NS",
    "SUNPHARMA.NS", "TITAN.NS", "NESTLEIND.NS", "ULTRACEMCO.NS", "WIPRO.NS",
    "POWERGRID.NS", "NTPC.NS", "ONGC.NS", "COALINDIA.NS", "ADANIENT.NS",
    "ADANIPORTS.NS", "DRREDDY.NS", "DIVISLAB.NS", "HCLTECH.NS", "TECHM.NS",
    "APOLLOHOSP.NS", "BAJAJFINSV.NS", "HEROMOTOCO.NS", "CIPLA.NS", "EICHERMOT.NS",
    "GRASIM.NS", "INDUSINDBK.NS", "M&M.NS", "BPCL.NS", "TATACONSUM.NS",
    "JSWSTEEL.NS", "TATASTEEL.NS", "HINDALCO.NS", "SBILIFE.NS", "HDFCLIFE.NS",
    "BRITANNIA.NS", "SHRIRAMFIN.NS", "BAJAJ-AUTO.NS", "TRENT.NS", "BEL.NS",
]

MAX_PICKS = 5
ACCOUNT_SIZE = 100_000  # Virtual portfolio in INR
RISK_PER_TRADE_PCT = 1.0  # Risk 1% per trade


def compute_rsi(closes: list[float], period: int = 14) -> float:
    if len(closes) < period + 1:
        return 50.0
    deltas = [closes[i] - closes[i - 1] for i in range(1, len(closes))]
    gains = [d if d > 0 else 0.0 for d in deltas]
    losses = [-d if d < 0 else 0.0 for d in deltas]
    avg_gain = sum(gains[:period]) / period
    avg_loss = sum(losses[:period]) / period
    for i in range(period, len(deltas)):
        avg_gain = (avg_gain * (period - 1) + gains[i]) / period
        avg_loss = (avg_loss * (period - 1) + losses[i]) / period
    if avg_loss == 0:
        return 100.0
    rs = avg_gain / avg_loss
    return 100 - (100 / (1 + rs))


def compute_sma(closes: list[float], period: int) -> float | None:
    if len(closes) < period:
        return None
    return sum(closes[-period:]) / period


def scan_stock(symbol: str, hist) -> dict | None:
    """Scan a single stock for setups. Returns pick dict or None."""
    if hist is None or hist.empty or len(hist) < 21:
        return None

    closes = hist["Close"].tolist()
    highs = hist["High"].tolist()
    lows = hist["Low"].tolist()
    volumes = hist["Volume"].tolist()

    price = closes[-1]
    if price <= 0:
        return None

    rsi = compute_rsi(closes)
    sma20 = compute_sma(closes, 20)
    sma50 = compute_sma(closes, 50)
    high_20d = max(highs[-20:])
    avg_vol_20 = sum(volumes[-20:]) / 20 if len(volumes) >= 20 else sum(volumes) / len(volumes)
    vol_ratio = volumes[-1] / avg_vol_20 if avg_vol_20 > 0 else 0

    today_green = closes[-1] > closes[-2] if len(closes) >= 2 else False
    today_change_pct = ((closes[-1] - closes[-2]) / closes[-2] * 100) if len(closes) >= 2 else 0

    setups = []

    # 1. Breakout: price at or above 20-day high, RSI > 50
    if price >= high_20d * 0.995 and rsi > 50:
        atr = _atr(highs, lows, closes, 14)
        stop = round(price - 2 * atr, 2) if atr else round(price * 0.98, 2)
        target = round(price + 3 * atr, 2) if atr else round(price * 1.03, 2)
        setups.append({
            "setup": "breakout_20d",
            "score": min(100, int(rsi * 0.5 + vol_ratio * 20)),
            "entry": round(price, 2),
            "stop": stop,
            "target": target,
            "rationale": f"At 20-day high (Rs{high_20d:.0f}), RSI {rsi:.0f}, vol {vol_ratio:.1f}x avg",
        })

    # 2. Volume surge: volume > 1.5x average AND price up > 1%
    if vol_ratio > 1.5 and today_change_pct > 1.0 and rsi > 40:
        atr = _atr(highs, lows, closes, 14)
        stop = round(lows[-1] - (atr or price * 0.01), 2)
        target = round(price + 2.5 * (price - stop), 2)
        setups.append({
            "setup": "volume_surge",
            "score": min(100, int(vol_ratio * 25 + today_change_pct * 10)),
            "entry": round(price, 2),
            "stop": stop,
            "target": target,
            "rationale": f"Vol {vol_ratio:.1f}x avg, up {today_change_pct:.1f}% today, RSI {rsi:.0f}",
        })

    # 3. MA reclaim: price crossed above SMA20 (was below yesterday)
    if sma20 and len(closes) >= 2:
        if closes[-2] < sma20 and closes[-1] > sma20 and rsi > 35:
            atr = _atr(highs, lows, closes, 14)
            stop = round(sma20 - (atr or price * 0.015), 2)
            target = round(price + 2 * (price - stop), 2)
            setups.append({
                "setup": "ma_reclaim",
                "score": min(100, int(50 + (price - sma20) / sma20 * 500)),
                "entry": round(price, 2),
                "stop": stop,
                "target": target,
                "rationale": f"Reclaimed 20 SMA (Rs{sma20:.0f}), RSI {rsi:.0f}",
            })

    # 4. Oversold bounce: RSI < 30 AND today is green
    if rsi < 30 and today_green:
        atr = _atr(highs, lows, closes, 14)
        stop = round(lows[-1] - (atr * 0.5 if atr else price * 0.01), 2)
        target = round(price + 2 * (price - stop), 2)
        setups.append({
            "setup": "oversold_bounce",
            "score": min(100, int((30 - rsi) * 3 + today_change_pct * 5)),
            "entry": round(price, 2),
            "stop": stop,
            "target": target,
            "rationale": f"RSI {rsi:.1f} (oversold), green candle +{today_change_pct:.1f}%",
        })

    # 5. Bull flag: 5-10% move in last 5 days, then 2-3 day tight consolidation
    if len(closes) >= 8:
        move_5d = (closes[-3] - closes[-8]) / closes[-8] * 100 if closes[-8] > 0 else 0
        range_3d = (max(highs[-3:]) - min(lows[-3:])) / closes[-3] * 100 if closes[-3] > 0 else 999
        if 5 <= move_5d <= 15 and range_3d < 3 and rsi > 45:
            atr = _atr(highs, lows, closes, 14)
            stop = round(min(lows[-3:]) - (atr * 0.5 if atr else price * 0.01), 2)
            target = round(price + (closes[-3] - closes[-8]), 2)  # Measured move
            setups.append({
                "setup": "bull_flag",
                "score": min(100, int(move_5d * 5 + (3 - range_3d) * 20)),
                "entry": round(price, 2),
                "stop": stop,
                "target": target,
                "rationale": f"Flag: +{move_5d:.1f}% in 5d, then {range_3d:.1f}% consolidation",
            })

    if not setups:
        return None

    best = max(setups, key=lambda s: s["score"])

    risk_per_share = best["entry"] - best["stop"]
    if risk_per_share <= 0:
        return None

    max_risk = ACCOUNT_SIZE * RISK_PER_TRADE_PCT / 100
    qty = max(1, int(max_risk / risk_per_share))
    rr = (best["target"] - best["entry"]) / risk_per_share if risk_per_share > 0 else 0

    return {
        "symbol": symbol,
        "price": round(price, 2),
        "setup": best["setup"],
        "score": best["score"],
        "entry": best["entry"],
        "stop": best["stop"],
        "target": best["target"],
        "qty": qty,
        "risk_per_share": round(risk_per_share, 2),
        "reward_risk": round(rr, 2),
        "max_loss": round(qty * risk_per_share, 2),
        "potential_gain": round(qty * (best["target"] - best["entry"]), 2),
        "rsi": round(rsi, 1),
        "vol_ratio": round(vol_ratio, 1),
        "rationale": best["rationale"],
        "entry_time": "9:30-10:00 AM IST" if best["setup"] != "oversold_bounce" else "10:00-10:30 AM IST",
    }


def _atr(highs, lows, closes, period=14):
    if len(highs) < period + 1:
        return None
    trs = []
    for i in range(1, len(highs)):
        tr = max(
            highs[i] - lows[i],
            abs(highs[i] - closes[i - 1]),
            abs(lows[i] - closes[i - 1]),
        )
        trs.append(tr)
    if len(trs) < period:
        return None
    atr = sum(trs[:period]) / period
    for i in range(period, len(trs)):
        atr = (atr * (period - 1) + trs[i]) / period
    return atr


def run_scan(today: date | None = None) -> dict:
    """Run the full morning scan. Returns journal entry dict."""
    if today is None:
        today = date.today()

    print(f"[Scanner] Running morning scan for {today.isoformat()}")
    print(f"[Scanner] Scanning {len(NSE_UNIVERSE)} NSE stocks...")

    all_picks = []
    failed = 0

    for symbol in NSE_UNIVERSE:
        try:
            ticker = yf.Ticker(symbol)
            hist = ticker.history(period="3mo", interval="1d")
            if hist.empty:
                failed += 1
                continue
            pick = scan_stock(symbol, hist)
            if pick:
                all_picks.append(pick)
        except Exception as e:
            failed += 1
            continue

    all_picks.sort(key=lambda p: p["score"], reverse=True)
    top_picks = all_picks[:MAX_PICKS]

    journal_entry = {
        "date": today.isoformat(),
        "scan_time": datetime.now().strftime("%H:%M:%S"),
        "stocks_scanned": len(NSE_UNIVERSE),
        "stocks_failed": failed,
        "setups_found": len(all_picks),
        "picks": top_picks,
        "status": "OPEN",
        "results": [],
        "daily_pnl": 0,
        "algorithm_scores": {},
    }

    journal_file = JOURNAL_DIR / f"{today.isoformat()}.json"
    with open(journal_file, "w") as f:
        json.dump(journal_entry, f, indent=2)

    print(f"\n[Scanner] Found {len(all_picks)} setups, selected top {len(top_picks)}")
    for i, p in enumerate(top_picks, 1):
        rr = p["reward_risk"]
        print(f"  {i}. {p['symbol']:15s} | {p['setup']:15s} | Entry Rs{p['entry']:>8,.0f} | "
              f"Stop Rs{p['stop']:>8,.0f} | Target Rs{p['target']:>8,.0f} | R:R {rr:.1f} | "
              f"Score {p['score']}")

    print(f"\n[Scanner] Journal saved: {journal_file}")
    return journal_entry


if __name__ == "__main__":
    entry = run_scan()
    print(f"\nTotal picks: {len(entry['picks'])}")
