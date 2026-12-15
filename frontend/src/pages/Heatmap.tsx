import { useState, useEffect, useCallback } from 'react';
import { RefreshCw, AlertTriangle, TrendingUp, TrendingDown } from 'lucide-react';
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

function getColor(pct: number): string {
  if (pct >= 3) return 'bg-green-600 text-white';
  if (pct >= 1.5) return 'bg-green-500 text-white';
  if (pct >= 0.5) return 'bg-green-400 text-white';
  if (pct > 0) return 'bg-green-300 text-green-900';
  if (pct === 0) return 'bg-gray-200 text-gray-700';
  if (pct > -0.5) return 'bg-red-300 text-red-900';
  if (pct > -1.5) return 'bg-red-400 text-white';
  if (pct > -3) return 'bg-red-500 text-white';
  return 'bg-red-600 text-white';
}

function formatVol(v: number): string {
  if (v >= 10_000_000) return (v / 10_000_000).toFixed(1) + 'Cr';
  if (v >= 100_000) return (v / 100_000).toFixed(1) + 'L';
  if (v >= 1000) return (v / 1000).toFixed(1) + 'K';
  return String(v);
}

export default function Heatmap() {
  const [sectors, setSectors] = useState<HeatmapSector[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<HeatmapStock | null>(null);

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

  const totalWeight = sectors.reduce((s, sec) => s + sec.totalWeight, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-text-primary">Market Heatmap</h1>
          <p className="text-xs text-text-muted mt-0.5">NIFTY 50 stocks sized by market cap, colored by % change</p>
        </div>
        <button onClick={load} disabled={loading} className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-text-secondary hover:text-primary hover:bg-primary/5 rounded-lg transition-colors">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Color legend */}
      <div className="flex items-center gap-1 text-[10px] flex-wrap">
        <span className="text-text-muted mr-1">Change:</span>
        {[
          { label: '>3%', cls: 'bg-green-600 text-white' },
          { label: '1-3%', cls: 'bg-green-500 text-white' },
          { label: '0-1%', cls: 'bg-green-300 text-green-900' },
          { label: '0%', cls: 'bg-gray-200 text-gray-700' },
          { label: '0 to -1%', cls: 'bg-red-300 text-red-900' },
          { label: '-1 to -3%', cls: 'bg-red-500 text-white' },
          { label: '<-3%', cls: 'bg-red-600 text-white' },
        ].map((l) => (
          <span key={l.label} className={`${l.cls} px-1.5 py-0.5 rounded`}>{l.label}</span>
        ))}
      </div>

      {error && (
        <div className="bg-red/5 border border-red/20 rounded-lg p-3 text-sm text-red flex items-center gap-2">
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
          {/* Selected stock detail */}
          {selected && (
            <div className="bg-surface border border-border rounded-xl p-3 sm:p-4 flex items-center gap-4 flex-wrap">
              <div>
                <span className="text-lg font-bold text-text-primary">{selected.symbol}</span>
                <span className="text-xs text-text-muted ml-2">{selected.name}</span>
              </div>
              <div className="text-right">
                <div className="text-base font-semibold">₹{selected.price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                <div className={`text-sm font-medium ${selected.changePercent >= 0 ? 'text-green' : 'text-red'}`}>
                  {selected.changePercent > 0 ? '+' : ''}{selected.changePercent.toFixed(2)}%
                  {selected.changePercent >= 0 ? <TrendingUp className="w-3.5 h-3.5 inline ml-1" /> : <TrendingDown className="w-3.5 h-3.5 inline ml-1" />}
                </div>
              </div>
              <div className="text-xs text-text-muted">Vol: {formatVol(selected.volume)}</div>
              <button onClick={() => setSelected(null)} className="ml-auto text-xs text-text-muted hover:text-text-primary">✕</button>
            </div>
          )}

          {/* Treemap grid */}
          <div className="space-y-2">
            {sectors.map((sector) => {
              const sectorPct = totalWeight > 0 ? (sector.totalWeight / totalWeight) * 100 : 0;
              return (
                <div key={sector.name}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-semibold text-text-primary">{sector.name}</span>
                    <span className={`text-[10px] font-medium ${sector.avgChange >= 0 ? 'text-green' : 'text-red'}`}>
                      {sector.avgChange > 0 ? '+' : ''}{sector.avgChange.toFixed(2)}%
                    </span>
                    <span className="text-[10px] text-text-muted">{sectorPct.toFixed(1)}% of NIFTY</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {sector.stocks.map((stock) => {
                      const w = Math.max(60, Math.min(180, stock.weight * 20));
                      const h = Math.max(50, Math.min(90, stock.weight * 12));
                      return (
                        <button
                          key={stock.symbol}
                          onClick={() => setSelected(stock)}
                          className={`${getColor(stock.changePercent)} rounded-lg flex flex-col items-center justify-center transition-all hover:scale-105 hover:shadow-md cursor-pointer border-0`}
                          style={{ width: `${w}px`, height: `${h}px`, minWidth: '60px' }}
                        >
                          <span className="text-[11px] font-bold leading-tight">{stock.symbol}</span>
                          <span className="text-[10px] font-medium">
                            {stock.changePercent > 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                          </span>
                          <span className="text-[9px] opacity-80">₹{stock.price.toFixed(0)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <div className="flex items-start gap-2 bg-amber/5 border border-amber/20 rounded-lg p-2.5 text-[10px] text-text-secondary">
        <AlertTriangle className="w-3.5 h-3.5 text-amber shrink-0 mt-0.5" />
        <p>Box sizes represent approximate NIFTY 50 weightage. Colors show today's % change. Data is ~15 min delayed via Yahoo Finance. Not investment advice.</p>
      </div>
    </div>
  );
}
