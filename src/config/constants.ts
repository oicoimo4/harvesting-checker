/** WebSocket が使えない場合のポーリング間隔(ms) */
export const POLL_INTERVAL_MS = 15_000;

/**
 * ポーリングの 1 tick で取得する最大ブロック数。
 * タブのスリープ復帰等で height 差が大きいとき、REST 連打・UI ブロックを防ぐ上限。
 * 残りは次の tick で順次キャッチアップする。
 */
export const POLL_MAX_CATCHUP_BLOCKS = 50;

/** WebSocket 再接続の指数バックオフ（初期/最大, ms） */
export const WS_RECONNECT_BASE_MS = 1_000;
export const WS_RECONNECT_MAX_MS = 30_000;

/**
 * WS 接続が確立できずにポーリングへフォールバックするまでの猶予時間(ms)。
 * start() 呼び出し後、この時間内に 'connected' 状態にならなければポーリングへ切り替える。
 */
export const WS_FALLBACK_TIMEOUT_MS = 10_000;

/**
 * ノード健全性チェックのタイムアウト(ms)。
 * selectHealthyNode で各候補に渡す AbortSignal のタイムアウト値。
 */
export const NODE_HEALTH_TIMEOUT_MS = 5_000;

/** ネットワークパラメータが取れなかった場合のフォールバック既定値 */
export const FALLBACK_BLOCK_TARGET_SECONDS = 30;
export const FALLBACK_IMPORTANCE_GROUPING = 720;

/**
 * difficulty→参加importance 換算の較正基準（difficulty=この値で参加率100%とみなす）。
 *
 * ハーベスト確率の分母は「実際に参加している importance」であり、チェーン全体の
 * totalChainImportance（オフライン含む）ではない（テクニカルリファレンス §8.5）。
 * ブロック時間は difficulty が ~30秒に保つよう自己調整されるため、difficulty は
 * 参加 importance に比例する。参加率 = difficulty / DIFFICULTY_REFERENCE。
 *
 * この値は実チェーンのハーベスト実績から経験的に較正:
 *   2026-06 時点、メインネット difficulty ≈ 1.20e14、ある 198,582 XYM の委任ハーベスタを
 *   /blocks?signerPublicKey=... で実測 → 直近 100 件で約 0.23 blk/day（~4.4日に1回）。
 *   これは「参加率 ≈ 27%」に相当 → DIFFICULTY_REFERENCE ≈ 1.20e14 / 0.27 ≈ 4.4e14。
 * difficulty は時間変動するので参加率は実行時に再計算される（この定数は基準のみ）。
 */
export const DIFFICULTY_REFERENCE = 440_000_000_000_000n; // 4.4 × 10^14

/**
 * 予想モデルの difficulty を安定させるために平均する直近ブロック数。
 * difficulty はブロックごとに±1〜2%ブレるため、単一ブロックだと目安日数がリロードのたびに
 * ジッターする。直近N件（≈ N×30秒）を平均して安定させる。/blocks?pageSize=N で1リクエスト取得。
 */
export const DIFFICULTY_SAMPLE_BLOCKS = 60; // ≈ 30分

/**
 * nodewatch（Seven Seas Explorer）の Symbol Summary ページ。
 * 「Harvesting Power」＝直近3.5日にブロックを獲った全アカウントの importance 合計
 * （＝実際の参加 importance）を埋め込み Plotly データから取得する。CORS 開放。
 * mainnet のみ。取得/パース失敗時は difficulty 推定にフォールバックする。
 */
export const NODEWATCH_SUMMARY_URL = 'https://nodewatch.symbol.tools/symbol/summary';

/** localStorage キー */
export const STORAGE_KEYS = {
  lastAddress: 'hc.lastAddress',
  nodeUrl: 'hc.nodeUrl',
  lastNotifiedHeight: 'hc.lastNotifiedHeight',
  activeTab: 'hc.activeTab',
  soundEnabled: 'hc.soundEnabled',
} as const;
