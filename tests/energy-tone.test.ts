import { describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { energyLabel, energyHeight, energyRatio, energyClass, fortune, lunarMonthDays, type CatKey } from '../src/lib/fortune';
import { monthAxisLabels } from '../src/ui/MonthEnergyChart';

function chart(y: number, m: number, d: number, h: number, mi: number, g: '男' | '女') {
  const nb = normalizeBirth({ calendar: 'solar', year: y, month: m, day: d, hour: h, minute: mi });
  return { zw: buildZiwei(nb.solarStr, nb.timeIndex, g), bz: buildBazi(y, m, d, h, mi, g) };
}

describe('能量正／負／混合分類', () => {
  it('明顯偏正為紅、明顯偏負為青，4:6 到 6:4 才是黃', () => {
    expect(energyLabel(8, 1).tone).toBe('pos');
    expect(energyLabel(8, 1).label).toBe('暴強');
    expect(energyLabel(6, 1).tone).toBe('pos');
    expect(energyLabel(1, 6).tone).toBe('neg');
    expect(energyLabel(1, 6).label).toBe('強');
    expect(energyLabel(5, 5).tone).toBe('mix');
    expect(energyLabel(4, 6).tone).toBe('mix');
    expect(energyLabel(6, 4).tone).toBe('mix');
    expect(energyLabel(7, 3).tone).toBe('pos');
    expect(energyLabel(3, 7).tone).toBe('neg');
  });

  it('顯示比例 7:3 以上絕不是黃，不論分數高低', () => {
    const cases: [number, number, number?][] = [
      [7, 3], [8, 2], [9, 1], [10, 0], [3, 7], [2, 8], [1, 9], [0, 10],
      [7, 3, 55], [9, 1, 50], [8, 2, 45], [7, 3, 40], [2, 8, 60], [3, 7, 70], [9, 1, 30],
    ];
    for (const [p, n, s] of cases) {
      const c = energyClass(p, n, s);
      const parts = c.ratio.split(':').map(Number);
      expect(Math.max(parts[0], parts[1])).toBeGreaterThanOrEqual(7);
      expect(c.tone, `${p}:${n} score=${s} ratio=${c.ratio}`).not.toBe('mix');
    }
    expect(energyRatio(7, 3)).toBe('7:3');
    expect(energyRatio(0, 0)).toBe('5:5');
  });

  it('同一視圖裡紅柱高於黃、黃高於青；同色內標籤與柱高同向', () => {
    const cases: [number, number, number?][] = [
      [8, 0, 90], [9, 0, 85], [6, 1, 74], [7, 3, 68], [5, 1, 70], [3, 0, 64], [2, 0, 60],
      [5, 5, 55], [4, 6, 52], [6, 4, 58], [0.2, 0.2, 50],
      [0, 8, 20], [1, 8, 25], [0, 6, 30], [1, 5, 35], [0, 3, 40], [3, 7, 32], [1, 9, 18],
    ];
    const rows = cases.map(([p, n, s]) => energyClass(p, n, s));
    const pos = rows.filter((r) => r.tone === 'pos');
    const mix = rows.filter((r) => r.tone === 'mix');
    const neg = rows.filter((r) => r.tone === 'neg');
    expect(Math.min(...pos.map((r) => r.height))).toBeGreaterThan(Math.max(...mix.map((r) => r.height)));
    expect(Math.min(...mix.map((r) => r.height))).toBeGreaterThan(Math.max(...neg.map((r) => r.height)));
    const rank = (lab: string) => lab === '暴強' ? 4 : lab === '強' ? 3 : lab === '次強' ? 2 : lab === '平' ? 1 : 0;
    for (const a of pos) for (const b of pos) {
      if (rank(a.label) > rank(b.label)) expect(a.height, `正 ${a.label}:${a.height} vs ${b.label}:${b.height}`).toBeGreaterThan(b.height);
    }
    for (const a of neg) for (const b of neg) {
      if (rank(a.label) > rank(b.label)) expect(a.height, `負 ${a.label}:${a.height} vs ${b.label}:${b.height}`).toBeLessThan(b.height);
    }
    expect(energyClass(8, 0, 90).height).toBeGreaterThanOrEqual(97);
    expect(energyClass(0, 9, 18).label).toBe('暴強');
    expect(energyClass(0, 9, 18).height).toBeLessThanOrEqual(20);
    expect(energyHeight(8, 0, 'pos', 90)).toBeGreaterThan(60);
  });

  it('月運橫軸只標月初、月末與大約每週一天', () => {
    expect(monthAxisLabels(30)).toEqual([0, 7, 14, 21, 29]);
    expect(monthAxisLabels(29)).toEqual([0, 7, 14, 21, 28]);
    expect(monthAxisLabels(1)).toEqual([0]);
  });

  it('典型月份裡紅、青、黃都有合理比例，且顏色與分數方向相符', () => {
    const people = [
      chart(1983, 7, 23, 8, 30, '男'),
      chart(1968, 2, 29, 4, 30, '男'),
      chart(1975, 4, 1, 9, 0, '男'),
      chart(1988, 1, 8, 11, 11, '男'),
      chart(1992, 2, 14, 20, 20, '男'),
      chart(1999, 8, 8, 8, 8, '女'),
      chart(2005, 4, 22, 19, 15, '男'),
      chart(2011, 11, 30, 2, 45, '女'),
    ];
    const cats: CatKey[] = ['總運', '工作', '財運', '愛情', '健康'];
    const days = lunarMonthDays(2026, 10);
    const counts = { pos: 0, neg: 0, mix: 0 };
    let disagree = 0;
    let n = 0;
    for (const { zw, bz } of people) {
      for (const d of days) {
        const r = fortune(zw, bz, 'day', { date: d.date }, cats);
        for (const c of r.cats) {
          counts[c.tone]++;
          n++;
          if (c.tone === 'pos' && c.score < 45) disagree++;
          if (c.tone === 'neg' && c.score > 55) disagree++;
        }
      }
    }
    const pct = (k: keyof typeof counts) => counts[k] / n;
    expect(n).toBeGreaterThan(200);
    expect(pct('pos')).toBeGreaterThanOrEqual(0.22);
    expect(pct('pos')).toBeLessThanOrEqual(0.7);
    expect(pct('neg')).toBeGreaterThanOrEqual(0.12);
    expect(pct('neg')).toBeLessThanOrEqual(0.45);
    expect(pct('mix')).toBeGreaterThanOrEqual(0.05);
    expect(pct('mix')).toBeLessThanOrEqual(0.45);
    expect(disagree / n).toBeLessThan(0.08);
  }, 15000);
});
