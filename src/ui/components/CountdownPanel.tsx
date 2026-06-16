/**
 * CountdownPanel — 次回ハーベスト目安までのカウントダウンを7セグ表示で見せる。
 *
 * カウントダウンは「最後にハーベストした時刻 + 予想間隔」までの残り時間。
 * 基準時刻(base)の優先順位:
 *   1) ライブ検知したハーベスト時刻 harvestLog[0].at（監視中に当選を観測した場合）
 *   2) チェーン上の最後のハーベスト時刻（actual.lastHeight から逆算。起動直後でも効く）
 *   3) 監視開始時刻 → 4) 現在時刻
 * interval は実測(actual.intervalSeconds)があれば優先し、無ければ予想(estimate.expectedSeconds)。
 */
import { useMemo } from 'react';
import type { HarvestEvent, HarvestResultSnapshot } from '@/store/appStore';
import { useHarvestCountdown } from '@/ui/hooks/useHarvestCountdown';
import { SevenSegDisplay } from '@/ui/components/SevenSegDisplay';
import { formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';

interface Props {
  result: HarvestResultSnapshot;
  harvestLog: HarvestEvent[];
  watchStartedAt: number | null;
}

function pad2(n: number): string {
  return n.toString().padStart(2, '0');
}

export function CountdownPanel({ result, harvestLog, watchStartedAt }: Props) {
  const interval = result.actual?.intervalSeconds ?? result.estimate.expectedSeconds;

  // チェーン上の最後のハーベスト時刻を逆算（result 取得時点を基準に、最後の当選ブロックからの
  // 経過ブロック数 × ブロック時間で推定）。result が変わった時だけ再計算して安定させる。
  const lastHarvestAtFromChain = useMemo(() => {
    const a = result.actual;
    if (!a) return null;
    const blocksSince = Number(result.params.height - a.lastHeight);
    if (!(blocksSince >= 0)) return null;
    return Date.now() - blocksSince * result.params.blockTargetSeconds * 1000;
  }, [result]);

  const base = harvestLog[0]?.at ?? lastHarvestAtFromChain ?? watchStartedAt ?? Date.now();

  const ineligible =
    result.estimate.eligible === false || !Number.isFinite(interval) || interval <= 0;

  if (ineligible) {
    return (
      <div className="card countdown-panel">
        <p className="warn">{t('countdownIneligible')}</p>
      </div>
    );
  }

  return <CountdownPanelActive interval={interval} base={base} result={result} />;
}

function CountdownPanelActive({
  interval,
  base,
  result,
}: {
  interval: number;
  base: number;
  result: HarvestResultSnapshot;
}) {
  const { valid, overdue, hh, mm, ss } = useHarvestCountdown(interval, base);

  if (!valid) {
    return (
      <div className="card countdown-panel">
        <p className="warn">{t('countdownIneligible')}</p>
      </div>
    );
  }

  // 予想時刻を過ぎたら（確率的に「そろそろ」）同じ7セグ表示で SOON を出す。
  const text = overdue ? 'SOON' : `${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`;
  const label = overdue ? t('countdownOverdueLabel') : t('countdownUntilLabel');

  return (
    <div className="card countdown-panel">
      <p className="countdown-panel__label">{label}</p>
      <SevenSegDisplay text={text} color={overdue ? 'warn' : 'accent'} />
      <p className="note">
        {t('countdownChancePrefix')}
        {formatPercent(result.estimate.chanceWithin24h)}
      </p>
      <p className="note">{t('countdownNote')}</p>
    </div>
  );
}
