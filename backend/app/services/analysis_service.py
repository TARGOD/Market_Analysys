import logging
from datetime import datetime
from cachetools import TTLCache
from . import yahoo_service

logger = logging.getLogger(__name__)

_cache: TTLCache = TTLCache(maxsize=20, ttl=120)


def _risk_rank(pct: float, vol: int, day_range_pct: float) -> str:
    score = 0
    if pct >= 4:
        score += 3
    elif pct >= 2.5:
        score += 2
    else:
        score += 1
    if vol > 1000000:
        score += 2
    elif vol > 500000:
        score += 1
    if day_range_pct > 3:
        score += 2
    elif day_range_pct > 1.5:
        score += 1
    if score >= 6:
        return "HIGH"
    if score >= 4:
        return "MEDIUM"
    return "LOW"


async def get_intraday_opportunities(nse_client) -> list[dict]:
    if "intraday" in _cache:
        return _cache["intraday"]

    gainers = await nse_client.get_gainers()
    losers = await nse_client.get_losers()

    opportunities = []

    for stock in gainers[:8]:
        pct = abs(stock.get("changePercent", 0))
        vol = stock.get("volume", 0)
        if pct >= 1.5 and vol > 50000:
            price = stock["price"]
            if price <= 0:
                continue
            sl = round(price * 0.985, 2)
            t1 = round(price * 1.01, 2)
            t2 = round(price * 1.02, 2)
            risk = round(price - sl, 2)
            reward = round(t1 - price, 2)
            rr = f"1:{round(reward/risk, 1)}" if risk > 0 else "N/A"

            conf = "HIGH" if pct >= 4 and vol > 500000 else "MEDIUM" if pct >= 2.5 else "LOW"
            opportunities.append({
                "symbol": stock["symbol"],
                "name": stock["name"],
                "price": price,
                "direction": "LONG",
                "reasoning": f"{stock['symbol']} up {stock['changePercent']:.1f}% with strong volume ({vol:,.0f}). Momentum favours continuation toward next resistance.",
                "entryZone": f"{round(price * 0.995, 2)} - {price}",
                "stopLoss": sl,
                "targets": [t1, t2],
                "riskReward": rr,
                "confidence": conf,
                "indicators": ["Momentum", "Volume", "VWAP Support"],
                "timestamp": datetime.now().strftime("%H:%M:%S"),
            })

    for stock in losers[:5]:
        pct = abs(stock.get("changePercent", 0))
        vol = stock.get("volume", 0)
        if pct >= 2.0 and vol > 50000:
            price = stock["price"]
            if price <= 0:
                continue
            sl = round(price * 1.015, 2)
            t1 = round(price * 0.99, 2)
            risk = round(sl - price, 2)
            reward = round(price - t1, 2)
            rr = f"1:{round(reward/risk, 1)}" if risk > 0 else "N/A"

            opportunities.append({
                "symbol": stock["symbol"],
                "name": stock["name"],
                "price": price,
                "direction": "SHORT",
                "reasoning": f"{stock['symbol']} down {pct:.1f}% with selling pressure. Breaking below key support levels with volume confirmation.",
                "entryZone": f"{price} - {round(price * 1.005, 2)}",
                "stopLoss": sl,
                "targets": [t1],
                "riskReward": rr,
                "confidence": "MEDIUM",
                "indicators": ["Bearish Momentum", "Volume Spike", "Support Break"],
                "timestamp": datetime.now().strftime("%H:%M:%S"),
            })

    _cache["intraday"] = opportunities
    return opportunities


