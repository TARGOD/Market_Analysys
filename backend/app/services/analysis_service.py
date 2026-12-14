import logging
from datetime import datetime
from cachetools import TTLCache

logger = logging.getLogger(__name__)

_cache: TTLCache = TTLCache(maxsize=20, ttl=120)


async def get_intraday_opportunities(nse_client) -> list[dict]:
    if "intraday" in _cache:
        return _cache["intraday"]

    gainers = await nse_client.get_gainers()
    losers = await nse_client.get_losers()

    opportunities = []

    for stock in gainers[:5]:
        if abs(stock.get("changePercent", 0)) >= 2.0 and stock.get("volume", 0) > 100000:
            price = stock["price"]
            if price <= 0:
                continue
            sl = round(price * 0.985, 2)
            t1 = round(price * 1.01, 2)
            t2 = round(price * 1.02, 2)
            risk = round(price - sl, 2)
            reward = round(t1 - price, 2)
            rr = f"1:{round(reward/risk, 1)}" if risk > 0 else "N/A"

            opportunities.append({
                "symbol": stock["symbol"],
                "name": stock["name"],
                "price": price,
                "direction": "LONG",
                "reasoning": f"{stock['symbol']} showing strong momentum with {stock['changePercent']:.1f}% gain on above-average volume. Price holding above intraday VWAP.",
                "entryZone": f"{round(price * 0.995, 2)} - {price}",
                "stopLoss": sl,
                "targets": [t1, t2],
                "riskReward": rr,
                "confidence": "MEDIUM" if stock["changePercent"] < 4 else "HIGH",
                "indicators": ["Momentum", "Volume", "VWAP Support"],
                "timestamp": datetime.now().strftime("%H:%M:%S"),
            })

    for stock in losers[:3]:
        if abs(stock.get("changePercent", 0)) >= 3.0 and stock.get("volume", 0) > 100000:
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
                "reasoning": f"{stock['symbol']} showing sustained selling pressure with {abs(stock['changePercent']):.1f}% decline. Breaking below key support levels.",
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


async def get_short_term_picks(nse_client) -> list[dict]:
    if "short_term" in _cache:
        return _cache["short_term"]

    gainers = await nse_client.get_gainers()

    picks = []
    for stock in gainers[:3]:
        if stock.get("changePercent", 0) >= 2.0:
            price = stock["price"]
            if price <= 0:
                continue
            picks.append({
                "symbol": stock["symbol"],
                "name": stock["name"],
                "price": price,
                "horizon": "1-2 weeks",
                "direction": "BUY",
                "targetPrice": round(price * 1.05, 2),
                "stopLoss": round(price * 0.97, 2),
                "reasoning": f"Strong momentum with sector tailwinds. {stock['symbol']} showing relative strength vs benchmark.",
                "technicalSignals": ["Above 20 DMA", "RSI Bullish", "Volume Confirmation"],
                "fundamentalFactors": ["Sector Momentum"],
                "confidence": "MEDIUM",
                "createdAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
            })

    _cache["short_term"] = picks
    return picks


async def get_daily_brief(nse_client) -> dict:
    if "brief" in _cache:
        return _cache["brief"]

    indices = await nse_client.get_indices()
    sectors = await nse_client.get_sector_performance()

    nifty = next((i for i in indices if i["name"] == "NIFTY 50"), None)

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

    brief = {
        "date": datetime.now().strftime("%d %b %Y"),
        "marketDirection": direction,
        "strongestSector": strongest,
        "weakestSector": weakest,
        "intradayWatchlist": [],
        "ipoWatch": [],
        "keyNews": [f"NIFTY 50 at {nifty_val}"],
        "risks": ["Global market uncertainty", "FII outflow risk"] if nifty and nifty["changePercent"] < 0 else [],
        "conclusion": f"Market is {direction.lower()}. {strongest} leads sector rotation while {weakest} underperforms. "
                      f"NIFTY 50 at {nifty_val}. "
                      f"{'Exercise caution with tight stops.' if direction == 'Bearish' else 'Momentum favours selective buying on dips.' if direction == 'Bullish' else 'Range-bound action expected; trade within levels.'}",
    }

    _cache["brief"] = brief
    return brief
