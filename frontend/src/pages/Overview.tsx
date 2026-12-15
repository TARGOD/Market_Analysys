import { useCallback } from 'react';
import { AlertTriangle, Zap, Newspaper, Landmark, Gauge, Brain, LineChart, Bell, GitCompare, Activity, Filter, ArrowLeftRight } from 'lucide-react';
import Card from '../components/Card';
import PriceChange from '../components/PriceChange';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import { useMarketData } from '../hooks/useMarketData';
import { fetchIndices, fetchTopGainers, fetchTopLosers, fetchSectorPerformance, fetchNews, fetchIPOs, fetchDailyBrief, fetchMoodIndex } from '../services/api';
import type { IndexData, StockMover, SectorPerformance, NewsItem, IPOData, DailyBrief } from '../types/market';
import { Link } from 'react-router-dom';

const QUICK_NAV = [
  { to: '/mood', label: 'Market Mood', icon: Gauge, color: 'text-purple-600 bg-purple-50' },
  { to: '/deep-dive', label: 'Deep Dive', icon: Brain, color: 'text-indigo-600 bg-indigo-50' },
  { to: '/technicals', label: 'Technicals', icon: LineChart, color: 'text-blue-600 bg-blue-50' },
  { to: '/screener', label: 'Screener', icon: Filter, color: 'text-cyan-600 bg-cyan-50' },
  { to: '/compare', label: 'Compare', icon: GitCompare, color: 'text-green-600 bg-green-50' },
  { to: '/breadth', label: 'Breadth', icon: Activity, color: 'text-orange-600 bg-orange-50' },
  { to: '/fii-dii', label: 'FII/DII', icon: ArrowLeftRight, color: 'text-pink-600 bg-pink-50' },
  { to: '/alerts', label: 'Alerts', icon: Bell, color: 'text-amber-600 bg-amber-50' },
];

