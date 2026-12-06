import { describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import {
  fortune, fortuneSpan, ziweiDecades, scoreFromFactors, calibrateNet, finalizePair, FACTOR_CAP, softenStack, STACK_CAP,
} from '../src/lib/fortune';

const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30 });
const zw = buildZiwei(nb.solarStr, nb.timeIndex, '男');
const bz = buildBazi(1983, 7, 23, 8, 30, '男');

function std(xs: number[]) {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
}

describe('評分離散：不再擠在 50–60', () => {
  it('同一年十二個流月的總運至少拉開 30 分，且有明顯起伏', () => {
    const xs = Array.from({ length: 12 }, (_, i) => fortune(zw, bz, 'month', { year: 2026, lunarMonth: i + 1 }, ['總運', '工作', '財運', '愛情', '健康']).cats[0].score);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThanOrEqual(30);
    expect(std(xs)).toBeGreaterThanOrEqual(10);
  });

  it('一生各段大限的總運不再擠在 50–60，八字側高低能拉開', () => {
    const rows = ziweiDecades(zw).map((d) => fortuneSpan(zw, bz, d.startYear, d.endYear, ['總運'], 0.5, false).cats[0]);
    const xs = rows.map((r) => r.score);
    const bzXs = rows.map((r) => r.bazi.score);
    expect(xs.length).toBeGreaterThanOrEqual(8);
    // 十年分是各年已校正分的平均，不能再用 2.7 倍拉伸拉開，否則略差的大運會被按到地板。
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThanOrEqual(10);
    expect(xs.some((n) => n < 50 || n > 60)).toBe(true);
    expect(Math.max(...bzXs) - Math.min(...bzXs)).toBeGreaterThanOrEqual(18);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(5);
    expect(Math.max(...xs)).toBeLessThanOrEqual(98);
  });

  it('單獨一顆化忌，預設 50/50 權重下不能把總運壓到 15 以下', () => {
    expect(FACTOR_CAP).toBeGreaterThanOrEqual(3.5);
    const z = scoreFromFactors([{ label: '流年化忌', value: -3.5, why: '' }], { kind: 'year', cat: '總運', side: 'ziwei' });
    expect(z.neg).toBeCloseTo(3.5, 5);
    const midBazi = calibrateNet(-1, 'year', '總運', 'bazi');
    const fin = finalizePair(z.score, midBazi, 0.5);
    expect(fin.score).toBeGreaterThanOrEqual(15);
  });
});

describe('同向因子遞減與極端分', () => {
  it('單一因子維持原值，兩筆以上同向遞減', () => {
    expect(softenStack([3.5])).toBeCloseTo(3.5, 5);
    expect(softenStack([-3.5])).toBeCloseTo(3.5, 5);
    expect(softenStack([1.2, 1.2])).toBeLessThan(2.4);
    expect(softenStack([1.2, 1.2])).toBeGreaterThan(1.2);
    expect(softenStack([1, 1, 1, 1])).toBeLessThan(4);
    expect(softenStack([1, 1, 1, 1])).toBeLessThan(STACK_CAP + 1e-9);
  });
  it('多筆中等忌神不會把八字工作年分壓到個位數（參考命盤 2026 丙午）', () => {
    const r = fortune(zw, bz, 'year', { year: 2026 }, ['工作', '健康', '總運']);
    for (const c of r.cats) {
      expect(c.bazi.score, c.key).toBeGreaterThanOrEqual(15);
      expect(c.score, c.key).toBeGreaterThanOrEqual(15);
    }
  });
  it('finalizePair 不把單側再拉伸，只拉綜合分', () => {
    const fin = finalizePair(25, 25, 0.55);
    expect(fin.ziwei).toBe(25);
    expect(fin.bazi).toBe(25);
    expect(fin.score).toBeLessThan(25); // 低於 55 的綜合分再往下拉一點
  });
});
