import type { HarvestActual } from './types';

/**
 * 実際に獲得したブロックの「実時刻(epoch ms)」配列から、実測のハーベスト頻度を算出する（純粋関数）。
 * 公式ウォレットの実績表示と同じく「実際に獲った実績」から出すため、
 * 参加 importance の推定に依存せず正確。間隔は **実時刻ベース**（ブロックtimestampから厳密）。
 *
 * イベント間の平均間隔で算出する（count-1 個の間隔を実時間スパンで割る）。
 * サンプルが 1 件以下、またはスパンが 0 の場合は信頼できないため null。
 */
export function computeActualRate(timestampsMs: number[]): HarvestActual | null {
  if (timestampsMs.length < 2) return null;

  const sorted = [...timestampsMs].sort((a, b) => a - b);
  const oldest = sorted[0];
  const last = sorted[sorted.length - 1];
  const spanMs = last - oldest;
  if (spanMs <= 0) return null;

  const intervals = sorted.length - 1;
  const intervalSeconds = spanMs / 1000 / intervals;
  const perDay = 86_400 / intervalSeconds;

  return {
    sampleCount: sorted.length,
    perDay,
    intervalSeconds,
    lastHarvestAt: last,
    recentTimestamps: sorted,
  };
}
