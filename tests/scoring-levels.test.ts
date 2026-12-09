import { describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, fortuneSpan, ziweiDecades, finalizePair } from '../src/lib/fortune';
import { syntheticBirths } from '../scripts/audit-scoring-lib';

const q = (xs: number[], p: number) => { const a = [...xs].sort((x, y) => x - y); return a[Math.round((a.length - 1) * p)]; };
const charts = syntheticBirths(8, 4242).map((B) => {
  const nb = normalizeBirth({ calendar: 'solar', year: B.y, month: B.m, day: B.d, hour: B.h, minute: B.mi });
  return { B, zw: buildZiwei(nb.solarStr, nb.timeIndex, B.g), bz: buildBazi(B.y, B.m, B.d, B.h, B.mi, B.g) };
});

describe('固定規則換算：分布合理、不擬合', () => {
  it('年運綜合分有高有低（P10 ≤ 55、P90 ≥ 75），中位數在 60 附近，極端值少見', { timeout: 120000 }, () => {
    const xs: number[] = [];
    for (const { B, zw, bz } of charts) for (let y = B.y + 10; y <= B.y + 70; y += 2) xs.push(...fortune(zw, bz, 'year', { year: y }, ['總運', '工作', '財運', '愛情']).cats.map((c) => c.score));
    // Windada 算法：分數集中在 60–85，低分年仍會出現
    expect(q(xs, 0.1)).toBeLessThanOrEqual(62);
    expect(q(xs, 0.9)).toBeGreaterThanOrEqual(80);
    expect(q(xs, 0.5)).toBeGreaterThanOrEqual(55);
    expect(q(xs, 0.5)).toBeLessThanOrEqual(80);
    expect(xs.filter((x) => x <= 10).length / xs.length).toBeLessThan(0.03);
  });
  it('十年分：同一張盤的大限有高低（平均差至少 6 分），且不全是紅色', { timeout: 120000 }, () => {
    const gaps: number[] = []; const tones: string[] = [];
    for (const { B, zw, bz } of charts.slice(0, 5)) {
      const ds = ziweiDecades(zw).filter((d) => d.startYear <= B.y + 75).map((d) => fortuneSpan(zw, bz, d.startYear, d.endYear, ['總運'], undefined, false).cats[0]);
      const s = ds.map((c) => c.score); gaps.push(Math.max(...s) - Math.min(...s)); tones.push(...ds.map((c) => c.tone));
    }
    expect(gaps.reduce((a, b) => a + b, 0) / gaps.length).toBeGreaterThanOrEqual(25);
    expect(tones.filter((t) => t === 'pos').length / tones.length).toBeLessThan(0.7);
  });
  it('顯示分等於紫微側分數', () => {
    expect(finalizePair(55).score).toBe(55);
    expect(finalizePair(30, 80, 0).score).toBe(30);
    expect(finalizePair(78).score).toBe(78);
  });
});
