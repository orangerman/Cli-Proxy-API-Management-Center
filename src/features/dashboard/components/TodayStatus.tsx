import { useTranslation } from 'react-i18next';
import type { UsageSummary } from '@/services/api/usageSummary';
import { toneForSuccessRate } from '../utils';
import styles from './TodayStatus.module.scss';

interface TodayStatusProps {
  data: UsageSummary | null;
  connected: boolean;
  loading: boolean;
  error: boolean;
}

export function TodayStatus({ data, connected, loading, error }: TodayStatusProps) {
  const { t, i18n } = useTranslation();
  const totals = data?.models.reduce(
    (sum, row) => ({ requests: sum.requests + row.requests, failed: sum.failed + row.failed }),
    { requests: 0, failed: 0 }
  );
  const rate = totals?.requests
    ? ((totals.requests - totals.failed) / totals.requests) * 100
    : null;
  const tone = toneForSuccessRate(rate);
  const verdict = !connected
    ? t('dashboard.hero_verdict_offline')
    : loading
      ? t('common.loading')
      : error
        ? t('dashboard_usage.error')
        : !data
          ? '—'
          : t(`dashboard.hero_verdict_${tone}`);

  return (
    <div
      className={styles.bar}
      data-tone={loading || error || !connected ? 'idle' : tone}
      role="status"
    >
      <span className={styles.label}>{t('dashboard_usage.period_today')}</span>
      <strong className={styles.verdict}>{verdict}</strong>
      {connected && !loading && !error && rate !== null && (
        <span className={styles.rate}>
          {t('dashboard.success_rate')}
          <strong>
            {new Intl.NumberFormat(i18n.resolvedLanguage, {
              style: 'percent',
              maximumFractionDigits: 1,
            }).format(rate / 100)}
          </strong>
        </span>
      )}
    </div>
  );
}
