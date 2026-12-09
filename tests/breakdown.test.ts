import { describe, it, expect } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, fortuneSpan, ziweiDecades, balanceSentence } from '../src/lib/fortune';

// 合成命盤（文件的示範盤）
const nb = normalizeBirth({ calendar: 'solar', year: 1990, month: 3, day: 15, hour: 12, minute: 0 } as any);
const zw = buildZiwei(nb.solarStr, nb.timeIndex, '女'); const bz = buildBazi(1990, 3, 15, 12, 0, '女');
const d = ziweiDecades(zw)[3];

describe('⑧ 分數拆解：各組小計 × 權重 ＝ 規則分，再換成顯示分', () => {
  const results = {
    day: fortune(zw, bz, 'day', { date: '2026-06-10' }),
    month: fortune(zw, bz, 'month', { year: 2026, lunarMonth: 5 }),
    year: fortune(zw, bz, 'year', { year: 2026 }),
    decade: fortune(zw, bz, 'decade', { decadeIndex: d.index }),
    span: fortuneSpan(zw, bz, d.startYear, d.endYear),
  };
  for (const [k, r] of Object.entries(results)) it(`${k}：每一類都對得上`, () => {
    for (const c of r.cats) {
      const b = c.breakdown!; expect(b, c.key).toBeTruthy();
      for (const g of b.groups) expect(g.subtotal).toBeCloseTo(g.rows.reduce((x, y) => x + y.value, 0) / (g.avg ? g.rows.length : 1), 2);
      const sum = b.groups.reduce((a, g) => a + g.subtotal * g.weight, 0);
      expect(sum).toBeCloseTo(b.raw, 1);
      expect(b.raw + (b.spill?.delta ?? 0)).toBeCloseTo(c.ziwei.rawAdj ?? c.ziwei.raw!, 1);
      // 顯示分改用 Windada 算法；拆解只作說明（舊規則分）
      expect(c.wd, c.key).toBeTruthy();
      expect(c.score).toBe(c.wd!.score);
      expect(b.display.score).toBeGreaterThanOrEqual(32);
      expect(b.display.text).toMatch(/60 ＋ (?:40|28) × tanh/);
      if (c.key === '總運') expect(b.spill).toBeTruthy();
    }
  });
  it('年運分成 流年（本期）／大限（上一層）／底盤；十年分成 十年結構／底盤／逐年，各乘 0.5', () => {
    const y = results.year.cats[0].breakdown!.groups.map((g) => g.key);
    expect(y).toEqual(expect.arrayContaining(['流年', '大限', '底盤']));
    const g = results.decade.cats[0].breakdown!.groups;
    expect(g.map((x) => x.key)).toEqual(['十年結構', '底盤', '逐年']);
    expect(g.map((x) => x.weight)).toEqual([0.5, 0.5, 0.5]);
    expect(g[2].rows.length).toBe(d.endYear - d.startYear + 1);
  });
  it('白話好壞比取代正／負數字', () => {
    expect(balanceSentence(7, 3)).toBe('這段期間被引動的好事較多，好壞比約 7:3（不含底盤）。');
    expect(balanceSentence(2, 6)).toMatch(/壞事較多，好壞比約 3:7/);
    expect(balanceSentence(2, 2)).toMatch(/差不多/);
    expect(balanceSentence(0.1, 0.1)).toMatch(/都不多/);
    for (const c of results.year.cats) expect(c.balance).toMatch(/（不含底盤）/);
  });
});
