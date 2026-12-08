import { describe, expect, it } from 'vitest';
import { PUBLIC_FIGURES, figureProfile, isPublicFigureId, figureById } from '../src/lib/publicFigures';
import { HOURS, chartsFor } from '../src/lib/validation';
import { HOLDOUT_FIGURES } from '../src/lib/holdoutFigures';
import { normalizeBirth } from '../src/lib/input';
import { readFileSync } from 'node:fs';
import { EVENT_RULES } from '../src/lib/rectify';

describe('內建公眾人物資料', () => {
  it('十位現代公眾人物都有出生來源、時辰標為未公開、10–15 件有來源的事件', () => {
    expect(PUBLIC_FIGURES.map((f) => f.name)).toEqual([
      '黃仁勳', '沈伯洋', '賴清德', '柯文哲',
      '蔡英文', '黃國昌', '吳宗憲', '羅志祥', '馬英九', '何欣純',
    ]);
    for (const f of PUBLIC_FIGURES) {
      expect(f.publicHour).toBeNull();
      expect(f.birthSources.length).toBeGreaterThan(0);
      expect(f.events.length).toBeGreaterThanOrEqual(10);
      expect(f.events.length).toBeLessThanOrEqual(15);
      for (const e of f.events) {
        expect(e.sources.length, e.id).toBeGreaterThan(0);
        e.sources.forEach((u) => expect(u).toMatch(/^https:\/\//));
        expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(EVENT_RULES[e.appCategory], e.id).toBeTruthy();
      }
      expect(new Set(f.events.map((e) => e.id)).size).toBe(f.events.length);
      expect(() => normalizeBirth(figureProfile(f))).not.toThrow();
    }
  });

  it('轉成唯讀命盤：id 以 pf- 開頭、套用推定時辰、可覆寫時辰', () => {
    for (const f of PUBLIC_FIGURES) {
      const p = figureProfile(f);
      expect(isPublicFigureId(p.id)).toBe(true);
      expect(p.timeIndexOverride).toBe(f.hourIndex);
      expect(p.events).toHaveLength(f.events.length);
      expect(figureProfile(f, 3).timeIndexOverride).toBe(3);
    }
  });

  it('預設時辰：黃、賴為修正後定盤第一名，沈伯洋用本人線索（寅時，且 12 時辰中唯一相符）', () => {
    const after = JSON.parse(readFileSync('docs/validation-runs/after.json', 'utf8'));
    const byId = (id: string) => after.original.find((x: any) => x.id === id);
    expect(HOURS[figureById('pf-huang')!.hourIndex]).toBe(byId('pf-huang').best);
    expect(HOURS[figureById('pf-lai')!.hourIndex]).toBe(byId('pf-lai').best);
    const shen = figureById('pf-shen')!;
    expect(shen.hourIndex).toBe(2);
    expect(shen.hourBasis).toBe('clue');
    const match = HOURS.map((_, t) => chartsFor(shen, t)).filter((h) => {
      const ming = h.zw.palaces[h.zw.soulIndex].major.map((x) => x.name);
      const body = h.zw.palaces[h.zw.bodyIndex].major.map((x) => x.name);
      return ming.includes('七殺') && body.includes('破軍');
    }).map((h) => h.t);
    expect(match).toEqual([2]);
  });
});

describe('歷史測試組（僅供離線驗證，已自選單移除）', () => {
  it('歷史測試組已不再出現在選單 figureById 查詢中', () => {
    expect(HOLDOUT_FIGURES).toHaveLength(11);
    for (const f of HOLDOUT_FIGURES) {
      expect(figureById(f.id)).toBeUndefined();
      expect(() => normalizeBirth(figureProfile(f))).not.toThrow();
    }
  });
});
