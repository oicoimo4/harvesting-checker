/**
 * HarvestLogTimeline — store.harvestLog を時系列（降順）で表示するタイムライン。
 * 新規エントリが追加された時に framer-motion でスライドイン + 祝福パルスアニメ。
 * `prefers-reduced-motion` を尊重する。
 */
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { HarvestEvent } from '@/store/appStore';
import { t, type I18nKey } from '@/lib/i18n';

interface Props {
  log: HarvestEvent[];
}

/** 検知理由(kind) → 短いバッジ文言キー。未設定や未知の値は表示しない。 */
function kindLabelKey(kind?: string): I18nKey | null {
  switch (kind) {
    case 'linked':
    case 'node':
      return 'harvestKindDelegated';
    case 'beneficiary':
      return 'harvestKindBeneficiary';
    case 'signer':
      return 'harvestKindDirect';
    default:
      return null;
  }
}

export function HarvestLogTimeline({ log }: Props) {
  const reduced = useReducedMotion();

  if (log.length === 0) {
    return (
      <div className="card">
        <h2>{t('harvestLogTitle')}</h2>
        <p className="note">{t('harvestLogEmpty')}</p>
      </div>
    );
  }

  return (
    <div className="card">
      <h2>{t('harvestLogTitle')}</h2>
      <ul className="harvest-timeline">
        <AnimatePresence initial={false}>
          {log.map((e, idx) => (
            <motion.li
              key={e.height}
              className={`harvest-timeline__item${idx === 0 ? ' harvest-timeline__item--new' : ''}`}
              initial={reduced ? false : { opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              transition={{ duration: 0.3 }}
            >
              <span className="harvest-timeline__dot" aria-hidden="true" />
              <span className="harvest-timeline__content">
                <span className="harvest-timeline__block">
                  {t('harvestLogBlock')} {e.height}
                  {kindLabelKey(e.kind) && (
                    <span className="badge badge--ok harvest-timeline__kind">
                      {t(kindLabelKey(e.kind)!)}
                    </span>
                  )}
                </span>
                <span className="harvest-timeline__time">
                  {new Date(e.at).toLocaleString('ja-JP')}
                </span>
              </span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
