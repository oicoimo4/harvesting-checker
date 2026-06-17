import type { AccountInfo, BlockHeader, NetworkParams } from '@/domain/types';
import type { NodeClientPort } from './ports';
import { NETWORKS, type NetworkName } from '@/config/networks';
import {
  FALLBACK_BLOCK_TARGET_SECONDS,
  FALLBACK_IMPORTANCE_GROUPING,
  DIFFICULTY_REFERENCE,
  DIFFICULTY_SAMPLE_BLOCKS,
} from '@/config/constants';

/**
 * Symbol REST を素の fetch で叩くクライアント。
 *
 * NOTE: 各エンドポイントのレスポンス構造は実ノードの JSON で最終確認すること。
 * 64bit 値は文字列やアポストロフィ区切り("8'999'999'998'000'000")で返るため
 * parseU64 で吸収し、内部は bigint で一貫させる（number 化は確率計算の直前のみ）。
 */
export class NodeClient implements NodeClientPort {
  constructor(
    private readonly baseUrl: string,
    private readonly network: NetworkName,
  ) {}

  private async get<T>(path: string): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      // 呼び出し側で 404（未着金アドレス等）を区別できるよう status を載せる。
      throw Object.assign(new Error(`REST ${path} -> ${res.status}`), { status: res.status });
    }
    return (await res.json()) as T;
  }

  async getNetworkParams(): Promise<NetworkParams> {
    const [props, chain] = await Promise.all([
      this.get<any>('/network/properties'),
      this.get<any>('/chain/info'),
    ]);
    const c = props.chain ?? {};
    const height = parseU64(chain.height);

    // 参加率の算出に difficulty を使う（§8.5 / config の DIFFICULTY_REFERENCE 参照）。
    // 単一ブロックだとブロックごとの±1〜2%のブレで目安がジッターするため、
    // 直近 DIFFICULTY_SAMPLE_BLOCKS 件を /blocks?pageSize=N で取得して平均し安定させる。
    // 取得失敗時は最新1ブロック→DIFFICULTY_REFERENCE（参加率100%）の順にフォールバック。
    let difficulty = DIFFICULTY_REFERENCE;
    try {
      const list = await this.get<any>(
        `/blocks?pageSize=${DIFFICULTY_SAMPLE_BLOCKS}&order=desc`,
      );
      const diffs: bigint[] = (list.data ?? [])
        .map((e: any) => parseU64(e?.block?.difficulty))
        .filter((d: bigint) => d > 0n);
      if (diffs.length > 0) {
        difficulty = diffs.reduce((a, b) => a + b, 0n) / BigInt(diffs.length);
      } else {
        const blk = await this.get<any>(`/blocks/${height.toString()}`);
        const d = parseU64(blk.block?.difficulty);
        if (d > 0n) difficulty = d;
      }
    } catch {
      /* difficulty が取れなければ参加率100%扱い */
    }

    // epochAdjustment（例 "1615853185s"）→ ms。block.timestamp を実時刻へ変換するのに使う。
    const epochAdjustmentMs = parseDurationSeconds(props.network?.epochAdjustment, 0) * 1000;

    return {
      blockTargetSeconds: parseDurationSeconds(c.blockGenerationTargetTime, FALLBACK_BLOCK_TARGET_SECONDS),
      importanceGrouping: Number(parseU64(c.importanceGrouping) || BigInt(FALLBACK_IMPORTANCE_GROUPING)),
      minHarvesterBalanceMicro: parseU64(c.minHarvesterBalance),
      totalChainImportance: parseU64(c.totalChainImportance),
      height,
      difficulty,
      difficultyReference: DIFFICULTY_REFERENCE,
      epochAdjustmentMs,
    };
  }

  async getAccount(address: string): Promise<AccountInfo> {
    const j = await this.get<any>(`/accounts/${address}`);
    const a = j.account;
    const xymId = NETWORKS[this.network].xymMosaicId.toUpperCase();
    const harvestMosaic = (a.mosaics ?? []).find(
      (m: any) => String(m.id).toUpperCase() === xymId,
    );
    return {
      address,
      publicKey: a.publicKey,
      importanceRaw: parseU64(a.importance),
      importanceHeight: parseU64(a.importanceHeight),
      balanceMicroXym: parseU64(harvestMosaic?.amount ?? '0'),
      linkedPublicKey: a.supplementalPublicKeys?.linked?.publicKey,
      nodePublicKey: a.supplementalPublicKeys?.node?.publicKey,
      importancePresent: 'importance' in a,
    };
  }

  async getBlock(height: bigint): Promise<BlockHeader> {
    const j = await this.get<any>(`/blocks/${height.toString()}`);
    const b = j.block;
    return {
      height: parseU64(b.height),
      signerPublicKey: b.signerPublicKey,
      beneficiaryAddress: b.beneficiaryAddress,
    };
  }

  /**
   * 指定した署名公開鍵が実際に獲得したブロックの「実時刻(epoch ms)」配列（直近 sampleSize 件）を返す。
   * block.timestamp(nemesis起点ms) を epochAdjustmentMs で実時刻へ変換する。
   * 委任ハーベストでは linked/node のリモート鍵が署名者になるためそれらを渡す。
   * /blocks?signerPublicKey= 検索が無効なノードでは空配列を返す（実測表示をスキップ）。
   * NodeClientPort には載せない（class 固有。テストモックを壊さないため）。
   */
  async getRecentHarvestTimestamps(
    signerKeys: string[],
    epochAdjustmentMs: number,
    sampleSize = 100,
  ): Promise<number[]> {
    const byHeight = new Map<string, number>(); // height -> epoch ms（重複排除）
    for (const key of signerKeys) {
      if (!key) continue;
      try {
        const j = await this.get<any>(
          `/blocks?signerPublicKey=${key}&pageSize=${sampleSize}&order=desc`,
        );
        for (const e of j.data ?? []) {
          const h = e?.block?.height;
          const ts = e?.block?.timestamp;
          if (h != null && ts != null) {
            byHeight.set(parseU64(h).toString(), epochAdjustmentMs + Number(parseU64(ts)));
          }
        }
      } catch {
        /* 検索エンドポイントが無効なら無視（実測は出さない） */
      }
    }
    return [...byHeight.values()];
  }
}

/** uint64 を string / number / [low, high] / アポストロフィ区切りいずれの形でも bigint に */
export function parseU64(value: unknown): bigint {
  if (value === null || value === undefined) return 0n;
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number') return BigInt(Math.trunc(value));
  if (Array.isArray(value) && value.length === 2) {
    const [low, high] = value.map((v) => BigInt(v));
    return (high << 32n) | low;
  }
  const cleaned = String(value).replace(/['_,\s]/g, '');
  if (/^\d+$/.test(cleaned)) return BigInt(cleaned);
  return 0n;
}

/** "30s" / "1m" / "30000ms" などのデュレーション文字列を秒に */
export function parseDurationSeconds(value: unknown, fallback: number): number {
  if (typeof value === 'number' && value > 0) return value;
  const s = String(value ?? '').trim();
  const m = s.match(/^(\d+)\s*(ms|s|m|h|d)?$/);
  if (!m) return fallback;
  const n = Number(m[1]);
  switch (m[2]) {
    case 'ms': return n / 1000;
    case 'm': return n * 60;
    case 'h': return n * 3600;
    case 'd': return n * 86400;
    case 's':
    default: return n;
  }
}
