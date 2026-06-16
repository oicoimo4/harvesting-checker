import { useCallback, useEffect } from 'react';
import { useAppStore } from '@/store/appStore';

/**
 * Web Notifications API のラッパ。タブが裏でも OS 通知を出せる。
 * 権限状態は zustand store（notificationPermission）で管理し、
 * 複数のフック呼び出し間で同期する。
 * 権限が無い場合は呼び出し側でトースト等にフォールバックする。
 */
export function useNotification() {
  const permission = useAppStore((s) => s.notificationPermission);
  const setNotificationPermission = useAppStore((s) => s.setNotificationPermission);

  // マウント時に Notification.permission を store へ反映（ブラウザ側が既に決定済みの場合）
  useEffect(() => {
    if ('Notification' in window) {
      setNotificationPermission(Notification.permission as typeof permission);
    }
  }, [setNotificationPermission]);

  const request = useCallback(async () => {
    if (!('Notification' in window)) {
      setNotificationPermission('unsupported');
      return false;
    }
    if (Notification.permission === 'granted') {
      setNotificationPermission('granted');
      return true;
    }
    const p = await Notification.requestPermission();
    setNotificationPermission(p as typeof permission);
    return p === 'granted';
  }, [setNotificationPermission]);

  /**
   * OS 通知を発行する。
   * @param title 通知タイトル
   * @param body  通知本文
   * @param tag   通知タグ（省略時は 'harvest'）。同一タグの通知は積み上がらず置換される。
   */
  const notify = useCallback(
    (title: string, body: string, tag = 'harvest') => {
      if ('Notification' in window && Notification.permission === 'granted') {
        const n = new Notification(title, {
          body,
          icon: `${import.meta.env.BASE_URL}icon-harvest.png`,
          requireInteraction: true,
          tag,
        });
        // 10 秒後に自動クローズ（requireInteraction を尊重しつつ重複抑制）
        setTimeout(() => n.close(), 10_000);
        return true;
      }
      return false;
    },
    [],
  );

  return { permission, request, notify };
}
