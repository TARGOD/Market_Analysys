import { useState } from 'react';
import { fetchPositionSize, fetchSimulation, fetchRiskCheck } from '../services/api';
import {
  Calculator, TrendingUp, Shield, AlertTriangle, CheckCircle2,
  XCircle, ChevronDown, ChevronUp, Loader2, Info, Target, ArrowDown,
} from 'lucide-react';

const TOP_SYMBOLS = [
  'RELIANCE', 'TCS', 'HDFCBANK', 'INFY', 'ICICIBANK', 'HINDUNILVR',
  'ITC', 'SBIN', 'BHARTIARTL', 'KOTAKBANK', 'LT', 'AXISBANK',
  'BAJFINANCE', 'MARUTI', 'SUNPHARMA', 'HCLTECH', 'WIPRO', 'TITAN',
  'TATAMOTORS', 'NTPC', 'ADANIENT', 'NESTLEIND',
];

function formatINR(n: number): string {
  return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

type ActiveTab = 'sizer' | 'simulator' | 'risk';

export default function TradingTools() {
  const [tab, setTab] = useState<ActiveTab>('sizer');

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-text-primary">Trading tools</h1>
        <p className="text-sm text-text-secondary mt-1">
          Position sizing, Monte Carlo simulation, and risk checks — built for Indian stocks
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {([
          { key: 'sizer' as ActiveTab, label: 'Position sizer', icon: Calculator },
          { key: 'simulator' as ActiveTab, label: 'Simulator', icon: TrendingUp },
          { key: 'risk' as ActiveTab, label: 'Risk check', icon: Shield },
        ]).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              tab === key
                ? 'bg-primary text-white'
                : 'bg-surface border border-border text-text-secondary hover:text-text-primary'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'sizer' && <PositionSizer />}
      {tab === 'simulator' && <Simulator />}
      {tab === 'risk' && <RiskChecker />}
    </div>
  );
}


