/**
 * CelebrationOverlay — ハーベスト当選検知時に表示する祝福オーバーレイ。
 * harvestLog に新要素が入ったタイミングで短時間表示する。
 * `prefers-reduced-motion` 時はシンプルなフラッシュのみ。
 */
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { HarvestEvent } from '@/store/appStore';

/** 紙吹雪パーティクル1枚の設定 */
interface Confetti {
  id: number;
  x: number;    // vw %
  color: string;
  delay: number;
  size: number;
}

const COLORS = ['#4f7cff', '#ffcc66', '#7affb0', '#ff7ab0', '#a0c4ff'];

function makeConfetti(count: number): Confetti[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    color: COLORS[i % COLORS.length],
    delay: Math.random() * 0.4,
    size: 6 + Math.random() * 8,
  }));
}

interface Props {
  log: HarvestEvent[];
}

export function CelebrationOverlay({ log }: Props) {
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const prevLen = useRef(log.length);
  const confetti = useRef<Confetti[]>(makeConfetti(30));

  useEffect(() => {
    // log の先頭が増えた（新規当選）時に祝福を起動
    if (log.length > prevLen.current) {
      setVisible(true);
      const timer = setTimeout(() => setVisible(false), 3000);
      prevLen.current = log.length;
      return () => clearTimeout(timer);
    }
    prevLen.current = log.length;
  }, [log]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="celebration-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          aria-live="polite"
          aria-label="ハーベスト当選！"
        >
          <motion.p
            className="celebration-message"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 1.1, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            🎉 ハーベスト当選！
          </motion.p>

          {/* 紙吹雪（reduced motion 非対応時のみ） */}
          {!reduced &&
            confetti.current.map((c) => (
              <motion.span
                key={c.id}
                className="confetti-piece"
                style={{
                  left: `${c.x}%`,
                  width: c.size,
                  height: c.size,
                  background: c.color,
                }}
                initial={{ y: -20, opacity: 1, rotate: 0 }}
                animate={{ y: '110vh', opacity: 0, rotate: 720 }}
                transition={{
                  duration: 2 + Math.random(),
                  delay: c.delay,
                  ease: 'easeIn',
                }}
              />
            ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
