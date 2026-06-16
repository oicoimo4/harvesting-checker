/**
 * useCountUp — 数値をアニメーションでカウントアップするフック。
 * `prefers-reduced-motion` が on の場合は即座に目標値を返す。
 */
import { useEffect, useRef, useState } from 'react';

interface Options {
  /** アニメーション時間(ms) */
  duration?: number;
  /** アニメーション開始を遅らせる(ms) */
  delay?: number;
}

export function useCountUp(
  target: number,
  reduced: boolean,
  { duration = 800, delay = 0 }: Options = {},
): number {
  const [current, setCurrent] = useState(reduced ? target : 0);
  const startRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const prevTarget = useRef(target);

  useEffect(() => {
    if (reduced) {
      setCurrent(target);
      return;
    }

    // target が変わった場合はリセット
    const from = prevTarget.current !== target ? 0 : current;
    prevTarget.current = target;

    const startValue = from;

    const run = (timestamp: number) => {
      if (startRef.current === null) startRef.current = timestamp;
      const elapsed = timestamp - startRef.current;
      const progress = Math.min(elapsed / duration, 1);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setCurrent(startValue + (target - startValue) * eased);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(run);
      }
    };

    startRef.current = null;
    const delayTimer = setTimeout(() => {
      rafRef.current = requestAnimationFrame(run);
    }, delay);

    return () => {
      clearTimeout(delayTimer);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, reduced, duration, delay]);

  return current;
}
