/**
 * useHarvestCountdown — ハーベスト目安までのカウントダウン計算。
 *
 * 純粋関数 `computeCountdown` を分離してテスト容易にしている。
 * フックは 1 秒ごとに `Date.now()` を読み直し、毎 tick `computeCountdown` を
 * 再計算する（前回値からの差分加算は行わない）。これにより、裏タブで
 * setInterval が間引かれてもズレが蓄積せず、復帰時に実時刻へ即座に追従する。
 */
import { useEffect, useState } from 'react';

export interface CountdownResult {
  /** intervalSec が有効な数値（有限・正）かどうか */
  valid: boolean;
  /** 残り時間が 0 以下（目安を超過中）かどうか */
  overdue: boolean;
  hh: number;
  mm: number;
  ss: number;
}

const INVALID_RESULT: CountdownResult = { valid: false, overdue: false, hh: 0, mm: 0, ss: 0 };

/**
 * 純粋計算: baseTimeMs から intervalSec 秒後を目標時刻とし、nowMs との差分を
 * hh/mm/ss に分解する。
 *
 * @param intervalSec 期待間隔(秒)。null・非有限・0以下は無効。
 * @param baseTimeMs カウントダウンの基準時刻(epoch ms)。
 * @param nowMs 現在時刻(epoch ms)。
 */
export function computeCountdown(
  intervalSec: number | null,
  baseTimeMs: number,
  nowMs: number,
): CountdownResult {
  if (intervalSec === null || !Number.isFinite(intervalSec) || intervalSec <= 0) {
    return INVALID_RESULT;
  }

  const remaining = baseTimeMs + intervalSec * 1000 - nowMs;
  const overdue = remaining <= 0;

  const absMs = Math.abs(remaining);
  const totalSeconds = Math.floor(absMs / 1000);
  const hh = Math.floor(totalSeconds / 3600);
  const mm = Math.floor((totalSeconds % 3600) / 60);
  const ss = totalSeconds % 60;

  return { valid: true, overdue, hh, mm, ss };
}

/**
 * 1秒ごとに現在時刻を読み直し、computeCountdown の結果を返すフック。
 * 裏タブでのスロットリング/ドリフトに耐えるため、tick ごとに Date.now() を
 * 取り直して毎回フルに再計算する（蓄積誤差を持たない）。
 */
export function useHarvestCountdown(
  intervalSec: number | null,
  baseTimeMs: number,
): CountdownResult {
  const [result, setResult] = useState<CountdownResult>(() =>
    computeCountdown(intervalSec, baseTimeMs, Date.now()),
  );

  useEffect(() => {
    setResult(computeCountdown(intervalSec, baseTimeMs, Date.now()));

    const id = setInterval(() => {
      setResult(computeCountdown(intervalSec, baseTimeMs, Date.now()));
    }, 1000);

    return () => clearInterval(id);
  }, [intervalSec, baseTimeMs]);

  return result;
}
