import { useState, useEffect, useCallback } from 'react';
import { RefreshCw, AlertTriangle, TrendingUp, TrendingDown, Volume2, Zap, ExternalLink } from 'lucide-react';
import { fetchWhyMoving } from '../services/api';

interface Mover {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  sector: string;
  direction: string;
  volumeSignal: string;
  priceZone: string;
  possibleReasons: string[];
}

export default function WhyMoving() {
  const [movers, setMovers] = useState<Mover[]>([]);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchWhyMoving();
      setMovers(res.data || []);
      setNote(res.note || '');
    } catch { /* silent */ }
    setLoading(false);
  }, []);

  useEffect(() => { load(); const id = setInterval(load, 120000); return () => clearInterval(id); }, [load]);

  const formatVol = (v: number) => {
    if (v >= 10_000_000) return (v / 10_000_000).toFixed(1) + 'Cr';
    if (v >= 100_000) return (v / 100_000).toFixed(1) + 'L';
    return (v / 1000).toFixed(0) + 'K';
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-text-primary flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber" /> Why is it moving?
          </h1>
          <p className="text-xs text-text-muted mt-0.5">Stocks with unusual moves today — auto-detected patterns and context</p>
        </div>
        <button onClick={load} disabled={loading} className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-text-secondary hover:text-primary hover:bg-primary/5 rounded-lg transition-colors">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {loading && movers.length === 0 ? (
        <div className="flex items-center justify-center py-20">
          <RefreshCw className="w-6 h-6 animate-spin text-primary mr-2" />
          <span className="text-text-secondary">Scanning for unusual moves...</span>
        </div>
      ) : (
        <div className="space-y-3">
          {movers.map((m) => (
            <div key={m.symbol} className="bg-surface border border-border rounded-xl overflow-hidden hover:shadow-sm transition-shadow">
              <button
                onClick={() => setExpanded(expanded === m.symbol ? null : m.symbol)}
                className="w-full text-left p-3 sm:p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${m.changePercent >= 0 ? 'bg-green/10' : 'bg-red/10'}`}>
                      {m.changePercent >= 0 ? <TrendingUp className="w-5 h-5 text-green" /> : <TrendingDown className="w-5 h-5 text-red" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-text-primary text-sm">{m.symbol}</span>
                        <span className="text-[10px] bg-primary/5 text-primary px-2 py-0.5 rounded-full">{m.sector}</span>
                      </div>
                      <div className="text-[11px] text-text-muted truncate max-w-[200px]">{m.name}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-medium text-text-primary">₹{m.price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                    <div className={`text-sm font-bold ${m.changePercent >= 0 ? 'text-green' : 'text-red'}`}>
                      {m.changePercent > 0 ? '+' : ''}{m.changePercent.toFixed(2)}%
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 mt-2 text-[10px]">
                  <span className={`px-2 py-0.5 rounded-full font-medium ${m.direction === 'surging' ? 'bg-green/10 text-green' : 'bg-red/10 text-red'}`}>
                    {m.direction.toUpperCase()}
                  </span>
                  <span className="flex items-center gap-1 text-text-muted">
                    <Volume2 className="w-3 h-3" /> {m.volumeSignal}
                  </span>
                  <span className="text-text-muted">Vol: {formatVol(m.volume)}</span>
                  <span className="text-text-muted capitalize">{m.priceZone}</span>
                </div>
              </button>

              {expanded === m.symbol && (
                <div className="border-t border-border px-3 sm:px-4 py-3 bg-bg">
                  <h4 className="text-xs font-semibold text-text-primary mb-2">Possible reasons</h4>
                  <ul className="space-y-1.5">
                    {m.possibleReasons.map((r, i) => (
                      <li key={i} className="text-xs text-text-secondary flex items-start gap-2">
                        <span className="text-primary mt-0.5">•</span> {r}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 flex gap-2">
                    <a
                      href={`https://www.moneycontrol.com/stocks/company_info/stock_news.php?sc_id=${m.symbol}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-[10px] text-primary hover:underline"
                    >
                      <ExternalLink className="w-3 h-3" /> Moneycontrol
                    </a>
                    <a
                      href={`https://www.google.com/search?q=${m.symbol}+NSE+stock+news+today`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-[10px] text-primary hover:underline"
                    >
                      <ExternalLink className="w-3 h-3" /> Google News
                    </a>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {note && (
        <div className="flex items-start gap-2 bg-amber/5 border border-amber/20 rounded-lg p-2.5 text-[10px] text-text-secondary">
          <AlertTriangle className="w-3.5 h-3.5 text-amber shrink-0 mt-0.5" />
          <p>{note}</p>
        </div>
      )}
    </div>
  );
}
