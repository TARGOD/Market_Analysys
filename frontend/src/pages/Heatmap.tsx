import { useState, useEffect, useCallback, useMemo } from 'react';
import { RefreshCw, AlertTriangle, TrendingUp, TrendingDown, Info, X } from 'lucide-react';
import { fetchHeatmap } from '../services/api';

interface HeatmapStock {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  weight: number;
}

interface HeatmapSector {
  name: string;
  stocks: HeatmapStock[];
  totalWeight: number;
  avgChange: number;
}

function getColorStyle(pct: number): { bg: string; text: string; border: string } {
  if (pct >= 3) return { bg: '#15803d', text: '#ffffff', border: '#166534' };
  if (pct >= 2) return { bg: '#16a34a', text: '#ffffff', border: '#15803d' };
  if (pct >= 1) return { bg: '#22c55e', text: '#ffffff', border: '#16a34a' };
  if (pct >= 0.5) return { bg: '#4ade80', text: '#14532d', border: '#22c55e' };
  if (pct > 0) return { bg: '#86efac', text: '#14532d', border: '#4ade80' };
  if (pct === 0) return { bg: '#e5e7eb', text: '#374151', border: '#d1d5db' };
  if (pct > -0.5) return { bg: '#fca5a5', text: '#7f1d1d', border: '#f87171' };
  if (pct > -1) return { bg: '#f87171', text: '#ffffff', border: '#ef4444' };
  if (pct > -2) return { bg: '#ef4444', text: '#ffffff', border: '#dc2626' };
  if (pct > -3) return { bg: '#dc2626', text: '#ffffff', border: '#b91c1c' };
  return { bg: '#991b1b', text: '#ffffff', border: '#7f1d1d' };
}

function formatVol(v: number): string {
  if (v >= 10_000_000) return (v / 10_000_000).toFixed(1) + ' Cr';
  if (v >= 100_000) return (v / 100_000).toFixed(1) + ' L';
  if (v >= 1000) return (v / 1000).toFixed(1) + 'K';
  return String(v);
}

