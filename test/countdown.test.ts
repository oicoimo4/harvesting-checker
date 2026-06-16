import { describe, it, expect } from 'vitest';
import { computeCountdown } from '@/ui/hooks/useHarvestCountdown';

describe('computeCountdown', () => {
  it('intervalSec が null なら valid:false', () => {
    expect(computeCountdown(null, 0, 0)).toEqual({
      valid: false,
      overdue: false,
      hh: 0,
      mm: 0,
      ss: 0,
    });
  });

  it('intervalSec が Infinity なら valid:false', () => {
    const result = computeCountdown(Infinity, 0, 0);
    expect(result.valid).toBe(false);
  });

  it('intervalSec が NaN なら valid:false', () => {
    const result = computeCountdown(NaN, 0, 0);
    expect(result.valid).toBe(false);
  });

  it('intervalSec が 0 以下なら valid:false', () => {
    expect(computeCountdown(0, 0, 0).valid).toBe(false);
    expect(computeCountdown(-10, 0, 0).valid).toBe(false);
  });

  it('残り時間が正なら overdue:false で hh/mm/ss を算出する', () => {
    // base=0, interval=3600+125 = 3725秒後が目標。now=0 → remaining=3725000ms
    const result = computeCountdown(3725, 0, 0);
    expect(result.valid).toBe(true);
    expect(result.overdue).toBe(false);
    expect(result.hh).toBe(1);
    expect(result.mm).toBe(2);
    expect(result.ss).toBe(5);
  });

  it('残り時間がちょうど0なら overdue:true', () => {
    const result = computeCountdown(100, 0, 100_000);
    expect(result.valid).toBe(true);
    expect(result.overdue).toBe(true);
    expect(result.hh).toBe(0);
    expect(result.mm).toBe(0);
    expect(result.ss).toBe(0);
  });

  it('残り時間が負なら overdue:true で経過時間を hh/mm/ss にする', () => {
    // base=0, interval=10秒 → 目標10000ms。now=70000ms → 経過60000ms(=1分)
    const result = computeCountdown(10, 0, 70_000);
    expect(result.valid).toBe(true);
    expect(result.overdue).toBe(true);
    expect(result.hh).toBe(0);
    expect(result.mm).toBe(1);
    expect(result.ss).toBe(0);
  });

  it('baseTimeMs を起点に正しく残り時間を計算する', () => {
    const base = 1_000_000;
    const interval = 60; // 60秒
    const now = base + 60_000 - 5000; // 5秒前
    const result = computeCountdown(interval, base, now);
    expect(result.valid).toBe(true);
    expect(result.overdue).toBe(false);
    expect(result.hh).toBe(0);
    expect(result.mm).toBe(0);
    expect(result.ss).toBe(5);
  });

  it('長時間の超過でも hh が正しく繰り上がる', () => {
    // interval=10秒、now が base+10秒から 2時間3分4秒経過
    const overdueMs = (2 * 3600 + 3 * 60 + 4) * 1000;
    const result = computeCountdown(10, 0, 10_000 + overdueMs);
    expect(result.valid).toBe(true);
    expect(result.overdue).toBe(true);
    expect(result.hh).toBe(2);
    expect(result.mm).toBe(3);
    expect(result.ss).toBe(4);
  });
});
