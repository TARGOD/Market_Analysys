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
  Menu,
  X,
  Grid3X3,
  Filter,
  Activity,
  HelpCircle,
  PieChart,
  Calendar,
  BookOpen,
  Gauge,
  LineChart,
  GitCompare,
  ArrowLeftRight,
  MessageSquare,
  Bell,
  Brain,
  Crosshair,
} from 'lucide-react';
import { useState } from 'react';

const navItems = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/mood', label: 'Mood', icon: Gauge },
  { to: '/heatmap', label: 'Heatmap', icon: Grid3X3 },
  { to: '/screener', label: 'Screener', icon: Filter },
  { to: '/technicals', label: 'Technicals', icon: LineChart },
  { to: '/compare', label: 'Compare', icon: GitCompare },
  { to: '/movers', label: 'Movers', icon: BarChart3 },
  { to: '/breadth', label: 'Breadth', icon: Activity },
  { to: '/fii-dii', label: 'FII/DII', icon: ArrowLeftRight },
  { to: '/why-moving', label: 'Why Moving', icon: HelpCircle },
  { to: '/intraday', label: 'Intraday', icon: Zap },
  { to: '/short-term', label: 'Short-Term', icon: TrendingUp },
  { to: '/sentiment', label: 'Sentiment', icon: MessageSquare },
  { to: '/earnings', label: 'Earnings', icon: Calendar },
  { to: '/ipo', label: 'IPO Centre', icon: Landmark },
  { to: '/portfolio', label: 'Portfolio', icon: PieChart },
  { to: '/journal', label: 'Journal', icon: BookOpen },
  { to: '/news', label: 'News', icon: Newspaper },
  { to: '/research', label: 'Research', icon: Search },
  { to: '/watchlist', label: 'Watchlist', icon: Star },
  { to: '/deep-dive', label: 'Deep Dive', icon: Brain },
  { to: '/signals', label: 'Signals', icon: Zap },
  { to: '/tools', label: 'Trade Tools', icon: Crosshair },
  { to: '/virtual-trader', label: 'Virtual Trader', icon: RefreshCw },
  { to: '/alerts', label: 'Alerts', icon: Bell },
];

const mobileNavItems = [
  { to: '/', label: 'Home', icon: LayoutDashboard },
  { to: '/deep-dive', label: 'Dive', icon: Brain },
  { to: '/mood', label: 'Mood', icon: Gauge },
  { to: '/alerts', label: 'Alerts', icon: Bell },
];

const mobileMenuSections = [
  { title: 'Analysis', items: navItems.filter(n => ['/technicals', '/screener', '/compare', '/breadth', '/sentiment', '/signals', '/tools'].includes(n.to)) },
  { title: 'Market', items: navItems.filter(n => ['/heatmap', '/movers', '/fii-dii', '/why-moving', '/intraday', '/short-term'].includes(n.to)) },
  { title: 'Invest', items: navItems.filter(n => ['/ipo', '/earnings', '/news', '/research'].includes(n.to)) },
  { title: 'Personal', items: navItems.filter(n => ['/portfolio', '/watchlist', '/journal'].includes(n.to)) },
];

export default function Layout() {
  const [refreshing, setRefreshing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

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
    <div className="min-h-screen bg-bg pb-16 md:pb-0">
      {/* Header */}
      <header className="bg-surface border-b border-border sticky top-0 z-50">
        <div className="max-w-[1400px] mx-auto px-3 sm:px-4 h-12 sm:h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 sm:w-8 sm:h-8 bg-primary rounded-lg flex items-center justify-center">
              <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            </div>
            <span className="text-base sm:text-lg font-semibold text-text-primary">
              StockPulse
            </span>
            <span className="text-[10px] sm:text-xs bg-primary/10 text-primary px-1.5 sm:px-2 py-0.5 rounded-full font-medium">
              INDIA
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-1 px-2 sm:px-3 py-1.5 text-xs sm:text-sm text-text-secondary hover:text-primary hover:bg-primary/5 rounded-lg transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="md:hidden p-1.5 text-text-secondary hover:text-primary rounded-lg"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Desktop Nav */}
      <nav className="hidden md:block bg-surface border-b border-border overflow-x-auto">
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

      {/* Mobile Slide-up Menu */}
      {menuOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-black/40" onClick={() => setMenuOpen(false)}>
          <div className="absolute bottom-14 left-0 right-0 bg-surface rounded-t-2xl shadow-xl border-t border-border max-h-[70vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}>
            <div className="w-10 h-1 bg-border rounded-full mx-auto mt-2 mb-1" />
            {mobileMenuSections.map(section => (
              <div key={section.title} className="px-3 pb-2">
                <div className="text-[10px] font-semibold text-text-muted uppercase tracking-wider px-1 py-1.5">{section.title}</div>
                <div className="grid grid-cols-4 gap-1">
                  {section.items.map(({ to, label, icon: Icon }) => (
                    <NavLink
                      key={to}
                      to={to}
                      end={to === '/'}
                      onClick={() => setMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex flex-col items-center gap-1 p-2 rounded-xl text-center transition-colors ${
                          isActive ? 'bg-primary/10 text-primary' : 'text-text-secondary hover:bg-surface-hover'
                        }`
                      }
                    >
                      <Icon className="w-4.5 h-4.5" />
                      <span className="text-[10px] font-medium leading-tight">{label}</span>
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}
            <div className="h-2" />
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-[1400px] mx-auto px-3 sm:px-4 py-3 sm:py-5">
        <Outlet />
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-border z-50 safe-area-bottom">
        <div className="flex justify-around items-center h-14">
          {mobileNavItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-colors ${
                  isActive ? 'text-primary' : 'text-text-muted'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span className="text-[9px] font-medium">{label === 'IPO Centre' ? 'IPOs' : label}</span>
            </NavLink>
          ))}
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-text-muted"
          >
            <Menu className="w-5 h-5" />
            <span className="text-[9px] font-medium">More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
