/** 期待間隔(秒) を「約 X に1回」の人間可読表現へ */
export function formatInterval(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const units: [number, string][] = [
    [60, '秒'],
    [60, '分'],
    [24, '時間'],
    [7, '日'],
    [4.345, '週間'],
    [12, 'か月'],
    [Infinity, '年'],
  ];
  let value = seconds;
  let label = '秒';
  for (let i = 0; i < units.length; i++) {
    label = units[i][1];
    const next = units[i][0];
    if (value < next) break;
    value /= next;
  }
  const rounded = value >= 10 ? Math.round(value) : Math.round(value * 10) / 10;
  return `約 ${rounded} ${label}に1回`;
}

function round1(n: number): number {
  return n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
}

/**
 * ハーベスト頻度を可変表示する。
 * - 月100回以上（≒1日3.3回以上）の高頻度: 「1日に約N回」、さらに多ければ「1時間に約N回」等
 * - それ未満: 「約N日/時間に1回」（formatInterval）
 */
export function formatFrequency(intervalSeconds: number): string {
  if (!Number.isFinite(intervalSeconds) || intervalSeconds <= 0) return '—';
  const perDay = 86_400 / intervalSeconds;
  // 月100回 ≒ 1日 3.33回
  if (perDay >= 100 / 30) {
    if (perDay < 24) return `1日に約${round1(perDay)}回`;
    const perHour = perDay / 24;
    if (perHour < 60) return `1時間に約${round1(perHour)}回`;
    return `1分に約${round1(perHour / 60)}回`;
  }
  return formatInterval(intervalSeconds);
}

export function formatPercent(p: number): string {
  if (!Number.isFinite(p)) return '—';
  if (p < 0.0001) return `${(p * 100).toExponential(2)} %`;
  return `${(p * 100).toFixed(2)} %`;
}

/** μXYM(bigint) を XYM 表記へ（6桁) */
export function formatXym(microXym: bigint): string {
  const xym = Number(microXym) / 1_000_000;
  return xym.toLocaleString('ja-JP', { maximumFractionDigits: 6 });
}

/**
 * raw importance（XYM×1e6 単位）を「約 N XYM」表記へ。総ハーベスト参加量の表示に使う。
 */
export function formatImportanceAsXym(rawImportance: number): string {
  if (!Number.isFinite(rawImportance) || rawImportance <= 0) return '—';
  const xym = Math.round(rawImportance / 1_000_000);
  return `${xym.toLocaleString('ja-JP')} XYM`;
}

/**
 * インポータンスを「全体に対する割合(%)」で表記（公式ウォレットと同じ算出・表示）。
 *   share = importance / totalChainImportance を percent 表示（小数6桁）。
 */
export function formatImportanceShare(importanceRaw: bigint, totalChainImportance: bigint): string {
  if (totalChainImportance <= 0n) return 'N/A';
  const share = Number(importanceRaw) / Number(totalChainImportance);
  return share.toLocaleString(undefined, { style: 'percent', maximumFractionDigits: 6 });
}
