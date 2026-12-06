/** 運勢／走勢圖的尺寸：依容器寬度計算，字級與線寬維持接近手機版的 CSS 像素。 */

/** 月運曲線高度：手機維持 160，桌機最高 260。 */
export function monthChartHeight(width: number): number {
  if (width <= 420) return 160;
  if (width >= 960) return 260;
  return Math.round(160 + ((width - 420) * 100) / 540);
}

/** 報告頁年度走勢圖高度：手機維持 216，桌機最高 260。 */
export function trendChartHeight(width: number): number {
  if (width <= 420) return 216;
  if (width >= 960) return 260;
  return Math.round(216 + ((width - 420) * 44) / 540);
}

export type ChartBox = {
  W: number;
  H: number;
  ML: number;
  MR: number;
  MT: number;
  MB: number;
  PW: number;
  PH: number;
  font: number;
  axisFont: number;
  markFont: number;
  stroke: number;
  dot: number;
  dotOn: number;
  halo: number;
};

export function monthChartBox(width: number): ChartBox {
  const W = Math.max(240, Math.round(width));
  const H = monthChartHeight(W);
  const wide = W >= 700;
  const ML = wide ? 40 : 34;
  const MR = wide ? 40 : 34;
  const MT = H >= 200 ? 22 : 18;
  const MB = H >= 200 ? 26 : 22;
  return {
    W, H, ML, MR, MT, MB,
    PW: W - ML - MR,
    PH: H - MT - MB,
    font: wide ? 11 : 9.5,
    axisFont: wide ? 11 : 10,
    markFont: wide ? 11 : 9.5,
    stroke: 2,
    dot: wide ? 3.2 : 2.8,
    dotOn: wide ? 5.2 : 4.6,
    halo: 8,
  };
}

export function trendChartBox(width: number): ChartBox {
  const W = Math.max(240, Math.round(width));
  const H = trendChartHeight(W);
  const wide = W >= 700;
  const ML = wide ? 42 : 36;
  const MR = wide ? 42 : 36;
  const MT = wide ? 20 : 16;
  const MB = wide ? 40 : 36;
  return {
    W, H, ML, MR, MT, MB,
    PW: W - ML - MR,
    PH: H - MT - MB,
    font: wide ? 11 : 10,
    axisFont: wide ? 12 : 11,
    markFont: wide ? 11 : 10,
    stroke: 2.2,
    dot: wide ? 4.2 : 3.8,
    dotOn: wide ? 5.2 : 4.6,
    halo: 8,
  };
}

/**
 * 月初、月末，再加上間隔足夠的刻度。
 * 未傳 plotWidth 時使用手機版繪圖區寬度 292，維持約每週一個標籤。
 */
export function monthAxisLabels(n: number, plotWidth = 292): number[] {
  if (n <= 2) return Array.from({ length: n }, (_, i) => i);
  const minGap = 52;
  const maxTicks = Math.max(2, Math.floor(plotWidth / minGap) + 1);
  let step = 7;
  for (const s of [1, 2, 3, 4, 5, 7]) {
    let mid = 0;
    for (let i = s; i < n - 1; i += s) {
      if (i >= 2 && i <= n - 3) mid++;
    }
    if (2 + mid <= maxTicks) {
      step = s;
      break;
    }
  }
  const out = new Set([0, n - 1]);
  for (let i = step; i < n - 1; i += step) {
    if (i >= 2 && i <= n - 3) out.add(i);
  }
  return [...out].sort((a, b) => a - b);
}
