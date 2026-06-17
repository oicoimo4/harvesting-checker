import { useCallback, useState } from 'react';
import { NodeClient } from '@/infrastructure/NodeClient';
import { selectHealthyNode } from '@/infrastructure/nodeSelect';
import { SymbolCrypto } from '@/infrastructure/symbol/sdk';
import { estimateHarvest } from '@/domain/estimate';
import { computeActualRate } from '@/domain/actual';
import { fetchHarvestingPower } from '@/infrastructure/nodewatch';
import type { AccountInfo, HarvestActual, HarvestEstimate, NetworkParams } from '@/domain/types';
import { NETWORKS } from '@/config/networks';
import { useAppStore } from '@/store/appStore';

interface Result {
  account: AccountInfo;
  params: NetworkParams;
  estimate: HarvestEstimate;
  /** 実測のハーベスト頻度（履歴がある場合のみ）。無ければ null */
  actual: HarvestActual | null;
}

/** Fisher-Yates シャッフル（フォールバックノードの順序をランダム化して負荷分散） */
function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * アドレス検証 → アカウント情報 + ネットワークパラメータ取得 → 目安計算 までを束ねる。
 * UI 非依存のロジックは domain / infrastructure 側にあり、ここは結線のみ。
 */
export function useHarvestEstimate() {
  const { network, nodeUrl } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const check = useCallback(
    async (rawAddress: string) => {
      setError(null);
      setResult(null);

      const crypto = new SymbolCrypto(network);
      if (!crypto.isValidAddress(rawAddress)) {
        setError('アドレスの形式が正しくありません（チェックサム不一致）。');
        return null;
      }
      const address = crypto.normalize(rawAddress);

      setLoading(true);
      try {
        // ユーザー/既定ノードを最優先し、応答しなければ候補ノードへ自動フォールバック。
        // フォールバック先は毎回シャッフルして特定ノードへの集中を避ける（負荷分散）。
        const fallbacks = shuffle([...NETWORKS[network].nodeCandidates]);
        const candidates = [nodeUrl, ...fallbacks].filter(
          (url, i, arr) => arr.indexOf(url) === i,
        );
        const healthyUrl = await selectHealthyNode(candidates);

        const client = new NodeClient(healthyUrl, network);
        // nodewatch の Harvesting Power はリロード毎に最新を取得（mainnet のみ。失敗は null）。
        const [params, account, harvestingPowerRaw] = await Promise.all([
          client.getNetworkParams(),
          client.getAccount(address),
          network === 'mainnet' ? fetchHarvestingPower() : Promise.resolve(null),
        ]);
        const netWithPower: NetworkParams = {
          ...params,
          harvestingPowerRaw: harvestingPowerRaw ?? undefined,
        };
        const estimate = estimateHarvest(account, netWithPower);

        // 実測頻度: 委任先リモート鍵が署名したブロックの実績から算出（公式ウォレット流の実績ベース）。
        // 検索エンドポイントが無効/履歴が無ければ null（予想モデルのみ表示）。
        let actual: HarvestActual | null = null;
        const harvesterKeys = [account.linkedPublicKey, account.nodePublicKey].filter(
          (k): k is string => !!k,
        );
        if (harvesterKeys.length > 0) {
          const times = await client.getRecentHarvestTimestamps(
            harvesterKeys,
            params.epochAdjustmentMs,
          );
          actual = computeActualRate(times);
        }

        const r = { account, params: netWithPower, estimate, actual };
        setResult(r);
        return r;
      } catch (e) {
        const status = (e as { status?: number }).status;
        if (status === 404) {
          setError('このアドレスはまだチェーン上に記録がありません（着金履歴なし）。');
        } else {
          setError(`データ取得に失敗しました: ${(e as Error).message}`);
        }
        return null;
      } finally {
        setLoading(false);
      }
    },
    [network, nodeUrl],
  );

  return { check, loading, error, result };
}
