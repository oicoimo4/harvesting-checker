/**
 * HarvestCelebration — ハーベスト検知時の祝福演出。
 * store.harvestLog の件数増加を自前で検知し、全画面オーバーレイに
 * HARVEST の流れる文字を上から下へ多段に並べ、行ごとに左流れ／右流れを交互にする。
 * 中央に Symbol 風の六角形ロゴ（脈動）を重ねる。
 * App 直下に常設し、どのタブを見ていても検知時に表示。一定時間でフェードアウト。
 * スマホ幅前提。検知の祝福演出はユーザー要望により reduced-motion でも常に動かす。
 */
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '@/store/appStore';

/** 演出を出しておく時間(ms) */
const SHOW_MS = 6000;
/** 上から下へ並べる行数 */
const ROWS = 12;
/** マーキー1スパンぶんの文字列。PCの広幅でも1スパンが画面幅を超えるよう十分に反復し、
 *  -50% ループで隙間が出ないようにする（2スパンを並べてシームレス化）。 */
const MARQUEE_TEXT = '✦ HARVEST '.repeat(24);

export function HarvestCelebration() {
  const harvestLog = useAppStore((s) => s.harvestLog);
  const [visible, setVisible] = useState(false);
  const prevLenRef = useRef(harvestLog.length);

  useEffect(() => {
    if (harvestLog.length > prevLenRef.current) {
      setVisible(true);
      const id = setTimeout(() => setVisible(false), SHOW_MS);
      prevLenRef.current = harvestLog.length;
      return () => clearTimeout(id);
    }
    prevLenRef.current = harvestLog.length;
    return undefined;
  }, [harvestLog.length]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="hc"
          role="status"
          aria-label="ハーベストしました"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
        >
          {Array.from({ length: ROWS }).map((_, i) => (
            <div
              key={i}
              className={`hc-row hc-row--${i % 2 === 0 ? 'ltr' : 'rtl'}`}
              aria-hidden="true"
            >
              {/* 全行同速・同位相。方向のみ左右交互（hc-row--ltr/rtl）で対称な織り込みに。 */}
              <div className="hc-track">
                <span>{MARQUEE_TEXT}</span>
                <span>{MARQUEE_TEXT}</span>
              </div>
            </div>
          ))}
          <div className="hc-logo" aria-hidden="true">
            ⬡ ⬢ ⬡
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
