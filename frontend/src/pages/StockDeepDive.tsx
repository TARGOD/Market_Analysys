import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchDeepDive } from '../services/api';
import { Search, Loader2, TrendingUp, TrendingDown, Minus, ExternalLink, Brain, BarChart3, Newspaper, Activity } from 'lucide-react';

interface DeepDiveData {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  prevClose: number;
  week52High: number;
  week52Low: number;
  avgVolume: number | null;
  technicals: {
    rsi: { value: number | null; signal: string };
    macd: { value: number | null; signal: string };
    sma20: { value: number | null; position: string };
    sma50: { value: number | null; position: string };
    sma200: { value: number | null; position: string };
    overall: string;
  };
  performance: Record<string, number>;
  news: { items: { title: string; link: string; source: string; sentiment: { label: string; score: number } }[]; mood: string; positive: number; negative: number; neutral: number };
  summary: string;
  verdict?: {
    verdict: string;
    score: number;
    confidence: number;
    text: string;
    bullish_reasons: string[];
    bearish_reasons: string[];
  };
  disclaimer: string;
}

const POPULAR = ['RELIANCE', 'TCS', 'HDFCBANK', 'INFY', 'ICICIBANK', 'ITC', 'SBIN', 'BHARTIARTL', 'KOTAKBANK', 'LT', 'BAJFINANCE', 'TATAMOTORS', 'MARUTI', 'SUNPHARMA', 'WIPRO', 'TITAN'];

const sigColor = (s: string) => s === 'bullish' || s === 'above' ? 'text-green-600' : s === 'bearish' || s === 'below' ? 'text-red-500' : 'text-yellow-600';
const sigBg = (s: string) => s === 'bullish' || s === 'above' ? 'bg-green-50 border-green-200' : s === 'bearish' || s === 'below' ? 'bg-red-50 border-red-200' : 'bg-yellow-50 border-yellow-200';

