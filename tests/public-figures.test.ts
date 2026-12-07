import { describe, expect, it } from 'vitest';
import { PUBLIC_FIGURES, figureProfile, isPublicFigureId, figureById } from '../src/lib/publicFigures';
import { HOURS, chartsFor } from '../src/lib/validation';
import { HOLDOUT_FIGURES } from '../src/lib/holdoutFigures';
import { normalizeBirth } from '../src/lib/input';
import { readFileSync } from 'node:fs';
import { EVENT_RULES } from '../src/lib/rectify';

describe('內建公眾人物資料', () => {
  it('四位都有出生來源、時辰標為未公開、10–15 件有來源的事件', () => {
    expect(PUBLIC_FIGURES.map((f) => f.name)).toEqual(['黃仁勳', '沈伯洋', '賴清德', '柯文哲']);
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

describe('測試組（holdout）', () => {
  it('11 位華人、時辰有來源與品質分級、每人 8–15 件有來源的事件，並可從選單取得', () => {
    expect(HOLDOUT_FIGURES).toHaveLength(11);
    const names = HOLDOUT_FIGURES.map((f) => f.name);
    for (const foreign of ['歐巴馬', '川普', '賈伯斯', '查爾斯三世']) expect(names).not.toContain(foreign);
    expect(HOLDOUT_FIGURES.filter((f) => f.overseas).map((f) => f.name).sort()).toEqual(['李小龍', '張德培', '關穎珊'].sort());
    for (const f of HOLDOUT_FIGURES) {
      expect(f.holdout).toBe(true);
      expect(f.publicHour).toBe(f.hourIndex);
      expect(f.hourSources!.length).toBeGreaterThan(0);
      expect(f.hourNote).toBeTruthy();
      expect(['高', '中', '低']).toContain(f.hourQuality?.level);
      expect(f.events.length).toBeGreaterThanOrEqual(8);
      expect(f.events.length).toBeLessThanOrEqual(15);
      for (const e of f.events) { expect(e.sources.length).toBeGreaterThan(0); e.sources.forEach((u) => expect(u).toMatch(/^https?:\/\//)); }
      expect(figureById(f.id)).toBe(f);
      expect(() => normalizeBirth(figureProfile(f))).not.toThrow();
    }
  });
});
