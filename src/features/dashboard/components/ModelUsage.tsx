import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  IconRefreshCw,
  IconNetwork,
  IconDollarSign,
  IconSidebarQuota,
  IconModelCluster,
} from '@/components/ui/icons';
import { Select } from '@/components/ui/Select';
import { useAuthStore } from '@/stores';
import { apiClient } from '@/services/api/client';
import { usageSummaryApi, type UsageSummary } from '@/services/api/usageSummary';
import { callerDevice } from '../utils';
import { UsageTrend, UsageBreakdown } from './UsageBreakdown';
import { UsageTPS } from './UsageTPS';
import { summarize } from '../report';
import { TodayStatus } from './TodayStatus';
import {
  localDateValue,
  presetUsageDates,
  usageDateRange,
  USAGE_PERIODS,
  type UsagePeriod,
} from '../usageRange';
import styles from './ModelUsage.module.scss';

export function ModelUsage({ refreshSignal = 0 }: { refreshSignal?: number }) {
  const { t, i18n } = useTranslation();
  const connected = useAuthStore((state) => state.connectionStatus === 'connected');
  const apiBase = useAuthStore((state) => state.apiBase);
  const managementKey = useAuthStore((state) => state.managementKey);
  const [period, setPeriod] = useState<UsagePeriod>('today');
  const [customDates, setDates] = useState(() => presetUsageDates('today'));
  const [calendar, setCalendar] = useState(() => localDateValue(new Date()));
  const dates = period === 'custom' ? customDates : presetUsageDates(period);
  const { start, end } = dates;
  useEffect(() => {
    const update = () => setCalendar(localDateValue(new Date()));
    const timer = window.setInterval(update, 30000);
    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  const [clientIP, setClientIP] = useState('');
  const [result, setResult] = useState<{
    revision: number;
    rangeKey: string;
    clientIP: string;
    data: UsageSummary;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const requestRef = useRef(0);
  const range = useMemo(() => usageDateRange(start, end), [start, end]);
  const rangeKey = range ? `${range.from}/${range.to}` : '';
  const revision = apiClient.getConnectionRevision();
  const data =
    connected &&
    result?.revision === revision &&
    result.rangeKey === rangeKey &&
    result.clientIP === clientIP
      ? result.data
      : null;
  const availableIPs =
    connected && result?.revision === revision && result.rangeKey === rangeKey
      ? result.data.clientIPs
      : [];
  const ipOptions = [
    { value: '', label: t('dashboard_usage.all_ips') },
    ...Array.from(new Set([...availableIPs, ...(clientIP ? [clientIP] : [])])).map((ip) => {
      const device = callerDevice(ip);
      const names = data?.devices
        .filter((row) => row.ip === ip && row.device && row.device !== ip)
        .map((row) => row.device);
      return {
        value: ip,
        label: t('dashboard_usage.caller_label', {
          name: names?.join(' · ') || t(`dashboard_usage.caller_${device}`),
          ip,
        }),
      };
    }),
  ];

  const refresh = useCallback(() => setRefreshVersion((value) => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    const request = ++requestRef.current;
    if (!connected || !range) {
      setError(false);
      setLoading(false);
      return;
    }
    const connectionRevision = apiClient.getConnectionRevision();
    const isCurrent = () =>
      request === requestRef.current &&
      !controller.signal.aborted &&
      connectionRevision === apiClient.getConnectionRevision();
    setLoading(true);
    setError(false);
    void usageSummaryApi
      .get(range.from, range.to, clientIP, controller.signal)
      .then((next) => {
        if (isCurrent())
          setResult({ revision: connectionRevision, rangeKey, clientIP, data: next });
      })
      .catch(() => {
        if (isCurrent()) {
          setResult(null);
          setError(true);
        }
      })
      .finally(() => {
        if (isCurrent()) setLoading(false);
      });
    return () => {
      controller.abort();
      requestRef.current += 1;
    };
  }, [connected, apiBase, managementKey, range, rangeKey, clientIP, refreshVersion, refreshSignal]);

  const totals = useMemo(() => summarize(data?.models ?? []), [data]);
  const percent = (n: number, d: number) => (d ? ((n / d) * 100).toFixed(1) + '%' : '—');
  const count = (value: number) => value.toLocaleString(i18n.resolvedLanguage);
  const currency = new Intl.NumberFormat(i18n.resolvedLanguage, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
    currencyDisplay: 'narrowSymbol',
  });
  const money = (value: number) => currency.format(value);
  const dash = '—';

  return (
    <section className={styles.section} aria-labelledby="model-usage-title" aria-busy={loading}>
      <header className={styles.header}>
        <h1 id="model-usage-title">{t('dashboard_usage.title')}</h1>
        <div className={styles.filters}>
          <div className={styles.periods} role="group" aria-label={t('dashboard_usage.period')}>
            {USAGE_PERIODS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={period === value}
                onClick={() => {
                  setPeriod(value);
                  if (value === 'custom') setDates(dates);
                }}
              >
                {t(`dashboard_usage.period_${value}`)}
              </button>
            ))}
          </div>
          <div className={styles.ipFilter}>
            <Select
              value={clientIP}
              options={ipOptions}
              onChange={setClientIP}
              ariaLabel={t('dashboard_usage.client_ip')}
            />
          </div>
          <button
            className={styles.refresh}
            type="button"
            title={t('common.refresh')}
            aria-label={t('common.refresh')}
            onClick={refresh}
            disabled={!connected || loading || !range}
          >
            <IconRefreshCw size={16} />
          </button>
        </div>
      </header>
      {period === 'custom' && (
        <div className={styles.dates}>
          <label>
            {t('dashboard_usage.from')}
            <input
              type="date"
              value={dates.start}
              max={dates.end}
              onChange={(event) => {
                setPeriod('custom');
                setDates({ ...dates, start: event.target.value });
              }}
            />
          </label>
          <span aria-hidden="true">—</span>
          <label>
            {t('dashboard_usage.to')}
            <input
              type="date"
              value={dates.end}
              min={dates.start}
              max={calendar}
              onChange={(event) => {
                setPeriod('custom');
                setDates({ ...dates, end: event.target.value });
              }}
            />
          </label>
        </div>
      )}
      {!range && (
        <p className={styles.notice} role="alert">
          {t('dashboard_usage.invalid_range')}
        </p>
      )}
      {error && period !== 'today' && (
        <p className={styles.notice} role="alert">
          {t('dashboard_usage.error')}
        </p>
      )}
      {data && !data.recordingEnabled && (
        <p className={styles.notice}>{t('dashboard_usage.recording_disabled')}</p>
      )}
      {Boolean(data?.skipped) && (
        <p className={styles.notice} role="alert">
          {t('dashboard_report.skipped', { count: data?.skipped })}
        </p>
      )}
      <div className={styles.health}>
        {period === 'today' && (
          <TodayStatus data={data} connected={connected} loading={loading} error={error} />
        )}
        {totals.failed > 0 && (
          <div className={styles.failures}>
            <strong>
              {t('dashboard_report.failed')} {count(totals.failed)}
            </strong>
            {[...totals.failures].map(([reason, n]) => (
              <span key={reason}>
                {t('dashboard_report.' + reason)} {count(n)}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className={styles.totals}>
        <div>
          <span className={styles.metricName}>
            <IconNetwork size={17} />
            {t('dashboard_usage.requests')}
          </span>
          <strong>{data ? count(totals.requests) : dash}</strong>
          <span>
            {period === 'today' ? (
              <>
                {t('dashboard_report.models')} {data ? count(data.models.length) : dash}
              </>
            ) : (
              <>
                {t('dashboard.success_rate')}{' '}
                {percent(totals.requests - totals.failed, totals.requests)}
              </>
            )}
          </span>
        </div>
        <div>
          <span className={styles.metricName}>
            <IconModelCluster size={17} />
            {t('dashboard_usage.total_tokens')}
          </span>
          <strong>{data ? count(totals.tokens) : dash}</strong>
          <span>
            {dates.start} {dates.start !== dates.end && ' – ' + dates.end}
          </span>
        </div>
        <div>
          <span className={styles.metricName}>
            <IconSidebarQuota size={17} />
            {t('dashboard_report.hit')}
          </span>
          <strong>{percent(totals.cached, totals.input)}</strong>
          <span>
            {t('dashboard_report.saved')} {totals.priced ? money(totals.savings) : dash}
          </span>
        </div>
        <div>
          <span className={styles.metricName}>
            <IconDollarSign size={17} />
            {t('dashboard_usage.cost')}
          </span>
          <strong>{totals.priced ? money(totals.cost) : dash}</strong>
          <span>
            {t('dashboard_report.coverage')} {percent(totals.priced, totals.billable)}
          </span>
          {totals.unpriced > 0 && (
            <small>{t('dashboard_usage.unpriced', { count: count(totals.unpriced) })}</small>
          )}
        </div>
      </div>
      <div className={styles.charts}>
        <UsageTrend loading={loading} data={data} count={count} money={money} />
        <UsageTPS refreshSignal={refreshSignal + refreshVersion} />
      </div>
      <UsageBreakdown
        data={data}
        count={count}
        money={money}
        rangeName={start + '_' + end}
        loading={loading}
        error={error}
      />
      {data && (
        <div className={styles.note}>
          <span>
            {t('dashboard_report.pricing')} {data.pricingDate}
          </span>
          <span>{t('dashboard_report.scope')}</span>
        </div>
      )}
    </section>
  );
}
