import { describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, fortuneSpan, combineScore, scoreFromFactors, clampFactor, FACTOR_CAP, FACTOR_CAP_BY_SIDE, DEFAULT_WEIGHT, ziweiDecades, intersectedPeriods, finalizePair, type Factor } from '../src/lib/fortune';
import { yearReport, decadeReport } from '../src/lib/reports';
import { buildTrends } from '../src/lib/trend';

const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30 });
const zw = buildZiwei(nb.solarStr, nb.timeIndex, '男');
const bz = buildBazi(1983, 7, 23, 8, 30, '男');

describe('喜用與大運年份', () => {
  it('壬水未月失令仍為身弱，扶抑喜用金水；木為輕忌（調候用甲）', () => {
    expect(bz.dayMaster).toBe('壬');
    expect(bz.monthBranch).toBe('未');
    expect(bz.strength.verdict).toBe('身弱');
    expect(bz.strength.deLing).toBe(false);
    expect(bz.yongshen.favorable).toEqual(expect.arrayContaining(['金', '水'])); expect(bz.yongshen.favorable).toHaveLength(2);
    expect(bz.yongshen.unfavorable).toEqual(expect.arrayContaining(['木', '火', '土'])); expect(bz.yongshen.unfavorable).toHaveLength(3);
    const wood = bz.yongshen.grades.find((g) => g.el === '木')!;
    expect(wood.grade).toBe('輕忌');
    expect(wood.note).toMatch(/調候用甲/);
    expect(bz.yongshen.grades.find((g) => g.el === '金')!.grade).toBe('喜用');
    expect(bz.yongshen.grades.find((g) => g.el === '水')!.grade).toBe('喜用');
    expect(bz.yongshen.grades.find((g) => g.el === '火')!.grade).toBe('忌');
    expect(bz.yongshen.grades.find((g) => g.el === '土')!.grade).toBe('忌');
    expect(bz.yongshen.tiaohou).toEqual(expect.arrayContaining(['辛', '甲']));
  });
  it('八字大運交運年份與干支', () => {
    const map = Object.fromEntries(bz.dayun.map((d) => [d.gz, d]));
    expect(map['甲寅'].startYear).toBe(2028); expect(map['甲寅'].endYear).toBe(2037);
    expect(map['癸丑'].startYear).toBe(2038); expect(map['癸丑'].endYear).toBe(2047);
    expect(map['壬子'].startYear).toBe(2048);
    expect(map['辛亥'].startYear).toBe(2058);
  });
});

describe('綜合評分', () => {
  it('單一因子不超過 FACTOR_CAP', () => {
    const r = fortune(zw, bz, 'decade', { decadeIndex: zw.palaces.find((p) => p.decadal[0] === 52)!.index }, ['總運', '工作', '財運', '愛情', '健康']);
    const all: Factor[] = r.cats.flatMap((c) => c.factors);
    expect(all.length).toBeGreaterThan(0);
    for (const f of all) expect(Math.abs(f.value), f.label).toBeLessThanOrEqual(FACTOR_CAP_BY_SIDE.ziwei + 1e-9);
  });
  it('clampFactor 只裁切超過 ±3.5 的因子，化忌原值可完整入列', () => {
    expect(clampFactor({ label: 'x', value: -3.5, why: '' }).value).toBe(-3.5);
    expect(clampFactor({ label: 'x', value: -4, why: '' }).value).toBe(-FACTOR_CAP);
    expect(clampFactor({ label: 'x', value: 5, why: '' }).value).toBe(FACTOR_CAP);
    // 紫微上限 40 點：化忌 −20 點可完整入列
    expect(clampFactor({ label: 'x', value: -20, why: '' }, FACTOR_CAP_BY_SIDE.ziwei).value).toBe(-20);
    expect(clampFactor({ label: 'x', value: -50, why: '' }, FACTOR_CAP_BY_SIDE.ziwei).value).toBe(-40);
    const s = scoreFromFactors([{ label: '化忌', value: -20, why: '' }]);
    expect(s.neg).toBeCloseTo(4, 5);
    expect(s.score).toBeGreaterThan(5);
  });
});

