import { useCallback } from 'react';
import { Zap, Target, Shield, TrendingUp, TrendingDown, AlertTriangle } from 'lucide-react';
import Card from '../components/Card';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import { useMarketData } from '../hooks/useMarketData';
import { fetchIntradayOpportunities } from '../services/api';
import type { IntradayOpportunity } from '../types/market';

function ConfidenceBadge({ level }: { level: string }) {
  const styles: Record<string, string> = {
    HIGH: 'bg-green/10 text-green',
    MEDIUM: 'bg-amber/10 text-amber',
    LOW: 'bg-red/10 text-red',
  };
  return (
    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${styles[level] || styles.LOW}`}>
      {level}
    </span>
  );
}

function OpportunityCard({ opp }: { opp: IntradayOpportunity }) {
  const isLong = opp.direction === 'LONG';

  return (
    <Card className="hover:shadow-md transition-shadow">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isLong ? (
              <div className="w-8 h-8 bg-green/10 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-4 h-4 text-green" />
              </div>
            ) : (
              <div className="w-8 h-8 bg-red/10 rounded-lg flex items-center justify-center">
                <TrendingDown className="w-4 h-4 text-red" />
              </div>
            )}
            <div>
              <h3 className="text-sm font-semibold text-text-primary">{opp.symbol}</h3>
              <p className="text-xs text-text-muted">{opp.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
              isLong ? 'bg-green/10 text-green' : 'bg-red/10 text-red'
            }`}>
              {opp.direction}
            </span>
            <ConfidenceBadge level={opp.confidence} />
          </div>
        </div>

        <p className="text-sm text-text-secondary">{opp.reasoning}</p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <div className="bg-surface-secondary rounded-lg p-2.5">
            <span className="text-[10px] text-text-muted block">CMP</span>
            <span className="text-sm font-semibold">{opp.price.toFixed(2)}</span>
          </div>
          <div className="bg-surface-secondary rounded-lg p-2.5">
            <span className="text-[10px] text-text-muted block">Entry Zone</span>
            <span className="text-sm font-semibold">{opp.entryZone}</span>
          </div>
          <div className="bg-red/5 rounded-lg p-2.5">
            <span className="text-[10px] text-red block flex items-center gap-0.5">
              <Shield size={9} /> Stop Loss
            </span>
            <span className="text-sm font-semibold text-red">{opp.stopLoss.toFixed(2)}</span>
          </div>
          <div className="bg-green/5 rounded-lg p-2.5">
            <span className="text-[10px] text-green block flex items-center gap-0.5">
              <Target size={9} /> R:R
            </span>
            <span className="text-sm font-semibold text-green">{opp.riskReward}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] text-text-muted">Targets:</span>
          {opp.targets.map((t, i) => (
            <span key={i} className="text-xs bg-green/10 text-green px-2 py-0.5 rounded-full font-medium">
              T{i + 1}: {t.toFixed(2)}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {opp.indicators.map((ind) => (
            <span key={ind} className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full">
              {ind}
            </span>
          ))}
        </div>

        <div className="text-[10px] text-text-muted text-right">{opp.timestamp}</div>
      </div>
    </Card>
  );
}

export default function Intraday() {
  const fetcher = useCallback(() => fetchIntradayOpportunities(), []);
  const { data, loading, error, refresh } = useMarketData<IntradayOpportunity[]>(fetcher, 60000);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-primary" />
          <h1 className="text-lg font-semibold text-text-primary">Intraday Opportunities</h1>
        </div>
      </div>

      <div className="flex items-start gap-2 bg-amber/5 border border-amber/20 rounded-lg p-3 text-xs text-text-secondary">
        <AlertTriangle className="w-4 h-4 text-amber shrink-0 mt-0.5" />
        <p>
          Intraday trading involves high risk. These are technical analysis-based observations, not recommendations.
          Always use proper risk management and stop losses. If no opportunities meet quality criteria, none are shown.
        </p>
      </div>

      {loading && !data ? (
        <LoadingSpinner message="Scanning for intraday setups..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={refresh} />
      ) : data && data.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {data.map((opp) => (
            <OpportunityCard key={`${opp.symbol}-${opp.direction}`} opp={opp} />
          ))}
        </div>
      ) : (
        <Card>
          <div className="text-center py-8">
            <Zap className="w-10 h-10 text-text-muted mx-auto mb-3" />
            <h3 className="text-base font-semibold text-text-primary mb-1">No Opportunities Right Now</h3>
            <p className="text-sm text-text-secondary max-w-md mx-auto">
              No stocks currently meet our quality criteria for intraday setups.
              The market may be range-bound or lacking clear technical patterns.
              Check back during active trading hours.
            </p>
          </div>
        </Card>
      )}
    </div>
  );
}
