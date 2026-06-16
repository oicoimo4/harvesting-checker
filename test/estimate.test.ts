import { describe, it, expect } from 'vitest';
import { estimateHarvest } from '@/domain/estimate';
import { isHarvestedBy } from '@/domain/detect';
import type { AccountInfo, BlockHeader } from '@/domain/types';

const net = {
  blockTargetSeconds: 30,
  totalChainImportance: 1_000_000n,
  minHarvesterBalanceMicro: 10_000_000_000n, // 10,000 XYM
  // difficulty == difficultyReference → 参加率100%（従来の総量ベースと一致）
  difficulty: 1_000n,
  difficultyReference: 1_000n,
};

describe('estimateHarvest', () => {
  it('残高が閾値未満なら ineligible', () => {
    const r = estimateHarvest(
      { importanceRaw: 100n, balanceMicroXym: 9_000_000_000n, linkedPublicKey: 'AA' },
      net,
    );
    expect(r.eligible).toBe(false);
    expect(r.reason).toContain('最低残高');
  });

  it('importance=0 なら ineligible', () => {
    const r = estimateHarvest(
      { importanceRaw: 0n, balanceMicroXym: 20_000_000_000n, linkedPublicKey: 'AA' },
      net,
    );
    expect(r.eligible).toBe(false);
    expect(r.reason).toContain('importance');
  });

  it('p=1/10000, 30秒ブロック → 期待間隔 300000秒', () => {
    const r = estimateHarvest(
      { importanceRaw: 100n, balanceMicroXym: 20_000_000_000n, linkedPublicKey: 'AA' },
      net, // total=1_000_000 → p=100/1_000_000 = 1e-4
    );
    expect(r.eligible).toBe(true);
    expect(r.probabilityPerBlock).toBeCloseTo(1e-4, 10);
    expect(r.expectedSeconds).toBeCloseTo(300_000, 5); // 30 / 1e-4
    // 24hで1回以上の確率 = 1 - (1-1e-4)^2880 ≈ 0.2497
    expect(r.chanceWithin24h).toBeGreaterThan(0.24);
    expect(r.chanceWithin24h).toBeLessThan(0.26);
  });

  it('参加率で補正: difficulty が基準の半分なら参加importance半減→頻度2倍', () => {
    const halfNet = { ...net, difficulty: 500n, difficultyReference: 1_000n }; // 参加率50%
    const r = estimateHarvest(
      { importanceRaw: 100n, balanceMicroXym: 20_000_000_000n, linkedPublicKey: 'AA' },
      halfNet,
    );
    expect(r.eligible).toBe(true);
    expect(r.participatingRatio).toBeCloseTo(0.5, 10);
    // 参加 importance = 1_000_000 × 0.5 = 500_000 → p = 100/500_000 = 2e-4
    expect(r.probabilityPerBlock).toBeCloseTo(2e-4, 10);
    expect(r.expectedSeconds).toBeCloseTo(150_000, 5); // 30 / 2e-4（=参加率100%時の半分）
  });

  it('nodewatch の harvestingPowerRaw があれば difficulty より優先（分母に直接使用）', () => {
    const r = estimateHarvest(
      { importanceRaw: 100n, balanceMicroXym: 20_000_000_000n, linkedPublicKey: 'AA' },
      { ...net, difficulty: 500n, harvestingPowerRaw: 250_000n }, // 参加importance=250,000 を直接使用
    );
    expect(r.eligible).toBe(true);
    expect(r.participatingSource).toBe('nodewatch');
    expect(r.participatingRatio).toBeCloseTo(0.25, 10); // 250,000 / 1,000,000
    expect(r.probabilityPerBlock).toBeCloseTo(4e-4, 10); // 100 / 250,000
    expect(r.expectedSeconds).toBeCloseTo(75_000, 5); // 30 / 4e-4
  });

  it('harvestingPowerRaw が無ければ difficulty 推定にフォールバック', () => {
    const r = estimateHarvest(
      { importanceRaw: 100n, balanceMicroXym: 20_000_000_000n, linkedPublicKey: 'AA' },
      net,
    );
    expect(r.participatingSource).toBe('difficulty');
  });

  it('difficulty が基準超過でも参加率は1.0にクランプ', () => {
    const overNet = { ...net, difficulty: 5_000n, difficultyReference: 1_000n };
    const r = estimateHarvest(
      { importanceRaw: 100n, balanceMicroXym: 20_000_000_000n, linkedPublicKey: 'AA' },
      overNet,
    );
    expect(r.participatingRatio).toBe(1);
    expect(r.expectedSeconds).toBeCloseTo(300_000, 5); // 参加率100%と同じ
  });

  it('linked未設定なら eligible だが未委任を理由表示', () => {
    const r = estimateHarvest(
      { importanceRaw: 100n, balanceMicroXym: 20_000_000_000n },
      net,
    );
    expect(r.eligible).toBe(true);
    expect(r.reason).toContain('委任');
  });
});

describe('isHarvestedBy', () => {
  const account: AccountInfo = {
    address: 'NABC',
    publicKey: 'MAINPUB',
    importanceRaw: 100n,
    importanceHeight: 1n,
    balanceMicroXym: 20_000_000_000n,
    linkedPublicKey: 'REMOTEKEY',
  };
  const noResolve = () => null;

  it('委任先リモート鍵が署名したら検知', () => {
    const block: BlockHeader = { height: 1n, signerPublicKey: 'remotekey', beneficiaryAddress: 'XXXX' };
    expect(isHarvestedBy(block, account, noResolve)).toBe(true);
  });

  it('beneficiary が本人なら検知', () => {
    const block: BlockHeader = { height: 1n, signerPublicKey: 'OTHER', beneficiaryAddress: 'nabc' };
    expect(isHarvestedBy(block, account, noResolve)).toBe(true);
  });

  it('署名者アドレスが本人なら検知（直接ハーベスト）', () => {
    const block: BlockHeader = { height: 1n, signerPublicKey: 'SOMEPUB', beneficiaryAddress: 'XXXX' };
    expect(isHarvestedBy(block, account, (pk) => (pk === 'SOMEPUB' ? 'NABC' : null))).toBe(true);
  });

  it('無関係なブロックは検知しない', () => {
    const block: BlockHeader = { height: 1n, signerPublicKey: 'OTHER', beneficiaryAddress: 'YYYY' };
    expect(isHarvestedBy(block, account, noResolve)).toBe(false);
  });
});
