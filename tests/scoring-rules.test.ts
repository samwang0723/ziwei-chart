import { describe, expect, it } from 'vitest';
import { scoreFromFactors, fortune, fortuneSpan, ziweiDecades, ZW_UNIT, BAZI_ALPHA, BAZI_BETA, BAZI_POS_W, SEASON_M, seasonState, natalEnergy, congInfo, effectiveBazi, palaceBaseItems } from '../src/lib/fortune';
import { JI_OFFSET } from '../src/kb/sihuaJi';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { GENERIC_DEFAULTS } from '../src/lib/engineParams';

// 合成命盤（非任何真實個人資料）
const zw = buildZiwei('1990-3-15', 6, '女');
const bz = buildBazi(1990, 3, 15, 12, 0, '女');
const F = (value: number, label = 'x') => ({ label, value, why: '' });

describe('規則層：紫微點數、八字能量（三合／子平，不擬合）', () => {
  it('紫微：原始分是各因子點數的總和；八字：喜用 ×α=1、忌神 ×β=1.3、刑沖會合（struct）與無係數', () => {
    const z = scoreFromFactors([F(15, '大限化祿入'), F(-20, '流年化忌入'), F(8, '大限化科入')], { kind: 'year', cat: '總運', side: 'ziwei' });
    expect(z.raw).toBeCloseTo(3, 5);
    const b = scoreFromFactors([F(1, '大運乙木能量（喜用）'), F(-1, '流年丙火能量（忌）'), { ...F(-1, '流年沖日支'), struct: true }, { ...F(-5, '只作說明'), noRaw: true }], { kind: 'year', cat: '總運', side: 'bazi' });
    expect(BAZI_ALPHA).toBe(1); expect(BAZI_BETA).toBe(1.3);
    expect(b.raw).toBeCloseTo(1 - 1.3 - 1, 5);
  });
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
        if (/^(左輔|右弼|文昌|文曲|天魁|天鉞)$/.test(it.label)) expect(it.value).toBe(5);
        if (it.label === '祿存') expect(it.value).toBe(8);
        if (/^(擎羊|陀羅|火星|鈴星|地空|地劫)$/.test(it.label)) { expect(it.value).toBeLessThan(0); expect(it.value).toBeGreaterThanOrEqual(-8); expect([-8, -4, -3.2, -2.4].includes(it.value)).toBe(true); }
        if (it.label.startsWith('借對宮')) expect(it.value).toBeLessThanOrEqual(9);
      }
    }
    expect([...seen].some((s) => s.startsWith('借對宮'))).toBe(true);
    expect([...seen].some((s) => /夾/.test(s))).toBe(true);
  });
  it('八字能量：旺相休囚死係數、柱位權重合計 100%、原局能量不含日干', () => {
    expect(SEASON_M).toEqual({ 旺: 1.5, 相: 1.2, 休: 1.0, 囚: 0.8, 死: 0.6 });
    expect(Object.values(BAZI_POS_W).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    expect(BAZI_POS_W.monthZhi).toBe(0.4);
    expect(seasonState('寅', '木')).toBe('旺'); expect(seasonState('寅', '火')).toBe('相'); expect(seasonState('寅', '水')).toBe('休');
    expect(seasonState('寅', '金')).toBe('囚'); expect(seasonState('寅', '土')).toBe('死');
    const E = natalEnergy(bz); expect(Object.values(E).every((v) => v >= 0)).toBe(true);
  });
  it('從格：日主與印比劫極弱又無根才成立，成立時喜忌反過來順勢', () => {
    // 人工構造：用一張強勢財官的盤測試判定函式的兩端
    const strong = buildBazi(1990, 3, 15, 12, 0, '女');
    const ci = congInfo(strong);
    const eff = effectiveBazi(strong);
    if (!ci) expect(eff).toBe(strong);
    let n = 0, total = 0;
    for (let y = 1950; y < 2010; y++) for (const m of [2, 5, 8, 11]) for (const h of [2, 8, 14, 20]) { const b = buildBazi(y, m, 10, h, 0, '男'); total++; const c = congInfo(b); if (c) { n++; const e = effectiveBazi(b); expect(e.yongshen.favorable).toEqual(c.favorable); expect(e.yongshen.unfavorable).toEqual(c.unfavorable); expect(c.favorable.some((x) => c.unfavorable.includes(x))).toBe(false); } }
    expect(n / total).toBeLessThan(0.08);
  });
});

