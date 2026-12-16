"""EOD checker: runs after NSE closes (3:45 PM IST).

Reads today's journal, fetches actual intraday data for each pick,
and grades each trade: WIN / LOSS / MISSED / SCRATCH.

Logic:
  - If price hit stop first → LOSS (actual loss = qty * risk_per_share)
  - If price hit target first → WIN (actual gain = qty * (target - entry))
  - If price hit entry but neither stop nor target → SCRATCH (break-even)
  - If price never hit entry → MISSED (no trade)

Updates the journal file with results and daily P&L.
"""

import json
import sys
from datetime import datetime, date, timedelta
from pathlib import Path

try:
    import yfinance as yf
except ImportError:
    print("ERROR: yfinance not installed. Run: pip install yfinance", file=sys.stderr)
    sys.exit(1)

JOURNAL_DIR = Path(__file__).parent / "journal"


def check_pick(pick: dict, intraday_data) -> dict:
    """Check a single pick against intraday data."""
    result = {
        "symbol": pick["symbol"],
        "setup": pick["setup"],
        "entry_price": pick["entry"],
        "stop_price": pick["stop"],
        "target_price": pick["target"],
        "qty": pick["qty"],
        "outcome": "MISSED",
        "pnl": 0,
        "actual_high": 0,
        "actual_low": 0,
        "actual_close": 0,
        "entry_hit": False,
        "stop_hit": False,
        "target_hit": False,
        "exit_price": None,
        "notes": "",
    }

    if intraday_data is None or intraday_data.empty:
        result["notes"] = "No intraday data available"
        return result

    highs = intraday_data["High"].tolist()
    lows = intraday_data["Low"].tolist()
    closes = intraday_data["Close"].tolist()

    result["actual_high"] = round(max(highs), 2) if highs else 0
    result["actual_low"] = round(min(lows), 2) if lows else 0
    result["actual_close"] = round(closes[-1], 2) if closes else 0

    entry = pick["entry"]
    stop = pick["stop"]
    target = pick["target"]

    entry_hit = False
    stop_first = False
    target_first = False

    for i, (h, l) in enumerate(zip(highs, lows)):
        if not entry_hit:
            if l <= entry <= h:
                entry_hit = True
                result["entry_hit"] = True

        if entry_hit:
            if l <= stop:
                result["stop_hit"] = True
                if not target_first:
                    stop_first = True
                break
            if h >= target:
                result["target_hit"] = True
                if not stop_first:
                    target_first = True
                break

    if not entry_hit:
        result["outcome"] = "MISSED"
        result["pnl"] = 0
        result["notes"] = f"Entry Rs{entry} never hit. Day range: Rs{result['actual_low']}-Rs{result['actual_high']}"
    elif target_first:
        result["outcome"] = "WIN"
        result["exit_price"] = target
        result["pnl"] = round(pick["qty"] * (target - entry), 2)
        result["notes"] = f"Target hit! Gain: Rs{result['pnl']}"
    elif stop_first:
        result["outcome"] = "LOSS"
        result["exit_price"] = stop
        result["pnl"] = round(-pick["qty"] * (entry - stop), 2)
        result["notes"] = f"Stop hit. Loss: Rs{abs(result['pnl'])}"
    else:
        result["outcome"] = "SCRATCH"
        result["exit_price"] = result["actual_close"]
        result["pnl"] = round(pick["qty"] * (result["actual_close"] - entry), 2)
        result["notes"] = f"Neither stop nor target hit. Closed at Rs{result['actual_close']}"

    return result


def run_eod_check(today: date | None = None) -> dict | None:
    """Run EOD check on today's journal."""
    if today is None:
        today = date.today()

    journal_file = JOURNAL_DIR / f"{today.isoformat()}.json"

    if not journal_file.exists():
        print(f"[EOD] No journal found for {today.isoformat()}. Run morning scanner first.")
        return None

    with open(journal_file) as f:
        journal = json.load(f)

    if journal.get("status") == "CLOSED":
        print(f"[EOD] Journal for {today.isoformat()} already closed.")
        return journal

    picks = journal.get("picks", [])
    if not picks:
        print(f"[EOD] No picks for {today.isoformat()}.")
        journal["status"] = "CLOSED"
        with open(journal_file, "w") as f:
            json.dump(journal, f, indent=2)
        return journal

    print(f"[EOD] Checking {len(picks)} picks for {today.isoformat()}")

    results = []
    total_pnl = 0

    for pick in picks:
        symbol = pick["symbol"]
        try:
            ticker = yf.Ticker(symbol)
            intraday = ticker.history(period="1d", interval="5m")
            result = check_pick(pick, intraday)
        except Exception as e:
            result = {
                "symbol": symbol,
                "setup": pick["setup"],
                "outcome": "ERROR",
                "pnl": 0,
                "notes": f"Data fetch error: {str(e)[:100]}",
            }

        results.append(result)
        total_pnl += result.get("pnl", 0)

        icon = {"WIN": "+", "LOSS": "X", "MISSED": "-", "SCRATCH": "~", "ERROR": "!"}
        status = icon.get(result["outcome"], "?")
        print(f"  [{status}] {symbol:15s} | {result['outcome']:8s} | P&L: Rs{result.get('pnl', 0):>8,.0f} | {result.get('notes', '')}")

    journal["results"] = results
    journal["daily_pnl"] = round(total_pnl, 2)
    journal["status"] = "CLOSED"
    journal["close_time"] = datetime.now().strftime("%H:%M:%S")

    algo_scores = {}
    for r in results:
        setup = r.get("setup", "unknown")
        if setup not in algo_scores:
            algo_scores[setup] = {"wins": 0, "losses": 0, "missed": 0, "scratch": 0, "pnl": 0}
        outcome = r.get("outcome", "ERROR")
        if outcome == "WIN":
            algo_scores[setup]["wins"] += 1
        elif outcome == "LOSS":
            algo_scores[setup]["losses"] += 1
        elif outcome == "MISSED":
            algo_scores[setup]["missed"] += 1
        else:
            algo_scores[setup]["scratch"] += 1
        algo_scores[setup]["pnl"] += r.get("pnl", 0)

    journal["algorithm_scores"] = algo_scores

    with open(journal_file, "w") as f:
        json.dump(journal, f, indent=2)

    print(f"\n[EOD] Daily P&L: Rs{total_pnl:,.0f}")
    print(f"[EOD] Journal updated: {journal_file}")
    return journal


if __name__ == "__main__":
    target_date = None
    if len(sys.argv) > 1:
        target_date = date.fromisoformat(sys.argv[1])
    result = run_eod_check(target_date)
    if result:
        wins = sum(1 for r in result.get("results", []) if r.get("outcome") == "WIN")
        losses = sum(1 for r in result.get("results", []) if r.get("outcome") == "LOSS")
        print(f"\nSummary: {wins}W / {losses}L / P&L: Rs{result['daily_pnl']:,.0f}")
