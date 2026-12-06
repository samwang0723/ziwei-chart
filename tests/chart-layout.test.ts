import { describe, expect, it } from 'vitest';
import { monthAxisLabels, monthChartBox, monthChartHeight, trendChartBox, trendChartHeight } from '../src/ui/chartLayout';

describe('圖表自適應尺寸', () => {
  it('手機寬度維持原本高度', () => {
    expect(monthChartHeight(360)).toBe(160);
    expect(trendChartHeight(360)).toBe(216);
    const m = monthChartBox(360);
    expect(m.W).toBe(360);
    expect(m.H).toBe(160);
    expect(m.ML).toBe(34);
    expect(m.font).toBe(9.5);
    expect(m.dot).toBe(2.8);
    expect(m.stroke).toBe(2);
  });

  it('桌機高度有上限，字與點略放大但不隨寬度等比放大', () => {
    expect(monthChartHeight(1400)).toBe(260);
    expect(monthChartHeight(960)).toBe(260);
    expect(monthChartHeight(700)).toBeGreaterThan(160);
    expect(monthChartHeight(700)).toBeLessThanOrEqual(260);
    const d = monthChartBox(1080);
    expect(d.H).toBe(260);
    expect(d.font).toBe(11);
    expect(d.dot).toBeLessThanOrEqual(3.2);
    expect(d.stroke).toBe(2);
    const t = trendChartBox(1080);
    expect(t.H).toBe(260);
    expect(t.stroke).toBe(2.2);
    expect(t.axisFont).toBe(12);
  });

  it('橫軸標籤在預設寬度與加寬後都能對齊首尾', () => {
    expect(monthAxisLabels(30)).toEqual([0, 7, 14, 21, 29]);
    const wide = monthAxisLabels(30, 900);
    expect(wide[0]).toBe(0);
    expect(wide.at(-1)).toBe(29);
    expect(wide.length).toBeGreaterThan(5);
  });
});
