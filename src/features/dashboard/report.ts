import type { ModelUsageSummary } from '@/services/api/usageSummary';

export type Group = 'models' | 'devices' | 'days';

export function summarize(rows: ModelUsageSummary[]) {
  const totals = {
    requests: 0,
    empty: 0,
    failed: 0,
    tokens: 0,
    input: 0,
    cached: 0,
    cost: 0,
    unpriced: 0,
    savings: 0,
    failures: new Map<string, number>(),
  };
  for (const row of rows) {
    totals.requests += row.requests;
    totals.empty += row.emptyRequests;
    totals.failed += row.failed;
    totals.tokens += row.totalTokens;
    totals.input += row.inputTokens;
    totals.cached += row.cacheReadTokens;
    totals.cost += row.estimatedCostUsd;
    totals.savings += row.cacheSavings;
    totals.unpriced += row.unpricedRequests;
    for (const [reason, count] of Object.entries(row.failures)) {
      totals.failures.set(reason, (totals.failures.get(reason) ?? 0) + count);
    }
  }
  const billable = totals.requests - totals.empty;
  return { ...totals, billable, priced: billable - totals.unpriced };
}

export function hasPrice(row: ModelUsageSummary) {
  return row.requests > row.emptyRequests + row.unpricedRequests;
}

export type ReportSort = {
  key:
    | 'name'
    | 'requests'
    | 'success'
    | 'tps'
    | 'ttftMs'
    | 'totalTokens'
    | 'estimatedCostUsd'
    | 'inputTokens'
    | 'outputTokens'
    | 'cacheReadTokens'
    | 'cacheWriteTokens';
  direction: 'ascending' | 'descending';
};

export function sortUsage(rows: ModelUsageSummary[], sort: ReportSort | null) {
  if (!sort) return rows;
  const { key, direction } = sort;
  const value = (row: ModelUsageSummary) => {
    if (key === 'name') return row.model || row.date || row.device || row.ip;
    if (key === 'success') return row.requests ? 1 - row.failed / row.requests : null;
    if (key === 'estimatedCostUsd' && !hasPrice(row)) return null;
    return row[key];
  };
  return [...rows].sort((a, b) => {
    const left = value(a);
    const right = value(b);
    if (left === right) return 0;
    if (left === null) return 1;
    if (right === null) return -1;
    const comparison =
      typeof left === 'string' ? left.localeCompare(String(right)) : left - Number(right);
    return direction === 'ascending' ? comparison : -comparison;
  });
}

export function reportCSV(rows: ModelUsageSummary[]) {
  const quote = (value: string | number | null) => {
    if (value === null) return '';
    if (typeof value === 'number') return String(value);
    const safe = /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
    return '"' + safe.replace(/"/g, '""') + '"';
  };
  const lines = [
    'model,date,device,ip,requests,failed,input,output,cache_read,cache_write,reasoning,total,priced_usd,unpriced_requests,zero_token_requests,cache_read_savings_usd,tps,tps_samples,ttft_ms,ttft_samples',
  ];
  for (const row of rows) {
    lines.push(
      [
        row.model,
        row.date,
        row.device,
        row.ip,
        row.requests,
        row.failed,
        row.inputTokens,
        row.outputTokens,
        row.cacheReadTokens,
        row.cacheWriteTokens,
        row.reasoningTokens,
        row.totalTokens,
        hasPrice(row) ? row.estimatedCostUsd : null,
        row.unpricedRequests,
        row.emptyRequests,
        hasPrice(row) ? row.cacheSavings : null,
        row.tps,
        row.samples,
        row.ttftMs,
        row.ttftSamples,
      ]
        .map(quote)
        .join(',')
    );
  }
  return '\uFEFF' + lines.join('\r\n');
}

export function downloadReport(rows: ModelUsageSummary[], name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([reportCSV(rows)], { type: 'text/csv;charset=utf-8' }));
  link.download = name + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
