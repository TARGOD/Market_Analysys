import { useState, useEffect } from 'react';
import { fetchMoodIndex } from '../services/api';
import { Gauge, Loader2, Info, X, TrendingUp, TrendingDown, ChevronDown, ChevronUp } from 'lucide-react';

interface MoodData {
  score: number;
  mood: { label: string; emoji: string; color: string; description: string };
  components: { name: string; value: string | number | null; score: number; weight: string; explanation: string }[];
  market: { niftyChange: number; vix: number | null; advancing: number; declining: number };
  methodology: string;
  disclaimer: string;
}

export default function MarketMood() {
  const [data, setData] = useState<MoodData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showMethod, setShowMethod] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    fetchMoodIndex()
      .then(setData)
      .catch(() => setError('Failed to load market mood'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="w-8 h-8 text-primary animate-spin" />
      <span className="ml-3 text-text-secondary">Reading the market's pulse...</span>
    </div>
  );

  if (error || !data) return <div className="text-center py-20 text-red-500">{error || 'No data'}</div>;

  const needleAngle = -90 + (data.score / 100) * 180;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-text-primary flex items-center gap-2">
            <Gauge className="w-5 h-5 text-primary" />
            Market mood index
          </h1>
          <p className="text-sm text-text-secondary mt-0.5">How greedy or fearful is the Indian market right now?</p>
        </div>
        <button onClick={() => setShowGuide(!showGuide)}
          className="flex items-center gap-1 px-3 py-1.5 text-xs border border-border rounded-lg hover:bg-surface-hover">
          <Info className="w-3.5 h-3.5" /> What is this?
        </button>
      </div>

      {showGuide && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-medium text-blue-800">What is the market mood index?</span>
            <button onClick={() => setShowGuide(false)}><X className="w-4 h-4 text-blue-600" /></button>
          </div>
          <p className="text-blue-700">It's like a thermometer for investor emotion. When everyone is greedy (buying aggressively), the score goes up. When everyone is fearful (selling), it goes down.</p>
          <p className="text-blue-700"><strong>Contrarian insight:</strong> Warren Buffett said "Be fearful when others are greedy, and greedy when others are fearful." Extreme readings often precede reversals.</p>
          <p className="text-blue-600 text-xs">This is a sentiment gauge, not a crystal ball. Use it as one input among many.</p>
        </div>
      )}

      {/* Main Gauge */}
      <div className="bg-surface border border-border rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col items-center">
          {/* SVG Gauge */}
          <div className="relative w-64 h-36">
            <svg viewBox="0 0 200 110" className="w-full h-full">
              <defs>
                <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#dc2626" />
                  <stop offset="25%" stopColor="#ef4444" />
                  <stop offset="50%" stopColor="#eab308" />
                  <stop offset="75%" stopColor="#22c55e" />
                  <stop offset="100%" stopColor="#16a34a" />
                </linearGradient>
              </defs>
              <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#e5e7eb" strokeWidth="14" strokeLinecap="round" />
              <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="url(#gaugeGrad)" strokeWidth="12" strokeLinecap="round" />
              {/* Needle */}
              <g transform={`rotate(${needleAngle}, 100, 100)`}>
                <line x1="100" y1="100" x2="100" y2="30" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-text-primary" />
                <circle cx="100" cy="100" r="5" fill="currentColor" className="text-text-primary" />
              </g>
              {/* Labels */}
              <text x="15" y="108" fontSize="8" fill="#dc2626" fontWeight="500">Fear</text>
              <text x="162" y="108" fontSize="8" fill="#16a34a" fontWeight="500">Greed</text>
            </svg>
          </div>

          <div className="text-center -mt-2">
            <div className="text-5xl font-bold" style={{ color: data.mood.color }}>{Math.round(data.score)}</div>
            <div className="text-lg font-medium mt-1" style={{ color: data.mood.color }}>{data.mood.label}</div>
            <p className="text-sm text-text-secondary mt-2 max-w-md">{data.mood.description}</p>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
          <div className="bg-surface-hover/50 rounded-lg p-3 text-center">
            <div className={`text-lg font-bold ${data.market.niftyChange >= 0 ? 'text-green-600' : 'text-red-500'}`}>
              {data.market.niftyChange >= 0 ? '+' : ''}{data.market.niftyChange}%
            </div>
            <div className="text-xs text-text-secondary">NIFTY 50</div>
          </div>
          <div className="bg-surface-hover/50 rounded-lg p-3 text-center">
            <div className="text-lg font-bold text-text-primary">{data.market.vix ?? 'N/A'}</div>
            <div className="text-xs text-text-secondary">India VIX</div>
          </div>
          <div className="bg-surface-hover/50 rounded-lg p-3 text-center">
            <div className="text-lg font-bold text-green-600">{data.market.advancing}</div>
            <div className="text-xs text-text-secondary">Advancing</div>
          </div>
          <div className="bg-surface-hover/50 rounded-lg p-3 text-center">
            <div className="text-lg font-bold text-red-500">{data.market.declining}</div>
            <div className="text-xs text-text-secondary">Declining</div>
          </div>
        </div>
      </div>

      {/* Components Breakdown */}
      <div className="bg-surface border border-border rounded-xl">
        <button onClick={() => setShowMethod(!showMethod)}
          className="w-full flex items-center justify-between px-5 py-4 hover:bg-surface-hover/50 transition-colors">
          <span className="font-medium text-text-primary">What's driving the mood?</span>
          {showMethod ? <ChevronUp className="w-4 h-4 text-text-secondary" /> : <ChevronDown className="w-4 h-4 text-text-secondary" />}
        </button>
        {showMethod && (
          <div className="px-5 pb-5 space-y-3">
            {data.components.map((c) => {
              const barColor = c.score >= 60 ? '#22c55e' : c.score <= 40 ? '#ef4444' : '#eab308';
              return (
                <div key={c.name} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-text-primary">{c.name}</span>
                      <span className="text-[10px] text-text-muted bg-surface-hover px-1.5 py-0.5 rounded">{c.weight}</span>
                    </div>
                    <span className="text-sm font-bold" style={{ color: barColor }}>{Math.round(c.score)}/100</span>
                  </div>
                  <div className="relative h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className="absolute inset-y-0 left-0 rounded-full transition-all duration-500"
                      style={{ width: `${c.score}%`, backgroundColor: barColor }} />
                  </div>
                  <p className="text-xs text-text-secondary">{c.explanation}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Scale Legend */}
      <div className="bg-surface border border-border rounded-xl p-4">
        <h3 className="text-sm font-medium text-text-primary mb-3">Mood scale</h3>
        <div className="flex gap-1 h-3 rounded-full overflow-hidden">
          <div className="flex-1 bg-red-600" title="0-20: Extreme fear" />
          <div className="flex-1 bg-red-400" title="20-40: Fear" />
          <div className="flex-1 bg-yellow-400" title="40-60: Neutral" />
          <div className="flex-1 bg-green-400" title="60-80: Greed" />
          <div className="flex-1 bg-green-600" title="80-100: Extreme greed" />
        </div>
        <div className="flex justify-between text-[10px] text-text-muted mt-1">
          <span>0 — Extreme fear</span>
          <span>25 — Fear</span>
          <span>50 — Neutral</span>
          <span>75 — Greed</span>
          <span>100 — Extreme greed</span>
        </div>
      </div>

      <p className="text-[10px] text-text-muted text-center">{data.disclaimer}</p>
    </div>
  );
}
