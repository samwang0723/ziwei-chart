import { describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { energyLabel, energyHeight, fortune, lunarMonthDays, type CatKey } from '../src/lib/fortune';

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

  it('顏色與分數方向一致：高分不當負、低分不當正', () => {
    expect(energyLabel(2, 5, 70).tone).not.toBe('neg');
    expect(energyLabel(5, 2, 30).tone).not.toBe('pos');
  });

  it('柱高依質量，負向也可以是長柱', () => {
    expect(energyHeight(1, 8, 'neg')).toBeGreaterThan(energyHeight(2, 1, 'pos'));
    expect(energyHeight(8, 0, 'pos')).toBeGreaterThan(60);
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
    expect(pct('pos')).toBeLessThanOrEqual(0.5);
    expect(pct('neg')).toBeGreaterThanOrEqual(0.18);
    expect(pct('neg')).toBeLessThanOrEqual(0.45);
    expect(pct('mix')).toBeGreaterThanOrEqual(0.18);
    expect(pct('mix')).toBeLessThanOrEqual(0.5);
    expect(disagree / n).toBeLessThan(0.08);
  });
});
