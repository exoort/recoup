import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchBinancePrices } from '../lib/market';

const CACHE_KEY = 'recoup.market-cache.v1';
const REFRESH_MS = 60_000;
const FOCUS_REFRESH_MS = 20_000;

export type MarketStatus = 'idle' | 'loading' | 'live' | 'stale' | 'error';

interface CachedMarketData {
  prices: Record<string, number>;
  updatedAt: number | null;
}

interface MarketState extends CachedMarketData {
  status: MarketStatus;
  error: string | null;
}

function readCache(): CachedMarketData {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return { prices: {}, updatedAt: null };
    const parsed = JSON.parse(raw) as Partial<CachedMarketData>;
    return {
      prices: parsed.prices && typeof parsed.prices === 'object' ? parsed.prices : {},
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : null,
    };
  } catch {
    return { prices: {}, updatedAt: null };
  }
}

function writeCache(data: CachedMarketData): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // Prices still work for this session if storage is unavailable.
  }
}

export function clearMarketPriceCache(): void {
  try {
    window.localStorage.removeItem(CACHE_KEY);
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}

export interface MarketPricesResult {
  prices: Record<string, number>;
  status: MarketStatus;
  error: string | null;
  updatedAt: number | null;
  refresh: () => void;
}

export function useMarketPrices(symbols: string[]): MarketPricesResult {
  const symbolsKey = Array.from(new Set(symbols)).sort().join(',');
  const [state, setState] = useState<MarketState>(() => {
    const cache = typeof window === 'undefined' ? { prices: {}, updatedAt: null } : readCache();
    return { ...cache, status: cache.updatedAt ? 'loading' : 'idle', error: null };
  });
  const [manualRefresh, setManualRefresh] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const stateRef = useRef(state);
  const lastSuccessRef = useRef<number | null>(state.updatedAt);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const load = useCallback(async (signal: AbortSignal) => {
    const requestedSymbols = symbolsKey ? symbolsKey.split(',') : [];
    if (requestedSymbols.length === 0) {
      setState((current) => ({ ...current, status: 'idle', error: null }));
      return;
    }

    setState((current) => ({
      ...current,
      status: 'loading',
      error: null,
    }));

    try {
      const result = await fetchBinancePrices(requestedSymbols, { signal });
      if (signal.aborted) return;

      const merged = { ...stateRef.current.prices };
      requestedSymbols.forEach((symbol) => {
        const price = result.prices[symbol];
        if (Number.isFinite(price) && price > 0) merged[symbol] = price;
        else delete merged[symbol];
      });
      lastSuccessRef.current = result.updatedAt;
      writeCache({ prices: merged, updatedAt: result.updatedAt });
      setState({
        prices: merged,
        updatedAt: result.updatedAt,
        status: 'live',
        error: null,
      });
    } catch (error) {
      if (signal.aborted) return;
      const hasCachedPrices = requestedSymbols.some((symbol) =>
        Number.isFinite(stateRef.current.prices[symbol]),
      );
      setState((current) => ({
        ...current,
        status: hasCachedPrices ? 'stale' : 'error',
        error: error instanceof Error ? error.message : 'Market data unavailable',
      }));
    }
  }, [symbolsKey]);

  useEffect(() => {
    if (!symbolsKey) {
      setState((current) => ({ ...current, status: 'idle', error: null }));
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    void load(controller.signal);

    const interval = window.setInterval(() => {
      abortRef.current?.abort();
      const nextController = new AbortController();
      abortRef.current = nextController;
      void load(nextController.signal);
    }, REFRESH_MS);

    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const lastSuccess = lastSuccessRef.current;
      if (!lastSuccess || Date.now() - lastSuccess > FOCUS_REFRESH_MS) {
        abortRef.current?.abort();
        const nextController = new AbortController();
        abortRef.current = nextController;
        void load(nextController.signal);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleVisibility);

    return () => {
      controller.abort();
      abortRef.current?.abort();
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleVisibility);
    };
  }, [symbolsKey, load, manualRefresh]);

  const refresh = useCallback(() => {
    setManualRefresh((value) => value + 1);
  }, []);

  return {
    prices: state.prices,
    status: state.status,
    error: state.error,
    updatedAt: state.updatedAt,
    refresh,
  };
}
