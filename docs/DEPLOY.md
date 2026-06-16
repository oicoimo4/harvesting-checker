# DEPLOY — Symbol ハーベスト目安チェッカー

静的フロントエンド（バックエンド無し）。`dist/` を任意の静的ホスティング（Netlify / Vercel / GitHub Pages / Cloudflare Pages / S3+CloudFront 等）に配置するだけ。

## 1. 環境変数

`.env`（`.env.example` をコピーして編集。`.env` は `.gitignore` 済み）。

| 変数 | 必須 | 例 | 説明 |
| --- | --- | --- | --- |
| `VITE_NETWORK` | 任意 | `mainnet` | `mainnet` / `testnet`。未設定時は `mainnet` |
| `VITE_DEFAULT_NODE_URL` | 推奨 | `https://your-node.example.com:3001` | 既定ノード。**https 必須** |

> ノード URL は実行時に UI からも変更可能。`src/config/networks.ts` の `nodeCandidates` も稼働中ノードに更新しておくと自動フォールバックが効く。

## 2. ビルド

```bash
npm ci                # クリーンインストール
npm run build         # tsc --noEmit + vite build → dist/
npm run preview       # ローカルで本番物を確認（任意）
```

成果物: `dist/`（`index.html` + `assets/*`、`symbol_crypto_wasm_bg-*.wasm` を含む）。

## 3. デプロイ

- 静的ホスティングに `dist/` を配置。**配信は必ず HTTPS**（Symbol ノードへ wss/https で繋ぐため。http だと Mixed Content でブロック）。
- SPA なので特別なルーティング設定は不要（単一ページ）。
- WASM を配信するため、`.wasm` の MIME（`application/wasm`）が正しく返るホスティングを使う（主要ホスティングは既定で対応）。

## 4. 動作確認（スモーク）

1. ページが HTTPS で開ける。
2. 有効な Symbol アドレスを入力 → 残高/importance/目安が表示される。
3. 無効なアドレス → 「形式が正しくありません」エラー。
4. 「監視を開始」→ バッジが `接続中`→`WS監視中`（または `ポーリング監視中`）に変化。
5. 通知許可 → 検知時に OS 通知（テストネットでハーベスト中アカウントを使うと確認しやすい）。

## 5. 納品前チェックリスト

- [ ] `npm run typecheck` → エラー 0
- [ ] `npm test` → 全テストパス（現在 79 件）
- [ ] `npm run build` → 成功（`dist/` 生成、WASM 同梱）
- [ ] `.env` がコミットに含まれていない（`git status` で確認）
- [ ] `VITE_DEFAULT_NODE_URL` と `networks.ts` の候補が**稼働中の https ノード**になっている
- [ ] 配信ドメインが HTTPS
- [ ] `docs/security-checklist.md` の全項目クリア

## 6. トラブルシュート

| 症状 | 原因 / 対処 |
| --- | --- |
| データ取得に失敗する | ノードが落ちている/CORS 不許可。別の https ノードに変更。候補を `networks.ts` に追加 |
| 通信がブロックされる（コンソールに Mixed Content） | `http://`/`ws://` ノードを使っている。https/wss ノードへ |
| 監視が「ポーリング監視中」になる | ノードが WS 非対応 or CORS 不許可。WS 許可ノードを使うと WS 監視になる |
| ビルドが WASM で失敗 | `vite.config.ts` の alias / plugin 設定（`symbol-crypto-wasm-web` 依存）を確認 |
