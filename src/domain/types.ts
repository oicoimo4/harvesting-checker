/** REST /accounts/{address} から取り出すアカウント情報（正規化済み） */
export interface AccountInfo {
  address: string;
  publicKey: string;
  importanceRaw: bigint;
  importanceHeight: bigint;
  balanceMicroXym: bigint;
  /** 委任ハーベストのリモート(linked)鍵。検知に必須 */
  linkedPublicKey?: string;
  /** ノードキー。委任先ノードの鍵で署名されるケースの併用判定に使う */
  nodePublicKey?: string;
  /**
   * REST レスポンスの account オブジェクトに importance フィールドが存在したか。
   * undefined (省略) は存在した（true）として扱う。
   * false の場合は応答が想定外（フィールド欠落）であることを示す。
   */
  importancePresent?: boolean;
}

/** REST /network/properties + /chain/info + 最新ブロックから取り出すネットワークパラメータ */
export interface NetworkParams {
  blockTargetSeconds: number;
  importanceGrouping: number;
  minHarvesterBalanceMicro: bigint;
  /** チェーン全体の importance 総量（オフライン含む）。参加率算出の基準 */
  totalChainImportance: bigint;
  height: bigint;
  /**
   * 最新ブロックの difficulty。
   * §8.5: ブロック時間は difficulty が ~30秒に保つよう自己調整されるため、
   * difficulty は「実際に参加している importance 量」に比例する。
   * これを用いて確率の分母（参加 importance）を totalChainImportance から補正する。
   */
  difficulty: bigint;
  /**
   * difficulty=difficultyReference のとき参加率100%とみなす較正基準。
   * 実チェーンのハーベスト実績から経験的に較正した定数（config/constants.ts）。
   */
  difficultyReference: bigint;
  /**
   * nodewatch の Harvesting Power（raw importance 相当）。
   * 取得できた場合は difficulty 推定より優先して確率の分母に使う。未取得は undefined。
   */
  harvestingPowerRaw?: bigint;
  /**
   * ネットワークの epochAdjustment（ミリ秒）。block.timestamp(nemesis起点ms) を
   * 実時刻(epoch ms)へ変換するのに使う: realEpochMs = epochAdjustmentMs + block.timestamp。
   */
  epochAdjustmentMs: number;
}

/** WebSocket / ポーリングで得られるブロックヘッダ（検知に必要な分のみ） */
export interface BlockHeader {
  height: bigint;
  signerPublicKey: string;
  beneficiaryAddress: string;
}

/** ハーベスト目安の計算結果 */
export interface HarvestEstimate {
  eligible: boolean;
  probabilityPerBlock: number;
  expectedSeconds: number;
  expectedPerDay: number;
  chanceWithin24h: number;
  /** 推定したネットワーク参加率（0〜1）。参加importance / totalChainImportance */
  participatingRatio: number;
  /** 確率の分母に使った参加 importance（raw importance 単位＝XYM×1e6）。総ハーベスト参加量の表示に使う */
  participatingImportance: number;
  /** 参加importance の出所（nodewatch 実測 or difficulty 推定） */
  participatingSource: 'nodewatch' | 'difficulty';
  /** importance / totalChainImportance（公式ウォレットと同じ「全体に対する割合」） */
  importanceShareOfTotal: number;
  reason?: string;
}

/**
 * 実測ベースのハーベスト頻度（/blocks?signerPublicKey= の集計）。
 * 公式ウォレットの実績表示と同じく、実際に獲得したブロックから算出する。
 */
export interface HarvestActual {
  /** 集計に使ったブロック数（直近 N 件） */
  sampleCount: number;
  /** 実測の 1 日あたりハーベスト数（実時刻ベース） */
  perDay: number;
  /** 実測の期待間隔（秒、実時刻ベース） */
  intervalSeconds: number;
  /** 最後にハーベストした実時刻（epoch ms、ブロックtimestampから厳密に算出） */
  lastHarvestAt: number;
  /** 集計に使った各ハーベストの実時刻（epoch ms、昇順）。直近日時・今月回数の算出に使う */
  recentTimestamps: number[];
}
