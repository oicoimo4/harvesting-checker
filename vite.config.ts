import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import wasm from 'vite-plugin-wasm';
import topLevelAwait from 'vite-plugin-top-level-await';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import { fileURLToPath } from 'node:url';

// 詳細設計 7章「ブラウザビルドの最重要落とし穴」への対策:
//  symbol-sdk@3.2.2 は内部で `symbol-crypto-wasm-node`（Node版WASM）を静的importし、
//  かつ ed25519 実装選択コードに `process.env` 参照がある。さらに Bip32 経由で
//  bitcore-lib / bitcore-mnemonic / ripemd160(→readable-stream) を取り込み、
//  これらがモジュール読込時に Node の util / crypto / stream / process へ触れるため、
//  ブラウザでは何も対策しないと「画面真っ白（実行時クラッシュ）」になる。対策:
//   1) Node版WASM → ブラウザ版 `symbol-crypto-wasm-web` にエイリアス
//   2) Node 組み込みを広く polyfill（buffer/util/crypto/stream/process 等）
//   3) wasm / top-level-await プラグインで .wasm を取り込めるように
//   4) define で process.env.SYMBOL_SDK_NO_WASM / process.browser / process.version を固定
//      （readable-stream の `process.version.slice` / `!process.browser` 対策）
//
// 重要: これらブラウザ向け polyfill/define は **Vitest(Node)実行時には適用しない**。
// Node には本物の process/util/crypto があり、define で process.version を上書きすると
// "Cannot assign to read only property 'version'" 等で Node 内部が壊れるため。
export default defineConfig(() => {
  const isTest = process.env.VITEST === 'true';

  return {
    // GitHub Pages のプロジェクトサイト（user.github.io/<repo>/ のサブパス）でも
    // 資産が解決できるよう相対ベースにする。ルーター無し(状態ベースタブ)なので相対で問題ない。
    base: './',
    plugins: [
      react(),
      wasm(),
      topLevelAwait(),
      // テスト(Node)では polyfill 不要・むしろ有害なので本番/開発のみ適用。
      ...(isTest
        ? []
        : [
            // crypto は除外: 本アプリのアドレス処理は @noble/hashes と ripemd160 を使い node crypto を
            // 呼ばない。crypto-browserify(CJS) を入れると本番で "exports is not defined" を起こすため
            // polyfill せず空に外部化する（Bip32/Cipher など未使用経路でのみ参照されるだけ）。
            nodePolyfills({
              exclude: ['crypto'],
              globals: { Buffer: true, process: true, global: true },
            }),
          ]),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        'symbol-crypto-wasm-node': 'symbol-crypto-wasm-web',
        // 未使用の Bip32/ニーモニック依存(bitcore-lib, CJS)を空スタブに置換し、本番バンドルの
        // "exports is not defined" クラッシュを回避（dev は esbuild 事前バンドルで顕在化しない）。
        'bitcore-mnemonic': fileURLToPath(new URL('./src/stubs/bitcore-mnemonic.ts', import.meta.url)),
      },
    },
    // ブラウザ向け define はテスト時には付けない（Node の process を壊さないため）。
    define: isTest
      ? {}
      : {
          'process.env.SYMBOL_SDK_NO_WASM': JSON.stringify(''),
          'process.browser': 'true',
          'process.version': JSON.stringify(''),
        },
    optimizeDeps: {
      exclude: ['symbol-crypto-wasm-web'],
    },
    build: {
      // bitcore-lib / crypto-browserify 等の CommonJS 依存が本番(Rollup)バンドルで
      // 素の `exports` 参照を残し、実行時 "exports is not defined" でクラッシュするのを防ぐ。
      // ESM/CJS 混在モジュールも変換させる（dev は esbuild 事前バンドルで問題が出ないが本番は別経路）。
      commonjsOptions: { transformMixedEsModules: true },
    },
  };
});
