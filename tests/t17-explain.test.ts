import { describe, expect, it } from 'vitest';
import { catReads, pickAreas, toilNote, bandText, CFG, type Factor } from '../src/lib/engine';
import { fortune } from '../src/lib/fortune';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';

const stacked = (n: number): Factor => ({ label: '大限貪狼化忌入流官祿', value: 2.5, why: '', src: '大限|貪狼|忌', stackJi: { n, star: '貪狼', at: '流官祿' } });

describe('T-17：助力與風險依分數', () => {
  it('助力＝分數 ≥ redMinScore 的最高幾類；風險＝分數 ≤ tealMaxScore 的最低幾類；中間分數不入選', () => {
    const list = [
      { key: '工作', score: 66 }, { key: '財運', score: 65 }, { key: '愛情', score: 36 }, { key: '健康', score: 27 }, { key: '家庭', score: 41 }, { key: '人際', score: 62 },
    ].map((x) => ({ ...x, key: x.key as string }));
    expect(pickAreas(list)).toEqual({ good: ['工作', '財運'], risk: ['健康', '愛情'] });
    // 家庭 41 分不可出現在助力
    expect(pickAreas(list).good).not.toContain('家庭');
    expect(pickAreas([{ key: '工作', score: 50 }, { key: '財運', score: 52 }])).toEqual({ good: [], risk: [] });
  });
  it('任何命盤任何年：助力的分數都 ≥ redMinScore、風險都 ≤ tealMaxScore', () => {
    const nb = normalizeBirth({ calendar: 'solar', year: 1990, month: 3, day: 15, hour: 12, minute: 0 });
    const zw = buildZiwei(nb.solarStr, nb.timeIndex, '女'), bz = buildBazi(1990, 3, 15, 12, 0, '女');
    for (let y = 2020; y <= 2030; y++) {
      const r = fortune(zw, bz, 'year', { year: y }, ['總運', '工作', '財運', '愛情', '健康', '家庭', '人際']);
      const sc = (k: string) => r.cats.find((c) => c.key === k)!.score;
      for (const k of r.load?.good ?? []) expect(sc(k)).toBeGreaterThanOrEqual(CFG.energy.redMinScore);
      for (const k of r.load?.risk ?? []) expect(sc(k)).toBeLessThanOrEqual(CFG.energy.tealMaxScore);
    }
  });
});

describe('T-17：看哪些宮', () => {
  it('取自 engine.json cats；家庭含田宅', () => {
    expect(catReads('家庭')).toBe('看：父母、子女、兄弟（×0.5）、田宅（×0.5）');
    expect(catReads('出行')).toBe('看：遷移');
    expect(CFG.cats.家庭.map((x) => x[0])).toContain('田宅');
  });
});

describe('T-17：操勞・勞而有獲', () => {
  it('雙忌疊在領域內、分數 ≥ toilMinScore 才標；分數低不標；沒有疊忌不標', () => {
    expect(toilNote([stacked(2)], 66)?.tag).toBe('操勞・勞而有獲');
    expect(toilNote([stacked(3)], 66)?.text).toContain('三忌');
    expect(toilNote([stacked(2)], CFG.energy.toilMinScore - 1)).toBeUndefined();
    expect(toilNote([{ label: 'x', value: 1, why: '' }], 80)).toBeUndefined();
  });
  it('同一顆忌在不同因子重複出現只算一個地方', () => {
    expect(toilNote([stacked(2), stacked(2)], 70)!.text.match(/貪狼化忌/g)!.length).toBe(1);
  });
});

describe('T-17：雙軸位置', () => {
  it('十分位位置字串', () => {
    const b = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    expect(bandText(6.5, b)).toBe('前 30–40%');
    expect(bandText(9.5, b)).toBe('前 10% 內');
    expect(bandText(0.5, b)).toBe('後 10% 內');
    expect(bandText(5, [1, 2])).toBeUndefined();
  });
});

import { palaceBase } from '../src/lib/engine';

describe('T-17：天乙拱命（天魁、天鉞同會命宮三方四正）', () => {
  const nm = (y: number, m: number, d: number, h: number, g: '男' | '女') => { const nb = normalizeBirth({ calendar: 'solar', year: y, month: m, day: d, hour: h, minute: 0 }); return buildZiwei(nb.solarStr, nb.timeIndex, g); };
  const names = (p: any) => [...p.major, ...p.minor, ...p.adj].map((s: any) => s.name);
  it('有且只有「魁鉞同在三方四正、且不是左右相夾」時標格局，值取自設定', () => {
    let hit = 0;
    for (const c of [nm(1983, 7, 23, 8, '男'), nm(1990, 3, 15, 12, '女'), nm(1975, 11, 2, 4, '男'), nm(2001, 5, 30, 20, '女')]) {
      for (let i = 0; i < 12; i++) {
        const sf = [i, (i + 4) % 12, (i + 8) % 12, (i + 6) % 12];
        const inSf = (n: string) => sf.some((k) => names(c.palaces[k]).includes(n));
        const a = names(c.palaces[(i + 11) % 12]), b = names(c.palaces[(i + 1) % 12]);
        const jia = (a.includes('天魁') && b.includes('天鉞')) || (a.includes('天鉞') && b.includes('天魁'));
        const f = palaceBase(c, i, '流命宮', '總運', []).find((x) => x.label === '天乙拱命');
        expect(!!f).toBe(inSf('天魁') && inSf('天鉞') && !jia);
        if (f) { hit++; expect(f.value).toBe(CFG.base.patterns.天乙拱命); }
      }
    }
    expect(hit).toBeGreaterThan(0);
  });
  it('只在總運的命宮出現', () => {
    const c = nm(1983, 7, 23, 8, '男');
    for (let i = 0; i < 12; i++) expect(palaceBase(c, i, '流官祿', '工作', []).some((x) => x.label === '天乙拱命')).toBe(false);
  });
});
