import { useCallback, useState } from 'react';
import { Landmark, AlertTriangle, ExternalLink } from 'lucide-react';
import Card from '../components/Card';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import { useMarketData } from '../hooks/useMarketData';
import { fetchIPOs } from '../services/api';
import type { IPOData } from '../types/market';

type Filter = 'all' | 'upcoming' | 'open' | 'listed';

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
    if (filter === 'listed') return ipo.status === 'listed';
    return ipo.status === filter;
  });

  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All IPOs' },
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'open', label: 'Open Now' },
    { key: 'listed', label: 'Recently Listed' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Landmark className="w-5 h-5 text-primary" />
        <h1 className="text-lg font-semibold text-text-primary">IPO Centre</h1>
      </div>

      <div className="flex items-start gap-2 bg-amber/5 border border-amber/20 rounded-lg p-3 text-xs text-text-secondary">
        <AlertTriangle className="w-4 h-4 text-amber shrink-0 mt-0.5" />
        <p>
          GMP (Grey Market Premium) data is unofficial and speculative. It is sourced from public forums
          and does not guarantee listing price. IPO subscription data may be delayed.
          Always read the DRHP/RHP before applying.
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {filters.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`px-3 py-1.5 text-sm rounded-lg whitespace-nowrap transition-colors ${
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
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((ipo) => (
            <Card key={ipo.name} className="hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-text-primary">{ipo.name}</h3>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-text-muted">{ipo.type.toUpperCase()}</span>
                      <StatusBadge type={ipo.status === 'closing_soon' ? 'open' : ipo.status === 'closed' ? 'closed' : ipo.status} />
                    </div>
                  </div>
                  {ipo.gmp !== undefined && (
                    <div className="text-right">
                      <span className="text-[10px] text-text-muted block">GMP*</span>
                      <span className={`text-sm font-bold ${ipo.gmp >= 0 ? 'text-green' : 'text-red'}`}>
                        {ipo.gmp > 0 ? '+' : ''}{ipo.gmp}
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-surface-secondary rounded-lg p-2">
                    <span className="text-[10px] text-text-muted block">Price Band</span>
                    <span className="text-xs font-semibold">{ipo.priceBand}</span>
                  </div>
                  <div className="bg-surface-secondary rounded-lg p-2">
                    <span className="text-[10px] text-text-muted block">Lot Size</span>
                    <span className="text-xs font-semibold">{ipo.lotSize}</span>
                  </div>
                  <div className="bg-surface-secondary rounded-lg p-2">
                    <span className="text-[10px] text-text-muted block">
                      {ipo.status === 'listed' ? 'Listing' : 'Dates'}
                    </span>
                    <span className="text-xs font-semibold">
                      {ipo.status === 'listed' && ipo.listingDate
                        ? ipo.listingDate
                        : `${ipo.openDate} - ${ipo.closeDate}`}
                    </span>
                  </div>
                </div>

                {(ipo.subscriptionRetail !== undefined || ipo.subscriptionTotal !== undefined) && (
                  <div className="space-y-1.5">
                    <SubscriptionBar label="Retail" value={ipo.subscriptionRetail} />
                    <SubscriptionBar label="NII/HNI" value={ipo.subscriptionNII} />
                    <SubscriptionBar label="QIB" value={ipo.subscriptionQIB} />
                    <SubscriptionBar label="Total" value={ipo.subscriptionTotal} />
                  </div>
                )}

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

                {ipo.gmp !== undefined && (
                  <p className="text-[10px] text-text-muted italic">
                    *GMP is unofficial and speculative. Last updated: {ipo.gmpUpdatedAt || 'unknown'}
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