function formatPrice(p: number): string {
  return '₹' + p.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function Heatmap() {
  const [sectors, setSectors] = useState<HeatmapSector[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<HeatmapStock | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [hoveredStock, setHoveredStock] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'sector' | 'all'>('sector');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchHeatmap();
      setSectors(res.data || []);
    } catch {
      setError('Failed to load heatmap data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); const id = setInterval(load, 90000); return () => clearInterval(id); }, [load]);

  const allStocks = useMemo(() => sectors.flatMap(s => s.stocks), [sectors]);
  const totalWeight = useMemo(() => sectors.reduce((s, sec) => s + sec.totalWeight, 0), [sectors]);

  const summary = useMemo(() => {
    if (allStocks.length === 0) return null;
    const up = allStocks.filter(s => s.changePercent > 0).length;
    const down = allStocks.filter(s => s.changePercent < 0).length;
    const unchanged = allStocks.length - up - down;
    const avgChange = allStocks.reduce((a, s) => a + s.changePercent, 0) / allStocks.length;
    const topGainer = [...allStocks].sort((a, b) => b.changePercent - a.changePercent)[0];
    const topLoser = [...allStocks].sort((a, b) => a.changePercent - b.changePercent)[0];
    const mood = avgChange > 0.5 ? 'Bullish' : avgChange > 0 ? 'Mildly Bullish' : avgChange > -0.5 ? 'Mildly Bearish' : 'Bearish';
    const moodColor = avgChange > 0.5 ? 'text-green-600' : avgChange > 0 ? 'text-green-500' : avgChange > -0.5 ? 'text-orange-500' : 'text-red-600';
    return { up, down, unchanged, avgChange, topGainer, topLoser, mood, moodColor, total: allStocks.length };
  }, [allStocks]);

  return (
    <div className="space-y-4 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-text-primary flex items-center gap-2">
            Market Heatmap
            <button
              onClick={() => setShowGuide(!showGuide)}
              className="text-primary/60 hover:text-primary transition-colors"
              title="What is this?"
            >
              <Info className="w-5 h-5" />
            </button>
          </h1>
          <p className="text-sm text-text-muted mt-1">
            See which NIFTY 50 stocks are up or down today — at a glance
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-surface border border-border rounded-lg overflow-hidden text-xs">
            <button
              onClick={() => setViewMode('sector')}
              className={`px-3 py-1.5 transition-colors ${viewMode === 'sector' ? 'bg-primary text-white' : 'text-text-secondary hover:bg-primary/5'}`}
            >
              By Sector
            </button>
            <button
              onClick={() => setViewMode('all')}
              className={`px-3 py-1.5 transition-colors ${viewMode === 'all' ? 'bg-primary text-white' : 'text-text-secondary hover:bg-primary/5'}`}
            >
              All Stocks
            </button>
          </div>
          <button onClick={load} disabled={loading} className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-text-secondary hover:text-primary hover:bg-primary/5 rounded-lg border border-border transition-colors">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* How to read guide */}
      {showGuide && (
        <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 relative">
          <button onClick={() => setShowGuide(false)} className="absolute top-3 right-3 text-text-muted hover:text-text-primary">
            <X className="w-4 h-4" />
          </button>
          <h3 className="font-semibold text-text-primary mb-2 text-sm">How to read this heatmap</h3>
          <div className="grid sm:grid-cols-3 gap-3 text-xs text-text-secondary">
            <div className="flex gap-2">
              <span className="text-lg">🟩</span>
              <div>
                <span className="font-medium text-text-primary block">Green = Stock is UP</span>
                Darker green = bigger gain. Light green = small gain.
              </div>
            </div>
            <div className="flex gap-2">
              <span className="text-lg">🟥</span>
              <div>
                <span className="font-medium text-text-primary block">Red = Stock is DOWN</span>
                Darker red = bigger drop. Light red = small drop.
              </div>
            </div>
            <div className="flex gap-2">
              <span className="text-lg">📦</span>
              <div>
                <span className="font-medium text-text-primary block">Box Size = Company Size</span>
                Bigger box = higher market cap weight in NIFTY 50.
              </div>
            </div>
          </div>
          <p className="text-[11px] text-text-muted mt-3">
            Click any stock to see details. This shows all 50 NIFTY stocks grouped by sector — if most boxes are green, the market is in a good mood!
          </p>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" />
          {error}
          <button onClick={load} className="ml-auto text-xs underline">Retry</button>
        </div>
      )}

      {loading && sectors.length === 0 ? (
        <div className="flex items-center justify-center py-20">
          <RefreshCw className="w-6 h-6 animate-spin text-primary mr-2" />
          <span className="text-text-secondary">Loading heatmap...</span>
        </div>
      ) : (
        <>
          {/* Market Summary Bar */}
          {summary && (
            <div className="bg-surface border border-border rounded-xl p-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                <div className="text-center">
                  <div className={`text-lg font-bold ${summary.moodColor}`}>{summary.mood}</div>
                  <div className="text-[11px] text-text-muted">Market Mood</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-text-primary">
                    <span className="text-green-600">{summary.up}</span>
                    <span className="text-text-muted mx-1">/</span>
                    <span className="text-red-600">{summary.down}</span>
                  </div>
                  <div className="text-[11px] text-text-muted">Up / Down</div>
                </div>
                <div className="text-center">
                  <div className={`text-lg font-bold ${summary.avgChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {summary.avgChange > 0 ? '+' : ''}{summary.avgChange.toFixed(2)}%
                  </div>
                  <div className="text-[11px] text-text-muted">Avg Change</div>
                </div>
                <div className="text-center">
                  <div className="text-sm font-bold text-green-600 flex items-center justify-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5" />
                    {summary.topGainer.symbol}
                    <span className="text-xs font-medium">+{summary.topGainer.changePercent.toFixed(1)}%</span>
                  </div>
                  <div className="text-[11px] text-text-muted">Top Gainer</div>
                </div>
                <div className="text-center">
                  <div className="text-sm font-bold text-red-600 flex items-center justify-center gap-1">
                    <TrendingDown className="w-3.5 h-3.5" />
                    {summary.topLoser.symbol}
                    <span className="text-xs font-medium">{summary.topLoser.changePercent.toFixed(1)}%</span>
                  </div>
                  <div className="text-[11px] text-text-muted">Top Loser</div>
                </div>
              </div>
              {/* Visual bar showing up vs down ratio */}
              <div className="mt-3 h-2 rounded-full overflow-hidden flex bg-gray-200">
                <div
                  className="bg-green-500 transition-all duration-500"
                  style={{ width: `${(summary.up / summary.total) * 100}%` }}
                />
                {summary.unchanged > 0 && (
                  <div
                    className="bg-gray-400 transition-all duration-500"
                    style={{ width: `${(summary.unchanged / summary.total) * 100}%` }}
                  />
                )}
                <div
                  className="bg-red-500 transition-all duration-500"
                  style={{ width: `${(summary.down / summary.total) * 100}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-text-muted mt-1">
                <span>{summary.up} stocks up ({((summary.up / summary.total) * 100).toFixed(0)}%)</span>
                <span>{summary.down} stocks down ({((summary.down / summary.total) * 100).toFixed(0)}%)</span>
              </div>
            </div>
          )}

          {/* Color Legend */}
          <div className="flex items-center gap-1.5 text-[10px] flex-wrap px-1">
            <span className="text-text-muted mr-1 text-xs font-medium">Color guide:</span>
            {[
              { label: '> +3%', bg: '#15803d', text: '#fff' },
              { label: '+1 to 3%', bg: '#22c55e', text: '#fff' },
              { label: '0 to +1%', bg: '#86efac', text: '#14532d' },
              { label: 'No change', bg: '#e5e7eb', text: '#374151' },
              { label: '0 to -1%', bg: '#fca5a5', text: '#7f1d1d' },
              { label: '-1 to -3%', bg: '#ef4444', text: '#fff' },
              { label: '< -3%', bg: '#991b1b', text: '#fff' },
            ].map((l) => (
              <span
                key={l.label}
                className="px-2 py-0.5 rounded-md font-medium"
                style={{ backgroundColor: l.bg, color: l.text }}
              >
                {l.label}
              </span>
            ))}
          </div>

          {/* Selected stock detail panel */}
          {selected && (
            <div className="bg-surface border-2 border-primary/30 rounded-xl p-4 shadow-lg">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="text-xl font-bold text-text-primary">{selected.symbol}</span>
                    <span
                      className="px-2.5 py-0.5 rounded-full text-xs font-bold"
                      style={{
                        backgroundColor: getColorStyle(selected.changePercent).bg,
                        color: getColorStyle(selected.changePercent).text
                      }}
                    >
                      {selected.changePercent > 0 ? '+' : ''}{selected.changePercent.toFixed(2)}%
                    </span>
                  </div>
                  <p className="text-xs text-text-muted mt-1">{selected.name}</p>
                </div>
                <button onClick={() => setSelected(null)} className="text-text-muted hover:text-text-primary p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-4 mt-3">
                <div>
                  <div className="text-lg font-bold text-text-primary">{formatPrice(selected.price)}</div>
                  <div className="text-[11px] text-text-muted">Current Price</div>
                </div>
                <div>
                  <div className={`text-lg font-bold ${selected.change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {selected.change > 0 ? '+' : ''}{formatPrice(selected.change).replace('₹', '₹')}
                  </div>
                  <div className="text-[11px] text-text-muted">Day Change</div>
                </div>
                <div>
                  <div className="text-lg font-bold text-text-primary">{formatVol(selected.volume)}</div>
                  <div className="text-[11px] text-text-muted">Volume</div>
                </div>
              </div>
            </div>
          )}

          {/* Treemap */}
          {viewMode === 'sector' ? (
            <div className="space-y-3">
              {sectors.map((sector) => {
                const sectorPct = totalWeight > 0 ? (sector.totalWeight / totalWeight) * 100 : 0;
                return (
                  <div key={sector.name} className="bg-surface border border-border rounded-xl overflow-hidden">
                    {/* Sector header */}
                    <div className="flex items-center justify-between px-4 py-2.5 bg-gray-50 border-b border-border">
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-text-primary">{sector.name}</span>
                        <span className="text-xs text-text-muted bg-white px-2 py-0.5 rounded-full border border-border">
                          {sector.stocks.length} stocks • {sectorPct.toFixed(1)}% of NIFTY
                        </span>
                      </div>
                      <span className={`text-sm font-bold ${sector.avgChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {sector.avgChange > 0 ? '+' : ''}{sector.avgChange.toFixed(2)}%
                      </span>
                    </div>
                    {/* Stock tiles */}
                    <div className="flex flex-wrap gap-1.5 p-3">
                      {sector.stocks.map((stock) => {
                        const minW = 90;
                        const maxW = 220;
                        const w = Math.max(minW, Math.min(maxW, stock.weight * 25));
                        const h = Math.max(70, Math.min(100, stock.weight * 14));
                        const colors = getColorStyle(stock.changePercent);
                        const isHovered = hoveredStock === stock.symbol;
                        const isSelected = selected?.symbol === stock.symbol;
                        return (
                          <button
                            key={stock.symbol}
                            onClick={() => setSelected(stock)}
                            onMouseEnter={() => setHoveredStock(stock.symbol)}
                            onMouseLeave={() => setHoveredStock(null)}
                            className="rounded-lg flex flex-col items-center justify-center transition-all cursor-pointer relative"
                            style={{
                              width: `${w}px`,
                              height: `${h}px`,
                              minWidth: `${minW}px`,
                              backgroundColor: colors.bg,
                              color: colors.text,
                              border: `2px solid ${isSelected ? '#6366f1' : isHovered ? colors.border : 'transparent'}`,
                              transform: isHovered ? 'scale(1.05)' : 'scale(1)',
                              zIndex: isHovered ? 10 : 1,
                              boxShadow: isHovered ? '0 4px 12px rgba(0,0,0,0.15)' : 'none',
                            }}
                          >
                            <span className="text-xs font-bold leading-tight">{stock.symbol}</span>
                            <span className="text-sm font-bold mt-0.5">
                              {stock.changePercent > 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                            </span>
                            <span className="text-[10px] opacity-80 mt-0.5">
                              {formatPrice(stock.price)}
                            </span>
                            {/* Tooltip on hover */}
                            {isHovered && (
                              <div className="absolute -top-16 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-[10px] rounded-lg px-3 py-2 whitespace-nowrap z-50 shadow-xl pointer-events-none">
                                <div className="font-bold">{stock.name}</div>
                                <div>Vol: {formatVol(stock.volume)} • Wt: {stock.weight.toFixed(1)}%</div>
                                <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-gray-900 rotate-45" />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* All stocks view - single flat treemap */
            <div className="bg-surface border border-border rounded-xl p-3">
              <div className="flex flex-wrap gap-1.5">
                {[...allStocks].sort((a, b) => b.weight - a.weight).map((stock) => {
                  const minW = 80;
                  const maxW = 200;
                  const w = Math.max(minW, Math.min(maxW, stock.weight * 22));
                  const h = Math.max(65, Math.min(95, stock.weight * 13));
                  const colors = getColorStyle(stock.changePercent);
                  const isHovered = hoveredStock === stock.symbol;
                  const isSelected = selected?.symbol === stock.symbol;
                  return (
                    <button
                      key={stock.symbol}
                      onClick={() => setSelected(stock)}
                      onMouseEnter={() => setHoveredStock(stock.symbol)}
                      onMouseLeave={() => setHoveredStock(null)}
                      className="rounded-lg flex flex-col items-center justify-center transition-all cursor-pointer relative"
                      style={{
                        width: `${w}px`,
                        height: `${h}px`,
                        minWidth: `${minW}px`,
                        backgroundColor: colors.bg,
                        color: colors.text,
                        border: `2px solid ${isSelected ? '#6366f1' : isHovered ? colors.border : 'transparent'}`,
                        transform: isHovered ? 'scale(1.05)' : 'scale(1)',
                        zIndex: isHovered ? 10 : 1,
                        boxShadow: isHovered ? '0 4px 12px rgba(0,0,0,0.15)' : 'none',
                      }}
                    >
                      <span className="text-xs font-bold leading-tight">{stock.symbol}</span>
                      <span className="text-sm font-bold mt-0.5">
                        {stock.changePercent > 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                      </span>
                      <span className="text-[10px] opacity-80 mt-0.5">
                        {formatPrice(stock.price)}
                      </span>
                      {isHovered && (
                        <div className="absolute -top-16 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-[10px] rounded-lg px-3 py-2 whitespace-nowrap z-50 shadow-xl pointer-events-none">
                          <div className="font-bold">{stock.name}</div>
                          <div>Vol: {formatVol(stock.volume)} • Wt: {stock.weight.toFixed(1)}%</div>
                          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-gray-900 rotate-45" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Disclaimer */}
      <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg p-3 text-[11px] text-amber-800">
        <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
        <p>
          <span className="font-semibold">Data source:</span> Yahoo Finance (~15 min delayed).
          Box sizes show approximate NIFTY 50 weightage. Colors show today's % change.
          This is for educational purposes only — not investment advice.
        </p>
      </div>
    </div>
  );
}
