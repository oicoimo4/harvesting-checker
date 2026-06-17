/**
 * test/blocklistener.test.ts
 *
 * PollingBlockSource と WebSocketBlockSource のユニットテスト。
 * Vitest の fake timers + 最小スタブで完結する（ネットワーク不要）。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { PollingBlockSource, WebSocketBlockSource } from '@/infrastructure/BlockListener';
import type { NodeClientPort } from '@/infrastructure/ports';
import type { BlockHeader, NetworkParams } from '@/domain/types';

// ---------------------------------------------------------------------------
// テスト用ヘルパー型
// ---------------------------------------------------------------------------

/** NodeClientPort の最小モック。vi.fn() で各メソッドを上書きする */
function makeClient(overrides?: Partial<NodeClientPort>): NodeClientPort {
  return {
    getNetworkParams: vi.fn(),
    getAccount: vi.fn(),
    getBlock: vi.fn(),
    ...overrides,
  };
}

/** BlockHeader のスタブ生成 */
function makeBlock(height: bigint): BlockHeader {
  return {
    height,
    signerPublicKey: `SIGNER${height}`,
    beneficiaryAddress: `ADDR${height}`,
  };
}

/** NetworkParams のスタブ生成 */
function makeParams(height: bigint): NetworkParams {
  return {
    height,
    blockTargetSeconds: 30,
    importanceGrouping: 720,
    totalChainImportance: 1_000_000n,
    minHarvesterBalanceMicro: 10_000_000_000n,
    difficulty: 1_000n,
    difficultyReference: 1_000n,
    epochAdjustmentMs: 0,
  };
}

// ---------------------------------------------------------------------------
// PollingBlockSource
// ---------------------------------------------------------------------------

