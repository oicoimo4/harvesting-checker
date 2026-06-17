# セキュリティチェックリスト（Phase 4 ゲート結果）

対象: Symbol ハーベスト目安チェッカー（クライアント単体・バックエンド無し）
最終確認: オーケストレーター（Opus）

## 脅威モデル要約

- **入力境界**: ① Symbol アドレス文字列 ② ノード URL。いずれもユーザー入力。
- **外部送信先**: ユーザー指定の Symbol 公開ノード（REST `fetch` / WebSocket）。送信内容は公開情報（アドレス・ブロック購読要求）のみ。
- **秘密情報**: 取り扱わない（鍵・トークン・PII なし）。署名・送金機能なし。
- **永続化**: `localStorage` に直近アドレス・ノード URL・最終通知 height のみ（ユーザー自身が入力した公開情報）。

## チェック項目

| 項目 | 結果 | 根拠 |
| --- | --- | --- |
| 秘密情報をコードに埋め込んでいない | ✅ | `grep` で api key/secret/password/private key/mnemonic 形のリテラル無し |
| `.env`・鍵ファイルが `.gitignore` 済み | ✅ | `.gitignore` に `.env` を含む |
| サブエージェントに秘密実値を渡していない | ✅ | 秘密情報自体が存在しない。ブリーフは参照のみ |
| XSS: 危険な DOM API 不使用 | ✅ | `dangerouslySetInnerHTML` / `innerHTML` / `eval` / `new Function` 無し。React 既定エスケープで描画 |
| 入力検証（アドレス） | ✅ | `SymbolCrypto.isValidAddress` が SDK のチェックサム検証を使用 |
| Mixed Content 対策 | ✅ | `assertHttps` が `http://`/`ws://` を拒否。ノードは https/wss 強制 |
| 外部送信の内容が公開情報に限定 | ✅ | アドレス・ブロック購読要求のみ。秘密情報送信なし |
| 依存の健全性 | ✅ | 追加依存は `symbol-crypto-wasm-web`（symbol公式の対）と `framer-motion`（広く利用される定番）。`symbol-sdk@3.2.2` は公式 |
| ログに機微情報を出さない | ✅ | console 出力は Mixed Content 警告等のみ。秘密情報なし |
| ビルド成果物の健全性 | ✅ | `vite build` 成功、WASM はブラウザ版を同梱 |

## 残存リスク / 運用上の注意

- **ノードの信頼性**: ユーザーが任意ノードを指定できるため、不正ノードが誤った importance/ブロックを返す可能性は原理的にある（誤検知/誤目安）。表示は「目安」であり投機判断には使わない旨を UI に明記済み。
- **タブを閉じると検知不可**: フロントオンリーの構造的限界。将来サーバ/Service Worker を足せば push 通知化できる拡張余地を残している。

## 結論

クライアント単体・秘密情報なし・XSS 対策済み・Mixed Content ガードありで、**Phase 4 ゲートをクリア**。納品（Phase 5）へ進行可。

---

## 追補セキュリティレビュー記録（2026-06-18）

タブUI／検知演出／着金音(m4a)／ノード切替・Safari 対応 等を追加後の再レビュー結果。**出荷ブロッカーとなる脆弱性なし。**

### 確認済み（良好）
- **XSS シンクなし**を再確認（`innerHTML`/`dangerouslySetInnerHTML`/`eval`/`new Function` いずれも不使用、表示は React エスケープ経由）。
- **外部データの安全な扱い**: nodewatch HTML は `JSON.parse`＋正規表現で**数値のみ**抽出（`parseHarvestingPower`、失敗は null）。ノード REST/WS 応答も数値/文字列として消費し HTML 化しない。
- **CSP（index.html meta）**: `default-src 'self'` / `script-src 'self' 'wasm-unsafe-eval'` / `style-src 'self' 'unsafe-inline'` / `img-src 'self' data:` / `connect-src 'self' https: wss:` / `object-src 'none'` / `base-uri 'self'` / `form-action 'none'`。インライン `<script>` は遮断。
- **秘密情報なし**: `.env` は未トラッキング（公開ノード URL のみ）。鍵/トークン類のトラッキングファイル無し。
- **秘密鍵・署名の不在**: 署名生成も**検証も行わない**（アドレス検証＝チェックサム、`publicKeyToAddress`＝ハッシュのみ）。

### 指摘事項
| 重大度 | 項目 | 内容 / 対応方針 |
| --- | --- | --- |
| Low | 依存の脆弱性 (`npm audit`: 5件) | bitcore-lib/bitcore-mnemonic(4件) は `vite.config` で空スタブ alias 済みのため**本番バンドルに不在**（`dist` grep で確認）。残る `elliptic`(GHSA-848j-6mx2-7j84) はバンドルに含まれるが、本アプリは**署名処理を一切実行しない**ため脆弱パス未到達。衛生上 `npm audit fix`（非破壊）を推奨。 |
| Info | `connect-src https: wss:` が広い | ノード URL がユーザー任意指定のため。ブラウザ内・無認証・読み取り専用で SSRF にならず妥当（カスタムノード機能とのトレードオフ）。 |
| Info | クリックジャッキング保護が限定的 | `frame-ancestors` は HTTP ヘッダ必須で GitHub Pages では設定不可。認証・操作対象資産が無いため実害ほぼ無し。 |
| Low | 悪意あるノード応答 | 最悪でも誤目安/誤検知のみ。鍵・資金が無く金銭被害なし。応答は `parseU64` 等で数値化して吸収済み。 |

### 既知事項メモ
- `elliptic` は symbol-sdk 経由でバンドルされるが、本アプリは署名生成/検証を行わないため当該脆弱性は**未到達**。symbol-sdk 更新時に解消見込み。
