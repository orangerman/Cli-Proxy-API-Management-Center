import { isRecord } from '@/utils/helpers';
import { apiClient } from './client';

export interface TPSPoint {
  tps: number | null;
  samples: number;
}

export interface TPSDay extends TPSPoint {
  date: string;
}

function normalizePoint(data: unknown): TPSPoint {
  if (!isRecord(data) || typeof data.samples !== 'number' || !Number.isSafeInteger(data.samples)) {
    throw new Error('Invalid TPS sample count');
  }
  const { tps, samples } = data;
  if (
    (samples === 0 && tps === null) ||
    (samples > 0 && typeof tps === 'number' && Number.isFinite(tps) && tps > 0)
  ) {
    return { tps, samples };
  }
  throw new Error('Invalid TPS value');
}

export function normalizeLiveTPS(data: unknown) {
  if (!isRecord(data) || typeof data.recording_enabled !== 'boolean') {
    throw new Error('Invalid live TPS response');
  }
  const models = isRecord(data.models)
    ? Object.entries(data.models).map(([model, point]) => ({ model, ...normalizePoint(point) }))
    : [];
  return { point: normalizePoint(data.live), recordingEnabled: data.recording_enabled, models };
}

export function normalizeDailyTPS(data: unknown): TPSDay[] {
  if (!isRecord(data) || !Array.isArray(data.days) || data.days.length !== 7) {
    throw new Error('Invalid daily TPS response');
  }
  let previous: string | undefined;
  return data.days.map((row: unknown) => {
    if (!isRecord(row) || typeof row.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) {
      throw new Error('Invalid TPS date');
    }
    const date = new Date(row.date);
    if (
      !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== row.date ||
      (previous && previous >= row.date)
    ) {
      throw new Error('Invalid TPS date');
    }
    previous = row.date;
    return { date: row.date, ...normalizePoint(row) };
  });
}

const path = '/observability/usage/tps';

export const usageTPSApi = {
  async live(signal: AbortSignal) {
    const data = await apiClient.captureConnection().get(path, { signal });
    return normalizeLiveTPS(data);
  },
  async daily(signal: AbortSignal) {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const data = await apiClient.captureConnection().get(path, {
      params: { time_zone: timeZone },
      signal,
    });
    return normalizeDailyTPS(data);
  },
};
