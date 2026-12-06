import { describe, expect, it } from 'vitest';
import { PUBLIC_FIGURES, figureProfile, isPublicFigureId } from '../src/lib/publicFigures';
import { validateFigure, HOURS } from '../src/lib/validation';
import VS from '../src/kb/validationSummary.json';
import { EVENT_RULES } from '../src/lib/rectify';

describe('內建公眾人物資料', () => {
  it('三位都有出生來源、時辰標為未公開、10–15 件有來源的事件', () => {
    expect(PUBLIC_FIGURES.map((f) => f.name)).toEqual(['黃仁勳', '沈伯洋', '賴清德']);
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

  it('推定時辰等於驗證腳本的最高分時辰，摘要檔與資料一致', () => {
    for (const f of PUBLIC_FIGURES) {
      const v = validateFigure(f, { nPerm: 10 });
      expect(HOURS[v.best], f.name).toBe(HOURS[f.hourIndex]);
      const s = VS.people.find((x) => x.id === f.id)!;
      expect(s.best).toBe(HOURS[f.hourIndex]);
      expect(s.events).toBe(f.events.length);
      if (f.id === 'pf-shen') expect(v.clueHours?.map((t) => HOURS[t])).toEqual(['寅']);
    }
  }, 120000);
});
