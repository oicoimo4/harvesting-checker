import { describe, it, expect } from 'vitest';
import { estimateHarvest } from '@/domain/estimate';
import { harvestMatchReason, isHarvestedBy } from '@/domain/detect';
import type { AccountInfo, BlockHeader } from '@/domain/types';

// ----------------------------------------------------------------
// タスク①: importancePresent による「0 vs フィールド欠落」の区別
// ----------------------------------------------------------------
const net = {
  blockTargetSeconds: 30,
  totalChainImportance: 1_000_000n,
  minHarvesterBalanceMicro: 10_000_000_000n,
  difficulty: 1_000n,
  difficultyReference: 1_000n,
};

describe('estimateHarvest - importancePresent', () => {
  it('importancePresent=false → importance取得失敗として ineligible', () => {
    const r = estimateHarvest(
      {
        importanceRaw: 0n,
        balanceMicroXym: 20_000_000_000n,
        linkedPublicKey: 'AA',
        importancePresent: false,
      },
      net,
    );
    expect(r.eligible).toBe(false);
    expect(r.reason).toContain('ノード応答が想定外');
  });

  it('importancePresent=true かつ importanceRaw=0 → 計算期間待機メッセージ', () => {
    const r = estimateHarvest(
      {
        importanceRaw: 0n,
        balanceMicroXym: 20_000_000_000n,
        linkedPublicKey: 'AA',
        importancePresent: true,
      },
      net,
    );
    expect(r.eligible).toBe(false);
    expect(r.reason).toContain('計算期間');
  });

  it('importancePresent 省略（undefined）かつ importanceRaw=0 → 計算期間待機メッセージ（後方互換）', () => {
    const r = estimateHarvest(
      {
        importanceRaw: 0n,
        balanceMicroXym: 20_000_000_000n,
        linkedPublicKey: 'AA',
        // importancePresent は省略
      },
      net,
    );
    expect(r.eligible).toBe(false);
    expect(r.reason).toContain('計算期間');
  });

  it('importancePresent=false は残高チェックより後に評価される（残高不足は優先）', () => {
    const r = estimateHarvest(
      {
        importanceRaw: 0n,
        balanceMicroXym: 1_000_000n, // 残高不足
        linkedPublicKey: 'AA',
        importancePresent: false,
      },
      net,
    );
    expect(r.eligible).toBe(false);
    expect(r.reason).toContain('最低残高');
  });

  it('importancePresent=false でも importance フィールドが存在する場合（present=true）は通常計算', () => {
    const r = estimateHarvest(
      {
        importanceRaw: 100n,
        balanceMicroXym: 20_000_000_000n,
        linkedPublicKey: 'AA',
        importancePresent: true,
      },
      net,
    );
    expect(r.eligible).toBe(true);
  });
});

