import { useState, useEffect } from 'react';
import { fetchTechnicalOverview, fetchTechnicalSignals } from '../services/api';
import { LineChart, TrendingUp, TrendingDown, Minus, ArrowRight, Loader2, Info, X } from 'lucide-react';

interface StockSignal {
  symbol: string;
  name: string;
  price: number;
  changePercent: number;
  rsi: number | null;
  rsiSignal: string;
  macdSignal: string;
  smaSignal: string;
  overall: string;
}

interface DetailData {
  symbol: string;
  name: string;
  price: number;
  indicators: {
    rsi: { value: number | null; interpretation: { signal: string; text: string } };
    macd: { macd: number | null; signal: number | null; histogram: number | null; interpretation: { signal: string; text: string } };
    sma: { sma20: number | null; sma50: number | null; sma200: number | null; interpretation: { signal: string; details: string[] } };
  };
  overall: { signal: string; bullishCount: number; bearishCount: number; summary: string };
  disclaimer: string;
}

const signalColor = (s: string) =>
  s === 'bullish' ? 'text-green-600' : s === 'bearish' ? 'text-red-500' : 'text-yellow-600';
const signalBg = (s: string) =>
  s === 'bullish' ? 'bg-green-50 border-green-200' : s === 'bearish' ? 'bg-red-50 border-red-200' : 'bg-yellow-50 border-yellow-200';
const SignalIcon = ({ signal }: { signal: string }) =>
  signal === 'bullish' ? <TrendingUp className="w-4 h-4 text-green-600" /> :
  signal === 'bearish' ? <TrendingDown className="w-4 h-4 text-red-500" /> :
  <Minus className="w-4 h-4 text-yellow-600" />;

