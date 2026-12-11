import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { QuotaFileEntry } from '../logic';
import { QUOTA_ADAPTERS } from '../providers';
import { refreshCredential } from '../refreshQuota';

export function useQuotaBatchLoader() {
  const { t } = useTranslation();
  const [batchLoading, setBatchLoading] = useState(false);
  const loadingRef = useRef(false);

  const loadQuota = useCallback(
    async (targets: QuotaFileEntry[]) => {
      if (loadingRef.current || !targets.length) return;
      loadingRef.current = true;
      setBatchLoading(true);
      try {
        await Promise.all(
          targets.map(({ file, type }) => refreshCredential(QUOTA_ADAPTERS[type], file, t))
        );
      } finally {
        setBatchLoading(false);
        loadingRef.current = false;
      }
    },
    [t]
  );

  return { batchLoading, loadQuota };
}
