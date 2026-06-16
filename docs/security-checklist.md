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
