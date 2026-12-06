import { describe, expect, it } from 'vitest';
import { STEMS, BRANCHES, STEM_ELEMENT, BRANCH_ELEMENT, ELEMENT_CLASS, elementOfChar, elementClass } from '../src/lib/consts';
import { sanfang, opposite, branchOfIndex, buildZiwei, indexOfBranch } from '../src/lib/ziwei';
import { normalizeBirth } from '../src/lib/input';
import { innerAnchor, onRectBorder, sanfangSegs, type Rect } from '../src/lib/sanfangLines';

const HE = [
  ['申', '子', '辰'],
  ['寅', '午', '戌'],
  ['巳', '酉', '丑'],
  ['亥', '卯', '未'],
];

describe('三方四正', () => {
  it('本宮、兩個三合、對宮各一，且對宮為 +6', () => {
    for (let i = 0; i < 12; i++) {
      const [self, a, b, opp] = sanfang(i);
      expect(self).toBe(i);
      expect(new Set([self, a, b, opp]).size).toBe(4);
      expect(opp).toBe(opposite(i));
      expect(opp).toBe((i + 6) % 12);
      const brs = [self, a, b].map(branchOfIndex);
      const group = HE.find((g) => g.includes(brs[0]));
      expect(group).toBeDefined();
      expect(group).toEqual(expect.arrayContaining(brs));
    }
  });

  it('範例盤命宮在卯，三方四正為亥卯未與對宮酉', () => {
    const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30 });
    const zw = buildZiwei(nb.solarStr, nb.timeIndex, '男');
    expect(zw.palaces[zw.soulIndex].branch).toBe('卯');
    const [self, a, b, opp] = sanfang(zw.soulIndex);
    const names = [self, a, b, opp].map((i) => zw.palaces[i].branch).sort();
    expect(names).toEqual(['亥', '卯', '未', '酉'].sort());
    expect(zw.palaces[opp].branch).toBe('酉');
    expect(indexOfBranch('卯')).toBe(zw.soulIndex);
  });
});

describe('五行顏色對應', () => {
  it('十干十二支都對到正確的五行與 class', () => {
    const cls = { 木: 'e-wood', 火: 'e-fire', 土: 'e-earth', 金: 'e-metal', 水: 'e-water' };
    for (const s of STEMS) {
      expect(elementOfChar(s)).toBe(STEM_ELEMENT[s]);
      expect(elementClass(s)).toBe(cls[STEM_ELEMENT[s] as keyof typeof cls]);
    }
    for (const b of BRANCHES) {
      expect(elementOfChar(b)).toBe(BRANCH_ELEMENT[b]);
      expect(elementClass(b)).toBe(cls[BRANCH_ELEMENT[b] as keyof typeof cls]);
    }
    expect(elementOfChar('甲')).toBe('木');
    expect(elementClass('庚')).toBe('e-metal');
    expect(elementClass('子')).toBe('e-water');
    expect(elementClass('戌')).toBe('e-earth');
    expect(elementClass('?')).toBe('');
    expect(ELEMENT_CLASS['火']).toBe('e-fire');
  });

  it('範例盤四柱用色：癸亥水、己未土、壬子水、甲木辰土', () => {
    expect(['癸', '亥', '壬', '子'].map(elementClass)).toEqual(['e-water', 'e-water', 'e-water', 'e-water']);
    expect(['己', '未', '辰'].map(elementClass)).toEqual(['e-earth', 'e-earth', 'e-earth']);
    expect(elementClass('甲')).toBe('e-wood');
  });
});

describe('文墨式三方四正錨點', () => {
  const C: Rect = { left: 100, top: 100, width: 200, height: 200 };
  const cell = (left: number, top: number, width = 100, height = 100): Rect => ({ left, top, width, height });
  const cells: Record<string, Rect> = {
    巳: cell(0, 0), 午: cell(100, 0), 未: cell(200, 0), 申: cell(300, 0),
    辰: cell(0, 100), 酉: cell(300, 100),
    卯: cell(0, 200), 戌: cell(300, 200),
    寅: cell(0, 300), 丑: cell(100, 300), 子: cell(200, 300), 亥: cell(300, 300),
  };

  it('邊宮取與中央相鄰邊的中點，角宮取貼著中央的內角', () => {
    expect(innerAnchor(C, cells.卯)).toEqual({ x: 100, y: 250 });
    expect(innerAnchor(C, cells.辰)).toEqual({ x: 100, y: 150 });
    expect(innerAnchor(C, cells.未)).toEqual({ x: 250, y: 100 });
    expect(innerAnchor(C, cells.午)).toEqual({ x: 150, y: 100 });
    expect(innerAnchor(C, cells.酉)).toEqual({ x: 300, y: 150 });
    expect(innerAnchor(C, cells.戌)).toEqual({ x: 300, y: 250 });
    expect(innerAnchor(C, cells.丑)).toEqual({ x: 150, y: 300 });
    expect(innerAnchor(C, cells.子)).toEqual({ x: 250, y: 300 });
    expect(innerAnchor(C, cells.亥)).toEqual({ x: 300, y: 300 });
    expect(innerAnchor(C, cells.巳)).toEqual({ x: 100, y: 100 });
    expect(innerAnchor(C, cells.寅)).toEqual({ x: 100, y: 300 });
    expect(innerAnchor(C, cells.申)).toEqual({ x: 300, y: 100 });
    for (const r of Object.values(cells)) expect(onRectBorder(C, innerAnchor(C, r))).toBe(true);
  });

  it('格子與中央有 1px 縫時，錨點仍落在中央邊框上', () => {
    const gap: Record<string, Rect> = {
      卯: cell(0, 201, 99, 99),
      未: cell(201, 0, 99, 99),
      亥: cell(301, 301, 99, 99),
      酉: cell(301, 101, 99, 99),
    };
    expect(innerAnchor(C, gap.卯)).toEqual({ x: 100, y: 250.5 });
    expect(innerAnchor(C, gap.未)).toEqual({ x: 250.5, y: 100 });
    expect(innerAnchor(C, gap.亥)).toEqual({ x: 300, y: 300 });
    expect(innerAnchor(C, gap.酉)).toEqual({ x: 300, y: 150.5 });
    for (const r of Object.values(gap)) expect(onRectBorder(C, innerAnchor(C, r))).toBe(true);
  });

  it('命宮卯畫三角形亥卯未，再加對宮酉一線，四端都在中央邊框', () => {
    const self = innerAnchor(C, cells.卯);
    const he1 = innerAnchor(C, cells.未);
    const he2 = innerAnchor(C, cells.亥);
    const opp = innerAnchor(C, cells.酉);
    const segs = sanfangSegs(self, he1, he2, opp);
    expect(segs).toHaveLength(4);
    expect(segs[0]).toEqual([100, 250, 250, 100]);
    expect(segs[1]).toEqual([250, 100, 300, 300]);
    expect(segs[2]).toEqual([300, 300, 100, 250]);
    expect(segs[3]).toEqual([100, 250, 300, 150]);
    for (const [x1, y1, x2, y2] of segs) {
      expect(onRectBorder(C, { x: x1, y: y1 })).toBe(true);
      expect(onRectBorder(C, { x: x2, y: y2 })).toBe(true);
    }
  });
});