export default function Overview() {
  const indicesFetcher = useCallback(() => fetchIndices(), []);
  const gainersFetcher = useCallback(() => fetchTopGainers(), []);
  const losersFetcher = useCallback(() => fetchTopLosers(), []);
  const sectorsFetcher = useCallback(() => fetchSectorPerformance(), []);
  const newsFetcher = useCallback(() => fetchNews(), []);
  const ipoFetcher = useCallback(() => fetchIPOs(), []);
  const briefFetcher = useCallback(() => fetchDailyBrief(), []);
  const moodFetcher = useCallback(() => fetchMoodIndex(), []);

  const indices = useMarketData<IndexData[]>(indicesFetcher, 60000);
  const gainers = useMarketData<StockMover[]>(gainersFetcher, 60000);
  const losers = useMarketData<StockMover[]>(losersFetcher, 60000);
  const sectors = useMarketData<SectorPerformance[]>(sectorsFetcher, 60000);
  const news = useMarketData<NewsItem[]>(newsFetcher, 300000);
  const ipos = useMarketData<IPOData[]>(ipoFetcher, 300000);
  const brief = useMarketData<DailyBrief>(briefFetcher, 300000);
  const mood = useMarketData<any>(moodFetcher, 120000);

  const moodLabel = (v: number) => v <= 20 ? 'Extreme Fear' : v <= 40 ? 'Fear' : v <= 60 ? 'Neutral' : v <= 80 ? 'Greed' : 'Extreme Greed';
  const moodColor = (v: number) => v <= 20 ? 'text-red-600' : v <= 40 ? 'text-orange-500' : v <= 60 ? 'text-yellow-600' : v <= 80 ? 'text-green-500' : 'text-green-700';

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Daily Brief */}
      {brief.data && (
        <Card className="bg-gradient-to-r from-primary/5 to-transparent">
          <div className="flex items-start gap-2.5 sm:gap-3">
            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-primary/10 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
              <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-sm font-semibold text-text-primary">Daily Intelligence Brief</h3>
                <span className="text-xs text-text-muted">{brief.data.date}</span>
              </div>
              <p className="text-xs sm:text-sm text-text-secondary mb-3 leading-relaxed">{brief.data.conclusion}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 text-xs">
                <div className="bg-surface rounded-lg p-2 sm:p-2.5 border border-border">
                  <span className="text-text-muted block mb-0.5">Market Direction</span>
                  <span className="font-medium text-text-primary text-[11px] sm:text-xs">{brief.data.marketDirection}</span>
                </div>
                <div className="bg-surface rounded-lg p-2 sm:p-2.5 border border-border">
                  <span className="text-text-muted block mb-0.5">Strongest Sector</span>
                  <span className="font-medium text-green text-[11px] sm:text-xs">{brief.data.strongestSector}</span>
                </div>
                <div className="bg-surface rounded-lg p-2 sm:p-2.5 border border-border">
                  <span className="text-text-muted block mb-0.5">Weakest Sector</span>
                  <span className="font-medium text-red text-[11px] sm:text-xs">{brief.data.weakestSector}</span>
                </div>
                <div className="bg-surface rounded-lg p-2 sm:p-2.5 border border-border">
                  <span className="text-text-muted block mb-0.5">Key Risks</span>
                  <span className="font-medium text-amber text-[11px] sm:text-xs">{brief.data.risks.length} flagged</span>
                </div>
              </div>
            </div>
          </div>
        </Card>
      )}
      {brief.loading && !brief.data && <LoadingSpinner message="Loading daily brief..." />}

      {/* Quick Nav + Mood */}
      <div className="grid lg:grid-cols-4 gap-3">
        <div className="lg:col-span-3">
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {QUICK_NAV.map(n => (
              <Link key={n.to} to={n.to}
                className="flex flex-col items-center gap-1 p-2.5 rounded-xl border border-border bg-surface hover:shadow-sm hover:border-primary/20 transition-all group">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${n.color} group-hover:scale-110 transition-transform`}>
                  <n.icon className="w-4 h-4" />
                </div>
                <span className="text-[10px] text-text-secondary font-medium text-center leading-tight">{n.label}</span>
              </Link>
            ))}
          </div>
        </div>
        <Link to="/mood" className="bg-surface border border-border rounded-xl p-4 hover:shadow-sm hover:border-primary/20 transition-all flex flex-col items-center justify-center">
          {mood.data ? (
            <>
              <Gauge className="w-5 h-5 text-primary mb-1" />
              <div className={`text-2xl font-bold ${moodColor(mood.data.score)}`}>{mood.data.score}</div>
              <div className={`text-xs font-medium ${moodColor(mood.data.score)}`}>{moodLabel(mood.data.score)}</div>
              <div className="text-[10px] text-text-muted mt-0.5">Market Mood</div>
            </>
          ) : (
            <>
              <Gauge className="w-5 h-5 text-text-muted mb-1" />
              <div className="text-xs text-text-muted">Loading mood...</div>
            </>
          )}
        </Link>
      </div>

      {/* Market Indices */}
      <div>
        <div className="flex items-center justify-between mb-2 sm:mb-3">
          <h2 className="text-sm sm:text-base font-semibold text-text-primary">Market Indices</h2>
          {indices.status && (
            <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs text-text-muted">
              <StatusBadge type={indices.status.isOpen ? 'live' : 'eod'} />
              <span>Last: {indices.status.lastRefreshed}</span>
            </div>
          )}
        </div>
        {indices.loading && !indices.data ? (
          <LoadingSpinner />
        ) : indices.error ? (
          <ErrorMessage message={indices.error} onRetry={indices.refresh} />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
            {indices.data?.map((index) => (
              <div
                key={index.name}
                className="bg-surface rounded-xl border border-border p-3 sm:p-4 hover:shadow-sm transition-shadow"
              >
                <div className="flex items-center justify-between mb-1 sm:mb-2">
                  <span className="text-[11px] sm:text-sm font-medium text-text-secondary truncate">{index.name}</span>
                  <StatusBadge type={index.dataType} />
                </div>
                <div className="text-lg sm:text-2xl font-bold text-text-primary mb-0.5 sm:mb-1">
                  {index.value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                </div>
                <PriceChange change={index.change} changePercent={index.changePercent} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Gainers, Losers, Sectors Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        {/* Top Gainers */}
        <Card
          title="Top Gainers"
          action={<Link to="/movers" className="text-xs text-primary hover:text-primary-dark font-medium">View all</Link>}
          noPadding
        >
          {gainers.loading && !gainers.data ? (
            <div className="p-4"><LoadingSpinner /></div>
          ) : gainers.error ? (
            <div className="p-4"><ErrorMessage message={gainers.error} onRetry={gainers.refresh} /></div>
          ) : (
            <div className="divide-y divide-border">
              {gainers.data?.slice(0, 5).map((stock) => (
                <div key={stock.symbol} className="flex items-center justify-between px-3 sm:px-5 py-2 sm:py-2.5 hover:bg-surface-hover transition-colors">
                  <span className="text-xs sm:text-sm font-medium text-text-primary">{stock.symbol}</span>
                  <div className="text-right">
                    <div className="text-xs sm:text-sm font-medium">{stock.price.toFixed(2)}</div>
                    <PriceChange change={stock.change} changePercent={stock.changePercent} size="sm" />
                  </div>
                </div>
              ))}
              {(!gainers.data || gainers.data.length === 0) && (
                <p className="text-sm text-text-muted text-center py-6">No data available</p>
              )}
            </div>
          )}
        </Card>

        {/* Top Losers */}
        <Card
          title="Top Losers"
          action={<Link to="/movers" className="text-xs text-primary hover:text-primary-dark font-medium">View all</Link>}
          noPadding
        >
          {losers.loading && !losers.data ? (
            <div className="p-4"><LoadingSpinner /></div>
          ) : losers.error ? (
            <div className="p-4"><ErrorMessage message={losers.error} onRetry={losers.refresh} /></div>
          ) : (
            <div className="divide-y divide-border">
              {losers.data?.slice(0, 5).map((stock) => (
                <div key={stock.symbol} className="flex items-center justify-between px-3 sm:px-5 py-2 sm:py-2.5 hover:bg-surface-hover transition-colors">
                  <span className="text-xs sm:text-sm font-medium text-text-primary">{stock.symbol}</span>
                  <div className="text-right">
                    <div className="text-xs sm:text-sm font-medium">{stock.price.toFixed(2)}</div>
                    <PriceChange change={stock.change} changePercent={stock.changePercent} size="sm" />
                  </div>
                </div>
              ))}
              {(!losers.data || losers.data.length === 0) && (
                <p className="text-sm text-text-muted text-center py-6">No data available</p>
              )}
            </div>
          )}
        </Card>

        {/* Sector Performance */}
        <Card title="Sector Performance" noPadding>
          {sectors.loading && !sectors.data ? (
            <div className="p-4"><LoadingSpinner /></div>
          ) : sectors.error ? (
            <div className="p-4"><ErrorMessage message={sectors.error} onRetry={sectors.refresh} /></div>
          ) : (
            <div className="divide-y divide-border">
              {sectors.data?.slice(0, 7).map((sector) => (
                <div key={sector.name} className="flex items-center justify-between px-3 sm:px-5 py-2 sm:py-2.5 hover:bg-surface-hover transition-colors">
                  <span className="text-xs sm:text-sm text-text-primary">{sector.name}</span>
                  <span className={`text-xs sm:text-sm font-medium ${sector.change >= 0 ? 'text-green' : 'text-red'}`}>
                    {sector.change > 0 ? '+' : ''}{sector.change.toFixed(2)}%
                  </span>
                </div>
              ))}
              {(!sectors.data || sectors.data.length === 0) && (
                <p className="text-sm text-text-muted text-center py-6">No data available</p>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* News & IPO Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        {/* Latest News */}
        <Card
          title="Latest News"
          action={<Link to="/news" className="text-xs text-primary hover:text-primary-dark font-medium">All news</Link>}
          noPadding
        >
          {news.loading && !news.data ? (
            <div className="p-4"><LoadingSpinner /></div>
          ) : news.error ? (
            <div className="p-4"><ErrorMessage message={news.error} onRetry={news.refresh} /></div>
          ) : (
            <div className="divide-y divide-border">
              {news.data?.slice(0, 5).map((item) => (
                <div key={item.id} className="px-3 sm:px-5 py-2.5 sm:py-3 hover:bg-surface-hover transition-colors">
                  <div className="flex items-start gap-2">
                    <Newspaper className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-text-muted mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <h4 className="text-xs sm:text-sm font-medium text-text-primary line-clamp-2">{item.title}</h4>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] sm:text-xs text-text-muted">{item.source}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                          item.impact === 'positive' ? 'bg-green/10 text-green' :
                          item.impact === 'negative' ? 'bg-red/10 text-red' :
                          'bg-gray-100 text-text-muted'
                        }`}>
                          {item.impact}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {(!news.data || news.data.length === 0) && (
                <p className="text-sm text-text-muted text-center py-6">No news available</p>
              )}
            </div>
          )}
        </Card>

        {/* IPO Watch */}
        <Card
          title="IPO Watch"
          action={<Link to="/ipo" className="text-xs text-primary hover:text-primary-dark font-medium">IPO Centre</Link>}
          noPadding
        >
          {ipos.loading && !ipos.data ? (
            <div className="p-4"><LoadingSpinner /></div>
          ) : ipos.error ? (
            <div className="p-4"><ErrorMessage message={ipos.error} onRetry={ipos.refresh} /></div>
          ) : (
            <div className="divide-y divide-border">
              {ipos.data?.slice(0, 5).map((ipo) => (
                <div key={ipo.name} className="px-3 sm:px-5 py-2.5 sm:py-3 hover:bg-surface-hover transition-colors">
                  <div className="flex items-start gap-2">
                    <Landmark className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-text-muted mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs sm:text-sm font-medium text-text-primary truncate">{ipo.name}</h4>
                        <StatusBadge type={ipo.status === 'closing_soon' ? 'open' : ipo.status} />
                      </div>
                      <div className="flex items-center gap-2 sm:gap-3 mt-0.5 text-[10px] sm:text-xs text-text-muted flex-wrap">
                        <span>{ipo.priceBand}</span>
                        {ipo.lotSize > 0 && <span>Lot: {ipo.lotSize}</span>}
                        <span>{ipo.type.toUpperCase()}</span>
                        {ipo.gmp !== undefined && (
                          <span className={ipo.gmp >= 0 ? 'text-green font-medium' : 'text-red font-medium'}>
                            GMP: {ipo.gmp > 0 ? '+' : ''}{ipo.gmp}*
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {(!ipos.data || ipos.data.length === 0) && (
                <p className="text-sm text-text-muted text-center py-6">No IPO data available</p>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Disclaimer */}
      <div className="flex items-start gap-2 bg-amber/5 border border-amber/20 rounded-lg p-2.5 sm:p-3 text-[10px] sm:text-xs text-text-secondary">
        <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber shrink-0 mt-0.5" />
        <p>
          This platform is for informational and educational purposes only. It does not constitute investment advice.
          Stock market investments are subject to market risks. Past performance does not guarantee future results.
          Always do your own research before making investment decisions. GMP data is unofficial and speculative.
        </p>
      </div>
    </div>
  );
}
