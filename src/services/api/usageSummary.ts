import { apiClient } from './client';
import { isRecord } from '@/utils/helpers';

export interface ModelUsageSummary {
  model: string;
  date: string;
  device: string;
  ip: string;
  requests: number;
  failed: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  reasoningTokens: number;
  unclassifiedTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  unpricedRequests: number;
  emptyRequests: number;
  cacheSavings: number;
  failures: Record<string, number>;
  tps: number | null;
  samples: number;
  ttftMs: number | null;
  ttftSamples: number;
}

export interface UsageSummary {
  models: ModelUsageSummary[];
  days: ModelUsageSummary[];
  devices: ModelUsageSummary[];
  skipped: number;
  pricingDate: string;
  historyStart: string;
  recordingEnabled: boolean;
  clientIPs: string[];
}

const numberField = (row: Record<string, unknown>, key: string, fallback?: number): number => {
  const value = row[key] === undefined ? fallback : row[key];
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error(`Invalid usage summary field: ${key}`);
  }
  return value;
};

function normalizeRows(input: unknown, group: 'model' | 'date' | 'device') {
  if (!Array.isArray(input)) throw new Error('Invalid usage groups');
  return input.map((row): ModelUsageSummary => {
    if (!isRecord(row)) throw new Error('Invalid usage row');
    const name = row[group];
    if (group !== 'device' && (typeof name !== 'string' || !name.trim())) {
      throw new Error('Missing usage group');
    }
    const requests = numberField(row, 'requests');
    const failed = numberField(row, 'failed');
    const unpricedRequests = numberField(row, 'unpriced_requests');
    const emptyRequests = numberField(row, 'empty_requests', 0);
    if (failed > requests || unpricedRequests + emptyRequests > requests) {
      throw new Error('Invalid usage totals');
    }
    const failures = isRecord(row.failures) ? row.failures : {};
    const samples = numberField(row, 'samples', 0);
    const ttftSamples = numberField(row, 'ttft_samples', 0);
    return {
      model: typeof row.model === 'string' ? row.model : '',
      date: typeof row.date === 'string' ? row.date : '',
      device: typeof row.device === 'string' ? row.device : '',
      ip: typeof row.client_ip === 'string' ? row.client_ip : '',
      requests,
      failed,
      unpricedRequests,
      emptyRequests,
      inputTokens: numberField(row, 'input_tokens'),
      outputTokens: numberField(row, 'output_tokens'),
      cacheReadTokens: numberField(row, 'cache_read_tokens'),
      cacheWriteTokens: numberField(row, 'cache_write_tokens'),
      reasoningTokens: numberField(row, 'reasoning_tokens'),
      unclassifiedTokens: numberField(row, 'unclassified_tokens'),
      totalTokens: numberField(row, 'total_tokens'),
      estimatedCostUsd: numberField(row, 'estimated_cost_usd'),
      cacheSavings: numberField(row, 'cache_savings_usd', 0),
      failures: Object.fromEntries(
        Object.keys(failures).map((key) => [key, numberField(failures, key)])
      ),
      samples,
      ttftSamples,
      tps: samples ? numberField(row, 'tps') : null,
      ttftMs: ttftSamples ? numberField(row, 'ttft_ms') : null,
    };
  });
}

export function normalizeUsageSummary(data: unknown): UsageSummary {
  if (!isRecord(data) || !Array.isArray(data.models)) {
    throw new Error('Invalid usage summary response');
  }
  if (
    data.client_ips !== undefined &&
    (!Array.isArray(data.client_ips) ||
      data.client_ips.some((ip: unknown) => typeof ip !== 'string' || !ip.trim()))
  ) {
    throw new Error('Invalid usage summary IP addresses');
  }
  return {
    models: normalizeRows(data.models, 'model'),
    days: normalizeRows(data.days ?? [], 'date'),
    devices: normalizeRows(data.devices ?? [], 'device'),
    skipped: numberField(data, 'skipped_records', 0),
    pricingDate: typeof data.pricing_date === 'string' ? data.pricing_date : '',
    historyStart: typeof data.history_start === 'string' ? data.history_start : '',
    recordingEnabled: data.recording_enabled === true,
    clientIPs: (data.client_ips as string[] | undefined) ?? [],
  };
}

export const usageSummaryApi = {
  async get(from: string, to: string, clientIP = '', signal?: AbortSignal): Promise<UsageSummary> {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const data = await apiClient.captureConnection().get('/observability/usage/summary', {
      params: { from, to, time_zone: timeZone, ...(clientIP ? { client_ip: clientIP } : {}) },
      signal,
    });
    return normalizeUsageSummary(data);
  },
};
