import { describe, it, expect } from 'vitest';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, ziweiDecades } from '../src/lib/fortune';
import { wdFrame, wdIndex } from '../src/lib/engine/windada';

// 以下數字都是 fate.windada.com 對 1983-07-23 男 的「好運指數」（2026-12-09 抓取）。
const WD = {
  5: { // 巳時（09:00）
    years: { 2026: 61, 2027: 51, 2028: 73, 2029: 88, 2030: 76, 2031: 86, 2032: 58, 2033: 92, 2034: 80, 2035: 74, 2036: 66, 2024: 83, 2025: 75 },
    decades: { 1984: 80, 1994: 89, 2004: 65, 2014: 87, 2024: 72, 2034: 87, 2044: 77, 2054: 33, 2064: 66, 2074: 73 },
    months2026: [66, 33, 59, 86, 68, 84, 52, 90, 75, 61, 77, 80],
    days: { '2026-9-11': 87, '2026-9-17': 31, '2026-9-22': 57, '2026-10-9': 79, '2026-12-12': 25 },
  },
  4: { // 辰時（08:00）
    years: { 2026: 85, 2027: 39, 2028: 82, 2029: 86, 2030: 85, 2031: 77, 2032: 73, 2033: 84, 2034: 90, 2035: 58, 2036: 87, 2024: 91, 2025: 84 },
    decades: { 1984: 57, 1994: 88, 2004: 82, 2014: 78, 2024: 83, 2034: 80, 2044: 84, 2054: 85, 2064: 33, 2074: 88 },
    months2026: [77, 30, 65, 80, 83, 80, 69, 80, 83, 61, 81, 81],
    days: { '2026-9-11': 79, '2026-9-17': 30, '2026-9-22': 69, '2026-10-9': 77, '2026-12-12': 25 },
  },
} as const;

describe('紫微分數＝Windada 好運指數', () => {
  for (const ti of [5, 4] as const) {
    const zw = buildZiwei('1983-07-23', ti, '男'); const bz = buildBazi(1983, 7, 23, ti === 5 ? 9 : 8, 30, '男');
    const w = WD[ti];
    it(`${ti === 5 ? '巳時' : '辰時'}：流年總運`, () => {
      for (const [y, s] of Object.entries(w.years)) expect(fortune(zw, bz, 'year', { year: +y }).cats[0].score, y).toBe(s);
    });
    it(`${ti === 5 ? '巳時' : '辰時'}：大限`, () => {
      for (const d of ziweiDecades(zw)) if (w.decades[d.startYear as keyof typeof w.decades] != null)
        expect(fortune(zw, bz, 'decade', { decadeIndex: d.index }).cats[0].score, String(d.startYear)).toBe(w.decades[d.startYear as keyof typeof w.decades]);
    });
    it(`${ti === 5 ? '巳時' : '辰時'}：2026 流月`, () => {
      const xs = Array.from({ length: 12 }, (_, i) => fortune(zw, bz, 'month', { year: 2026, lunarMonth: i + 1 }).cats[0].score);
      expect(xs).toEqual([...w.months2026]);
    });
    it(`${ti === 5 ? '巳時' : '辰時'}：流日`, () => {
      for (const [d, s] of Object.entries(w.days)) expect(fortune(zw, bz, 'day', { date: d }).cats[0].score, d).toBe(s);
    });
  }
  it('流年三項平均、流月兩項平均（無格局）', () => {
    const zw = buildZiwei('1983-07-23', 5, '男');
    const y = wdFrame(zw, 'year', '2026-7-15'); const ry = wdIndex(y, y.mingIdx);
    expect(ry).toMatchObject({ bright: 100, jx: 33, geIdx: 50, score: 61 });
    expect(ry.patterns.map((p) => p.name)).toEqual(expect.arrayContaining(['英星入廟', '雙祿交流', '命裡逢空', '祿逢衝破']));
    const m = wdFrame(zw, 'month', '2026-12-1'); const rm = wdIndex(m, m.mingIdx);
    expect(rm).toMatchObject({ bright: 50, jx: 72, geIdx: null, score: 61 });
  });
});
