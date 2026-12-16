import axios from 'axios';
import type { ApiResponse, IndexData, StockMover, SectorPerformance, IntradayOpportunity, NewsItem, IPOData, ShortTermPick, DailyBrief } from '../types/market';

const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Error:', error.response?.status, error.message);
    return Promise.reject(error);
  }
);

export async function fetchIndices(): Promise<ApiResponse<IndexData[]>> {
  const { data } = await api.get('/market/indices');
  return data;
}

export async function fetchTopGainers(segment?: string): Promise<ApiResponse<StockMover[]>> {
  const { data } = await api.get('/market/gainers', { params: { segment } });
  return data;
}

export async function fetchTopLosers(segment?: string): Promise<ApiResponse<StockMover[]>> {
  const { data } = await api.get('/market/losers', { params: { segment } });
  return data;
}

export async function fetchMostActive(): Promise<ApiResponse<StockMover[]>> {
  const { data } = await api.get('/market/active');
  return data;
}

export async function fetchSectorPerformance(): Promise<ApiResponse<SectorPerformance[]>> {
  const { data } = await api.get('/market/sectors');
  return data;
}

export async function fetchIntradayOpportunities(): Promise<ApiResponse<IntradayOpportunity[]>> {
  const { data } = await api.get('/trading/intraday');
  return data;
}

export async function fetchNews(category?: string): Promise<ApiResponse<NewsItem[]>> {
  const { data } = await api.get('/news', { params: { category } });
  return data;
}

export async function fetchIPOs(): Promise<ApiResponse<IPOData[]>> {
  const { data } = await api.get('/ipo');
  return data;
}

export async function fetchShortTermPicks(): Promise<ApiResponse<ShortTermPick[]>> {
  const { data } = await api.get('/trading/short-term');
  return data;
}

export async function fetchDailyBrief(): Promise<ApiResponse<DailyBrief>> {
  const { data } = await api.get('/brief');
  return data;
}

export async function fetchHeatmap(): Promise<any> {
  const { data } = await api.get('/analytics/heatmap');
  return data;
}

export async function fetchScreener(params?: Record<string, any>): Promise<any> {
  const { data } = await api.get('/analytics/screener', { params });
  return data;
}

export async function fetchBreadth(): Promise<any> {
  const { data } = await api.get('/analytics/breadth');
  return data;
}

export async function fetchWhyMoving(): Promise<any> {
  const { data } = await api.get('/analytics/why-moving');
  return data;
}

export async function fetchFiiDii(): Promise<any> {
  const { data } = await api.get('/analytics/fii-dii');
  return data;
}

export async function fetchTechnicalOverview(): Promise<any> {
  const { data } = await api.get('/technicals/overview');
  return data;
}

export async function fetchTechnicalScan(): Promise<any> {
  const { data } = await api.get('/technicals/scan');
  return data;
}

export async function fetchTechnicalSignals(symbol: string): Promise<any> {
  const { data } = await api.get(`/technicals/signals/${symbol}`);
  return data;
}

export async function fetchMoodIndex(): Promise<any> {
  const { data } = await api.get('/mood/index');
  return data;
}

export async function fetchSentimentNews(query?: string): Promise<any> {
  const { data } = await api.get('/sentiment/news', { params: { query } });
  return data;
}

export async function fetchStockSentiment(symbol: string): Promise<any> {
  const { data } = await api.get(`/sentiment/stock/${symbol}`);
  return data;
}

export async function fetchDeepDive(symbol: string): Promise<any> {
  const { data } = await api.get(`/deepdive/stock/${symbol}`);
  return data;
}

export async function fetchPositionSize(params: {
  symbol: string; entry: number; stop: number; target: number;
  budget?: number; max_loss_per_trade?: number; side?: string;
}): Promise<any> {
  const { data } = await api.post('/tools/position-size', params);
  return data;
}

export async function fetchSimulation(params: {
  symbol: string; entry: number; stop: number; target: number;
  side?: string; replays?: number; entry_bar?: number;
}): Promise<any> {
  const { data } = await api.post('/tools/simulate', params);
  return data;
}

export async function fetchRiskCheck(params: {
  symbol: string; entry: number; stop: number; target: number;
  quantity: number; budget?: number; side?: string;
  daily_loss_so_far?: number; existing_positions?: number;
}): Promise<any> {
  const { data } = await api.post('/tools/risk-check', params);
  return data;
}

// Virtual Trader APIs
export async function runMorningScan(): Promise<any> {
  const { data } = await api.post('/trader/scan');
  return data;
}

export async function runEodCheck(targetDate?: string): Promise<any> {
  const { data } = await api.post('/trader/eod-check', null, {
    params: targetDate ? { target_date: targetDate } : {},
  });
  return data;
}

export async function fetchJournal(days: number = 7): Promise<any> {
  const { data } = await api.get('/trader/journal', { params: { days } });
  return data;
}

export async function fetchJournalDay(date: string): Promise<any> {
  const { data } = await api.get(`/trader/journal/${date}`);
  return data;
}

export async function fetchTraderReview(days: number = 7): Promise<any> {
  const { data } = await api.get('/trader/review', { params: { days } });
  return data;
}

export async function fetchTraderStats(): Promise<any> {
  const { data } = await api.get('/trader/stats');
  return data;
}

export async function refreshData(): Promise<void> {
  await api.post('/refresh');
}
