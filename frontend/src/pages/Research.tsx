import { Search } from 'lucide-react';
import PendingModule from '../components/PendingModule';

export default function Research() {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Search className="w-5 h-5 text-primary" />
        <h1 className="text-lg font-semibold text-text-primary">Stock Research</h1>
      </div>

      <PendingModule
        title="Stock Research Module"
        description="Deep research aggregator coming soon. Will combine what different analysts and sources say about a stock, where they agree and disagree, with an independent technical + fundamental conclusion."
        dataSources={['Screener.in', 'Trendlyne', 'Tickertape', 'TradingView', 'Moneycontrol']}
      />
    </div>
  );
}
