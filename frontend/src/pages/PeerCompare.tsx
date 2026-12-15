import { useState, useEffect } from 'react';
import { fetchScreener } from '../services/api';
import { GitCompare, Loader2, Plus, X, ArrowUpDown, Info } from 'lucide-react';

interface StockData {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  dayHigh: number;
  dayLow: number;
  prevClose: number;
  sector: string;
  dayRangePct: number;
  mcapWeight: number;
}

export default function PeerCompare() {
  const [allStocks, setAllStocks] = useState<StockData[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [showPicker, setShowPicker] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    fetchScreener({ sort_by: 'mcapWeight', direction: 'desc' })
      .then(res => {
        setAllStocks(res.data || []);
        setSelected(['RELIANCE', 'TCS', 'HDFCBANK']);
      })
      .catch(() => setError('Failed to load stock data'))
      .finally(() => setLoading(false));
  }, []);

  const selectedStocks = selected.map(sym => allStocks.find(s => s.symbol === sym)).filter(Boolean) as StockData[];
  const searchFiltered = allStocks.filter(s =>
    !selected.includes(s.symbol) &&
    (s.symbol.toLowerCase().includes(search.toLowerCase()) || s.name.toLowerCase().includes(search.toLowerCase()))
  );

  const addStock = (sym: string) => {
    if (selected.length < 5) {
      setSelected([...selected, sym]);
      setSearch('');
      setShowPicker(false);
    }
  };

  const removeStock = (sym: string) => setSelected(selected.filter(s => s !== sym));

  const metrics = [
    { key: 'price', label: 'Price', format: (v: number) => `₹${v.toLocaleString()}`, highlight: 'none' as const },
    { key: 'changePercent', label: 'Day change', format: (v: number) => `${v >= 0 ? '+' : ''}${v}%`, highlight: 'high' as const },
    { key: 'volume', label: 'Volume', format: (v: number) => v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(0)}K` : String(v), highlight: 'high' as const },
    { key: 'dayHigh', label: 'Day high', format: (v: number) => `₹${v.toLocaleString()}`, highlight: 'none' as const },
    { key: 'dayLow', label: 'Day low', format: (v: number) => `₹${v.toLocaleString()}`, highlight: 'none' as const },
    { key: 'dayRangePct', label: 'Day range %', format: (v: number) => `${v}%`, highlight: 'high' as const },
    { key: 'prevClose', label: 'Prev close', format: (v: number) => `₹${v.toLocaleString()}`, highlight: 'none' as const },
    { key: 'mcapWeight', label: 'NIFTY weight', format: (v: number) => `${v}%`, highlight: 'high' as const },
    { key: 'sector', label: 'Sector', format: (v: string) => v, highlight: 'none' as const },
  ];

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="w-8 h-8 text-primary animate-spin" />
      <span className="ml-3 text-text-secondary">Loading stocks for comparison...</span>
    </div>
  );

  if (error) return <div className="text-center py-20 text-red-500">{error}</div>;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-text-primary flex items-center gap-2">
            <GitCompare className="w-5 h-5 text-primary" />
            Peer comparison
          </h1>
          <p className="text-sm text-text-secondary mt-0.5">Compare up to 5 stocks side by side</p>
        </div>
        <button onClick={() => setShowGuide(!showGuide)}
          className="flex items-center gap-1 px-3 py-1.5 text-xs border border-border rounded-lg hover:bg-surface-hover">
          <Info className="w-3.5 h-3.5" /> Tips
        </button>
      </div>

      {showGuide && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-medium text-blue-800">Comparison tips</span>
            <button onClick={() => setShowGuide(false)}><X className="w-4 h-4 text-blue-600" /></button>
          </div>
          <p className="text-blue-700">Compare stocks in the same sector for meaningful analysis. The best value in each row is highlighted.</p>
          <p className="text-blue-600 text-xs">Data is delayed ~15 min. This shows today's trading metrics, not fundamental ratios.</p>
        </div>
      )}

      {/* Stock Selector */}
      <div className="flex flex-wrap gap-2 items-center">
        {selected.map(sym => {
          const stock = allStocks.find(s => s.symbol === sym);
          return (
            <div key={sym} className="flex items-center gap-1.5 bg-primary/10 text-primary px-3 py-1.5 rounded-lg text-sm font-medium">
              {sym}
              {stock && <span className={`text-xs ${stock.changePercent >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                {stock.changePercent >= 0 ? '+' : ''}{stock.changePercent}%
              </span>}
              <button onClick={() => removeStock(sym)} className="ml-1 hover:text-red-500 transition-colors">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
        {selected.length < 5 && (
          <div className="relative">
            <button onClick={() => setShowPicker(!showPicker)}
              className="flex items-center gap-1 px-3 py-1.5 text-sm border border-dashed border-border rounded-lg text-text-secondary hover:border-primary hover:text-primary transition-colors">
              <Plus className="w-4 h-4" /> Add stock
            </button>
            {showPicker && (
              <div className="absolute top-full left-0 mt-1 w-64 bg-surface border border-border rounded-xl shadow-lg z-10 p-2">
                <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="Search symbol or name..."
                  className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface mb-1 outline-none focus:border-primary"
                  autoFocus />
                <div className="max-h-48 overflow-y-auto">
                  {searchFiltered.slice(0, 15).map(s => (
                    <button key={s.symbol} onClick={() => addStock(s.symbol)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-primary/5 rounded-lg transition-colors">
                      <span className="font-medium text-text-primary">{s.symbol}</span>
                      <span className="text-text-secondary ml-2 text-xs">{s.sector}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Comparison Table */}
      {selectedStocks.length >= 2 ? (
        <div className="bg-surface border border-border rounded-xl overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left px-4 py-3 text-xs font-medium text-text-secondary w-32">Metric</th>
                {selectedStocks.map(s => (
                  <th key={s.symbol} className="text-center px-4 py-3 min-w-[120px]">
                    <div className="text-sm font-semibold text-text-primary">{s.symbol}</div>
                    <div className="text-[10px] text-text-muted">{s.sector}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {metrics.map(m => {
                const values = selectedStocks.map(s => (s as any)[m.key]);
                const numValues = values.filter(v => typeof v === 'number') as number[];
                const best = m.highlight === 'high' && numValues.length > 0 ? Math.max(...numValues) : null;

                return (
                  <tr key={m.key} className="border-b border-border/50 hover:bg-surface-hover/30">
                    <td className="px-4 py-3 text-xs font-medium text-text-secondary">{m.label}</td>
                    {selectedStocks.map(s => {
                      const val = (s as any)[m.key];
                      const isBest = best !== null && val === best;
                      const isChange = m.key === 'changePercent';
                      return (
                        <td key={s.symbol} className={`text-center px-4 py-3 text-sm ${isBest ? 'font-bold text-primary bg-primary/5' : 'text-text-primary'} ${isChange ? (val >= 0 ? 'text-green-600' : 'text-red-500') : ''}`}>
                          {m.format(val)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-xl p-8 text-center">
          <GitCompare className="w-10 h-10 text-text-muted mx-auto mb-3" />
          <p className="text-sm text-text-secondary">Select at least 2 stocks to compare</p>
          <p className="text-xs text-text-muted mt-1">Click "Add stock" to pick stocks for comparison</p>
        </div>
      )}

      {/* Quick Sector Compare */}
      <div className="bg-surface border border-border rounded-xl p-4">
        <h3 className="text-sm font-medium text-text-primary mb-3">Quick sector compare</h3>
        <div className="flex flex-wrap gap-2">
          {[
            { label: 'IT Giants', stocks: ['TCS', 'INFY', 'WIPRO', 'HCLTECH'] },
            { label: 'Banks', stocks: ['HDFCBANK', 'ICICIBANK', 'SBIN', 'KOTAKBANK'] },
            { label: 'Auto', stocks: ['MARUTI', 'TATAMOTORS', 'M&M'] },
            { label: 'Pharma', stocks: ['SUNPHARMA', 'DRREDDY', 'CIPLA'] },
            { label: 'Energy', stocks: ['RELIANCE', 'ONGC', 'NTPC'] },
          ].map(preset => (
            <button key={preset.label} onClick={() => setSelected(preset.stocks)}
              className="px-3 py-1.5 text-xs border border-border rounded-lg hover:border-primary hover:text-primary transition-colors text-text-secondary">
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <p className="text-[10px] text-text-muted text-center">
        Data: Yahoo Finance (delayed ~15 min) | Shows today's trading metrics | Not investment advice
      </p>
    </div>
  );
}
