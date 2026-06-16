import type { AccountInfo, BlockHeader } from './types';

/**
 * harvestMatchReason が返す、どの条件でブロックが対象アカウントに一致したかを示す理由。
 *
 *   'linked'      - signerPublicKey が linked リモート鍵と一致（委任ハーベスト・linked鍵）
 *   'node'        - signerPublicKey が node リモート鍵と一致（委任ハーベスト・node鍵）
 *   'beneficiary' - beneficiaryAddress が対象アカウントのアドレスと一致
 *   'signer'      - signerPublicKey から導出したアドレスが対象アカウントのアドレスと一致（直接ハーベスト）
 */
export type HarvestMatchReason = 'signer' | 'linked' | 'node' | 'beneficiary';

/**
 * このブロックが対象アカウントによってハーベストされた場合、その検知理由を返す純粋関数。
 * 一致しない場合は null を返す。
 *
 * 評価優先順位（isHarvestedBy の評価順に合わせる）:
 *   1. linked リモート鍵との一致 → 'linked'
 *   2. node リモート鍵との一致   → 'node'
 *   3. beneficiaryAddress の一致  → 'beneficiary'
 *   4. signerPublicKey 由来アドレスの一致 → 'signer'
 *
 * @param resolveSignerAddress 署名公開鍵 → アドレス文字列に変換する関数（symbol-sdk ラッパを注入）
 */
export function harvestMatchReason(
  block: BlockHeader,
  account: AccountInfo,
  resolveSignerAddress: (publicKeyHex: string) => string | null,
): HarvestMatchReason | null {
  const signer = block.signerPublicKey?.toUpperCase();
  const target = account.address.toUpperCase();

  // 1: linked リモート鍵との一致
  if (signer && account.linkedPublicKey && signer === account.linkedPublicKey.toUpperCase()) {
    return 'linked';
  }

  // 2: node リモート鍵との一致
  if (signer && account.nodePublicKey && signer === account.nodePublicKey.toUpperCase()) {
    return 'node';
  }

  // 3: 受益者アドレス
  if (block.beneficiaryAddress?.toUpperCase() === target) {
    return 'beneficiary';
  }

  // 4: 署名者アドレスの導出（最後に試す。変換コストがあるため）
  if (signer) {
    const signerAddress = resolveSignerAddress(signer);
    if (signerAddress && signerAddress.toUpperCase() === target) {
      return 'signer';
    }
  }

  return null;
}

/**
 * このブロックが対象アカウントによってハーベストされたか判定する（純粋関数）。
 *
 * 委任ハーベスト（メインネットの大半）では、ブロックの signerPublicKey は本人鍵ではなく
 * 委任先のリモート鍵になる。そのため OR 条件で複数の手がかりを併用する:
 *
 *   1. signerPublicKey から導出したアドレス === 入力アドレス（直接ハーベスト）
 *   2. signerPublicKey が linked / node のリモート鍵と一致（委任ハーベスト）
 *   3. beneficiaryAddress === 入力アドレス（受益者指定運用）
 *
 * @param resolveSignerAddress 署名公開鍵 → アドレス文字列に変換する関数（symbol-sdk ラッパを注入）
 */
export function isHarvestedBy(
  block: BlockHeader,
  account: AccountInfo,
  resolveSignerAddress: (publicKeyHex: string) => string | null,
): boolean {
  return harvestMatchReason(block, account, resolveSignerAddress) !== null;
}
