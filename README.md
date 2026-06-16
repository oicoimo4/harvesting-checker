# Symbol ハーベスト目安チェッカー

Symbol アドレスを入力すると、その importance から **ハーベスト（ブロック生成）の目安時間** を表示し、
**実際にハーベストしたらブラウザ通知** で知らせるフロントエンド単体アプリです。

- 言語: TypeScript / React 18
- ビルド: Vite
- ブロックチェーン: `symbol-sdk@3.2.2`（暗号・アドレス検証用途）+ 素の `fetch`/`WebSocket`（REST/WS）
- **バックエンド不要**（ブラウザのみで完結）

## セットアップ

```bash
npm install
cp .env.example .env   # VITE_NETWORK と VITE_DEFAULT_NODE_URL を編集（https ノード必須）
npm run dev            # 開発サーバ
```

> Node は `node` / `npm` が PATH にある前提です。本リポジトリでは Node 20+ / npm 10+ を想定。

## スクリプト

| コマンド | 内容 |
| --- | --- |
| `npm run dev` | 開発サーバ（HMR） |
| `npm run build` | 型チェック + 本番ビルド（`dist/`） |
| `npm run preview` | 本番ビルドのローカル確認 |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest（ドメイン/インフラの単体テスト） |

## 使い方

1. ノード URL（`https://...:3001`）を確認/入力。
2. Symbol アドレスを入力して「目安を見る」。
3. 残高・importance・委任(linked)状態と、ハーベスト目安（期待間隔・確率・24h以内確率）が表示される。
4. 「監視を開始」すると WebSocket でブロックを監視し、当該アカウントのハーベストを検知したらブラウザ通知。
   - タブを開いたままにしてください（閉じると検知できません）。
   - WS が確立できない場合は自動的にポーリング監視へフォールバックします。

## アーキテクチャ（3層分離）

```
src/
├─ config/          ネットワーク定義・定数
├─ domain/          純粋ロジック（I/Oなし・テスト容易）
│   ├─ estimate.ts  ハーベスト目安計算（p = importance / totalChainImportance）
│   ├─ detect.ts    ハーベスト検知判定（委任ハーベスト対応の OR 判定）
│   └─ types.ts
├─ infrastructure/  外部I/O（差し替え可能。ports.ts でインターフェース定義）
│   ├─ NodeClient.ts     REST(fetch)。64bit は bigint で統一
│   ├─ BlockListener.ts  WebSocketBlockSource / PollingBlockSource
│   ├─ nodeSelect.ts     /node/health 疎通確認＋Mixed Content ガード
│   └─ symbol/sdk.ts     symbol-sdk v3 ラッパ（検証/公開鍵→アドレス）
├─ application/     ユースケース hooks（domain×infra の結線）
├─ store/           zustand グローバル状態
├─ lib/             format / i18n / persist
└─ ui/              表示層（components / pages / theme / hooks）
    └─ theme/       将来この層だけ差し替えてリッチUI化
```

設計の詳細は [`docs/design-spec.md`](docs/design-spec.md)、デプロイ手順は [`docs/DEPLOY.md`](docs/DEPLOY.md)、
セキュリティ点検結果は [`docs/security-checklist.md`](docs/security-checklist.md) を参照。

## 既知の注意点

- **HTTPS/WSS ノード必須**: HTTPS でホスティングした場合、`http://`/`ws://` ノードは Mixed Content でブロックされます。
- **importance の鮮度**: importance は約 720 ブロック（≒6時間）ごとに再計算されるため、残高変更が目安に反映されるまで時間差があります。
- **委任ハーベスト**: ブロック署名者はリモート鍵になるため、検知は linked/node 鍵と beneficiaryAddress も併用しています。
- **公開ノード URL**: `src/config/networks.ts` の候補は例です。実運用では稼働中ノードに差し替えてください。
