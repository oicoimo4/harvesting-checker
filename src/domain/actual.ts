import type { HarvestActual } from './types';

/**
 * 実際に獲得したブロック高の配列から、実測のハーベスト頻度を算出する（純粋関数）。
 * 公式ウォレットの実績表示と同じく「実際に獲った実績」から出すため、
 * 参加 importance の推定に依存せず最も正確。
 *
 * イベント間の平均間隔で算出する（count-1 個の間隔を span で割る）。
 * サンプルが 1 件以下、またはレンジが 0 の場合は信頼できないため null。
 */
export function computeActualRate(
  heights: bigint[],
  currentHeight: bigint,
  blockTargetSeconds: number,
): HarvestActual | null {
  if (heights.length < 2 || blockTargetSeconds <= 0) return null;

  const sorted = [...heights].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const oldest = sorted[0];
  const last = sorted[sorted.length - 1];
  const spanBlocks = Number(last - oldest);
  if (spanBlocks <= 0) return null;

  const intervals = heights.length - 1;
  const blocksPerDay = 86_400 / blockTargetSeconds;
  const perDay = (intervals / spanBlocks) * blocksPerDay;
  const intervalSeconds = (spanBlocks / intervals) * blockTargetSeconds;

  return {
    sampleCount: heights.length,
    windowBlocks: Number(currentHeight - oldest),
    perDay,
    intervalSeconds,
    lastHeight: last,
  };
}