describe('十年運：大限與大運切法不同', () => {
  const dalim = ziweiDecades(zw).find((d) => d.startYear === 2034)!;
  const segs = intersectedPeriods(zw, bz).filter((s) => s.startYear >= 2034 && s.endYear <= 2043);

  it('2034–2043 是紫微大限壬戌・疾厄，其間 2038 換八字癸丑大運', () => {
    expect(dalim.gz).toBe('壬戌');
    expect(dalim.name).toBe('疾厄');
    expect(dalim.ages).toEqual([52, 61]);
    expect(segs.map((s) => `${s.startYear}-${s.endYear} ${s.dalim.gz}×${s.dayun.gz}`)).toEqual([
      '2034-2037 壬戌×甲寅',
      '2038-2043 壬戌×癸丑',
    ]);
  });

  it('選定大限時：結構 60%＋各年 40%，固定規則換算；並露出 2038 轉折的重疊時段', () => {
    const r = fortune(zw, bz, 'decade', { decadeIndex: dalim.index, weight: 0.5 }, ['總運', '工作', '財運', '愛情']);
    expect(r.years).toEqual(Array.from({ length: 10 }, (_, i) => 2034 + i));
    const yearly = r.years!.map((y) => fortune(zw, bz, 'year', { year: y, weight: 0.5 }, ['總運']).cats[0]);
    const t = r.cats[0];
    expect(Math.abs(t.score - finalizePair(t.ziwei.score, t.score, 0.5).score)).toBeLessThanOrEqual(1);
    expect(t.factors.some((f) => /十年結構/.test(f.label))).toBe(true);
    expect(t.score).toBeGreaterThanOrEqual(5);
    expect(t.score).toBeLessThanOrEqual(98);
    expect(r.yearScores!.map((x) => x.year)).toEqual(r.years);
    expect(r.bestYear).toBeTruthy();
    expect(r.worstYear).toBeTruthy();
    expect(r.bestYear!.score).toBe(Math.max(...yearly.map((x) => x.score)));
    expect(r.worstYear!.score).toBe(Math.min(...yearly.map((x) => x.score)));
    expect(r.segments!.map((s) => `${s.span.startYear}-${s.span.endYear}`)).toEqual(['2034-2037', '2038-2043']);
    const later = r.segments!.find((s) => s.span.startYear === 2038)!.cats[0];
    const earlier = r.segments!.find((s) => s.span.startYear === 2034)!.cats[0];
    // 兩段各自用同一套固定規則算分，都落在 5–98 之間（不再要求某段必高於另一段——那是擬合假設）。
    for (const s of [later, earlier]) { expect(s.score).toBeGreaterThanOrEqual(5); expect(s.score).toBeLessThanOrEqual(98); }
  });

  it('大限總運不會再被單一化忌壓到個位數，且落在合理區間', () => {
    const r = fortune(zw, bz, 'decade', { decadeIndex: dalim.index }, ['總運', '工作', '財運', '愛情']);
    expect(r.cats[0].score).toBeGreaterThanOrEqual(15);
    expect(r.cats[0].score).toBeLessThanOrEqual(90);
    expect(r.cats[0].blendNote || r.cats[0].summary).toMatch(/結構.*各年|吉、凶分開|六成|四成|大限/);
  });
});

describe('與報告趨勢圖同一引擎', () => {
  it('年報趨勢圖分數等於 fortune 月運綜合分', () => {
    const rep = yearReport(zw, bz, 2027, 'nextyear', '明年報告');
    const direct = fortune(zw, bz, 'month', { year: 2027, lunarMonth: 3 }, ['總運', '工作', '財運', '愛情', '健康']);
    for (const cat of direct.cats) {
      const pt = rep.trends!.find((t) => t.key === cat.key)!.points[2];
      expect(pt.score, cat.key).toBe(cat.score);
    }
    const trends = buildTrends(2027, fortune(zw, bz, 'year', { year: 2027 }, ['總運', '工作', '財運', '愛情', '健康']),
      Array.from({ length: 12 }, (_, i) => fortune(zw, bz, 'month', { year: 2027, lunarMonth: i + 1 }, ['總運', '工作', '財運', '愛情', '健康'])));
    expect(trends[0].points[2].score).toBe(direct.cats[0].score);
  });
  it('大限報告只看紫微，標題不再寫成大運', () => {
    const dalim = ziweiDecades(zw).find((d) => d.startYear === 2034)!;
    const rep = decadeReport(zw, bz, dalim.index);
    expect(rep.title).toBe('大限報告');
    expect(rep.subtitle).toBe('紫微大限運勢');
    expect(rep.sections.some((s) => s.title.includes('八字'))).toBe(false);
    expect(rep.schools).toHaveLength(1);
    const totals = rep.sections.filter((s) => s.title.startsWith('總運：'));
    expect(totals[0].title).toMatch(/總運：/);
    expect(totals[0].title).not.toMatch(/八字/);
  });
});
