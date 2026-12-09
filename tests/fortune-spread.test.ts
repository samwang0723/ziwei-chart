import { describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import {
  fortune, fortuneSpan, ziweiDecades, scoreFromFactors, finalizePair, zwDisplay, SCORE_SCALE, FACTOR_CAP, softenStack, STACK_CAP,
} from '../src/lib/fortune';

const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30 });
const zw = buildZiwei(nb.solarStr, nb.timeIndex, '男');
const bz = buildBazi(1983, 7, 23, 8, 30, '男');

function std(xs: number[]) {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
}

describe('評分離散：不再擠在 50–60', () => {
  it('同一年十二個流月的總運有起伏（至少差 12 分）', () => {
    const xs = Array.from({ length: 12 }, (_, i) => fortune(zw, bz, 'month', { year: 2026, lunarMonth: i + 1 }, ['總運', '工作', '財運', '愛情', '健康']).cats[0].score);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThanOrEqual(12);
    expect(std(xs)).toBeGreaterThanOrEqual(4);
  });

  it('流月輕微帶入流年基底、流日不重複扣流月基底，弱年十二個月平均低於旺年', () => {
    const m2042 = Array.from({ length: 12 }, (_, i) => fortune(zw, bz, 'month', { year: 2042, lunarMonth: i + 1 }, ['總運', '工作', '財運', '愛情', '健康', '家庭']).cats[0]);
    const m2024 = Array.from({ length: 12 }, (_, i) => fortune(zw, bz, 'month', { year: 2024, lunarMonth: i + 1 }, ['總運', '工作', '財運', '愛情', '健康', '家庭']).cats[0]);
    expect(m2042[0].factors.some((f) => f.label.startsWith('〔流年基底〕'))).toBe(true);
    const avg = (xs: typeof m2042) => xs.reduce((a, x) => a + x.score, 0) / xs.length;
    expect(avg(m2042)).toBeLessThan(avg(m2024) - 6);
    expect(Math.max(...m2042.map((x) => x.score))).toBeLessThan(88);
    const d = fortune(zw, bz, 'day', { date: '2026-12-9' }, ['總運', '工作', '財運', '愛情', '健康', '家庭']).cats[0];
    expect(d.factors.some((f) => f.label.startsWith('〔流月基底〕'))).toBe(false);
  });

  it('一生各段大限的總運不再擠在 50–60，高低能拉開', () => {
    const zw = buildZiwei('1990-3-15', 6, '女');
    const bz = buildBazi(1990, 3, 15, 12, 0, '女');
    const dals = ziweiDecades(zw);
    const xs = dals.map((d) => fortune(zw, bz, 'decade', { decadeIndex: d.index }, ['總運']).cats[0].score);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThanOrEqual(20);
    expect(xs.every((x) => x >= 5 && x <= 98)).toBe(true);
  });

  it('單獨一顆化忌（−20 點）會把紫微顯示分壓到平均以下，但不黏地板', () => {
    const mu = SCORE_SCALE.stats['year|總運|ziwei'][0];
    const s = zwDisplay(mu - 20, 'year', '總運').score;
    expect(s).toBeLessThan(56);
    expect(s).toBeGreaterThan(32);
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
  it('finalizePair 直接取紫微顯示分，不再與八字加權', () => {
    const fin = finalizePair(25, 80, 0.55);
    expect(fin.score).toBe(25);
    expect(fin.ziwei).toBe(25);
  });
});
