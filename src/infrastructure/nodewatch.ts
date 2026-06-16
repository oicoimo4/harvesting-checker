import { NODEWATCH_SUMMARY_URL } from '@/config/constants';

/**
 * nodewatch の Symbol Summary ページ HTML から「Harvesting Power」総量を抽出する純粋関数。
 *
 * 当該ページは Plotly のチャート `harvesting-power-chart` にデータを埋め込んでおり、
 * バージョン別トレースの y='All' グループに `"19.43%<br>(278,160,963)"` 形式で実数(XYM)が入る。
 * それらを合計したものが「直近3.5日にブロックを獲ったアカウントの importance 合計」。
 *
 * 戻り値は **raw importance 相当**（= XYM値 × 1e6）。totalChainImportance(raw) と単位を揃える。
 * 解釈できなければ null（呼び出し側は difficulty 推定へフォールバック）。
 */
export function parseHarvestingPower(html: string): bigint | null {
  const obj = extractPlotlyObject(html, 'harvesting-power-chart');
  if (!obj || !Array.isArray(obj.data)) return null;

  let totalXym = 0;
  let matched = false;
  for (const traceRaw of obj.data) {
    const trace = traceRaw as { y?: unknown; text?: unknown };
    const ys: unknown[] = Array.isArray(trace.y) ? trace.y : [];
    const texts: unknown[] = Array.isArray(trace.text) ? trace.text : [];
    for (let i = 0; i < ys.length; i++) {
      if (ys[i] !== 'All') continue;
      const m = /\(([\d,]+)\)/.exec(String(texts[i] ?? ''));
      if (m) {
        totalXym += Number(m[1].replace(/,/g, ''));
        matched = true;
      }
    }
  }
  if (!matched || totalXym <= 0) return null;
  // XYM → raw importance 相当（×1e6）。
  return BigInt(Math.round(totalXym)) * 1_000_000n;
}

/**
 * HTML 中の `Plotly.newPlot('<chartId>', {<JSON>}, ...)` の第2引数オブジェクトを取り出す。
 * 文字列内の `%{x}` 等は左右の波括弧が釣り合っているため、素朴な深さカウントで破綻しない。
 */
function extractPlotlyObject(html: string, chartId: string): { data?: unknown[] } | null {
  let i = html.indexOf(`${chartId}',`);
  if (i < 0) i = html.indexOf(`${chartId}",`);
  if (i < 0) return null;
  const start = html.indexOf('{', i);
  if (start < 0) return null;

  let depth = 0;
  let end = -1;
  for (let k = start; k < html.length; k++) {
    const c = html[k];
    if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) {
        end = k;
        break;
      }
    }
  }
  if (end < 0) return null;
  try {
    return JSON.parse(html.slice(start, end + 1));
  } catch {
    return null;
  }
}

/**
 * nodewatch から現在の Harvesting Power（raw importance 相当）を取得。
 * 取得・パース失敗時は null（フォールバックは呼び出し側）。リロード毎に最新を取りに行く。
 */
export async function fetchHarvestingPower(
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<bigint | null> {
  try {
    const res = await fetchImpl(NODEWATCH_SUMMARY_URL, { headers: { Accept: 'text/html' } });
    if (!res.ok) return null;
    return parseHarvestingPower(await res.text());
  } catch {
    return null;
  }
}
