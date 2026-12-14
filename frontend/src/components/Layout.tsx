import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Zap,
  TrendingUp,
  BarChart3,
  Landmark,
  Newspaper,
  Search,
  Star,
  RefreshCw,
} from 'lucide-react';
import { useState } from 'react';

const navItems = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/intraday', label: 'Intraday', icon: Zap },
  { to: '/short-term', label: 'Short-Term', icon: TrendingUp },
  { to: '/movers', label: 'Movers', icon: BarChart3 },
  { to: '/ipo', label: 'IPO Centre', icon: Landmark },
  { to: '/news', label: 'News', icon: Newspaper },
  { to: '/research', label: 'Research', icon: Search },
  { to: '/watchlist', label: 'Watchlist', icon: Star },
];

export default function Layout() {
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await fetch('/api/refresh', { method: 'POST' });
      window.location.reload();
    } catch {
      // silent fail
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg">
      <header className="bg-surface border-b border-border sticky top-0 z-50">
        <div className="max-w-[1400px] mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-semibold text-text-primary">
              StockPulse
            </span>
            <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium ml-1">
              INDIA
            </span>
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-text-secondary hover:text-primary hover:bg-primary/5 rounded-lg transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </header>

      <nav className="bg-surface border-b border-border overflow-x-auto">
        <div className="max-w-[1400px] mx-auto px-4 flex gap-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  isActive
                    ? 'border-primary text-primary'
                    : 'border-transparent text-text-secondary hover:text-text-primary hover:border-gray-300'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              {label}
            </NavLink>
          ))}
        </div>
      </nav>

      <main className="max-w-[1400px] mx-auto px-4 py-5">
        <Outlet />
      </main>
    </div>
  );
}
