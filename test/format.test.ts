import { describe, it, expect } from 'vitest';
import { formatFrequency } from '@/lib/format';

const DAY = 86_400;

describe('formatFrequency（可変頻度表示）', () => {
  it('月100回未満（低頻度）は「約N日に1回」形式', () => {
    // 約4.4日に1回（例の口座相当） → 月約7回
    expect(formatFrequency(4.4 * DAY)).toContain('日に1回');
  });

  it('ちょうど月100回付近（1日3.3回）から頻度表示に切替', () => {
    // 1日5回 = 6時間に1回 → 月150回
    expect(formatFrequency(DAY / 5)).toBe('1日に約5回');
  });

  it('1日24回以上は「1時間に約N回」', () => {
    // 30分に1回 = 1日48回 → 1時間に2回
    expect(formatFrequency(1800)).toBe('1時間に約2回');
  });

  it('非有限/0以下は —', () => {
    expect(formatFrequency(0)).toBe('—');
    expect(formatFrequency(Infinity)).toBe('—');
  });

  it('境界: 月100回ちょうど(1日3.33回)は頻度表示側', () => {
    const interval = DAY / (100 / 30); // 1日 3.33回
    expect(formatFrequency(interval)).toContain('1日に約');
  });
});
