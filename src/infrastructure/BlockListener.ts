import type { BlockHeader } from '@/domain/types';
import type { BlockSourcePort, BlockSourceStatus, NodeClientPort } from './ports';
import { parseU64 } from './NodeClient';
import { assertHttps } from './nodeSelect';
import {
  POLL_INTERVAL_MS,
  POLL_MAX_CATCHUP_BLOCKS,
  WS_RECONNECT_BASE_MS,
  WS_RECONNECT_MAX_MS,
} from '@/config/constants';

/**
 * Symbol ノードの WebSocket(/ws) で `block` チャンネルを購読し、新ブロックを通知する。
 * 接続確立時に届く uid を使って subscribe する Symbol 固有プロトコル。
 * 切断は必ず起きるので指数バックオフで自動再接続する。
 *
 * onStatus コールバックを設定することで、接続状態の変化を外部に通知できる。
 * これを利用してフォールバック判定を行う（useHarvestWatcher）。
 */
export class WebSocketBlockSource implements BlockSourcePort {
  private ws?: WebSocket;
  private onBlock?: (b: BlockHeader) => void;
  private reconnectMs = WS_RECONNECT_BASE_MS;
  private closedByUser = false;
  private reconnectTimer?: ReturnType<typeof setTimeout>;

  /** 接続状態変化コールバック（BlockSourcePort の省略可能プロパティ） */
  onStatus?: (status: BlockSourceStatus) => void;

  /** baseUrl は REST と同じ https://host:3001 を渡す。/ws と wss へ変換する */
  constructor(private readonly baseUrl: string) {}

  private wsUrl(): string {
    return this.baseUrl.replace(/^http/, 'ws').replace(/\/$/, '') + '/ws';
  }

  start(onBlock: (b: BlockHeader) => void): void {
    this.onBlock = onBlock;
    this.closedByUser = false;
    this.connect();
  }

  private connect(): void {
    // ② Mixed Content ガード: https/wss 以外の URL はソケットを開かず警告して終了する。
    // 例外は投げずに onStatus('error') を通知するだけにとどめ、呼び出し側を壊さない。
    try {
      assertHttps(this.baseUrl);
    } catch (e) {
      console.warn((e as Error).message);
      this.onStatus?.('error');
      return;
    }

    this.onStatus?.('connecting');
    const ws = new WebSocket(this.wsUrl());
    this.ws = ws;

    ws.onmessage = (ev) => {
      let msg: any;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (msg.uid) {
        ws.send(JSON.stringify({ uid: msg.uid, subscribe: 'block' }));
        this.reconnectMs = WS_RECONNECT_BASE_MS; // 購読開始できたらバックオフをリセット
        this.onStatus?.('connected');
        return;
      }
      if (msg.topic === 'block' && msg.data?.block) {
        const blk = msg.data.block;
        this.onBlock?.({
          height: parseU64(blk.height),
          signerPublicKey: blk.signerPublicKey,
          beneficiaryAddress: blk.beneficiaryAddress,
        });
      }
    };

    ws.onclose = () => {
      if (this.closedByUser) return;
      this.onStatus?.('error');
      this.scheduleReconnect();
    };
    ws.onerror = () => ws.close();
  }

  private scheduleReconnect(): void {
    this.reconnectTimer = setTimeout(() => this.connect(), this.reconnectMs);
    this.reconnectMs = Math.min(this.reconnectMs * 2, WS_RECONNECT_MAX_MS);
  }

  stop(): void {
    this.closedByUser = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = undefined;
  }
}

/**
 * WS 非対応 / CORS 不可ノード向けのフォールバック。
 * /chain/info の height をポーリングし、増えた分のブロックを取得して通知する。
 * application 層から見れば WebSocketBlockSource と同一インターフェース。
 */
export class PollingBlockSource implements BlockSourcePort {
  private timer?: ReturnType<typeof setTimeout>;
  private lastHeight = 0n;
  private stopped = false;

  constructor(
    private readonly client: NodeClientPort,
    private readonly intervalMs: number = POLL_INTERVAL_MS,
    private readonly maxCatchupPerTick: number = POLL_MAX_CATCHUP_BLOCKS,
  ) {}

  start(onBlock: (b: BlockHeader) => void): void {
    this.stopped = false;

    // 再帰的 setTimeout: 前の tick の非同期処理が完了してから次を予約するため、
    // setInterval のようにリクエストがオーバーラップ（競合）しない。
    const tick = async () => {
      try {
        const params = await this.client.getNetworkParams();
        if (this.lastHeight === 0n) {
          this.lastHeight = params.height; // 初回は基準だけ取り、過去は遡らない
        } else if (params.height > this.lastHeight) {
          // 1 tick の取得数を上限でキャップ。残りは次 tick で順次キャッチアップ。
          const from = this.lastHeight + 1n;
          const cap = from + BigInt(this.maxCatchupPerTick) - 1n;
          const end = params.height < cap ? params.height : cap;
          for (let h = from; h <= end; h++) {
            const block = await this.client.getBlock(h);
            onBlock(block);
          }
          this.lastHeight = end;
        }
      } catch {
        // 一時的なエラーは次の tick で回復を試みる
      } finally {
        if (!this.stopped) {
          this.timer = setTimeout(() => void tick(), this.intervalMs);
        }
      }
    };
    void tick();
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
  }
}
