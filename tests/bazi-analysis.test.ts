import { describe, it, expect } from 'vitest';
import { buildBazi } from '../src/lib/bazi';
import { deriveChart, evaluateYear, buildBaziReport, round1, scoreLabel, strengthLabel, sanheJiPenalty } from '../src/lib/bazi-analysis';

// 1983-07-23 08:30 男（癸亥 己未 壬子 甲辰）——命主自己同意公開的範例盤
const sam = () => buildBazi(1983, 7, 23, 8, 30, '男');

/** 使用者原 Python（evaluate_year）以 python3 實跑的輸出，逐字釘住。 */
const PY_CASES = [
  { dy: '乙卯', y: '丙午', score: 34.4, vol: 30, tags: ['沖夫妻宮/根基動盪'] },
  { dy: '乙卯', y: '丁未', score: 41.5, vol: 15, tags: ['地支相害（留意人際/健康）'] },
  { dy: '甲寅', y: '戊申', score: 66.8, vol: 15, tags: ['地支相害（留意人際/健康）', '申子辰三合喜用局'] },
  { dy: '甲寅', y: '辛亥', score: 74.5, vol: 0, tags: ['透出調候用神(辛)'] },
];
/** 同一支 Python 跑 2021–2031（大運 2018 乙卯、2028 甲寅）。2023 癸卯見下方說明。 */
const PY_TABLE: Record<number, [string, number, number]> = {
  2021: ['辛丑', 57.6, 30], 2022: ['壬寅', 59.7, 0], 2023: ['癸卯', 51.9, 15], 2024: ['甲辰', 55.4, 0], 2025: ['乙巳', 43.3, 30],
  2026: ['丙午', 34.4, 30], 2027: ['丁未', 41.5, 15], 2028: ['戊申', 66.8, 15], 2029: ['己酉', 60.8, 0], 2030: ['庚戌', 51.6, 30], 2031: ['辛亥', 74.5, 0],
};

describe('八字命書：每張盤推導', () => {
  it('命主盤推出與原式 USER_CHART 完全相同', () => {
    const c = deriveChart(sam());
    expect(c.natalZhi).toEqual(['亥', '未', '子', '辰']);
    expect(c.dayZhi).toBe('子');
    expect(c.kongWang).toEqual(['寅', '卯']);
    expect(c.yearKong).toEqual(['子', '丑']);
    expect(c.tiaohouGan).toEqual(['辛', '甲']);
    expect(c.wuxingScore).toEqual({ 水: 18, 金: 20, 木: -10, 土: -15, 火: -18 });
  });
  it('大運用 lunar-javascript getYun：2018 乙卯、2028 甲寅', () => {
    const b = sam();
    expect(b.dayun.find((d) => d.startYear === 2018)?.gz).toBe('乙卯');
    expect(b.dayun.find((d) => d.startYear === 2028)?.gz).toBe('甲寅');
  });
});

describe('evaluate_year 移植', () => {
  const c = deriveChart(sam());
  for (const k of PY_CASES) {
    it(`${k.dy} 運 ${k.y} 年 = Python`, () => {
      const r = evaluateYear(k.dy[0], k.dy[1], k.y[0], k.y[1], c);
      expect(r.吉凶分).toBe(k.score);
      expect(r.變動值).toBe(k.vol);
      expect(r.關鍵標籤).toEqual(k.tags);
    });
  }
  it('忌神三合按五行忌度比例扣分：木 −10 → −6', () => {
    expect(sanheJiPenalty(-10)).toBe(-6);
    expect(sanheJiPenalty(-18)).toBe(-10.8);
    expect(sanheJiPenalty(-20)).toBe(-12);
    expect(sanheJiPenalty(-15)).toBe(-9);
  });
  it('2021–2031 與 Python 一致；唯 2023 癸卯因亥卯未三合（木輕忌）多扣 6，標成平中帶動', () => {
    const rep = buildBaziReport(sam(), 2026);
    for (const r of rep.years.rows) {
      const [gz, sc, vol] = PY_TABLE[r.year];
      expect(r.gz).toBe(gz);
      expect(r.vol).toBe(vol);
      expect(r.score).toBe(r.year === 2023 ? 45.9 : sc);
    }
    const y = rep.years.rows.find((r) => r.year === 2023)!;
    expect(y.tags).toContain('亥卯未三合忌神局（輕忌）');
    expect(y.label).toBe('平中帶動');
    expect(y.areas).toContain('平中帶動');
    expect(y.areas).not.toContain('凶');
    expect(y.trend).toContain('輕忌成局');
    expect(strengthLabel(45.9, 15)).toBe('平中帶動');
    expect(strengthLabel(45.9, 0)).toBe('平');
    const y25 = rep.years.rows.find((r) => r.year === 2025)!;
    expect(y25.label).toBe('平中帶動');
    expect((y25.trend.match(/想法與變動增加/g) || []).length).toBe(1);
  });
  it('round1 對齊 Python round', () => {
    expect(round1(0.25)).toBe(0.2);
    expect(round1(0.35)).toBe(0.3); // 0.35 的二進位實值略小於 0.35
    expect(round1(0.75)).toBe(0.8);
    expect(round1(2.25)).toBe(2.2);
    expect(round1(34.44)).toBe(34.4);
  });
  it('分數標籤門檻', () => {
    expect([74.5, 66.8, 57.6, 51.6, 43.3, 34.4].map(scoreLabel)).toEqual(['大吉', '吉', '中吉', '中平', '平', '凶']);
  });
});

