import type { CodexQuotaWindow } from '@/types';

const minute = 60_000;

// Project the average consumption in this reset window. Hide sparse or stale observations.
export function estimateExhaustion(
  window: Pick<CodexQuotaWindow, 'periodHours' | 'resetAtMs' | 'usedPercent'>,
  observedAt: string | null | undefined,
  now: number
): number | null {
  const { periodHours, resetAtMs, usedPercent } = window;
  if (!observedAt || !periodHours || !resetAtMs || !usedPercent || usedPercent >= 100) return null;
  const observed = Date.parse(observedAt);
  const start = resetAtMs - periodHours * 60 * minute;
  const elapsed = observed - start;
  if (elapsed < 10 * minute || now - observed > 30 * minute || observed > now + minute) return null;
  const end = start + elapsed * (100 / usedPercent);
  return end > now && end < resetAtMs ? end : null;
}
