import { PublicKey, utils } from 'symbol-sdk';
import { SymbolFacade, Address } from 'symbol-sdk/symbol';
import type { NetworkName } from '@/config/networks';

// symbol-sdk v3.2.2 の役割は「暗号・アドレスユーティリティ」に限定する。
// REST/WebSocket は v3 に専用クライアントが無いので素の fetch/WebSocket を使う。
//
// 検証済み API（実ノードでレスポンス形も確認済み）:
//   new SymbolFacade('mainnet' | 'testnet')        … network 文字列を受ける
//   facade.network.isValidAddressString(str)        … チェックサム込みの検証
//   facade.network.publicKeyToAddress(PublicKey)    … 公開鍵→Address(base32)
//   new Address(utils.hexToUint8(hex))              … REST/WS の hex アドレス→Address
//   new PublicKey(hex), utils                       … root 'symbol-sdk' から import
//
// 重要: Symbol REST/WS は address を **hex（24byte=48文字）** で返す
// （/accounts の account.address や block.beneficiaryAddress）。
// ユーザー入力は base32（NABC...）なので、検知前に base32 へ正規化して突き合わせる。

export class SymbolCrypto {
  private readonly facade: SymbolFacade;

  constructor(network: NetworkName) {
    this.facade = new SymbolFacade(network);
  }

  /** ハイフン表記を正規化したうえでチェックサム込み検証 */
  isValidAddress(input: string): boolean {
    const normalized = this.normalize(input);
    try {
      return this.facade.network.isValidAddressString(normalized);
    } catch {
      return false;
    }
  }

  normalize(input: string): string {
    return input.trim().replace(/-/g, '').toUpperCase();
  }

  /** 署名公開鍵(hex) → アドレス文字列(base32)。委任ハーベスト検知に使用 */
  publicKeyToAddress(publicKeyHex: string): string | null {
    try {
      const addr = this.facade.network.publicKeyToAddress(new PublicKey(publicKeyHex));
      return addr.toString();
    } catch {
      return null;
    }
  }

  /**
   * REST/WS が返す hex アドレス（48文字）、または base32 文字列を
   * canonical な base32 表記へ正規化する。検知時の突き合わせに使う。
   * 変換できない場合は null。
   */
  addressToBase32(addr?: string | null): string | null {
    if (!addr) return null;
    const s = addr.trim();
    try {
      if (/^[0-9A-Fa-f]{48}$/.test(s)) {
        return new Address(utils.hexToUint8(s)).toString();
      }
      return new Address(s.replace(/-/g, '').toUpperCase()).toString();
    } catch {
      return null;
    }
  }
}
