export interface IndexData {
  name: string;
  value: number;
  change: number;
  changePercent: number;
  lastUpdated: string;
  dataType: 'live' | 'delayed' | 'eod';
}

export interface StockMover {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  relativeVolume?: number;
  sector?: string;
  reason?: string;
}

export interface SectorPerformance {
  name: string;
  change: number;
  topGainer?: string;
  topLoser?: string;
}

export interface IntradayOpportunity {
  symbol: string;
  name: string;
  price: number;
  direction: 'LONG' | 'SHORT';
  reasoning: string;
  entryZone: string;
  stopLoss: number;
  targets: number[];
  riskReward: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  indicators: string[];
  timestamp: string;
  riskLevel?: 'HIGH' | 'MEDIUM' | 'LOW';
  dayHigh?: number;
  dayLow?: number;
  prevClose?: number;
  volume?: number;
  suggestedQty?: number;
  capitalRequired?: number;
  maxLoss?: number;
}

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  sourceUrl: string;
  category: string;
  affectedCompanies: string[];
  impact: 'positive' | 'negative' | 'neutral';
  publishedAt: string;
}

export interface IPOData {
  name: string;
  status: 'upcoming' | 'open' | 'closing_soon' | 'listed' | 'closed';
  type: 'mainboard' | 'sme';
  priceBand: string;
  lotSize: number;
  openDate: string;
  closeDate: string;
  listingDate?: string;
  listingPrice?: number;
  listingGain?: number;
  subscriptionQIB?: number;
  subscriptionNII?: number;
  subscriptionRetail?: number;
  subscriptionTotal?: number;
  gmp?: number;
  gmpUpdatedAt?: string;
}

export interface ShortTermPick {
  symbol: string;
  name: string;
  price: number;
  horizon: '1-2 weeks' | '1 month' | '2-3 months' | '6 months';
  direction: 'BUY' | 'SELL';
  targetPrice: number;
  stopLoss: number;
  reasoning: string;
  technicalSignals: string[];
  fundamentalFactors: string[];
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  createdAt: string;
}

export interface DailyBrief {
  date: string;
  marketDirection: string;
  strongestSector: string;
  weakestSector: string;
  intradayWatchlist: string[];
  ipoWatch: string[];
  keyNews: string[];
  risks: string[];
  conclusion: string;
}

export interface MarketStatus {
  isOpen: boolean;
  nextOpenTime?: string;
  lastRefreshed: string;
  dataSource: string;
}

export interface ApiResponse<T> {
  data: T;
  status: MarketStatus;
  cached: boolean;
}
