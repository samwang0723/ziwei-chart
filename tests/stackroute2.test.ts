import { describe, it, expect } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, MAIN_CATS } from '../src/lib/fortune';
import { SR, stackMult, stackTag, tripleStack, quanJiClashes, sanfangJiAxis } from '../src/lib/stackRoute';
import { buildMDoc } from '../src/lib/mschool';
import { SIHUA } from '../src/lib/consts';
import { horoscope } from '../src/lib/ziwei';

// 合成命盤（固定參數，與任何人的事件無關）
const mk = (y: number, m: number, d: number, h: number, mi: number, g: '男' | '女') => {
  const nb = normalizeBirth({ calendar: 'solar', year: y, month: m, day: d, hour: h, minute: mi } as any);
  return { c: buildZiwei(nb.solarStr, nb.timeIndex, g), bz: buildBazi(y, m, d, h, mi, g) };
};
const CHARTS = [mk(1990, 3, 15, 12, 0, '女'), mk(1972, 11, 2, 6, 0, '男'), mk(1995, 8, 20, 20, 0, '男'), mk(1961, 1, 30, 3, 0, '女'), mk(1983, 6, 9, 9, 0, '男'), mk(1978, 4, 27, 16, 0, '女')];
const ALL = ['總運', '工作', '財運', '愛情', '健康', '家庭', '人際'] as any;
const yearsOf = (c: any) => { const b = Number(c.solarDate.split('-')[0]); return Array.from({ length: 70 }, (_, i) => b + 10 + i); };

describe('三疊四化', () => {
  it('流年＝大限＝生年天干：祿權科用三疊倍數，標籤為三祿／三權／三科', () => {
    const { c } = CHARTS[0];
    const L = [{ stem: c.yearStem, weight: 1, name: '流年' }, { stem: c.yearStem, weight: 0.5, name: '大限' }];
    ['祿', '權', '科'].forEach((h, i) => expect(stackMult(c, L, SIHUA[c.yearStem][i], h)).toBe(SR.stack3[h]));
    expect(tripleStack(c, L)).toBe(true);
    expect(stackTag(3, '權')).toBe('三權'); expect(stackTag(2, '權')).toBe('疊權'); expect(stackTag(3, '忌')).toBe('三忌');
    expect(SR.stack3.祿).toBeLessThanOrEqual(2.2); // 不超過三忌倍數
  }, 300000);
  it('只有兩層同干時不算三疊', () => {
    const { c } = CHARTS[0];
    const other = ['甲', '乙', '丙'].find((s) => s !== c.yearStem)!;
    expect(tripleStack(c, [{ stem: other, weight: 1, name: '流年' }, { stem: c.yearStem, weight: 0.5, name: '大限' }])).toBe(false);
  }, 300000);
});

describe('權忌交戰', () => {
  it('運限忌進入疊權宮：總運 ×0.5、財運 ×0.6，扣掉的部分改計工作／人際摩擦（有上限）', () => {
    let found = 0;
    for (const { c, bz } of CHARTS) for (const y of yearsOf(c)) {
      const h = horoscope(c, `${y}-7-1`);
      const L = [{ stem: h.yearly.stem, weight: 1, name: '流年' }, { stem: h.decadal.stem, weight: 0.5, name: '大限' }];
      const q = quanJiClashes(c, L); if (!q.length) continue;
      found++;
      const r = fortune(c, bz, 'year', { year: y }, ALL);
      const tot = r.cats.find((x) => x.key === '總運')!;
      for (const f of tot.factors.filter((f) => f.label.includes(`${q[0].layer}${q[0].jiStar}化忌`))) expect(f.label).toMatch(/權忌交戰/);
      const w = r.cats.find((x) => x.key === '工作')!.factors.filter((f) => f.label.startsWith('〔權忌交戰〕'));
      const p = r.cats.find((x) => x.key === '人際')!.factors.filter((f) => f.label.startsWith('〔權忌交戰〕'));
      for (const f of w) expect(f.value).toBeGreaterThanOrEqual(-SR.quanJi.workCap - 1e-6);
      for (const f of p) expect(f.value).toBeGreaterThanOrEqual(-SR.quanJi.peopleCap - 1e-6);
      expect(r.load?.notes?.some((n) => n.startsWith('權忌交戰'))).toBe(true);
      if (found >= 4) return;
    }
    expect(found).toBeGreaterThan(0);
  }, 300000);
});