export default function StockDeepDive() {
  const [searchParams] = useSearchParams();
  const [symbol, setSymbol] = useState('');
  const [data, setData] = useState<DeepDiveData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const analyze = async (sym: string) => {
    const s = sym.trim().toUpperCase();
    if (!s) return;
    setLoading(true);
    setError('');
    setSymbol(s);
    try {
      const result = await fetchDeepDive(s);
      setData(result);
    } catch {
      setError(`Could not load data for ${s}`);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const sym = searchParams.get('symbol');
    if (sym && !data && !loading) analyze(sym);
  }, [searchParams]);

  return (
    <div className="space-y-4">
      {/* Header + Search */}
      <div>
        <h1 className="text-xl font-semibold text-text-primary flex items-center gap-2">
          <Brain className="w-5 h-5 text-primary" />
          Stock deep dive
        </h1>
        <p className="text-sm text-text-secondary mt-0.5">Complete analysis: price, technicals, news sentiment, and AI summary</p>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            type="text"
            placeholder="Enter stock symbol (e.g. RELIANCE)"
            className="w-full pl-9 pr-3 py-2.5 text-sm border border-border rounded-xl bg-surface outline-none focus:border-primary"
            onKeyDown={e => e.key === 'Enter' && analyze((e.target as HTMLInputElement).value)}
          />
        </div>
        <button onClick={() => { const el = document.querySelector('input') as HTMLInputElement; if (el) analyze(el.value); }}
          disabled={loading}
          className="px-5 py-2.5 text-sm bg-primary text-white rounded-xl hover:bg-primary/90 disabled:opacity-50">
          {loading ? 'Analyzing...' : 'Analyze'}
        </button>
      </div>

      {/* Quick picks */}
      <div className="flex flex-wrap gap-1.5">
        {POPULAR.map(s => (
          <button key={s} onClick={() => analyze(s)}
            className={`px-2.5 py-1 text-xs rounded-lg border transition-colors ${symbol === s ? 'bg-primary text-white border-primary' : 'bg-surface border-border text-text-secondary hover:border-primary/30'}`}>
            {s}
          </button>
        ))}
      </div>

      {loading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
          <span className="ml-3 text-text-secondary">Analyzing {symbol}...</span>
        </div>
      )}

      {error && <div className="text-center py-12 text-red-500">{error}</div>}

      {data && !loading && (
        <div className="space-y-4">
          {/* AI Summary */}
          <div className="bg-gradient-to-r from-primary/5 to-transparent border border-primary/20 rounded-2xl p-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center shrink-0">
                <Brain className="w-5 h-5 text-primary" />
              </div>
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h2 className="text-lg font-bold text-text-primary">{data.symbol}</h2>
                  <span className="text-sm text-text-secondary">{data.name}</span>
                </div>
                <p className="text-sm text-text-secondary leading-relaxed">{data.summary}</p>
              </div>
            </div>
          </div>

          {/* AI Verdict */}
          {data.verdict && (
            <div className={`border rounded-xl p-4 ${
              data.verdict.verdict === 'Bullish' ? 'bg-green-50 border-green-200' :
              data.verdict.verdict === 'Bearish' ? 'bg-red-50 border-red-200' : 'bg-yellow-50 border-yellow-200'
            }`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className={`text-lg font-bold ${
                    data.verdict.verdict === 'Bullish' ? 'text-green-700' :
                    data.verdict.verdict === 'Bearish' ? 'text-red-600' : 'text-yellow-700'
                  }`}>{data.verdict.verdict}</span>
                  <span className="text-xs text-text-muted">Confidence: {data.verdict.confidence}%</span>
                </div>
                <div className={`text-sm font-bold px-3 py-1 rounded-full ${
                  data.verdict.score > 0 ? 'bg-green-100 text-green-700' :
                  data.verdict.score < 0 ? 'bg-red-100 text-red-600' : 'bg-yellow-100 text-yellow-700'
                }`}>{data.verdict.score > 0 ? '+' : ''}{data.verdict.score}/10</div>
              </div>
              <p className="text-sm text-text-secondary mb-3">{data.verdict.text}</p>
              <div className="grid sm:grid-cols-2 gap-3">
                {data.verdict.bullish_reasons.length > 0 && (
                  <div>
                    <div className="text-[10px] font-semibold text-green-700 uppercase mb-1">Bullish factors</div>
                    {data.verdict.bullish_reasons.map((r: string, i: number) => (
                      <div key={i} className="flex items-center gap-1.5 text-xs text-green-700">
                        <TrendingUp className="w-3 h-3 shrink-0" /> {r}
                      </div>
                    ))}
                  </div>
                )}
                {data.verdict.bearish_reasons.length > 0 && (
                  <div>
                    <div className="text-[10px] font-semibold text-red-600 uppercase mb-1">Bearish factors</div>
                    {data.verdict.bearish_reasons.map((r: string, i: number) => (
                      <div key={i} className="flex items-center gap-1.5 text-xs text-red-600">
                        <TrendingDown className="w-3 h-3 shrink-0" /> {r}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Price + Overall Signal */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="bg-surface border border-border rounded-xl p-5">
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-bold text-text-primary">₹{data.price?.toLocaleString()}</span>
                <span className={`text-sm font-medium ${(data.changePercent ?? 0) >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                  {(data.changePercent ?? 0) >= 0 ? '+' : ''}{data.changePercent ?? 0}%
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-4 text-xs">
                <div>
                  <span className="text-text-muted block">Prev close</span>
                  <span className="font-medium text-text-primary">₹{data.prevClose?.toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-text-muted block">52W high</span>
                  <span className="font-medium text-green-600">₹{data.week52High?.toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-text-muted block">52W low</span>
                  <span className="font-medium text-red-500">₹{data.week52Low?.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className={`border rounded-xl p-5 ${sigBg(data.technicals.overall)}`}>
              <div className="flex items-center gap-2 mb-2">
                <Activity className="w-5 h-5" />
                <span className="font-semibold text-text-primary">Overall signal</span>
              </div>
              <div className={`text-2xl font-bold capitalize ${sigColor(data.technicals.overall)}`}>
                {data.technicals.overall}
              </div>
              <p className="text-xs text-text-secondary mt-2">Based on RSI, MACD, and 3 moving averages</p>
            </div>
          </div>

          {/* Performance */}
          {Object.keys(data.performance).length > 0 && (
            <div className="bg-surface border border-border rounded-xl p-4">
              <h3 className="text-sm font-medium text-text-primary mb-3 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-primary" /> Price performance
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.entries(data.performance).map(([period, val]) => (
                  <div key={period} className="text-center p-2 rounded-lg bg-surface-hover/50">
                    <div className={`text-lg font-bold ${val >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                      {val >= 0 ? '+' : ''}{val}%
                    </div>
                    <div className="text-[10px] text-text-muted uppercase">{period}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Technicals */}
          <div className="bg-surface border border-border rounded-xl p-4">
            <h3 className="text-sm font-medium text-text-primary mb-3 flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" /> Technical indicators
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              {/* RSI */}
              <div className={`border rounded-lg p-3 ${sigBg(data.technicals.rsi.signal === 'oversold' ? 'bullish' : data.technicals.rsi.signal === 'overbought' ? 'bearish' : 'neutral')}`}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-text-primary">RSI (14)</span>
                  <span className={`text-sm font-bold ${sigColor(data.technicals.rsi.signal === 'oversold' ? 'bullish' : data.technicals.rsi.signal === 'overbought' ? 'bearish' : 'neutral')}`}>
                    {data.technicals.rsi.value ?? 'N/A'}
                  </span>
                </div>
                {data.technicals.rsi.value !== null && (
                  <div className="relative h-2 bg-gray-200 rounded-full overflow-hidden mt-1">
                    <div className="absolute inset-y-0 left-[30%] w-px bg-yellow-500" />
                    <div className="absolute inset-y-0 left-[70%] w-px bg-yellow-500" />
                    <div className="absolute top-0 h-full w-2.5 bg-primary rounded-full" style={{ left: `${Math.min(data.technicals.rsi.value, 100)}%`, transform: 'translateX(-50%)' }} />
                  </div>
                )}
                <div className="text-[10px] text-text-muted mt-1 capitalize">{data.technicals.rsi.signal}</div>
              </div>

              {/* MACD */}
              <div className={`border rounded-lg p-3 ${sigBg(data.technicals.macd.signal)}`}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-text-primary">MACD</span>
                  <span className={`text-sm font-bold ${sigColor(data.technicals.macd.signal)}`}>
                    {data.technicals.macd.value ?? 'N/A'}
                  </span>
                </div>
                <div className="text-[10px] text-text-muted capitalize">{data.technicals.macd.signal} — {data.technicals.macd.value && data.technicals.macd.value > 0 ? 'above' : 'below'} zero line</div>
              </div>

              {/* SMAs */}
              {[
                { label: 'SMA 20', data: data.technicals.sma20 },
                { label: 'SMA 50', data: data.technicals.sma50 },
                { label: 'SMA 200', data: data.technicals.sma200 },
              ].map(({ label, data: sma }) => (
                <div key={label} className={`border rounded-lg p-3 ${sigBg(sma.position)}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-text-primary">{label}</span>
                    <span className="text-xs text-text-secondary">₹{sma.value?.toLocaleString() ?? 'N/A'}</span>
                  </div>
                  <div className={`text-xs font-medium mt-1 capitalize ${sigColor(sma.position)}`}>
                    Price is {sma.position} {label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* News */}
          {data.news.items.length > 0 && (
            <div className="bg-surface border border-border rounded-xl p-4">
              <h3 className="text-sm font-medium text-text-primary mb-1 flex items-center gap-2">
                <Newspaper className="w-4 h-4 text-primary" /> News sentiment
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  data.news.mood === 'Positive' ? 'bg-green-100 text-green-700' :
                  data.news.mood === 'Negative' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'
                }`}>{data.news.mood}</span>
              </h3>
              <div className="text-[10px] text-text-muted mb-3">{data.news.positive} positive · {data.news.negative} negative · {data.news.neutral} neutral</div>
              <div className="space-y-2">
                {data.news.items.slice(0, 5).map((n, i) => (
                  <div key={i} className="flex items-start gap-2">
                    {n.sentiment.label === 'Positive' ? <TrendingUp className="w-3.5 h-3.5 text-green-600 mt-0.5 shrink-0" /> :
                     n.sentiment.label === 'Negative' ? <TrendingDown className="w-3.5 h-3.5 text-red-500 mt-0.5 shrink-0" /> :
                     <Minus className="w-3.5 h-3.5 text-yellow-600 mt-0.5 shrink-0" />}
                    <a href={n.link} target="_blank" rel="noopener noreferrer" className="text-xs text-text-primary hover:text-primary line-clamp-1 flex items-center gap-1">
                      {n.title} <ExternalLink className="w-2.5 h-2.5 shrink-0 text-text-muted" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-[10px] text-text-muted text-center">{data.disclaimer}</p>
        </div>
      )}

      {/* Empty state */}
      {!data && !loading && !error && (
        <div className="bg-surface border border-border rounded-xl p-12 text-center">
          <Brain className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-sm text-text-secondary">Search for any NIFTY 50 stock to get a complete analysis</p>
          <p className="text-xs text-text-muted mt-1">Combines price data, technical indicators, and news sentiment in one view</p>
        </div>
      )}
    </div>
  );
}
