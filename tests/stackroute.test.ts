import { describe, it, expect } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, ziweiDecades, dragTerm, SPAN_STRUCT_W, SCORE_SCALE, MAIN_CATS } from '../src/lib/fortune';
import { SR, stackMult, loadLabel, routeFactors } from '../src/lib/stackRoute';
import { laiyinIndex } from '../src/lib/feixing';
import { palaceIndexFrom } from '../src/lib/ziwei';
import { SIHUA } from '../src/lib/consts';

const mk = (y: number, m: number, d: number, h: number, mi: number, g: '男' | '女') => {
  const nb = normalizeBirth({ calendar: 'solar', year: y, month: m, day: d, hour: h, minute: mi } as any);
  return { c: buildZiwei(nb.solarStr, nb.timeIndex, g), bz: buildBazi(y, m, d, h, mi, g) };
};
const CHARTS = [mk(1990, 3, 15, 12, 0, '女'), mk(1972, 11, 2, 6, 0, '男'), mk(1995, 8, 20, 20, 0, '男'), mk(1961, 1, 30, 3, 0, '女')];
const ALL = ['總運', '工作', '財運', '愛情', '健康', '家庭', '人際'] as any;

describe('疊化（祿權科）', () => {
  it('同一顆星在兩層化同一種四化：祿 ×1.8、權 ×1.5、科 ×1.4', () => {
    const { c } = CHARTS[0];
    const L = [{ stem: c.yearStem, weight: 1, name: '大限' }, { stem: c.yearStem, weight: 0.5, name: '生年' }];
    expect(stackMult(c, L, 'x', '祿')).toBe(1);
    const k = ['祿', '權', '科'];

    k.forEach((h, i) => expect(stackMult(c, L, SIHUA[c.yearStem][i], h)).toBe(SR.stack[h]));
    expect(stackMult(c, L, SIHUA[c.yearStem][3], '忌')).toBe(1);
  });
  it('大限干＝生年干的大限（大限命宮在來因宮）會出現疊權、疊科，且標出十年主題（來因宮）', () => {
    for (const { c, bz } of CHARTS) {
      const li = laiyinIndex(c);
      const d = ziweiDecades(c).find((x) => x.index === li);
      if (!d) continue;
      const r = fortune(c, bz, 'decade', { decadeIndex: d.index, structural: true } as any, ALL);
      const labels = r.cats.flatMap((x) => x.factors.map((f) => f.label));
      expect(labels.some((l) => /疊權|疊科|疊祿/.test(l))).toBe(true);
      const th = r.cats.find((x) => x.key === '總運')!.factors.filter((f) => /大限命宮走來因宮/.test(f.label));
      for (const f of th) expect(Math.abs(f.value)).toBeLessThanOrEqual(SR.theme.coincideCap + 1e-6);
    }
  });
});

describe('十年主題與落宮論事', () => {
  it('十年主題計入大限命宮所在本命宮的類別，上限 ±10', () => {
    let n = 0;
    for (const { c, bz } of CHARTS) for (const d of ziweiDecades(c).slice(0, 8)) {
      const r = fortune(c, bz, 'decade', { decadeIndex: d.index, structural: true } as any, [...ALL, '出行']);
      for (const x of r.cats) for (const f of x.factors.filter((f) => /〔十年主題〕大限命宮走本命/.test(f.label))) {
        n++; expect(Math.abs(f.value)).toBeLessThanOrEqual(SR.theme.cap + 1e-6);
        expect(SR.theme.map[c.palaces[d.index].name]).toBe(x.key);
      }
    }
    expect(n).toBeGreaterThan(5);
  });
  it('落在本命疾厄的化忌不會直接扣財運；每類落宮合計不超過 ±12', () => {
    for (const { c, bz } of CHARTS) for (const y of [2000, 2010, 2020, 2030]) {
      const r = fortune(c, bz, 'year', { year: y }, ALL);
      for (const x of r.cats) {
        const fs = x.factors.filter((f) => /^〔落宮論事〕/.test(f.label));
        expect(Math.abs(fs.reduce((a, f) => a + f.value, 0))).toBeLessThanOrEqual(SR.route.cap + 1e-6);
        if (x.key === '財運') for (const f of fs.filter((f) => /化忌/.test(f.label))) expect(f.label).toMatch(/本命(財帛|田宅)/);
        if (x.key === '總運') expect(fs.length).toBe(0);
      }
    }
  });
  it('家庭、愛情的落宮論事不重複計化忌（六親規則已算）', () => {
    const { c } = CHARTS[1];
    const L = [{ stem: '甲', weight: 1, name: '流年' }, { stem: '乙', weight: 0.5, name: '大限' }];
    for (const k of ['家庭', '愛情']) expect(routeFactors(c, k, L, (pn) => palaceIndexFrom(c.soulIndex, pn)).some((f) => /化忌/.test(f.label))).toBe(false);
  });
});

