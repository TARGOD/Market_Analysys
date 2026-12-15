import { useState, useEffect } from 'react';
import { fetchSentimentNews } from '../services/api';
import { MessageSquare, Loader2, TrendingUp, TrendingDown, Minus, ExternalLink, Filter, Info, X } from 'lucide-react';

interface NewsItem {
  title: string;
  link: string;
  published: string;
  source: string;
  sentiment: { score: number; label: string; confidence: string };
  relatedStocks: string[];
}

interface SentimentData {
  news: NewsItem[];
  summary: { total: number; positive: number; negative: number; neutral: number; moodScore: number; overall: string };
  methodology: string;
  disclaimer: string;
}

const sentimentColor = (label: string) =>
  label === 'Positive' ? 'text-green-600' : label === 'Negative' ? 'text-red-500' : 'text-yellow-600';
const sentimentBg = (label: string) =>
  label === 'Positive' ? 'bg-green-50 border-green-200' : label === 'Negative' ? 'bg-red-50 border-red-200' : 'bg-yellow-50 border-yellow-200';

export default function NewsSentiment() {
  const [data, setData] = useState<SentimentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'Positive' | 'Negative' | 'Neutral'>('all');
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    fetchSentimentNews()
      .then(setData)
      .catch(() => setError('Failed to load sentiment data'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = data?.news?.filter(n => filter === 'all' || n.sentiment.label === filter) || [];

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="w-8 h-8 text-primary animate-spin" />
      <span className="ml-3 text-text-secondary">Scanning news headlines for sentiment...</span>
    </div>
  );

  if (error) return <div className="text-center py-20 text-red-500">{error}</div>;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-text-primary flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-primary" />
            News sentiment
          </h1>
          <p className="text-sm text-text-secondary mt-0.5">AI-scored sentiment analysis of market news headlines</p>
        </div>
        <button onClick={() => setShowGuide(!showGuide)}
          className="flex items-center gap-1 px-3 py-1.5 text-xs border border-border rounded-lg hover:bg-surface-hover">
          <Info className="w-3.5 h-3.5" /> How it works
        </button>
      </div>

      {showGuide && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-medium text-blue-800">How sentiment scoring works</span>
            <button onClick={() => setShowGuide(false)}><X className="w-4 h-4 text-blue-600" /></button>
          </div>
          <p className="text-blue-700">Each headline is scanned for positive words (rally, surge, growth) and negative words (crash, fall, risk). The balance determines the sentiment score.</p>
          <p className="text-blue-700"><strong>Confidence:</strong> High = many sentiment keywords found. Low = few keywords, less reliable.</p>
          <p className="text-blue-600 text-xs">Automated analysis may miss nuance, sarcasm, or context. Always read the full article.</p>
        </div>
      )}

      {/* Summary */}
      {data?.summary && (
        <div className="bg-surface border border-border rounded-xl p-5">
          <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-8">
            <div className="text-center">
              <div className={`text-3xl font-bold ${
                data.summary.overall === 'Positive' ? 'text-green-600' :
                data.summary.overall === 'Negative' ? 'text-red-500' : 'text-yellow-600'
              }`}>
                {data.summary.overall}
              </div>
              <div className="text-xs text-text-secondary mt-1">Overall news mood</div>
            </div>
            <div className="flex-1 w-full">
              <div className="flex gap-2 h-4 rounded-full overflow-hidden">
                {data.summary.positive > 0 && (
                  <div className="bg-green-500 rounded-l-full" style={{ flex: data.summary.positive }} title={`${data.summary.positive} positive`} />
                )}
                {data.summary.neutral > 0 && (
                  <div className="bg-yellow-400" style={{ flex: data.summary.neutral }} title={`${data.summary.neutral} neutral`} />
                )}
                {data.summary.negative > 0 && (
                  <div className="bg-red-500 rounded-r-full" style={{ flex: data.summary.negative }} title={`${data.summary.negative} negative`} />
                )}
              </div>
              <div className="flex justify-between text-xs text-text-secondary mt-1.5">
                <span className="text-green-600">{data.summary.positive} positive</span>
                <span className="text-yellow-600">{data.summary.neutral} neutral</span>
                <span className="text-red-500">{data.summary.negative} negative</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filter */}
      <div className="flex gap-2">
        {(['all', 'Positive', 'Negative', 'Neutral'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
              filter === f ? 'bg-primary text-white border-primary' : 'bg-surface border-border text-text-secondary hover:border-primary/30'
            }`}>
            {f === 'all' ? `All (${data?.summary.total || 0})` :
             f === 'Positive' ? `Positive (${data?.summary.positive || 0})` :
             f === 'Negative' ? `Negative (${data?.summary.negative || 0})` :
             `Neutral (${data?.summary.neutral || 0})`}
          </button>
        ))}
      </div>

      {/* News List */}
      <div className="space-y-2">
        {filtered.map((item, i) => (
          <div key={i} className={`bg-surface border rounded-xl p-4 hover:shadow-sm transition-shadow ${sentimentBg(item.sentiment.label)}`}>
            <div className="flex items-start gap-3">
              <div className="mt-1 flex-shrink-0">
                {item.sentiment.label === 'Positive' ? <TrendingUp className="w-4 h-4 text-green-600" /> :
                 item.sentiment.label === 'Negative' ? <TrendingDown className="w-4 h-4 text-red-500" /> :
                 <Minus className="w-4 h-4 text-yellow-600" />}
              </div>
              <div className="flex-1 min-w-0">
                <a href={item.link} target="_blank" rel="noopener noreferrer"
                  className="text-sm font-medium text-text-primary hover:text-primary transition-colors line-clamp-2 flex items-start gap-1">
                  {item.title}
                  <ExternalLink className="w-3 h-3 flex-shrink-0 mt-1 text-text-muted" />
                </a>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${sentimentBg(item.sentiment.label)} ${sentimentColor(item.sentiment.label)}`}>
                    {item.sentiment.label} ({item.sentiment.confidence})
                  </span>
                  <span className="text-[10px] text-text-muted">{item.source}</span>
                  {item.published && <span className="text-[10px] text-text-muted">{item.published.split(',')[0]}</span>}
                  {item.relatedStocks.length > 0 && item.relatedStocks.map(s => (
                    <span key={s} className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">{s}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="text-center py-8 text-text-secondary text-sm">No news items match this filter</div>
        )}
      </div>

      <p className="text-[10px] text-text-muted text-center">{data?.disclaimer}</p>
    </div>
  );
}
