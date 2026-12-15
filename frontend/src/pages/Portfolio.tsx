import { useState } from 'react';
import { PieChart, AlertTriangle, Plus, Trash2, TrendingDown, Shield } from 'lucide-react';

interface Holding {
  id: string;
  symbol: string;
  qty: number;
  avgPrice: number;
}

const SECTOR_MAP: Record<string, string> = {
  RELIANCE: 'Energy', ONGC: 'Energy', BPCL: 'Energy',
  TCS: 'IT', INFY: 'IT', WIPRO: 'IT', HCLTECH: 'IT', TECHM: 'IT',
  HDFCBANK: 'Banking', ICICIBANK: 'Banking', KOTAKBANK: 'Banking', AXISBANK: 'Banking', SBIN: 'Banking',
  BAJFINANCE: 'Finance', BAJAJFINSV: 'Finance', HDFCLIFE: 'Finance', SBILIFE: 'Finance',
  HINDUNILVR: 'FMCG', ITC: 'FMCG', NESTLEIND: 'FMCG', BRITANNIA: 'FMCG',
  BHARTIARTL: 'Telecom', LT: 'Infra', MARUTI: 'Auto', TATAMOTORS: 'Auto',
  SUNPHARMA: 'Pharma', DRREDDY: 'Pharma', CIPLA: 'Pharma',
  TITAN: 'Consumer', ASIANPAINT: 'Consumer',
  NTPC: 'Power', POWERGRID: 'Power',
  JSWSTEEL: 'Metals', TATASTEEL: 'Metals', HINDALCO: 'Metals',
};

const SECTOR_COLORS: Record<string, string> = {
  Energy: 'bg-amber/20 text-amber', IT: 'bg-blue-100 text-blue-700', Banking: 'bg-green/10 text-green',
  Finance: 'bg-purple-100 text-purple-700', FMCG: 'bg-orange-100 text-orange-700',
  Telecom: 'bg-cyan-100 text-cyan-700', Infra: 'bg-gray-100 text-gray-700',
  Auto: 'bg-red/10 text-red', Pharma: 'bg-teal-100 text-teal-700',
  Consumer: 'bg-pink-100 text-pink-700', Power: 'bg-yellow-100 text-yellow-700',
  Metals: 'bg-indigo-100 text-indigo-700', Other: 'bg-gray-100 text-gray-700',
};

function loadHoldings(): Holding[] {
  try {
    const saved = localStorage.getItem('sp_holdings');
    return saved ? JSON.parse(saved) : [];
  } catch { return []; }
}

function saveHoldings(h: Holding[]) {
  localStorage.setItem('sp_holdings', JSON.stringify(h));
}

