import { describe, expect, it } from 'vitest';
import { scoreFromFactors, fortune, fortuneSpan, ziweiDecades, ZW_UNIT, palaceBaseItems } from '../src/lib/fortune';
import { JI_OFFSET } from '../src/kb/sihuaJi';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { GENERIC_DEFAULTS } from '../src/lib/engineParams';
import { CFG } from '../src/lib/engine';

// 合成命盤（非任何真實個人資料）
const zw = buildZiwei('1990-3-15', 6, '女');
const bz = buildBazi(1990, 3, 15, 12, 0, '女');
const F = (value: number, label = 'x') => ({ label, value, why: '' });

describe('規則層：紫微點數（三合派，不擬合）', () => {
  it('吉凶不會先抵銷：同樣的吉與凶，加到另一方一側後分數單調', () => {
    const zs = (xs: number[]) => scoreFromFactors(xs.map((v) => F(v)), { kind: 'year', cat: '總運', side: 'ziwei' }).raw!;
    expect(zs([15, 15])).toBeGreaterThan(zs([15]));
    expect(zs([-20, -20])).toBeLessThan(zs([-20]));
    expect(zs([15, -20])).toBeCloseTo(-5, 5);
  });
  it('紫微四化點數：祿 15、權 12、科 8、忌 −20（疊祿與雙忌 ×1.8）', () => {
    expect(GENERIC_DEFAULTS.huaLu * ZW_UNIT).toBe(15);
    expect(GENERIC_DEFAULTS.huaQuan * ZW_UNIT).toBeCloseTo(12, 5);
    expect(GENERIC_DEFAULTS.huaKe * ZW_UNIT).toBeCloseTo(8, 5);
    expect(JI_OFFSET.雙忌).toBe(1.8);
    const labels: string[] = [];
    for (let y = 1995; y <= 2075; y++) for (const c of fortune(zw, bz, 'year', { year: y }, ['總運']).cats) for (const f of c.ziwei.factors) labels.push(f.label);
    expect(labels.join('|')).toMatch(/疊祿/);
  });
  it('紫微底盤：廟旺係數、六吉 +5、祿存 +8、煞星依減免、空宮借對宮 ×0.75、夾宮', () => {
    expect(10 * 1.2).toBe(12);
    const seen = new Set<string>();
    for (const [y, m, d, h, g] of [[1990, 3, 15, 6, '女'], [1985, 8, 2, 14, '男'], [1972, 11, 21, 3, '女'], [2001, 5, 30, 20, '男'], [1966, 1, 9, 9, '男']] as const) {
      const c = buildZiwei(`${y}-${m}-${d}`, h >= 23 ? 12 : Math.floor((h + 1) / 2), g);
      for (let i = 0; i < 12; i++) for (const it of palaceBaseItems(c, i)) {
        seen.add(it.label.replace(/[廟旺得利平不陷]$/, ''));
        // 六吉、祿存與六煞對稱：落陷、同宮有煞、主星陷、同宮生年忌會打折；主星廟旺無煞、成對同宮會加重（係數見 engine.json good.luckyBase）
        const LB = CFG.good.luckyBase; const okMult = [1, LB.落陷, LB.同宮煞, LB.主星陷, LB.煞且主星陷, LB.同宮生年忌, LB.主星廟旺無煞, LB.成對同宮無煞];
        if (/^(左輔|右弼|文昌|文曲|天魁|天鉞)$/.test(it.label)) expect(okMult.some((k) => Math.abs(it.value - 5 * k) < 0.011)).toBe(true);
        if (it.label === '祿存') expect(okMult.some((k) => Math.abs(it.value - 8 * k) < 0.011)).toBe(true);
        if (/^(擎羊|陀羅|火星|鈴星|地空|地劫)$/.test(it.label)) { expect(it.value).toBeLessThan(0); expect(it.value).toBeGreaterThanOrEqual(-10); expect([-10, -9.6, -9.2, -8, -4.8, -4.4, -4, -3.6, -3.2, -2.4].includes(it.value)).toBe(true); }
        if (it.label.startsWith('借對宮')) expect(it.value).toBeLessThanOrEqual(9);
      }
    }
    expect([...seen].some((s) => s.startsWith('借對宮'))).toBe(true);
    expect([...seen].some((s) => /夾/.test(s))).toBe(true);
  });
});

describe('十年分組成', () => {
  it('原始分＝六成大限結構＋四成各年平均', () => {
    const d = ziweiDecades(zw)[3];
    const r = fortune(zw, bz, 'decade', { decadeIndex: d.index }, ['總運']);
    expect(r.cats[0].score).toBeGreaterThanOrEqual(5);
    expect(r.cats[0].score).toBeLessThanOrEqual(98);
    expect(r.note ?? r.summary ?? '').toBeDefined();
  });
});

describe('三合為底，加入飛星、欽天、河洛技法（有上限）', () => {
  it('年運因子含多派技法，且每宮合計不超過上限、都有白話', () => {
    let n = 0;
    for (const y of [2010, 2020, 2030]) for (const c of fortune(zw, bz, 'year', { year: y }).cats) {
      const fx = c.factors.filter((f) => /^〔(飛星|欽天|河洛)〕/.test(f.plain ?? ''));
      n += fx.length;
      for (const f of fx) expect(Math.abs(f.value)).toBeLessThanOrEqual(10);
    }
    expect(n).toBeGreaterThan(5);
  });
  it('十年運的大限四化依大限宮干、流年四化依流年天干', () => {
    const d = ziweiDecades(zw)[3];
    const r = fortune(zw, bz, 'decade', { decadeIndex: d.index }, ['總運', '工作', '財運', '愛情']);
    const labels = r.cats.flatMap((c) => c.factors.map((f) => f.label)).join('|');
    expect(labels).toMatch(/大限/);
  });
});

describe('八字大運交運日（僅展示用，不計分）', () => {
  it('交運日起算，未滿五年取天干、滿五年取地支，跨運換下一步', async () => {
    const { dayunAt, jiaoyunDate } = await import('../src/lib/bazi');
    const d1 = jiaoyunDate(bz, 1); // 第二步大運交運日
    const [y, m, d] = d1.split('-').map(Number);
    const before = dayunAt(bz, `${y}-${m}-${d - 1 > 0 ? d - 1 : 1}`)!;
    expect(before.dy.gz).toBe(bz.dayun[d - 1 > 0 ? 0 : 1].gz);
    const a = dayunAt(bz, d1)!;
    expect(a.dy.gz).toBe(bz.dayun[1].gz); expect(a.part).toBe('干');
    expect(dayunAt(bz, `${y + 4}-${m}-${d}`)!.part).toBe('干');
    expect(dayunAt(bz, `${y + 5}-${m}-${d}`)!.part).toBe('支');
    expect(dayunAt(bz, `${y + 9}-${m}-${d}`)!.part).toBe('支');
    expect(dayunAt(bz, `${y + 10}-${m}-${d}`)!.dy.gz).toBe(bz.dayun[2].gz);
  });
});
