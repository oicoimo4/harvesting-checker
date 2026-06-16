import type { AccountInfo, HarvestEstimate, NetworkParams } from './types';

function ineligible(reason: string, importanceShareOfTotal = 0): HarvestEstimate {
  return {
    eligible: false,
    probabilityPerBlock: 0,
    expectedSeconds: 0,
    expectedPerDay: 0,
    chanceWithin24h: 0,
    participatingRatio: 0,
    participatingImportance: 0,
    participatingSource: 'difficulty',
    importanceShareOfTotal,
    reason,
  };
}

/**
 * ハーベスト目安の計算（純粋関数・I/Oなし）。
 *
 * 1ブロックを自分が獲る確率は importance を「実際に参加しているアカウントの importance 合計」で
 * 割った比率（テクニカルリファレンス §8.5）。チェーン全体の totalChainImportance には
 * オフライン/未委任の分も含まれるため、それを直接分母にすると頻度を過小評価する。
 * ブロック時間は difficulty が ~30秒に保つよう自己調整される＝difficulty は参加 importance に
 * 比例するので、参加率 ≈ difficulty / difficultyReference で補正する。
 *
 *   participatingImportance = totalChainImportance × clamp(difficulty / difficultyReference, ~0, 1)
 *   p = importance / participatingImportance        (1ブロック当選確率)
 *   expectedSeconds = blockTargetSeconds / p          (期待ブロック間隔)
 *   chanceWithin24h = 1 - (1 - p)^(1日のブロック数)    (幾何分布: 24hで1回以上)
 *
 * 確率は幾何分布に従い分散が大きいため、UI には「あくまで目安」と添える前提。
 */
export function estimateHarvest(
  account: Pick<AccountInfo, 'importanceRaw' | 'balanceMicroXym' | 'linkedPublicKey' | 'importancePresent'>,
  net: Pick<
    NetworkParams,
    | 'blockTargetSeconds'
    | 'totalChainImportance'
    | 'minHarvesterBalanceMicro'
    | 'difficulty'
    | 'difficultyReference'
    | 'harvestingPowerRaw'
  >,
): HarvestEstimate {
  if (account.balanceMicroXym < net.minHarvesterBalanceMicro) {
    return ineligible('ハーベストに必要な最低残高（約10,000 XYM）に達していません。');
  }
  // importancePresent が明示的に false の場合はフィールド欠落（応答が想定外）
  if (account.importancePresent === false) {
    return ineligible('importance を取得できませんでした（ノード応答が想定外）。');
  }
  if (account.importanceRaw === 0n) {
    return ineligible('importance が 0 です。次の importance 計算期間（約6時間）まで待つ必要があります。');
  }
  if (net.totalChainImportance <= 0n) {
    return ineligible('ネットワーク全体の importance を取得できませんでした。');
  }

  // 公式ウォレットと同じ「全体に対する割合」。
  const importanceShareOfTotal = Number(account.importanceRaw) / Number(net.totalChainImportance);

  // 確率の分母（参加 importance）を決める。
  //   1) nodewatch の Harvesting Power が取れていればそれを直接使う（実測・最優先）
  //   2) 無ければ difficulty 推定（参加率 = difficulty / difficultyReference）
  let participatingImportance: number;
  let participatingSource: 'nodewatch' | 'difficulty';
  if (net.harvestingPowerRaw && net.harvestingPowerRaw > 0n) {
    participatingImportance = Number(net.harvestingPowerRaw);
    participatingSource = 'nodewatch';
  } else {
    const rawRatio =
      net.difficultyReference > 0n ? Number(net.difficulty) / Number(net.difficultyReference) : 1;
    participatingImportance = Number(net.totalChainImportance) * Math.min(1, Math.max(rawRatio, 1e-6));
    participatingSource = 'difficulty';
  }
  // 表示用の参加率（0〜1にクランプ）。
  const participatingRatio = Math.min(
    1,
    Math.max(participatingImportance / Number(net.totalChainImportance), 1e-6),
  );

  const p = Number(account.importanceRaw) / participatingImportance;
  if (!(p > 0) || !Number.isFinite(p)) {
    return ineligible('importance 比率を計算できませんでした。');
  }

  const expectedSeconds = net.blockTargetSeconds / p;
  const blocksPerDay = 86_400 / net.blockTargetSeconds;
  const chanceWithin24h = 1 - Math.pow(1 - p, blocksPerDay);

  const estimate: HarvestEstimate = {
    eligible: true,
    probabilityPerBlock: p,
    expectedSeconds,
    expectedPerDay: 86_400 / expectedSeconds,
    chanceWithin24h,
    participatingRatio,
    participatingImportance,
    participatingSource,
    importanceShareOfTotal,
  };

  // importance はあるが委任(link)していなければ、実際にはハーベストは発生しない。
  if (!account.linkedPublicKey) {
    estimate.reason =
      'importance はありますが、ノードに委任（リンク）していないため現状ハーベストは発生しません。';
  }
  return estimate;
}
