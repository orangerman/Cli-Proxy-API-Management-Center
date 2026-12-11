import { describe, expect, test } from 'bun:test';
import { normalizeDailyTPS, normalizeLiveTPS } from '@/services/api/usageTPS';

describe('TPS API normalization', () => {
  test('keeps a missing live sample distinct from a measured rate', () => {
    expect(normalizeLiveTPS({ live: { tps: null, samples: 0 }, recording_enabled: false })).toEqual(
      {
        models: [],
        point: { tps: null, samples: 0 },
        recordingEnabled: false,
      }
    );
    expect(normalizeLiveTPS({ live: { tps: 24.5, samples: 3 }, recording_enabled: true })).toEqual({
      models: [],
      point: { tps: 24.5, samples: 3 },
      recordingEnabled: true,
    });
    for (const tps of [null, 0, -1, Infinity, '20']) {
      expect(() =>
        normalizeLiveTPS({ live: { tps, samples: 3 }, recording_enabled: true })
      ).toThrow();
    }
  });

  test('preserves empty days and rejects invalid or duplicate chart dates', () => {
    const days = Array.from({ length: 7 }, (_, index) => ({
      date: `2026-11-2${index}`,
      tps: null,
      samples: 0,
    }));
    expect(normalizeDailyTPS({ days })).toEqual(days);
    expect(() => normalizeDailyTPS({ days: [days[0], ...days.slice(0, 6)] })).toThrow();
    expect(() =>
      normalizeDailyTPS({ days: [...days.slice(0, 6), { ...days[6], date: '2026-11-31' }] })
    ).toThrow();
  });
});