function PositionSizer() {
  const [symbol, setSymbol] = useState('RELIANCE');
  const [entry, setEntry] = useState('');
  const [stop, setStop] = useState('');
  const [target, setTarget] = useState('');
  const [budget, setBudget] = useState('100000');
  const [maxLoss, setMaxLoss] = useState('2000');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const data = await fetchPositionSize({
        symbol, entry: +entry, stop: +stop, target: +target,
        budget: +budget, max_loss_per_trade: +maxLoss,
      });
      setResult(data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to calculate. Check inputs.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div className="bg-surface rounded-xl border border-border p-4 sm:p-5">
        <h2 className="text-lg font-semibold text-text-primary mb-4 flex items-center gap-2">
          <Calculator className="w-5 h-5 text-primary" />
          Position sizer
        </h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Stock</label>
            <select
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="w-full px-3 py-2 bg-bg border border-border rounded-lg text-sm text-text-primary"
            >
              {TOP_SYMBOLS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Entry ₹</label>
              <input type="number" step="0.01" required value={entry} onChange={e => setEntry(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border rounded-lg text-sm" placeholder="1260" />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Stop ₹</label>
              <input type="number" step="0.01" required value={stop} onChange={e => setStop(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border rounded-lg text-sm" placeholder="1240" />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Target ₹</label>
              <input type="number" step="0.01" required value={target} onChange={e => setTarget(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border rounded-lg text-sm" placeholder="1280" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Budget ₹</label>
              <input type="number" required value={budget} onChange={e => setBudget(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Max loss/trade ₹</label>
              <input type="number" required value={maxLoss} onChange={e => setMaxLoss(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border rounded-lg text-sm" />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calculator className="w-4 h-4" />}
            Calculate position
          </button>
        </form>
        {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
      </div>

      <div className="bg-surface rounded-xl border border-border p-4 sm:p-5">
        {!result && !loading && (
          <div className="h-full flex items-center justify-center text-text-muted text-sm">
            <div className="text-center">
              <Calculator className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p>Enter trade details and click calculate</p>
              <p className="text-xs mt-1">Tells you how many shares to buy for your budget and risk limits</p>
            </div>
          </div>
        )}
        {loading && (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        )}
        {result && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-text-primary">{result.symbol}</h3>
              <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                result.verdict === 'SIZED' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
              }`}>
                {result.verdict === 'SIZED' ? `${result.quantity} shares` : 'Cannot size'}
              </span>
            </div>
            {result.verdict === 'SIZED' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <MetricCard label="Total cost" value={formatINR(result.total_cost)} />
                  <MetricCard label="Max loss" value={formatINR(result.max_loss)} accent="red" />
                  <MetricCard label="Max gain" value={formatINR(result.max_gain)} accent="green" />
                  <MetricCard label="Reward:risk" value={`${result.reward_risk}x`} />
                </div>
                <div className="text-xs text-text-secondary space-y-1 border-t border-border pt-3">
                  <p className="font-medium text-text-primary">Limit breakdown</p>
                  {result.limits.map((l: any, i: number) => (
                    <div key={i} className="flex justify-between">
                      <span className={l.name === result.bound_by ? 'text-primary font-medium' : ''}>
                        {l.name === result.bound_by ? '→ ' : ''}{l.name}
                      </span>
                      <span>{l.shares} shares</span>
                    </div>
                  ))}
                  <p className="text-primary text-xs mt-1">Bound by: {result.bound_by}</p>
                </div>
                {result.current_price && (
                  <p className="text-xs text-text-muted">
                    Live price: {formatINR(result.current_price)} (delayed ~15 min)
                  </p>
                )}
              </>
            )}
            {result.verdict === 'CANNOT_SIZE' && (
              <p className="text-sm text-red-600">{result.reason}</p>
            )}
            <p className="text-[10px] text-text-muted leading-tight">{result.disclaimer}</p>
          </div>
        )}
      </div>
    </div>
  );
}


function Simulator() {
  const [symbol, setSymbol] = useState('RELIANCE');
  const [entry, setEntry] = useState('');
  const [stop, setStop] = useState('');
  const [target, setTarget] = useState('');
  const [replays, setReplays] = useState('10000');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [showHistory, setShowHistory] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const data = await fetchSimulation({
        symbol, entry: +entry, stop: +stop, target: +target,
        replays: +replays,
      });
      setResult(data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Simulation failed. Check inputs and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-surface rounded-xl border border-border p-4 sm:p-5">
        <h2 className="text-lg font-semibold text-text-primary mb-1 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-primary" />
          Monte Carlo simulator
        </h2>
        <p className="text-xs text-text-secondary mb-4">
          Replays your trade plan through thousands of scenarios built from real 5-minute price bars (60 days).
          Shows probability of hitting target vs stop.
        </p>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Stock</label>
              <select value={symbol} onChange={e => setSymbol(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border rounded-lg text-sm text-text-primary">
                {TOP_SYMBOLS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Entry ₹</label>
              <input type="number" step="0.01" required value={entry} onChange={e => setEntry(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border rounded-lg text-sm" placeholder="1260" />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Stop ₹</label>
              <input type="number" step="0.01" required value={stop} onChange={e => setStop(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border rounded-lg text-sm" placeholder="1240" />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Target ₹</label>
              <input type="number" step="0.01" required value={target} onChange={e => setTarget(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border rounded-lg text-sm" placeholder="1280" />
            </div>
          </div>
          <div className="flex gap-3 items-end">
            <div className="flex-1">
              <label className="block text-xs font-medium text-text-secondary mb-1">Simulations</label>
              <select value={replays} onChange={e => setReplays(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border rounded-lg text-sm text-text-primary">
                <option value="5000">5,000 (fast)</option>
                <option value="10000">10,000 (standard)</option>
                <option value="25000">25,000 (thorough)</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 flex items-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <TrendingUp className="w-4 h-4" />}
              {loading ? 'Running...' : 'Simulate'}
            </button>
          </div>
        </form>
        {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
      </div>

      {loading && (
        <div className="bg-surface rounded-xl border border-border p-8 text-center">
          <Loader2 className="w-10 h-10 animate-spin text-primary mx-auto mb-3" />
          <p className="text-sm text-text-secondary">Running {(+replays).toLocaleString()} simulations...</p>
          <p className="text-xs text-text-muted mt-1">This takes 10–20 seconds for Indian stocks</p>
        </div>
      )}

      {result && (
        <>
          {/* Verdict */}
          <div className={`rounded-xl border p-4 sm:p-5 ${
            result.verdict === 'Favourable' ? 'bg-green-50 border-green-200' :
            result.verdict === 'Unfavourable' ? 'bg-red-50 border-red-200' :
            'bg-yellow-50 border-yellow-200'
          }`}>
            <div className="flex items-start gap-3">
              <div className={`p-2 rounded-lg ${
                result.verdict === 'Favourable' ? 'bg-green-100' :
                result.verdict === 'Unfavourable' ? 'bg-red-100' : 'bg-yellow-100'
              }`}>
                {result.verdict === 'Favourable' ? <CheckCircle2 className="w-5 h-5 text-green-600" /> :
                 result.verdict === 'Unfavourable' ? <XCircle className="w-5 h-5 text-red-600" /> :
                 <AlertTriangle className="w-5 h-5 text-yellow-600" />}
              </div>
              <div>
                <h3 className={`font-semibold ${
                  result.verdict === 'Favourable' ? 'text-green-800' :
                  result.verdict === 'Unfavourable' ? 'text-red-800' : 'text-yellow-800'
                }`}>{result.verdict} — {result.symbol}</h3>
                <p className={`text-sm mt-0.5 ${
                  result.verdict === 'Favourable' ? 'text-green-700' :
                  result.verdict === 'Unfavourable' ? 'text-red-700' : 'text-yellow-700'
                }`}>{result.verdict_detail}</p>
              </div>
            </div>
          </div>

          {/* Key metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <MetricCard
              label="Hit target first"
              value={`${(result.simulation.p_target * 100).toFixed(1)}%`}
              accent="green"
              sub={`${Math.round(result.simulation.p_target * result.simulation.replays).toLocaleString()} of ${result.simulation.replays.toLocaleString()}`}
            />
            <MetricCard
              label="Hit stop first"
              value={`${(result.simulation.p_stop * 100).toFixed(1)}%`}
              accent="red"
              sub={`${Math.round(result.simulation.p_stop * result.simulation.replays).toLocaleString()} of ${result.simulation.replays.toLocaleString()}`}
            />
            <MetricCard
              label="Neither (expires)"
              value={`${(result.simulation.p_neither * 100).toFixed(1)}%`}
              sub="Closed at session end"
            />
            <MetricCard
              label="Closed green"
              value={`${(result.simulation.p_green * 100).toFixed(1)}%`}
              accent="green"
              sub={`Avg R: ${result.simulation.avg_R}`}
            />
          </div>

          {/* Probability bar */}
          <div className="bg-surface rounded-xl border border-border p-4">
            <p className="text-sm font-medium text-text-primary mb-2">Outcome probability</p>
            <div className="flex h-8 rounded-lg overflow-hidden gap-0.5">
              <div className="bg-green-500 transition-all" style={{ width: `${result.simulation.p_target * 100}%` }} />
              <div className="bg-red-500 transition-all" style={{ width: `${result.simulation.p_stop * 100}%` }} />
              <div className="bg-gray-200 transition-all" style={{ width: `${result.simulation.p_neither * 100}%` }} />
            </div>
            <div className="flex gap-4 mt-2 text-xs text-text-secondary">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-green-500" /> Target {(result.simulation.p_target * 100).toFixed(1)}%</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-red-500" /> Stop {(result.simulation.p_stop * 100).toFixed(1)}%</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-gray-200" /> Neither {(result.simulation.p_neither * 100).toFixed(1)}%</span>
            </div>
          </div>

          {/* Price distribution */}
          <div className="bg-surface rounded-xl border border-border p-4">
            <p className="text-sm font-medium text-text-primary mb-2">Closing price distribution</p>
            <div className="grid grid-cols-3 gap-3 mb-3">
              <div className="text-center">
                <p className="text-xs text-text-muted">5th percentile</p>
                <p className="text-sm font-semibold text-red-600">{formatINR(result.simulation.p5_close)}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-text-muted">Median</p>
                <p className="text-sm font-semibold text-text-primary">{formatINR(result.simulation.median_close)}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-text-muted">95th percentile</p>
                <p className="text-sm font-semibold text-green-600">{formatINR(result.simulation.p95_close)}</p>
              </div>
            </div>
            <div className="flex items-end gap-px h-16">
              {result.simulation.hist.bins.map((count: number, i: number) => {
                const max = Math.max(...result.simulation.hist.bins);
                const h = max > 0 ? (count / max) * 100 : 0;
                return (
                  <div key={i} className="flex-1 bg-primary/30 rounded-t-sm"
                    style={{ height: `${h}%`, minHeight: count > 0 ? '2px' : '0' }} />
                );
              })}
            </div>
            <div className="flex justify-between text-[10px] text-text-muted mt-1">
              <span>{formatINR(result.simulation.hist.lo)}</span>
              <span>{formatINR(result.simulation.hist.hi)}</span>
            </div>
          </div>

          {/* Confidence bands */}
          {result.simulation.bands && result.simulation.bands.length > 0 && (
            <div className="bg-surface rounded-xl border border-border p-4">
              <p className="text-sm font-medium text-text-primary mb-2">Price projection bands (5th–95th percentile)</p>
              <div className="flex items-center gap-2 text-xs text-text-secondary mb-3">
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-primary/10" /> 5–95%</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-primary/30" /> 25–75%</span>
                <span className="flex items-center gap-1"><span className="w-6 h-0.5 bg-primary" /> Median</span>
                <span className="flex items-center gap-1"><span className="w-6 h-0.5 bg-green-500 border-dashed border-t" /> Target</span>
                <span className="flex items-center gap-1"><span className="w-6 h-0.5 bg-red-500" /> Stop</span>
              </div>
              <BandChart
                bands={result.simulation.bands}
                entry={result.plan.entry}
                stop={result.plan.stop}
                target={result.plan.target}
                times={result.band_times}
              />
            </div>
          )}

          {/* Historical trades */}
          {result.history && result.history.triggered > 0 && (
            <div className="bg-surface rounded-xl border border-border p-4">
              <button
                onClick={() => setShowHistory(!showHistory)}
                className="w-full flex items-center justify-between text-sm font-medium text-text-primary"
              >
                <span>Historical replay ({result.history.triggered} trades from {result.data.sessions_used} sessions)</span>
                {showHistory ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showHistory && (
                <div className="mt-3 space-y-2">
                  <div className="grid grid-cols-4 gap-2 text-xs text-text-muted">
                    <span>Target: {result.history.target}</span>
                    <span>Stop: {result.history.stop}</span>
                    <span>Close: {result.history.close}</span>
                    <span>Avg R: {result.history.avg_R}</span>
                  </div>
                  <div className="max-h-60 overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-text-muted border-b border-border">
                          <th className="text-left py-1.5 font-medium">Date</th>
                          <th className="text-right py-1.5 font-medium">Entry</th>
                          <th className="text-right py-1.5 font-medium">Outcome</th>
                          <th className="text-right py-1.5 font-medium">R</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.history.trades.map((t: any, i: number) => (
                          <tr key={i} className="border-b border-border/50">
                            <td className="py-1.5 text-text-secondary">{t.date}</td>
                            <td className="py-1.5 text-right">{formatINR(t.entry)}</td>
                            <td className={`py-1.5 text-right font-medium ${
                              t.outcome === 'target' ? 'text-green-600' : t.outcome === 'stop' ? 'text-red-600' : 'text-text-muted'
                            }`}>{t.outcome}</td>
                            <td className={`py-1.5 text-right ${t.R > 0 ? 'text-green-600' : t.R < 0 ? 'text-red-600' : ''}`}>
                              {t.R > 0 ? '+' : ''}{t.R}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Warnings */}
          {result.warnings && result.warnings.length > 0 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
              {result.warnings.map((w: string, i: number) => (
                <p key={i} className="text-xs text-yellow-700 flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" /> {w}
                </p>
              ))}
            </div>
          )}

          {/* Info */}
          <div className="bg-surface rounded-xl border border-border p-4">
            <div className="flex items-start gap-2 text-xs text-text-muted">
              <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
              <div>
                <p>{result.disclaimer}</p>
                <p className="mt-1">Market: {result.market} | Session: {result.session} | Data: {result.data_type} | Sessions: {result.data.sessions_used} ({result.data.date_range})</p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}


function RiskChecker() {
  const [symbol, setSymbol] = useState('RELIANCE');
  const [entry, setEntry] = useState('');
  const [stop, setStop] = useState('');
  const [target, setTarget] = useState('');
  const [quantity, setQuantity] = useState('');
  const [budget, setBudget] = useState('100000');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const data = await fetchRiskCheck({
        symbol, entry: +entry, stop: +stop, target: +target,
        quantity: +quantity, budget: +budget,
      });
      setResult(data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Risk check failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div className="bg-surface rounded-xl border border-border p-4 sm:p-5">
        <h2 className="text-lg font-semibold text-text-primary mb-4 flex items-center gap-2">
          <Shield className="w-5 h-5 text-primary" />
          Risk checker
        </h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Stock</label>
              <select value={symbol} onChange={e => setSymbol(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border rounded-lg text-sm text-text-primary">
                {TOP_SYMBOLS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Quantity</label>
              <input type="number" required value={quantity} onChange={e => setQuantity(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border rounded-lg text-sm" placeholder="10" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Entry ₹</label>
              <input type="number" step="0.01" required value={entry} onChange={e => setEntry(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Stop ₹</label>
              <input type="number" step="0.01" required value={stop} onChange={e => setStop(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Target ₹</label>
              <input type="number" step="0.01" required value={target} onChange={e => setTarget(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border rounded-lg text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Budget ₹</label>
            <input type="number" required value={budget} onChange={e => setBudget(e.target.value)}
              className="w-full px-3 py-2 bg-bg border border-border rounded-lg text-sm" />
          </div>
          <button type="submit" disabled={loading}
            className="w-full py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
            Run risk check
          </button>
        </form>
        {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
      </div>

      <div className="bg-surface rounded-xl border border-border p-4 sm:p-5">
        {!result && !loading && (
          <div className="h-full flex items-center justify-center text-text-muted text-sm">
            <div className="text-center">
              <Shield className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p>Validates your trade against safety limits</p>
              <p className="text-xs mt-1">Checks position size, daily loss, reward:risk, and more</p>
            </div>
          </div>
        )}
        {loading && (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        )}
        {result && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-text-primary">{result.symbol}</h3>
              <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                result.verdict === 'PASS' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
              }`}>
                {result.verdict === 'PASS' ? `${result.passed}/${result.checks.length} passed` : `${result.failed} blocked`}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <MetricCard label="Total cost" value={formatINR(result.total_cost)} />
              <MetricCard label="Total risk" value={formatINR(result.total_risk)} accent="red" />
              <MetricCard label="Max gain" value={formatINR(result.max_gain)} accent="green" />
              <MetricCard label="Reward:risk" value={`${result.reward_risk}x`} />
            </div>

            <div className="space-y-2">
              {result.checks.map((check: any, i: number) => (
                <div key={i} className={`flex items-start gap-2 p-2.5 rounded-lg text-xs ${
                  check.pass ? 'bg-green-50' : 'bg-red-50'
                }`}>
                  {check.pass ?
                    <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" /> :
                    <XCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />}
                  <div>
                    <p className={`font-medium ${check.pass ? 'text-green-700' : 'text-red-700'}`}>{check.name}</p>
                    <p className={check.pass ? 'text-green-600' : 'text-red-600'}>{check.detail}</p>
                  </div>
                </div>
              ))}
            </div>

            <p className="text-[10px] text-text-muted leading-tight">{result.disclaimer}</p>
          </div>
        )}
      </div>
    </div>
  );
}


function MetricCard({ label, value, accent, sub }: { label: string; value: string; accent?: string; sub?: string }) {
  return (
    <div className="bg-bg/50 rounded-lg p-3">
      <p className="text-[11px] text-text-muted">{label}</p>
      <p className={`text-lg font-semibold ${
        accent === 'green' ? 'text-green-600' : accent === 'red' ? 'text-red-600' : 'text-text-primary'
      }`}>{value}</p>
      {sub && <p className="text-[10px] text-text-muted mt-0.5">{sub}</p>}
    </div>
  );
}


function BandChart({ bands, entry, stop, target, times }: {
  bands: number[][]; entry: number; stop: number; target: number; times: string[];
}) {
  if (!bands.length) return null;
  const allVals = bands.flat().concat([entry, stop, target]);
  const minY = Math.min(...allVals) * 0.998;
  const maxY = Math.max(...allVals) * 1.002;
  const range = maxY - minY;
  const W = 640;
  const H = 200;
  const pad = { l: 50, r: 10, t: 10, b: 25 };
  const cW = W - pad.l - pad.r;
  const cH = H - pad.t - pad.b;

  const x = (i: number) => pad.l + (i / (bands.length - 1)) * cW;
  const y = (v: number) => pad.t + (1 - (v - minY) / range) * cH;

  const outerPath = bands.map((b, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(b[4])}`).join(' ')
    + bands.slice().reverse().map((b, i) => `L${x(bands.length - 1 - i)},${y(b[0])}`).join(' ') + ' Z';
  const innerPath = bands.map((b, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(b[3])}`).join(' ')
    + bands.slice().reverse().map((b, i) => `L${x(bands.length - 1 - i)},${y(b[1])}`).join(' ') + ' Z';
  const medianLine = bands.map((b, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(b[2])}`).join(' ');

  const ticks = [0, Math.floor(bands.length * 0.25), Math.floor(bands.length * 0.5), Math.floor(bands.length * 0.75), bands.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ maxHeight: 220 }}>
      {/* Bands */}
      <path d={outerPath} fill="rgb(99, 102, 241)" opacity="0.08" />
      <path d={innerPath} fill="rgb(99, 102, 241)" opacity="0.18" />
      <path d={medianLine} fill="none" stroke="rgb(99, 102, 241)" strokeWidth="2" />

      {/* Reference lines */}
      <line x1={pad.l} x2={W - pad.r} y1={y(target)} y2={y(target)} stroke="rgb(34, 197, 94)" strokeWidth="1" strokeDasharray="4 3" />
      <line x1={pad.l} x2={W - pad.r} y1={y(stop)} y2={y(stop)} stroke="rgb(239, 68, 68)" strokeWidth="1" strokeDasharray="4 3" />
      <line x1={pad.l} x2={W - pad.r} y1={y(entry)} y2={y(entry)} stroke="rgb(107, 114, 128)" strokeWidth="0.5" strokeDasharray="2 2" />

      {/* Labels */}
      <text x={pad.l - 4} y={y(target) + 3} textAnchor="end" fontSize="9" fill="rgb(34, 197, 94)">T {target.toFixed(0)}</text>
      <text x={pad.l - 4} y={y(stop) + 3} textAnchor="end" fontSize="9" fill="rgb(239, 68, 68)">S {stop.toFixed(0)}</text>
      <text x={pad.l - 4} y={y(entry) + 3} textAnchor="end" fontSize="9" fill="rgb(107, 114, 128)">E {entry.toFixed(0)}</text>

      {/* Time axis */}
      {ticks.map(i => (
        <text key={i} x={x(i)} y={H - 4} textAnchor="middle" fontSize="9" fill="rgb(156, 163, 175)">
          {times[i] || ''}
        </text>
      ))}
    </svg>
  );
}
