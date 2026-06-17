/**
 * EstimateCard — ハーベスト目安（間隔・確率）をアニメ付きで表示。
 * framer-motion でカード出現、数値カウントアップ（useCountUp 経由）。
 * `prefers-reduced-motion` を尊重する。
 */
import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { HarvestActual, HarvestEstimate } from '@/domain/types';
import { formatInterval, formatFrequency, formatPercent, formatImportanceAsXym } from '@/lib/format';

/** 月100回以上（≒1日3.3回以上）の高頻度か。高頻度は「1日に約N回」を静的表示する */
function isHighFrequency(intervalSeconds: number): boolean {
  return Number.isFinite(intervalSeconds) && intervalSeconds > 0 && 86_400 / intervalSeconds >= 100 / 30;
}
import { useCountUp } from '@/ui/hooks/useCountUp';
import { t } from '@/lib/i18n';

interface Props {
  estimate: HarvestEstimate;
  /** 実測のハーベスト頻度（履歴がある場合のみ）。あれば予想より優先して見せる */
  actual?: HarvestActual | null;
}

/**
 * 実績の実時刻(epoch ms)配列から「直近のハーベスト日時」と「今月のハーベスト回数」を求める。
 * ブロック timestamp 由来なので厳密。
 */
function useActualDetail(actual: HarvestActual | null | undefined) {
  return useMemo(() => {
    if (!actual || actual.recentTimestamps.length === 0) return null;
    const lastAt = actual.lastHarvestAt;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    // サンプル内の今月分（実数）
    const exactThisMonth = actual.recentTimestamps.filter((ms) => ms >= startOfMonth).length;
    // 直近100件サンプルの最古が月初より前なら今月を完全にカバー＝実数。
    // そうでなければ高頻度で頭打ちなので、実測レート×今月経過日数で推定する。
    const oldestSample = Math.min(...actual.recentTimestamps);
    const covered = oldestSample <= startOfMonth;

    if (covered) {
      return { lastAt, thisMonth: exactThisMonth, thisMonthEstimated: false };
    }
    const daysElapsed = (now.getTime() - startOfMonth) / 86_400_000;
    const estimated = Math.max(exactThisMonth, Math.round(actual.perDay * daysElapsed));
    return { lastAt, thisMonth: estimated, thisMonthEstimated: true };
  }, [actual]);
}

/** カウントアップした数値を formatPercent に渡すためのラッパー */
function AnimatedPercent({ value }: { value: number }) {
  const reduced = useReducedMotion() ?? false;
  const animated = useCountUp(value, reduced, { duration: 1000 });
  return <>{formatPercent(animated)}</>;
}

/** カウントアップした expectedSeconds を formatInterval に渡すラッパー */
function AnimatedInterval({ seconds }: { seconds: number }) {
  const reduced = useReducedMotion() ?? false;
  const animated = useCountUp(seconds, reduced, { duration: 1200 });
  return <>{formatInterval(animated)}</>;
}

export function EstimateCard({ estimate, actual }: Props) {
  const reduced = useReducedMotion();
  const detail = useActualDetail(actual);

  return (
    <motion.div
      className="card"
      initial={reduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.3, delay: 0.05 }}
    >
      <h2>{t('estimateTitle')}</h2>

      {/* 実測実績があれば最優先で表示（公式ウォレット流の実績ベース） */}
      {actual && (
        <div className="actual-box">
          <span className="actual-box__label">{t('actualLabel')}</span>
          <span className="actual-box__value">{formatFrequency(actual.intervalSeconds)}</span>
          <span className="note">
            {t('actualSamplePrefix')}
            {actual.sampleCount}
            {t('actualSampleSuffix')}
          </span>
          {detail && (
            <>
              <span className="note">
                {t('actualLastLabel')}: {new Date(detail.lastAt).toLocaleString('ja-JP')}
              </span>
              <span className="note">
                {t('actualThisMonthLabel')}: {detail.thisMonthEstimated ? '約' : ''}
                {detail.thisMonth} {t('actualCountUnit')}
                {detail.thisMonthEstimated && t('actualThisMonthEstimatedSuffix')}
              </span>
            </>
          )}
        </div>
      )}

      {estimate.eligible ? (
        <div className="estimate-box">
          {actual && <p className="note">{t('estimateModelLabel')}</p>}
          <p className="estimate-main">
            {isHighFrequency(estimate.expectedSeconds) ? (
              formatFrequency(estimate.expectedSeconds)
            ) : (
              <AnimatedInterval seconds={estimate.expectedSeconds} />
            )}
          </p>
          <dl className="kv">
            <dt>{t('probPerBlock')}</dt>
            <dd>
              <AnimatedPercent value={estimate.probabilityPerBlock} />
            </dd>
            <dt>{t('prob24h')}</dt>
            <dd>
              <AnimatedPercent value={estimate.chanceWithin24h} />
            </dd>
            <dt>{t('participatingLabel')}</dt>
            <dd>
              {formatPercent(estimate.participatingRatio)}
              <span className="note">
                {' '}
                （
                {t(
                  estimate.participatingSource === 'nodewatch'
                    ? 'sourceNodewatch'
                    : 'sourceDifficulty',
                )}
                ）
              </span>
            </dd>
            <dt>{t('participatingAmountLabel')}</dt>
            <dd>約 {formatImportanceAsXym(estimate.participatingImportance)}</dd>
          </dl>
          {estimate.reason && <p className="warn">{estimate.reason}</p>}
          <p className="note">{t('estimateNote')}</p>
          <p className="note">{t('participatingNote')}</p>
        </div>
      ) : (
        <p className="warn">{estimate.reason}</p>
      )}
    </motion.div>
  );
}
