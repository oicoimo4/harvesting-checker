/**
 * ブラウザ判定ユーティリティ。
 */

/**
 * Safari（iOS の WebKit 系を含む）かどうかを UA から推定する。
 *
 * iOS では通常タブで Notification API が露出しないため「通知 非対応」と判定されるが、
 * Safari はアプリ内表示（ログ＋演出）で問題なく使えるため、未対応の注意文は出さない。
 * 一方で本当に通知非対応の他ブラウザでは注意文を残したいので、Safari だけを切り分ける。
 *
 * 特徴検知では「Safari かどうか」は判定できないため UA 文字列に依存する（完全ではない）。
 */
export function isSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  // Chrome/Edge/Firefox（iOS の CriOS/FxiOS 含む）/Android 系は Safari ではない
  if (/chrome|chromium|crios|fxios|edg|opr|android/i.test(ua)) return false;
  const isIOS =
    /iP(hone|ad|od)/.test(ua) ||
    // iPadOS はデスクトップ UA を名乗るため touch 数で判定
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isDesktopSafari = /safari/i.test(ua) && /apple/i.test(navigator.vendor || '');
  return isIOS || isDesktopSafari;
}
