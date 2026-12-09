import { describe, expect, it } from 'vitest';
import {
  affectedCats, FOCUS_HIGH, FOCUS_LOW, focusDetail, formatReason, pickFocus, pickReasonFactors, isHighlightFactor,
} from '../src/lib/focusPicks';
import type { CatKey, CatResult, Factor, FortuneResult } from '../src/lib/fortune';

const item = (id: number, score: number) => ({ id, score });

describe('pickFocus：最好／最差與門檻', () => {
  it('空陣列與分數全相同時視為沒有起伏', () => {
    expect(pickFocus([])).toEqual({ highs: [], lows: [], flat: true });
    expect(pickFocus([item(1, 50), item(2, 50), item(3, 50)]).flat).toBe(true);
    expect(pickFocus([item(1, 50), item(2, 50), item(3, 50)]).highs).toEqual([]);
    expect(pickFocus([item(1, 50), item(2, 50), item(3, 50)]).lows).toEqual([]);
  });

  it('固定列入最好 2 筆與最差 2 筆', () => {
    const items = [48, 60, 70, 56, 59, 66, 52, 61, 57, 64].map((score, i) => item(2014 + i, score));
    const { highs, lows, flat } = pickFocus(items);
    expect(flat).toBe(false);
    expect(highs.map((x) => x.item.id)).toEqual([2016, 2019]);
    expect(lows.map((x) => x.item.id)).toEqual([2014, 2020]);
    expect(highs.every((x) => x.ranked && !x.threshold)).toBe(true);
    expect(lows.every((x) => x.ranked && !x.threshold)).toBe(true);
  });

  it('分數 ≥78 或 ≤44 即使不是前兩名也要列入', () => {
    const items = [80, 88, 84, 68, 62, 58, 48, 42, 34, 38].map((score, i) => item(i, score));
    const { highs, lows } = pickFocus(items);
    expect(highs.map((x) => x.item.score)).toEqual([88, 84, 80]);
    expect(lows.map((x) => x.item.score)).toEqual([34, 38, 42]);
    expect(highs.find((x) => x.item.score === 80)?.ranked).toBe(false);
    expect(highs.find((x) => x.item.score === 80)?.threshold).toBe(true);
    expect(highs.find((x) => x.item.score === 88)?.ranked).toBe(true);
  });

  it('同一筆不會同時出現在較旺與較弱', () => {
    const items = [item(1, 80), item(2, 20)];
    const { highs, lows } = pickFocus(items);
    const ids = new Set([...highs, ...lows].map((x) => x.item.id));
    expect(ids.size).toBe(highs.length + lows.length);
    expect(highs.map((x) => x.item.id)).toEqual([1]);
    expect(lows.map((x) => x.item.id)).toEqual([2]);
  });

  it('只有三筆且分數不同時，中間那筆不重複列在兩邊', () => {
    const { highs, lows } = pickFocus([item(1, 80), item(2, 50), item(3, 20)]);
    expect(highs.map((x) => x.item.id)).toEqual([1]);
    expect(lows.map((x) => x.item.id)).toEqual([3]);
    // 最好 2 含 50、最差 2 也含 50，重疊者兩邊都不列
    expect([...highs, ...lows].some((x) => x.item.id === 2)).toBe(false);
  });

  it('門檻常數為 78 與 44', () => {
    expect(FOCUS_HIGH).toBe(78);
    expect(FOCUS_LOW).toBe(44);
  });
});

