import { describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, viewCat, weekDays, energyClass } from '../src/lib/fortune';

function sam() {
  const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30 });
  return { zw: buildZiwei(nb.solarStr, nb.timeIndex, '男'), bz: buildBazi(1983, 7, 23, 8, 30, '男') };
}

describe('明細模式會改圖表資料', () => {
  it('只看單邊時直接用該邊校正分，且三模式週運柱狀資料互不相同', () => {
    const { zw, bz } = sam();
    const days = weekDays('2026-12-7');
    const rows = days.map((d) => fortune(zw, bz, 'day', { date: d.date }, ['總運', '工作', '健康']));
    const sample = rows[0].cats[0];
    expect(viewCat(sample, '紫微').score).toBe(sample.ziwei.score);
    expect(viewCat(sample, '八字').score).toBe(sample.bazi.score);
    expect(viewCat(sample, 'all').score).toBe(sample.score);
    expect(viewCat(sample, '八字').factors.every((f) => f.side === '八字')).toBe(true);
    expect(viewCat(sample, '紫微').factors.every((f) => f.side !== '八字')).toBe(true);

    const pack = (detail: 'all' | '紫微' | '八字') => rows.map((r) => r.cats.map((c) => {
      const v = viewCat(c, detail);
      const ev = energyClass(v.pos, v.neg, v.score, v.factors);
      return [c.key, v.score, v.tone, ev.label, ev.height].join(':');
    }).join('|'));
    const all = pack('all'), z = pack('紫微'), b = pack('八字');
    expect(z).not.toBe(all);
    expect(b).not.toBe(all);
    expect(z).not.toBe(b);
  });
});
