/**
 * NetworkToggle — mainnet / testnet を切り替えるUIコンポーネント。
 * 切替時は store.setNetwork 経由で nodeUrl も既定値へ更新する。
 */
import type { NetworkName } from '@/config/networks';
import { t } from '@/lib/i18n';

interface Props {
  network: NetworkName;
  onChange: (n: NetworkName) => void;
}

export function NetworkToggle({ network, onChange }: Props) {
  return (
    <div className="network-toggle" role="group" aria-label={t('network')}>
      <span className="network-toggle__label">{t('network')}</span>
      <div className="network-toggle__buttons">
        <button
          className={`network-toggle__btn${network === 'mainnet' ? ' network-toggle__btn--active' : ''}`}
          onClick={() => onChange('mainnet')}
          aria-pressed={network === 'mainnet'}
        >
          {t('networkMainnet')}
        </button>
        <button
          className={`network-toggle__btn${network === 'testnet' ? ' network-toggle__btn--active' : ''}`}
          onClick={() => onChange('testnet')}
          aria-pressed={network === 'testnet'}
        >
          {t('networkTestnet')}
        </button>
      </div>
    </div>
  );
}