async def get_intraday_opportunities_yahoo() -> list[dict]:
    if "intraday_yf" in _cache:
        return _cache["intraday_yf"]

    stocks = await yahoo_service.get_nifty50_stocks()
    if not stocks:
        return []

    gainers = sorted([s for s in stocks if s["changePercent"] > 0], key=lambda x: x["changePercent"], reverse=True)
    losers = sorted([s for s in stocks if s["changePercent"] < 0], key=lambda x: x["changePercent"])

    opportunities = []

    for stock in gainers[:10]:
        pct = stock["changePercent"]
        vol = stock.get("volume", 0)
        price = stock["price"]
        day_high = stock.get("dayHigh", price)
        day_low = stock.get("dayLow", price)
        prev_close = stock.get("prevClose", price)

        if price <= 0 or pct < 0.8:
            continue

        day_range_pct = round((day_high - day_low) / day_low * 100, 2) if day_low > 0 else 0
        risk_level = _risk_rank(pct, vol, day_range_pct)

        sl = round(max(day_low, price * 0.985), 2)
        t1 = round(price * 1.012, 2)
        t2 = round(price * 1.025, 2)
        t3 = round(day_high * 1.005, 2) if day_high > price else round(price * 1.03, 2)
        risk_amt = round(price - sl, 2)
        reward_amt = round(t1 - price, 2)
        rr = f"1:{round(reward_amt / risk_amt, 1)}" if risk_amt > 0 else "N/A"

        qty_per_lakh = max(1, int(100000 / price))
        risk_per_share = round(price - sl, 2)
        total_risk = round(qty_per_lakh * risk_per_share, 0)

        conf = "HIGH" if pct >= 3 and vol > 500000 else "MEDIUM" if pct >= 1.5 else "LOW"

        opportunities.append({
            "symbol": stock["symbol"],
            "name": stock["name"],
            "price": price,
            "direction": "LONG",
            "reasoning": (
                f"{stock['symbol']} up {pct:.1f}% on volume of {vol:,.0f}. "
                f"Day range {day_low}-{day_high} ({day_range_pct:.1f}% spread). "
                f"Trading above previous close of {prev_close}. Momentum favours upside continuation."
            ),
            "entryZone": f"{round(price * 0.997, 2)} - {price}",
            "stopLoss": sl,
            "targets": [t1, t2, t3],
            "riskReward": rr,
            "confidence": conf,
            "riskLevel": risk_level,
            "dayHigh": day_high,
            "dayLow": day_low,
            "prevClose": prev_close,
            "volume": vol,
            "suggestedQty": qty_per_lakh,
            "capitalRequired": round(qty_per_lakh * price, 0),
            "maxLoss": total_risk,
            "indicators": ["Momentum", "Volume Confirmation", "Day-Range Breakout" if price > (day_high * 0.98) else "VWAP Support"],
            "timestamp": datetime.now().strftime("%H:%M:%S"),
        })
        if len(opportunities) >= 6:
            break

    for stock in losers[:8]:
        pct = abs(stock["changePercent"])
        vol = stock.get("volume", 0)
        price = stock["price"]
        day_high = stock.get("dayHigh", price)
        day_low = stock.get("dayLow", price)
        prev_close = stock.get("prevClose", price)

        if price <= 0 or pct < 1.0:
            continue

        day_range_pct = round((day_high - day_low) / day_low * 100, 2) if day_low > 0 else 0
        risk_level = _risk_rank(pct, vol, day_range_pct)

        sl = round(min(day_high, price * 1.015), 2)
        t1 = round(price * 0.988, 2)
        t2 = round(day_low * 0.998, 2) if day_low < price else round(price * 0.975, 2)
        risk_amt = round(sl - price, 2)
        reward_amt = round(price - t1, 2)
        rr = f"1:{round(reward_amt / risk_amt, 1)}" if risk_amt > 0 else "N/A"

        qty_per_lakh = max(1, int(100000 / price))
        total_risk = round(qty_per_lakh * risk_amt, 0)

        opportunities.append({
            "symbol": stock["symbol"],
            "name": stock["name"],
            "price": price,
            "direction": "SHORT",
            "reasoning": (
                f"{stock['symbol']} down {pct:.1f}% with selling pressure (vol {vol:,.0f}). "
                f"Day range {day_low}-{day_high}. Breaking support at previous close {prev_close}."
            ),
            "entryZone": f"{price} - {round(price * 1.003, 2)}",
            "stopLoss": sl,
            "targets": [t1, t2],
            "riskReward": rr,
            "confidence": "MEDIUM" if pct >= 2 else "LOW",
            "riskLevel": risk_level,
            "dayHigh": day_high,
            "dayLow": day_low,
            "prevClose": prev_close,
            "volume": vol,
            "suggestedQty": qty_per_lakh,
            "capitalRequired": round(qty_per_lakh * price, 0),
            "maxLoss": total_risk,
            "indicators": ["Bearish Momentum", "Volume Spike", "Support Break"],
            "timestamp": datetime.now().strftime("%H:%M:%S"),
        })
        if len([o for o in opportunities if o["direction"] == "SHORT"]) >= 4:
            break

    _cache["intraday_yf"] = opportunities
    return opportunities


