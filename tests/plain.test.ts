import { describe, it, expect } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei, horoscope } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { analyzeBazi } from '../src/lib/analysis/bazi';
import { analyzePalace } from '../src/lib/analysis/ziwei';
import { analyzeBaziSchools } from '../src/lib/schools/bazi';
import { analyzePalaceSchools } from '../src/lib/schools/ziwei';
import { GLOSSARY } from '../src/kb/plainText';
import type { PlainTalk } from '../src/lib/analysis/types';

const okPlain = (p: PlainTalk | undefined, where: string) => {
  expect(p, where + ' 缺少白話').toBeTruthy();
  for (const k of ['good', 'caution', 'advice'] as const) expect(p![k]?.trim().length, `${where} 的 ${k}`).toBeGreaterThan(5);
  expect(p!.headline?.trim().length, `${where} 的一句話總結`).toBeGreaterThan(3);
};

describe('每個分析區塊都有白話（好的地方／要注意／建議／一句話）', () => {
  for (const [y, m, d, h, g] of [[1983, 7, 23, 8, '男'], [1990, 2, 4, 23, '女'], [1975, 12, 31, 2, '男'], [2001, 9, 9, 14, '女']] as const) {
    const nb = normalizeBirth({ calendar: 'solar', year: y, month: m, day: d, hour: h, minute: 20 });
    const zw = buildZiwei(nb.solarStr, nb.timeIndex, g), bz = buildBazi(y, m, d, h, 20, g), ho = horoscope(zw, '2026-8-1');
    it(`${y}-${m}-${d} 八字：全部區塊與各派`, () => {
      const secs = analyzeBazi(bz, { dayunGz: bz.dayun[2]?.gz, yearGz: '丙午' });
      expect(secs.length).toBeGreaterThan(4);
      expect(secs[0].title).toContain('四柱');
      for (const s of secs) okPlain(s.plain, `八字「${s.title}」`);
      const sb = analyzeBaziSchools(bz, { dayunGz: bz.dayun[2]?.gz, yearGz: '丙午', monthGz: '癸丑', dayGz: '甲寅' });
      expect(sb.schools.length).toBe(5);
      for (const sc of sb.schools) okPlain(sc.plain, `八字流派「${sc.name}」`);
      okPlain(sb.compare.plain, '八字各派異同');
    });
    it(`${y}-${m}-${d} 紫微：十二宮區塊與各派`, () => {
      for (let i = 0; i < 12; i++) {
        for (const s of analyzePalace(zw, i, ho, { decadal: true, yearly: true })) okPlain(s.plain, `紫微宮${i}「${s.title}」`);
        const sb = analyzePalaceSchools(zw, i, ho, { decadal: true, yearly: true });
        expect(sb.schools.length).toBe(3);
        for (const sc of sb.schools) okPlain(sc.plain, `紫微宮${i}流派「${sc.name}」`);
        okPlain(sb.compare.plain, `紫微宮${i}各派異同`);
      }
    });
  }
});

describe('名詞小辭典', () => {
  it('每個詞都有白話解釋', () => {
    const entries = Object.entries(GLOSSARY);
    expect(entries.length).toBeGreaterThan(40);
    for (const [k, v] of entries) expect(String(v).length, k).toBeGreaterThan(6);
  });
});
