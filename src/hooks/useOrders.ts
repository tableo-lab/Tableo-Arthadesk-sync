import { useState, useEffect, useCallback, useRef } from 'react';
import { fetchActiveOrders } from '@/api/ordersApi';
import { useAuth } from '@/contexts/AuthContext';
import { logger } from '@/utils/logger';
import type { TableOrders, LoadingState, AppError } from '@/types';

const POLL_INTERVAL_MS = 30_000;

interface UseOrdersState {
  tables: TableOrders[];
  state: LoadingState;
  error: AppError | null;
  lastFetched: Date | null;
}

interface UseOrdersReturn extends UseOrdersState {
  refresh: () => void;
  isStale: boolean;
}

export function useOrders(): UseOrdersReturn {
  const { apiReady } = useAuth(); // FIX #4: wait until API config is set

  const [data, setData] = useState<UseOrdersState>({
    tables: [],
    state: 'idle',
    error: null,
    lastFetched: null,
  });

  const abortRef = useRef<AbortController | null>(null);
  const pollRef  = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    // FIX #4: Don't fetch if API config is not ready yet
    if (!apiReady) {
      logger.debug('useOrders: API not ready yet, skipping fetch');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setData((prev) => ({ ...prev, state: 'loading', error: null }));

    try {
      const result = await fetchActiveOrders(controller.signal);

      if (controller.signal.aborted) return;

      if (result.success && result.data) {
        setData({
          tables: result.data.tables,
          state: 'success',
          error: null,
          lastFetched: new Date(),
        });
      } else {
        setData((prev) => ({
          ...prev,
          state: 'error',
          error: {
            code: 'FETCH_FAILED',
            message: result.error ?? 'Failed to fetch orders',
            retryable: true,
            timestamp: new Date().toISOString(),
          },
        }));
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      logger.error('useOrders: unexpected error', {
        message: err instanceof Error ? err.message : String(err),
      });
      setData((prev) => ({
        ...prev,
        state: 'error',
        error: {
          code: 'UNEXPECTED',
          message: 'Unexpected error loading orders',
          retryable: true,
          timestamp: new Date().toISOString(),
        },
      }));
    }
  }, [apiReady]); // re-create when apiReady changes

  useEffect(() => {
    if (!apiReady) return; // FIX #4: don't start polling until API is configured

    load();

    pollRef.current = setInterval(() => {
      logger.debug('Auto-polling for order updates...');
      load();
    }, POLL_INTERVAL_MS);

    return () => {
      abortRef.current?.abort();
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [load, apiReady]);

  const isStale =
    data.lastFetched != null &&
    Date.now() - data.lastFetched.getTime() > 60_000;

  return { ...data, refresh: load, isStale };
}
