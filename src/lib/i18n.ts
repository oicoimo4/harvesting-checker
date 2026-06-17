/**
 * i18n 薄い下地。辞書オブジェクト＋t(key) で文言を1箇所に集約する。
 * 現時点は日本語デフォルトのみ。将来 locale を切り替えられるように型を整えておく。
 */

const ja = {
  /* --- アプリ全体 --- */
  appTitle: 'Symbol ハーベスト目安チェッカー',
  appSubtitle: 'アドレスを入力すると、ハーベスト目安と通知設定を表示します。',

  /* --- タブ --- */
  tabConfig: '設定',
  tabWatch: '検知・カウントダウン',

  /* --- カウントダウン/検知タブ --- */
  countdownUntilLabel: '予想ハーベストまで',
  countdownOverdueLabel: '目安を超過中',
  countdownNote: '※ カウントダウンは確率的な目安です。ハーベスト当選はランダムに発生します。',
  countdownChancePrefix: '今後24時間の当選率 約',
  watchStartHint: '「設定」タブでアドレスを指定し、監視を開始してください。',
  countdownIneligible: 'カウントダウン対象外です（残高・委任設定をご確認ください）。',
  watchingNow: '監視中',
  watchingStopped: '監視停止中',
  harvestDetected: '🎉 ハーベストしました！',

  /* --- ネットワーク切替 --- */
  network: 'ネットワーク',
  networkMainnet: 'メインネット',
  networkTestnet: 'テストネット',

  /* --- ノード --- */
  nodeUrl: 'ノード URL（https 必須）',
  randomNodeTitle: 'リストからランダムなノードに切替',

  /* --- アドレス入力 --- */
  addressPlaceholder: 'Symbol アドレス (例: NABC...)',
  addressSubmit: '目安を見る',
  addressLoading: '取得中…',

  /* --- 空状態ヒント --- */
  emptyHint: 'Symbol のアドレスを入力して「目安を見る」を押してください。',
  emptyHintSub:
    '残高・importance・委任設定をもとに、ハーベスト当選確率の目安を計算します。',

  /* --- EstimateCard --- */
  estimateTitle: 'ハーベスト目安',
  estimateNote: '※ これは確率的な目安です。実際の間隔は短期的に大きくブレます。',
  participatingLabel: 'ネットワーク参加率',
  participatingAmountLabel: '総ハーベスト参加量（推定）',
  participatingNote:
    '※ 確率の分母は「実際に参加している importance」です。nodewatch の Harvesting Power（直近3.5日）を優先し、取得できなければ difficulty から推定します。',
  sourceNodewatch: 'nodewatch実測',
  sourceDifficulty: 'difficulty推定',
  // 実測頻度（A）
  actualLabel: '実測頻度（直近の実績）',
  actualSamplePrefix: '直近 ',
  actualSampleSuffix: ' 件のハーベスト実績から算出',
  actualLastLabel: '直近のハーベスト',
  actualThisMonthLabel: '今月のハーベスト回数',
  actualCountUnit: '回',
  actualThisMonthEstimatedSuffix: '（実測レートからの推定）',
  estimateModelLabel: '— 参考: 予想モデル —',

  /* --- ImportanceCard --- */
  importanceTitle: 'アカウント情報',
  balance: '残高',
  importance: 'importance',
  linkedKey: '委任 (linked)',
  linkedSet: '設定済み',
  linkedNotSet: '未設定',

  /* --- HarvestStatusBadge --- */
  statusConnecting: '接続中',
  statusWatching: '監視中',
  statusWebsocket: 'WS監視中',
  statusPolling: 'ポーリング監視中',
  statusStopped: '停止中',

  /* --- NotificationToggle --- */
  notificationTitle: 'ハーベスト通知',
  notificationUnsupported: 'このブラウザは通知に対応していません（画面内表示のみ）。',
  notificationRequestBtn: '通知を許可する',
  watchingStart: '監視を開始',
  watchingStop: '監視を停止',
  watchingNote: '監視中… このタブを開いたままにしてください（タブを閉じると検知できません）。',
  soundNotifyLabel: '🔊 検知時に音で知らせる',

  /* --- HarvestLogTimeline --- */
  harvestLogTitle: '当選履歴',
  harvestLogEmpty: 'まだ当選履歴がありません。',
  harvestLogBlock: 'ブロック',

  /* --- 確率表示 --- */
  probPerBlock: '1ブロック当選確率',
  prob24h: '24時間以内に1回以上',

  /* --- エラー --- */
  unknownError: '不明なエラーが発生しました。',

  /* --- 統合用追加文言 --- */
  importanceFetchFailed: 'importance を取得できませんでした（ノード応答が想定外です）。',
  harvestNotifyDelegated: '委任ノードがあなたの importance でブロックを生成しました。',
  harvestNotifyBeneficiary: '受取人としてハーベスト報酬を獲得しました。',
  harvestNotifyDirect: 'あなたのアカウントがブロックを生成しました。',
  mixedContentWarning: 'ノードURLが https/wss ではありません。接続できない可能性があります。',

  /* --- 当選履歴の種別バッジ --- */
  harvestKindDelegated: '委任',
  harvestKindBeneficiary: '受取人',
  harvestKindDirect: '直接',
} as const;

export type I18nKey = keyof typeof ja;

type Locale = 'ja';

let currentLocale: Locale = 'ja';
const dictionaries: Record<Locale, typeof ja> = { ja };

/** 現在のロケールを切り替える（将来の多言語化に向けた拡張点） */
export function setLocale(locale: Locale): void {
  currentLocale = locale;
}

/** 文言を返す。キーが存在しない場合はキー文字列をそのまま返す。 */
export function t(key: I18nKey): string {
  return dictionaries[currentLocale][key] ?? key;
}
