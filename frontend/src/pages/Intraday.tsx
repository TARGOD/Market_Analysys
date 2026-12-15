import { useCallback } from 'react';
import { Zap, Target, Shield, TrendingUp, TrendingDown, AlertTriangle, DollarSign, BarChart3 } from 'lucide-react';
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
    <span className={`text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full ${styles[level] || styles.LOW}`}>
      {level}
    </span>
  );
}

function RiskBadge({ level }: { level?: string }) {
  if (!level) return null;
  const styles: Record<string, string> = {
    HIGH: 'bg-red/10 text-red border-red/20',
    MEDIUM: 'bg-amber/10 text-amber border-amber/20',
    LOW: 'bg-green/10 text-green border-green/20',
  };
  return (
    <span className={`text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full border ${styles[level] || styles.MEDIUM}`}>
      Risk: {level}
    </span>
  );
}

function formatINR(val: number) {
  if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
  if (val >= 1000) return `₹${(val / 1000).toFixed(1)}K`;
  return `₹${val.toFixed(0)}`;
}

function OpportunityCard({ opp }: { opp: IntradayOpportunity }) {
  const isLong = opp.direction === 'LONG';

  return (
    <Card className="hover:shadow-md transition-shadow">
      <div className="space-y-2.5 sm:space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isLong ? 'bg-green/10' : 'bg-red/10'}`}>
              {isLong ? <TrendingUp className="w-4 h-4 text-green" /> : <TrendingDown className="w-4 h-4 text-red" />}
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-semibold text-text-primary">{opp.symbol}</h3>
              <p className="text-[10px] sm:text-xs text-text-muted truncate max-w-[120px] sm:max-w-none">{opp.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            <span className={`text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full ${
              isLong ? 'bg-green/10 text-green' : 'bg-red/10 text-red'
            }`}>
              {opp.direction}
            </span>
            <ConfidenceBadge level={opp.confidence} />
            <RiskBadge level={opp.riskLevel} />
          </div>
        </div>

        <p className="text-[11px] sm:text-sm text-text-secondary leading-relaxed">{opp.reasoning}</p>

        {/* Price Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
          <div className="bg-surface-secondary rounded-lg p-2 sm:p-2.5">
            <span className="text-[9px] sm:text-[10px] text-text-muted block">CMP</span>
            <span className="text-xs sm:text-sm font-semibold">₹{opp.price.toFixed(2)}</span>
          </div>
          <div className="bg-surface-secondary rounded-lg p-2 sm:p-2.5">
            <span className="text-[9px] sm:text-[10px] text-text-muted block">Entry Zone</span>
            <span className="text-[10px] sm:text-xs font-semibold">{opp.entryZone}</span>
          </div>
          <div className="bg-red/5 rounded-lg p-2 sm:p-2.5">
            <span className="text-[9px] sm:text-[10px] text-red flex items-center gap-0.5">
              <Shield size={8} /> Stop Loss
            </span>
            <span className="text-xs sm:text-sm font-semibold text-red">₹{opp.stopLoss.toFixed(2)}</span>
          </div>
          <div className="bg-green/5 rounded-lg p-2 sm:p-2.5">
            <span className="text-[9px] sm:text-[10px] text-green flex items-center gap-0.5">
              <Target size={8} /> R:R
            </span>
            <span className="text-xs sm:text-sm font-semibold text-green">{opp.riskReward}</span>
          </div>
        </div>

        {/* Day Range Bar */}
        {opp.dayHigh && opp.dayLow && opp.dayHigh !== opp.dayLow && (
          <div className="bg-surface-secondary rounded-lg p-2 sm:p-2.5">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[9px] sm:text-[10px] text-text-muted">Day Range</span>
              {opp.prevClose && (
                <span className="text-[9px] sm:text-[10px] text-text-muted">
                  Prev: ₹{opp.prevClose.toFixed(2)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-red font-medium">₹{opp.dayLow.toFixed(0)}</span>
              <div className="flex-1 h-1.5 bg-surface-primary rounded-full relative">
                <div
                  className={`absolute h-full rounded-full ${isLong ? 'bg-green' : 'bg-red'}`}
                  style={{
                    left: '0%',
                    width: `${Math.min(100, Math.max(5, ((opp.price - opp.dayLow) / (opp.dayHigh - opp.dayLow)) * 100))}%`,
                  }}
                />
                <div
                  className="absolute w-2 h-2 bg-primary rounded-full -top-[1px]"
                  style={{
                    left: `${Math.min(97, Math.max(3, ((opp.price - opp.dayLow) / (opp.dayHigh - opp.dayLow)) * 100))}%`,
                  }}
                />
              </div>
              <span className="text-[10px] text-green font-medium">₹{opp.dayHigh.toFixed(0)}</span>
            </div>
          </div>
        )}

        {/* Position Sizing */}
        {(opp.capitalRequired || opp.maxLoss || opp.suggestedQty) && (
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            {opp.suggestedQty && (
              <div className="bg-primary/5 rounded-lg p-2 text-center">
                <span className="text-[9px] sm:text-[10px] text-text-muted flex items-center justify-center gap-0.5">
                  <BarChart3 size={8} /> Qty (₹1L)
                </span>
                <span className="text-xs sm:text-sm font-bold text-primary">{opp.suggestedQty}</span>
              </div>
            )}
            {opp.capitalRequired && (
              <div className="bg-surface-secondary rounded-lg p-2 text-center">
                <span className="text-[9px] sm:text-[10px] text-text-muted flex items-center justify-center gap-0.5">
                  <DollarSign size={8} /> Capital
                </span>
                <span className="text-xs sm:text-sm font-bold">{formatINR(opp.capitalRequired)}</span>
              </div>
            )}
            {opp.maxLoss != null && opp.maxLoss > 0 && (
              <div className="bg-red/5 rounded-lg p-2 text-center">
                <span className="text-[9px] sm:text-[10px] text-red flex items-center justify-center gap-0.5">
                  <AlertTriangle size={8} /> Max Loss
                </span>
                <span className="text-xs sm:text-sm font-bold text-red">{formatINR(opp.maxLoss)}</span>
              </div>
            )}
          </div>
        )}

        {/* Targets */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <span className="text-[9px] sm:text-[10px] text-text-muted">Targets:</span>
          {opp.targets.map((t, i) => (
            <span key={i} className="text-[10px] sm:text-xs bg-green/10 text-green px-1.5 sm:px-2 py-0.5 rounded-full font-medium">
              T{i + 1}: ₹{t.toFixed(2)}
            </span>
          ))}
        </div>

        {/* Volume */}
        {opp.volume != null && opp.volume > 0 && (
          <div className="flex items-center gap-2 text-[10px] text-text-muted">
            <BarChart3 size={10} />
            <span>Volume: {opp.volume.toLocaleString('en-IN')}</span>
          </div>
        )}

        {/* Indicators */}
        <div className="flex flex-wrap gap-1 sm:gap-1.5">
          {opp.indicators.map((ind) => (
            <span key={ind} className="text-[9px] sm:text-[10px] bg-primary/10 text-primary px-1.5 sm:px-2 py-0.5 rounded-full">
              {ind}
            </span>
          ))}
        </div>

        <div className="text-[9px] sm:text-[10px] text-text-muted text-right">{opp.timestamp}</div>
      </div>
    </Card>
  );
}

export default function Intraday() {
  const fetcher = useCallback(() => fetchIntradayOpportunities(), []);
  const { data, loading, error, refresh } = useMarketData<IntradayOpportunity[]>(fetcher, 60000);

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex items-center gap-2">
        <Zap className="w-5 h-5 text-primary" />
        <h1 className="text-base sm:text-lg font-semibold text-text-primary">Intraday Opportunities</h1>
      </div>

      <div className="flex items-start gap-2 bg-amber/5 border border-amber/20 rounded-lg p-2.5 sm:p-3 text-[10px] sm:text-xs text-text-secondary">
        <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber shrink-0 mt-0.5" />
        <p>
          Intraday trading involves high risk. These are technical analysis-based observations, not recommendations.
          Always use proper risk management and stop losses. Position sizing shown is based on ₹1 Lakh capital.
          Risk:Reward and Max Loss are calculated from entry to stop-loss. No profit is guaranteed.
        </p>
      </div>

      {loading && !data ? (
        <LoadingSpinner message="Scanning for intraday setups..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={refresh} />
      ) : data && data.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
          {data.map((opp) => (
            <OpportunityCard key={`${opp.symbol}-${opp.direction}`} opp={opp} />
          ))}
        </div>
      ) : (
        <Card>
          <div className="text-center py-8">
            <Zap className="w-10 h-10 text-text-muted mx-auto mb-3" />
            <h3 className="text-sm sm:text-base font-semibold text-text-primary mb-1">No Opportunities Right Now</h3>
            <p className="text-xs sm:text-sm text-text-secondary max-w-md mx-auto">
              No stocks currently meet our quality criteria for intraday setups.
              The market may be range-bound or lacking clear technical patterns.
              Check back during active trading hours (9:15 AM - 3:30 PM IST).
            </p>
          </div>
        </Card>
      )}
    </div>
  );
}
