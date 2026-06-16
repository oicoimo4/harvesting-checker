import type { AccountInfo, BlockHeader, NetworkParams } from '@/domain/types';

/** REST クライアントの抽象。テスト時はモックに差し替えられる */
export interface NodeClientPort {
  getNetworkParams(): Promise<NetworkParams>;
  getAccount(address: string): Promise<AccountInfo>;
  getBlock(height: bigint): Promise<BlockHeader>;
}

/** ブロック監視の抽象。WebSocket 実装でもポーリング実装でも同一インターフェース */
export interface BlockSourcePort {
  start(onBlock: (block: BlockHeader) => void): void;
  stop(): void;
  /**
   * 接続状態の変化を受け取るコールバック（省略可能）。
   * WS→ポーリングのフォールバック判定に使う。
   * 実装側は対応できる場合のみ呼び出す。
   */
  onStatus?: (status: BlockSourceStatus) => void;
}

/** BlockSourcePort の接続状態 */
export type BlockSourceStatus =
  | 'connecting'   // 接続試行中
  | 'connected'    // 接続済み・購読中
  | 'error'        // エラーで切断
  | 'fallback';    // ポーリングへフォールバック済み
