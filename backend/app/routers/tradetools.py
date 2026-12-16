"""Trading tools: position sizing, Monte Carlo simulation, and risk assessment.

Built for Indian stocks (NSE/BSE). Uses Yahoo Finance v8 chart API for price
data. All calculations run server-side; no external trading APIs required.

Endpoints:
  POST /api/tools/position-size   — how many shares to buy given your budget
  POST /api/tools/simulate        — Monte Carlo replay of a trade plan
  POST /api/tools/risk-check      — validate a trade against safety limits

Data notes:
  - Yahoo Finance data is ~15 minutes delayed for Indian stocks
  - Simulation uses real historical 5-minute bars from Yahoo (60-day window)
  - NSE session: 09:15–15:30 IST (75 five-minute bars per session)
  - All prices in INR unless the symbol has no .NS/.BO suffix
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from datetime import datetime, date, time, timedelta
from typing import Optional
import logging
import math
import random
import statistics
import httpx
from cachetools import TTLCache

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/tools", tags=["trading-tools"])

_chart_cache: TTLCache = TTLCache(maxsize=50, ttl=600)

YAHOO_CHART = "https://query2.finance.yahoo.com/v8/finance/chart"
YAHOO_CHART_FALLBACK = "https://query1.finance.yahoo.com/v8/finance/chart"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
}

NSE_OPEN_HOUR, NSE_OPEN_MIN = 9, 15
NSE_CLOSE_HOUR, NSE_CLOSE_MIN = 15, 30
NSE_OPEN_MINUTES = NSE_OPEN_HOUR * 60 + NSE_OPEN_MIN      # 555
NSE_CLOSE_MINUTES = NSE_CLOSE_HOUR * 60 + NSE_CLOSE_MIN    # 930
NSE_SESSION_BARS = (NSE_CLOSE_MINUTES - NSE_OPEN_MINUTES) // 5  # 75
INTERVAL_SEC = 300  # 5 minutes

NYSE_OPEN_MINUTES = 9 * 60 + 30   # 570
NYSE_CLOSE_MINUTES = 16 * 60      # 960
NYSE_SESSION_BARS = (NYSE_CLOSE_MINUTES - NYSE_OPEN_MINUTES) // 5  # 78

IST_OFFSET = timedelta(hours=5, minutes=30)
ET_OFFSETS = {
    "dst": timedelta(hours=-4),
    "std": timedelta(hours=-5),
}

NSE_HOLIDAYS_2026 = {
    "2026-01-26", "2026-03-10", "2026-03-17", "2026-03-30",
    "2026-03-31", "2026-04-01", "2026-04-14", "2026-05-01",
    "2026-06-26", "2026-07-07", "2026-08-15", "2026-08-19",
    "2026-10-02", "2026-10-20", "2026-10-21", "2026-11-04",
    "2026-11-05", "2026-12-25",
}

BAND_QUANTILES = [0.05, 0.25, 0.5, 0.75, 0.95]
BAND_PATHS = 2000
HIST_BINS = 24
SAMPLE_PATHS = 100


def _is_indian_ticker(sym: str) -> bool:
    s = sym.upper()
    return s.endswith(".NS") or s.endswith(".BO")


def _yahoo_symbol(sym: str) -> str:
    return sym.upper()


def _utc_to_ist(utc_dt: datetime) -> datetime:
    return utc_dt + IST_OFFSET


def _is_nse_trading_day(d: date) -> tuple[bool, str]:
    if d.weekday() >= 5:
        return False, "weekend"
    if d.isoformat() in NSE_HOLIDAYS_2026:
        return False, "NSE holiday"
    return True, ""


def _session_params(is_indian: bool):
    if is_indian:
        return NSE_OPEN_MINUTES, NSE_CLOSE_MINUTES, NSE_SESSION_BARS
    return NYSE_OPEN_MINUTES, NYSE_CLOSE_MINUTES, NYSE_SESSION_BARS


async def _fetch_chart_60d(symbol: str) -> dict:
    cache_key = f"chart60d:{symbol}"
    if cache_key in _chart_cache:
        return _chart_cache[cache_key]
    yf_sym = _yahoo_symbol(symbol)
    for base in [YAHOO_CHART, YAHOO_CHART_FALLBACK]:
        try:
            async with httpx.AsyncClient(headers=HEADERS, timeout=20.0, follow_redirects=True) as client:
                resp = await client.get(f"{base}/{yf_sym}", params={"range": "60d", "interval": "5m"})
                if resp.status_code == 404:
                    continue
                resp.raise_for_status()
                data = resp.json()
                result = data.get("chart", {}).get("result", [])
                if result:
                    _chart_cache[cache_key] = result[0]
                    return result[0]
        except Exception as e:
            logger.warning(f"Chart fetch {symbol} from {base}: {e}")
    raise HTTPException(status_code=404, detail=f"No chart data for {symbol}. Check the ticker.")


async def _fetch_current_price(symbol: str) -> Optional[float]:
    try:
        async with httpx.AsyncClient(headers=HEADERS, timeout=10.0, follow_redirects=True) as client:
            resp = await client.get(f"{YAHOO_CHART}/{_yahoo_symbol(symbol)}", params={"range": "1d", "interval": "5m"})
            if resp.status_code != 200:
                return None
            data = resp.json()
            result = data.get("chart", {}).get("result", [])
            if result:
                return result[0].get("meta", {}).get("regularMarketPrice")
    except Exception:
        pass
    return None


def _parse_bars_indian(result: dict, before_date: Optional[str] = None):
    """Parse Yahoo chart data into session-grouped 5-min bars for Indian market."""
    stamps = result.get("timestamp") or []
    q = ((result.get("indicators") or {}).get("quote") or [{}])[0] or {}
    cols = [q.get(k) or [] for k in ("open", "high", "low", "close", "volume")]
    bars = []
    for i, ts in enumerate(stamps):
        o, h, l, c, v = [col[i] if i < len(col) else None for col in cols]
        if ts is None or None in (o, h, l, c):
            continue
        ts = int(ts)
        if ts % INTERVAL_SEC:
            continue
        utc_dt = datetime(1970, 1, 1) + timedelta(seconds=ts)
        ist_dt = _utc_to_ist(utc_dt)
        mins = ist_dt.hour * 60 + ist_dt.minute
        if mins < NSE_OPEN_MINUTES or mins >= NSE_CLOSE_MINUTES:
            continue
        slot = (mins - NSE_OPEN_MINUTES) // 5
        d_str = ist_dt.date().isoformat()
        if before_date and d_str >= before_date:
            continue
        bars.append({"date": d_str, "slot": slot, "o": o, "h": h, "l": l, "c": c, "v": v or 0})
    return bars


def _parse_bars_us(result: dict, before_date: Optional[str] = None):
    """Parse Yahoo chart data into session-grouped 5-min bars for US market."""
    stamps = result.get("timestamp") or []
    q = ((result.get("indicators") or {}).get("quote") or [{}])[0] or {}
    cols = [q.get(k) or [] for k in ("open", "high", "low", "close", "volume")]
    bars = []
    for i, ts in enumerate(stamps):
        o, h, l, c, v = [col[i] if i < len(col) else None for col in cols]
        if ts is None or None in (o, h, l, c):
            continue
        ts = int(ts)
        if ts % INTERVAL_SEC:
            continue
        utc_dt = datetime(1970, 1, 1) + timedelta(seconds=ts)
        et_dt = utc_dt + timedelta(hours=-5)
        mins = et_dt.hour * 60 + et_dt.minute
        if mins < NYSE_OPEN_MINUTES or mins >= NYSE_CLOSE_MINUTES:
            continue
        slot = (mins - NYSE_OPEN_MINUTES) // 5
        d_str = et_dt.date().isoformat()
        if before_date and d_str >= before_date:
            continue
        bars.append({"date": d_str, "slot": slot, "o": o, "h": h, "l": l, "c": c, "v": v or 0})
    return bars


def _group_sessions(bars: list[dict], session_bars: int):
    """Group bars by date, return only full sessions (all bars present)."""
    days: dict[str, dict[int, dict]] = {}
    for b in bars:
        days.setdefault(b["date"], {})[b["slot"]] = b
    full = []
    short = []
    for d in sorted(days):
        s = days[d]
        if len(s) >= session_bars - 2:
            full.append((d, s))
        else:
            short.append({"date": d, "bars": len(s)})
    return full, short


def _build_pool(sessions: list, session_bars: int):
    """Build relative-return pool from historical sessions for Monte Carlo."""
    pool = [[] for _ in range(session_bars)]
    for _, day_bars in sessions:
        for i in range(1, session_bars):
            if i not in day_bars or (i - 1) not in day_bars:
                continue
            pc = day_bars[i - 1]["c"]
            if pc <= 0:
                continue
            b = day_bars[i]
            pool[i].append((b["o"] / pc, b["h"] / pc, b["l"] / pc, b["c"] / pc))
    return pool


def _run_monte_carlo(pool, entry, stop, target, start_bar, last_bar, session_bars,
                     replays=10000, seed=42, window=2, side="buy"):
    """Core Monte Carlo engine. Returns simulation statistics."""
    is_long = side == "buy"
    risk = (entry - stop) if is_long else (stop - entry)
    if risk <= 0:
        return None
    r_target = round(((target - entry) if is_long else (entry - target)) / risk, 4)

    def slot(rng, i):
        if window == 0:
            return i
        return min(session_bars - 1, max(1, i + rng.randint(-window, window)))

    rng = random.Random(seed)
    choice = rng.choice
    outcomes = []
    closes = []
    sample_paths = []

    for n in range(replays):
        p = entry
        outcome = None
        keep = n < SAMPLE_PATHS
        path = [entry] if keep else None
        for i in range(start_bar + 1, last_bar + 1):
            s = slot(rng, i)
            candidates = pool[s] if s < len(pool) and pool[s] else pool[min(len(pool) - 1, i)]
            if not candidates:
                if keep and path is not None:
                    path.append(round(p, 2))
                continue
            o_r, h_r, l_r, c_r = choice(candidates)
            hi, lo, cl = p * h_r, p * l_r, p * c_r
            if outcome is None:
                if is_long:
                    if lo <= stop:
                        outcome = "stop"
                    elif hi >= target:
                        outcome = "target"
                else:
                    if hi >= stop:
                        outcome = "stop"
                    elif lo <= target:
                        outcome = "target"
            p = cl
            if keep and path is not None:
                path.append(round(p, 2))
        outcomes.append(outcome or "close")
        closes.append(p)
        if keep and path is not None:
            sample_paths.append(path)

    cnt = {x: outcomes.count(x) for x in ("target", "stop", "close")}
    green = sum(1 for o, p in zip(outcomes, closes)
                if o == "target" or (o == "close" and ((p > entry) if is_long else (p < entry))))
    Rs = []
    for o, p in zip(outcomes, closes):
        if o == "target":
            Rs.append(r_target)
        elif o == "stop":
            Rs.append(-1.0)
        else:
            Rs.append(((p - entry) if is_long else (entry - p)) / risk)

    srt = sorted(closes)

    def pct(a, q):
        return a[min(len(a) - 1, int(q * len(a)))]

    rng2 = random.Random(seed)
    choice2 = rng2.choice
    allp = []
    for _ in range(BAND_PATHS):
        p = entry
        path = [entry]
        for i in range(start_bar + 1, last_bar + 1):
            s = slot(rng2, i)
            candidates = pool[s] if s < len(pool) and pool[s] else pool[min(len(pool) - 1, i)]
            if not candidates:
                path.append(p)
                continue
            _, _, _, c_r = choice2(candidates)
            p = p * c_r
            path.append(p)
        allp.append(path)

    bands = []
    for j in range(last_bar - start_bar + 1):
        col = sorted(pp[j] for pp in allp)
        bands.append([round(pct(col, q), 2) for q in BAND_QUANTILES])

    lo_, hi_ = pct(srt, 0.01), pct(srt, 0.99)
    W = (hi_ - lo_) / HIST_BINS if hi_ > lo_ else 1
    bins = [0] * HIST_BINS
    for c in srt:
        b = int((c - lo_) / W) if W > 0 else 0
        if 0 <= b < HIST_BINS:
            bins[b] += 1

    return {
        "replays": replays,
        "seed": seed,
        "window": window,
        "bars_left": last_bar - start_bar,
        "p_target": round(cnt["target"] / replays, 4),
        "p_stop": round(cnt["stop"] / replays, 4),
        "p_neither": round(cnt["close"] / replays, 4),
        "p_green": round(green / replays, 4),
        "median_close": round(pct(srt, 0.5), 2),
        "p5_close": round(pct(srt, 0.05), 2),
        "p95_close": round(pct(srt, 0.95), 2),
        "avg_R": round(statistics.mean(Rs), 3) if Rs else 0,
        "r_at_target": r_target,
        "bands": bands,
        "sample_paths": sample_paths[:20],
        "hist": {"lo": round(lo_, 2), "hi": round(hi_, 2), "bins": bins},
    }


def _history_replay(sessions, entry_bar, last_bar, target_r=1.0, side="buy"):
    """Replay the trade setup on each historical session."""
    is_long = side == "buy"
    trades = []
    for d, day_bars in sessions:
        if entry_bar not in day_bars:
            continue
        e = day_bars[entry_bar]["c"]
        if e <= 0:
            continue
        or_bars = [day_bars[j] for j in range(entry_bar) if j in day_bars]
        if not or_bars:
            continue
        or_high = max(b["h"] for b in or_bars)
        or_low = min(b["l"] for b in or_bars)
        or_range = or_high - or_low
        if or_range <= 0:
            continue
        stop_dist = or_range * 0.5
        s = round(e - stop_dist, 2) if is_long else round(e + stop_dist, 2)
        risk = (e - s) if is_long else (s - e)
        if risk <= 0:
            continue
        t = round(e + target_r * risk, 2) if is_long else round(e - target_r * risk, 2)
        oc = None
        for i in range(entry_bar + 1, last_bar + 1):
            if i not in day_bars:
                continue
            b = day_bars[i]
            if is_long:
                if b["l"] <= s:
                    oc = "stop"
                    break
                if b["h"] >= t:
                    oc = "target"
                    break
            else:
                if b["h"] >= s:
                    oc = "stop"
                    break
                if b["l"] <= t:
                    oc = "target"
                    break
        cl = day_bars.get(last_bar, day_bars[max(day_bars.keys())])["c"]
        R = target_r if oc == "target" else -1.0 if oc == "stop" else ((cl - e) if is_long else (e - cl)) / risk
        trades.append({
            "date": d, "entry": round(e, 2), "stop": round(s, 2), "target": round(t, 2),
            "outcome": oc or "close", "R": round(R, 2),
        })
    if not trades:
        return {"sessions": len(sessions), "triggered": 0, "trades": []}
    return {
        "sessions": len(sessions),
        "triggered": len(trades),
        "target": sum(1 for x in trades if x["outcome"] == "target"),
        "stop": sum(1 for x in trades if x["outcome"] == "stop"),
        "close": sum(1 for x in trades if x["outcome"] == "close"),
        "green": sum(1 for x in trades if x["R"] > 0),
        "avg_R": round(statistics.mean(x["R"] for x in trades), 3),
        "trades": trades[-15:],
    }


# ---- Pydantic models ----

class PositionSizeRequest(BaseModel):
    symbol: str = Field(..., description="Stock symbol (e.g. RELIANCE, TCS, INFY)")
    entry: float = Field(..., gt=0, description="Entry price in INR")
    stop: float = Field(..., gt=0, description="Stop-loss price in INR")
    target: float = Field(..., gt=0, description="Target price in INR")
    budget: float = Field(100000, gt=0, description="Total trading budget in INR")
    max_loss_per_trade: float = Field(2000, gt=0, description="Maximum loss per trade in INR")
    max_position_pct: float = Field(25, gt=0, le=100, description="Max % of budget in one position")
    side: str = Field("buy", pattern="^(buy|sell)$")

class SimulateRequest(BaseModel):
    symbol: str = Field(..., description="Stock symbol (e.g. RELIANCE.NS, TCS.NS)")
    entry: float = Field(..., gt=0, description="Entry price")
    stop: float = Field(..., gt=0, description="Stop-loss price")
    target: float = Field(..., gt=0, description="Target price")
    side: str = Field("buy", pattern="^(buy|sell)$")
    replays: int = Field(10000, ge=1000, le=50000, description="Number of Monte Carlo simulations")
    entry_bar: int = Field(6, ge=1, le=30, description="Bar index of entry (6 = 30 min after open)")
    plan_date: Optional[str] = Field(None, description="YYYY-MM-DD, defaults to latest trading day")

class RiskCheckRequest(BaseModel):
    symbol: str
    side: str = Field("buy", pattern="^(buy|sell)$")
    entry: float = Field(..., gt=0)
    stop: float = Field(..., gt=0)
    target: float = Field(..., gt=0)
    quantity: int = Field(..., gt=0)
    budget: float = Field(100000, gt=0)
    existing_positions: int = Field(0, ge=0, description="Number of open positions today")
    daily_loss_so_far: float = Field(0, ge=0, description="Loss already taken today in INR")
    max_daily_loss: float = Field(5000, gt=0, description="Max daily loss limit in INR")
    max_trades_per_day: int = Field(5, ge=1, le=20)
    min_reward_risk: float = Field(1.0, ge=0.5, le=5.0)


# ---- Endpoints ----

@router.post("/position-size")
async def position_size(req: PositionSizeRequest):
    """Calculate optimal position size for a trade."""
    sym = req.symbol.upper()
    if not sym.endswith(".NS") and not sym.endswith(".BO"):
        sym = sym + ".NS"

    is_long = req.side == "buy"
    risk_per_share = abs(req.entry - req.stop)
    if risk_per_share <= 0:
        raise HTTPException(400, "Entry and stop cannot be equal")
    if is_long and not (req.stop < req.entry < req.target):
        raise HTTPException(400, "For a buy: stop < entry < target required")
    if not is_long and not (req.target < req.entry < req.stop):
        raise HTTPException(400, "For a sell: target < entry < stop required")

    reward = abs(req.target - req.entry)
    reward_risk = round(reward / risk_per_share, 2)

    current_price = await _fetch_current_price(sym)
    sizing_price = current_price if (current_price and current_price > req.entry and is_long) else req.entry

    limits = []

    max_loss_shares = math.floor(req.max_loss_per_trade / risk_per_share)
    limits.append({
        "name": "Max loss per trade",
        "shares": max_loss_shares,
        "cost": round(max_loss_shares * sizing_price, 2),
        "detail": f"₹{req.max_loss_per_trade:,.0f} max loss / ₹{risk_per_share:,.2f} risk per share",
    })

    pos_cap_amount = req.budget * (req.max_position_pct / 100)
    pos_cap_shares = math.floor(pos_cap_amount / sizing_price)
    limits.append({
        "name": "Position cap",
        "shares": pos_cap_shares,
        "cost": round(pos_cap_shares * sizing_price, 2),
        "detail": f"{req.max_position_pct}% of ₹{req.budget:,.0f} = ₹{pos_cap_amount:,.0f}",
    })

    cash_buffer = req.budget * 0.10
    cash_available = req.budget - cash_buffer
    cash_shares = math.floor(cash_available / sizing_price)
    limits.append({
        "name": "Cash available",
        "shares": cash_shares,
        "cost": round(cash_shares * sizing_price, 2),
        "detail": f"₹{req.budget:,.0f} - 10% buffer = ₹{cash_available:,.0f}",
    })

    binding_limit = min(limits, key=lambda x: x["shares"])
    qty = max(0, binding_limit["shares"])

    if qty == 0:
        return {
            "symbol": sym,
            "verdict": "CANNOT_SIZE",
            "reason": "Risk per share (₹{:.2f}) is too high for your max loss limit (₹{:,.0f})".format(
                risk_per_share, req.max_loss_per_trade),
            "limits": limits,
            "current_price": current_price,
            "disclaimer": "Position sizing is a mathematical calculation, not trading advice. Always verify with your own analysis.",
        }

    total_cost = round(qty * sizing_price, 2)
    max_loss = round(qty * risk_per_share, 2)
    max_gain = round(qty * reward, 2)

    return {
        "symbol": sym,
        "verdict": "SIZED",
        "side": req.side,
        "quantity": qty,
        "sizing_price": round(sizing_price, 2),
        "current_price": current_price,
        "total_cost": total_cost,
        "risk_per_share": round(risk_per_share, 2),
        "reward_per_share": round(reward, 2),
        "reward_risk": reward_risk,
        "max_loss": max_loss,
        "max_gain": max_gain,
        "bound_by": binding_limit["name"],
        "limits": limits,
        "order": {
            "symbol": sym,
            "side": req.side,
            "qty": qty,
            "type": "limit",
            "limit_price": round(req.entry, 2),
            "stop_loss": round(req.stop, 2),
            "target": round(req.target, 2),
        },
        "disclaimer": "Position sizing is a mathematical calculation, not trading advice. Always verify with your own analysis and risk tolerance.",
        "data_type": "delayed (~15 min)",
        "timestamp": datetime.utcnow().isoformat(),
    }


@router.post("/simulate")
async def simulate_trade(req: SimulateRequest):
    """Run Monte Carlo simulation on a trade plan using 60 days of real 5-min bars."""
    sym = req.symbol.upper()
    if not sym.endswith(".NS") and not sym.endswith(".BO") and "." not in sym:
        sym = sym + ".NS"

    is_indian = _is_indian_ticker(sym)
    is_long = req.side == "buy"

    if is_long and not (req.stop < req.entry < req.target):
        raise HTTPException(400, "For a buy: stop < entry < target required")
    if not is_long and not (req.target < req.entry < req.stop):
        raise HTTPException(400, "For a sell: target < entry < stop required")

    chart = await _fetch_chart_60d(sym)
    meta = chart.get("meta", {})
    last_price = meta.get("regularMarketPrice")
    currency = meta.get("currency", "INR")

    plan_date = req.plan_date or date.today().isoformat()
    open_min, close_min, session_bars = _session_params(is_indian)

    if is_indian:
        bars = _parse_bars_indian(chart, before_date=plan_date)
    else:
        bars = _parse_bars_us(chart, before_date=plan_date)

    sessions, short_sessions = _group_sessions(bars, session_bars)
    if len(sessions) < 10:
        raise HTTPException(422, f"Only {len(sessions)} full sessions found (need at least 10). "
                                 f"Yahoo keeps 60 days of 5-min bars; check the ticker or try later.")

    pool = _build_pool(sessions, session_bars)
    entry_bar = min(req.entry_bar, session_bars - 10)
    last_bar = session_bars - 1

    mc = _run_monte_carlo(
        pool, req.entry, req.stop, req.target,
        start_bar=entry_bar, last_bar=last_bar,
        session_bars=session_bars, replays=req.replays,
        seed=42, window=2, side=req.side,
    )
    if mc is None:
        raise HTTPException(400, "Invalid trade parameters: risk per share must be positive")

    history = _history_replay(sessions, entry_bar, last_bar, side=req.side)

    risk = abs(req.entry - req.stop)
    if mc["p_target"] > mc["p_stop"] * 1.5:
        verdict = "Favourable"
        verdict_detail = f"Target hit first {mc['p_target']*100:.1f}% vs stop first {mc['p_stop']*100:.1f}% — the odds lean your way."
    elif mc["p_stop"] > mc["p_target"] * 1.5:
        verdict = "Unfavourable"
        verdict_detail = f"Stop hit first {mc['p_stop']*100:.1f}% vs target first {mc['p_target']*100:.1f}% — the odds lean against this plan."
    else:
        verdict = "Neutral"
        verdict_detail = f"Target {mc['p_target']*100:.1f}% vs stop {mc['p_stop']*100:.1f}% — roughly even odds."

    open_time = f"{open_min // 60:02d}:{open_min % 60:02d}"
    close_time = f"{close_min // 60:02d}:{close_min % 60:02d}"
    band_times = []
    for j in range(last_bar - entry_bar + 1):
        bar_min = open_min + 5 * (entry_bar + j + 1)
        band_times.append(f"{bar_min // 60:02d}:{bar_min % 60:02d}")

    return {
        "symbol": sym,
        "currency": currency,
        "last_price": last_price,
        "market": "NSE" if is_indian else "NYSE",
        "session": f"{open_time}–{close_time} {'IST' if is_indian else 'ET'}",
        "plan": {
            "side": req.side,
            "entry": req.entry,
            "stop": req.stop,
            "target": req.target,
            "risk_per_share": round(risk, 2),
            "reward_risk": round(abs(req.target - req.entry) / risk, 2) if risk > 0 else 0,
            "entry_bar": entry_bar,
            "date": plan_date,
        },
        "data": {
            "sessions_used": len(sessions),
            "date_range": f"{sessions[0][0]} to {sessions[-1][0]}" if sessions else "",
            "short_sessions_excluded": short_sessions[:5],
        },
        "simulation": mc,
        "history": history,
        "verdict": verdict,
        "verdict_detail": verdict_detail,
        "band_times": band_times,
        "warnings": [
            w for w in [
                f"Entry ₹{req.entry:,.2f} differs from last price ₹{last_price:,.2f}" if last_price and abs(req.entry - last_price) / last_price > 0.03 else None,
                f"{mc['p_neither']*100:.0f}% of simulations hit neither target nor stop by close" if mc["p_neither"] > 0.6 else None,
            ] if w
        ],
        "disclaimer": "This simulation replays your trade plan through historical price patterns. It is NOT a prediction. "
                       "Earnings, news, and market events can produce outcomes no past session ever showed. "
                       "Same seed produces same numbers — that is reproducibility, not certainty.",
        "data_type": "delayed (~15 min)",
        "timestamp": datetime.utcnow().isoformat(),
    }


@router.post("/risk-check")
async def risk_check(req: RiskCheckRequest):
    """Validate a proposed trade against safety limits."""
    sym = req.symbol.upper()
    if not sym.endswith(".NS") and not sym.endswith(".BO") and "." not in sym:
        sym = sym + ".NS"

    is_long = req.side == "buy"
    risk_per_share = abs(req.entry - req.stop)
    reward = abs(req.target - req.entry)
    reward_risk = round(reward / risk_per_share, 2) if risk_per_share > 0 else 0
    total_risk = round(req.quantity * risk_per_share, 2)
    total_cost = round(req.quantity * req.entry, 2)

    checks = []
    all_pass = True

    if is_long and not (req.stop < req.entry < req.target):
        checks.append({"name": "Price logic", "pass": False, "detail": "Buy requires stop < entry < target"})
        all_pass = False
    elif not is_long and not (req.target < req.entry < req.stop):
        checks.append({"name": "Price logic", "pass": False, "detail": "Sell requires target < entry < stop"})
        all_pass = False
    else:
        checks.append({"name": "Price logic", "pass": True, "detail": f"{'stop < entry < target' if is_long else 'target < entry < stop'}"})

    rr_ok = reward_risk >= req.min_reward_risk
    checks.append({
        "name": "Reward:risk ratio",
        "pass": rr_ok,
        "detail": f"{reward_risk:.2f} {'≥' if rr_ok else '<'} {req.min_reward_risk:.1f} minimum",
    })
    if not rr_ok:
        all_pass = False

    daily_loss_after = req.daily_loss_so_far + total_risk
    daily_ok = daily_loss_after <= req.max_daily_loss
    checks.append({
        "name": "Daily loss limit",
        "pass": daily_ok,
        "detail": f"₹{req.daily_loss_so_far:,.0f} existing + ₹{total_risk:,.0f} this trade = ₹{daily_loss_after:,.0f} vs ₹{req.max_daily_loss:,.0f} limit",
    })
    if not daily_ok:
        all_pass = False

    trades_ok = req.existing_positions < req.max_trades_per_day
    checks.append({
        "name": "Trade count",
        "pass": trades_ok,
        "detail": f"{req.existing_positions} existing + 1 = {req.existing_positions + 1} vs {req.max_trades_per_day} max",
    })
    if not trades_ok:
        all_pass = False

    pos_pct = round(total_cost / req.budget * 100, 1) if req.budget > 0 else 100
    pos_ok = pos_pct <= 30
    checks.append({
        "name": "Position concentration",
        "pass": pos_ok,
        "detail": f"₹{total_cost:,.0f} is {pos_pct}% of ₹{req.budget:,.0f} budget (max 30%)",
    })
    if not pos_ok:
        all_pass = False

    cash_ok = total_cost <= req.budget * 0.9
    checks.append({
        "name": "Cash buffer",
        "pass": cash_ok,
        "detail": f"₹{total_cost:,.0f} vs ₹{req.budget * 0.9:,.0f} available (90% of budget)",
    })
    if not cash_ok:
        all_pass = False

    stop_pct = round(risk_per_share / req.entry * 100, 2)
    stop_ok = stop_pct <= 5.0
    checks.append({
        "name": "Stop distance",
        "pass": stop_ok,
        "detail": f"₹{risk_per_share:,.2f} = {stop_pct}% of entry {'(OK)' if stop_ok else '(wide — over 5%)'}",
    })
    if not stop_ok:
        all_pass = False

    return {
        "symbol": sym,
        "verdict": "PASS" if all_pass else "BLOCKED",
        "side": req.side,
        "quantity": req.quantity,
        "entry": req.entry,
        "stop": req.stop,
        "target": req.target,
        "risk_per_share": round(risk_per_share, 2),
        "reward_risk": reward_risk,
        "total_cost": total_cost,
        "total_risk": total_risk,
        "max_gain": round(req.quantity * reward, 2),
        "checks": checks,
        "passed": sum(1 for c in checks if c["pass"]),
        "failed": sum(1 for c in checks if not c["pass"]),
        "disclaimer": "Risk checks are guardrails, not guarantees. Markets can gap past stops. "
                       "These limits help enforce discipline — they do not eliminate risk.",
        "timestamp": datetime.utcnow().isoformat(),
    }