describe('煞坐流命', () => {
  it('煞星坐流年命宮：總運只計 ×0.6，健康另有〔煞坐流命〕且不超過上限', () => {
    let found = 0;
    for (const { c, bz } of CHARTS.slice(0, 3)) for (const y of yearsOf(c).slice(0, 24)) {
      const r = fortune(c, bz, 'year', { year: y }, MAIN_CATS);
      const sha = r.cats.find((x) => x.key === '總運')!.factors.filter((f) => /煞坐流命/.test(f.label));
      if (!sha.length) continue;
      found++;
      const hf = r.cats.find((x) => x.key === '健康')!.factors.filter((f) => f.label.startsWith('〔煞坐流命〕'));
      expect(hf.length).toBe(1);
      expect(hf[0].value).toBeLessThan(0);
      expect(hf[0].value).toBeGreaterThanOrEqual(-SR.shaMing.healthCap - 1e-6);
    }
    expect(found).toBeGreaterThan(3);
  }, 300000);
  it('十年、流月不套用（只在年運）', () => {
    const { c, bz } = CHARTS[1];
    const r = fortune(c, bz, 'month', { year: 2030, lunarMonth: 5 }, MAIN_CATS);
    expect(r.cats.flatMap((x) => x.factors).some((f) => /煞坐流命/.test(f.label))).toBe(false);
  }, 300000);
});

describe('年運吉凶雙軸與總運下限', () => {
  it('吉軸含命宮三方吉化補項（≥ 0）', () => {
    const { c } = CHARTS[2];
    const h = horoscope(c, '2030-7-1');
    expect(sanfangJiAxis(c, [{ stem: h.yearly.stem, weight: 1, name: '流年' }, { stem: h.decadal.stem, weight: 0.5, name: '大限' }], h.yearly.index)).toBeGreaterThanOrEqual(0);
  }, 300000);
  it('兩軸都高的年份總運不低於 40', () => {
    let n = 0;
    for (const { c, bz } of CHARTS) for (const y of yearsOf(c)) {
      const r = fortune(c, bz, 'year', { year: y }, MAIN_CATS);
      if (!r.load?.kind) continue;
      n++;
      expect(r.cats.find((x) => x.key === '總運')!.score).toBeGreaterThanOrEqual(SR.loadFloor.score);
      expect(r.load.risk!.length + r.load.good!.length).toBeGreaterThan(0);
    }
    expect(n).toBeGreaterThan(0);
  }, 300000);
});

describe('命書：壓力年的四段文字與重點對照', () => {
  it('壓力年有好的一面、差的根源、實際體感、應對策略；兩年以上才出重點對照', () => {
    let seen = 0;
    for (const { c, bz } of CHARTS.slice(0, 3)) {
      const doc = buildMDoc(c, bz);
      for (const d of doc.decades) {
        const ps = d.years.filter((y) => y.pressure);
        for (const y of ps) { seen++; const p = y.pressure!; expect(p.good.length && p.root.length && p.plan.length).toBeTruthy(); expect(p.feel.length).toBeGreaterThan(0); expect(y.text).not.toMatch(/宜守之年/); }
        if (ps.length >= 2) expect(d.contrast!.length).toBe(ps.length); else expect(d.contrast).toBeUndefined();
      }
    }
    expect(seen).toBeGreaterThan(0);
  }, 300000);
});
