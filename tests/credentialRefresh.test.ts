import { afterEach, expect, test } from 'bun:test';
import i18n from '@/i18n';
import { useQuotaStore } from '@/stores/useQuotaStore';
import { QUOTA_ADAPTERS } from '@/features/quota/providers';
import { refreshCredential } from '@/features/quota/refreshQuota';

afterEach(() => useQuotaStore.getState().clearQuotaCache());

test('individual results render immediately with bounded concurrency and stale requests drop', async () => {
  const releases: (() => void)[] = [];
  const fetched: string[] = [];
  const adapter = {
    ...QUOTA_ADAPTERS.codex,
    enrichQuota: undefined,
    fetchQuota: async (file: { name: string }) => {
      fetched.push(file.name);
      await new Promise<void>((resolve) => releases.push(resolve));
      return { windows: [] };
    },
  };
  const pending = Array.from({ length: 6 }, (_, index) =>
    refreshCredential(adapter, { name: index + '.json' }, i18n.t)
  );
  expect(fetched).toHaveLength(4);
  releases[1]();
  await pending[1];
  expect(useQuotaStore.getState().codexQuota['1.json'].status).toBe('success');
  expect(useQuotaStore.getState().codexQuota['0.json'].status).toBe('loading');
  expect(fetched).toHaveLength(5);
  useQuotaStore.getState().clearQuotaCache();
  releases.forEach((resolve) => resolve());
  await Promise.all(pending);
  expect(fetched).toHaveLength(5);
  expect(useQuotaStore.getState().codexQuota).toEqual({});
});
