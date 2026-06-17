/**
 * NotificationToggle — ハーベスト通知の許可・監視開始/停止 UI。
 * HarvestStatusBadge を組み込み、状態を視覚化。
 */
import { HarvestStatusBadge } from '@/ui/components/HarvestStatusBadge';
import type { WatchMode } from '@/application/useHarvestWatcher';
import { useAppStore } from '@/store/appStore';
import { unlockAudio } from '@/ui/sound/harvestSound';
import { isSafari } from '@/lib/browser';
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
  const soundEnabled = useAppStore((s) => s.soundEnabled);
  const setSoundEnabled = useAppStore((s) => s.setSoundEnabled);

  return (
    <div className="card">
      <div className="notification-header">
        <h2>{t('notificationTitle')}</h2>
        <HarvestStatusBadge mode={watching ? mode : 'stopped'} />
      </div>

      {/* Safari(iOS WebKit 含む)では通知 API が無くても画面内表示で使えるため注意文は出さない。
          それ以外の本当に未対応のブラウザでのみ注意文を表示する。 */}
      {permission === 'unsupported' && !isSafari() && (
        <p className="warn">{t('notificationUnsupported')}</p>
      )}
      {permission !== 'granted' && permission !== 'unsupported' && (
        <button className="btn ghost" onClick={onRequestPermission}>
          {t('notificationRequestBtn')}
        </button>
      )}

      {/* 検知時の効果音 ON/OFF。ON にした操作(user gesture)で AudioContext を解錠しておく。 */}
      <label className="sound-toggle">
        <input
          type="checkbox"
          checked={soundEnabled}
          onChange={(e) => {
            if (e.target.checked) unlockAudio();
            setSoundEnabled(e.target.checked);
          }}
        />
        <span>{t('soundNotifyLabel')}</span>
      </label>

      <button className="btn" onClick={onToggleWatch} disabled={disabled}>
        {watching ? t('watchingStop') : t('watchingStart')}
      </button>
      {watching && <p className="note">{t('watchingNote')}</p>}
    </div>
  );
}
