import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { UsageSummary, ModelUsageSummary } from '@/services/api/usageSummary';
import { downloadReport, hasPrice, type Group } from '../report';
import styles from './ModelUsage.module.scss';

interface Props {
  data: UsageSummary | null;
  count: (n: number) => string;
  money: (n: number) => string;
}

export function UsageTrend({ data, count, money }: Props) {
  const { t, i18n } = useTranslation();
  const [metric, setMetric] = useState<'total_tokens' | 'cost'>('total_tokens');
  const [highlight, setHighlight] = useState<string>();
  const byDay = (data?.days.length ?? 0) > 1;
  const cost = metric === 'cost';
  const value = (row: ModelUsageSummary) => (cost ? row.estimatedCostUsd : row.totalTokens);
  const models = data?.models ?? [];
  const rows = byDay
    ? (data?.days ?? [])
    : [...models].sort((a, b) => value(b) - value(a)).slice(0, 6);
  const total = models.reduce((sum, row) => sum + value(row), 0);
  const peak = Math.max(...rows.map(value)) || 1;
  const display = (row: ModelUsageSummary) =>
    cost
      ? hasPrice(row)
        ? money(value(row)) + (row.unpricedRequests ? ' *' : '')
        : '—'
      : count(value(row));
  const compact = new Intl.NumberFormat(i18n.resolvedLanguage, {
    notation: 'compact',
    maximumFractionDigits: 1,
  });
  const selected = rows.find((row) => row.date === highlight) ?? rows[rows.length - 1];
  return (
    <div className={styles.trend}>
      <header className={styles.header}>
        <h2>{t(byDay ? 'dashboard_report.trend' : 'dashboard_report.distribution')}</h2>
        <div className={styles.periods}>
          {(['total_tokens', 'cost'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={metric === k} onClick={() => setMetric(k)}>
              {t('dashboard_usage.' + k)}
            </button>
          ))}
        </div>
      </header>
      {!rows.length ? (
        <p className={styles.empty}>{data ? t('dashboard_usage.empty') : '—'}</p>
      ) : byDay && selected ? (
        <>
          <div className={styles.readout}>
            <time>{selected.date}</time>
            <strong>{display(selected)}</strong>
          </div>
          <div className={styles.plot}>
            <div className={styles.scale}>
              {[1, 0.5, 0].map((n) => (
                <span key={n}>
                  {cost ? '$' : ''}
                  {compact.format(peak * n)}
                </span>
              ))}
            </div>
            <div className={styles.bars}>
              {rows.map((row) => (
                <button
                  key={row.date}
                  type="button"
                  aria-label={row.date + ' ' + display(row)}
                  title={row.date + ' · ' + display(row)}
                  data-selected={selected === row}
                  onMouseEnter={() => setHighlight(row.date)}
                  onClick={() => setHighlight(row.date)}
                  onFocus={() => setHighlight(row.date)}
                >
                  <span
                    style={{
                      height: (value(row) / peak) * 100 + '%',
                      minHeight: value(row) > 0 ? 2 : 0,
                    }}
                  />
                </button>
              ))}
            </div>
          </div>
          <div className={styles.axis}>
            {[0, Math.floor(rows.length / 2), rows.length - 1]
              .filter((i, j, a) => a.indexOf(i) === j)
              .map((i) => (
                <time key={i}>{rows[i].date.slice(5)}</time>
              ))}
          </div>
        </>
      ) : (
        <div className={styles.distribution}>
          {rows.map((row) => (
            <div key={row.model}>
              <div>
                <span>{row.model}</span>
                <strong>
                  {display(row)}
                  {total > 0 && (!cost || hasPrice(row)) && (
                    <span className={styles.share}>{((value(row) / total) * 100).toFixed(1)}%</span>
                  )}
                </strong>
              </div>
              <div className={styles.track}>
                <span style={{ width: (value(row) / peak) * 100 + '%' }} />
              </div>
            </div>
          ))}
        </div>
      )}
      {cost && models.some((row) => row.unpricedRequests > 0) && (
        <small>* {t('dashboard_report.partial')}</small>
      )}
    </div>
  );
}

export function UsageBreakdown({
  data,
  count,
  money,
  rangeName,
  loading,
  error,
}: Props & { rangeName: string; loading: boolean; error: boolean }) {
  const { t } = useTranslation();
  const [group, setGroup] = useState<Group>('models');
  const rows = data?.[group] ?? [];
  const groups: Group[] = ['models', 'devices', 'days'];
  return (
    <section className={styles.breakdown}>
      <header className={styles.header}>
        <div className={styles.periods}>
          {groups.map((k) => (
            <button key={k} type="button" aria-pressed={group === k} onClick={() => setGroup(k)}>
              {t('dashboard_report.' + k)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={styles.refresh}
          disabled={!rows.length}
          onClick={() => downloadReport(rows, 'usage-' + group + '-' + rangeName)}
        >
          {t('dashboard_report.export')}
        </button>
      </header>
      <div className={styles.tableWrap}>
        <table>
          <thead>
            <tr>
              <th scope="col">{t('dashboard_report.' + group)}</th>
              <th scope="col">{t('dashboard_usage.requests')}</th>
              <th scope="col">{t('dashboard.success_rate')}</th>
              <th scope="col">{t('dashboard_report.speed')}</th>
              <th scope="col">{t('dashboard_report.ttft')}</th>
              <th scope="col">{t('dashboard_usage.total_tokens')}</th>
              <th scope="col">{t('dashboard_usage.cost')}</th>
              <th scope="col">{t('dashboard_usage.input')}</th>
              <th scope="col">{t('dashboard_usage.output')}</th>
              <th scope="col">{t('dashboard_usage.cache_read')}</th>
              <th scope="col">{t('dashboard_usage.cache_write')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const label =
                row.model || row.date || row.device || t('dashboard_usage.caller_unknown');
              return (
                <tr key={JSON.stringify([label, row.ip])}>
                  <th scope="row" title={label}>
                    {label}
                    {row.ip && row.ip !== label && <span className={styles.ip}>{row.ip}</span>}
                  </th>
                  <td>{count(row.requests)}</td>
                  <td>
                    {row.requests ? ((1 - row.failed / row.requests) * 100).toFixed(1) + '%' : '—'}
                  </td>
                  <td title={t('dashboard_tps.samples', { value: row.samples })}>
                    {row.tps === null ? '—' : row.tps.toFixed(1)}
                  </td>
                  <td title={t('dashboard_tps.samples', { value: row.ttftSamples })}>
                    {row.ttftMs === null ? '—' : Math.round(row.ttftMs) + ' ms'}
                  </td>
                  <td>{count(row.totalTokens)}</td>
                  <td>
                    {hasPrice(row) ? money(row.estimatedCostUsd) : '—'}
                    {row.unpricedRequests > 0 && (
                      <small>
                        {t('dashboard_usage.unpriced', { count: count(row.unpricedRequests) })}
                      </small>
                    )}
                  </td>
                  <td>{count(row.inputTokens)}</td>
                  <td
                    title={t('dashboard_usage.reasoning_detail', {
                      count: count(row.reasoningTokens),
                    })}
                  >
                    {count(row.outputTokens)}
                  </td>
                  <td>{count(row.cacheReadTokens)}</td>
                  <td>{count(row.cacheWriteTokens)}</td>
                </tr>
              );
            })}
            {!rows.length && (
              <tr>
                <td colSpan={11} className={styles.empty}>
                  {loading ? t('common.loading') : error ? '—' : t('dashboard_usage.empty')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
