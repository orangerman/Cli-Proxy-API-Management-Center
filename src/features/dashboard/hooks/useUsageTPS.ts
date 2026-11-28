import { useEffect, useState } from 'react';
import { apiClient } from '@/services/api/client';
import { usageTPSApi } from '@/services/api/usageTPS';
import { useAuthStore } from '@/stores';
import { isRecord } from '@/utils/helpers';

type QueryResult<T> = { revision: number } & ({ data: T } | { error: 'unavailable' | 'failed' });

function useTPSQuery<T>(
  fetchTPS: (signal: AbortSignal) => Promise<T>,
  interval: number,
  refreshSignal: number
) {
  const connected = useAuthStore((state) => state.connectionStatus === 'connected');
  const revision = useAuthStore(() => apiClient.getConnectionRevision());
  const [result, setResult] = useState<QueryResult<T> | null>(null);

  useEffect(() => {
    if (!connected) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let inFlight = false;
    let unavailable = false;
    const isCurrent = () =>
      !controller.signal.aborted && revision === apiClient.getConnectionRevision();

    const poll = async () => {
      clearTimeout(timer);
      if (!isCurrent() || document.hidden || inFlight || unavailable) return;
      inFlight = true;
      try {
        const data = await fetchTPS(controller.signal);
        if (isCurrent()) setResult({ revision, data });
      } catch (error) {
        if (isCurrent()) {
          unavailable = isRecord(error) && error.status === 404;
          setResult({ revision, error: unavailable ? 'unavailable' : 'failed' });
        }
      } finally {
        inFlight = false;
        if (isCurrent() && !document.hidden && !unavailable) {
          timer = setTimeout(poll, interval);
        }
      }
    };

    void poll();
    document.addEventListener('visibilitychange', poll);
    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [connected, revision, fetchTPS, interval, refreshSignal]);

  return connected && result?.revision === revision ? result : null;
}

export function useUsageTPS(refreshSignal: number) {
  return {
    live: useTPSQuery(usageTPSApi.live, 5_000, refreshSignal),
    daily: useTPSQuery(usageTPSApi.daily, 60_000, refreshSignal),
  };
}
