import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, fortuneSpan } from '../src/lib/fortune';
const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30 });
const zw = buildZiwei(nb.solarStr, nb.timeIndex, '男');
const bz = buildBazi(1983, 7, 23, 8, 30, '男');
const CATS = ['總運', '工作', '財運', '愛情'] as const;
it('dump', () => {
  const out: any = {};
  for (const [a, b] of [[2024, 2033], [2034, 2043]]) {
    const r = fortuneSpan(zw, bz, a, b, [...CATS], 0.5, true);
    const w = r.cats.find((c) => c.key === '工作')!;
    const t = r.cats.find((c) => c.key === '總運')!;
    out[`${a}-${b}`] = {
      總運: [t.score, t.ziwei.score, t.bazi.score], 工作: [w.score, w.ziwei.score, w.bazi.score],
      factors: w.factors.slice(0, 14).map((f) => `${f.value.toFixed(2)} ${f.label}`),
      years: Array.from({ length: b - a + 1 }, (_, i) => { const y = fortune(zw, bz, 'year', { year: a + i }, [...CATS]); const x = y.cats.find((c) => c.key === '工作')!; return { y: a + i, 工作: x.score, z: x.ziwei.score, b: x.bazi.score, ji: x.factors.filter((f) => /化忌/.test(f.label)).map((f) => `${f.value.toFixed(2)} ${f.label}`) }; }),
    };
  }
  writeFileSync(process.env.JI_OUT || '/tmp/ji-dump.json', JSON.stringify(out, null, 1));
});
