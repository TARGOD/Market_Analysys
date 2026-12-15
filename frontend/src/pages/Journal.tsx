import { useState } from 'react';
import { BookOpen, Plus, Trash2, AlertTriangle, TrendingUp, TrendingDown, Award } from 'lucide-react';

interface Trade {
  id: string;
  date: string;
  symbol: string;
  direction: 'BUY' | 'SELL';
  entryPrice: number;
  exitPrice: number;
  qty: number;
  notes: string;
}

function loadTrades(): Trade[] {
  try { return JSON.parse(localStorage.getItem('sp_journal') || '[]'); } catch { return []; }
}
function saveTrades(t: Trade[]) { localStorage.setItem('sp_journal', JSON.stringify(t)); }

const STT_RATE = 0.001;
const BROKERAGE = 20;
const GST_RATE = 0.18;
const SEBI_RATE = 0.000001;
const STAMP_RATE = 0.00015;

function calcCharges(entryPrice: number, exitPrice: number, qty: number) {
  const turnover = (entryPrice + exitPrice) * qty;
  const stt = exitPrice * qty * STT_RATE;
  const brokerage = Math.min(BROKERAGE * 2, turnover * 0.0003);
  const gst = brokerage * GST_RATE;
  const sebi = turnover * SEBI_RATE;
  const stamp = entryPrice * qty * STAMP_RATE;
  return { stt: Math.round(stt * 100) / 100, brokerage: Math.round(brokerage * 100) / 100, gst: Math.round(gst * 100) / 100, sebi: Math.round(sebi * 100) / 100, stamp: Math.round(stamp * 100) / 100, total: Math.round((stt + brokerage + gst + sebi + stamp) * 100) / 100 };
}

