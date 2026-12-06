import { describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, fortuneSpan, MAIN_CATS, CORE_CATS, HEALTH_DISCLAIMER, ziweiDecades } from '../src/lib/fortune';

const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30 });
const zw = buildZiwei(nb.solarStr, nb.timeIndex, '男');
const bz = buildBazi(1983, 7, 23, 8, 30, '男');

describe('健康為第五評分類別', () => {
  it('預設日／月／年／十年都含健康，且總運已把健康算進四類平均', () => {
    expect(MAIN_CATS).toEqual(['總運', '工作', '財運', '愛情', '健康', '家庭']);
    expect(CORE_CATS).toContain('健康');
    const day = fortune(zw, bz, 'day', { date: '2026-12-6' });
    const month = fortune(zw, bz, 'month', { year: 2026, lunarMonth: 10 });
    const year = fortune(zw, bz, 'year', { year: 2026 });
    const dec = ziweiDecades(zw).find((d) => 2026 >= d.startYear && 2026 <= d.endYear)!;
    const decade = fortuneSpan(zw, bz, dec.startYear, dec.endYear);
    for (const r of [day, month, year, decade]) {
      expect(r.cats.map((c) => c.key)).toEqual(MAIN_CATS);
      const h = r.cats.find((c) => c.key === '健康')!;
      expect(h.score).toBeGreaterThanOrEqual(5);
      expect(h.score).toBeLessThanOrEqual(98);
      expect(h.plain.advice).toContain('不能取代醫療建議');
    }
    expect(day.cats[0].blendNote).toMatch(/健康/);
  });

  it('八字健康含五行藏象，用詞不診斷疾病', () => {
    const r = fortune(zw, bz, 'year', { year: 2026 });
    const h = r.cats.find((c) => c.key === '健康')!;
    const bazi = h.factors.filter((f) => f.side === '八字');
    expect(bazi.some((f) => /屬[木火土金水]/.test(f.label))).toBe(true);
    const blob = [h.plain.good, h.plain.caution, h.plain.advice, ...bazi.map((f) => `${f.why}${f.snip?.caution ?? ''}${f.snip?.tip ?? ''}`)].join('');
    expect(blob).toMatch(/肝|心|脾胃|肺|腎|作息|飲食|眼/);
    expect(blob).not.toMatch(/癌症|腫瘤|肝炎|腎衰竭|心臟病發作|必死|罹患/);
    expect(HEALTH_DISCLAIMER).toMatch(/不能取代醫療建議/);
    expect(blob).not.toMatch(/主管或規則唱反調|提案先對齊目標/);
  });
});

