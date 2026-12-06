import { describe, it, expect, afterEach } from 'vitest';
import { ENGINE, GENERIC_DEFAULTS, CALIBRATED, setEngineParams, resetEngineParams } from '../src/lib/engineParams';
import { fortune, DEFAULT_WEIGHT } from '../src/lib/fortune';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';

// 合成命盤（非任何真實個人資料）
const zw = buildZiwei('1990-3-15', 6, '女');
const bz = buildBazi(1990, 3, 15, 12, 0, '女');
afterEach(() => resetEngineParams());

describe('全域引擎參數', () => {
  it('規則評分版不使用任何依事件擬合的校正值，權重回到 0.5', () => {
    expect(Object.keys(CALIBRATED)).toEqual([]);
    expect(ENGINE.weight).toBe(0.5);
    expect(DEFAULT_WEIGHT).toBe(0.5);
    for (const k of Object.keys(GENERIC_DEFAULTS) as (keyof typeof GENERIC_DEFAULTS)[]) if (k !== 'weight') expect(ENGINE[k]).toBe(GENERIC_DEFAULTS[k]);
  });
  it('未指定權重時用全域預設', () => {
    const r = fortune(zw, bz, 'year', { year: 2026 }, ['工作']);
    expect(r.weight).toBe(0.5);
  });
  it('大運權重參數會改變八字流年分，紫微分不變', () => {
    const a = fortune(zw, bz, 'year', { year: 2026 }, ['總運']).cats[0];
    setEngineParams({ dayunW: 1.2 });
    const b = fortune(zw, bz, 'year', { year: 2026 }, ['總運']).cats[0];
    expect(b.ziwei.score).toBe(a.ziwei.score);
    expect(b.bazi.factors.some((f) => /大運/.test(f.label))).toBe(true);
  });
  it('化祿權重參數只影響紫微側', () => {
    const a = fortune(zw, bz, 'year', { year: 2026 }, ['財運']).cats[0];
    setEngineParams({ huaLu: 6, huaQuan: 4, huaKe: 3 });
    const b = fortune(zw, bz, 'year', { year: 2026 }, ['財運']).cats[0];
    expect(b.bazi.score).toBe(a.bazi.score);
  });
});
