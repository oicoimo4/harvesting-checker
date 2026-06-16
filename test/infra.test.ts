import { describe, it, expect, vi } from 'vitest';
import { parseU64, parseDurationSeconds } from '@/infrastructure/NodeClient';
import { selectHealthyNode, assertHttps, MixedContentError } from '@/infrastructure/nodeSelect';
import { isHarvestedBy } from '@/domain/detect';
import type { AccountInfo, BlockHeader } from '@/domain/types';

// ---------------------------------------------------------------------------
// parseU64
// ---------------------------------------------------------------------------

describe('parseU64', () => {
  it('文字列の数字を bigint に変換する', () => {
    expect(parseU64('12345')).toBe(12345n);
  });

  it('number を bigint に変換する（小数は切り捨て）', () => {
    expect(parseU64(42)).toBe(42n);
    expect(parseU64(42.9)).toBe(42n);
  });

  it('[low, high] ペア形式を bigint に変換する', () => {
    // high=1, low=0 → (1 << 32) | 0 = 4294967296
    expect(parseU64([0, 1])).toBe(4294967296n);
    // high=0, low=5 → 5
    expect(parseU64([5, 0])).toBe(5n);
    // 実際の値: high=2, low=3 → (2 << 32) | 3 = 8589934595
    expect(parseU64([3, 2])).toBe(8589934595n);
  });

  it("アポストロフィ区切り文字列を正しく変換する（'8'999'999'998'000'000'）", () => {
    expect(parseU64("8'999'999'998'000'000")).toBe(8_999_999_998_000_000n);
  });

  it('アンダースコア / カンマ区切りも受け付ける', () => {
    expect(parseU64('1_000_000')).toBe(1_000_000n);
    expect(parseU64('1,000,000')).toBe(1_000_000n);
  });

  it('null を受け取ったら 0n を返す', () => {
    expect(parseU64(null)).toBe(0n);
  });

  it('undefined を受け取ったら 0n を返す', () => {
    expect(parseU64(undefined)).toBe(0n);
  });

  it('不正な文字列は 0n を返す', () => {
    expect(parseU64('abc')).toBe(0n);
    expect(parseU64('')).toBe(0n);
  });

  it('既に bigint なら そのまま返す', () => {
    expect(parseU64(99n)).toBe(99n);
  });
});

// ---------------------------------------------------------------------------
// parseDurationSeconds
// ---------------------------------------------------------------------------

describe('parseDurationSeconds', () => {
  it('"30s" → 30 秒', () => {
    expect(parseDurationSeconds('30s', 0)).toBe(30);
  });

  it('"1m" → 60 秒', () => {
    expect(parseDurationSeconds('1m', 0)).toBe(60);
  });

  it('"500ms" → 0.5 秒', () => {
    expect(parseDurationSeconds('500ms', 0)).toBe(0.5);
  });

  it('"2h" → 7200 秒', () => {
    expect(parseDurationSeconds('2h', 0)).toBe(7200);
  });

  it('"1d" → 86400 秒', () => {
    expect(parseDurationSeconds('1d', 0)).toBe(86400);
  });

  it('単位なし数字は 秒 として扱う', () => {
    expect(parseDurationSeconds('45', 0)).toBe(45);
  });

  it('number が渡されたら秒としてそのまま返す', () => {
    expect(parseDurationSeconds(120, 0)).toBe(120);
  });

  it('不正値はフォールバック値を返す', () => {
    expect(parseDurationSeconds('invalid', 30)).toBe(30);
    expect(parseDurationSeconds(null, 15)).toBe(15);
    expect(parseDurationSeconds(undefined, 10)).toBe(10);
    expect(parseDurationSeconds('', 5)).toBe(5);
  });
});

// ---------------------------------------------------------------------------
// assertHttps
// ---------------------------------------------------------------------------

describe('assertHttps', () => {
  it('https:// は通過する', () => {
    expect(() => assertHttps('https://example.com:3001')).not.toThrow();
  });

  it('wss:// は通過する', () => {
    expect(() => assertHttps('wss://example.com:3001')).not.toThrow();
  });

  it('http:// は MixedContentError をスローする', () => {
    expect(() => assertHttps('http://example.com:3001')).toThrowError(MixedContentError);
  });

  it('ws:// は MixedContentError をスローする', () => {
    expect(() => assertHttps('ws://example.com:3001')).toThrowError(MixedContentError);
  });
});

// ---------------------------------------------------------------------------
// selectHealthyNode
// ---------------------------------------------------------------------------

