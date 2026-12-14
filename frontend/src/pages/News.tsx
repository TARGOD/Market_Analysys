import { useCallback, useState } from 'react';
import { Newspaper, ExternalLink, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import Card from '../components/Card';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import { useMarketData } from '../hooks/useMarketData';
import { fetchNews } from '../services/api';
import type { NewsItem } from '../types/market';

const categories = ['All', 'Company', 'RBI', 'Global', 'Earnings', 'M&A', 'Regulatory', 'Markets'] as const;

function ImpactIcon({ impact }: { impact: string }) {
  if (impact === 'positive') return <ArrowUpRight className="w-4 h-4 text-green" />;
  if (impact === 'negative') return <ArrowDownRight className="w-4 h-4 text-red" />;
  return <Minus className="w-4 h-4 text-text-muted" />;
}

export default function News() {
  const [category, setCategory] = useState('All');
  const fetcher = useCallback(() => fetchNews(category === 'All' ? undefined : category.toLowerCase()), [category]);
  const { data, loading, error, refresh } = useMarketData<NewsItem[]>(fetcher, 120000);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Newspaper className="w-5 h-5 text-primary" />
        <h1 className="text-lg font-semibold text-text-primary">News & Insights</h1>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`px-3 py-1.5 text-sm rounded-lg whitespace-nowrap transition-colors ${
              category === c
                ? 'bg-primary text-white'
                : 'bg-surface border border-border text-text-secondary hover:bg-surface-hover'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <LoadingSpinner message="Loading news..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={refresh} />
      ) : data && data.length > 0 ? (
        <div className="space-y-3">
          {data.map((item) => (
            <Card key={item.id} className="hover:shadow-sm transition-shadow">
              <div className="flex gap-3">
                <div className="mt-0.5">
                  <ImpactIcon impact={item.impact} />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-text-primary mb-1">{item.title}</h3>
                  <p className="text-sm text-text-secondary mb-2 line-clamp-2">{item.summary}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-text-muted">{item.source}</span>
                    <span className="text-xs text-text-muted">&middot;</span>
                    <span className="text-xs text-text-muted">{item.publishedAt}</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                      item.impact === 'positive' ? 'bg-green/10 text-green' :
                      item.impact === 'negative' ? 'bg-red/10 text-red' :
                      'bg-gray-100 text-text-muted'
                    }`}>
                      {item.impact}
                    </span>
                    <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                      {item.category}
                    </span>
                  </div>
                  {item.affectedCompanies.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {item.affectedCompanies.map((co) => (
                        <span key={co} className="text-[10px] bg-surface-secondary text-text-secondary px-2 py-0.5 rounded-full">
                          {co}
                        </span>
                      ))}
                    </div>
                  )}
                  {item.sourceUrl && (
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary-dark mt-2"
                    >
                      Read full article <ExternalLink size={10} />
                    </a>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <div className="text-center py-8">
            <Newspaper className="w-10 h-10 text-text-muted mx-auto mb-3" />
            <h3 className="text-base font-semibold text-text-primary mb-1">No News Available</h3>
            <p className="text-sm text-text-secondary">Check back later for the latest market news.</p>
          </div>
        </Card>
      )}
    </div>
  );
}
