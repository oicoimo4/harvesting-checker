/**
 * ImportanceCard — 残高 / importance / linked 状態を表示するカード。
 * framer-motion でカード出現アニメ付き。
 */
import { motion, useReducedMotion } from 'framer-motion';
import type { AccountInfo } from '@/domain/types';
import { formatXym, formatImportanceShare } from '@/lib/format';
import { t } from '@/lib/i18n';

interface Props {
  account: AccountInfo;
  /** importance を「全体に対する割合(%)」表示するための分母 */
  totalChainImportance: bigint;
}

export function ImportanceCard({ account, totalChainImportance }: Props) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      className="card"
      initial={reduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.3 }}
    >
      <h2>{t('importanceTitle')}</h2>
      <dl className="kv">
        <dt>{t('balance')}</dt>
        <dd>{formatXym(account.balanceMicroXym)} XYM</dd>
        <dt>{t('importance')}</dt>
        <dd className="importance-value" title={`raw: ${account.importanceRaw.toString()}`}>
          {formatImportanceShare(account.importanceRaw, totalChainImportance)}
        </dd>
        <dt>{t('linkedKey')}</dt>
        <dd>
          {account.linkedPublicKey ? (
            <span className="badge badge--ok">{t('linkedSet')}</span>
          ) : (
            <span className="badge badge--warn">{t('linkedNotSet')}</span>
          )}
        </dd>
      </dl>
    </motion.div>
  );
}
