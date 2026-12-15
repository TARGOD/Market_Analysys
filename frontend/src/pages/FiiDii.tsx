import { useState, useEffect } from 'react';
import { fetchFiiDii } from '../services/api';
import { ArrowLeftRight, Loader2, Info, X, TrendingUp, TrendingDown, AlertTriangle } from 'lucide-react';

interface FiiDiiData {
  data: {
    note?: string;
    status?: string;
    explanation?: string;
    whatItShows?: string[];
    source?: string;
  };
  timestamp: string;
}

export default function FiiDii() {
  const [data, setData] = useState<FiiDiiData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showGuide, setShowGuide] = useState(true);

  useEffect(() => {
    fetchFiiDii()
      .then(setData)
      .catch(() => setError('Failed to load FII/DII data'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="w-8 h-8 text-primary animate-spin" />
      <span className="ml-3 text-text-secondary">Loading institutional flow data...</span>
    </div>
  );

  if (error) return <div className="text-center py-20 text-red-500">{error}</div>;

  const isPending = data?.data?.status === 'pending_data_source';

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-text-primary flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-primary" />
            FII/DII activity tracker
          </h1>
          <p className="text-sm text-text-secondary mt-0.5">Foreign and domestic institutional investor flows</p>
        </div>
        <button onClick={() => setShowGuide(!showGuide)}
          className="flex items-center gap-1 px-3 py-1.5 text-xs border border-border rounded-lg hover:bg-surface-hover">
          <Info className="w-3.5 h-3.5" /> What is FII/DII?
        </button>
      </div>

      {/* Guide */}
      {showGuide && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-medium text-blue-800">Understanding FII/DII flows</span>
            <button onClick={() => setShowGuide(false)}><X className="w-4 h-4 text-blue-600" /></button>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                  <span className="text-sm font-bold text-blue-700">FII</span>
                </div>
                <span className="font-medium text-blue-800">Foreign Institutional Investors</span>
              </div>
              <p className="text-blue-700 text-xs">Global funds, hedge funds, and foreign pension funds investing in Indian markets. They are the largest drivers of market moves.</p>
              <ul className="text-xs text-blue-600 space-y-1">
                <li>FII buying = bullish signal (foreign money flowing in)</li>
                <li>FII selling = bearish signal (foreign money exiting)</li>
              </ul>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center">
                  <span className="text-sm font-bold text-green-700">DII</span>
                </div>
                <span className="font-medium text-blue-800">Domestic Institutional Investors</span>
              </div>
              <p className="text-blue-700 text-xs">Indian mutual funds, insurance companies (LIC), and banks. They often buy when FIIs sell, providing market stability.</p>
              <ul className="text-xs text-blue-600 space-y-1">
                <li>DII buying during FII selling = market support</li>
                <li>Both buying = strong bullish signal</li>
              </ul>
            </div>
          </div>
          <p className="text-blue-600 text-xs">FII/DII data is published daily by NSE after market hours. It's the #1 sentiment indicator professionals watch.</p>
        </div>
      )}

      {/* Why It Matters */}
      <div className="grid sm:grid-cols-3 gap-3">
        <div className="bg-surface border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-4 h-4 text-green-600" />
            <span className="text-sm font-medium text-text-primary">Both buying</span>
          </div>
          <p className="text-xs text-text-secondary">When FII + DII both buy, it signals broad institutional confidence. Markets typically rally.</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <ArrowLeftRight className="w-4 h-4 text-yellow-600" />
            <span className="text-sm font-medium text-text-primary">Mixed flows</span>
          </div>
          <p className="text-xs text-text-secondary">FII selling + DII buying is the most common pattern. DIIs provide a floor while FIIs take profits.</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <TrendingDown className="w-4 h-4 text-red-500" />
            <span className="text-sm font-medium text-text-primary">Both selling</span>
          </div>
          <p className="text-xs text-text-secondary">Rare and dangerous. When both exit, it signals deep fear. Markets can fall sharply.</p>
        </div>
      </div>

      {/* Data Status */}
      {isPending ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-2">
              <h3 className="font-medium text-amber-800">Live data source connecting</h3>
              <p className="text-sm text-amber-700">{data?.data?.note}</p>
              <p className="text-sm text-amber-700">{data?.data?.explanation}</p>
              {data?.data?.whatItShows && (
                <div>
                  <p className="text-sm font-medium text-amber-800 mt-2">When connected, you'll see:</p>
                  <ul className="text-sm text-amber-700 mt-1 space-y-1">
                    {data.data.whatItShows.map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-amber-500 mt-1">•</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="text-xs text-amber-600 mt-2">Source: {data?.data?.source}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-xl p-6 text-center text-text-secondary">
          <p>FII/DII flow data will appear here once the data source is connected.</p>
        </div>
      )}

      {/* How to Read the Data (always visible) */}
      <div className="bg-surface border border-border rounded-xl p-5">
        <h3 className="text-sm font-medium text-text-primary mb-3">How to interpret FII/DII data</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left py-2 px-3 font-medium text-text-secondary">FII action</th>
                <th className="text-left py-2 px-3 font-medium text-text-secondary">DII action</th>
                <th className="text-left py-2 px-3 font-medium text-text-secondary">Market signal</th>
                <th className="text-left py-2 px-3 font-medium text-text-secondary">What it means</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border/50">
                <td className="py-2.5 px-3"><span className="text-green-600 font-medium">Net Buy</span></td>
                <td className="py-2.5 px-3"><span className="text-green-600 font-medium">Net Buy</span></td>
                <td className="py-2.5 px-3"><span className="bg-green-100 text-green-700 px-2 py-0.5 rounded">Strong Bullish</span></td>
                <td className="py-2.5 px-3 text-text-secondary">Both foreign and domestic institutions are buying — broad confidence</td>
              </tr>
              <tr className="border-b border-border/50">
                <td className="py-2.5 px-3"><span className="text-red-500 font-medium">Net Sell</span></td>
                <td className="py-2.5 px-3"><span className="text-green-600 font-medium">Net Buy</span></td>
                <td className="py-2.5 px-3"><span className="bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded">Cautious</span></td>
                <td className="py-2.5 px-3 text-text-secondary">FIIs booking profits, DIIs absorbing — common, market may be range-bound</td>
              </tr>
              <tr className="border-b border-border/50">
                <td className="py-2.5 px-3"><span className="text-green-600 font-medium">Net Buy</span></td>
                <td className="py-2.5 px-3"><span className="text-red-500 font-medium">Net Sell</span></td>
                <td className="py-2.5 px-3"><span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded">FII-led Rally</span></td>
                <td className="py-2.5 px-3 text-text-secondary">Foreign money driving the rally — can reverse if FIIs pull out</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3"><span className="text-red-500 font-medium">Net Sell</span></td>
                <td className="py-2.5 px-3"><span className="text-red-500 font-medium">Net Sell</span></td>
                <td className="py-2.5 px-3"><span className="bg-red-100 text-red-700 px-2 py-0.5 rounded">Strong Bearish</span></td>
                <td className="py-2.5 px-3 text-text-secondary">Both selling — panic or fundamental concerns. Markets likely to fall.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-[10px] text-text-muted text-center">
        FII/DII data is published by NSE India (nse.india.com) after market hours. Historical data may not be available from all servers. This is not investment advice.
      </p>
    </div>
  );
}