export default function Portfolio() {
  const [holdings, setHoldings] = useState<Holding[]>(loadHoldings);
  const [newSymbol, setNewSymbol] = useState('');
  const [newQty, setNewQty] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [dropPct, setDropPct] = useState(5);

  const addHolding = () => {
    if (!newSymbol || !newQty || !newPrice) return;
    const updated = [...holdings, { id: Date.now().toString(), symbol: newSymbol.toUpperCase().trim(), qty: Number(newQty), avgPrice: Number(newPrice) }];
    setHoldings(updated);
    saveHoldings(updated);
    setNewSymbol(''); setNewQty(''); setNewPrice('');
  };

  const removeHolding = (id: string) => {
    const updated = holdings.filter(h => h.id !== id);
    setHoldings(updated);
    saveHoldings(updated);
  };

  const totalInvested = holdings.reduce((s, h) => s + h.qty * h.avgPrice, 0);

  const sectorBreakdown: Record<string, number> = {};
  holdings.forEach(h => {
    const sec = SECTOR_MAP[h.symbol] || 'Other';
    sectorBreakdown[sec] = (sectorBreakdown[sec] || 0) + h.qty * h.avgPrice;
  });

  const topSector = Object.entries(sectorBreakdown).sort((a, b) => b[1] - a[1])[0];
  const concentration = topSector ? ((topSector[1] / totalInvested) * 100) : 0;
  const concentrationRisk = concentration > 40 ? 'HIGH' : concentration > 25 ? 'MEDIUM' : 'LOW';

  const simulatedLoss = totalInvested * (dropPct / 100);

  const formatINR = (v: number) => {
    if (v >= 10_000_000) return '₹' + (v / 10_000_000).toFixed(2) + ' Cr';
    if (v >= 100_000) return '₹' + (v / 100_000).toFixed(2) + ' L';
    return '₹' + v.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-text-primary flex items-center gap-2">
          <PieChart className="w-5 h-5 text-primary" /> Portfolio X-Ray
        </h1>
        <p className="text-xs text-text-muted mt-0.5">Enter your holdings to see sector concentration, risk analysis, and stress test</p>
      </div>

      {/* Add holding form */}
      <div className="bg-surface border border-border rounded-xl p-3 sm:p-4">
        <h3 className="text-sm font-semibold text-text-primary mb-3">Add holding</h3>
        <div className="flex flex-wrap gap-2 items-end">
          <div>
            <label className="text-[10px] text-text-muted block mb-1">Symbol</label>
            <input type="text" value={newSymbol} onChange={e => setNewSymbol(e.target.value)} placeholder="RELIANCE" className="border border-border rounded-lg px-2.5 py-1.5 text-xs w-28 bg-bg text-text-primary" />
          </div>
          <div>
            <label className="text-[10px] text-text-muted block mb-1">Qty</label>
            <input type="number" value={newQty} onChange={e => setNewQty(e.target.value)} placeholder="10" className="border border-border rounded-lg px-2.5 py-1.5 text-xs w-20 bg-bg text-text-primary" />
          </div>
          <div>
            <label className="text-[10px] text-text-muted block mb-1">Avg price (₹)</label>
            <input type="number" value={newPrice} onChange={e => setNewPrice(e.target.value)} placeholder="2500" className="border border-border rounded-lg px-2.5 py-1.5 text-xs w-24 bg-bg text-text-primary" />
          </div>
          <button onClick={addHolding} className="flex items-center gap-1 bg-primary text-white px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-primary-dark transition-colors">
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </div>
      </div>

      {holdings.length > 0 && (
        <>
          {/* Holdings table */}
          <div className="bg-surface border border-border rounded-xl overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-bg">
                  <th className="text-left px-3 py-2 text-text-muted font-medium">Symbol</th>
                  <th className="text-left px-3 py-2 text-text-muted font-medium">Sector</th>
                  <th className="text-right px-3 py-2 text-text-muted font-medium">Qty</th>
                  <th className="text-right px-3 py-2 text-text-muted font-medium">Avg price</th>
                  <th className="text-right px-3 py-2 text-text-muted font-medium">Invested</th>
                  <th className="text-right px-3 py-2 text-text-muted font-medium">% of total</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {holdings.map(h => {
                  const invested = h.qty * h.avgPrice;
                  const pct = totalInvested > 0 ? (invested / totalInvested) * 100 : 0;
                  const sec = SECTOR_MAP[h.symbol] || 'Other';
                  return (
                    <tr key={h.id} className="border-b border-border hover:bg-surface-hover">
                      <td className="px-3 py-2 font-medium text-text-primary">{h.symbol}</td>
                      <td className="px-3 py-2">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${SECTOR_COLORS[sec] || SECTOR_COLORS.Other}`}>{sec}</span>
                      </td>
                      <td className="px-3 py-2 text-right text-text-secondary">{h.qty}</td>
                      <td className="px-3 py-2 text-right text-text-secondary">₹{h.avgPrice.toLocaleString('en-IN')}</td>
                      <td className="px-3 py-2 text-right font-medium text-text-primary">{formatINR(invested)}</td>
                      <td className="px-3 py-2 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <div className="w-12 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                            <div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, pct)}%` }} />
                          </div>
                          <span className="text-text-muted w-10 text-right">{pct.toFixed(1)}%</span>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button onClick={() => removeHolding(h.id)} className="text-text-muted hover:text-red transition-colors">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-bg">
                  <td colSpan={4} className="px-3 py-2 font-semibold text-text-primary text-xs">Total invested</td>
                  <td className="px-3 py-2 text-right font-bold text-text-primary text-sm">{formatINR(totalInvested)}</td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Analysis cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Sector concentration */}
            <div className="bg-surface border border-border rounded-xl p-4">
              <h3 className="text-xs font-semibold text-text-primary mb-3 flex items-center gap-1.5">
                <PieChart className="w-4 h-4 text-primary" /> Sector breakdown
              </h3>
              <div className="space-y-2">
                {Object.entries(sectorBreakdown).sort((a, b) => b[1] - a[1]).map(([sec, val]) => {
                  const pct = (val / totalInvested) * 100;
                  return (
                    <div key={sec} className="flex items-center gap-2 text-xs">
                      <span className="w-16 text-text-secondary truncate">{sec}</span>
                      <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full bg-primary/60 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-text-muted w-10 text-right">{pct.toFixed(0)}%</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Concentration risk */}
            <div className="bg-surface border border-border rounded-xl p-4">
              <h3 className="text-xs font-semibold text-text-primary mb-3 flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-amber" /> Concentration risk
              </h3>
              {topSector && (
                <div className="space-y-2">
                  <div className="text-center">
                    <span className={`text-2xl font-bold ${concentrationRisk === 'HIGH' ? 'text-red' : concentrationRisk === 'MEDIUM' ? 'text-amber' : 'text-green'}`}>
                      {concentrationRisk}
                    </span>
                    <p className="text-[10px] text-text-muted mt-1">
                      {concentration.toFixed(0)}% in {topSector[0]}
                    </p>
                  </div>
                  <p className="text-[10px] text-text-secondary leading-relaxed">
                    {concentrationRisk === 'HIGH' ? 'Over 40% in one sector. Consider diversifying to reduce sector-specific risk.' :
                     concentrationRisk === 'MEDIUM' ? 'Moderate concentration. Acceptable for a focused strategy.' :
                     'Well diversified across sectors. Good risk spread.'}
                  </p>
                </div>
              )}
            </div>

            {/* Stress test */}
            <div className="bg-surface border border-border rounded-xl p-4">
              <h3 className="text-xs font-semibold text-text-primary mb-3 flex items-center gap-1.5">
                <TrendingDown className="w-4 h-4 text-red" /> Stress test
              </h3>
              <label className="text-[10px] text-text-muted block mb-1">If market drops by</label>
              <div className="flex items-center gap-2 mb-3">
                <input type="range" min={1} max={30} value={dropPct} onChange={e => setDropPct(Number(e.target.value))} className="flex-1 accent-red" />
                <span className="text-sm font-bold text-red w-10 text-right">{dropPct}%</span>
              </div>
              <div className="text-center">
                <span className="text-xs text-text-muted">Estimated loss</span>
                <div className="text-xl font-bold text-red">{formatINR(simulatedLoss)}</div>
                <p className="text-[10px] text-text-muted mt-1">
                  Portfolio value: {formatINR(totalInvested - simulatedLoss)}
                </p>
              </div>
            </div>
          </div>
        </>
      )}

      {holdings.length === 0 && (
        <div className="text-center py-16 bg-surface border border-border rounded-xl">
          <PieChart className="w-12 h-12 text-text-muted mx-auto mb-3 opacity-30" />
          <h3 className="text-sm font-semibold text-text-primary mb-1">No holdings yet</h3>
          <p className="text-xs text-text-muted">Add your stock holdings above to see sector concentration, risk analysis, and stress test.</p>
          <p className="text-[10px] text-text-muted mt-2">Data is stored locally in your browser — we never see your portfolio.</p>
        </div>
      )}

      <div className="flex items-start gap-2 bg-amber/5 border border-amber/20 rounded-lg p-2.5 text-[10px] text-text-secondary">
        <AlertTriangle className="w-3.5 h-3.5 text-amber shrink-0 mt-0.5" />
        <p>Portfolio data is stored locally in your browser. Stress test assumes uniform drop across all holdings. Actual losses may differ based on individual stock beta. Not investment advice.</p>
      </div>
    </div>
  );
}
