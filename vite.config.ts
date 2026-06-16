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
    plugins: [
      react(),
      wasm(),
      topLevelAwait(),
      // テスト(Node)では polyfill 不要・むしろ有害なので本番/開発のみ適用。
      ...(isTest
        ? []
        : [nodePolyfills({ globals: { Buffer: true, process: true, global: true } })]),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        'symbol-crypto-wasm-node': 'symbol-crypto-wasm-web',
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
  };
});
