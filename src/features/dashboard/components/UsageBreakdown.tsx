import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { UsageSummary, ModelUsageSummary } from '@/services/api/usageSummary';
import { IconDownload, IconChevronUp, IconChevronDown } from '@/components/ui/icons';
import {
  downloadReport,
  hasPrice,
  sortUsage,
  summarize,
  type Group,
  type ReportSort,
} from '../report';
import styles from './ModelUsage.module.scss';

interface Props {
  data: UsageSummary | null;
  count: (n: number) => string;
  money: (n: number) => string;
}

const colors = ['var(--primary-color)', '#39c5cf', '#a475f9', '#2da44e', '#e3b341', '#f778ba'];

export function UsageTrend({ data, count, money, loading }: Props & { loading: boolean }) {
  const { t, i18n } = useTranslation();
  const [metric, setMetric] = useState<'total_tokens' | 'cost'>('total_tokens');
  const [highlight, setHighlight] = useState<string>();
  const [activeModel, setActiveModel] = useState<string>();
  const byDay = (data?.days.length ?? 0) > 1;
  const cost = metric === 'cost';
  const value = (row: ModelUsageSummary) => (cost ? row.estimatedCostUsd : row.totalTokens);
  const models = data?.models ?? [];
  const ranked = byDay ? [] : [...models].sort((a, b) => value(b) - value(a));
  const rows = byDay ? (data?.days ?? []) : ranked.slice(0, colors.length);
  const rest = ranked.length > rows.length ? summarize(ranked.slice(rows.length)) : null;
  const other = rest ? (cost ? rest.cost : rest.tokens) : 0;
  const total = rows.reduce((sum, row) => sum + value(row), other);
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
  const active = rows.find((row) => row.model === activeModel);
  const slices: string[] = [];
  let end = 0;
  if (!byDay && total > 0) {
    for (const [index, row] of rows.entries()) {
      const start = end;
      end += (value(row) / total) * 100;
      if (end === start) continue;
      const gap = Math.min(0.45, (end - start) / 5);
      const color = active && active !== row ? 'var(--border-primary)' : colors[index];
      slices.push(`${color} ${start}% ${end - gap}%`, `var(--surface) ${end - gap}% ${end}%`);
    }
    // Requests outside the top six still count towards the full circle.
    slices.push(`var(--border-color) ${end}% 100%`);
  }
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
        <p className={styles.empty}>
          {loading ? t('common.loading') : data ? t('dashboard_usage.empty') : '—'}
        </p>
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
          <div
            className={styles.ring}
            style={{
              background: slices.length ? 'conic-gradient(' + slices.join(',') + ')' : undefined,
            }}
            aria-hidden="true"
          >
            <div>
              <strong>
                {active && total > 0 && (!cost || hasPrice(active))
                  ? ((value(active) / total) * 100).toFixed(1) + '%'
                  : count(models.length)}
              </strong>
              <span>
                {active && total > 0 && (!cost || hasPrice(active))
                  ? active.model
                  : t('dashboard_report.models')}
              </span>
            </div>
          </div>
          <div className={styles.legend}>
            {rows.map((row, index) => (
              <button
                type="button"
                key={row.model}
                aria-pressed={active === row}
                title={row.model}
                onClick={() => setActiveModel(active === row ? undefined : row.model)}
              >
                <i style={{ background: colors[index] }} />
                <span>{row.model}</span>
                <strong>{display(row)}</strong>
                <span className={styles.share}>
                  {total > 0 && (!cost || hasPrice(row))
                    ? ((value(row) / total) * 100).toFixed(1) + '%'
                    : '—'}
                </span>
              </button>
            ))}
            {rest && (
              <div className={styles.other}>
                <i style={{ background: 'var(--border-color)' }} />
                <span>{t('dashboard_report.other')}</span>
                <strong>
                  {cost
                    ? rest.priced
                      ? money(other) + (rest.unpriced ? ' *' : '')
                      : '—'
                    : count(other)}
                </strong>
                <span className={styles.share}>
                  {total && (!cost || rest.priced) ? ((other / total) * 100).toFixed(1) + '%' : '—'}
                </span>
              </div>
            )}
          </div>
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
  const [sort, setSort] = useState<ReportSort | null>(null);
  const rows = sortUsage(data?.[group] ?? [], sort);
  const columns = [
    ['name', 'dashboard_report.' + group],
    ['requests', 'dashboard_usage.requests'],
    ['success', 'dashboard.success_rate'],
    ['tps', 'dashboard_report.speed'],
    ['ttftMs', 'dashboard_report.ttft'],
    ['totalTokens', 'dashboard_usage.total_tokens'],
    ['estimatedCostUsd', 'dashboard_usage.cost'],
    ['inputTokens', 'dashboard_usage.input'],
    ['outputTokens', 'dashboard_usage.output'],
    ['cacheReadTokens', 'dashboard_usage.cache_read'],
    ['cacheWriteTokens', 'dashboard_usage.cache_write'],
  ] as const;
  const groups: Group[] = ['models', 'devices', 'days'];
  return (
    <section className={styles.breakdown}>
      <header className={styles.header}>
        <div className={styles.periods}>
          {groups.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={group === k}
              onClick={() => {
                setGroup(k);
                setSort(null);
              }}
            >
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
          <IconDownload size={15} />
          {t('dashboard_report.export')}
        </button>
      </header>
      <div className={styles.tableWrap}>
        <table>
          <thead>
            <tr>
              {columns.map(([key, label]) => {
                const direction = sort?.key === key ? sort.direction : undefined;
                const Arrow = direction === 'ascending' ? IconChevronUp : IconChevronDown;
                return (
                  <th scope="col" key={key} aria-sort={direction}>
                    <button
                      type="button"
                      onClick={() =>
                        setSort({
                          key,
                          direction:
                            direction === 'descending' || (!direction && key === 'name')
                              ? 'ascending'
                              : 'descending',
                        })
                      }
                    >
                      {t(label)} <Arrow size={12} />
                    </button>
                  </th>
                );
              })}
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
          </tbody>
        </table>
      </div>
      {!rows.length && (
        <p className={styles.empty}>
          {loading ? t('common.loading') : error ? '—' : t('dashboard_usage.empty')}
        </p>
      )}
    </section>
  );
}
