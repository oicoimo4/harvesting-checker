/**
 * NotificationToggle — ハーベスト通知の許可・監視開始/停止 UI。
 * HarvestStatusBadge を組み込み、状態を視覚化。
 */
import { HarvestStatusBadge } from '@/ui/components/HarvestStatusBadge';
import type { WatchMode } from '@/application/useHarvestWatcher';
import { t } from '@/lib/i18n';

interface Props {
  permission: 'default' | 'granted' | 'denied' | 'unsupported';
  watching: boolean;
  /** useHarvestWatcher の接続モード。watching 中のみ意味を持つ */
  mode?: WatchMode;
  disabled: boolean;
  onRequestPermission: () => void;
  onToggleWatch: () => void;
}

export function NotificationToggle({
  permission,
  watching,
  mode,
  disabled,
  onRequestPermission,
  onToggleWatch,
}: Props) {
  return (
    <div className="card">
      <div className="notification-header">
        <h2>{t('notificationTitle')}</h2>
        <HarvestStatusBadge mode={watching ? mode : 'stopped'} />
      </div>

      {permission === 'unsupported' && (
        <p className="warn">{t('notificationUnsupported')}</p>
      )}
      {permission !== 'granted' && permission !== 'unsupported' && (
        <button className="btn ghost" onClick={onRequestPermission}>
          {t('notificationRequestBtn')}
        </button>
      )}
      <button className="btn" onClick={onToggleWatch} disabled={disabled}>
        {watching ? t('watchingStop') : t('watchingStart')}
      </button>
      {watching && <p className="note">{t('watchingNote')}</p>}
    </div>
  );
}
