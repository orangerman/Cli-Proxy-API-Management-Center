import type { TFunction } from 'i18next';
import { captureQuotaCacheGeneration, isQuotaCacheCurrent } from '@/stores/useQuotaStore';
import type { AuthFileItem } from '@/types';
import { getStatusFromError } from '@/utils/quota';
import { getQuotaCacheKey } from '@/utils/quota/identity';
import { getQuotaMap, getQuotaSetter, type QuotaAdapter } from './providers';
import { enrichQuotaInBackground } from './quotaEnrichment';

function queue(limit: number) {
  const waiting: (() => void)[] = [];
  let active = 0;
  return async (task: () => Promise<void>) => {
    if (active >= limit) await new Promise<void>((start) => waiting.push(start));
    else active++;
    try {
      await task();
    } finally {
      const start = waiting.shift();
      if (start) start();
      else active--;
    }
  };
}

const primary = queue(4);
const details = queue(2);

export async function refreshCredential(
  adapter: QuotaAdapter,
  file: AuthFileItem,
  t: TFunction,
  notify?: (error?: string) => void
) {
  const key = getQuotaCacheKey(file);
  const current = () => getQuotaMap(adapter)[key];
  if (file.disabled || current()?.status === 'loading') return;
  const generation = captureQuotaCacheGeneration(file.name);
  const setQuota = getQuotaSetter(adapter);
  setQuota((prev) => ({ ...prev, [key]: adapter.buildLoadingState() }));
  const pending = current();
  const isCurrent = () => current() === pending && isQuotaCacheCurrent(generation);
  await primary(async () => {
    if (!isCurrent()) return;
    try {
      const data = await adapter.fetchQuota(file, t);
      if (!isCurrent()) return;
      const state = adapter.buildSuccessState(data);
      setQuota((prev) => ({ ...prev, [key]: state }));
      if (adapter.enrichQuota) {
        void details(() => enrichQuotaInBackground(adapter, file, data, state, t));
      }
      notify?.();
    } catch (error) {
      if (!isCurrent()) return;
      const message = error instanceof Error ? error.message : t('common.unknown_error');
      const state = adapter.buildErrorState(message, getStatusFromError(error), error);
      setQuota((prev) => ({ ...prev, [key]: state }));
      notify?.(message);
    }
  });
}
