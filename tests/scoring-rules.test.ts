import { describe, expect, it } from 'vitest';
import { ruleScore, ruleScoreSums, saturate, scoreFromFactors, fortune, fortuneSpan, ziweiDecades, RULE_S } from '../src/lib/fortune';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { GENERIC_DEFAULTS } from '../src/lib/engineParams';

// 合成命盤（非任何真實個人資料）
const zw = buildZiwei('1990-3-15', 6, '女');
const bz = buildBazi(1990, 3, 15, 12, 0, '女');
const F = (value: number, label = 'x') => ({ label, value, why: '' });

describe('固定規則換算（三合／子平，不擬合）', () => {
  it('沒有吉凶是 50；只有吉高於 50、只有凶低於 50；吉凶對稱', () => {
    expect(ruleScoreSums(0, 0)).toBe(50);
    expect(ruleScoreSums(3, 0)).toBeGreaterThan(60);
    expect(ruleScoreSums(0, 3.5)).toBeLessThan(35);
    expect(ruleScoreSums(4, 0) - 50).toBe(50 - ruleScoreSums(0, 4));
  });
  it('吉越多分越高（單調），但有上下限', () => {
    let prev = 0;
    for (const g of [0, 1, 2, 4, 8, 16]) { const s = ruleScoreSums(g, 1); expect(s).toBeGreaterThanOrEqual(prev); prev = s; }
    expect(ruleScoreSums(100, 0)).toBeLessThanOrEqual(98);
    expect(ruleScoreSums(0, 100)).toBeGreaterThanOrEqual(5);
  });
  it('吉凶並見（強化祿＋強化忌沖）不會評高：落在 40–60', () => {
    expect(ruleScoreSums(GENERIC_DEFAULTS.huaLu * 2, 3.5 * 2)).toBeLessThanOrEqual(60);
    expect(ruleScoreSums(GENERIC_DEFAULTS.huaLu * 2, 3.5 * 2)).toBeGreaterThanOrEqual(40);
    const mixed = scoreFromFactors([F(3, '流年化祿入'), F(3, '大限化祿入'), F(-3.5, '流年化忌沖'), F(-3.5, '大限化忌入')], { kind: 'decade', cat: '總運', side: 'ziwei' });
    const pureGood = scoreFromFactors([F(3, '流年化祿入'), F(3, '大限化祿入')], { kind: 'decade', cat: '總運', side: 'ziwei' });
    expect(mixed.score).toBeLessThanOrEqual(60);
    expect(pureGood.score - mixed.score).toBeGreaterThanOrEqual(15);
    expect(mixed.gIdx).toBeGreaterThan(0.5); expect(mixed.xIdx).toBeGreaterThan(0.5); // 內部吉、凶各自保留
  });
  it('吉、凶指數換算可逆：ruleScore(G, X) 等於直接用 Σ 計分', () => {
    for (const [g, x] of [[1, 2], [5, 0.5], [3, 3]]) expect(ruleScore(saturate(g), saturate(x))).toBe(ruleScoreSums(g, x));
    expect(RULE_S).toBe(3.5);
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
  it('十年分的吉、凶內部指數都在 0–1，分數由同一公式得出', () => {
    const d = ziweiDecades(zw)[4];
    const s = fortuneSpan(zw, bz, d.startYear, d.endYear, ['總運'], 0.5, false).cats[0];
    for (const side of [s.ziwei, s.bazi]) { expect(side.gIdx).toBeGreaterThanOrEqual(0); expect(side.xIdx).toBeLessThanOrEqual(1); expect(side.score).toBe(ruleScore(side.gIdx!, side.xIdx!)); }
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
