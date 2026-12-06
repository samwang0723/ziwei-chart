import { describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune } from '../src/lib/fortune';
import { plainFromFactors, type PlainTalk } from '../src/lib/plain';

function chart(y: number, m: number, d: number, h: number, g: '男' | '女') {
  const nb = normalizeBirth({ calendar: 'solar', year: y, month: m, day: d, hour: h, minute: 30 });
  return { zw: buildZiwei(nb.solarStr, nb.timeIndex, g), bz: buildBazi(y, m, d, h, 30, g) };
}

const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
const fallback = (s: string) => /沒有特別突出|沒有單獨的建議|守住既有|照常把本份|維持記帳|沒有明顯的警報|沒有被特別|維持在平常|維持平常|沒有特別耀眼|財務沒有特別|感情沒有被特別|體質沒有被特別|沒有被特別驅動/.test(s);

function assertGrounded(p: PlainTalk, where: string) {
  for (const [k, text] of [['good', p.good], ['caution', p.caution], ['advice', p.advice]] as const) {
    const ls = lines(text);
    expect(ls.length, `${where} ${k} 應有內容`).toBeGreaterThan(0);
    expect(ls.length, `${where} ${k} 最多 4 條（另加時機）`).toBeLessThanOrEqual(5);
    for (const line of ls) {
      if (fallback(line) || /這方面比較順|各月起伏不大|宜放慢腳步/.test(line)) continue;
      expect(line, `${where} ${k}：${line}`).toMatch(/：/);
      expect(line.split('：')[0].length, `${where} 依據太短：${line}`).toBeGreaterThan(3);
    }
  }
}

describe('運勢白話依命盤寫出具體依據', () => {
  const sam = chart(1983, 7, 23, 8, '男');
  const other = chart(1990, 2, 4, 23, '女');

  it('同一天的財運，兩張盤的白話不同，而且每句都寫出因子依據', () => {
    const a = fortune(sam.zw, sam.bz, 'day', { date: '2026-12-6' }, ['財運']).cats[0];
    const b = fortune(other.zw, other.bz, 'day', { date: '2026-12-6' }, ['財運']).cats[0];
    assertGrounded(a.plain!, '範例盤財運');
    assertGrounded(b.plain!, '對照盤財運');
    const pack = (p: PlainTalk) => [p.good, p.caution, p.advice].join('\n');
    expect(pack(a.plain!)).not.toBe(pack(b.plain!));
    expect(a.plain!.good + a.plain!.caution + a.plain!.advice).toMatch(/日[陀魁]|流月|流日|底盤|見財星|見食傷|見比劫/);
  });

  it('兩邊差比較大會寫出各邊最主要的因子', () => {
    // 取 2026 年 12 月裡兩邊分差最大的一天
    const days = Array.from({ length: 31 }, (_, i) => fortune(sam.zw, sam.bz, 'day', { date: `2026-12-${i + 1}` }, ['財運']).cats[0]);
    const a = days.reduce((m, x) => (Math.abs(x.ziwei.score - x.bazi.score) > Math.abs(m.ziwei.score - m.bazi.score) ? x : m));
    expect(Math.abs(a.ziwei.score - a.bazi.score), '十二月至少有一天兩邊分差超過 20').toBeGreaterThan(20);
    expect(a.diverge).toMatch(/兩邊差比較大/);
    expect(a.diverge).toMatch(/主要是「/);
    const topZ = a.factors.filter((f) => f.side === '紫微')[0];
    const topB = a.factors.filter((f) => f.side === '八字')[0];
    if (topZ) expect(a.diverge).toContain(topZ.label);
    if (topB) expect(a.diverge).toContain(topB.label);
  });

  it('年運工作若有化忌，白話會點出星曜、層級與宮位', () => {
    const r = fortune(sam.zw, sam.bz, 'year', { year: 2032 }, ['工作']).cats[0];
    assertGrounded(r.plain!, '2032 年工作');
    const all = [r.plain!.good, r.plain!.caution, r.plain!.advice].join('\n');
    if (r.factors.some((f) => /化忌/.test(f.label))) {
      expect(all).toMatch(/化忌/);
      expect(all).toMatch(/武曲|太陰|巨門|廉貞|貪狼|官祿|命宮/);
    }
  });

  it('沒有因子時才用籠統後備句', () => {
    const p = plainFromFactors([], '財運');
    expect(p.good).toMatch(/財務沒有特別|守住既有/);
    expect(p.good).not.toMatch(/：/);
  });
});