describe('受影響類別與紫微理由', () => {
  it('列出偏高與偏低的類別；中段且差距不足時不列', () => {
    const cats = (xs: Partial<Record<CatKey, number>>) => Object.entries(xs).map(([key, score]) => ({ key: key as CatKey, score: score! }));
    expect(affectedCats(cats({ 總運: 58, 工作: 82, 財運: 66, 愛情: 60, 健康: 42, 家庭: 36 })).map((c) => `${c.kind}:${c.key}:${c.score}`))
      .toEqual(['高:工作:82', '低:家庭:36', '低:健康:42']);
    expect(affectedCats(cats({ 總運: 60, 工作: 62, 財運: 61, 愛情: 59, 健康: 58, 家庭: 60 }))).toEqual([]);
    const mid = affectedCats(cats({ 總運: 60, 工作: 72, 財運: 60, 愛情: 58, 健康: 57, 家庭: 48 }));
    expect(mid).toEqual([
      { key: '工作', score: 72, kind: '高' },
      { key: '家庭', score: 48, kind: '低' },
    ]);
  });

  it('優先挑選四化、流曜與格局因子', () => {
    const f = (label: string, value: number, plain?: string): Factor => ({ label, value, why: `${label}說明`, plain });
    const factors = [
      f('底盤星曜', 3),
      f('廉貞化祿入命宮', 15, '事業有機會往上'),
      f('破軍化權入遷移宮', 12),
      f('流羊入夫妻宮', -10, '感情上容易口角'),
      f('紫府朝垣', 8),
      f('普通加減', 20),
    ];
    const picked = pickReasonFactors(factors, 4);
    expect(picked.map((x) => x.label)).toEqual(['廉貞化祿入命宮', '破軍化權入遷移宮', '流羊入夫妻宮', '紫府朝垣']);
    expect(factors.filter(isHighlightFactor)).toHaveLength(4);
    expect(formatReason(factors[1])).toBe('廉貞化祿入命宮');
  });

  it('focusDetail 整理分數、理由、受影響類別與建議', () => {
    const cat = (key: CatKey, score: number, extra: Partial<CatResult> = {}): CatResult => ({
      key, score, pos: 1, neg: 0, label: key, tone: 'mix', rating: score >= 70 ? '偏旺' : score <= 35 ? '偏弱' : '平穩',
      factors: extra.factors ?? [], energyWhy: '', summary: '摘要',
      plain: { good: '', caution: '', advice: extra.plain?.advice ?? '宜穩妥安排，先顧本業。', headline: '' },
      ziwei: { score, pos: 1, neg: 0, factors: [] }, weight: 1, ...extra,
    });
    const r = {
      kind: 'year', title: '2018年', range: '', mingIndex: 0, stem: '', branch: '', gz: '', dominant: [], horoDate: '', weight: 1,
      cats: [
        cat('總運', 58, { factors: [{ label: '貪狼化忌入夫妻宮', value: -18, why: '感情宮受沖', plain: '感情容易生變' }] }),
        cat('工作', 80, { factors: [] }),
        cat('財運', 62, { factors: [] }),
        cat('愛情', 40, { factors: [] }),
        cat('健康', 50, { factors: [] }),
        cat('家庭', 36, { factors: [] }),
      ],
    } as FortuneResult;
    const d = focusDetail(r);
    expect(d.score).toBe(58);
    expect(d.reasons[0]).toContain('貪狼化忌入夫妻宮');
    expect(d.cats.map((c) => c.key)).toEqual(['工作', '家庭', '愛情']);
    expect(d.advice).toBe('宜穩妥安排，先顧本業。');
  });

  it('focusDetail 指定 side=low 時，只優先列出所選類別的扣分因子、補出偏低類別並優先顯示 caution', () => {
    const cat = (key: CatKey, score: number, extra: Partial<CatResult> = {}): CatResult => ({
      key, score, pos: 1, neg: 1, label: key, tone: 'mix', rating: score >= 70 ? '良好' : score < 45 ? '欠佳' : '平穩',
      factors: extra.factors ?? [], energyWhy: '', summary: '摘要',
      plain: { good: '', caution: extra.plain?.caution ?? '', advice: extra.plain?.advice ?? '正向建議。', headline: '' },
      ziwei: { score, pos: 1, neg: 1, factors: [] }, weight: 1, ...extra,
    });
    const r = {
      kind: 'year', title: '2033年', range: '', mingIndex: 0, stem: '', branch: '', gz: '', dominant: [], horoDate: '', weight: 1,
      cats: [
        cat('總運', 48, {
          factors: [
            { label: '流年巨門化權入大限命宮（三權）', value: 9, why: '權' },
            { label: '運羊入流命宮', value: -5.3, why: '羊' },
            { label: '流羊入流命宮（煞坐流命 ×0.6）', value: -4.5, why: '煞' },
            { label: '火星（底盤）（煞坐流命 ×0.6）', value: -3.4, why: '火' },
          ],
          plain: { good: '', caution: '運羊入命宮：過程較容易碰到阻礙。', advice: '流年巨門化權：先寫再送。', headline: '' },
        }),
        cat('工作', 75, { factors: [{ label: '流年破軍化祿入流官祿（三祿）', value: 18, why: '祿' }] }),
        cat('愛情', 73, { factors: [{ label: '流年巨門化權入流夫妻（三權）', value: 16, why: '權' }] }),
        cat('財運', 70, { factors: [{ label: '流年太陰化科入流財帛（三科）', value: 12, why: '科' }] }),
        cat('健康', 48, { factors: [] }),
        cat('家庭', 62, { factors: [] }),
      ],
    } as FortuneResult;
    const lowD = focusDetail(r, '總運', undefined, 'low');
    expect(lowD.reasons).toEqual([
      '運羊入流命宮（−5.3）',
      '流羊入流命宮（煞坐流命 ×0.6）（−4.5）',
      '火星（底盤）（煞坐流命 ×0.6）（−3.4）',
    ]);
    expect(lowD.cats[0]).toEqual({ key: '健康', score: 48, kind: '偏低' });
    expect(lowD.advice).toBe('運羊入命宮：過程較容易碰到阻礙。');

    const highD = focusDetail(r, '總運', undefined, 'high');
    expect(highD.reasons[0]).toBe('流年巨門化權入大限命宮（三權）（+9.0）');
    expect(highD.advice).toBe('流年巨門化權：先寫再送。');
  });
});
