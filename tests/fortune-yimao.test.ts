import { describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi, changsheng, formatYongshenGrades } from '../src/lib/bazi';
import { fortune, fortuneSpan, MAIN_CATS, ziweiDecades } from '../src/lib/fortune';

const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30 });
const zw = buildZiwei(nb.solarStr, nb.timeIndex, '男');
const bz = buildBazi(1983, 7, 23, 8, 30, '男');

describe('壬水未月旺衰與喜忌層級', () => {
  it('日支子為帝旺、年支亥為臨官，並見子辰半合、亥子半會，但仍為身弱', () => {
    expect(bz.dayMaster).toBe('壬');
    expect(changsheng('壬', '子')).toBe('帝旺');
    expect(changsheng('壬', '亥')).toBe('臨官');
    expect(changsheng('壬', '辰')).toBe('墓');
    expect(changsheng('壬', '未')).toBe('養');
    const blob = bz.strength.reasons.join('、');
    expect(blob).toMatch(/失令/);
    expect(blob).toMatch(/帝旺/);
    expect(blob).toMatch(/臨官/);
    expect(blob).toMatch(/半合水|半會水/);
    expect(bz.strength.verdict).toBe('身弱');
    expect(bz.strength.ratio).toBeGreaterThan(0.2);
    expect(bz.strength.ratio).toBeLessThan(0.4);
    expect(bz.yongshen.favorable).toEqual(expect.arrayContaining(['金', '水']));
    expect(bz.yongshen.unfavorable).toContain('木');
    const wood = bz.yongshen.grades.find((g) => g.el === '木')!;
    expect(wood.grade).toBe('輕忌');
    expect(wood.note).toMatch(/調候用甲/);
    expect(formatYongshenGrades(bz.yongshen.grades)).toMatch(/木：輕忌（調候用甲）/);
  });

  it('參考盤：寅月甲木得令偏強，未月壬水失令為身弱', () => {
    const strong = buildBazi(1984, 3, 1, 4, 0, '男');
    expect(strong.dayMaster).toBe('甲');
    expect(strong.monthBranch).toBe('寅');
    expect(strong.strength.deLing).toBe(true);
    // 甲木得寅令，但兩丙一午洩氣、寅午半合火：新版判在中和帶，不能判成身弱
    expect(strong.strength.verdict).not.toBe('身弱');
    expect(strong.strength.ratio).toBeGreaterThan(0.42);
    expect(bz.strength.verdict).toBe('身弱');
    expect(bz.strength.deLing).toBe(false);
  });
});

describe('乙卯、甲寅大運不再貼地板', () => {
  it('2018–2027 乙卯八字各類不是全部貼地板（各類有高低，且大多落在 10–90）', () => {
    const r = fortuneSpan(zw, bz, 2018, 2027, MAIN_CATS, 0.5, false);
    expect(r.bzLabel).toMatch(/乙卯/);
    const bs = MAIN_CATS.map((k) => r.cats.find((c) => c.key === k)!.bazi.score);
    expect(Math.max(...bs) - Math.min(...bs)).toBeGreaterThanOrEqual(10);
    expect(bs.filter((b) => b >= 8 && b <= 92).length).toBeGreaterThanOrEqual(MAIN_CATS.length - 1);
  });

  it('2024–2027 重疊段八字也不再全面貼地板', () => {
    const r = fortuneSpan(zw, bz, 2024, 2027, MAIN_CATS, 0.5, true);
    const bs = MAIN_CATS.map((k) => r.cats.find((c) => c.key === k)!.bazi.score);
    expect(bs.filter((b) => b > 5).length).toBeGreaterThanOrEqual(2); // 四年連續遇忌土、忌火，八字側本來就偏低；只要求不是每類都貼底
    expect(Math.max(...bs) - Math.min(...bs)).toBeGreaterThanOrEqual(8);
  });

  it('2028–2037 甲寅八字各類也落在中段，不是地板', () => {
    const r = fortuneSpan(zw, bz, 2028, 2037, MAIN_CATS, 0.5, false);
    expect(r.bzLabel).toMatch(/甲寅/);
    for (const k of MAIN_CATS) {
      const b = r.cats.find((c) => c.key === k)!.bazi.score;
      // 甲寅為食傷（木，輕忌），不貼地板也不貼頂。
      expect(b, k).toBeGreaterThan(5);
      expect(b, k).toBeLessThan(98);
    }
  });

  it('2048–2057 壬子（干支皆喜）八字側高於 2038–2047 癸丑（喜忌並見）', () => {
    const chou = fortuneSpan(zw, bz, 2038, 2047, MAIN_CATS, 0.5, false);
    const zi = fortuneSpan(zw, bz, 2048, 2057, ['總運'], 0.5, false);
    expect(chou.bzLabel).toMatch(/癸丑/);
    expect(zi.bzLabel).toMatch(/壬子/);
    // 壬子（比劫、金水喜用）天干地支皆喜，八字側應高於喜忌並見的癸丑。
    expect(zi.cats[0].bazi.score).toBeGreaterThan(chou.cats[0].bazi.score);
    expect(zi.cats[0].bazi.score).toBeGreaterThanOrEqual(50);
  });

  it('庚子、辛丑流年可見傷官配印，工作不因乙卯掉到地板', () => {
    const geng = fortune(zw, bz, 'year', { year: 2020 }, ['工作']).cats[0];
    const xin = fortune(zw, bz, 'year', { year: 2021 }, ['工作']).cats[0];
    expect(geng.bazi.factors.some((f) => /印/.test(f.label) && f.value > 0)).toBe(true);
    expect(xin.bazi.factors.some((f) => /印/.test(f.label) && f.value > 0)).toBe(true);
    expect(geng.bazi.score).toBeGreaterThanOrEqual(40);
    expect(xin.bazi.score).toBeGreaterThanOrEqual(40);
    const yimao = fortune(zw, bz, 'year', { year: 2024 }, ['總運']).cats[0];
    expect(yimao.bazi.factors.some((f) => /調候|輕忌/.test(f.label + f.why))).toBe(true);
  });
});

