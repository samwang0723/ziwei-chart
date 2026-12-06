import { describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune } from '../src/lib/fortune';
import type { LifeContext } from '../src/lib/life';

const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30 });
const zw = buildZiwei(nb.solarStr, nb.timeIndex, '男');
const bz = buildBazi(1983, 7, 23, 8, 30, '男');

const blank: LifeContext = { job: '未填', marriage: '未填', children: '未填' };
const filled: LifeContext = { job: '創業/老闆', marriage: '已婚', children: '有' };

describe('職業／婚姻／子女只改白話、不改分數', () => {
  it('同一天同一類別分數完全相同', () => {
    const a = fortune(zw, bz, 'day', { date: '2026-12-6', life: blank });
    const b = fortune(zw, bz, 'day', { date: '2026-12-6', life: filled });
    expect(a.cats.map((c) => [c.key, c.score, c.ziwei.score, c.bazi.score])).toEqual(
      b.cats.map((c) => [c.key, c.score, c.ziwei.score, c.bazi.score]),
    );
  });

  it('工作白話依職業改寫，愛情白話依婚姻改寫', () => {
    const a = fortune(zw, bz, 'year', { year: 2026, life: blank });
    const b = fortune(zw, bz, 'year', { year: 2026, life: filled });
    const workA = a.cats.find((c) => c.key === '工作')!.plain;
    const workB = b.cats.find((c) => c.key === '工作')!.plain;
    const loveA = a.cats.find((c) => c.key === '愛情')!.plain;
    const loveB = b.cats.find((c) => c.key === '愛情')!.plain;
    const text = (p: { headline: string; good: string; caution: string; advice: string }) => p.headline + p.good + p.caution + p.advice;
    expect(text(workA)).not.toBe(text(workB));
    expect(text(workB)).toMatch(/事業|經營|現金流|營收|決策/);
    expect(text(loveB)).toMatch(/配偶|夫妻|相處/);
    expect(text(loveB)).not.toMatch(/找對象|認識新對象|主動邀約/);
  });

  it('未填時維持中性用詞', () => {
    const a = fortune(zw, bz, 'year', { year: 2026 });
    const b = fortune(zw, bz, 'year', { year: 2026, life: blank });
    const ta = a.cats.find((c) => c.key === '工作')!.plain;
    const tb = b.cats.find((c) => c.key === '工作')!.plain;
    expect(ta).toEqual(tb);
  });
});
