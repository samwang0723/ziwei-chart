import { describe, expect, it } from 'vitest';
import { buildBazi } from '../src/lib/bazi';
import {
  CHENG_MAX, CHENG_MIN, DAY_QIAN, FEMALE_SONGS, HOUR_QIAN, MALE_SONGS, MONTH_QIAN, YEAR_QIAN,
  formatQian, hourBranchOf, nextGanZhi, resolveLeapMonth, weighBone, weighBoneFromBazi,
} from '../src/lib/chenggu';
import { normalizeBirth } from '../src/lib/input';

const STEMS = '甲乙丙丁戊己庚辛壬癸';
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
const ALL_GZ = Array.from({ length: 60 }, (_, i) => STEMS[i % 10] + BRANCHES[i % 12]);

describe('稱骨查表', () => {
  it('六十甲子、十二月、三十日、十二時辰都有重量', () => {
    expect(Object.keys(YEAR_QIAN).sort()).toEqual([...ALL_GZ].sort());
    expect(MONTH_QIAN.slice(1)).toHaveLength(12);
    expect(DAY_QIAN.slice(1)).toHaveLength(30);
    expect(Object.keys(HOUR_QIAN)).toEqual([...BRANCHES]);
    for (const q of [...Object.values(YEAR_QIAN), ...MONTH_QIAN.slice(1), ...DAY_QIAN.slice(1), ...Object.values(HOUR_QIAN)]) {
      expect(q).toBeGreaterThan(0);
    }
  });

  it('理論最小二兩一、最大七兩一，每一檔都有男女歌', () => {
    const min = Math.min(...Object.values(YEAR_QIAN)) + Math.min(...MONTH_QIAN.slice(1)) + Math.min(...DAY_QIAN.slice(1)) + Math.min(...Object.values(HOUR_QIAN));
    const max = Math.max(...Object.values(YEAR_QIAN)) + Math.max(...MONTH_QIAN.slice(1)) + Math.max(...DAY_QIAN.slice(1)) + Math.max(...Object.values(HOUR_QIAN));
    expect(min).toBe(CHENG_MIN);
    expect(max).toBe(CHENG_MAX);
    for (let q = CHENG_MIN; q <= CHENG_MAX; q++) {
      expect(MALE_SONGS[q]?.poem).toHaveLength(4);
      expect(FEMALE_SONGS[q]?.poem).toHaveLength(4);
      expect(MALE_SONGS[q].vernacular.length).toBeGreaterThan(12);
      expect(MALE_SONGS[q].reading.length).toBeGreaterThan(12);
    }
  });

  it('formatQian', () => {
    expect(formatQian(6)).toBe('六錢');
    expect(formatQian(10)).toBe('一兩');
    expect(formatQian(16)).toBe('一兩六錢');
    expect(formatQian(48)).toBe('四兩八錢');
    expect(formatQian(21)).toBe('二兩一錢');
    expect(formatQian(71)).toBe('七兩一錢');
  });

  it('核對通行表幾個關鍵年柱：癸亥六錢、甲子一兩二、己卯戊午一兩九', () => {
    expect(YEAR_QIAN['癸亥']).toBe(6);
    expect(YEAR_QIAN['甲子']).toBe(12);
    expect(YEAR_QIAN['己卯']).toBe(19);
    expect(YEAR_QIAN['戊午']).toBe(19);
    expect(YEAR_QIAN['庚申']).toBe(8);
    expect(YEAR_QIAN['乙亥']).toBe(9);
  });
});

