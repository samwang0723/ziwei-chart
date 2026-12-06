import { describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, weekDays } from '../src/lib/fortune';

describe('運勢只看紫微', () => {
  it('顯示分等於紫微側分數，因子都是紫微', () => {
    const nb = normalizeBirth({ calendar: 'solar', year: 1990, month: 3, day: 15, hour: 12, minute: 0 });
    const zw = buildZiwei(nb.solarStr, nb.timeIndex, '女');
    const bz = buildBazi(1990, 3, 15, 12, 0, '女');
    const days = weekDays('2026-12-7');
    const rows = days.map((d) => fortune(zw, bz, 'day', { date: d.date }, ['總運', '工作', '健康']));
    for (const r of rows) for (const c of r.cats) {
      expect(c.score).toBe(c.ziwei.score);
      expect(c.factors.every((f) => (f.side ?? '紫微') === '紫微')).toBe(true);
    }
  });
});