export default function TechnicalSignals() {
  const [data, setData] = useState<{ data: StockSignal[]; summary: any } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<DetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [filter, setFilter] = useState<'all' | 'bullish' | 'bearish' | 'neutral'>('all');

  useEffect(() => {
    fetchTechnicalOverview()
      .then(setData)
      .catch(() => setError('Failed to load technical signals'))
      .finally(() => setLoading(false));
  }, []);

  const handleSelect = async (symbol: string) => {
    setDetailLoading(true);
    try {
      const detail = await fetchTechnicalSignals(symbol);
      setSelected(detail);
    } catch {
      setSelected(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const filtered = data?.data?.filter(s => filter === 'all' || s.overall === filter) || [];

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="w-8 h-8 text-primary animate-spin" />
      <span className="ml-3 text-text-secondary">Calculating technical indicators for 24 stocks...</span>
    </div>
  );

  if (error) return <div className="text-center py-20 text-red-500">{error}</div>;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-text-primary flex items-center gap-2">
            <LineChart className="w-5 h-5 text-primary" />
            Technical signals
          </h1>
          <p className="text-sm text-text-secondary mt-0.5">RSI, MACD, and moving average signals for NIFTY stocks</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowGuide(!showGuide)}
            className="flex items-center gap-1 px-3 py-1.5 text-xs border border-border rounded-lg hover:bg-surface-hover transition-colors">
            <Info className="w-3.5 h-3.5" /> How to read
          </button>
        </div>
      </div>

      {/* Guide */}
      {showGuide && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-medium text-blue-800">Understanding technical signals</span>
            <button onClick={() => setShowGuide(false)}><X className="w-4 h-4 text-blue-600" /></button>
          </div>
          <div className="text-blue-700 space-y-1">
            <p><strong>RSI (Relative Strength Index):</strong> Measures momentum 0-100. Above 70 = overbought (may fall). Below 30 = oversold (may bounce).</p>
            <p><strong>MACD:</strong> Tracks trend direction. When MACD crosses above its signal line = bullish. Below = bearish.</p>
            <p><strong>SMA (Simple Moving Average):</strong> Price above 20/50/200 day averages = uptrend. Below = downtrend.</p>
            <p><strong>Overall:</strong> Combines all three. 2+ bullish = bullish overall. 2+ bearish = bearish overall.</p>
          </div>
          <p className="text-blue-600 text-xs">These are mathematical patterns, not predictions. Always combine with fundamental analysis.</p>
        </div>
      )}

      {/* Summary Bar */}
      {data?.summary && (
        <div className="grid grid-cols-3 gap-3">
          <button onClick={() => setFilter(filter === 'bullish' ? 'all' : 'bullish')}
            className={`p-3 rounded-xl border text-center transition-all ${filter === 'bullish' ? 'bg-green-50 border-green-300 ring-2 ring-green-200' : 'bg-surface border-border hover:border-green-200'}`}>
            <div className="text-2xl font-bold text-green-600">{data.summary.bullish}</div>
            <div className="text-xs text-text-secondary">Bullish</div>
          </button>
          <button onClick={() => setFilter(filter === 'neutral' ? 'all' : 'neutral')}
            className={`p-3 rounded-xl border text-center transition-all ${filter === 'neutral' ? 'bg-yellow-50 border-yellow-300 ring-2 ring-yellow-200' : 'bg-surface border-border hover:border-yellow-200'}`}>
            <div className="text-2xl font-bold text-yellow-600">{data.summary.neutral}</div>
            <div className="text-xs text-text-secondary">Neutral</div>
          </button>
          <button onClick={() => setFilter(filter === 'bearish' ? 'all' : 'bearish')}
            className={`p-3 rounded-xl border text-center transition-all ${filter === 'bearish' ? 'bg-red-50 border-red-300 ring-2 ring-red-200' : 'bg-surface border-border hover:border-red-200'}`}>
            <div className="text-2xl font-bold text-red-500">{data.summary.bearish}</div>
            <div className="text-xs text-text-secondary">Bearish</div>
          </button>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-4">
        {/* Stock List */}
        <div className="flex-1">
          <div className="bg-surface border border-border rounded-xl overflow-hidden">
            <div className="grid grid-cols-[1fr_80px_80px_80px_80px_80px] gap-1 px-4 py-2.5 text-xs font-medium text-text-secondary border-b border-border bg-surface-hover/50">
              <span>Stock</span>
              <span className="text-center">Price</span>
              <span className="text-center">RSI</span>
              <span className="text-center">MACD</span>
              <span className="text-center">SMA</span>
              <span className="text-center">Overall</span>
            </div>
            <div className="max-h-[600px] overflow-y-auto">
              {filtered.map((s) => (
                <button key={s.symbol} onClick={() => handleSelect(s.symbol)}
                  className={`w-full grid grid-cols-[1fr_80px_80px_80px_80px_80px] gap-1 px-4 py-3 text-sm border-b border-border/50 hover:bg-primary/5 transition-colors ${selected?.symbol === s.symbol ? 'bg-primary/10' : ''}`}>
                  <div className="text-left">
                    <div className="font-medium text-text-primary">{s.symbol}</div>
                    <div className={`text-xs ${s.changePercent >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                      {s.changePercent >= 0 ? '+' : ''}{s.changePercent}%
                    </div>
                  </div>
                  <div className="text-center text-text-primary">₹{s.price.toLocaleString()}</div>
                  <div className="flex justify-center"><SignalIcon signal={s.rsiSignal} /></div>
                  <div className="flex justify-center"><SignalIcon signal={s.macdSignal} /></div>
                  <div className="flex justify-center"><SignalIcon signal={s.smaSignal} /></div>
                  <div className={`text-center text-xs font-medium px-2 py-1 rounded-full ${signalBg(s.overall)} ${signalColor(s.overall)}`}>
                    {s.overall}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Detail Panel */}
        <div className="lg:w-[380px]">
          {detailLoading ? (
            <div className="bg-surface border border-border rounded-xl p-8 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-primary animate-spin" />
            </div>
          ) : selected ? (
            <div className="bg-surface border border-border rounded-xl p-5 space-y-4 sticky top-32">
              <div>
                <h2 className="text-lg font-semibold text-text-primary">{selected.symbol}</h2>
                <p className="text-sm text-text-secondary">{selected.name}</p>
                <p className="text-xl font-bold text-text-primary mt-1">₹{selected.price.toLocaleString()}</p>
              </div>

              <div className={`p-3 rounded-lg border ${signalBg(selected.overall.signal)}`}>
                <div className="flex items-center gap-2">
                  <SignalIcon signal={selected.overall.signal} />
                  <span className={`font-medium capitalize ${signalColor(selected.overall.signal)}`}>{selected.overall.signal}</span>
                </div>
                <p className="text-xs mt-1 text-text-secondary">{selected.overall.summary}</p>
                <div className="flex gap-2 mt-2">
                  <span className="text-xs text-green-600">{selected.overall.bullishCount} bullish</span>
                  <span className="text-xs text-red-500">{selected.overall.bearishCount} bearish</span>
                </div>
              </div>

              {/* RSI */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-text-primary">RSI</span>
                  <span className={`text-sm font-bold ${signalColor(selected.indicators.rsi.interpretation.signal)}`}>
                    {selected.indicators.rsi.value ?? 'N/A'}
                  </span>
                </div>
                {selected.indicators.rsi.value !== null && (
                  <div className="relative h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className="absolute inset-y-0 left-[30%] w-px bg-yellow-400" />
                    <div className="absolute inset-y-0 left-[70%] w-px bg-yellow-400" />
                    <div className="absolute top-0 h-full w-2 bg-primary rounded-full"
                      style={{ left: `${Math.min(Math.max(selected.indicators.rsi.value, 0), 100)}%`, transform: 'translateX(-50%)' }} />
                  </div>
                )}
                <p className="text-xs text-text-secondary">{selected.indicators.rsi.interpretation.text}</p>
              </div>

              {/* MACD */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-text-primary">MACD</span>
                  <SignalIcon signal={selected.indicators.macd.interpretation.signal} />
                </div>
                <div className="flex gap-3 text-xs text-text-secondary">
                  <span>MACD: {selected.indicators.macd.macd ?? 'N/A'}</span>
                  <span>Signal: {selected.indicators.macd.signal ?? 'N/A'}</span>
                  <span>Hist: {selected.indicators.macd.histogram ?? 'N/A'}</span>
                </div>
                <p className="text-xs text-text-secondary">{selected.indicators.macd.interpretation.text}</p>
              </div>

              {/* SMA */}
              <div className="space-y-1">
                <span className="text-sm font-medium text-text-primary">Moving averages</span>
                <div className="space-y-1">
                  {[
                    { label: '20-day', value: selected.indicators.sma.sma20 },
                    { label: '50-day', value: selected.indicators.sma.sma50 },
                    { label: '200-day', value: selected.indicators.sma.sma200 },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex items-center justify-between text-xs">
                      <span className="text-text-secondary">{label} SMA</span>
                      <span className={value ? (selected.price > value ? 'text-green-600' : 'text-red-500') : 'text-text-muted'}>
                        {value ? `₹${value.toLocaleString()} ${selected.price > value ? '↑ above' : '↓ below'}` : 'N/A'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <p className="text-[10px] text-text-muted border-t border-border pt-2">{selected.disclaimer}</p>
            </div>
          ) : (
            <div className="bg-surface border border-border rounded-xl p-8 text-center">
              <ArrowRight className="w-8 h-8 text-text-muted mx-auto mb-2" />
              <p className="text-sm text-text-secondary">Click a stock to see detailed technical analysis</p>
            </div>
          )}
        </div>
      </div>

      <p className="text-[10px] text-text-muted text-center">
        Data: Yahoo Finance (delayed ~15 min) | Indicators: RSI(14), MACD(12,26,9), SMA(20,50,200) | Not investment advice
      </p>
    </div>
  );
}
