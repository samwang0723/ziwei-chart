import { describe, it, expect } from 'vitest';
import { buildZiwei, horoscope, sanfang } from '../src/lib/ziwei';
import { sanfangFocus } from '../src/lib/sanfangFocus';
import type { Sel, Layers } from '../src/ui/ChartView';

// 命主：1983-07-23 08:30 男（辰時 = timeIndex 4）
const c = buildZiwei('1983-7-23', 4, '男');
const h2027 = horoscope(c, '2027-7-1');
const all: Layers = { decadal: true, yearly: true, monthly: true };
const branches = (i: number) => sanfang(i).map((k) => c.palaces[k].branch).sort((a, b) => '子丑寅卯辰巳午未申酉戌亥'.indexOf(a) - '子丑寅卯辰巳午未申酉戌亥'.indexOf(b)).join('');
const sel = (o: Partial<Sel>): Sel => ({ decade: 9, year: null, month: null, day: null, ...o });

describe('三方四正虛線的起點', () => {
  it('本命命宮在卯', () => {
    expect(c.palaces[c.soulIndex].branch).toBe('卯');
  });
  it('2027 流年（沒選流月）：流年命宮 未，連到 未卯亥丑', () => {
    const f = sanfangFocus(c, h2027, sel({ year: 2027 }), all, null);
    expect(f.kind).toBe('流年');
    expect(c.palaces[f.index].branch).toBe('未');
    expect(branches(f.index)).toBe('丑卯未亥');
  });
  it('2027 年預設帶流月時：照順序以流月命宮為準', () => {
    const f = sanfangFocus(c, h2027, sel({ year: 2027, month: 5 }), all, null);
    expect(f.kind).toBe('流月');
    expect(f.index).toBe(h2027.monthly.palaceNames.indexOf('命宮'));
  });
  it('選了流日：以流日命宮為準', () => {
    const f = sanfangFocus(c, h2027, sel({ year: 2027, month: 5, day: 3 }), all, null);
    expect(f.kind).toBe('流日');
    expect(f.index).toBe(h2027.daily.palaceNames.indexOf('命宮'));
  });
  it('大限-only（沒選流年）：大限 癸亥，大限命在亥', () => {
    const f = sanfangFocus(c, h2027, sel({}), all, null);
    expect(f.kind).toBe('大限');
    expect(h2027.decadal.stem + h2027.decadal.branch).toBe('癸亥');
    expect(c.palaces[f.index].branch).toBe('亥');
  });
  it('點選宮位優先於一切', () => {
    const f = sanfangFocus(c, h2027, sel({ year: 2027, month: 5, day: 3 }), all, 3);
    expect(f).toEqual({ index: 3, kind: '點選' });
  });
  it('沒有運限資料，或所有運限層都關掉：回到本命命宮', () => {
    expect(sanfangFocus(c, null, sel({}), all, null)).toEqual({ index: c.soulIndex, kind: '本命' });
    expect(sanfangFocus(c, h2027, sel({ year: 2027 }), { decadal: false, yearly: false, monthly: false }, null).kind).toBe('本命');
  });
  it('流年層關掉、大限層開著：用大限命宮', () => {
    const f = sanfangFocus(c, h2027, sel({ year: 2027 }), { decadal: true, yearly: false, monthly: true }, null);
    expect(f.kind).toBe('大限');
    expect(c.palaces[f.index].branch).toBe('亥');
  });
});
