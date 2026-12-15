import { useState, useEffect, useCallback } from 'react';
import { RefreshCw, AlertTriangle, TrendingUp, TrendingDown, Minus, Activity } from 'lucide-react';
import { fetchBreadth } from '../services/api';

interface BreadthData {
  advancing: number;
  declining: number;
  unchanged: number;
  total: number;
  advanceDeclineRatio: number;
  avgChange: number;
  strongUp: number;
  strongDown: number;
  pctAbovePrevClose: number;
  sectorAdvancing: number;
  sectorDeclining: number;
  topPerformers: { symbol: string; change: number }[];
  bottomPerformers: { symbol: string; change: number }[];
}

export default function Breadth() {
  const [data, setData] = useState<BreadthData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchBreadth();
      setData(res.data);
    } catch { /* silent */ }
    setLoading(false);
  }, []);

  useEffect(() => { load(); const id = setInterval(load, 60000); return () => clearInterval(id); }, [load]);

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center py-20">
        <RefreshCw className="w-6 h-6 animate-spin text-primary mr-2" />
        <span className="text-text-secondary">Loading market breadth...</span>
      </div>
    );
  }

  if (!data) return null;

  const advPct = data.total > 0 ? (data.advancing / data.total) * 100 : 0;
  const decPct = data.total > 0 ? (data.declining / data.total) * 100 : 0;
  const sentiment = data.advanceDeclineRatio > 1.5 ? 'Bullish' : data.advanceDeclineRatio > 1 ? 'Mildly Bullish' : data.advanceDeclineRatio > 0.7 ? 'Mildly Bearish' : 'Bearish';
  const sentimentColor = data.advanceDeclineRatio > 1 ? 'text-green' : 'text-red';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-text-primary flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" /> Market Breadth
          </h1>
          <p className="text-xs text-text-muted mt-0.5">How broad is today's market move? NIFTY 50 internals</p>
        </div>
        <button onClick={load} disabled={loading} className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-text-secondary hover:text-primary hover:bg-primary/5 rounded-lg transition-colors">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Sentiment banner */}
      <div className="bg-surface border border-border rounded-xl p-4 flex items-center justify-between flex-wrap gap-3">
        <div>
          <span className="text-xs text-text-muted">Market sentiment</span>
          <div className={`text-xl font-bold ${sentimentColor}`}>{sentiment}</div>
        </div>
        <div className="text-right">
          <span className="text-xs text-text-muted">A/D ratio</span>
          <div className={`text-2xl font-bold ${data.advanceDeclineRatio >= 1 ? 'text-green' : 'text-red'}`}>
            {data.advanceDeclineRatio.toFixed(2)}
          </div>
        </div>
        <div className="text-right">
          <span className="text-xs text-text-muted">Avg change</span>
          <div className={`text-lg font-bold ${data.avgChange >= 0 ? 'text-green' : 'text-red'}`}>
            {data.avgChange > 0 ? '+' : ''}{data.avgChange.toFixed(2)}%
          </div>
        </div>
      </div>

      {/* A/D Bar */}
      <div className="bg-surface border border-border rounded-xl p-4">
        <h3 className="text-sm font-semibold text-text-primary mb-3">Advance / Decline</h3>
        <div className="flex items-center gap-3 mb-2">
          <div className="flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-green" />
            <span className="text-sm font-bold text-green">{data.advancing}</span>
            <span className="text-xs text-text-muted">({advPct.toFixed(0)}%)</span>
          </div>
          <div className="flex-1 h-6 bg-gray-100 rounded-full overflow-hidden flex">
            <div className="h-full bg-green transition-all" style={{ width: `${advPct}%` }} />
            <div className="h-full bg-gray-300 transition-all" style={{ width: `${((data.unchanged / data.total) * 100)}%` }} />
            <div className="h-full bg-red transition-all" style={{ width: `${decPct}%` }} />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold text-red">{data.declining}</span>
            <TrendingDown className="w-4 h-4 text-red" />
            <span className="text-xs text-text-muted">({decPct.toFixed(0)}%)</span>
          </div>
        </div>
        <div className="flex items-center justify-center gap-1 text-[10px] text-text-muted">
          <Minus className="w-3 h-3" /> {data.unchanged} unchanged
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Strong up (>1%)', value: data.strongUp, color: 'text-green', bg: 'bg-green/5' },
          { label: 'Strong down (<-1%)', value: data.strongDown, color: 'text-red', bg: 'bg-red/5' },
          { label: '% above prev close', value: `${data.pctAbovePrevClose}%`, color: data.pctAbovePrevClose > 50 ? 'text-green' : 'text-red', bg: 'bg-primary/5' },
          { label: 'Sectors up / down', value: `${data.sectorAdvancing} / ${data.sectorDeclining}`, color: data.sectorAdvancing > data.sectorDeclining ? 'text-green' : 'text-red', bg: 'bg-primary/5' },
        ].map((stat, i) => (
          <div key={i} className={`${stat.bg} rounded-xl border border-border p-3`}>
            <span className="text-[10px] text-text-muted block mb-1">{stat.label}</span>
            <span className={`text-lg font-bold ${stat.color}`}>{stat.value}</span>
          </div>
        ))}
      </div>

      {/* Top/Bottom performers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-surface border border-border rounded-xl p-4">
          <h3 className="text-sm font-semibold text-green mb-2 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4" /> Top 5
          </h3>
          <div className="space-y-1.5">
            {data.topPerformers.map((s, i) => (
              <div key={s.symbol} className="flex items-center justify-between text-xs">
                <span className="font-medium text-text-primary">{i + 1}. {s.symbol}</span>
                <span className="text-green font-medium">+{s.change.toFixed(2)}%</span>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <h3 className="text-sm font-semibold text-red mb-2 flex items-center gap-1.5">
            <TrendingDown className="w-4 h-4" /> Bottom 5
          </h3>
          <div className="space-y-1.5">
            {data.bottomPerformers.map((s, i) => (
              <div key={s.symbol} className="flex items-center justify-between text-xs">
                <span className="font-medium text-text-primary">{i + 1}. {s.symbol}</span>
                <span className="text-red font-medium">{s.change.toFixed(2)}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-start gap-2 bg-amber/5 border border-amber/20 rounded-lg p-2.5 text-[10px] text-text-secondary">
        <AlertTriangle className="w-3.5 h-3.5 text-amber shrink-0 mt-0.5" />
        <p>Breadth is computed from NIFTY 50 stocks (~15 min delayed). A broad rally (A/D &gt; 1.5) is healthier than a narrow one driven by few heavyweights. Not investment advice.</p>
      </div>
    </div>
  );
}