describe('selectHealthyNode', () => {
  /** 正常レスポンスを返す fetch モック */
  const makeFetch = (
    results: Record<string, { ok: boolean; body?: unknown; throws?: boolean }>,
  ): typeof fetch => {
    return vi.fn().mockImplementation(async (url: string) => {
      const key = Object.keys(results).find((k) => url.includes(k));
      if (!key) throw new Error(`モック未定義: ${url}`);
      const r = results[key];
      if (r.throws) throw new Error('connection refused');
      return {
        ok: r.ok,
        status: r.ok ? 200 : 500,
        json: async () => r.body ?? {},
      } as Response;
    });
  };

  const healthy = { ok: true, body: { status: { apiNode: 'up', db: 'up' } } };
  const down = { ok: true, body: { status: { apiNode: 'down', db: 'up' } } };
  const httpError = { ok: false };
  const unreachable = { ok: false, throws: true };

  it('1番目が死んでいて2番目が生きていれば2番目を返す', async () => {
    const fetchMock = makeFetch({
      'node1.example.com': { ok: false, throws: true },
      'node2.example.com': healthy,
    });
    const result = await selectHealthyNode(
      ['https://node1.example.com:3001', 'https://node2.example.com:3001'],
      fetchMock as unknown as typeof fetch,
    );
    expect(result).toBe('https://node2.example.com:3001');
  });

  it('1番目が生きていれば1番目を返す', async () => {
    const fetchMock = makeFetch({ 'node1.example.com': healthy });
    const result = await selectHealthyNode(
      ['https://node1.example.com:3001'],
      fetchMock as unknown as typeof fetch,
    );
    expect(result).toBe('https://node1.example.com:3001');
  });

  it('全滅したら Error をスローする', async () => {
    const fetchMock = makeFetch({
      'node1.example.com': unreachable,
      'node2.example.com': httpError,
      'node3.example.com': down,
    });
    await expect(
      selectHealthyNode(
        [
          'https://node1.example.com:3001',
          'https://node2.example.com:3001',
          'https://node3.example.com:3001',
        ],
        fetchMock as unknown as typeof fetch,
      ),
    ).rejects.toThrow('利用可能なノードが見つかりませんでした');
  });

  it('空の候補配列でも Error をスローする', async () => {
    const fetchMock = vi.fn();
    await expect(
      selectHealthyNode([], fetchMock as unknown as typeof fetch),
    ).rejects.toThrow('ノード候補が空です');
  });

  it('http:// の候補はスキップして次の https:// 候補を返す', async () => {
    const fetchMock = makeFetch({ 'node2.example.com': healthy });
    const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const result = await selectHealthyNode(
      ['http://node1.example.com:3001', 'https://node2.example.com:3001'],
      fetchMock as unknown as typeof fetch,
    );
    expect(result).toBe('https://node2.example.com:3001');
    // Mixed Content 警告が出力されていること
    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });
});

// ---------------------------------------------------------------------------
// isHarvestedBy — 追加ケース
// ---------------------------------------------------------------------------

describe('isHarvestedBy（追加ケース）', () => {
  const base: AccountInfo = {
    address: 'NABC123',
    publicKey: 'MAINPUB',
    importanceRaw: 100n,
    importanceHeight: 1n,
    balanceMicroXym: 20_000_000_000n,
  };

  it('大文字小文字の差は無視して linkedPublicKey が一致したら検知', () => {
    const account: AccountInfo = { ...base, linkedPublicKey: 'RemoteKey' };
    const block: BlockHeader = { height: 1n, signerPublicKey: 'remotekey', beneficiaryAddress: 'OTHER' };
    expect(isHarvestedBy(block, account, () => null)).toBe(true);
  });

  it('linkedPublicKey のみ設定（nodePublicKey なし）で検知できる', () => {
    const account: AccountInfo = { ...base, linkedPublicKey: 'REMOTEKEY' };
    const block: BlockHeader = { height: 1n, signerPublicKey: 'REMOTEKEY', beneficiaryAddress: 'OTHER' };
    expect(isHarvestedBy(block, account, () => null)).toBe(true);
  });

  it('nodePublicKey のみ設定（linkedPublicKey なし）で検知できる', () => {
    const account: AccountInfo = { ...base, nodePublicKey: 'NODEKEY' };
    const block: BlockHeader = { height: 1n, signerPublicKey: 'NODEKEY', beneficiaryAddress: 'OTHER' };
    expect(isHarvestedBy(block, account, () => null)).toBe(true);
  });

  it('全不一致（linked/node ともなし・beneficiary 違い・signer アドレス違い）は false', () => {
    const account: AccountInfo = { ...base }; // linked/node なし
    const block: BlockHeader = { height: 1n, signerPublicKey: 'UNRELATED', beneficiaryAddress: 'NOBODY' };
    expect(isHarvestedBy(block, account, () => null)).toBe(false);
  });

  it('beneficiaryAddress の大文字小文字の差は無視して検知', () => {
    const account: AccountInfo = { ...base }; // address = 'NABC123'
    const block: BlockHeader = { height: 1n, signerPublicKey: 'OTHER', beneficiaryAddress: 'nabc123' };
    expect(isHarvestedBy(block, account, () => null)).toBe(true);
  });

  it('resolveSignerAddress が null を返せば signer アドレス判定は false', () => {
    const account: AccountInfo = { ...base };
    const block: BlockHeader = { height: 1n, signerPublicKey: 'ANYPUB', beneficiaryAddress: 'OTHER' };
    expect(isHarvestedBy(block, account, () => null)).toBe(false);
  });
});
