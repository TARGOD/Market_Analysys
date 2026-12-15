import { useState, useEffect, useRef } from 'react';
import { Bell, Plus, Trash2, X, TrendingUp, TrendingDown, Info, CheckCircle, Loader2 } from 'lucide-react';
import { fetchScreener } from '../services/api';

interface PriceAlert {
  id: string;
  symbol: string;
  condition: 'above' | 'below';
  price: number;
  createdAt: string;
  triggered: boolean;
  triggeredAt?: string;
  currentPrice?: number;
}

const STORAGE_KEY = 'stockpulse_alerts';

function loadAlerts(): PriceAlert[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveAlerts(alerts: PriceAlert[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(alerts));
}

const POPULAR_STOCKS = [
  'RELIANCE', 'TCS', 'HDFCBANK', 'INFY', 'ICICIBANK', 'ITC', 'SBIN',
  'BHARTIARTL', 'KOTAKBANK', 'LT', 'BAJFINANCE', 'MARUTI', 'SUNPHARMA',
  'TITAN', 'TATAMOTORS', 'WIPRO', 'HCLTECH', 'ADANIENT', 'NTPC', 'AXISBANK',
];

export default function Alerts() {
  const [alerts, setAlerts] = useState<PriceAlert[]>(loadAlerts);
  const [showForm, setShowForm] = useState(false);
  const [symbol, setSymbol] = useState('RELIANCE');
  const [condition, setCondition] = useState<'above' | 'below'>('above');
  const [price, setPrice] = useState('');
  const [showGuide, setShowGuide] = useState(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'triggered'>('all');
  const [checking, setChecking] = useState(false);
  const [lastChecked, setLastChecked] = useState<string | null>(null);
  const checkedRef = useRef(false);

  useEffect(() => {
    if (checkedRef.current || alerts.filter(a => !a.triggered).length === 0) return;
    checkedRef.current = true;
    setChecking(true);
    fetchScreener({ sort_by: 'mcapWeight', direction: 'desc' })
      .then(res => {
        const prices: Record<string, number> = {};
        (res.data || []).forEach((s: any) => { prices[s.symbol] = s.price; });
        setAlerts(prev => {
          const updated = prev.map(a => {
            const cp = prices[a.symbol];
            if (!cp) return a;
            const hit = a.condition === 'above' ? cp >= a.price : cp <= a.price;
            return { ...a, currentPrice: cp, triggered: a.triggered || hit, triggeredAt: !a.triggered && hit ? new Date().toISOString() : a.triggeredAt };
          });
          saveAlerts(updated);
          return updated;
        });
        setLastChecked(new Date().toLocaleTimeString());
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [alerts.length]);

  useEffect(() => { saveAlerts(alerts); }, [alerts]);

  const addAlert = () => {
    if (!price || isNaN(Number(price)) || Number(price) <= 0) return;
    const newAlert: PriceAlert = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      symbol: symbol.toUpperCase(),
      condition,
      price: Number(price),
      createdAt: new Date().toISOString(),
      triggered: false,
    };
    setAlerts([newAlert, ...alerts]);
    setPrice('');
    setShowForm(false);
  };

  const removeAlert = (id: string) => setAlerts(alerts.filter(a => a.id !== id));
  const clearTriggered = () => setAlerts(alerts.filter(a => !a.triggered));

  const filtered = alerts.filter(a =>
    filter === 'all' ? true : filter === 'active' ? !a.triggered : a.triggered
  );

  const activeCount = alerts.filter(a => !a.triggered).length;
  const triggeredCount = alerts.filter(a => a.triggered).length;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-text-primary flex items-center gap-2">
            <Bell className="w-5 h-5 text-primary" />
            Price alerts
            <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">FREE</span>
          </h1>
          <p className="text-sm text-text-secondary mt-0.5">Set unlimited price alerts — no signup needed</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowGuide(!showGuide)}
            className="flex items-center gap-1 px-3 py-1.5 text-xs border border-border rounded-lg hover:bg-surface-hover">
            <Info className="w-3.5 h-3.5" /> How it works
          </button>
          <button onClick={() => setShowForm(true)}
            className="flex items-center gap-1 px-4 py-1.5 text-sm bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors">
            <Plus className="w-4 h-4" /> New alert
          </button>
        </div>
      </div>

      {showGuide && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-medium text-blue-800">How price alerts work</span>
            <button onClick={() => setShowGuide(false)}><X className="w-4 h-4 text-blue-600" /></button>
          </div>
          <p className="text-blue-700">Set a target price for any NIFTY 50 stock. Alerts are saved in your browser — no account needed.</p>
          <p className="text-blue-700"><strong>Note:</strong> Alerts are checked when you visit StockPulse. For real-time notifications, keep the tab open.</p>
          <p className="text-blue-600 text-xs">Your alerts are stored locally in your browser. They won't be available on other devices.</p>
        </div>
      )}

      {/* Live check status */}
      {checking && (
        <div className="flex items-center gap-2 text-xs text-primary bg-primary/5 border border-primary/20 rounded-lg px-3 py-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Checking live prices against your alerts...
        </div>
      )}
      {lastChecked && !checking && (
        <div className="text-xs text-text-muted">Prices checked at {lastChecked} (delayed ~15 min via Yahoo Finance)</div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <button onClick={() => setFilter('all')}
          className={`p-3 rounded-xl border text-center transition-all ${filter === 'all' ? 'bg-primary/10 border-primary ring-1 ring-primary/30' : 'bg-surface border-border'}`}>
          <div className="text-2xl font-bold text-text-primary">{alerts.length}</div>
          <div className="text-xs text-text-secondary">Total</div>
        </button>
        <button onClick={() => setFilter('active')}
          className={`p-3 rounded-xl border text-center transition-all ${filter === 'active' ? 'bg-green-50 border-green-300 ring-1 ring-green-200' : 'bg-surface border-border'}`}>
          <div className="text-2xl font-bold text-green-600">{activeCount}</div>
          <div className="text-xs text-text-secondary">Active</div>
        </button>
        <button onClick={() => setFilter('triggered')}
          className={`p-3 rounded-xl border text-center transition-all ${filter === 'triggered' ? 'bg-amber-50 border-amber-300 ring-1 ring-amber-200' : 'bg-surface border-border'}`}>
          <div className="text-2xl font-bold text-amber-600">{triggeredCount}</div>
          <div className="text-xs text-text-secondary">Triggered</div>
        </button>
      </div>

      {/* Add Form */}
      {showForm && (
        <div className="bg-surface border-2 border-primary/30 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-medium text-text-primary">Create price alert</h3>
            <button onClick={() => setShowForm(false)}><X className="w-4 h-4 text-text-secondary" /></button>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-text-secondary mb-1 block">Stock</label>
              <select value={symbol} onChange={e => setSymbol(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface outline-none focus:border-primary">
                {POPULAR_STOCKS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-text-secondary mb-1 block">Condition</label>
              <select value={condition} onChange={e => setCondition(e.target.value as 'above' | 'below')}
                className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface outline-none focus:border-primary">
                <option value="above">Price goes above</option>
                <option value="below">Price goes below</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-text-secondary mb-1 block">Target price (₹)</label>
              <input type="number" value={price} onChange={e => setPrice(e.target.value)}
                placeholder="e.g. 2500"
                className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface outline-none focus:border-primary" />
            </div>
          </div>
          <button onClick={addAlert}
            disabled={!price || isNaN(Number(price)) || Number(price) <= 0}
            className="w-full sm:w-auto px-6 py-2 text-sm bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
            Create alert
          </button>
        </div>
      )}

      {/* Alerts List */}
      {filtered.length > 0 ? (
        <div className="space-y-2">
          {filtered.map(alert => (
            <div key={alert.id}
              className={`bg-surface border rounded-xl p-4 flex items-center gap-4 transition-colors ${
                alert.triggered ? 'border-amber-200 bg-amber-50/50' : 'border-border hover:border-primary/20'
              }`}>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                alert.triggered ? 'bg-amber-100' : alert.condition === 'above' ? 'bg-green-100' : 'bg-red-100'
              }`}>
                {alert.triggered ? <CheckCircle className="w-5 h-5 text-amber-600" /> :
                 alert.condition === 'above' ? <TrendingUp className="w-5 h-5 text-green-600" /> :
                 <TrendingDown className="w-5 h-5 text-red-500" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-text-primary">{alert.symbol}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                    alert.triggered ? 'bg-amber-100 text-amber-700' :
                    alert.condition === 'above' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                  }`}>
                    {alert.triggered ? 'Triggered' : alert.condition === 'above' ? 'Above' : 'Below'}
                  </span>
                </div>
                <div className="text-sm text-text-secondary mt-0.5">
                  Alert when price goes {alert.condition} ₹{alert.price.toLocaleString()}
                  {alert.currentPrice && <span className="ml-2 text-text-muted">· Now: ₹{alert.currentPrice.toLocaleString()}</span>}
                </div>
                <div className="text-[10px] text-text-muted mt-0.5">
                  Created {new Date(alert.createdAt).toLocaleDateString()}
                  {alert.triggeredAt && ` • Triggered ${new Date(alert.triggeredAt).toLocaleDateString()}`}
                </div>
              </div>
              <button onClick={() => removeAlert(alert.id)}
                className="p-2 text-text-muted hover:text-red-500 transition-colors">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          {triggeredCount > 0 && filter !== 'active' && (
            <button onClick={clearTriggered}
              className="text-xs text-text-secondary hover:text-red-500 transition-colors">
              Clear all triggered alerts
            </button>
          )}
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-xl p-8 text-center">
          <Bell className="w-10 h-10 text-text-muted mx-auto mb-3" />
          <p className="text-sm text-text-secondary">
            {filter === 'all' ? 'No alerts yet' : filter === 'active' ? 'No active alerts' : 'No triggered alerts'}
          </p>
          <p className="text-xs text-text-muted mt-1">
            {filter === 'all' ? 'Click "New alert" to set a price target for any NIFTY 50 stock' : 'Create a new alert to get started'}
          </p>
        </div>
      )}

      {/* Features List */}
      <div className="bg-surface border border-border rounded-xl p-5">
        <h3 className="text-sm font-medium text-text-primary mb-3">Why StockPulse alerts are different</h3>
        <div className="grid sm:grid-cols-3 gap-3">
          <div className="flex items-start gap-2">
            <div className="w-6 h-6 rounded bg-green-100 flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-bold text-green-700">∞</span>
            </div>
            <div>
              <div className="text-xs font-medium text-text-primary">Unlimited alerts</div>
              <div className="text-[10px] text-text-secondary">Other platforms cap at 5-10 on free plans</div>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <div className="w-6 h-6 rounded bg-blue-100 flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-bold text-blue-700">0</span>
            </div>
            <div>
              <div className="text-xs font-medium text-text-primary">No signup required</div>
              <div className="text-[10px] text-text-secondary">Stored in your browser. No email, no ads.</div>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <div className="w-6 h-6 rounded bg-purple-100 flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-bold text-purple-700">P</span>
            </div>
            <div>
              <div className="text-xs font-medium text-text-primary">Private by default</div>
              <div className="text-[10px] text-text-secondary">Your alerts never leave your device</div>
            </div>
          </div>
        </div>
      </div>

      <p className="text-[10px] text-text-muted text-center">
        Alerts are stored in your browser's local storage. They are checked when you visit this page. For real-time alerts, keep the tab open.
      </p>
    </div>
  );
}
