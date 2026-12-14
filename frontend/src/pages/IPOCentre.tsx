import { useCallback, useState } from 'react';
import { Landmark, AlertTriangle, Calendar, Hash, Banknote } from 'lucide-react';
import Card from '../components/Card';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import { useMarketData } from '../hooks/useMarketData';
import { fetchIPOs } from '../services/api';
import type { IPOData } from '../types/market';

type Filter = 'all' | 'upcoming' | 'open' | 'listed' | 'closed';

function SubscriptionBar({ label, value }: { label: string; value?: number }) {
  if (value === undefined) return null;
  const pct = Math.min(value, 100);
  const color = value >= 100 ? 'bg-green' : value >= 50 ? 'bg-amber' : 'bg-red';
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[10px]">
        <span className="text-text-muted">{label}</span>
        <span className="font-medium">{value.toFixed(2)}x</span>
      </div>
      <div className="h-1.5 bg-surface-secondary rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function IPOCentre() {
  const [filter, setFilter] = useState<Filter>('all');
  const fetcher = useCallback(() => fetchIPOs(), []);
  const { data, loading, error, refresh } = useMarketData<IPOData[]>(fetcher, 300000);

  const filtered = data?.filter((ipo) => {
    if (filter === 'all') return true;
    if (filter === 'open') return ipo.status === 'open' || ipo.status === 'closing_soon';
    if (filter === 'closed') return ipo.status === 'closed';
    if (filter === 'listed') return ipo.status === 'listed';
    return ipo.status === filter;
  });

  const counts = data ? {
    open: data.filter(i => i.status === 'open' || i.status === 'closing_soon').length,
    upcoming: data.filter(i => i.status === 'upcoming').length,
    closed: data.filter(i => i.status === 'closed').length,
    listed: data.filter(i => i.status === 'listed').length,
  } : null;

  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: `All (${data?.length || 0})` },
    { key: 'open', label: `Open (${counts?.open || 0})` },
    { key: 'upcoming', label: `Upcoming (${counts?.upcoming || 0})` },
    { key: 'closed', label: `Closed (${counts?.closed || 0})` },
    { key: 'listed', label: `Listed (${counts?.listed || 0})` },
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex items-center gap-2">
        <Landmark className="w-5 h-5 text-primary" />
        <h1 className="text-base sm:text-lg font-semibold text-text-primary">IPO Centre</h1>
      </div>

      <div className="flex items-start gap-2 bg-amber/5 border border-amber/20 rounded-lg p-2.5 sm:p-3 text-[10px] sm:text-xs text-text-secondary">
        <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber shrink-0 mt-0.5" />
        <p>
          GMP (Grey Market Premium) data is unofficial and speculative. It is sourced from public forums
          and does not guarantee listing price. IPO subscription data may be delayed.
          Always read the DRHP/RHP before applying.
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {filters.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`px-3 py-1.5 text-xs sm:text-sm rounded-lg whitespace-nowrap transition-colors ${
              filter === key
                ? 'bg-primary text-white'
                : 'bg-surface border border-border text-text-secondary hover:bg-surface-hover'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <LoadingSpinner message="Loading IPO data..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={refresh} />
      ) : filtered && filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          {filtered.map((ipo) => (
            <Card key={ipo.name} className="hover:shadow-md transition-shadow">
              <div className="space-y-3">
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-text-primary leading-tight">{ipo.name}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[10px] sm:text-xs bg-surface-secondary text-text-muted px-1.5 py-0.5 rounded">
                        {ipo.type.toUpperCase()}
                      </span>
                      <StatusBadge type={ipo.status as any} />
                    </div>
                  </div>
                  {ipo.gmp !== undefined && (
                    <div className="text-right shrink-0">
                      <span className="text-[9px] sm:text-[10px] text-text-muted block">GMP*</span>
                      <span className={`text-sm sm:text-base font-bold ${ipo.gmp >= 0 ? 'text-green' : 'text-red'}`}>
                        {ipo.gmp > 0 ? '+' : ''}{ipo.gmp}
                      </span>
                    </div>
                  )}
                </div>

                {/* Key Details Grid */}
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  <div className="bg-surface-secondary rounded-lg p-2 text-center">
                    <div className="flex items-center justify-center gap-0.5 mb-0.5">
                      <Banknote className="w-3 h-3 text-text-muted" />
                      <span className="text-[9px] sm:text-[10px] text-text-muted">Price Band</span>
                    </div>
                    <span className="text-[11px] sm:text-xs font-semibold block truncate">{ipo.priceBand}</span>
                  </div>
                  <div className="bg-surface-secondary rounded-lg p-2 text-center">
                    <div className="flex items-center justify-center gap-0.5 mb-0.5">
                      <Hash className="w-3 h-3 text-text-muted" />
                      <span className="text-[9px] sm:text-[10px] text-text-muted">Lot Size</span>
                    </div>
                    <span className="text-[11px] sm:text-xs font-semibold">
                      {ipo.lotSize > 0 ? ipo.lotSize : 'TBA'}
                    </span>
                  </div>
                  <div className="bg-surface-secondary rounded-lg p-2 text-center">
                    <div className="flex items-center justify-center gap-0.5 mb-0.5">
                      <Calendar className="w-3 h-3 text-text-muted" />
                      <span className="text-[9px] sm:text-[10px] text-text-muted">
                        {ipo.status === 'listed' ? 'Listed' : 'Dates'}
                      </span>
                    </div>
                    <span className="text-[11px] sm:text-xs font-semibold truncate block">
                      {ipo.status === 'listed' && ipo.listingDate
                        ? ipo.listingDate
                        : ipo.openDate && ipo.closeDate
                          ? `${ipo.openDate.split('-').slice(0, 2).join(' ')}`
                          : ipo.openDate || 'TBA'}
                    </span>
                  </div>
                </div>

                {/* Issue Size if available */}
                {(ipo as any).issueSize && (
                  <div className="flex items-center justify-between bg-surface-secondary rounded-lg p-2 text-xs">
                    <span className="text-text-muted">Issue Size</span>
                    <span className="font-medium">{(ipo as any).issueSize}</span>
                  </div>
                )}

                {/* Full date range */}
                {ipo.openDate && ipo.closeDate && (
                  <div className="text-[10px] sm:text-xs text-text-muted">
                    {ipo.openDate} &mdash; {ipo.closeDate}
                  </div>
                )}

                {/* Subscription bars */}
                {(ipo.subscriptionRetail !== undefined || ipo.subscriptionTotal !== undefined) && (
                  <div className="space-y-1.5">
                    <SubscriptionBar label="Retail" value={ipo.subscriptionRetail} />
                    <SubscriptionBar label="NII/HNI" value={ipo.subscriptionNII} />
                    <SubscriptionBar label="QIB" value={ipo.subscriptionQIB} />
                    <SubscriptionBar label="Total" value={ipo.subscriptionTotal} />
                  </div>
                )}

                {/* Listing price */}
                {ipo.status === 'listed' && ipo.listingPrice !== undefined && (
                  <div className="flex items-center justify-between bg-surface-secondary rounded-lg p-2.5">
                    <span className="text-xs text-text-muted">Listing Price</span>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">{ipo.listingPrice.toFixed(2)}</span>
                      {ipo.listingGain !== undefined && (
                        <span className={`text-xs font-medium ${ipo.listingGain >= 0 ? 'text-green' : 'text-red'}`}>
                          {ipo.listingGain > 0 ? '+' : ''}{ipo.listingGain.toFixed(2)}%
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* GMP disclaimer */}
                {ipo.gmp !== undefined && (
                  <p className="text-[9px] sm:text-[10px] text-text-muted italic">
                    *GMP is unofficial and speculative. Source: {ipo.gmpUpdatedAt || 'public forums'}
                  </p>
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <div className="text-center py-8">
            <Landmark className="w-10 h-10 text-text-muted mx-auto mb-3" />
            <h3 className="text-base font-semibold text-text-primary mb-1">No IPOs Found</h3>
            <p className="text-sm text-text-secondary">No IPOs match the selected filter.</p>
          </div>
        </Card>
      )}
    </div>
  );
}
