import { describe, it, expect } from 'vitest';
import { SymbolCrypto } from '@/infrastructure/symbol/sdk';

// 実メインネットノード(sym-main-01.opening-line.jp)の実データで取得した値。
// REST/WS は address を hex(48文字) で返すため、base32 への正規化が必須。
const SIGNER_PUB = '81A7B0B08A49F1DC269BE2DBA9A49FD112DE324D11A4C76C5D7AA82B7EA29BDC';
const SIGNER_ADDR_HEX = '68872658483F849CFAD506912ADEAC8FC2E11985D1A2DCBF';
const SIGNER_ADDR_B32 = 'NCDSMWCIH6CJZ6WVA2ISVXVMR7BOCGMF2GRNZPY';
const BEN_HEX = '6855BE269754796649F9840BFA1EC78F745C3A0AA4CDC4F4';
const BEN_B32 = 'NBK34JUXKR4WMSPZQQF7UHWHR52FYOQKUTG4J5A';

describe('SymbolCrypto (mainnet, 実データ検証)', () => {
  const crypto = new SymbolCrypto('mainnet');

  it('publicKeyToAddress: 署名公開鍵 → base32 アドレス', () => {
    expect(crypto.publicKeyToAddress(SIGNER_PUB)).toBe(SIGNER_ADDR_B32);
  });

  it('addressToBase32: hex(48) → base32', () => {
    expect(crypto.addressToBase32(SIGNER_ADDR_HEX)).toBe(SIGNER_ADDR_B32);
    expect(crypto.addressToBase32(BEN_HEX)).toBe(BEN_B32);
  });

  it('addressToBase32: base32 はそのまま canonical base32 を返す', () => {
    expect(crypto.addressToBase32(SIGNER_ADDR_B32)).toBe(SIGNER_ADDR_B32);
  });

  it('addressToBase32: ハイフン表記も正規化', () => {
    const hyphenated = SIGNER_ADDR_B32.match(/.{1,6}/g)!.join('-');
    expect(crypto.addressToBase32(hyphenated)).toBe(SIGNER_ADDR_B32);
  });

  it('addressToBase32: 不正値は null', () => {
    expect(crypto.addressToBase32('not-an-address')).toBeNull();
  });

  it('addressToBase32: undefined/null/空文字でも例外を投げず null（beneficiary 未設定ブロック対策）', () => {
    expect(crypto.addressToBase32(undefined)).toBeNull();
    expect(crypto.addressToBase32(null)).toBeNull();
    expect(crypto.addressToBase32('')).toBeNull();
  });

  it('isValidAddress: 正当な base32 は true / ゴミは false', () => {
    expect(crypto.isValidAddress(SIGNER_ADDR_B32)).toBe(true);
    expect(crypto.isValidAddress('NOTANADDRESS')).toBe(false);
  });
});
