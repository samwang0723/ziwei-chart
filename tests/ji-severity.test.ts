import { describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune } from '../src/lib/fortune';
import { jiFactors as jiPts } from '../src/lib/engine';
/** 引擎回傳點數；這裡的斷言沿用舊的規則單位（點數 ÷ JI_TO_POINTS） */
const jiFactors = (...a: Parameters<typeof jiPts>) => jiPts(...a).map((f) => ({ ...f, value: f.value / 12.5 }));
type JiLayer = { stem: string; weight: number; name: string };
import { JI_STRENGTH, JI_OFFSET, LU_JI_RELIEF, jiSeverityOf, shengNianJiPoints, JI_STAR_SEV, JI_TO_POINTS } from '../src/kb/sihuaJi';
import { SIHUA } from '../src/lib/consts';
import { opposite, starLocator } from '../src/lib/ziwei';

// 合成命盤，不是私人事件資料
const demo = buildZiwei('1990-3-15', 6, '女');
const demoBz = buildBazi(1990, 3, 15, 12, 0, '女');
const STEMS = '甲乙丙丁戊己庚辛壬癸'.split('');
const L = (stem: string, name = '流年', weight = 1): JiLayer => ({ stem, name, weight });
const loc = (star: string) => starLocator(demo)[star]!;
const majorsOf = (i: number) => {
  const p = demo.palaces[i];
  return p.major.length ? p.major : demo.palaces[opposite(i)].major;
};
const miaoWang = (i: number) => majorsOf(i).some((s) => s.brightness === '廟' || s.brightness === '旺');
const sfOf = (i: number) => [i, (i + 6) % 12, (i + 4) % 12, (i + 8) % 12];
const hasCun = (i: number) => sfOf(i).some((k) => [...demo.palaces[k].major, ...demo.palaces[k].minor, ...demo.palaces[k].adj].some((s) => s.name === '祿存'));
const birthLuAt = loc(SIHUA[demo.yearStem][0]);

describe('化忌星性分級與廟旺減傷', () => {
  it('十四主星與文昌、文曲都有嚴重度與含義', () => {
    const names = ['紫微', '天機', '太陽', '武曲', '天同', '廉貞', '天府', '太陰', '貪狼', '巨門', '天相', '天梁', '七殺', '破軍', '文昌', '文曲'];
    for (const n of names) {
      expect(JI_STAR_SEV[n], n).toBeTruthy();
      expect(JI_STAR_SEV[n].severity).toBeGreaterThan(0.5);
      expect(JI_STAR_SEV[n].meaning.length).toBeGreaterThan(2);
    }
  });
  it('貪狼忌比廉貞忌輕，文昌、文曲也偏輕，武曲、太陽偏重', () => {
    expect(jiSeverityOf('貪狼').severity).toBeLessThan(jiSeverityOf('廉貞').severity);
    expect(jiSeverityOf('文昌').severity).toBeLessThan(jiSeverityOf('廉貞').severity);
    expect(jiSeverityOf('文曲').severity).toBeLessThan(jiSeverityOf('武曲').severity);
    expect(jiSeverityOf('廉貞').severity).toBeGreaterThanOrEqual(1);
    expect(jiSeverityOf('武曲').severity).toBeGreaterThanOrEqual(1);
    expect(jiSeverityOf('太陽').severity).toBeGreaterThanOrEqual(1);
    expect(jiSeverityOf('貪狼').severity).toBeLessThanOrEqual(0.7);
    expect(jiSeverityOf('貪狼').meaning).toMatch(/慾望|情感/);
    expect(jiSeverityOf('廉貞').meaning).toMatch(/是非|情緒|法規/);
  });
  it('廟的減傷係數小於旺，陷大於平；廟會讓同一個化忌比較輕', () => {
    expect(JI_STRENGTH.廟).toBe(0.7);
    expect(JI_STRENGTH.旺).toBe(0.8);
    expect(JI_STRENGTH['得']).toBe(0.9);
    expect(JI_STRENGTH['利']).toBe(0.9);
    expect(JI_STRENGTH.平).toBe(1);
    expect(JI_STRENGTH.陷).toBe(1.15);
    expect(JI_STRENGTH.廟).toBeLessThan(JI_STRENGTH.旺);
    expect(JI_STRENGTH.陷).toBeGreaterThan(JI_STRENGTH.平);
    const at = loc('武曲');
    const val = (b: string) => {
      const c = { ...demo, palaces: demo.palaces.map((p) => ({ ...p, major: p.major.map((s) => s.name === '武曲' ? { ...s, brightness: b } : { ...s }), minor: p.minor.map((s) => ({ ...s })), adj: p.adj.map((s) => ({ ...s })) })) };
      return jiFactors(c, at, '官祿', '流官祿', [L('壬')]).find((f) => f.label === '流年武曲化忌入流官祿')!.value;
    };
    expect(val('廟')).toBeGreaterThan(val('平'));
    expect(val('平')).toBeGreaterThan(val('陷'));
    expect(val('廟') - val('陷')).toBeGreaterThan(0.3);
  });
});