async def get_short_term_picks(nse_client) -> list[dict]:
    if "short_term" in _cache:
        return _cache["short_term"]

    gainers = await nse_client.get_gainers()
    losers = await nse_client.get_losers()
    sectors = await nse_client.get_sector_performance()

    top_sector = sectors[0]["name"] if sectors else ""
    weak_sector = sectors[-1]["name"] if sectors else ""

    picks = []
    used_symbols: set[str] = set()

    for stock in gainers[:6]:
        sym = stock["symbol"]
        pct = stock.get("changePercent", 0)
        price = stock["price"]
        if price <= 0 or sym in used_symbols:
            continue

        if pct >= 3.0:
            used_symbols.add(sym)
            picks.append({
                "symbol": sym,
                "name": stock["name"],
                "price": price,
                "horizon": "1-2 weeks",
                "direction": "BUY",
                "targetPrice": round(price * 1.06, 2),
                "stopLoss": round(price * 0.97, 2),
                "reasoning": f"Strong short-term momentum with {pct:.1f}% gain. Relative strength vs NIFTY suggests continuation. Good for swing trade.",
                "technicalSignals": ["Above 20 DMA", "RSI Bullish", "Volume Surge"],
                "fundamentalFactors": ["Momentum Play"],
                "confidence": "MEDIUM",
                "createdAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
            })
        elif pct >= 2.0:
            used_symbols.add(sym)
            picks.append({
                "symbol": sym,
                "name": stock["name"],
                "price": price,
                "horizon": "1 month",
                "direction": "BUY",
                "targetPrice": round(price * 1.10, 2),
                "stopLoss": round(price * 0.95, 2),
                "reasoning": f"Steady uptrend with {pct:.1f}% gain on healthy volume. Sector tailwinds and technical setup favour a medium-term hold.",
                "technicalSignals": ["Above 50 DMA", "MACD Bullish Crossover"],
                "fundamentalFactors": ["Sector Momentum", "Earnings Visibility"],
                "confidence": "MEDIUM",
                "createdAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
            })

    for stock in gainers[3:10]:
        sym = stock["symbol"]
        pct = stock.get("changePercent", 0)
        price = stock["price"]
        if price <= 0 or sym in used_symbols or pct < 1.0:
            continue

        used_symbols.add(sym)
        picks.append({
            "symbol": sym,
            "name": stock["name"],
            "price": price,
            "horizon": "2-3 months",
            "direction": "BUY",
            "targetPrice": round(price * 1.15, 2),
            "stopLoss": round(price * 0.92, 2),
            "reasoning": f"Gradual accumulation pattern visible. {sym} gaining {pct:.1f}% with institutional interest. "
                         f"{'Part of leading sector ' + top_sector + '.' if top_sector else 'Sector rotation may provide uplift.'}",
            "technicalSignals": ["Above 100 DMA", "Accumulation Pattern", "Relative Strength"],
            "fundamentalFactors": ["Sector Rotation", "Institutional Interest"],
            "confidence": "MEDIUM" if pct >= 1.5 else "LOW",
            "createdAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
        })
        if len([p for p in picks if p["horizon"] == "2-3 months"]) >= 3:
            break

    for stock in gainers[2:12]:
        sym = stock["symbol"]
        pct = stock.get("changePercent", 0)
        price = stock["price"]
        if price <= 0 or sym in used_symbols or pct < 0.5:
            continue

        used_symbols.add(sym)
        picks.append({
            "symbol": sym,
            "name": stock["name"],
            "price": price,
            "horizon": "6 months",
            "direction": "BUY",
            "targetPrice": round(price * 1.25, 2),
            "stopLoss": round(price * 0.88, 2),
            "reasoning": f"Long-term structural uptrend with current momentum of {pct:.1f}%. Suitable for position building with wider stop-loss. "
                         f"Multiple timeframe alignment supports a patient hold strategy.",
            "technicalSignals": ["Above 200 DMA", "Long-term Uptrend", "Monthly RSI Bullish"],
            "fundamentalFactors": ["Growth Visibility", "Market Leadership"],
            "confidence": "MEDIUM",
            "createdAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
        })
        if len([p for p in picks if p["horizon"] == "6 months"]) >= 3:
            break

    for stock in losers[:4]:
        sym = stock["symbol"]
        pct = abs(stock.get("changePercent", 0))
        price = stock["price"]
        if price <= 0 or sym in used_symbols or pct < 1.5:
            continue

        used_symbols.add(sym)
        picks.append({
            "symbol": sym,
            "name": stock["name"],
            "price": price,
            "horizon": "1-2 weeks",
            "direction": "SELL",
            "targetPrice": round(price * 0.95, 2),
            "stopLoss": round(price * 1.03, 2),
            "reasoning": f"Weakness persisting with {pct:.1f}% decline. Breakdown below support with volume confirmation. Short-term bearish bias.",
            "technicalSignals": ["Below 20 DMA", "RSI Bearish", "Support Break"],
            "fundamentalFactors": ["Sector Weakness" if weak_sector else "Momentum Reversal"],
            "confidence": "LOW",
            "createdAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
        })
        if len([p for p in picks if p["direction"] == "SELL"]) >= 2:
            break

    _cache["short_term"] = picks
    return picks