// ----------------------------------------------------------------
// タスク⑤: harvestMatchReason の理由出し分け
// ----------------------------------------------------------------
describe('harvestMatchReason', () => {
  const baseAccount: AccountInfo = {
    address: 'NABC',
    publicKey: 'MAINPUB',
    importanceRaw: 100n,
    importanceHeight: 1n,
    balanceMicroXym: 20_000_000_000n,
    linkedPublicKey: 'LINKEDKEY',
    nodePublicKey: 'NODEKEY',
  };
  const noResolve = () => null;

  it('linked 鍵が署名 → "linked"', () => {
    const block: BlockHeader = { height: 1n, signerPublicKey: 'linkedkey', beneficiaryAddress: 'XXXX' };
    expect(harvestMatchReason(block, baseAccount, noResolve)).toBe('linked');
  });

  it('node 鍵が署名 → "node"', () => {
    const block: BlockHeader = { height: 1n, signerPublicKey: 'nodekey', beneficiaryAddress: 'XXXX' };
    expect(harvestMatchReason(block, baseAccount, noResolve)).toBe('node');
  });

  it('beneficiary が本人 → "beneficiary"', () => {
    const block: BlockHeader = { height: 1n, signerPublicKey: 'OTHER', beneficiaryAddress: 'nabc' };
    expect(harvestMatchReason(block, baseAccount, noResolve)).toBe('beneficiary');
  });

  it('署名者アドレスが本人 → "signer"', () => {
    const block: BlockHeader = { height: 1n, signerPublicKey: 'SOMEPUB', beneficiaryAddress: 'XXXX' };
    const resolve = (pk: string) => (pk === 'SOMEPUB' ? 'NABC' : null);
    expect(harvestMatchReason(block, baseAccount, resolve)).toBe('signer');
  });

  it('無関係なブロック → null', () => {
    const block: BlockHeader = { height: 1n, signerPublicKey: 'OTHER', beneficiaryAddress: 'YYYY' };
    expect(harvestMatchReason(block, baseAccount, noResolve)).toBeNull();
  });

  it('linked が node より優先される（linked/node 両方にマッチする鍵がある場合）', () => {
    // linked と node が同じ鍵に設定されている場合、linked を返す
    const account: AccountInfo = {
      ...baseAccount,
      linkedPublicKey: 'SAMEKEY',
      nodePublicKey: 'SAMEKEY',
    };
    const block: BlockHeader = { height: 1n, signerPublicKey: 'samekey', beneficiaryAddress: 'XXXX' };
    expect(harvestMatchReason(block, account, noResolve)).toBe('linked');
  });

  it('linked がないアカウントで node 鍵が署名 → "node"', () => {
    const account: AccountInfo = {
      ...baseAccount,
      linkedPublicKey: undefined,
      nodePublicKey: 'NODEONLY',
    };
    const block: BlockHeader = { height: 1n, signerPublicKey: 'nodeonly', beneficiaryAddress: 'XXXX' };
    expect(harvestMatchReason(block, account, noResolve)).toBe('node');
  });

  it('node がないアカウントで linked 鍵が署名 → "linked"', () => {
    const account: AccountInfo = {
      ...baseAccount,
      linkedPublicKey: 'LINKEDONLY',
      nodePublicKey: undefined,
    };
    const block: BlockHeader = { height: 1n, signerPublicKey: 'linkedonly', beneficiaryAddress: 'XXXX' };
    expect(harvestMatchReason(block, account, noResolve)).toBe('linked');
  });

  it('大文字小文字を区別しない（case-insensitive）', () => {
    const block: BlockHeader = { height: 1n, signerPublicKey: 'LinkedKey', beneficiaryAddress: 'XXXX' };
    expect(harvestMatchReason(block, baseAccount, noResolve)).toBe('linked');
  });
});

// ----------------------------------------------------------------
// isHarvestedBy が harvestMatchReason に委譲しても後方互換を維持
// ----------------------------------------------------------------
describe('isHarvestedBy (harvestMatchReason 委譲後の後方互換)', () => {
  const account: AccountInfo = {
    address: 'NABC',
    publicKey: 'MAINPUB',
    importanceRaw: 100n,
    importanceHeight: 1n,
    balanceMicroXym: 20_000_000_000n,
    linkedPublicKey: 'REMOTEKEY',
  };
  const noResolve = () => null;

  it('linked 鍵で検知', () => {
    const block: BlockHeader = { height: 1n, signerPublicKey: 'remotekey', beneficiaryAddress: 'XXXX' };
    expect(isHarvestedBy(block, account, noResolve)).toBe(true);
  });

  it('beneficiary で検知', () => {
    const block: BlockHeader = { height: 1n, signerPublicKey: 'OTHER', beneficiaryAddress: 'nabc' };
    expect(isHarvestedBy(block, account, noResolve)).toBe(true);
  });

  it('signer アドレスで検知', () => {
    const block: BlockHeader = { height: 1n, signerPublicKey: 'SOMEPUB', beneficiaryAddress: 'XXXX' };
    expect(isHarvestedBy(block, account, (pk) => (pk === 'SOMEPUB' ? 'NABC' : null))).toBe(true);
  });

  it('無関係なブロックは false', () => {
    const block: BlockHeader = { height: 1n, signerPublicKey: 'OTHER', beneficiaryAddress: 'YYYY' };
    expect(isHarvestedBy(block, account, noResolve)).toBe(false);
  });
});