describe('生年忌背景化', () => {
  it('單獨的生年忌點數只在 3～5 之間，貪狼輕於廉貞', () => {
    for (const star of Object.keys(JI_STAR_SEV)) {
      const v = shengNianJiPoints(star);
      expect(v, star).toBeLessThanOrEqual(-3);
      expect(v, star).toBeGreaterThanOrEqual(-5);
    }
    expect(Math.abs(shengNianJiPoints('貪狼'))).toBeLessThan(Math.abs(shengNianJiPoints('廉貞')));
    expect(shengNianJiPoints('貪狼')).toBeCloseTo(-3.25, 5);
    expect(shengNianJiPoints('廉貞')).toBe(-5);
  });
  it('年運裡的生年化忌（底盤）不超過 5 點，文案是執念／在意而不是災難', () => {
    const hits: { label: string; value: number; plain?: string; why: string }[] = [];
    for (let y = 2018; y <= 2032; y++) {
      for (const cat of fortune(demo, demoBz, 'year', { year: y }, ['總運', '工作', '財運', '愛情', '健康', '家庭']).cats) {
        for (const f of cat.factors.filter((x) => /生年.+化忌（底盤）/.test(x.label))) hits.push(f);
      }
    }
    expect(hits.length).toBeGreaterThan(0);
    for (const f of hits) {
      // 次宮有權重，點數可能小於 3；上限仍是 5。
      expect(f.value, f.label).toBeGreaterThanOrEqual(-5);
      expect(f.value, f.label).toBeLessThan(0);
      expect(`${f.plain ?? ''} ${f.why}`).toMatch(/執念|在意/);
      expect(`${f.plain ?? ''} ${f.why}`).toMatch(/不是突發的災難/);
    }
  });
  it('雙忌倍數只加在流年（或大限），單獨生年不加；沒有疊上時不加倍數', () => {
    const at = loc('武曲');
    // 壬使武曲化忌。把生年改成甲，盤上沒有同一顆生年忌。
    const solo = jiFactors({ ...demo, yearStem: '甲' }, at, '疾厄', '流疾厄', [L('壬')]).find((x) => x.label === '流年武曲化忌入流疾厄')!;
    expect(solo.why).not.toMatch(/雙忌/);
    // 生年忌（壬年武曲忌）＋流年壬：同宮雙忌，流年那一條 ×1.8（T-16：改由 engine/huaEffects.ts 判斷，不再有獨立的 jiStackMult）
    const dbl = jiFactors({ ...demo, yearStem: '壬' }, at, '疾厄', '流疾厄', [L('壬')]).find((x) => x.label === '流年武曲化忌入流疾厄')!;
    expect(dbl.why).toMatch(new RegExp(`疊忌 ×${JI_OFFSET.雙忌}`));
    // 對沖也算疊上
    const opp = opposite(at);
    const dblOpp = jiFactors({ ...demo, yearStem: '壬' }, opp, '疾厄', '流疾厄', [L('壬')]).find((x) => x.label === '流年武曲化忌沖流疾厄')!;
    expect(dblOpp.why).toMatch(new RegExp(`疊忌 ×${JI_OFFSET.雙忌}`));
    // 生年層若被明確傳入，分數鎖定在 3～5 點的規則單位（／12.5），即使同宮有流年忌也不乘 1.8
    const natal = jiFactors(demo, at, '疾厄', '流疾厄', [L('壬'), L(demo.yearStem, '生年', 0.5)]).find((x) => x.label.startsWith('生年') && /化忌/.test(x.label));
    if (natal) {
      expect(Math.abs(natal.value * JI_TO_POINTS)).toBeGreaterThanOrEqual(3);
      expect(Math.abs(natal.value * JI_TO_POINTS)).toBeLessThanOrEqual(5);
      expect(natal.why).not.toMatch(/疊忌 ×1\.8/);
    }
  });
});

describe('祿忌同見減傷', () => {
  it('係數為 0.55，且主星廟旺、三方有祿存時，流年忌沖大約打 0.55 折', () => {
    expect(LU_JI_RELIEF).toBe(0.55);
    const clone = () => ({ ...demo, yearStem: '甲' as const, palaces: demo.palaces.map((p) => ({ ...p, major: p.major.map((s) => ({ ...s })), minor: p.minor.filter((s) => s.name !== '祿存').map((s) => ({ ...s })), adj: p.adj.map((s) => ({ ...s })) })) });
    let found = false;
    for (let i = 0; i < 12; i++) {
      // T-16：祿忌同見改看化忌自己所在的宮（這裡是對宮），同一顆忌從哪一類讀都一樣強
      if (!miaoWang((i + 6) % 12)) continue;
      const c0 = clone();
      const c1 = clone();
      c1.palaces[i].minor.push({ name: '祿存', type: 'lucky', brightness: '廟', birthHua: '', selfHua: [] });
      for (const jiStem of STEMS) {
        const jiStar = SIHUA[jiStem][3];
        if (loc(jiStar) !== (i + 6) % 12) continue;
        const solo = jiFactors(c0, i, '命宮', '流命宮', [L(jiStem)]).find((x) => x.label.startsWith('流年') && /化忌沖/.test(x.label));
        const both = jiFactors(c1, i, '命宮', '流命宮', [L(jiStem)]).find((x) => x.label.startsWith('流年') && /化忌沖/.test(x.label));
        if (!solo || !both || solo.value >= 0) continue;
        expect(both.why).toMatch(/祿忌交戰|帶祿見忌|祿忌同見/);
        expect(both.plain).toMatch(/高波動|勞而有獲|拿回成果/);
        const ratio = both.value / solo.value;
        expect(ratio, `沖 ${jiStar} 入宮 ${i}`).toBeGreaterThan(0.48);
        // T-16：減傷取最大、不相乘——單獨時若已有吉星接應（≤12%），比值會略高於 0.55
        expect(ratio, `沖 ${jiStar} 入宮 ${i}`).toBeLessThan(0.66);
        found = true;
        break;
      }
      if (found) break;
    }
    expect(found, '示範盤應能找到「主星廟旺＋本宮祿存＋流年忌沖」的組合').toBe(true);
  });
});
