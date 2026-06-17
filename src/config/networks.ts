export type NetworkName = 'mainnet' | 'testnet';

export interface NetworkConfig {
  /** symbol-sdk の SymbolFacade に渡すネットワーク名 */
  name: NetworkName;
  /** ハーベスト対象 mosaic (XYM) の id。残高判定に使用 */
  xymMosaicId: string;
  /** フォールバック用の公開ノード候補（必ず https:// + wss:// 対応ノード） */
  nodeCandidates: string[];
}

// NOTE: 公開ノードは流動的。ここは初期候補で、UI からユーザーが任意ノードURLを手入力できる。
// 既定ノードはこのリストから「ランダム」に選ばれ（負荷分散・特定ノードへの集中回避）、
// 接続不可なら selectHealthyNode が他候補へフォールバックする。
// 必ず https://（+ wss://）・CORS 許可ノードを使用すること（Mixed Content / CORS 対策）。
export const NETWORKS: Record<NetworkName, NetworkConfig> = {
  mainnet: {
    name: 'mainnet',
    xymMosaicId: '6BED913FA20223F8',
    // いずれも health 200・CORS 許可を確認済みの公開ノード
    nodeCandidates: [
      'https://sym-main-01.opening-line.jp:3001',
      'https://vmi2130738.contaboserver.net:3001',
      'https://symbol-main-1.nemtus.com:3001',
    ],
  },
  testnet: {
    name: 'testnet',
    xymMosaicId: '72C0212E67A08BCE',
    // いずれも health 200・CORS 許可を確認済みの公開 testnet ノード
    nodeCandidates: [
      'https://sym-test-01.opening-line.jp:3001',
      'https://sym-test-03.opening-line.jp:3001',
      'https://2.dusanjp.com:3001',
    ],
  },
};

export const ACTIVE_NETWORK: NetworkName =
  (import.meta.env.VITE_NETWORK as NetworkName) ?? 'mainnet';

/** 候補リストからランダムに1つノードURLを選ぶ（負荷分散用） */
export function randomNodeUrl(network: NetworkName): string {
  const list = NETWORKS[network].nodeCandidates;
  if (list.length === 0) return '';
  return list[Math.floor(Math.random() * list.length)];
}

/**
 * 既定ノードURL。VITE_DEFAULT_NODE_URL が指定されていればそれを優先（明示上書き）、
 * 無ければ候補リストからランダムに選ぶ。
 */
export function defaultNodeUrl(network: NetworkName): string {
  const fromEnv = import.meta.env.VITE_DEFAULT_NODE_URL as string | undefined;
  if (fromEnv) return fromEnv;
  return randomNodeUrl(network);
}
