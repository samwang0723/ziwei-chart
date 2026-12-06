import { describe, expect, it } from 'vitest';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune } from '../src/lib/fortune';
import { hourFit, levelScores, toRectEvent, eventFit } from '../src/lib/eventScore';
import { rectify } from '../src/lib/rectify';
import type { LifeEvent } from '../src/lib/input';

const zw = buildZiwei('1983-7-23', 4, '男');
const bz = buildBazi(1983, 7, 23, 8, 30, '男');

describe('事件以實際日期打分', () => {
  it('立春後、春節前：紫微仍是前一農曆年，八字已換新年柱', () => {
    // 2024-02-05：立春（2/4）之後、春節（2/10）之前
    const r = fortune(zw, bz, 'year', { year: 2023, anchorDate: '2024-2-5' }, ['工作']);
    expect(r.stem + r.branch).toBe('癸卯');
    expect(r.bzLabel).toMatch(/流年 甲辰/);
    const before = fortune(zw, bz, 'year', { year: 2023, anchorDate: '2024-2-3' }, ['工作']);
    expect(before.bzLabel).toMatch(/流年 癸卯/);
  });
  it('依精度取層數：年 1 層、月 2 層、日 3 層', () => {
    expect(levelScores(zw, bz, '2020-7-1', 'year', ['工作'])).toHaveLength(1);
    expect(levelScores(zw, bz, '2020-7-15', 'month', ['工作'])).toHaveLength(2);
    expect(levelScores(zw, bz, '2020-7-15', 'day', ['工作'])).toHaveLength(3);
  });
  it('吻合度：好事高分為正、壞事高分為負，變動事件只看引動', () => {
    expect(eventFit('good', 80, 5)).toBeGreaterThan(0);
    expect(eventFit('bad', 80, 5)).toBeLessThan(0);
    expect(eventFit('change', 10, 10)).toBe(1);
  });
});

describe('定盤頁與驗證共用 hourFit', () => {
  it('rectify() 的一致度等於 hourFit 的一致度', () => {
    const events: LifeEvent[] = [
      { id: 'a', date: '2008-10-4', category: '婚姻' },
      { id: 'b', date: '2015-3-1', category: '升遷' },
      { id: 'c', date: '2019-11-20', category: '生病' },
    ];
    const cands = rectify('1983-7-23', 4, '男', events, 1);
    const mid = cands.find((c) => c.timeIndex === 4)!;
    const hf = hourFit(zw, buildBazi(1983, 7, 23, 8, 0, '男'), events.map(toRectEvent));
    expect(mid.consistency).toBe(hf.consistency);
    expect(mid.events[0].fortune).toBe(Math.round(hf.events[0].s.combined));
  });
});
