import { useState, useEffect } from 'react';
import { fetchTechnicalScan } from '../services/api';
import { Zap, Loader2, TrendingUp, TrendingDown, BarChart3, Activity, AlertTriangle, ChevronDown, ChevronUp, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

interface TechEvent {
  symbol: string;
  name: string;
  price: number;
  type: string;
  severity: string;
  title: string;
  description: string;
  value: number | null;
}

const TYPE_META: Record<string, { label: string; icon: typeof TrendingUp; color: string; bg: string }> = {
  rsi_oversold: { label: 'RSI Oversold', icon: TrendingUp, color: 'text-green-700', bg: 'bg-green-50 border-green-200' },
  rsi_overbought: { label: 'RSI Overbought', icon: TrendingDown, color: 'text-red-600', bg: 'bg-red-50 border-red-200' },
  macd_bullish_cross: { label: 'MACD Bullish', icon: TrendingUp, color: 'text-green-700', bg: 'bg-green-50 border-green-200' },
  macd_bearish_cross: { label: 'MACD Bearish', icon: TrendingDown, color: 'text-red-600', bg: 'bg-red-50 border-red-200' },
  golden_cross: { label: 'Golden Cross', icon: Activity, color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
  death_cross: { label: 'Death Cross', icon: AlertTriangle, color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200' },
  volume_spike: { label: 'Volume Spike', icon: BarChart3, color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' },
};

const FILTERS = ['all', 'rsi_oversold', 'rsi_overbought', 'macd_bullish_cross', 'macd_bearish_cross', 'golden_cross', 'death_cross', 'volume_spike'] as const;
const FILTER_LABELS: Record<string, string> = {
  all: 'All signals', rsi_oversold: 'RSI oversold', rsi_overbought: 'RSI overbought',
  macd_bullish_cross: 'MACD bullish', macd_bearish_cross: 'MACD bearish',
  golden_cross: 'Golden cross', death_cross: 'Death cross', volume_spike: 'Volume spike',
};

export default function SignalAlerts() {
  const [data, setData] = useState<{ events: TechEvent[]; summary: Record<string, number>; total: number; scannedStocks: number; disclaimer: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    fetchTechnicalScan()
      .then(setData)
      .catch(() => setError('Could not load technical scan'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = data?.events.filter(e => filter === 'all' || e.type === filter) ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-text-primary flex items-center gap-2">
          <Zap className="w-5 h-5 text-primary" />
          Signal alerts
        </h1>
        <p className="text-sm text-text-secondary mt-0.5">AI-detected technical events across NIFTY 50 stocks — updated every 5 minutes</p>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
          <span className="ml-3 text-text-secondary">Scanning {24} stocks for signals...</span>
        </div>
      )}

      {error && <div className="text-center py-12 text-red-500">{error}</div>}

      {data && !loading && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="bg-surface border border-border rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-text-primary">{data.total}</div>
              <div className="text-[10px] text-text-muted">Active signals</div>
            </div>
            <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-green-700">
                {(data.summary.rsi_oversold || 0) + (data.summary.macd_bullish || 0) + (data.summary.golden_cross || 0)}
              </div>
              <div className="text-[10px] text-green-600">Bullish signals</div>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-red-600">
                {(data.summary.rsi_overbought || 0) + (data.summary.macd_bearish || 0) + (data.summary.death_cross || 0)}
              </div>
              <div className="text-[10px] text-red-500">Bearish signals</div>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-blue-700">{data.summary.volume_spike || 0}</div>
              <div className="text-[10px] text-blue-500">Volume spikes</div>
            </div>
          </div>

          {/* Filter chips */}
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map(f => {
              const count = f === 'all' ? data.total : (data.summary[f === 'macd_bullish_cross' ? 'macd_bullish' : f === 'macd_bearish_cross' ? 'macd_bearish' : f] || 0);
              return (
                <button key={f} onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${filter === f ? 'bg-primary text-white border-primary' : 'bg-surface border-border text-text-secondary hover:border-primary/30'}`}>
                  {FILTER_LABELS[f]} {count > 0 && <span className="ml-1 opacity-70">({count})</span>}
                </button>
              );
            })}
          </div>

          {/* Events list */}
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-text-muted">No signals found for this filter</div>
          ) : (
            <div className="space-y-2">
              {filtered.map((event, i) => {
                const meta = TYPE_META[event.type] || { label: event.type, icon: Activity, color: 'text-gray-600', bg: 'bg-gray-50 border-gray-200' };
                const Icon = meta.icon;
                const key = `${event.symbol}-${event.type}-${i}`;
                const isOpen = expanded === key;

                return (
                  <div key={key} className={`border rounded-xl overflow-hidden transition-all ${meta.bg}`}>
                    <button onClick={() => setExpanded(isOpen ? null : key)}
                      className="w-full flex items-center gap-3 p-3 sm:p-4 text-left">
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${meta.color} bg-white/60`}>
                        <Icon className="w-4.5 h-4.5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-text-primary">{event.symbol}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${meta.color} bg-white/60`}>{meta.label}</span>
                          {event.severity === 'high' && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-red-100 text-red-600 font-medium">Important</span>}
                        </div>
                        <div className="text-xs text-text-secondary mt-0.5 line-clamp-1">{event.title}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-medium text-text-primary">₹{event.price.toLocaleString()}</div>
                        {isOpen ? <ChevronUp className="w-4 h-4 text-text-muted ml-auto" /> : <ChevronDown className="w-4 h-4 text-text-muted ml-auto" />}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="px-4 pb-4 pt-0 border-t border-white/40">
                        <p className="text-sm text-text-secondary leading-relaxed mt-3">{event.description}</p>
                        <div className="flex items-center gap-3 mt-3">
                          <Link to={`/deep-dive?symbol=${event.symbol}`}
                            className="flex items-center gap-1 text-xs text-primary font-medium hover:underline">
                            Full analysis <ArrowRight className="w-3 h-3" />
                          </Link>
                          {event.value !== null && (
                            <span className="text-xs text-text-muted">Value: {event.value}</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <p className="text-[10px] text-text-muted text-center">{data.disclaimer}</p>
        </>
      )}
    </div>
  );
}
