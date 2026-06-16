import { describe, it, expect } from 'vitest';
import { parseHarvestingPower } from '@/infrastructure/nodewatch';

// 実ページを模した最小フィクスチャ。
// - hovertemplate に `%{x}` を含めて「文字列内の波括弧」でもパースが壊れないことを確認
// - y='All' グループの (amount) を合計 → ×1e6（raw importance 相当）
const fixture = `
<div id='harvesting-power-chart'></div>
<script>
Plotly.newPlot('harvesting-power-chart', {"data": [
  {"hovertemplate": "version=1.0.3.9<br>percentage=%{x}<br>group=%{y}<extra></extra>",
   "y": ["All", "All Nodes", "Ex All Nodes"],
   "text": ["19.43%<br>(278,160,963)", "100.00%<br>(56,935,900)", "16.09%<br>(221,225,063)"]},
  {"hovertemplate": "version=delegating<br>percentage=%{x}<extra></extra>",
   "y": ["All", "All Nodes"],
   "text": ["80.57%<br>(1,153,499,221)", "0.00%<br>(0)"]}
], "layout": {}}, {"responsive": true});
</script>`;

describe('parseHarvestingPower', () => {
  it('y=All の amount を合計して raw importance 相当(×1e6)を返す', () => {
    // 278,160,963 + 1,153,499,221 = 1,431,660,184 XYM → ×1e6
    expect(parseHarvestingPower(fixture)).toBe(1_431_660_184_000_000n);
  });

  it('チャートが無ければ null', () => {
    expect(parseHarvestingPower('<html>no chart here</html>')).toBeNull();
  });

  it('壊れた JSON は null（例外を投げない）', () => {
    expect(parseHarvestingPower("Plotly.newPlot('harvesting-power-chart', {broken")).toBeNull();
  });
});
