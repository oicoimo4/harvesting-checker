import { describe, it, expect } from 'vitest';
import { computeActualRate } from '@/domain/actual';

describe('computeActualRate', () => {
  it('サンプル1件以下は null', () => {
    expect(computeActualRate([], 100n, 30)).toBeNull();
    expect(computeActualRate([10n], 100n, 30)).toBeNull();
  });

  it('レンジ0は null', () => {
    expect(computeActualRate([50n, 50n], 100n, 30)).toBeNull();
  });

  it('一定間隔の実績から頻度を算出（30秒ブロック）', () => {
    // 高さ 0,2880,5760 で3件 → 2間隔, span=5760ブロック
    // 1日=2880ブロック → 期待間隔 = 5760/2 = 2880ブロック = 1日
    const r = computeActualRate([0n, 2880n, 5760n], 5760n, 30);
    expect(r).not.toBeNull();
    expect(r!.sampleCount).toBe(3);
    expect(r!.perDay).toBeCloseTo(1, 6); // 1日に1回
    expect(r!.intervalSeconds).toBeCloseTo(86_400, 3); // 1日
    expect(r!.lastHeight).toBe(5760n);
  });

  it('順不同でも最古/最新で正しく計算', () => {
    const r = computeActualRate([5760n, 0n, 2880n], 6000n, 30);
    expect(r!.perDay).toBeCloseTo(1, 6);
    expect(r!.windowBlocks).toBe(6000); // currentHeight - oldest
  });

  it('実例相当: 100件が約1.256Mブロックに分散 → 約4.4日に1回', () => {
    // 等間隔近似: 99間隔を1,243,000ブロックに → interval≈12555ブロック≈4.36日
    const heights: bigint[] = [];
    for (let i = 0; i < 100; i++) heights.push(BigInt(i * 12555));
    const cur = BigInt(99 * 12555 + 200);
    const r = computeActualRate(heights, cur, 30)!;
    expect(r.intervalSeconds / 86_400).toBeGreaterThan(4);
    expect(r.intervalSeconds / 86_400).toBeLessThan(5);
  });
});
