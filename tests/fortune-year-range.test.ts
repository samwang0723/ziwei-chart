import { describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, lifeYearRange, ziweiDecades } from '../src/lib/fortune';
import { yearReport } from '../src/lib/reports';
import { buildTrends } from '../src/lib/trend';

const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30 });
const zw = buildZiwei(nb.solarStr, nb.timeIndex, '男');
const bz = buildBazi(1983, 7, 23, 8, 30, '男');

describe('年運可選範圍', () => {
  const { start, end } = lifeYearRange(zw, bz);
  const lastDalim = ziweiDecades(zw).at(-1)!;
  const lastDayun = bz.dayun.at(-1)!;

  it('從出生年起到至少 90 歲，並涵蓋最後一段大限與大運', () => {
    expect(start).toBe(bz.birthYear);
    expect(end).toBeGreaterThanOrEqual(bz.birthYear + 90);
    expect(end).toBeGreaterThanOrEqual(lastDayun.endYear);
    expect(end).toBeGreaterThanOrEqual(lastDalim.endYear);
    expect(end).toBeGreaterThan(2028);
    const xin = bz.dayun.find((d) => d.gz === '辛亥');
    expect(xin?.startYear).toBe(2058);
    expect(lastDayun.endYear).toBeGreaterThanOrEqual(2067);
  });

  it('範圍內包含 2029 與最後大運年份，不再停在今年加減兩年', () => {
    expect(start).toBeLessThanOrEqual(2029);
    expect(end).toBeGreaterThanOrEqual(2067);
  });
});

describe('遠年的年運與月運評分可算完', () => {
  const { start, end } = lifeYearRange(zw, bz);
  const years = [start, 2026, 2029, 2038, 2067, end];
  const all = ['總運', '工作', '財運', '愛情', '健康'] as const;

  for (const y of years) {
    it(`${y} 年運與十二個月分數都在 5–98，走勢圖也可建立`, () => {
      const r = fortune(zw, bz, 'year', { year: y }, [...all]);
      expect(r.cats).toHaveLength(5);
      for (const c of r.cats) {
        expect(c.score).toBeGreaterThanOrEqual(5);
        expect(c.score).toBeLessThanOrEqual(98);
        expect(Number.isFinite(c.ziwei.score)).toBe(true);
        expect(Number.isFinite(c.bazi.score)).toBe(true);
      }
      const months = Array.from({ length: 12 }, (_, i) => fortune(zw, bz, 'month', { year: y, lunarMonth: i + 1 }, [...all]));
      expect(months).toHaveLength(12);
      for (const m of months) {
        const s = m.cats[0].score;
        expect(s).toBeGreaterThanOrEqual(5);
        expect(s).toBeLessThanOrEqual(98);
        expect(m.range).toMatch(/\d/);
      }
      const trends = buildTrends(y, r, months);
      expect(trends.length).toBeGreaterThan(0);
      for (const t of trends) expect(t.points.length).toBeGreaterThanOrEqual(12);
    });
  }

  it('遠年的年度報告可以產出', () => {
    const rep = yearReport(zw, bz, 2067, 'nextyear', '2067 年報告');
    expect(rep.title).toContain('2067');
    expect(rep.trends?.length).toBeGreaterThan(0);
  });
});
