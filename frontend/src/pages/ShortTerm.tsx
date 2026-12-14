import { useCallback, useState } from 'react';
import { TrendingUp, TrendingDown, AlertTriangle, Target, Shield } from 'lucide-react';
import Card from '../components/Card';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import { useMarketData } from '../hooks/useMarketData';
import { fetchShortTermPicks } from '../services/api';
import type { ShortTermPick } from '../types/market';

const horizons = ['All', '1-2 weeks', '1 month', '2-3 months', '6 months'] as const;

export default function ShortTerm() {
  const [selectedHorizon, setSelectedHorizon] = useState<string>('All');
  const fetcher = useCallback(() => fetchShortTermPicks(), []);
  const { data, loading, error, refresh } = useMarketData<ShortTermPick[]>(fetcher, 300000);

  const filtered = data?.filter(
    (p) => selectedHorizon === 'All' || p.horizon === selectedHorizon
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex items-center gap-2">
        <TrendingUp className="w-5 h-5 text-primary" />
        <h1 className="text-base sm:text-lg font-semibold text-text-primary">Short-Term Research Picks</h1>
      </div>

      <div className="flex items-start gap-2 bg-amber/5 border border-amber/20 rounded-lg p-2.5 sm:p-3 text-[10px] sm:text-xs text-text-secondary">
        <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber shrink-0 mt-0.5" />
        <p>
          These are research-based observations combining technical and fundamental analysis.
          They are NOT guaranteed profit opportunities. Always do your own due diligence.
        </p>
      </div>

      <div className="flex gap-1.5 sm:gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {horizons.map((h) => (
          <button
            key={h}
            onClick={() => setSelectedHorizon(h)}
            className={`px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-sm rounded-lg whitespace-nowrap transition-colors ${
              selectedHorizon === h
                ? 'bg-primary text-white'
                : 'bg-surface border border-border text-text-secondary hover:bg-surface-hover'
            }`}
          >
            {h}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <LoadingSpinner message="Loading research picks..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={refresh} />
      ) : filtered && filtered.length > 0 ? (
        <div className="space-y-3 sm:space-y-4">
          {filtered.map((pick) => (
            <Card key={`${pick.symbol}-${pick.horizon}`} className="hover:shadow-md transition-shadow">
              <div className="space-y-2.5 sm:space-y-3">
                {/* Header */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center shrink-0 ${
                      pick.direction === 'BUY' ? 'bg-green/10' : 'bg-red/10'
                    }`}>
                      {pick.direction === 'BUY' ? (
                        <TrendingUp className={`w-4 h-4 sm:w-5 sm:h-5 text-green`} />
                      ) : (
                        <TrendingDown className={`w-4 h-4 sm:w-5 sm:h-5 text-red`} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-semibold text-text-primary">{pick.symbol}</h3>
                      <p className="text-[10px] sm:text-xs text-text-muted truncate">{pick.horizon}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full ${
                      pick.direction === 'BUY' ? 'bg-green/10 text-green' : 'bg-red/10 text-red'
                    }`}>
                      {pick.direction}
                    </span>
                    <span className={`text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full ${
                      pick.confidence === 'HIGH' ? 'bg-green/10 text-green' :
                      pick.confidence === 'MEDIUM' ? 'bg-amber/10 text-amber' : 'bg-red/10 text-red'
                    }`}>
                      {pick.confidence}
                    </span>
                  </div>
                </div>

                {/* Reasoning */}
                <p className="text-[11px] sm:text-sm text-text-secondary leading-relaxed">{pick.reasoning}</p>

                {/* Price Grid */}
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  <div className="bg-surface-secondary rounded-lg p-2 sm:p-2.5 text-center">
                    <span className="text-[9px] sm:text-[10px] text-text-muted block">CMP</span>
                    <span className="text-xs sm:text-sm font-semibold">{pick.price.toFixed(2)}</span>
                  </div>
                  <div className="bg-green/5 rounded-lg p-2 sm:p-2.5 text-center">
                    <span className="text-[9px] sm:text-[10px] text-green block flex items-center justify-center gap-0.5">
                      <Target size={8} /> Target
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-green">{pick.targetPrice.toFixed(2)}</span>
                  </div>
                  <div className="bg-red/5 rounded-lg p-2 sm:p-2.5 text-center">
                    <span className="text-[9px] sm:text-[10px] text-red block flex items-center justify-center gap-0.5">
                      <Shield size={8} /> SL
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-red">{pick.stopLoss.toFixed(2)}</span>
                  </div>
                </div>

                {/* Tags */}
                <div className="flex flex-wrap gap-1 sm:gap-1.5">
                  {pick.technicalSignals.map((s) => (
                    <span key={s} className="text-[9px] sm:text-[10px] bg-primary/10 text-primary px-1.5 sm:px-2 py-0.5 rounded-full">{s}</span>
                  ))}
                  {pick.fundamentalFactors.map((f) => (
                    <span key={f} className="text-[9px] sm:text-[10px] bg-amber/10 text-amber px-1.5 sm:px-2 py-0.5 rounded-full">{f}</span>
                  ))}
                </div>

                <div className="text-[9px] sm:text-[10px] text-text-muted text-right">{pick.createdAt}</div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <div className="text-center py-8">
            <TrendingUp className="w-10 h-10 text-text-muted mx-auto mb-3" />
            <h3 className="text-sm sm:text-base font-semibold text-text-primary mb-1">No Picks Available</h3>
            <p className="text-xs sm:text-sm text-text-secondary max-w-md mx-auto">
              No stocks currently meet quality criteria for the selected horizon.
              Try selecting "All" to see picks across all timeframes.
            </p>
          </div>
        </Card>
      )}
    </div>
  );
}
