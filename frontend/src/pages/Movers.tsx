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

function StockTable({ stocks, showVolume }: { stocks: StockMover[]; showVolume?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-border">
            <th className="text-left text-xs font-medium text-text-muted px-4 py-2">Symbol</th>
            <th className="text-left text-xs font-medium text-text-muted px-4 py-2 hidden md:table-cell">Name</th>
            <th className="text-right text-xs font-medium text-text-muted px-4 py-2">Price</th>
            <th className="text-right text-xs font-medium text-text-muted px-4 py-2">Change</th>
            {showVolume && <th className="text-right text-xs font-medium text-text-muted px-4 py-2 hidden sm:table-cell">Volume</th>}
            {stocks[0]?.sector && <th className="text-left text-xs font-medium text-text-muted px-4 py-2 hidden lg:table-cell">Sector</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {stocks.map((stock) => (
            <tr key={stock.symbol} className="hover:bg-surface-hover transition-colors">
              <td className="px-4 py-2.5">
                <span className="text-sm font-medium text-text-primary">{stock.symbol}</span>
              </td>
              <td className="px-4 py-2.5 hidden md:table-cell">
                <span className="text-sm text-text-secondary">{stock.name}</span>
              </td>
              <td className="px-4 py-2.5 text-right">
                <span className="text-sm font-medium">{stock.price.toFixed(2)}</span>
              </td>
              <td className="px-4 py-2.5 text-right">
                <PriceChange change={stock.change} changePercent={stock.changePercent} size="sm" />
              </td>
              {showVolume && (
                <td className="px-4 py-2.5 text-right hidden sm:table-cell">
                  <span className="text-sm text-text-secondary">
                    {(stock.volume / 100000).toFixed(1)}L
                  </span>
                  {stock.relativeVolume && stock.relativeVolume > 2 && (
                    <span className="ml-1 text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full">
                      {stock.relativeVolume.toFixed(1)}x
                    </span>
                  )}
                </td>
              )}
              {stock.sector && (
                <td className="px-4 py-2.5 hidden lg:table-cell">
                  <span className="text-xs bg-surface-secondary text-text-secondary px-2 py-0.5 rounded-full">
                    {stock.sector}
                  </span>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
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
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <BarChart3 className="w-5 h-5 text-primary" />
        <h1 className="text-lg font-semibold text-text-primary">Market Movers</h1>
      </div>

      <div className="flex gap-2">
        {tabs.map(({ key, label, icon: Icon, color }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-1.5 px-4 py-2 text-sm rounded-lg transition-colors ${
              tab === key
                ? 'bg-primary text-white'
                : 'bg-surface border border-border text-text-secondary hover:bg-surface-hover'
            }`}
          >
            <Icon className={`w-4 h-4 ${tab === key ? 'text-white' : color}`} />
            {label}
          </button>
        ))}
      </div>

      <Card noPadding>
        {currentData.loading && !currentData.data ? (
          <div className="p-6"><LoadingSpinner /></div>
        ) : currentData.error ? (
          <div className="p-6"><ErrorMessage message={currentData.error} onRetry={currentData.refresh} /></div>
        ) : currentData.data && currentData.data.length > 0 ? (
          <StockTable stocks={currentData.data} showVolume={tab === 'active'} />
        ) : (
          <p className="text-sm text-text-muted text-center py-8">No data available</p>
        )}
      </Card>
    </div>
  );
}
