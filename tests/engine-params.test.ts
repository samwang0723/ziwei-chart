import { describe, it, expect, afterEach } from 'vitest';
import { ENGINE, GENERIC_DEFAULTS, CALIBRATED, setEngineParams, resetEngineParams } from '../src/lib/engineParams';
import { fortune } from '../src/lib/fortune';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';

const zw = buildZiwei('1990-3-15', 6, '女');
const bz = buildBazi(1990, 3, 15, 12, 0, '女');
afterEach(() => resetEngineParams());

describe('全域引擎參數', () => {
  it('沒有依事件擬合的校正值；只保留紫微計分參數', () => {
    expect(Object.keys(CALIBRATED)).toEqual([]);
    expect(ENGINE).toEqual(GENERIC_DEFAULTS);
    expect(ENGINE).toHaveProperty('huaLu');
    expect(ENGINE).toHaveProperty('zwUpperW');
    expect(ENGINE).not.toHaveProperty('dayunW');
    expect(ENGINE).not.toHaveProperty('lqBz');
  });
  it('化祿權重會改變紫微分', () => {
    const a = fortune(zw, bz, 'year', { year: 2026 }, ['財運']).cats[0];
    setEngineParams({ huaLu: 6, huaQuan: 4, huaKe: 3 });
    const b = fortune(zw, bz, 'year', { year: 2026 }, ['財運']).cats[0];
    expect(b.ziwei.raw).not.toBe(a.ziwei.raw);
  });
});
