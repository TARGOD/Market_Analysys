import { useState, useEffect, useCallback } from 'react';
import type { MarketStatus } from '../types/market';

interface UseMarketDataResult<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  status: MarketStatus | null;
  refresh: () => void;
}

export function useMarketData<T>(
  fetcher: () => Promise<{ data: T; status: MarketStatus; cached: boolean }>,
  refreshInterval?: number
): UseMarketDataResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<MarketStatus | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetcher();
      setData(response.data);
      setStatus(response.status);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  }, [fetcher]);

  useEffect(() => {
    load();
    if (refreshInterval) {
      const interval = setInterval(load, refreshInterval);
      return () => clearInterval(interval);
    }
  }, [load, refreshInterval]);

  return { data, loading, error, status, refresh: load };
}