describe('範例命盤與文獻算例', () => {
  it('山姆 1983-07-23 08:30 男：農曆癸亥年六月十四辰時，總重四兩八錢', () => {
    const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30 });
    const r = weighBone({ y: nb.y, m: nb.m, d: nb.d, h: nb.h, mi: nb.mi, gender: '男', timeIndex: nb.timeIndex });
    expect(nb.timeIndex).toBe(4);
    expect(r.yearGz).toBe('癸亥');
    expect(r.lunarMonth).toBe(6);
    expect(r.lunarDay).toBe(14);
    expect(r.hourBranch).toBe('辰');
    expect(r.lunarDayName).toBe('十四');
    expect(r.parts.map((p) => p.qian)).toEqual([6, 16, 17, 9]);
    expect(r.totalQian).toBe(48);
    expect(r.totalText).toBe('四兩八錢');
    expect(r.male.poem[0]).toBe('幼年運道未曾亨');
    expect(r.male.poem[3]).toBe('一身事業晚年成');
    expect(r.male.title).toBe('事業晚成');
    const bz = buildBazi(nb.y, nb.m, nb.d, nb.h, nb.mi, '男');
    expect(weighBoneFromBazi(bz).totalQian).toBe(48);
  });

  it('通行算例：甲子年正月初一子時＝三兩九錢', () => {
    // 1984-02-02 是甲子年正月初一；子時取 00:30
    const r = weighBone({ y: 1984, m: 2, d: 2, h: 0, mi: 30, gender: '男' });
    expect(r.yearGz).toBe('甲子');
    expect(r.lunarMonth).toBe(1);
    expect(r.lunarDay).toBe(1);
    expect(r.hourBranch).toBe('子');
    expect(r.parts.map((p) => p.qian)).toEqual([12, 6, 5, 16]);
    expect(r.totalQian).toBe(39);
    expect(r.totalText).toBe('三兩九錢');
    expect(r.male.poem[0]).toBe('此命終身運不通');
  });

  it('InsightBaZi 算例：乙亥年四月十六巳時＝四兩二錢', () => {
    const r = weighBone({ y: 1995, m: 5, d: 15, h: 10, mi: 0, gender: '男' });
    expect(r.yearGz).toBe('乙亥');
    expect(r.lunarMonth).toBe(4);
    expect(r.lunarDay).toBe(16);
    expect(r.hourBranch).toBe('巳');
    expect(r.parts.map((p) => p.qian)).toEqual([9, 9, 8, 16]);
    expect(r.totalQian).toBe(42);
    expect(r.totalText).toBe('四兩二錢');
    expect(r.male.poem[0]).toBe('得寬懷處且寬懷');
  });

  it('ifuun 算例：1980 正月初一寅時＝二兩六錢', () => {
    const r = weighBone({ y: 1980, m: 2, d: 16, h: 4, mi: 23, gender: '男' });
    expect(r.yearGz).toBe('庚申');
    expect(r.lunarMonth).toBe(1);
    expect(r.lunarDay).toBe(1);
    expect(r.hourBranch).toBe('寅');
    expect(r.totalQian).toBe(26);
    expect(r.totalText).toBe('二兩六錢');
  });

  it('切換時辰會改骨重', () => {
    const chen = weighBone({ y: 1983, m: 7, d: 23, h: 8, mi: 30, gender: '男', timeIndex: 4 });
    const xu = weighBone({ y: 1983, m: 7, d: 23, h: 20, mi: 0, gender: '男', timeIndex: 10 });
    expect(chen.hourBranch).toBe('辰');
    expect(xu.hourBranch).toBe('戌');
    expect(xu.parts[3].qian).toBe(6);
    expect(xu.totalQian).toBe(chen.totalQian - 9 + 6);
  });

  it('女命預設用女命歌，且可讀到通行男命歌', () => {
    const r = weighBone({ y: 1983, m: 7, d: 23, h: 8, mi: 30, gender: '女' });
    expect(r.gender).toBe('女');
    expect(r.totalQian).toBe(48);
    expect(r.female.poem[0]).toBe('一朵鮮花鏡中開');
    expect(r.male.poem[0]).toBe('幼年運道未曾亨');
  });
});

describe('年界、閏月、晚子時', () => {
  it('立春後、春節前仍用前一個農曆年（稱骨不以立春換年）', () => {
    // 1983-02-10：立春後、春節前，八字年柱已是癸亥，農曆仍是壬戌年臘月
    const r = weighBone({ y: 1983, m: 2, d: 10, h: 8, mi: 0, gender: '男' });
    expect(r.yearGz).toBe('壬戌');
    expect(r.lunarMonth).toBe(12);
    expect(r.lunarDay).toBe(28);
  });

  it('閏月上半月歸本月、下半月歸次月', () => {
    const up = resolveLeapMonth(-4, 14, '庚子');
    const down = resolveLeapMonth(-4, 16, '庚子');
    expect(up).toEqual(expect.objectContaining({ month: 4, yearGz: '庚子' }));
    expect(down).toEqual(expect.objectContaining({ month: 5, yearGz: '庚子' }));
    const a = weighBone({ y: 2020, m: 6, d: 5, h: 8, mi: 0, gender: '男' }); // 閏四月十四
    const b = weighBone({ y: 2020, m: 6, d: 7, h: 8, mi: 0, gender: '男' }); // 閏四月十六
    expect(a.lunarMonth).toBe(4);
    expect(b.lunarMonth).toBe(5);
    expect(a.leapNote).toMatch(/上半月/);
    expect(b.leapNote).toMatch(/下半月/);
    expect(b.parts[1].qian).toBe(MONTH_QIAN[5]);
  });

  it('晚子時骨重日期進一日，時辰仍是子', () => {
    const late = weighBone({ y: 1983, m: 7, d: 23, h: 23, mi: 30, gender: '男', timeIndex: 12 });
    const next = weighBone({ y: 1983, m: 7, d: 24, h: 0, mi: 30, gender: '男', timeIndex: 0 });
    expect(late.hourBranch).toBe('子');
    expect(late.lateZiRolled).toBe(true);
    expect(late.lunarDay).toBe(next.lunarDay);
    expect(late.totalQian).toBe(next.totalQian);
    const sameDayChen = weighBone({ y: 1983, m: 7, d: 23, h: 8, mi: 30, gender: '男' });
    expect(late.lunarDay).not.toBe(sameDayChen.lunarDay);
  });

  it('hourBranchOf 與 nextGanZhi', () => {
    expect(hourBranchOf(8)).toBe('辰');
    expect(hourBranchOf(23, 12)).toBe('子');
    expect(hourBranchOf(0, 0)).toBe('子');
    expect(nextGanZhi('癸亥')).toBe('甲子');
    expect(nextGanZhi('甲子')).toBe('乙丑');
  });
});
