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
  it('能量標籤', () => { const lu = { label: '流日紫微化祿入命宮', value: 3, why: '化祿入', side: '紫微' as const }; const ji = { label: '流日天同化忌沖命宮', value: -2, why: '忌沖', side: '紫微' as const }; expect(energyLabel(9, 0, 90, [lu]).label).toBe('起伏大・偏吉'); expect(energyLabel(9, 0, 90, [lu]).tone).toBe('pos'); expect(energyLabel(5, 5).label).toBe('起伏大・吉凶參半'); expect(energyLabel(5, 5).tone).toBe('mix'); expect(energyLabel(4, 6).tone).toBe('mix'); expect(energyLabel(7, 3).tone).toBe('mix'); expect(energyLabel(0, 3, 30, [ji]).tone).toBe('neg'); expect(energyLabel(0, 3, 30, [ji]).label).toBe('起伏中・偏凶'); });
  it('四種範圍皆有 0-100 分數與因子', () => {
    for (const [k, o] of [['day', { date: '2026-12-5' }], ['month', { year: 2026, lunarMonth: 10 }], ['year', { year: 2026 }], ['decade', { decadeIndex: 9 }]] as any) {
      const r = fortune(zw, bz, k, o);
      expect(r.cats).toHaveLength(6);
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

import { plainFromFactors, plainFromPalace, plainFromBazi } from '../src/lib/plain';
import { analyzePalaceSchools } from '../src/lib/schools/ziwei';
import { analyzeBaziSchools } from '../src/lib/schools/bazi';
describe('白話分析', () => {
  const scary = /災禍|身亡|必死|一生不順|終身乞丐|破敗不可|✅|⚠️|💡/;
  it('每個運勢類別都產出非空白話，且不用表情符號或宿命字句', () => {
    const cases: [any, any, any][] = [
      ['day', { date: '2026-12-5' }, undefined],
      ['month', { year: 2026, lunarMonth: 10 }, undefined],
      ['year', { year: 2026 }, ['總運', '工作', '財運', '愛情', '健康', '人際', '出行', '父母', '子女']],
      ['decade', { decadeIndex: 9 }, ['總運', '工作', '財運', '愛情', '健康']],
    ];
    for (const [k, o, cats] of cases) {
      const r = fortune(zw, bz, k, o, cats as any);
      expect(r.cats.length).toBeGreaterThan(0);
      for (const c of r.cats) {
        expect(c.plain.good.length, c.key + ' good').toBeGreaterThan(8);
        expect(c.plain.caution.length, c.key + ' caution').toBeGreaterThan(8);
        expect(c.plain.advice.length, c.key + ' advice').toBeGreaterThan(8);
        const all = c.plain.good + c.plain.caution + c.plain.advice + c.plain.headline;
        expect(all).not.toMatch(scary);
      }
    }
  });
  it('今年／明年／大運報告有一句話總結、重點提醒，各類別有白話與命理依據', () => {
    const rs = [yearReport(zw, bz, 2026, 'thisyear', '今年報告'), yearReport(zw, bz, 2027, 'nextyear', '明年報告'), decadeReport(zw, bz, 9)];
    for (const r of rs) {
      expect(r.headline!.length).toBeGreaterThan(12);
      expect(r.reminders!.length).toBeGreaterThan(2);
      expect(r.remindTitle!.length).toBeGreaterThan(3);
      const scored = r.sections.filter((s) => s.plain && s.factors && s.factors.length);
      expect(scored.length).toBeGreaterThanOrEqual(4);
      for (const s of scored) {
        expect(s.plain!.good.length).toBeGreaterThan(8);
        expect(s.plain!.caution.length).toBeGreaterThan(8);
        expect(s.plain!.advice.length).toBeGreaterThan(8);
      }
    }
  });
  it('先天報告有白話總結；姻緣報告改用白話解讀（核心總覽＋四個章節）', () => {
    const r = natalReport(zw, bz);
    expect(r.headline!.length).toBeGreaterThan(8);
    expect(r.reminders!.length).toBeGreaterThan(1);
    expect(r.sections.some((s) => s.plain && s.plain.good.length > 8)).toBe(true);
    const m = marriageReport(zw, bz).reading!;
    expect(m.overview.length).toBeGreaterThanOrEqual(3);
    expect(m.sections.length).toBe(3);
    expect(m.years.length).toBe(2);
  });
  it('十二宮分析都有非空白話', () => {
    for (let i = 0; i < 12; i++) {
      const b = analyzePalaceSchools(zw, i);
      expect(b.plain!.good.length, 'palace ' + i).toBeGreaterThan(8);
      expect(b.plain!.caution.length).toBeGreaterThan(8);
      expect(b.plain!.advice.length).toBeGreaterThan(8);
    }
  });
  it('細盤運歲白話非空', () => {
    const p = plainFromBazi(bz, { dayunGz: '乙卯', yearGz: '丁未' });
    expect(p.good.length).toBeGreaterThan(8);
    expect(p.caution.length).toBeGreaterThan(8);
    expect(p.advice.length).toBeGreaterThan(8);
    expect(analyzeBaziSchools(bz, { dayunGz: '乙卯', yearGz: '丁未' }).plain!.good.length).toBeGreaterThan(8);
  });
  it('巨門化忌入官祿談到溝通、合約或把話寫下來', () => {
    const p = plainFromFactors([{ label: '流年巨門化忌入流官祿', value: -3.5, why: '流年天干丁使巨門化忌，正落流官祿。' }], '工作');
    expect(p.caution + p.advice).toMatch(/溝通|合約|寫下來|會議|閒話/);
    expect(plainFromPalace(zw, zw.soulIndex).good.length).toBeGreaterThan(8);
  });
});
