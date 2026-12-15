import { useState, useEffect, useCallback } from 'react';
import { RefreshCw, Filter, ArrowUpDown, AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import { fetchScreener } from '../services/api';

interface ScreenerStock {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  sector: string;
  dayHigh: number;
  dayLow: number;
  prevClose: number;
  dayRangePct: number;
  distFromHigh: number;
  mcapWeight: number;
}

export default function Screener() {
  const [stocks, setStocks] = useState<ScreenerStock[]>([]);
  const [sectors, setSectors] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState('changePercent');
  const [direction, setDirection] = useState('desc');
  const [sectorFilter, setSectorFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchScreener({ sort_by: sortBy, direction, sector: sectorFilter || undefined });
      setStocks(res.data || []);
      if (res.sectors) setSectors(res.sectors);
    } catch { /* silent */ }
    setLoading(false);
  }, [sortBy, direction, sectorFilter]);

  useEffect(() => { load(); }, [load]);

  const toggleSort = (field: string) => {
    if (sortBy === field) {
      setDirection(d => d === 'desc' ? 'asc' : 'desc');
    } else {
      setSortBy(field);
      setDirection('desc');
    }
  };

  const SortIcon = ({ field }: { field: string }) => (
    sortBy === field ? (direction === 'desc' ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-30" />
  );

  const formatVol = (v: number) => {
    if (v >= 10_000_000) return (v / 10_000_000).toFixed(1) + 'Cr';
    if (v >= 100_000) return (v / 100_000).toFixed(1) + 'L';
    if (v >= 1000) return (v / 1000).toFixed(1) + 'K';
    return String(v);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-text-primary">Stock Screener</h1>
          <p className="text-xs text-text-muted mt-0.5">Filter and sort NIFTY 50 stocks by any metric</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowFilters(!showFilters)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-border rounded-lg hover:bg-surface-hover transition-colors">
            <Filter className="w-3.5 h-3.5" /> Filters {sectorFilter && <span className="bg-primary text-white px-1.5 rounded-full text-[10px]">1</span>}
          </button>
          <button onClick={load} disabled={loading} className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-text-secondary hover:text-primary hover:bg-primary/5 rounded-lg transition-colors">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="bg-surface border border-border rounded-xl p-3 flex flex-wrap gap-3 items-center">
          <div>
            <label className="text-[10px] text-text-muted block mb-1">Sector</label>
            <select value={sectorFilter} onChange={e => setSectorFilter(e.target.value)} className="text-xs border border-border rounded-lg px-2 py-1.5 bg-bg text-text-primary">
              <option value="">All sectors</option>
              {sectors.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          {sectorFilter && (
            <button onClick={() => setSectorFilter('')} className="text-[10px] text-primary hover:underline mt-4">Clear filters</button>
          )}
        </div>
      )}

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-bg">
                {[
                  { key: 'symbol', label: 'Symbol' },
                  { key: 'price', label: 'Price' },
                  { key: 'changePercent', label: 'Change %' },
                  { key: 'volume', label: 'Volume' },
                  { key: 'dayRangePct', label: 'Day Range %' },
                  { key: 'sector', label: 'Sector' },
                ].map(col => (
                  <th key={col.key} onClick={() => toggleSort(col.key)} className="text-left px-3 py-2.5 text-text-muted font-medium cursor-pointer hover:text-primary select-none whitespace-nowrap">
                    <span className="flex items-center gap-1">
                      {col.label} <SortIcon field={col.key} />
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && stocks.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-10 text-text-muted">
                  <RefreshCw className="w-5 h-5 animate-spin inline mr-2" />Loading...
                </td></tr>
              ) : stocks.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-10 text-text-muted">No stocks match your filters</td></tr>
              ) : stocks.map(stock => (
                <tr key={stock.symbol} className="border-b border-border hover:bg-surface-hover transition-colors">
                  <td className="px-3 py-2.5">
                    <div className="font-medium text-text-primary">{stock.symbol}</div>
                    <div className="text-[10px] text-text-muted truncate max-w-[120px]">{stock.name}</div>
                  </td>
                  <td className="px-3 py-2.5 font-medium text-text-primary">₹{stock.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td className="px-3 py-2.5">
                    <span className={`font-medium ${stock.changePercent >= 0 ? 'text-green' : 'text-red'}`}>
                      {stock.changePercent > 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                    </span>
                    <span className="text-text-muted ml-1">({stock.change > 0 ? '+' : ''}{stock.change.toFixed(2)})</span>
                  </td>
                  <td className="px-3 py-2.5 text-text-secondary">{formatVol(stock.volume)}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, stock.dayRangePct * 20)}%` }} />
                      </div>
                      <span className="text-text-muted">{stock.dayRangePct.toFixed(1)}%</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="bg-primary/5 text-primary px-2 py-0.5 rounded-full text-[10px] font-medium">{stock.sector}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {stocks.length > 0 && (
          <div className="border-t border-border px-3 py-2 text-[10px] text-text-muted flex justify-between">
            <span>{stocks.length} stocks</span>
            <span>Sorted by {sortBy} ({direction})</span>
          </div>
        )}
      </div>

      <div className="flex items-start gap-2 bg-amber/5 border border-amber/20 rounded-lg p-2.5 text-[10px] text-text-secondary">
        <AlertTriangle className="w-3.5 h-3.5 text-amber shrink-0 mt-0.5" />
        <p>Data is ~15 min delayed. Screener is for research purposes only. Click column headers to sort. Not investment advice.</p>
      </div>
    </div>
  );
}