describe('PollingBlockSource', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('初回 tick は基準 height を記録するだけで onBlock を呼ばない', async () => {
    const client = makeClient({
      getNetworkParams: vi.fn().mockResolvedValue(makeParams(100n)),
      getBlock: vi.fn().mockResolvedValue(makeBlock(100n)),
    });
    const onBlock = vi.fn();
    const poller = new PollingBlockSource(client, 5_000, 50);

    poller.start(onBlock);
    // 最初の tick（同期的に始まる非同期処理）を完了させる
    await vi.advanceTimersByTimeAsync(0);

    expect(onBlock).not.toHaveBeenCalled();
    poller.stop();
  });

  it('height が増えた分だけ onBlock が呼ばれる', async () => {
    let callCount = 0;
    const client = makeClient({
      getNetworkParams: vi.fn().mockImplementation(async () => {
        // 1回目: height=100（基準）, 2回目: height=103（3ブロック増）
        callCount++;
        return makeParams(callCount === 1 ? 100n : 103n);
      }),
      getBlock: vi.fn().mockImplementation(async (h: bigint) => makeBlock(h)),
    });
    const onBlock = vi.fn();
    const poller = new PollingBlockSource(client, 5_000, 50);

    poller.start(onBlock);

    // 第1 tick を完了させる（height=100 を基準として記録）
    await vi.advanceTimersByTimeAsync(0);
    expect(onBlock).not.toHaveBeenCalled();

    // タイマーを進めて第2 tick を起動
    await vi.advanceTimersByTimeAsync(5_000);

    // height=103 → 101, 102, 103 の 3 ブロック分が通知されるはず
    expect(onBlock).toHaveBeenCalledTimes(3);
    expect(onBlock).toHaveBeenNthCalledWith(1, makeBlock(101n));
    expect(onBlock).toHaveBeenNthCalledWith(2, makeBlock(102n));
    expect(onBlock).toHaveBeenNthCalledWith(3, makeBlock(103n));

    poller.stop();
  });

  it('maxCatchupPerTick でキャップされ残りが次 tick に回る', async () => {
    let callCount = 0;
    const client = makeClient({
      getNetworkParams: vi.fn().mockImplementation(async () => {
        callCount++;
        // 1回目: height=100（基準）, それ以降は height=110（10ブロック増）
        return makeParams(callCount === 1 ? 100n : 110n);
      }),
      getBlock: vi.fn().mockImplementation(async (h: bigint) => makeBlock(h)),
    });
    const onBlock = vi.fn();
    // maxCatchupPerTick=3 で制限
    const poller = new PollingBlockSource(client, 5_000, 3);

    poller.start(onBlock);

    // 第1 tick: 基準 height=100 を記録
    await vi.advanceTimersByTimeAsync(0);
    expect(onBlock).not.toHaveBeenCalled();

    // 第2 tick: height=110 → 101,102,103 の 3 件だけ（キャップ）
    await vi.advanceTimersByTimeAsync(5_000);
    expect(onBlock).toHaveBeenCalledTimes(3);
    expect(onBlock).toHaveBeenLastCalledWith(makeBlock(103n));

    // 第3 tick: height=110 → 104,105,106 の 3 件（続き）
    await vi.advanceTimersByTimeAsync(5_000);
    expect(onBlock).toHaveBeenCalledTimes(6);
    expect(onBlock).toHaveBeenLastCalledWith(makeBlock(106n));

    poller.stop();
  });

  it('stop() 後はタイマーが動かず onBlock が呼ばれない', async () => {
    let callCount = 0;
    const client = makeClient({
      getNetworkParams: vi.fn().mockImplementation(async () => {
        callCount++;
        return makeParams(callCount === 1 ? 100n : 105n);
      }),
      getBlock: vi.fn().mockImplementation(async (h: bigint) => makeBlock(h)),
    });
    const onBlock = vi.fn();
    const poller = new PollingBlockSource(client, 5_000, 50);

    poller.start(onBlock);

    // 第1 tick: 基準 height=100
    await vi.advanceTimersByTimeAsync(0);

    // stop() でタイマー解除
    poller.stop();

    // タイマーを進めても第2 tick は走らない
    await vi.advanceTimersByTimeAsync(20_000);
    expect(onBlock).not.toHaveBeenCalled();
  });

  it('前の tick が完了してから次の tick が始まる（オーバーラップしない）', async () => {
    // 各 getNetworkParams 呼び出しの完了順序を追跡する
    const callOrder: string[] = [];
    let resolveFirst!: () => void;

    const firstCall = new Promise<NetworkParams>((resolve) => {
      resolveFirst = () => {
        callOrder.push('first-resolved');
        resolve(makeParams(100n));
      };
    });

    const client = makeClient({
      getNetworkParams: vi.fn()
        .mockImplementationOnce(() => {
          callOrder.push('first-called');
          return firstCall;
        })
        .mockImplementation(async () => {
          callOrder.push('second-called');
          return makeParams(100n);
        }),
      getBlock: vi.fn().mockResolvedValue(makeBlock(100n)),
    });
    const onBlock = vi.fn();
    const poller = new PollingBlockSource(client, 5_000, 50);

    poller.start(onBlock);

    // 第1 tick が開始されたが、Promise はまだ pending
    await vi.advanceTimersByTimeAsync(0);
    expect(callOrder).toContain('first-called');
    // まだ第2 tick は始まっていない（オーバーラップしない）
    expect(callOrder).not.toContain('second-called');

    // タイマーをたくさん進めても、第1 tick が終わらない限り第2 tick は始まらない
    await vi.advanceTimersByTimeAsync(10_000);
    expect(callOrder).not.toContain('second-called');

    // 第1 tick の Promise を解決
    resolveFirst();
    await vi.advanceTimersByTimeAsync(0);
    expect(callOrder).toContain('first-resolved');

    // これで次のタイマーが設定され、5000ms 後に第2 tick が始まる
    await vi.advanceTimersByTimeAsync(5_000);
    expect(callOrder).toContain('second-called');

    poller.stop();
  });
});

// ---------------------------------------------------------------------------
// WebSocket スタブ
// ---------------------------------------------------------------------------

/**
 * グローバル WebSocket の最小フェイク。
 * インスタンス化時に `instances` 配列に自分を追加することで、テスト側から参照できる。
 */
class FakeWebSocket {
  static instances: FakeWebSocket[] = [];