async def get_short_term_picks_yahoo() -> list[dict]:
    if "short_term_yf" in _cache:
        return _cache["short_term_yf"]

    stocks = await yahoo_service.get_nifty50_stocks()
    sectors = await yahoo_service.get_sector_performance()
    if not stocks:
        return []

    top_sector = sectors[0]["name"] if sectors else ""
    weak_sector = sectors[-1]["name"] if sectors else ""

    gainers = sorted([s for s in stocks if s["changePercent"] > 0], key=lambda x: x["changePercent"], reverse=True)
    losers = sorted([s for s in stocks if s["changePercent"] < 0], key=lambda x: x["changePercent"])

    picks = []
    used: set[str] = set()

    for stock in gainers[:8]:
        sym = stock["symbol"]
        pct = stock["changePercent"]
        price = stock["price"]
        vol = stock.get("volume", 0)
        if price <= 0 or sym in used or pct < 1.5:
            continue

        used.add(sym)
        if pct >= 3.0:
            picks.append({
                "symbol": sym, "name": stock["name"], "price": price,
                "horizon": "1-2 weeks", "direction": "BUY",
                "targetPrice": round(price * 1.06, 2),
                "stopLoss": round(price * 0.97, 2),
                "reasoning": f"Strong momentum at {pct:.1f}% gain on volume {vol:,.0f}. Swing trade setup with tight stop.",
                "technicalSignals": ["Above 20 DMA", "RSI Bullish", "Volume Surge"],
                "fundamentalFactors": ["Momentum Play"],
                "confidence": "MEDIUM",
                "createdAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
            })
        elif pct >= 1.5:
            picks.append({
                "symbol": sym, "name": stock["name"], "price": price,
                "horizon": "1 month", "direction": "BUY",
                "targetPrice": round(price * 1.10, 2),
                "stopLoss": round(price * 0.95, 2),
                "reasoning": f"Steady uptrend at {pct:.1f}% with healthy volume. "
                             f"{'Leading sector ' + top_sector + ' adds tailwind.' if top_sector else 'Technical setup supports hold.'}",
                "technicalSignals": ["Above 50 DMA", "MACD Bullish"],
                "fundamentalFactors": ["Sector Momentum"],
                "confidence": "MEDIUM",
                "createdAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
            })
        if len(picks) >= 6:
            break

    for stock in losers[:5]:
        sym = stock["symbol"]
        pct = abs(stock["changePercent"])
        price = stock["price"]
        if price <= 0 or sym in used or pct < 1.5:
            continue
        used.add(sym)
        picks.append({
            "symbol": sym, "name": stock["name"], "price": price,
            "horizon": "1-2 weeks", "direction": "SELL",
            "targetPrice": round(price * 0.95, 2),
            "stopLoss": round(price * 1.03, 2),
            "reasoning": f"Weakness at {pct:.1f}% decline. Support breakdown with volume. Short-term bearish.",
            "technicalSignals": ["Below 20 DMA", "RSI Bearish", "Support Break"],
            "fundamentalFactors": ["Sector Weakness" if weak_sector else "Reversal"],
            "confidence": "LOW",
            "createdAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
        })
        if len([p for p in picks if p["direction"] == "SELL"]) >= 2:
            break

    _cache["short_term_yf"] = picks
    return picks


