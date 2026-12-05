import { describe, it, expect } from 'vitest';
import { normalizeBirth, hourToTimeIndex } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi, calcMingGong, zhongQiMonthZhi } from '../src/lib/bazi';
import L from 'lunar-javascript';
const { Solar } = L as any;
import { fortune, energyLabel, weekDays } from '../src/lib/fortune';
import { rectify } from '../src/lib/rectify';
import { analyzePalace } from '../src/lib/analysis/ziwei';
import { analyzeBazi } from '../src/lib/analysis/bazi';
import { detectPatterns } from '../src/kb/patterns';

const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30 });
const zw = buildZiwei(nb.solarStr, nb.timeIndex, '男');
const bz = buildBazi(1983, 7, 23, 8, 30, '男');

describe('時辰', () => {
  it('早子／晚子', () => { expect(hourToTimeIndex(0)).toBe(0); expect(hourToTimeIndex(23)).toBe(12); expect(hourToTimeIndex(8)).toBe(4); expect(hourToTimeIndex(1)).toBe(1); });
  it('閏月輸入', () => { const n = normalizeBirth({ calendar: 'lunar', year: 2020, month: 4, day: 10, isLeap: true, hour: 12, minute: 0 }); expect(n.solarStr).toBe('2020-6-1'); });
});
describe('分析引擎', () => {
  it('命宮分析含主星、格局、引文', () => {
    const s = analyzePalace(zw, zw.soulIndex);
    expect(s.map((x) => x.title)).toContain('格局');
    const all = JSON.stringify(s);
    expect(all).toContain('天同');
    expect(all).toContain('機月同梁');
    expect(all).toContain('紫微斗數全書');
  });
  it('每個宮位都能產生分析', () => { for (let i = 0; i < 12; i++) expect(analyzePalace(zw, i).length).toBeGreaterThan(4); });
  it('八字分析含滴天髓、子平真詮、窮通寶鑑', () => {
    const all = JSON.stringify(analyzeBazi(bz, { dayunGz: '乙卯', yearGz: '丙午' }));
    for (const k of ['滴天髓闡微', '子平真詮', '窮通寶鑑', '三命通會']) expect(all).toContain(k);
  });
  it('格局偵測不拋錯', () => { for (let i = 0; i < 12; i++) expect(Array.isArray(detectPatterns(zw, i))).toBe(true); });
});
describe('運勢評分', () => {
  it('能量標籤', () => { expect(energyLabel(9, 0).label).toBe('暴強'); expect(energyLabel(3, 7).label).toBe('3:7'); expect(energyLabel(0, 3).tone).toBe('neg'); });
  it('四種範圍皆有 0-100 分數與因子', () => {
    for (const [k, o] of [['day', { date: '2026-12-5' }], ['month', { year: 2026, lunarMonth: 10 }], ['year', { year: 2026 }], ['decade', { decadeIndex: 9 }]] as any) {
      const r = fortune(zw, bz, k, o);
      expect(r.cats).toHaveLength(4);
      for (const c of r.cats) { expect(c.score).toBeGreaterThanOrEqual(0); expect(c.score).toBeLessThanOrEqual(100); expect(c.factors.length).toBeGreaterThan(0); }
    }
  });
  it('2026 年運範圍 2026.2.17-2027.2.5', () => expect(fortune(zw, bz, 'year', { year: 2026 }).range).toBe('2026.2.17-2027.2.5'));
  it('農曆十月 = 11.9-12.8', () => expect(fortune(zw, bz, 'month', { year: 2026, lunarMonth: 10 }).range).toBe('11.9-12.8'));
  it('週一到週日', () => { const w = weekDays('2026-12-5'); expect(w[0].md).toBe('11.30'); expect(w[6].md).toBe('12.6'); });
});
describe('定盤', () => {
  it('產生 5 個候選並計分', () => {
    const c = rectify(nb.solarStr, nb.timeIndex, '男', [{ id: 'a', date: '2015-6-1', category: '婚姻' }, { id: 'b', date: '2020-3-1', category: '離職' }]);
    expect(c).toHaveLength(5);
    expect(c[2].label).toContain('辰');
    for (const x of c) { expect(x.events).toHaveLength(2); expect(x.consistency).toBeGreaterThanOrEqual(0); }
  });
});
import { natalReport, yearReport, decadeReport, marriageReport } from '../src/lib/reports';
describe('報告', () => {
  it('四類報告皆可產生', () => {
    const rs = [natalReport(zw, bz), yearReport(zw, bz, 2026, 'thisyear', '今年報告'), yearReport(zw, bz, 2027, 'nextyear', '明年報告'), decadeReport(zw, bz, 9), marriageReport(zw, bz)];
    for (const r of rs) { expect(r.sections.length).toBeGreaterThan(3); expect(JSON.stringify(r)).toContain('紫微斗數全書'); }
  });
});

describe('中氣命宮', () => {
  const qiZhi = (y: number, m: number, d: number, h: number, mi: number) => zhongQiMonthZhi(Solar.fromYmdHms(y, m, d, h, mi, 0).getLunar());
  it('1983-07-23 08:30 尚未交大暑，中氣月為未', () => expect(qiZhi(1983, 7, 23, 8, 30)).toBe('未'));
  it('1983-07-23 18:05 已交大暑，中氣月為申', () => expect(qiZhi(1983, 7, 23, 18, 5)).toBe('申'));
  it('午月辰時五虎遁為己未，未月辰時為戊午，申月辰時為丁巳', () => {
    expect(calcMingGong('癸', '午', '辰')).toBe('己未');
    expect(calcMingGong('癸', '未', '辰')).toBe('戊午');
    expect(calcMingGong('癸', '申', '辰')).toBe('丁巳');
  });
  it('1983-07-23 08:30 節氣與中氣命宮皆戊午', () => {
    const b = buildBazi(1983, 7, 23, 8, 30, '男');
    expect(b.mingGongJie).toBe('戊午');
    expect(b.mingGongZhongQi).toBe('戊午');
  });
  it('1983-07-24 08:30（大暑後、立秋前、仍辰時）：節氣命宮戊午，中氣丁巳', () => {
    const next = buildBazi(1983, 7, 24, 8, 30, '男');
    expect(next.mingGong).toBe('戊午');
    expect(next.mingGongZhongQi).toBe('丁巳');
  });
});
