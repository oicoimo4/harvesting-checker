import { useCallback, useEffect, useRef, useState } from 'react';
import { WebSocketBlockSource, PollingBlockSource } from '@/infrastructure/BlockListener';
import { NodeClient } from '@/infrastructure/NodeClient';
import { SymbolCrypto } from '@/infrastructure/symbol/sdk';
import { harvestMatchReason, type HarvestMatchReason } from '@/domain/detect';
import type { AccountInfo } from '@/domain/types';
import type { BlockSourcePort } from '@/infrastructure/ports';
import { useAppStore } from '@/store/appStore';
import { useNotification } from './useNotification';
import { STORAGE_KEYS, WS_FALLBACK_TIMEOUT_MS } from '@/config/constants';
import { loadString, saveString } from '@/lib/persist';
import { t } from '@/lib/i18n';

/** 検知理由 → 通知本文 i18n キー */
function notifyBodyKey(reason: HarvestMatchReason) {
  switch (reason) {
    case 'linked':
    case 'node':
      return 'harvestNotifyDelegated' as const;
    case 'beneficiary':
      return 'harvestNotifyBeneficiary' as const;
    case 'signer':
      return 'harvestNotifyDirect' as const;
  }
}

/**
 * WS 接続のモード。フォールバック状態を UI に公開するために使う。
 *   'connecting' : WS 接続試行中（start() 直後）
 *   'websocket'  : WS 接続確立済み・購読中
 *   'polling'    : WS タイムアウト/エラーによりポーリングへフォールバック中
 */
export type WatchMode = 'connecting' | 'websocket' | 'polling';

/**
 * 指定アカウントのハーベストを監視し、検知したら通知する。
 * 監視は BlockSourcePort 越し（WS / ポーリングを差し替え可能）。
 * 重複通知は最後に通知した height を localStorage に保持して防ぐ。
 *
 * WS→ポーリング自動フォールバック:
 *   WebSocketBlockSource の onStatus コールバックを利用し、
 *   WS_FALLBACK_TIMEOUT_MS 以内に 'connected' にならなければ
 *   PollingBlockSource へ切り替える。フォールバック後も onBlock ハンドラは同一。
 *
 * 戻り値の追加プロパティ:
 *   mode: WatchMode — 現在の接続モード。既存の watching/start/stop は後方互換で維持。
 */
export function useHarvestWatcher(account: AccountInfo | null) {
  const { network, nodeUrl, watching, setWatching, pushHarvest } = useAppStore();
  const { notify } = useNotification();
  const sourceRef = useRef<BlockSourcePort | null>(null);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // WS が現在 'connected' かを ref で持つ（タイマークロージャの stale な mode 参照を避ける）。
  const connectedRef = useRef(false);
  const [mode, setMode] = useState<WatchMode>('connecting');

  const stop = useCallback(() => {
    // フォールバックタイマーをキャンセル
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = undefined;
    }
    connectedRef.current = false;
    sourceRef.current?.stop();
    sourceRef.current = null;
    setWatching(false);
    setMode('connecting');
  }, [setWatching]);

  const start = useCallback(() => {
    if (!account) return;
    const crypto = new SymbolCrypto(network);

    // 検知時の突き合わせ用に、監視対象アドレスを canonical base32 に正規化しておく。
    const targetAddress = crypto.addressToBase32(account.address) ?? account.address;

    /** ブロック検知ハンドラ（WS / ポーリング共通） */
    const handleBlock = (block: Parameters<Parameters<BlockSourcePort['start']>[0]>[0]) => {
      // REST/WS の beneficiaryAddress は hex なので base32 へ正規化してから判定する。
      const normalizedBlock = {
        ...block,
        beneficiaryAddress:
          crypto.addressToBase32(block.beneficiaryAddress) ?? block.beneficiaryAddress,
      };
      const targetAccount = { ...account, address: targetAddress };
      const reason = harvestMatchReason(normalizedBlock, targetAccount, (pk) =>
        crypto.publicKeyToAddress(pk),
      );
      if (reason === null) return;

      const heightStr = block.height.toString();
      const last = loadString(STORAGE_KEYS.lastNotifiedHeight);
      if (last === heightStr) return; // 二重通知防止

      saveString(STORAGE_KEYS.lastNotifiedHeight, heightStr);
      // 検知理由を履歴に残し、通知本文も理由に応じて出し分ける。
      pushHarvest({ height: heightStr, at: Date.now(), kind: reason });
      notify(
        '🎉 ハーベストに成功しました！',
        `${t(notifyBodyKey(reason))}（ブロック高 ${heightStr}）`,
      );
    };

    /** ポーリングへフォールバックする */
    const fallbackToPolling = () => {
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = undefined;
      }
      // WS を停止し、PollingBlockSource に切り替える
      if (sourceRef.current) {
        sourceRef.current.stop();
      }
      const polling = new PollingBlockSource(new NodeClient(nodeUrl, network));
      polling.start(handleBlock);
      sourceRef.current = polling;
      setMode('polling');
    };

    // WS_FALLBACK_TIMEOUT_MS 内に 'connected' へ復帰しなければポーリングへ切替。
    // 初回接続失敗だけでなく、確立後の切断（再接続が間に合わない）でも発火するよう
    // 再アーム可能にする。stale な mode ではなく connectedRef / sourceRef で判定する。
    const armFallback = () => {
      if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = setTimeout(() => {
        if (!connectedRef.current && sourceRef.current === wsSource) {
          fallbackToPolling();
        }
      }, WS_FALLBACK_TIMEOUT_MS);
    };

    // WebSocket で接続を試みる
    connectedRef.current = false;
    setMode('connecting');
    const wsSource = new WebSocketBlockSource(nodeUrl);

    wsSource.onStatus = (status) => {
      if (status === 'connecting') {
        connectedRef.current = false;
        setMode('connecting');
      } else if (status === 'connected') {
        // 接続確立 → フォールバックタイマーをキャンセルして WS モードを確定
        connectedRef.current = true;
        if (fallbackTimerRef.current) {
          clearTimeout(fallbackTimerRef.current);
          fallbackTimerRef.current = undefined;
        }
        setMode('websocket');
      } else if (status === 'error') {
        // 確立後の切断。WebSocketBlockSource が再接続を試みるが、
        // 一定時間内に復帰しなければポーリングへフォールバックする。
        connectedRef.current = false;
        armFallback();
      }
    };

    wsSource.start(handleBlock);
    sourceRef.current = wsSource;
    setWatching(true);

    // 初回接続のフォールバック監視を開始
    armFallback();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account, network, nodeUrl, notify, pushHarvest, setWatching]);

  // アンマウント時のクリーンアップ
  useEffect(() => () => {
    if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
    sourceRef.current?.stop();
  }, []);

  return { watching, start, stop, mode };
}
