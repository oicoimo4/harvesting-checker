export type NetworkName = 'mainnet' | 'testnet';

export interface NetworkConfig {
  /** symbol-sdk の SymbolFacade に渡すネットワーク名 */
  name: NetworkName;
  /** ハーベスト対象 mosaic (XYM) の id。残高判定に使用 */
  xymMosaicId: string;
  /** フォールバック用の公開ノード候補（必ず https:// + wss:// 対応ノード） */
  nodeCandidates: string[];
}

// NOTE: 公開ノードは流動的。ここはあくまで初期候補で、UI からユーザーが
// 任意ノードURLを手入力できるようにしてある（config/constants.ts も参照）。
// selectHealthyNode により先頭から順に /node/health で疎通確認を行う。
// 必ず https:// ノードを使用すること（Mixed Content 防止）。
export const NETWORKS: Record<NetworkName, NetworkConfig> = {
  mainnet: {
    name: 'mainnet',
    xymMosaicId: '6BED913FA20223F8',
    nodeCandidates: [
      // 実運用では稼働中の https ノードに差し替えること
      'https://symbol-node.example.com:3001',
      'https://symbol-node2.example.com:3001',
    ],
  },
  testnet: {
    name: 'testnet',
    xymMosaicId: '72C0212E67A08BCE',
    nodeCandidates: [
      'https://testnet-node.example.com:3001',
      'https://testnet-node2.example.com:3001',
    ],
  },
};

export const ACTIVE_NETWORK: NetworkName =
  (import.meta.env.VITE_NETWORK as NetworkName) ?? 'mainnet';

export function defaultNodeUrl(network: NetworkName): string {
  const fromEnv = import.meta.env.VITE_DEFAULT_NODE_URL as string | undefined;
  if (fromEnv) return fromEnv;
  return NETWORKS[network].nodeCandidates[0];
}
