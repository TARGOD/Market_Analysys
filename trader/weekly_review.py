"""Weekly review: analyzes paper trading performance over a period.

Reads all journal files in the period, calculates:
  - Overall win rate, P&L, expectancy
  - Per-algorithm performance (which setups work, which don't)
  - Best/worst trades
  - Algorithm ranking with recommendations (keep, tune, kill)
  - Equity curve

Run every Saturday or after accumulating 5+ trading days.
"""

import json
import sys
from datetime import date, timedelta
from pathlib import Path

JOURNAL_DIR = Path(__file__).parent / "journal"


def load_journals(start_date: date, end_date: date) -> list[dict]:
    """Load all journal files in a date range."""
    journals = []
    current = start_date
    while current <= end_date:
        journal_file = JOURNAL_DIR / f"{current.isoformat()}.json"
        if journal_file.exists():
            with open(journal_file) as f:
                data = json.load(f)
                if data.get("status") == "CLOSED":
                    journals.append(data)
        current += timedelta(days=1)
    return journals


def compute_review(journals: list[dict]) -> dict:
    """Compute weekly/monthly review stats."""
    all_results = []
    for j in journals:
        for r in j.get("results", []):
            r["date"] = j["date"]
            all_results.append(r)

    if not all_results:
        return {"error": "No closed trades to review"}

    wins = [r for r in all_results if r.get("outcome") == "WIN"]
    losses = [r for r in all_results if r.get("outcome") == "LOSS"]
    scratches = [r for r in all_results if r.get("outcome") == "SCRATCH"]
    missed = [r for r in all_results if r.get("outcome") == "MISSED"]

    total_trades = len(wins) + len(losses) + len(scratches)
    win_rate = len(wins) / total_trades * 100 if total_trades > 0 else 0
    total_pnl = sum(r.get("pnl", 0) for r in all_results)
    avg_win = sum(r.get("pnl", 0) for r in wins) / len(wins) if wins else 0
    avg_loss = abs(sum(r.get("pnl", 0) for r in losses) / len(losses)) if losses else 0
    expectancy = (win_rate / 100 * avg_win) - ((1 - win_rate / 100) * avg_loss)

    equity_curve = []
    running_pnl = 100_000  # Starting balance
    for j in sorted(journals, key=lambda x: x["date"]):
        running_pnl += j.get("daily_pnl", 0)
        equity_curve.append({"date": j["date"], "balance": round(running_pnl, 2)})

    algo_stats = {}
    for r in all_results:
        setup = r.get("setup", "unknown")
        if setup not in algo_stats:
            algo_stats[setup] = {
                "trades": 0, "wins": 0, "losses": 0, "scratches": 0,
                "missed": 0, "total_pnl": 0, "win_pnls": [], "loss_pnls": [],
            }
        s = algo_stats[setup]
        outcome = r.get("outcome", "ERROR")
        pnl = r.get("pnl", 0)

        if outcome == "WIN":
            s["wins"] += 1
            s["trades"] += 1
            s["win_pnls"].append(pnl)
        elif outcome == "LOSS":
            s["losses"] += 1
            s["trades"] += 1
            s["loss_pnls"].append(abs(pnl))
        elif outcome == "SCRATCH":
            s["scratches"] += 1
            s["trades"] += 1
        elif outcome == "MISSED":
            s["missed"] += 1

        s["total_pnl"] += pnl

    algo_rankings = []
    for name, s in algo_stats.items():
        trades = s["trades"]
        wr = s["wins"] / trades * 100 if trades > 0 else 0
        a_win = sum(s["win_pnls"]) / len(s["win_pnls"]) if s["win_pnls"] else 0
        a_loss = sum(s["loss_pnls"]) / len(s["loss_pnls"]) if s["loss_pnls"] else 0
        exp = (wr / 100 * a_win) - ((1 - wr / 100) * a_loss)

        if trades < 3:
            verdict = "INSUFFICIENT_DATA"
            recommendation = "Need more trades to judge. Keep running."
        elif exp > 0 and wr >= 40:
            verdict = "KEEP"
            recommendation = f"Positive edge (Rs{exp:.0f}/trade). Continue as-is."
        elif exp > 0 and wr < 40:
            verdict = "TUNE"
            recommendation = "Positive expectancy but low win rate. Tighten entry criteria."
        elif exp <= 0 and wr >= 50:
            verdict = "TUNE"
            recommendation = "High win rate but negative edge. Improve R:R (wider targets or tighter stops)."
        else:
            verdict = "KILL"
            recommendation = "Negative edge and low win rate. Disable this algorithm."

        algo_rankings.append({
            "algorithm": name,
            "trades": trades,
            "wins": s["wins"],
            "losses": s["losses"],
            "win_rate": round(wr, 1),
            "avg_win": round(a_win, 2),
            "avg_loss": round(a_loss, 2),
            "expectancy": round(exp, 2),
            "total_pnl": round(s["total_pnl"], 2),
            "missed": s["missed"],
            "verdict": verdict,
            "recommendation": recommendation,
        })

    algo_rankings.sort(key=lambda a: a["expectancy"], reverse=True)

    best_trade = max(all_results, key=lambda r: r.get("pnl", 0)) if all_results else None
    worst_trade = min(all_results, key=lambda r: r.get("pnl", 0)) if all_results else None

    review = {
        "period": {
            "start": journals[0]["date"] if journals else None,
            "end": journals[-1]["date"] if journals else None,
            "trading_days": len(journals),
        },
        "overall": {
            "total_trades": total_trades,
            "wins": len(wins),
            "losses": len(losses),
            "scratches": len(scratches),
            "missed": len(missed),
            "win_rate": round(win_rate, 1),
            "total_pnl": round(total_pnl, 2),
            "avg_win": round(avg_win, 2),
            "avg_loss": round(avg_loss, 2),
            "expectancy_per_trade": round(expectancy, 2),
            "starting_balance": 100_000,
            "ending_balance": round(100_000 + total_pnl, 2),
            "return_pct": round(total_pnl / 100_000 * 100, 2),
        },
        "best_trade": {
            "symbol": best_trade.get("symbol"),
            "date": best_trade.get("date"),
            "pnl": best_trade.get("pnl", 0),
            "setup": best_trade.get("setup"),
        } if best_trade else None,
        "worst_trade": {
            "symbol": worst_trade.get("symbol"),
            "date": worst_trade.get("date"),
            "pnl": worst_trade.get("pnl", 0),
            "setup": worst_trade.get("setup"),
        } if worst_trade else None,
        "algorithm_rankings": algo_rankings,
        "equity_curve": equity_curve,
    }

    review_file = JOURNAL_DIR / f"review_{journals[0]['date']}_to_{journals[-1]['date']}.json"
    with open(review_file, "w") as f:
        json.dump(review, f, indent=2)

    return review


