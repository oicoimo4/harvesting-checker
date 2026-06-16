# 詳細設計書 — Symbol ハーベスト目安チェッカー

## 1. ゴール / 非ゴール

**ゴール**
- アドレス入力 → importance 取得 → ハーベスト目安（期待間隔・確率）を表示。
- 実際のハーベストを検知してブラウザ通知。
- ブラウザのみ（フロントエンド単体）で完結。
- 最初は簡素な UI、後から theme 層だけ差し替えてリッチ化できる構造。

**非ゴール**
- 秘密鍵の取り扱い・署名・送金（このアプリは一切行わない）。
- サーバ/バックエンド・DB・ユーザー認証。

## 2. 技術スタック

- TypeScript / React 18 / Vite / zustand / Vitest
- `symbol-sdk@3.2.2`（ESM, `symbol-sdk/symbol` サブパス）— **暗号・アドレス検証に限定**
- REST/WebSocket は素の `fetch`/`WebSocket`（v3 に REST クライアントが無いため）
- framer-motion（演出。`prefers-reduced-motion` 尊重）

## 3. アーキテクチャ（3層分離）と依存方向

`UI → application(hooks) → domain / infrastructure` の一方向。domain は I/O を持たない純粋関数。

| 層 | 役割 | 主なファイル |
| --- | --- | --- |
| domain | 純粋ロジック | `estimate.ts`, `detect.ts`, `types.ts` |
| infrastructure | 外部 I/O（ports.ts で抽象化） | `NodeClient.ts`, `BlockListener.ts`, `nodeSelect.ts`, `symbol/sdk.ts` |
| application | ユースケース hooks | `useHarvestEstimate.ts`, `useHarvestWatcher.ts`, `useNotification.ts` |
| store/lib | 状態・ユーティリティ | `appStore.ts`, `format.ts`, `i18n.ts`, `persist.ts` |
| ui | 表示専用 | `components/*`, `pages/DashboardPage.tsx`, `theme/`, `hooks/useCountUp.ts` |

## 4. モジュール割当表（オーケストレーション実績）

| モジュール | 担当 | 内容 |
| --- | --- | --- |
| 土台（雛形・縦スライス・WASM対策） | Opus（設計・実装・検証） | プロジェクト初期化、symbol-sdk ブラウザ対応、縦スライス |
| データ/監視層 | Sonnet Worker A | WS→ポーリング自動フォールバック、`selectHealthyNode`、テスト32件 |
| UI 層 | Sonnet Worker B | エラー/ローディング/空状態、framer-motion 演出、コンポーネント分割、network切替、i18n下地 |
| 統合・検証・節点結線・納品 | Opus | `mode` 結線、node fallback 結線、全体検証、ドキュメント |

## 5. 主要アルゴリズム

### 5.1 ハーベスト目安（`domain/estimate.ts`）
```
p = importance / totalChainImportance       # 1ブロック当選確率
expectedSeconds = blockTargetSeconds / p     # 期待間隔
chanceWithin24h = 1 - (1 - p)^(86400/blockTime)  # 幾何分布: 24hで1回以上
```
- 残高 < 最低ハーベスト残高（約10,000 XYM）/ importance=0 / 未委任 を理由付きで分岐表示。

### 5.2 ハーベスト検知（`domain/detect.ts`）
OR 判定（委任ハーベスト対応）:
1. `signerPublicKey` 由来アドレス == 入力アドレス
2. `signerPublicKey` == `supplementalPublicKeys.linked|node`
3. `beneficiaryAddress` == 入力アドレス

### 5.3 監視と自動フォールバック（`infrastructure/BlockListener.ts` + `application/useHarvestWatcher.ts`）
- `WebSocketBlockSource`: `/ws` で `uid`→`subscribe:'block'`、指数バックオフ再接続。
- `WS_FALLBACK_TIMEOUT_MS` 内に接続できなければ `PollingBlockSource`（`/chain/info` height ポーリング）へ自動切替。
- hook は `mode: 'connecting' | 'websocket' | 'polling'` を公開（UI バッジに反映）。

### 5.4 ノード選定（`infrastructure/nodeSelect.ts`）
- `selectHealthyNode([nodeUrl, ...candidates])`: 各候補を `/node/health` で疎通確認、最初の生存ノードを返す。
- `assertHttps`: `http://`/`ws://` を Mixed Content として弾く。

## 6. symbol-sdk v3.2.2 の使い方（実検証済み）

- ESM 専用。`import { SymbolFacade, Network, Address } from 'symbol-sdk/symbol'`、`import { PublicKey } from 'symbol-sdk'`。
- 検証済み API: `new SymbolFacade('mainnet'|'testnet')` / `facade.network.isValidAddressString(str)`（チェックサム込み）/ `facade.network.publicKeyToAddress(new PublicKey(hex))`。
- **ブラウザビルド対策（最重要）**: v3 は内部で `symbol-crypto-wasm-node` を静的 import し `process.env` を参照する。`vite.config.ts` で
  - `resolve.alias: 'symbol-crypto-wasm-node' → 'symbol-crypto-wasm-web'`
  - `define: { 'process.env.SYMBOL_SDK_NO_WASM': '""' }`
  - `vite-plugin-wasm` / `vite-plugin-top-level-await` / `vite-plugin-node-polyfills`
  本アプリは署名をしないため ed25519 WASM は実行時には起動せず、対策はバンドル時解決のみで足りる（`vite build` 成功で確認済み）。

## 7. 脅威モデル（要点）

- 入力境界: アドレス文字列（SDK チェックサム検証）、ノード URL（https 強制）。
- 外部送信先: ユーザー指定 Symbol ノード（REST/WS）。送るのはアドレス等の公開情報のみ。秘密情報なし。
- 表示: ノード応答は React のデフォルトエスケープで描画（XSS 対策）。`dangerouslySetInnerHTML` 不使用。

詳細は [`security-checklist.md`](security-checklist.md)。

## 8. レビュー反映・残課題対応（fusion レビュー後の改善）

fusion パネル（Opus 4.8 + Gemini 3.1 Pro）レビューを反映し、以下を実装・検証済み（テスト 79 件）。

- **検知の堅牢化**: `detect.ts` に `harvestMatchReason`（一致理由 linked/node/beneficiary/signer を返す）を追加し、通知本文と当選履歴バッジを理由で出し分け。`addressToBase32` は undefined/null/空をガード（beneficiary 未設定ブロックでのクラッシュ防止）。
- **importance 取得の区別**: REST 応答に `importance` フィールドが無い場合（`importancePresent=false`）と実値 0 を区別し、別メッセージ表示。
- **監視の継続性**: WS フォールバックを `connectedRef` ベースに変更（stale closure 解消）＋**確立後の切断でも再アーム**してポーリングへ移行。`WebSocketBlockSource` に `assertHttps` ガード（http/ws はソケットを開かず `error` 通知）。
- **ポーリング堅牢化**: `setInterval` → 再帰 `setTimeout`（オーバーラップ防止）＋ 1 tick あたり取得上限（`POLL_MAX_CATCHUP_BLOCKS`）。
- **通知**: パーミッションを zustand store で単一管理（インスタンス間同期）、`tag` で重複抑制＋自動クローズ。
- **UI**: ノード URL が https/wss でない場合に Mixed Content 警告を表示。
- **ビルド**: `vite.config.ts` の `process` polyfill 二重化を解消（`define` のみで足りることを build で確認）。
- **テスト**: `BlockListener`（WS/ポーリング）の fake-timer テスト、`detect`/`NodeClient` の追加テストを整備。
