import { describe, it, expect } from 'vitest';
import { toRectEvent } from '../src/lib/eventScore';
import { EVENT_RULES } from '../src/lib/rectify';

describe('事件類別與好壞', () => {
  it('新增類別有預設好壞與評分類別', () => {
    expect(toRectEvent({ id: 'a', date: '2019-7-1', category: '公司倒閉', precision: 'year' })).toMatchObject({ polarity: 'bad', cat: '工作', precision: 'year' });
    expect(toRectEvent({ id: 'b', date: '2020-7-1', category: '流產／墮胎' })).toMatchObject({ polarity: 'bad', cat: '健康' });
    expect(toRectEvent({ id: 'c', date: '2019-3-1', category: '換工作' })).toMatchObject({ polarity: 'change', cat: '工作' });
    expect(EVENT_RULES['搬家'].valence).toBe('change');
    expect(EVENT_RULES['離婚'].valence).toBe('bad');
  });
  it('使用者指定的好壞（含中性）優先於類別預設', () => {
    expect(toRectEvent({ id: 'd', date: '2022-5-1', category: '離職', polarity: 'good' }).polarity).toBe('good');
    expect(toRectEvent({ id: 'e', date: '2018-1-1', category: '婚姻', polarity: 'change' }).polarity).toBe('change');
  });
});