describe('總運拖累與十年配比', () => {
  it('健康、家庭的拖累 ×0.6，吉凶並見時最多減半，吉不外溢', () => {
    expect(dragTerm('健康', -1)).toBeCloseTo(-0.6);
    expect(dragTerm('家庭', -2)).toBeCloseTo(-1.2);
    expect(dragTerm('工作', -1, 5, 5)).toBeCloseTo(-0.5);
    expect(dragTerm('工作', -1, 9, 1)).toBeCloseTo(-0.5);
    expect(dragTerm('工作', -1, 0, 4)).toBeCloseTo(-1);
    expect(dragTerm('財運', 1.5, 0, 4)).toBe(0);
  });
  it('十年＝大限結構 50%＋各年平均 50%', () => { expect(SPAN_STRUCT_W).toBe(0.5); });
});

describe('流年加權', () => {
  it('流命疊大命、流命星曜、祿解忌都有上限，並且會出現', () => {
    const seen = { ov: 0, ming: 0, lu: 0 };
    for (const { c, bz } of CHARTS.slice(0, 2)) for (let y = 1995; y <= 2045; y++) {
      const t = fortune(c, bz, 'year', { year: y }, MAIN_CATS).cats.find((x) => x.key === '總運')!;
      for (const f of t.factors) {
        if (/〔流命疊大命〕/.test(f.label)) { seen.ov++; expect(Math.abs(f.value)).toBeLessThanOrEqual(SR.year.overlapCap + 1e-6); }
        if (/〔流命星曜〕/.test(f.label)) { seen.ming++; expect(Math.abs(f.value)).toBeLessThanOrEqual(SR.year.mingBaseCap + 1e-6); }
        if (/〔祿解忌〕/.test(f.label)) { seen.lu++; expect(f.value).toBeGreaterThan(0); }
      }
    }
    expect(seen.ov).toBeGreaterThan(0); expect(seen.ming).toBeGreaterThan(20); expect(seen.lu).toBeGreaterThan(0);
  });
});

describe('吉凶雙軸', () => {
  it('兩軸都過門檻才標；吉 ≥ 凶 為高承重，否則高波動', () => {
    expect(loadLabel(10, 10, { g: 5, x: 5 }).kind).toBe('高承重');
    expect(loadLabel(6, 10, { g: 5, x: 5 }).kind).toBe('高波動');
    expect(loadLabel(10, 2, { g: 5, x: 5 }).kind).toBeUndefined();
    expect(loadLabel(10, 10).kind).toBeUndefined();
    expect(loadLabel(10, 10, { g: 5, x: 5 }).text).toMatch(/不是衰運/);
  });
  it('門檻凍結在 scoreScale（四個層級），結果附在年運與十年', () => {
    for (const lv of ['day', 'month', 'year', 'decade']) expect(SCORE_SCALE.load?.[lv]?.g).toBeGreaterThan(0);
    const { c, bz } = CHARTS[0];
    expect(fortune(c, bz, 'year', { year: 2020 }).load).toBeTruthy();
    const d = ziweiDecades(c)[3];
    expect(fortune(c, bz, 'decade', { decadeIndex: d.index }).load).toBeTruthy();
  });
});
