import { describe, it, expect } from 'vitest';
import { computeActualRate } from '@/domain/actual';

const DAY = 86_400_000; // 1日 ms
const BASE = Date.UTC(2026, 5, 1, 0, 0, 0); // 2026-06-01

describe('computeActualRate（実時刻ベース）', () => {
  it('サンプル1件以下は null', () => {
    expect(computeActualRate([])).toBeNull();
    expect(computeActualRate([BASE])).toBeNull();
  });

  it('スパン0は null', () => {
    expect(computeActualRate([BASE, BASE])).toBeNull();
  });

  it('1日間隔×3 → perDay≈1 / interval≈86400s / lastHarvestAt=最新', () => {
    const r = computeActualRate([BASE, BASE + DAY, BASE + 2 * DAY])!;
    expect(r.sampleCount).toBe(3);
    expect(r.perDay).toBeCloseTo(1, 6);
    expect(r.intervalSeconds).toBeCloseTo(86_400, 3);
    expect(r.lastHarvestAt).toBe(BASE + 2 * DAY);
    expect(r.recentTimestamps).toEqual([BASE, BASE + DAY, BASE + 2 * DAY]);
  });

  it('順不同でも昇順整列・最新時刻を正しく算出', () => {
    const r = computeActualRate([BASE + 2 * DAY, BASE, BASE + DAY])!;
    expect(r.recentTimestamps[0]).toBe(BASE);
    expect(r.lastHarvestAt).toBe(BASE + 2 * DAY);
    expect(r.perDay).toBeCloseTo(1, 6);
  });

  it('実例相当: 100件が約436日に分散 → 約4.4日に1回', () => {
    const stepMs = 4.4 * DAY;
    const times: number[] = [];
    for (let i = 0; i < 100; i++) times.push(BASE + i * stepMs);
    const r = computeActualRate(times)!;
    expect(r.intervalSeconds / 86_400).toBeCloseTo(4.4, 1);
  });
});