def print_review(review: dict):
    """Pretty-print the review."""
    if "error" in review:
        print(f"[Review] {review['error']}")
        return

    p = review["period"]
    o = review["overall"]

    print(f"\n{'='*70}")
    print(f"  VIRTUAL TRADING REVIEW: {p['start']} to {p['end']}")
    print(f"  ({p['trading_days']} trading days)")
    print(f"{'='*70}")

    print(f"\n  OVERALL PERFORMANCE")
    print(f"  {'─'*40}")
    print(f"  Trades:     {o['total_trades']}  ({o['wins']}W / {o['losses']}L / {o['scratches']}S)")
    print(f"  Win Rate:   {o['win_rate']}%")
    print(f"  Avg Win:    Rs{o['avg_win']:,.0f}")
    print(f"  Avg Loss:   Rs{o['avg_loss']:,.0f}")
    print(f"  Expectancy: Rs{o['expectancy_per_trade']:,.0f} per trade")
    print(f"  Total P&L:  Rs{o['total_pnl']:,.0f}")
    print(f"  Return:     {o['return_pct']}%")
    print(f"  Balance:    Rs{o['starting_balance']:,.0f} → Rs{o['ending_balance']:,.0f}")

    if review.get("best_trade"):
        b = review["best_trade"]
        print(f"\n  Best Trade:  {b['symbol']} ({b['setup']}) on {b['date']} → Rs{b['pnl']:+,.0f}")
    if review.get("worst_trade"):
        w = review["worst_trade"]
        print(f"  Worst Trade: {w['symbol']} ({w['setup']}) on {w['date']} → Rs{w['pnl']:+,.0f}")

    print(f"\n  ALGORITHM RANKINGS")
    print(f"  {'─'*60}")
    print(f"  {'Algorithm':<18s} {'Trades':>6s} {'WR':>6s} {'Expect':>8s} {'P&L':>10s} {'Verdict':>10s}")
    for a in review["algorithm_rankings"]:
        print(f"  {a['algorithm']:<18s} {a['trades']:>6d} {a['win_rate']:>5.1f}% "
              f"Rs{a['expectancy']:>7,.0f} Rs{a['total_pnl']:>9,.0f} {a['verdict']:>10s}")
        print(f"    → {a['recommendation']}")

    print(f"\n{'='*70}")


def run_review(days: int = 7, end_date: date | None = None):
    """Run review for the last N days."""
    if end_date is None:
        end_date = date.today()
    start_date = end_date - timedelta(days=days - 1)

    print(f"[Review] Analyzing {start_date} to {end_date} ({days} days)")
    journals = load_journals(start_date, end_date)

    if not journals:
        print("[Review] No closed journal entries found in this period.")
        return None

    print(f"[Review] Found {len(journals)} trading days with data")
    review = compute_review(journals)
    print_review(review)
    return review


if __name__ == "__main__":
    days = 7
    if len(sys.argv) > 1:
        days = int(sys.argv[1])
    run_review(days)
