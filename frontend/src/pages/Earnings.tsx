import { useState } from 'react';
import { Calendar, AlertTriangle, TrendingUp, TrendingDown, Clock } from 'lucide-react';

interface EarningsEvent {
  symbol: string;
  name: string;
  date: string;
  quarter: string;
  expected: 'beat' | 'miss' | 'inline' | 'unknown';
  historicalReaction: string;
  sector: string;
}

const UPCOMING_EARNINGS: EarningsEvent[] = [
  { symbol: 'TCS', name: 'Tata Consultancy Services', date: '2026-01-15', quarter: 'Q3 FY26', expected: 'unknown', historicalReaction: 'Avg -1.2% on results day (last 4 quarters)', sector: 'IT' },
  { symbol: 'INFY', name: 'Infosys', date: '2026-01-16', quarter: 'Q3 FY26', expected: 'unknown', historicalReaction: 'Avg +0.8% on results day (last 4 quarters)', sector: 'IT' },
  { symbol: 'HDFCBANK', name: 'HDFC Bank', date: '2026-01-20', quarter: 'Q3 FY26', expected: 'unknown', historicalReaction: 'Avg -0.5% on results day (last 4 quarters)', sector: 'Banking' },
  { symbol: 'RELIANCE', name: 'Reliance Industries', date: '2026-01-20', quarter: 'Q3 FY26', expected: 'unknown', historicalReaction: 'Avg +1.5% on results day (last 4 quarters)', sector: 'Energy' },
  { symbol: 'ICICIBANK', name: 'ICICI Bank', date: '2026-01-25', quarter: 'Q3 FY26', expected: 'unknown', historicalReaction: 'Avg +0.3% on results day (last 4 quarters)', sector: 'Banking' },
  { symbol: 'WIPRO', name: 'Wipro', date: '2026-01-15', quarter: 'Q3 FY26', expected: 'unknown', historicalReaction: 'Avg -2.1% on results day (last 4 quarters)', sector: 'IT' },
  { symbol: 'SBIN', name: 'State Bank of India', date: '2026-02-05', quarter: 'Q3 FY26', expected: 'unknown', historicalReaction: 'Avg +0.9% on results day (last 4 quarters)', sector: 'Banking' },
  { symbol: 'BAJFINANCE', name: 'Bajaj Finance', date: '2026-01-28', quarter: 'Q3 FY26', expected: 'unknown', historicalReaction: 'Avg -1.8% on results day (last 4 quarters)', sector: 'Finance' },
];

export default function Earnings() {
  const [filter, setFilter] = useState('all');

  const sectors = [...new Set(UPCOMING_EARNINGS.map(e => e.sector))];
  const filtered = filter === 'all' ? UPCOMING_EARNINGS : UPCOMING_EARNINGS.filter(e => e.sector === filter);

  const today = new Date().toISOString().split('T')[0];
  const thisWeek = filtered.filter(e => {
    const diff = (new Date(e.date).getTime() - new Date(today).getTime()) / (1000 * 60 * 60 * 24);
    return diff >= 0 && diff <= 7;
  });
  const upcoming = filtered.filter(e => {
    const diff = (new Date(e.date).getTime() - new Date(today).getTime()) / (1000 * 60 * 60 * 24);
    return diff > 7;
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-text-primary flex items-center gap-2">
          <Calendar className="w-5 h-5 text-primary" /> Earnings Calendar
        </h1>
        <p className="text-xs text-text-muted mt-0.5">Upcoming quarterly results with historical post-result price reactions</p>
      </div>

      {/* Sector filter */}
      <div className="flex gap-1.5 flex-wrap">
        <button onClick={() => setFilter('all')} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${filter === 'all' ? 'bg-primary text-white' : 'bg-surface border border-border text-text-secondary hover:bg-surface-hover'}`}>
          All
        </button>
        {sectors.map(s => (
          <button key={s} onClick={() => setFilter(s)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${filter === s ? 'bg-primary text-white' : 'bg-surface border border-border text-text-secondary hover:bg-surface-hover'}`}>
            {s}
          </button>
        ))}
      </div>

      {/* This week */}
      {thisWeek.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-text-primary mb-2 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-amber" /> This week
          </h2>
          <div className="space-y-2">
            {thisWeek.map(e => (
              <EarningsCard key={e.symbol} event={e} isThisWeek />
            ))}
          </div>
        </div>
      )}

      {/* Upcoming */}
      {upcoming.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-text-primary mb-2">Upcoming</h2>
          <div className="space-y-2">
            {upcoming.map(e => (
              <EarningsCard key={e.symbol} event={e} />
            ))}
          </div>
        </div>
      )}

      {filtered.length === 0 && (
        <div className="text-center py-12 bg-surface border border-border rounded-xl">
          <Calendar className="w-10 h-10 text-text-muted mx-auto mb-2 opacity-30" />
          <p className="text-sm text-text-muted">No earnings events for this filter</p>
        </div>
      )}

      <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
        <h3 className="text-xs font-semibold text-primary mb-2">How to use this</h3>
        <ul className="text-[11px] text-text-secondary space-y-1">
          <li>• Historical reaction shows average stock price change on results day over last 4 quarters</li>
          <li>• Stocks with consistent negative reactions may be worth avoiding before results</li>
          <li>• High volatility around results = opportunity for options traders</li>
          <li>• Results dates are approximate — verify with exchange filings</li>
        </ul>
      </div>

      <div className="flex items-start gap-2 bg-amber/5 border border-amber/20 rounded-lg p-2.5 text-[10px] text-text-secondary">
        <AlertTriangle className="w-3.5 h-3.5 text-amber shrink-0 mt-0.5" />
        <p>Earnings dates are approximate and sourced from past patterns. Historical reactions do not predict future performance. Not investment advice.</p>
      </div>
    </div>
  );
}

function EarningsCard({ event, isThisWeek }: { event: EarningsEvent; isThisWeek?: boolean }) {
  const isPositive = event.historicalReaction.includes('+');
  return (
    <div className={`bg-surface border rounded-xl p-3 sm:p-4 ${isThisWeek ? 'border-amber/40' : 'border-border'} hover:shadow-sm transition-shadow`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isPositive ? 'bg-green/10' : 'bg-red/10'}`}>
            {isPositive ? <TrendingUp className="w-5 h-5 text-green" /> : <TrendingDown className="w-5 h-5 text-red" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-text-primary text-sm">{event.symbol}</span>
              <span className="text-[10px] bg-primary/5 text-primary px-2 py-0.5 rounded-full">{event.sector}</span>
              <span className="text-[10px] text-text-muted">{event.quarter}</span>
            </div>
            <div className="text-[11px] text-text-muted">{event.name}</div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs font-medium text-text-primary">{new Date(event.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</div>
          {isThisWeek && <span className="text-[9px] bg-amber/10 text-amber px-1.5 py-0.5 rounded-full font-medium">This week</span>}
        </div>
      </div>
      <div className={`mt-2 text-[11px] px-3 py-1.5 rounded-lg ${isPositive ? 'bg-green/5 text-green' : 'bg-red/5 text-red'}`}>
        {event.historicalReaction}
      </div>
    </div>
  );
}