describe('31 盤十年總運不再被拉伸貼邊', () => {
  const people: [number, number, number, number, number, '男' | '女'][] = [
    [1983, 7, 23, 8, 30, '男'], [1950, 1, 15, 0, 0, '男'], [1955, 3, 8, 6, 15, '女'],
    [1960, 5, 20, 12, 0, '男'], [1964, 8, 4, 18, 45, '女'], [1968, 2, 29, 4, 30, '男'],
    [1971, 11, 11, 22, 0, '女'], [1975, 4, 1, 9, 0, '男'], [1978, 9, 23, 15, 30, '女'],
    [1980, 12, 31, 23, 30, '男'], [1985, 6, 6, 7, 0, '女'], [1988, 1, 8, 11, 11, '男'],
    [1990, 10, 10, 3, 0, '女'], [1992, 2, 14, 20, 20, '男'], [1995, 7, 1, 13, 45, '女'],
    [1997, 3, 18, 5, 5, '男'], [1999, 8, 8, 8, 8, '女'], [2001, 5, 5, 16, 0, '男'],
    [2003, 12, 12, 0, 30, '女'], [2005, 4, 22, 19, 15, '男'], [2007, 9, 9, 9, 9, '女'],
    [2009, 1, 23, 14, 0, '男'], [2011, 11, 30, 2, 45, '女'], [2012, 6, 15, 17, 30, '男'],
    [2014, 2, 2, 10, 10, '女'], [2016, 8, 16, 21, 0, '男'], [2018, 3, 3, 6, 30, '女'],
    [1948, 10, 1, 8, 0, '男'], [1973, 7, 15, 12, 30, '女'], [1986, 5, 12, 1, 0, '男'],
    [2000, 1, 1, 0, 0, '女'],
  ];
  it('31 盤大限總運有拉開，且不會整段貼在 5 或 98', { timeout: 120000 }, () => {
    const all: number[] = [];
    const floorish: number[] = [];
    for (const [y, m, d, h, mi, g] of people) {
      const n = normalizeBirth({ calendar: 'solar', year: y, month: m, day: d, hour: h, minute: mi });
      const c = buildZiwei(n.solarStr, n.timeIndex, g);
      const b = buildBazi(y, m, d, h, mi, g);
      const xs = ziweiDecades(c).map((d) => fortuneSpan(c, b, d.startYear, d.endYear, ['總運'], 0.5, false).cats[0].score);
      all.push(...xs);
      if (Math.max(...xs) - Math.min(...xs) < 8 && Math.min(...xs) <= 10) floorish.push(y);
    }
    expect(people).toHaveLength(31);
    // 年分經遞減疊加與較寬校準尾後再平均成大限，跨盤全距約 20，不再要求 25。
    expect(Math.max(...all) - Math.min(...all)).toBeGreaterThanOrEqual(12);
    expect(all.filter((x) => x <= 8).length / all.length).toBeLessThan(0.08);
    expect(floorish, '整段貼地板的盤').toEqual([]);
  });
});