describe('命書各段', () => {
  it('命主盤段落齊全、接近範本', () => {
    const rep = buildBaziReport(sam(), 2026);
    expect(rep.natal.map((p) => p.h)).toEqual(['四柱結構', '格局與旺衰', '喜忌與調候', '原局特殊點']);
    expect(rep.natal[0].t).toContain('癸亥年（劫比）');
    expect(rep.natal[0].t).toContain('壬子日（元劫）');
    expect(rep.natal[1].t).toContain('正官格');
    expect(rep.topics).toHaveLength(7);
    const kh = rep.kong.points.map((p) => p.h);
    expect(kh).toEqual(['虛而不實、勢微非絕', '逢空看忌喜', '沖空、合空、填實（民俗說法）']);
    expect(rep.kong.points[2].t).toContain('民俗');
    expect(rep.kong.ending).toContain('空亡是提示，不是定局');
    expect(rep.kong.conclusion).toContain('勢微非絕');
    expect(rep.kong.conclusion).not.toMatch(/接下來\d+年一場空[^：]*$/);
    expect(rep.dayunStructures.map((d) => d.gz)).toEqual(['乙卯', '甲寅']);
    const yibo = rep.dayunStructures[0];
    expect(yibo.基調).toMatch(/刑|害|三合/);
    expect(yibo.基調).toContain('貫穿整十年');
    expect(yibo.主題).toContain('傷官');
    expect(yibo.主題).toMatch(/通根|虛浮/);
    expect(yibo.節奏參考).toContain('參考刻度');
    expect(yibo.節奏參考).toContain('非鐵律');
    expect(yibo.應期).toMatch(/2026|2025/);
    expect(JSON.stringify(rep.dayunStructures)).not.toMatch(/風水|擺設|財位|床頭/);
    expect(rep.years.intro).toContain('乙卯大運');
    expect(rep.years.intro).toContain('2028交入甲寅大運');
    expect(rep.questions[0]).toContain('2026丙午');
    const y22 = rep.years.rows.find((r) => r.year === 2022)!;
    expect(y22.trend).toContain('勢微而非絕');
    expect(y22.trend).toContain('填實');
    expect(y22.score).toBe(59.7);
  });
  const births: [number, number, number, number, number, '男' | '女'][] = [
    [1990, 2, 10, 14, 0, '女'], [1975, 11, 3, 22, 15, '男'], [2001, 9, 9, 5, 10, '女'], [2020, 3, 1, 12, 0, '女'], [1948, 12, 31, 23, 30, '男'],
  ];
  for (const b of births) {
    it(`其他盤不崩、無 undefined：${b.join('-')}`, () => {
      const rep = buildBaziReport(buildBazi(...b), 2026);
      const txt = JSON.stringify({ ...rep, chart: undefined, years: { ...rep.years, rows: rep.years.rows.map((r) => ({ ...r, ev: undefined })) } });
      expect(txt).not.toMatch(/undefined|NaN|null/);
      expect(rep.years.rows).toHaveLength(11);
      for (const r of rep.years.rows) { expect(r.score).toBeGreaterThanOrEqual(0); expect(r.score).toBeLessThanOrEqual(100); }
      const ws = Object.values(rep.chart.wuxingScore);
      expect(ws.every((v) => v >= -20 && v <= 20)).toBe(true);
    });
  }
});
