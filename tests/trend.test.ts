import { describe, it, expect } from 'vitest';
import L from 'lunar-javascript';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune } from '../src/lib/fortune';
import { yearReport } from '../src/lib/reports';
import { lunarMonthRange, jieqiMonthOf, buildTrends, leapMonthOf, MONTH_LABEL } from '../src/lib/trend';
const { Lunar, Solar } = L as any;

const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30 });
const zw = buildZiwei(nb.solarStr, nb.timeIndex, '男');
const bz = buildBazi(1983, 7, 23, 8, 30, '男');
const ymdStr = (x: { y: number; m: number; d: number }) => `${x.y}-${x.m}-${x.d}`;

describe('走勢：月份日期範圍', () => {
  it('2027 農曆三月 = 公曆 4/7–5/5（與 lunar-javascript 一致）', () => {
    const r = lunarMonthRange(2027, 3);
    expect(r.text).toBe('公曆2027年4月7日-2027年5月5日');
  });
  for (const year of [2025, 2026, 2027, 2028]) it(`${year} 年每個農曆月的起訖逐日吻合，且相鄰月份無縫相接`, () => {
    let prevEnd: any = null;
    for (let m = 1; m <= 12; m++) {
      const r = lunarMonthRange(year, m);
      const first = Lunar.fromYmd(year, m, 1).getSolar();
      expect(ymdStr(r.start)).toBe(`${first.getYear()}-${first.getMonth()}-${first.getDay()}`);
      // 起日的農曆是初一、迄日的下一天不再是同一個農曆月
      const sl = Solar.fromYmd(r.start.y, r.start.m, r.start.d).getLunar();
      expect(sl.getDay()).toBe(1); expect(Math.abs(sl.getMonth())).toBe(m);
      const el = Solar.fromYmd(r.end.y, r.end.m, r.end.d).getLunar();
      expect(Math.abs(el.getMonth())).toBe(m);
      const after = Solar.fromYmd(r.end.y, r.end.m, r.end.d).next(1).getLunar();
      expect(after.getDay()).toBe(1);
      if (prevEnd) {
        const gap = Solar.fromYmd(prevEnd.y, prevEnd.m, prevEnd.d).next(1);
        // 相鄰：下一天就是下個月初一；若隔了閏月，下一天必為「閏月初一」
        if (gap.toYmd() !== Solar.fromYmd(r.start.y, r.start.m, r.start.d).toYmd()) { expect(gap.getLunar().getMonth()).toBeLessThan(0); expect(leapMonthOf(year)).toBe(m - 1); }
      }
      prevEnd = r.end;
    }
  });
  it('節氣月界線：起迄日正好是該節氣當天（lunar-javascript），前一天不是，且月柱相符', () => {
    const name = (j: string) => j.replace('驚蟄', '惊蛰').replace('芒種', '芒种').replace('臘', '腊');
    for (const year of [2026, 2027, 2028]) for (let m = 1; m <= 12; m++) {
      const j = jieqiMonthOf(year, m);
      for (const edge of [j.from, j.to]) {
        const d = Solar.fromYmd(edge.date.y, edge.date.m, edge.date.d);
        expect(d.getLunar().getJieQi(), `${year}-${m} ${edge.name}`).toBe(name(edge.name));
        expect(d.next(-1).getLunar().getJieQi()).not.toBe(name(edge.name));
      }
      // 起迄之間不含其他「節」（只有該月的節→下一個節）
      const mid = Lunar.fromYmd(year, m, 15).getSolar();
      const s = Solar.fromYmd(j.from.date.y, j.from.date.m, j.from.date.d), e = Solar.fromYmd(j.to.date.y, j.to.date.m, j.to.date.d);
      expect(s.subtract(mid)).toBeLessThanOrEqual(0); expect(e.subtract(mid)).toBeGreaterThan(0);
      expect(j.gz).toBe(String(Lunar.fromYmd(year, m, 15).getMonthInGanZhi()));
    }
  });
});

describe('走勢：分數來自運勢引擎', () => {
  const year = 2027;
  const catKeys = ['總運', '工作', '財運', '愛情', '健康'] as any; // 只取五類時，走勢只列這五類
  const trends = buildTrends(year, fortune(zw, bz, 'year', { year }, catKeys), Array.from({ length: 12 }, (_, i) => fortune(zw, bz, 'month', { year, lunarMonth: i + 1 }, catKeys)));
  it('五個分類、各 12 個月、數值落在 0–12 且與流月分數一致', () => {
    expect(trends.map((t) => t.key)).toEqual(['總運', '工作', '財運', '愛情', '健康']);
    for (const t of trends) {
      expect(t.points).toHaveLength(12);
      t.points.forEach((p, i) => {
        const r = fortune(zw, bz, 'month', { year, lunarMonth: i + 1 }, [t.key]).cats[0];
        expect(p.score).toBe(r.score);
        expect(p.v).toBeGreaterThanOrEqual(0); expect(p.v).toBeLessThanOrEqual(12);
        expect(p.v).toBeCloseTo(p.score * 0.12, 1);
        expect(p.label).toBe(MONTH_LABEL[i]);
      });
    }
  });
  it('最佳／最差月份各 2 個，且確實是最高／最低分', () => {
    for (const t of trends) {
      const sc = t.points.map((p) => p.score).sort((a, b) => b - a);
      expect(t.best.map((b) => b.score).sort((a, b) => b - a)).toEqual(sc.slice(0, 2));
      expect(t.worst.map((b) => b.score).sort((a, b) => a - b)).toEqual(sc.slice(-2).reverse());
      for (const n of [...t.best, ...t.worst]) { expect(n.head).toMatch(/^農曆.月（公曆\d{4}年\d+月\d+日-\d{4}年\d+月\d+日）$/); expect(n.text.length).toBeGreaterThan(20); }
    }
  });
  it('愛情分有另一半／沒有另一半兩種建議；摘要四段與能量標題齊全', () => {
    const love = trends.find((t) => t.key === '愛情')!;
    expect(love.love!.best.partner.length).toBeGreaterThan(20); expect(love.love!.best.single.length).toBeGreaterThan(20);
    expect(love.love!.worst.partner.length).toBeGreaterThan(20); expect(love.love!.worst.single.length).toBeGreaterThan(20);
    for (const t of trends) {
      expect(t.energy.head).toMatch(/^(正能量|負能量) (偏弱|中強|強|極強)$|^平衡/);
      for (const k of ['fortune', 'trouble', 'doGood', 'avoid'] as const) expect(t.summary[k].length).toBeGreaterThan(10);
    }
  });
  it('今年／明年報告都帶走勢，且與運勢頁同分', () => {
    for (const y of [2026, 2027]) {
      const rep = yearReport(zw, bz, y, 'x', 't');
      expect(rep.trends).toHaveLength(6);
      const direct = fortune(zw, bz, 'month', { year: y, lunarMonth: 5 }, ['財運']).cats[0].score;
      expect(rep.trends!.find((t) => t.key === '財運')!.points[4].score).toBe(direct);
    }
  });
});