  url: string;
  sent: string[] = [];
  onmessage: ((ev: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private _closed = false;

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.instances.push(this);
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(): void {
    if (this._closed) return;
    this._closed = true;
    this.onclose?.();
  }

  /** テストヘルパー: サーバーからメッセージを受信したように見せる */
  receiveMessage(data: unknown): void {
    this.onmessage?.({ data: JSON.stringify(data) });
  }

  /** テストヘルパー: エラーを発生させる */
  triggerError(): void {
    this.onerror?.();
  }
}

// ---------------------------------------------------------------------------
// WebSocketBlockSource
// ---------------------------------------------------------------------------

describe('WebSocketBlockSource', () => {
  let originalWebSocket: typeof globalThis.WebSocket;

  beforeEach(() => {
    vi.useFakeTimers();
    FakeWebSocket.instances = [];
    originalWebSocket = globalThis.WebSocket;
    // グローバル WebSocket をフェイクで置き換える
    (globalThis as unknown as Record<string, unknown>).WebSocket =
      FakeWebSocket as unknown as typeof WebSocket;
  });

  afterEach(() => {
    (globalThis as unknown as Record<string, unknown>).WebSocket = originalWebSocket;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('uid メッセージ受信後に subscribe を送信する', () => {
    const source = new WebSocketBlockSource('https://node.example.com:3001');
    source.start(vi.fn());

    const ws = FakeWebSocket.instances[0];
    expect(ws).toBeDefined();

    ws.receiveMessage({ uid: 'abc123' });

    expect(ws.sent).toHaveLength(1);
    expect(JSON.parse(ws.sent[0])).toEqual({ uid: 'abc123', subscribe: 'block' });
  });

  it('uid 受信後に onStatus("connected") が呼ばれる', () => {
    const onStatus = vi.fn();
    const source = new WebSocketBlockSource('https://node.example.com:3001');
    source.onStatus = onStatus;
    source.start(vi.fn());

    const ws = FakeWebSocket.instances[0];
    ws.receiveMessage({ uid: 'abc123' });

    expect(onStatus).toHaveBeenCalledWith('connected');
  });

  it('接続時に onStatus("connecting") が呼ばれる', () => {
    const onStatus = vi.fn();
    const source = new WebSocketBlockSource('https://node.example.com:3001');
    source.onStatus = onStatus;
    source.start(vi.fn());

    // connect() が呼ばれた直後に 'connecting' が通知される
    expect(onStatus).toHaveBeenCalledWith('connecting');
  });

  it('block トピック受信時に onBlock が呼ばれる', () => {
    const onBlock = vi.fn();
    const source = new WebSocketBlockSource('https://node.example.com:3001');
    source.start(onBlock);

    const ws = FakeWebSocket.instances[0];
    ws.receiveMessage({ uid: 'abc123' });

    const blockMsg = {
      topic: 'block',
      data: {
        block: {
          height: '200',
          signerPublicKey: 'PUBKEY',
          beneficiaryAddress: 'ADDR',
        },
      },
    };
    ws.receiveMessage(blockMsg);

    expect(onBlock).toHaveBeenCalledTimes(1);
    expect(onBlock).toHaveBeenCalledWith({
      height: 200n,
      signerPublicKey: 'PUBKEY',
      beneficiaryAddress: 'ADDR',
    });
  });

  it('stop() 後は再接続タイマーが動かない', async () => {
    const source = new WebSocketBlockSource('https://node.example.com:3001');
    source.start(vi.fn());

    const ws = FakeWebSocket.instances[0];
    source.stop();
    FakeWebSocket.instances = [];

    // タイマーを進めても新たな WebSocket が作られない
    await vi.advanceTimersByTimeAsync(60_000);
    expect(FakeWebSocket.instances).toHaveLength(0);
    // 手動で close しても再接続タイマーを設定しない
    ws.close();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(FakeWebSocket.instances).toHaveLength(0);
  });

  // ② https ガードのテスト

  it('② ws:// な baseUrl で onStatus("error") が呼ばれ、ソケットが開かない', () => {
    const onStatus = vi.fn();
    const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const source = new WebSocketBlockSource('ws://node.example.com:3001');
    source.onStatus = onStatus;
    source.start(vi.fn());

    // ソケットは作られない
    expect(FakeWebSocket.instances).toHaveLength(0);
    // onStatus('error') が呼ばれる
    expect(onStatus).toHaveBeenCalledWith('error');
    // console.warn が呼ばれる
    expect(consoleSpy).toHaveBeenCalled();
  });

  it('② http:// な baseUrl で onStatus("error") が呼ばれ、ソケットが開かない', () => {
    const onStatus = vi.fn();
    const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const source = new WebSocketBlockSource('http://node.example.com:3001');
    source.onStatus = onStatus;
    source.start(vi.fn());

    expect(FakeWebSocket.instances).toHaveLength(0);
    expect(onStatus).toHaveBeenCalledWith('error');
    expect(consoleSpy).toHaveBeenCalled();
  });

  it('② https:// な baseUrl では正常にソケットが開く', () => {
    const onStatus = vi.fn();
    const source = new WebSocketBlockSource('https://node.example.com:3001');
    source.onStatus = onStatus;
    source.start(vi.fn());

    // ソケットが1個作られる
    expect(FakeWebSocket.instances).toHaveLength(1);
    // 'connecting' が呼ばれる（'error' は呼ばれない）
    expect(onStatus).toHaveBeenCalledWith('connecting');
    expect(onStatus).not.toHaveBeenCalledWith('error');

    source.stop();
  });

  it('② https ガード失敗後、start() の呼び出し元は例外を受け取らない', () => {
    const source = new WebSocketBlockSource('http://insecure.example.com:3001');
    // start() が例外を投げないこと
    expect(() => source.start(vi.fn())).not.toThrow();
  });
});
