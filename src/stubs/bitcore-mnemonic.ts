// 空スタブ: symbol-sdk の Bip32.js が top-level で `import Mnemonic from 'bitcore-mnemonic'`
// するが、本アプリは Bip32 / ニーモニックを一切使わない。bitcore-lib(CJS) を本番バンドルに
// 取り込むと "exports is not defined" で実行時クラッシュするため、未使用のこの依存をスタブ化して
// サブツリーごとバンドルから除外する。万一インスタンス化されたら気付けるよう throw する。
export default class MnemonicStub {
  constructor() {
    throw new Error('bitcore-mnemonic is stubbed out (Bip32/mnemonic は本アプリ未使用)');
  }
}