export default function Journal() {
  const [trades, setTrades] = useState<Trade[]>(loadTrades);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ date: new Date().toISOString().split('T')[0], symbol: '', direction: 'BUY' as 'BUY' | 'SELL', entryPrice: '', exitPrice: '', qty: '', notes: '' });

  const addTrade = () => {
    if (!form.symbol || !form.entryPrice || !form.exitPrice || !form.qty) return;
    const trade: Trade = { id: Date.now().toString(), date: form.date, symbol: form.symbol.toUpperCase().trim(), direction: form.direction, entryPrice: Number(form.entryPrice), exitPrice: Number(form.exitPrice), qty: Number(form.qty), notes: form.notes };
    const updated = [trade, ...trades];
    setTrades(updated);
    saveTrades(updated);
    setForm({ date: new Date().toISOString().split('T')[0], symbol: '', direction: 'BUY', entryPrice: '', exitPrice: '', qty: '', notes: '' });
    setShowForm(false);
  };

  const removeTrade = (id: string) => {
    const updated = trades.filter(t => t.id !== id);
    setTrades(updated);
    saveTrades(updated);
  };

  const totalPnL = trades.reduce((s, t) => {
    const raw = (t.exitPrice - t.entryPrice) * t.qty * (t.direction === 'SELL' ? -1 : 1);
    const charges = calcCharges(t.entryPrice, t.exitPrice, t.qty).total;
    return s + raw - charges;
  }, 0);

  const wins = trades.filter(t => {
    const raw = (t.exitPrice - t.entryPrice) * t.qty * (t.direction === 'SELL' ? -1 : 1);
    return raw > 0;
  }).length;
  const winRate = trades.length > 0 ? (wins / trades.length) * 100 : 0;

  const totalCharges = trades.reduce((s, t) => s + calcCharges(t.entryPrice, t.exitPrice, t.qty).total, 0);

  const formatINR = (v: number) => {
    const abs = Math.abs(v);
    const str = abs >= 100_000 ? (abs / 100_000).toFixed(2) + 'L' : abs >= 1000 ? (abs / 1000).toFixed(1) + 'K' : abs.toFixed(0);
    return (v < 0 ? '-₹' : '₹') + str;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-text-primary flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" /> Trade Journal
          </h1>
          <p className="text-xs text-text-muted mt-0.5">Log trades, track P&L with real charges (STT, brokerage, GST)</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="flex items-center gap-1.5 bg-primary text-white px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-primary-dark transition-colors">
          <Plus className="w-3.5 h-3.5" /> Log trade
        </button>
      </div>

      {/* Stats */}
      {trades.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className={`rounded-xl border border-border p-3 ${totalPnL >= 0 ? 'bg-green/5' : 'bg-red/5'}`}>
            <span className="text-[10px] text-text-muted block mb-1">Net P&L (after charges)</span>
            <span className={`text-lg font-bold ${totalPnL >= 0 ? 'text-green' : 'text-red'}`}>{formatINR(totalPnL)}</span>
          </div>
          <div className="bg-surface rounded-xl border border-border p-3">
            <span className="text-[10px] text-text-muted block mb-1">Win rate</span>
            <span className={`text-lg font-bold ${winRate >= 50 ? 'text-green' : 'text-red'}`}>{winRate.toFixed(0)}%</span>
            <span className="text-[10px] text-text-muted ml-1">{wins}/{trades.length}</span>
          </div>
          <div className="bg-surface rounded-xl border border-border p-3">
            <span className="text-[10px] text-text-muted block mb-1">Total trades</span>
            <span className="text-lg font-bold text-text-primary">{trades.length}</span>
          </div>
          <div className="bg-red/5 rounded-xl border border-border p-3">
            <span className="text-[10px] text-text-muted block mb-1">Total charges paid</span>
            <span className="text-lg font-bold text-red">{formatINR(totalCharges)}</span>
          </div>
        </div>
      )}

      {/* Add trade form */}
      {showForm && (
        <div className="bg-surface border border-border rounded-xl p-4">
          <h3 className="text-sm font-semibold text-text-primary mb-3">Log a trade</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[10px] text-text-muted block mb-1">Date</label>
              <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className="w-full border border-border rounded-lg px-2.5 py-1.5 text-xs bg-bg text-text-primary" />
            </div>
            <div>
              <label className="text-[10px] text-text-muted block mb-1">Symbol</label>
              <input type="text" value={form.symbol} onChange={e => setForm({ ...form, symbol: e.target.value })} placeholder="RELIANCE" className="w-full border border-border rounded-lg px-2.5 py-1.5 text-xs bg-bg text-text-primary" />
            </div>
            <div>
              <label className="text-[10px] text-text-muted block mb-1">Direction</label>
              <select value={form.direction} onChange={e => setForm({ ...form, direction: e.target.value as 'BUY' | 'SELL' })} className="w-full border border-border rounded-lg px-2.5 py-1.5 text-xs bg-bg text-text-primary">
                <option value="BUY">BUY (Long)</option>
                <option value="SELL">SELL (Short)</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] text-text-muted block mb-1">Qty</label>
              <input type="number" value={form.qty} onChange={e => setForm({ ...form, qty: e.target.value })} placeholder="10" className="w-full border border-border rounded-lg px-2.5 py-1.5 text-xs bg-bg text-text-primary" />
            </div>
            <div>
              <label className="text-[10px] text-text-muted block mb-1">Entry price (₹)</label>
              <input type="number" value={form.entryPrice} onChange={e => setForm({ ...form, entryPrice: e.target.value })} placeholder="2500" className="w-full border border-border rounded-lg px-2.5 py-1.5 text-xs bg-bg text-text-primary" />
            </div>
            <div>
              <label className="text-[10px] text-text-muted block mb-1">Exit price (₹)</label>
              <input type="number" value={form.exitPrice} onChange={e => setForm({ ...form, exitPrice: e.target.value })} placeholder="2550" className="w-full border border-border rounded-lg px-2.5 py-1.5 text-xs bg-bg text-text-primary" />
            </div>
            <div className="col-span-2">
              <label className="text-[10px] text-text-muted block mb-1">Notes (optional)</label>
              <input type="text" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Breakout trade, RSI above 70..." className="w-full border border-border rounded-lg px-2.5 py-1.5 text-xs bg-bg text-text-primary" />
            </div>
          </div>
          <div className="flex gap-2 mt-3">
            <button onClick={addTrade} className="bg-primary text-white px-4 py-1.5 rounded-lg text-xs font-medium hover:bg-primary-dark transition-colors">Save trade</button>
            <button onClick={() => setShowForm(false)} className="text-xs text-text-muted hover:text-text-primary">Cancel</button>
          </div>
        </div>
      )}

      {/* Trade list */}
      {trades.length > 0 ? (
        <div className="space-y-2">
          {trades.map(t => {
            const rawPnL = (t.exitPrice - t.entryPrice) * t.qty * (t.direction === 'SELL' ? -1 : 1);
            const charges = calcCharges(t.entryPrice, t.exitPrice, t.qty);
            const netPnL = rawPnL - charges.total;
            const pct = ((t.exitPrice - t.entryPrice) / t.entryPrice) * 100 * (t.direction === 'SELL' ? -1 : 1);
            const isWin = netPnL > 0;

            return (
              <div key={t.id} className={`bg-surface border rounded-xl p-3 sm:p-4 ${isWin ? 'border-green/20' : 'border-red/20'} hover:shadow-sm transition-shadow`}>
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${isWin ? 'bg-green/10' : 'bg-red/10'}`}>
                      {isWin ? <TrendingUp className="w-4 h-4 text-green" /> : <TrendingDown className="w-4 h-4 text-red" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-text-primary text-sm">{t.symbol}</span>
                        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${t.direction === 'BUY' ? 'bg-green/10 text-green' : 'bg-red/10 text-red'}`}>{t.direction}</span>
                      </div>
                      <span className="text-[10px] text-text-muted">{new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right text-xs">
                      <div className="text-text-muted">₹{t.entryPrice} → ₹{t.exitPrice}</div>
                      <div className="text-text-muted">×{t.qty} shares</div>
                    </div>
                    <div className="text-right">
                      <div className={`text-sm font-bold ${isWin ? 'text-green' : 'text-red'}`}>
                        {netPnL > 0 ? '+' : ''}{formatINR(netPnL)}
                      </div>
                      <div className={`text-[10px] ${isWin ? 'text-green' : 'text-red'}`}>
                        {pct > 0 ? '+' : ''}{pct.toFixed(2)}%
                      </div>
                    </div>
                    <button onClick={() => removeTrade(t.id)} className="text-text-muted hover:text-red">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {t.notes && <p className="text-[10px] text-text-muted mt-2 pl-12">📝 {t.notes}</p>}
                <div className="flex gap-3 mt-2 pl-12 text-[9px] text-text-muted">
                  <span>STT: ₹{charges.stt}</span>
                  <span>Brokerage: ₹{charges.brokerage}</span>
                  <span>GST: ₹{charges.gst}</span>
                  <span>Total charges: ₹{charges.total}</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : !showForm && (
        <div className="text-center py-16 bg-surface border border-border rounded-xl">
          <Award className="w-12 h-12 text-text-muted mx-auto mb-3 opacity-30" />
          <h3 className="text-sm font-semibold text-text-primary mb-1">Start your trading journal</h3>
          <p className="text-xs text-text-muted">Log your trades to track P&L, win rate, and charges. All data stays in your browser.</p>
        </div>
      )}

      <div className="flex items-start gap-2 bg-amber/5 border border-amber/20 rounded-lg p-2.5 text-[10px] text-text-secondary">
        <AlertTriangle className="w-3.5 h-3.5 text-amber shrink-0 mt-0.5" />
        <p>Charges are approximate: STT 0.1% sell-side, flat ₹20 brokerage, 18% GST. Actual charges depend on your broker. All data stored locally.</p>
      </div>
    </div>
  );
}