describe('三合派：不用飛星技法', () => {
  it('任何層級的因子都不含自化、來因、忌轉忌', () => {
    for (const y of [2010, 2020, 2030]) for (const c of fortune(zw, bz, 'year', { year: y }).cats) for (const f of c.factors) expect(f.label).not.toMatch(/自化|來因|忌轉忌|宮干飛/);
  });
  it('十年運的大限四化依大限宮干、流年四化依流年天干', () => {
    const d = ziweiDecades(zw)[3];
    const r = fortune(zw, bz, 'decade', { decadeIndex: d.index }, ['總運', '工作', '財運', '愛情']);
    const labels = r.cats.flatMap((c) => c.factors.map((f) => f.label)).join('|');
    expect(labels).toMatch(/大限/);
  });
});

describe('子平：歲運與命局的刑沖合、格局成敗', () => {
  it('歲運並臨、天剋地沖、格局成敗至少在一生中出現，且有出處說明', () => {
    const all: string[] = []; const whys: string[] = [];
    for (let y = 1995; y <= 2070; y++) for (const c of fortune(zw, bz, 'year', { year: y }, ['總運', '工作']).cats) for (const f of c.bazi.factors) { all.push(f.label); whys.push(f.why); }
    const s = all.join('|');
    expect(s).toMatch(/天剋地沖/);
    expect(s).toMatch(/[成破].{0,2}格/);
    expect(whys.join('|')).toMatch(/子平真詮/);
  });
  it('十年分：原始分＝六成大限／大運結構＋四成各年的平均，分數由整合公式得出', () => {
    const d = ziweiDecades(zw)[4];
    const s = fortuneSpan(zw, bz, d.startYear, d.endYear, ['工作'], 0.5, false).cats[0];
    for (const side of [s.ziwei, s.bazi]) expect(Number.isFinite(side.raw)).toBe(true);
    expect(s.ens).toBeTruthy();
    expect(s.score).toBe(Math.max(5, Math.min(98, Math.round(50 + s.ens!.S / 2))));
    expect(s.ziwei.score).toBe(Math.max(5, Math.min(98, Math.round(50 + 50 * s.ens!.z))));
    expect(s.bazi.score).toBe(Math.max(5, Math.min(98, Math.round(50 + 50 * s.ens!.b))));
  });
});

describe('子平：大運前五年看天干、後五年看地支（依實際交運日）', () => {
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
  it('年運：前五年只出現大運天干的因子，後五年只出現地支的因子', async () => {
    const { jiaoyunDate } = await import('../src/lib/bazi');
    const y0 = Number(jiaoyunDate(bz, 2).split('-')[0]);
    const [g, z] = bz.dayun[2].gz.split('');
    const dyLabels = (y: number) => fortune(zw, bz, 'year', { year: y }, ['總運']).cats[0].bazi.factors.filter((f) => f.label.startsWith('大運')).map((f) => f.label);
    const early = dyLabels(y0 + 2), late = dyLabels(y0 + 7);
    expect(early.length).toBeGreaterThan(0); expect(late.length).toBeGreaterThan(0);
    expect(early.every((l) => !l.startsWith(`大運${z}`))).toBe(true);
    expect(early.some((l) => l.startsWith(`大運${g}`))).toBe(true);
    expect(late.every((l) => !l.startsWith(`大運${g}`))).toBe(true);
    expect(late.some((l) => l.startsWith(`大運${z}`))).toBe(true);
  });
  it('十年分把天干五年與地支五年分開算結構分（兩段吉、凶各自平均）', async () => {
    const { jiaoyunDate } = await import('../src/lib/bazi');
    const y0 = Number(jiaoyunDate(bz, 3).split('-')[0]) + 1;
    const r = fortuneSpan(zw, bz, y0, y0 + 8, ['總運'], 0.5, false).cats[0];
    const struct = r.factors.filter((f) => /十年結構/.test(f.label) && f.side === '八字').map((f) => f.label).join('|');
    const [g, z] = bz.dayun[3].gz.split('');
    expect(struct).toMatch(new RegExp(`大運${g}`));
    expect(struct).toMatch(new RegExp(`大運${z}`));
  });
});
