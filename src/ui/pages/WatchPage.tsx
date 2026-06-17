/**
 * WatchPage — 検知・カウントダウンタブ。
 * store の lastResult / harvestLog / watching / watchStartedAt を購読し、
 * CountdownPanel と監視ステータスバッジを表示する。
 * harvestLog の件数増加（新規ハーベスト検知）をトリガに効果音と祝福表示を出す。
 */
import { useEffect, useRef, useState } from 'react';
import { useAppStore } from '@/store/appStore';
import { CountdownPanel } from '@/ui/components/CountdownPanel';
import { HarvestCelebration } from '@/ui/components/HarvestCelebration';
import { HarvestStatusBadge } from '@/ui/components/HarvestStatusBadge';
import { playHarvestChime } from '@/ui/sound/harvestSound';
import { t } from '@/lib/i18n';

/** 祝福表示を出しておく時間(ms) */
const CELEBRATION_DURATION_MS = 4000;

export function WatchPage() {
  const lastResult = useAppStore((s) => s.lastResult);
  const harvestLog = useAppStore((s) => s.harvestLog);
  const watching = useAppStore((s) => s.watching);
  const watchStartedAt = useAppStore((s) => s.watchStartedAt);

  const [celebrating, setCelebrating] = useState(false);
  const prevLogLengthRef = useRef(harvestLog.length);

  useEffect(() => {
    if (harvestLog.length > prevLogLengthRef.current) {
      // 検知時点の最新のトグル状態を見る（stale closure 回避のため getState）
      if (useAppStore.getState().soundEnabled) playHarvestChime();
      setCelebrating(true);
      const timer = setTimeout(() => setCelebrating(false), CELEBRATION_DURATION_MS);
      prevLogLengthRef.current = harvestLog.length;
      return () => clearTimeout(timer);
    }
    prevLogLengthRef.current = harvestLog.length;
    return undefined;
  }, [harvestLog.length]);

  return (
    <main className="container">
      <HarvestCelebration active={celebrating} />

      {!lastResult ? (
        <div className="card">
          <p className="note">{t('watchStartHint')}</p>
        </div>
      ) : (
        <>
          <div className="watch-status-row">
            <HarvestStatusBadge watching={watching} />
            <span className="note">{watching ? t('watchingNow') : t('watchingStopped')}</span>
          </div>
          <CountdownPanel
            result={lastResult}
            harvestLog={harvestLog}
            watchStartedAt={watchStartedAt}
          />
        </>
      )}
    </main>
  );
}
