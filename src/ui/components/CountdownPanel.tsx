/**
 * CountdownPanel — 次回ハーベスト目安までのカウントダウンを7セグ表示で見せる。
 *
 * カウントダウンは「最後にハーベストした時刻 + 予想間隔」までの残り時間。
 * 基準時刻(base)の優先順位:
 *   1) ライブ検知したハーベスト時刻 harvestLog[0].at（監視中に当選を観測した場合）
 *   2) チェーン上の最後のハーベスト実時刻 actual.lastHarvestAt（ブロックtimestampから厳密）
 *   3) 監視開始時刻 → 4) 現在時刻
 * interval は実測(actual.intervalSeconds)があれば優先し、無ければ予想(estimate.expectedSeconds)。
 */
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
  const base =
    harvestLog[0]?.at ?? result.actual?.lastHarvestAt ?? watchStartedAt ?? Date.now();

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

  const label = overdue ? t('countdownOverdueLabel') : t('countdownUntilLabel');

  return (
    <div className="card countdown-panel">
      <p className="countdown-panel__label">{label}</p>
      {/* カウントダウンと同じ6桁パネル＋専用ドットセグ(...)を常設。
          通常時: 時刻を表示し、ドットは消灯ゴースト。
          超過時: 右4桁で Soon を点灯（左2桁・コロンは消灯ゴースト）、ドットを順次点灯。 */}
      <div className="seg-soon">
        {overdue ? (
          <SevenSegDisplay text="  :So:on" color="warn" colonsOff />
        ) : (
          <SevenSegDisplay text={`${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`} color="accent" />
        )}
        <span className={`seg-dots${overdue ? ' seg-dots--active' : ''}`} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </div>
      <p className="note">
        {t('countdownChancePrefix')}
        {formatPercent(result.estimate.chanceWithin24h)}
      </p>
      <p className="note">{t('countdownNote')}</p>
    </div>
  );
}