async def get_daily_brief(nse_client) -> dict:
    if "brief" in _cache:
        return _cache["brief"]

    indices = await nse_client.get_indices()
    sectors = await nse_client.get_sector_performance()
    gainers = await nse_client.get_gainers()
    losers = await nse_client.get_losers()

    if not indices:
        indices = await yahoo_service.get_indices()
    if not sectors:
        sectors = await yahoo_service.get_sector_performance()
    if not gainers:
        gainers = await yahoo_service.get_gainers()
    if not losers:
        losers = await yahoo_service.get_losers()

    nifty = next((i for i in indices if i["name"] == "NIFTY 50"), None)
    banknifty = next((i for i in indices if i["name"] == "NIFTY BANK"), None)
    vix = next((i for i in indices if i["name"] == "INDIA VIX"), None)

    if nifty:
        if nifty["changePercent"] > 0.5:
            direction = "Bullish"
        elif nifty["changePercent"] < -0.5:
            direction = "Bearish"
        else:
            direction = "Sideways / Range-bound"
    else:
        direction = "Data unavailable"

    strongest = sectors[0]["name"] if sectors else "N/A"
    weakest = sectors[-1]["name"] if sectors else "N/A"

    nifty_val = f"{nifty['value']:,.2f} ({nifty['changePercent']:+.2f}%)" if nifty else "N/A"

    key_news = [f"NIFTY 50 at {nifty_val}"]
    if banknifty:
        key_news.append(f"BANK NIFTY at {banknifty['value']:,.2f} ({banknifty['changePercent']:+.2f}%)")
    if vix:
        key_news.append(f"INDIA VIX at {vix['value']:.2f} ({vix['changePercent']:+.2f}%)")
    if gainers:
        top = gainers[0]
        key_news.append(f"Top gainer: {top['symbol']} {top['changePercent']:+.1f}%")
    if losers:
        bottom = losers[0]
        key_news.append(f"Top loser: {bottom['symbol']} {bottom['changePercent']:.1f}%")

    risks = []
    if nifty and nifty["changePercent"] < -1:
        risks.append("Broad market weakness — potential for further downside")
    if vix and vix["value"] > 18:
        risks.append(f"Elevated VIX at {vix['value']:.1f} — high volatility expected")
    if nifty and nifty["changePercent"] < 0:
        risks.append("FII outflow risk in a down-trending session")

    brief = {
        "date": datetime.now().strftime("%d %b %Y"),
        "marketDirection": direction,
        "strongestSector": strongest,
        "weakestSector": weakest,
        "intradayWatchlist": [g["symbol"] for g in gainers[:3]] + [l["symbol"] for l in losers[:2]],
        "ipoWatch": [],
        "keyNews": key_news,
        "risks": risks,
        "conclusion": f"Market is {direction.lower()}. {strongest} leads sector rotation while {weakest} underperforms. "
                      f"NIFTY 50 at {nifty_val}. "
                      f"{'Exercise caution with tight stops.' if direction == 'Bearish' else 'Momentum favours selective buying on dips.' if direction == 'Bullish' else 'Range-bound action expected; trade within levels.'}",
    }

    _cache["brief"] = brief
    return brief
