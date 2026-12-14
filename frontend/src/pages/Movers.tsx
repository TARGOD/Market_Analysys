import { useCallback, useState } from 'react';
import { BarChart3, ArrowUpRight, ArrowDownRight, Activity } from 'lucide-react';
import Card from '../components/Card';
import PriceChange from '../components/PriceChange';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import { useMarketData } from '../hooks/useMarketData';
import { fetchTopGainers, fetchTopLosers, fetchMostActive } from '../services/api';
import type { StockMover } from '../types/market';

type Tab = 'gainers' | 'losers' | 'active';

function StockRow({ stock, showVolume }: { stock: StockMover; showVolume?: boolean }) {
  return (
    <div className="flex items-center justify-between px-3 sm:px-4 py-2.5 hover:bg-surface-hover transition-colors">
      <div className="min-w-0 flex-1">
        <span className="text-xs sm:text-sm font-medium text-text-primary">{stock.symbol}</span>
        {stock.sector && (
          <span className="text-[10px] text-text-muted ml-1.5 hidden lg:inline">{stock.sector}</span>
        )}
      </div>
      <div className="flex items-center gap-3 sm:gap-5">
        <span className="text-xs sm:text-sm font-medium tabular-nums">{stock.price.toFixed(2)}</span>
        <div className="w-24 sm:w-28 text-right">
          <PriceChange change={stock.change} changePercent={stock.changePercent} size="sm" />
        </div>
        {showVolume && stock.volume > 0 && (
          <span className="text-[10px] sm:text-xs text-text-muted tabular-nums w-16 text-right hidden sm:block">
            {stock.volume >= 10000000
              ? `${(stock.volume / 10000000).toFixed(1)}Cr`
              : `${(stock.volume / 100000).toFixed(1)}L`}
          </span>
        )}
      </div>
    </div>
  );
}

export default function Movers() {
  const [tab, setTab] = useState<Tab>('gainers');

  const gainersFetcher = useCallback(() => fetchTopGainers(), []);
  const losersFetcher = useCallback(() => fetchTopLosers(), []);
  const activeFetcher = useCallback(() => fetchMostActive(), []);

  const gainers = useMarketData<StockMover[]>(gainersFetcher, 60000);
  const losers = useMarketData<StockMover[]>(losersFetcher, 60000);
  const active = useMarketData<StockMover[]>(activeFetcher, 60000);

  const tabs = [
    { key: 'gainers' as Tab, label: 'Top Gainers', icon: ArrowUpRight, color: 'text-green' },
    { key: 'losers' as Tab, label: 'Top Losers', icon: ArrowDownRight, color: 'text-red' },
    { key: 'active' as Tab, label: 'Most Active', icon: Activity, color: 'text-primary' },
  ];

  const currentData = tab === 'gainers' ? gainers : tab === 'losers' ? losers : active;

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex items-center gap-2">
        <BarChart3 className="w-5 h-5 text-primary" />
        <h1 className="text-base sm:text-lg font-semibold text-text-primary">Market Movers</h1>
      </div>

      <div className="flex gap-2 overflow-x-auto -mx-1 px-1">
        {tabs.map(({ key, label, icon: Icon, color }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm rounded-lg whitespace-nowrap transition-colors ${
              tab === key
                ? 'bg-primary text-white'
                : 'bg-surface border border-border text-text-secondary hover:bg-surface-hover'
            }`}
          >
            <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${tab === key ? 'text-white' : color}`} />
            {label}
          </button>
        ))}
      </div>

      <Card noPadding>
        {/* Header */}
        <div className="flex items-center justify-between px-3 sm:px-4 py-2 border-b border-border text-[10px] sm:text-xs font-medium text-text-muted">
          <span>Symbol</span>
          <div className="flex items-center gap-3 sm:gap-5">
            <span>Price</span>
            <span className="w-24 sm:w-28 text-right">Change</span>
            {tab === 'active' && <span className="w-16 text-right hidden sm:block">Volume</span>}
          </div>
        </div>

        {currentData.loading && !currentData.data ? (
          <div className="p-6"><LoadingSpinner /></div>
        ) : currentData.error ? (
          <div className="p-6"><ErrorMessage message={currentData.error} onRetry={currentData.refresh} /></div>
        ) : currentData.data && currentData.data.length > 0 ? (
          <div className="divide-y divide-border">
            {currentData.data.map((stock) => (
              <StockRow key={stock.symbol} stock={stock} showVolume={tab === 'active'} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-text-muted text-center py-8">No data available</p>
        )}
      </Card>
    </div>
  );
}
