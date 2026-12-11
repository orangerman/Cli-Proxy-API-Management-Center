import { expect, test } from 'bun:test';
import { normalizeUsageSummary } from '@/services/api/usageSummary';
import { hasPrice, summarize, reportCSV } from '@/features/dashboard/report';
import { estimateExhaustion } from '@/features/quota/estimateExhaustion';

const row = {
  model: '=SUM(1,2)',
  requests: 5,
  failed: 1,
  empty_requests: 1,
  unpriced_requests: 4,
  total_tokens: 120,
  input_tokens: 100,
  output_tokens: 20,
  reasoning_tokens: 4,
  cache_read_tokens: 50,
  cache_write_tokens: 10,
  unclassified_tokens: 0,
  estimated_cost_usd: 0,
  failures: { limit: 1 },
  tps: 25,
  samples: 2,
  ttft_ms: 400,
  ttft_samples: 2,
};

test('zero-token failures cannot turn unknown pricing into a zero dollar estimate', () => {
  const data = normalizeUsageSummary({
    models: [row],
    devices: [{ ...row, device: 'mini' }],
    days: [{ ...row, date: '2026-12-11' }],
  });
  expect(hasPrice(data.models[0])).toBe(false);
  const totals = summarize(data.models);
  expect(totals.priced).toBe(0);
  expect(totals.billable).toBe(4);
  expect(totals.failures.get('limit')).toBe(1);
  expect(data.days[0].ttftMs).toBe(400);
  expect(data.devices[0].tps).toBe(25);
  const csv = reportCSV(data.models);
  expect(csv).toContain("'=SUM(1,2)");
  expect(csv).toContain('120,,4,1,,25,2,400,2');
  expect(() => normalizeUsageSummary({ models: [{ ...row, empty_requests: 2 }] })).toThrow();
});

test('quota projections require fresh observations before the reset', () => {
  const time = Date.UTC(2026, 11, 12, 8);
  const sample = { usedPercent: 50, periodHours: 5, resetAtMs: time + 4 * 3600000 };
  const observed = new Date(time).toISOString();
  expect(estimateExhaustion(sample, observed, time)).toBe(time + 3600000);
  expect(estimateExhaustion({ ...sample, usedPercent: 15 }, observed, time)).toBeNull();
  expect(estimateExhaustion(sample, observed, time + 31 * 60000)).toBeNull();
  expect(estimateExhaustion(sample, undefined, time)).toBeNull();
});
