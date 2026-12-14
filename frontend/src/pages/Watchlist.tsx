import { Star } from 'lucide-react';
import PendingModule from '../components/PendingModule';

export default function Watchlist() {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Star className="w-5 h-5 text-primary" />
        <h1 className="text-lg font-semibold text-text-primary">Watchlist</h1>
      </div>

      <PendingModule
        title="Personal Watchlist"
        description="Track your favourite stocks with real-time price alerts, technical levels, and news in one place. Add stocks from any page to build your custom watchlist."
        dataSources={['NSE India', 'BSE India']}
      />
    </div>
  );
}
