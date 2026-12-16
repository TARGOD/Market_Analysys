import { useState, useEffect } from 'react';
import { runMorningScan, runEodCheck, fetchJournal, fetchJournalDay, fetchTraderReview, fetchTraderStats } from '../services/api';

type Tab = 'scanner' | 'journal' | 'review';

interface Pick {
  symbol: string;
  setup: string;
  score: number;
  entry: number;
  stop: number;
  target: number;
  qty: number;
  reward_risk: number;
  max_loss: number;
  potential_gain: number;
  rsi: number;
  vol_ratio: number;
  rationale: string;
  entry_time: string;
}

interface JournalEntry {
  date: string;
  status: string;
  picks_count: number;
  daily_pnl: number;
  wins: number;
  losses: number;
}

interface DayResult {
  symbol: string;
  setup: string;
  outcome: string;
  pnl: number;
  notes: string;
  entry_price?: number;
  stop_price?: number;
  target_price?: number;
  actual_high?: number;
  actual_low?: number;
  actual_close?: number;
}

interface AlgoRanking {
  algorithm: string;
  trades: number;
  wins: number;
  losses: number;
  win_rate: number;
  expectancy: number;
  total_pnl: number;
  verdict: string;
  recommendation: string;
}

export default function VirtualTrader() {
  const [tab, setTab] = useState<Tab>('scanner');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Scanner state
  const [picks, setPicks] = useState<Pick[]>([]);
  const [scanInfo, setScanInfo] = useState<{ stocks_scanned: number; setups_found: number } | null>(null);

  // Journal state
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [dayResults, setDayResults] = useState<DayResult[]>([]);
  const [dayPicks, setDayPicks] = useState<Pick[]>([]);

  // Review state
  const [review, setReview] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [reviewDays, setReviewDays] = useState(7);

  // Stats on mount
  useEffect(() => {
    fetchTraderStats().then(setStats).catch(() => {});
  }, []);

  async function handleScan() {
    setLoading(true);
    setError('');
    try {
      const res = await runMorningScan();
      setPicks(res.picks || []);
      setScanInfo({ stocks_scanned: res.stocks_scanned, setups_found: res.setups_found });
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Scanner failed. Is the backend running?');
    }
    setLoading(false);
  }

  async function handleEodCheck() {
    setLoading(true);
    setError('');
    try {
      const res = await runEodCheck();
      setDayResults(res.results || []);
      setTab('journal');
      loadJournal();
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'EOD check failed.');
    }
    setLoading(false);
  }

  async function loadJournal() {
    try {
      const res = await fetchJournal(30);
      setJournal(res.entries || []);
    } catch {}
  }

  async function loadDay(d: string) {
    setSelectedDay(d);
    try {
      const res = await fetchJournalDay(d);
      setDayResults(res.results || []);
      setDayPicks(res.picks || []);
    } catch {}
  }

  async function loadReview() {
    setLoading(true);
    try {
      const res = await fetchTraderReview(reviewDays);
      setReview(res);
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    if (tab === 'journal') loadJournal();
    if (tab === 'review') loadReview();
  }, [tab]);

  const outcomeColor = (o: string) => {
    if (o === 'WIN') return 'text-emerald-400';
    if (o === 'LOSS') return 'text-red-400';
    if (o === 'MISSED') return 'text-gray-400';
    return 'text-amber-400';
  };

  const verdictColor = (v: string) => {
    if (v === 'KEEP') return 'bg-emerald-500/20 text-emerald-400';
    if (v === 'TUNE') return 'bg-amber-500/20 text-amber-400';
    if (v === 'KILL') return 'bg-red-500/20 text-red-400';
    return 'bg-gray-500/20 text-gray-400';
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Header + Stats */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Virtual Trader</h1>
          <p className="text-sm text-gray-400 mt-1">
            Paper trading with algorithm refinement — no real money at risk
          </p>
        </div>
        {stats && stats.trading_days > 0 && (
          <div className="flex gap-3">
            <StatBadge label="Days" value={stats.trading_days} />
            <StatBadge label="Win Rate" value={`${stats.win_rate}%`} color={stats.win_rate >= 50 ? 'emerald' : 'red'} />
            <StatBadge label="P&L" value={`₹${stats.total_pnl?.toLocaleString('en-IN')}`}
              color={stats.total_pnl >= 0 ? 'emerald' : 'red'} />
            <StatBadge label="Balance" value={`₹${stats.balance?.toLocaleString('en-IN')}`} />
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-gray-800/50 rounded-xl w-fit">
        {(['scanner', 'journal', 'review'] as Tab[]).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === t ? 'bg-indigo-600 text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-gray-700/50'
            }`}>
            {t === 'scanner' ? 'Morning Scanner' : t === 'journal' ? 'Trade Journal' : 'Performance Review'}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-xl text-sm">
          {error}
        </div>
      )}

      {/* Scanner Tab */}
      {tab === 'scanner' && (
        <div className="space-y-6">
          <div className="flex gap-3">
            <button onClick={handleScan} disabled={loading}
              className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium disabled:opacity-50 transition-all">
              {loading ? 'Scanning...' : 'Run Morning Scan'}
            </button>
            <button onClick={handleEodCheck} disabled={loading}
              className="px-6 py-3 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-medium disabled:opacity-50 transition-all">
              {loading ? 'Checking...' : 'Run EOD Check'}
            </button>
          </div>

          {scanInfo && (
            <div className="text-sm text-gray-400">
              Scanned {scanInfo.stocks_scanned} stocks, found {scanInfo.setups_found} setups
            </div>
          )}

          {picks.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-lg font-semibold text-white">Today's picks</h2>
              {picks.map((p, i) => (
                <div key={i} className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-xl font-bold text-white">{p.symbol.replace('.NS', '')}</span>
                      <span className="px-2 py-0.5 rounded-lg bg-indigo-500/20 text-indigo-400 text-xs font-medium uppercase">
                        {p.setup.replace('_', ' ')}
                      </span>
                      <span className="text-xs text-gray-500">Score: {p.score}</span>
                    </div>
                    <span className="text-sm text-gray-400">{p.entry_time}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <InfoCell label="Entry" value={`₹${p.entry.toLocaleString('en-IN')}`} />
                    <InfoCell label="Stop Loss" value={`₹${p.stop.toLocaleString('en-IN')}`} color="red" />
                    <InfoCell label="Target" value={`₹${p.target.toLocaleString('en-IN')}`} color="emerald" />
                    <InfoCell label="R:R" value={`${p.reward_risk}x`} color={p.reward_risk >= 2 ? 'emerald' : 'amber'} />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <InfoCell label="Quantity" value={`${p.qty} shares`} />
                    <InfoCell label="Max Loss" value={`₹${p.max_loss.toLocaleString('en-IN')}`} color="red" />
                    <InfoCell label="Potential" value={`₹${p.potential_gain.toLocaleString('en-IN')}`} color="emerald" />
                    <InfoCell label="RSI" value={p.rsi.toString()} color={p.rsi > 70 ? 'red' : p.rsi < 30 ? 'emerald' : 'gray'} />
                  </div>
                  <p className="text-sm text-gray-400">{p.rationale}</p>
                </div>
              ))}
            </div>
          )}

          {picks.length === 0 && !loading && (
            <div className="text-center py-16 text-gray-500">
              <div className="text-4xl mb-3">📡</div>
              <p className="text-lg">Click "Run Morning Scan" to find today's setups</p>
              <p className="text-sm mt-1">Scans 50+ NSE stocks across 5 algorithms</p>
            </div>
          )}
        </div>
      )}

      {/* Journal Tab */}
      {tab === 'journal' && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-white">Trade journal (last 30 days)</h2>
          {journal.length === 0 ? (
            <p className="text-gray-500">No journal entries yet. Run the morning scanner first.</p>
          ) : (
            <div className="space-y-2">
              {journal.map(j => (
                <button key={j.date} onClick={() => loadDay(j.date)}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-all ${
                    selectedDay === j.date
                      ? 'bg-indigo-600/20 border-indigo-500/50'
                      : 'bg-gray-800/40 border-gray-700/30 hover:bg-gray-800/60'
                  }`}>
                  <div className="flex items-center gap-4">
                    <span className="text-white font-medium">{j.date}</span>
                    <span className={`text-xs px-2 py-0.5 rounded ${
                      j.status === 'CLOSED' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                    }`}>{j.status}</span>
                    <span className="text-sm text-gray-400">{j.picks_count} picks</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm text-emerald-400">{j.wins}W</span>
                    <span className="text-sm text-red-400">{j.losses}L</span>
                    <span className={`font-medium ${j.daily_pnl >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      ₹{j.daily_pnl.toLocaleString('en-IN')}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {selectedDay && dayPicks.length > 0 && (
            <div className="mt-6 space-y-4">
              <h3 className="text-md font-semibold text-white">Picks for {selectedDay}</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-gray-400 border-b border-gray-700/50">
                      <th className="text-left pb-2">Stock</th>
                      <th className="text-left pb-2">Setup</th>
                      <th className="text-right pb-2">Entry</th>
                      <th className="text-right pb-2">Stop</th>
                      <th className="text-right pb-2">Target</th>
                      <th className="text-right pb-2">R:R</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dayPicks.map((p, i) => (
                      <tr key={i} className="border-b border-gray-800/30">
                        <td className="py-2 text-white font-medium">{p.symbol.replace('.NS', '')}</td>
                        <td className="py-2 text-indigo-400">{p.setup}</td>
                        <td className="py-2 text-right">₹{p.entry}</td>
                        <td className="py-2 text-right text-red-400">₹{p.stop}</td>
                        <td className="py-2 text-right text-emerald-400">₹{p.target}</td>
                        <td className="py-2 text-right">{p.reward_risk}x</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {selectedDay && dayResults.length > 0 && (
            <div className="mt-4 space-y-4">
              <h3 className="text-md font-semibold text-white">Results</h3>
              {dayResults.map((r, i) => (
                <div key={i} className="flex items-center justify-between bg-gray-800/40 rounded-xl px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className={`text-xl font-bold ${outcomeColor(r.outcome)}`}>
                      {r.outcome === 'WIN' ? '+' : r.outcome === 'LOSS' ? '✕' : r.outcome === 'MISSED' ? '—' : '~'}
                    </span>
                    <div>
                      <span className="text-white font-medium">{r.symbol.replace('.NS', '')}</span>
                      <span className="text-xs text-gray-500 ml-2">{r.setup}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`font-medium ${r.pnl >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      ₹{r.pnl.toLocaleString('en-IN')}
                    </span>
                    <p className="text-xs text-gray-500 mt-0.5 max-w-xs truncate">{r.notes}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Review Tab */}
      {tab === 'review' && (
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <select value={reviewDays} onChange={e => setReviewDays(Number(e.target.value))}
              className="bg-gray-800 text-white px-3 py-2 rounded-lg border border-gray-700">
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
            </select>
            <button onClick={loadReview} disabled={loading}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg disabled:opacity-50">
              {loading ? 'Loading...' : 'Load Review'}
            </button>
          </div>

          {review && !review.error && (
            <>
              {/* Overall stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatCard label="Trading Days" value={review.period?.trading_days} />
                <StatCard label="Win Rate" value={`${review.overall?.win_rate}%`}
                  color={review.overall?.win_rate >= 50 ? 'emerald' : 'red'} />
                <StatCard label="Total P&L" value={`₹${review.overall?.total_pnl?.toLocaleString('en-IN')}`}
                  color={review.overall?.total_pnl >= 0 ? 'emerald' : 'red'} />
                <StatCard label="Per Trade" value={`₹${review.overall?.expectancy_per_trade?.toLocaleString('en-IN')}`}
                  color={review.overall?.expectancy_per_trade >= 0 ? 'emerald' : 'red'} />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatCard label="Total Trades" value={review.overall?.total_trades} />
                <StatCard label="Wins" value={review.overall?.wins} color="emerald" />
                <StatCard label="Losses" value={review.overall?.losses} color="red" />
                <StatCard label="Return" value={`${review.overall?.return_pct}%`}
                  color={review.overall?.return_pct >= 0 ? 'emerald' : 'red'} />
              </div>

              {/* Algorithm Rankings */}
              {review.algorithm_rankings?.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-lg font-semibold text-white">Algorithm performance</h2>
                  {(review.algorithm_rankings as AlgoRanking[]).map((a, i) => (
                    <div key={i} className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-3">
                          <span className="text-white font-semibold uppercase">{a.algorithm.replace('_', ' ')}</span>
                          <span className={`px-2 py-0.5 rounded text-xs font-medium ${verdictColor(a.verdict)}`}>
                            {a.verdict}
                          </span>
                        </div>
                        <span className={`font-medium ${a.total_pnl >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                          ₹{a.total_pnl.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-2 text-sm mb-2">
                        <span className="text-gray-400">Trades: <span className="text-white">{a.trades}</span></span>
                        <span className="text-gray-400">Win rate: <span className="text-white">{a.win_rate}%</span></span>
                        <span className="text-gray-400">Wins: <span className="text-emerald-400">{a.wins}</span></span>
                        <span className="text-gray-400">Losses: <span className="text-red-400">{a.losses}</span></span>
                      </div>
                      <p className="text-sm text-gray-400">{a.recommendation}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Equity Curve */}
              {review.equity_curve?.length > 1 && (
                <div className="space-y-2">
                  <h2 className="text-lg font-semibold text-white">Equity curve</h2>
                  <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-4">
                    <EquityCurve data={review.equity_curve} />
                  </div>
                </div>
              )}
            </>
          )}

          {review?.error && (
            <div className="text-center py-12 text-gray-500">
              <p>{review.error}</p>
              <p className="text-sm mt-1">Run the morning scanner and EOD checker for a few days first.</p>
            </div>
          )}

          {!review && !loading && (
            <div className="text-center py-16 text-gray-500">
              <div className="text-4xl mb-3">📊</div>
              <p className="text-lg">Select a period and click "Load Review"</p>
              <p className="text-sm mt-1">Need at least 1 closed trading day to show results</p>
            </div>
          )}
        </div>
      )}

      {/* Disclaimer */}
      <div className="text-xs text-gray-600 border-t border-gray-800/50 pt-4 mt-8">
        Virtual trading only — no real money. Data from Yahoo Finance (~15 min delayed).
        Past results do not guarantee future performance. Always do your own research.
      </div>
    </div>
  );
}

function InfoCell({ label, value, color = 'gray' }: { label: string; value: string; color?: string }) {
  const c = color === 'emerald' ? 'text-emerald-400' : color === 'red' ? 'text-red-400' : color === 'amber' ? 'text-amber-400' : 'text-white';
  return (
    <div className="bg-gray-900/40 rounded-lg px-3 py-2">
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`font-medium ${c}`}>{value}</div>
    </div>
  );
}

function StatBadge({ label, value, color }: { label: string; value: string | number; color?: string }) {
  const c = color === 'emerald' ? 'text-emerald-400' : color === 'red' ? 'text-red-400' : 'text-white';
  return (
    <div className="bg-gray-800/60 rounded-lg px-3 py-1.5 text-center">
      <div className="text-[10px] text-gray-500 uppercase">{label}</div>
      <div className={`text-sm font-semibold ${c}`}>{value}</div>
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: string | number; color?: string }) {
  const c = color === 'emerald' ? 'text-emerald-400' : color === 'red' ? 'text-red-400' : 'text-white';
  return (
    <div className="bg-gray-800/60 border border-gray-700/30 rounded-xl px-4 py-3">
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`text-xl font-bold mt-1 ${c}`}>{value}</div>
    </div>
  );
}

function EquityCurve({ data }: { data: { date: string; balance: number }[] }) {
  if (data.length < 2) return null;
  const vals = data.map(d => d.balance);
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const range = maxV - minV || 1;
  const w = 600;
  const h = 160;
  const pts = data.map((d, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((d.balance - minV) / range) * (h - 20) - 10;
    return `${x},${y}`;
  }).join(' ');
  const last = vals[vals.length - 1];
  const gain = last >= 100000;

  return (
    <svg viewBox={`0 0 ${w} ${h + 20}`} className="w-full" style={{ maxHeight: '200px' }}>
      <polyline points={pts} fill="none" stroke={gain ? '#34d399' : '#f87171'} strokeWidth="2" />
      <line x1="0" y1={h - ((100000 - minV) / range) * (h - 20) - 10}
        x2={w} y2={h - ((100000 - minV) / range) * (h - 20) - 10}
        stroke="#6b7280" strokeWidth="0.5" strokeDasharray="4 4" />
      <text x={w - 4} y={h - ((100000 - minV) / range) * (h - 20) - 14}
        textAnchor="end" fill="#6b7280" fontSize="10">₹1,00,000</text>
      <text x={4} y={h + 16} fill="#6b7280" fontSize="10">{data[0].date}</text>
      <text x={w - 4} y={h + 16} textAnchor="end" fill="#6b7280" fontSize="10">{data[data.length - 1].date}</text>
    </svg>
  );
}
