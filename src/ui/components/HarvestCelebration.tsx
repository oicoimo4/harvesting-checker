/**
 * HarvestCelebration — ハーベスト検知時の簡素な祝福表示。
 * 当面は絵文字＋フェードのみ。今後より凝ったアニメーションを差し込む口として
 * 独立コンポーネントにしている。
 */
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { t } from '@/lib/i18n';

interface Props {
  active: boolean;
}

export function HarvestCelebration({ active }: Props) {
  const reduced = useReducedMotion();

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          className="harvest-celebration"
          role="status"
          initial={reduced ? false : { opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          {t('harvestDetected')}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
