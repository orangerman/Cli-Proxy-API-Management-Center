import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18n from '@/i18n';
import { TodayStatus } from '@/features/dashboard/components/TodayStatus';
import { normalizeUsageSummary } from '@/services/api/usageSummary';

function summary(requests: number, failed: number) {
  return normalizeUsageSummary({
    recording_enabled: true,
    models: [
      {
        model: 'test',
        requests,
        failed,
        input_tokens: 0,
        output_tokens: 0,
        cache_read_tokens: 0,
        cache_write_tokens: 0,
        reasoning_tokens: 0,
        unclassified_tokens: 0,
        total_tokens: 0,
        estimated_cost_usd: 0,
        unpriced_requests: 0,
      },
    ],
  });
}

const render = (data: ReturnType<typeof summary> | null, overrides = {}) =>
  renderToStaticMarkup(
    createElement(TodayStatus, {
      data,
      connected: true,
      loading: false,
      error: false,
      ...overrides,
    })
  );

describe('today stability strip', () => {
  test('keeps a neutral border without a colored status accent', () => {
    const styles = readFileSync(
      'src/features/dashboard/components/TodayStatus.module.scss',
      'utf8'
    );
    expect(styles).toContain('border: 1px solid var(--border-color)');
    expect(styles).not.toContain('border-left:');
    expect(styles).not.toContain('--status-color');
  });

  test('uses aggregate request success rate and the existing verdict thresholds', () => {
    for (const [failed, tone] of [
      [5, 'good'],
      [6, 'warning'],
      [20, 'warning'],
      [21, 'critical'],
    ] as const) {
      const markup = render(summary(100, failed));
      expect(markup).toContain(`data-tone="${tone}"`);
      expect(markup).toContain(i18n.t(`dashboard.hero_verdict_${tone}`));
    }
    const data = summary(90, 0);
    data.models.push({ ...summary(10, 10).models[0], model: 'other' });
    expect(render(data)).toContain('90%');
    expect(render(data)).toContain('data-tone="warning"');
  });

  test('does not present missing, loading, failed or offline data as healthy', () => {
    expect(render(summary(0, 0))).toContain(i18n.t('dashboard.hero_verdict_idle'));
    expect(render(null)).not.toContain(i18n.t('dashboard.hero_verdict_good'));
    for (const overrides of [{ loading: true }, { error: true }, { connected: false }]) {
      const markup = render(summary(100, 0), overrides);
      expect(markup).toContain('data-tone="idle"');
      expect(markup).not.toContain('100%');
      expect(markup).not.toContain(i18n.t('dashboard.hero_verdict_good'));
    }
  });

  test('defaults to today and limits the strip to that preset with explicit pricing coverage', () => {
    const source = readFileSync('src/features/dashboard/components/ModelUsage.tsx', 'utf8');
    expect(source).toContain("useState<UsagePeriod>('today')");
    expect(source).toContain("presetUsageDates('today')");
    expect(source).toContain("period === 'today' &&");
    expect(source).toContain('dashboard_usage.unpriced');
    expect(source).not.toContain('dashboard_usage.unclassified');
  });
});
