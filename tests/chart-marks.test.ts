import { describe, expect, it } from 'vitest';
import { STEMS, BRANCHES, STEM_ELEMENT, BRANCH_ELEMENT, ELEMENT_CLASS, elementOfChar, elementClass } from '../src/lib/consts';
import { sanfang, opposite, branchOfIndex, buildZiwei, indexOfBranch } from '../src/lib/ziwei';
import { normalizeBirth } from '../src/lib/input';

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
