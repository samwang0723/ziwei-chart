import { describe, it, expect } from 'vitest';
import KB from '../src/kb/baziAnalysis.json';
import { buildBazi } from '../src/lib/bazi';
import { deriveChart, evaluateYear, buildBaziReport, round1, scoreLabel, strengthLabel, sanheJiPenalty, kongWangK } from '../src/lib/bazi-analysis';

// 1983-07-23 08:30 男（癸亥 己未 壬子 甲辰）——命主自己同意公開的範例盤
const sam = () => buildBazi(1983, 7, 23, 8, 30, '男');

/**
 * 使用者 Python（evaluate_year）的輸出，逐字釘住。
 * 原式空亡係數兩者都是 0.5；2026-12 依使用者「忌神逢空要明顯一點」改為忌神 0.25、喜神 0.5，
 * 並把三合補成四個完整三合（忌神局按忌度比例扣）。下面的值是把 Python 同樣改過後，以 python3 重跑的結果
 * （私有檔 sam_eval_t20c.py）。原式（0.5／0.5、只有申子辰）的舊值：2026 34.4、2027 41.5、2028 66.8、2031 74.5。
 */
const PY_CASES = [
  { dy: '乙卯', y: '丙午', score: 36.9, vol: 30, tags: ['沖夫妻宮/根基動盪'] },
  { dy: '乙卯', y: '丁未', score: 44.2, vol: 15, tags: ['地支相害（留意人際/健康）'] },
  { dy: '甲寅', y: '戊申', score: 71.7, vol: 15, tags: ['地支相害（留意人際/健康）', '申子辰三合喜用局'] },
  { dy: '甲寅', y: '己酉', score: 71.7, vol: 0, tags: ['酉辰六合喜用（化金）'] },
  { dy: '甲寅', y: '辛亥', score: 80.7, vol: 0, tags: ['透出調候用神(辛)'] },
];
/** 同一支模型（直覺刻度 base 64、大運 0.45／流年 0.70、六合喜用 +6／助力 +3、空亡方案 B）跑 2021–2031。 */
const PY_TABLE: Record<number, [string, number, number]> = {
  2021: ['辛丑', 61.8, 30], 2022: ['壬寅', 62.4, 0], 2023: ['癸卯', 50.4, 15], 2024: ['甲辰', 58.4, 0], 2025: ['乙巳', 46.2, 30],
  2026: ['丙午', 36.9, 30], 2027: ['丁未', 44.2, 15], 2028: ['戊申', 71.7, 15], 2029: ['己酉', 71.7, 0], 2030: ['庚戌', 55.8, 30], 2031: ['辛亥', 80.7, 0],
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
  it('2021–2031 與（同樣改過的）Python 逐年一致，2023 也不再例外', () => {
    const rep = buildBaziReport(sam(), 2026);
    for (const r of rep.years.rows) {
      const [gz, sc, vol] = PY_TABLE[r.year];
      expect(r.gz).toBe(gz);
      expect(r.vol).toBe(vol);
      expect(r.score).toBe(sc);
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
  it('忌神三合按五行忌度比例扣分：木 −10 → −6', () => {
    expect(sanheJiPenalty(-10)).toBe(-6);
    expect(sanheJiPenalty(-18)).toBe(-10.8);
    expect(sanheJiPenalty(-20)).toBe(-12);
    expect(sanheJiPenalty(-15)).toBe(-9);
  });
  it('空亡方案 B：喜忌地支皆 ×0.25、喜干坐空 ×0.5、大運帶喜神逢空另扣 −6；沖害合解空只限流年', () => {
    const c = deriveChart(sam());
    expect(kongWangK(-10)).toBe(0.25);
    expect(kongWangK(18)).toBe(0.25);
    // 2022 壬寅（無寅亥六合時）：寅落空亡（忌 −10→−2.5，+3.15），同柱壬水喜神（+18→+9，−2.52），淨影響 +0.6；乙卯大運純忌逢空 +2.0
    const e22NoHe = evaluateYear('乙', '卯', '壬', '寅', { ...c, natalZhi: ['未', '子', '辰'] });
    const k = Object.fromEntries(e22NoHe.kong.map((x) => [x.who, x]));
    expect(k['流年'].cleared).toBe(false);
    expect(k['流年'].before).toBe(-10);
    expect(k['流年'].after).toBe(-2.5);
    expect(k['流年'].ganXi).toEqual({ gan: '壬', element: '水', before: 18, after: 9, k: 0.5 });
    expect(k['流年'].effect).toBe(0.6); // 0.7×0.6×7.5 − 0.7×0.4×9 = +0.63 → 0.6
    expect(k['流年'].tag).toBe('忌支逢空・喜干坐空（+0.6）');
    expect(k['大運'].effect).toBe(2); // 0.45×0.6×7.5 = 2.025 → 2.0，純忌神大運逢空不扣踩空分
    expect(k['大運'].tag).toBe('大運忌神逢空（減損 +2.0）');
    // 原局有亥時，2022 壬寅因寅亥六合解流年空亡；2023 癸卯因害＋三合解流年空亡
    const e22 = evaluateYear('乙', '卯', '壬', '寅', c);
    expect(e22.kong.find((x) => x.who === '流年')!.cleared).toBe(true);
    const e23 = evaluateYear('乙', '卯', '癸', '卯', c);
    const y23 = e23.kong.find((x) => x.who === '流年')!;
    expect(y23.cleared).toBe(true);
    expect(y23.effect).toBe(0);
    expect(y23.tag).toBe('忌神逢空・沖合解空');
    // 關鍵標籤維持整潔，空亡標籤另列
    expect(e22.關鍵標籤).toEqual([]);

    // 喜神逢空大運（例：1959-08-06 庚申日空子丑，乙丑／甲子連走 20 年空亡）
    const ko = buildBazi(1959, 8, 6, 20, 0, '男');
    const koCh = deriveChart(ko);
    const e26 = evaluateYear('乙', '丑', '丙', '午', koCh); // 乙喜+18 坐丑忌空−18 + 大運踩空−6
    expect(e26.parts.dayunKong).toBe(-6);
    expect(e26.吉凶分).toBe(51.4);
    expect(e26.kong[0].tag).toBe('大運忌支逢空・喜干坐空（−4.0）');
    const e29 = evaluateYear('甲', '子', '己', '酉', koCh); // 甲喜+18 坐子喜空+18 + 大運踩空−6
    expect(e29.parts.dayunKong).toBe(-6);
    expect(e29.吉凶分).toBe(43.5);
    expect(e29.kong[0].tag).toBe('大運喜神逢空（−11.3）');
    const koRep29 = buildBaziReport(ko, 2029);
    const row29 = koRep29.years.rows.find((r) => r.year === 2029)!;
    expect(row29.overlay.scene).toContain('逆流年');
  });
  it('round1 對齊 Python round', () => {
    expect(round1(0.25)).toBe(0.2);
    expect(round1(0.35)).toBe(0.3); // 0.35 的二進位實值略小於 0.35
    expect(round1(0.75)).toBe(0.8);
    expect(round1(2.25)).toBe(2.2);
    expect(round1(34.44)).toBe(34.4);
  });
  it('分數標籤門檻', () => {
    expect([80.7, 71.7, 61.8, 55.8, 46.2, 36.9].map(scoreLabel)).toEqual(['大吉', '吉', '中吉', '中平', '平', '凶']);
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
    expect(y22.score).toBe(62.4);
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
      for (const r of rep.years.rows) { expect(r.score).toBeGreaterThanOrEqual(20); expect(r.score).toBeLessThanOrEqual(100); }
      const ws = Object.values(rep.chart.wuxingScore);
      expect(ws.every((v) => v >= -20 && v <= 20)).toBe(true);
    });
  }
});

describe('大運補充：節奏、交脫期、轉折窗、人生階段、疊加情境（不影響分數）', () => {
  const rep = () => buildBaziReport(sam(), 2026);
  const row = (y: number) => rep().years.rows.find((r) => r.year === y)!;
  it('節奏參考：上五年看得到未落實、下五年落地事件，並保留非鐵律', () => {
    const d = rep().dayunStructures[0];
    expect(d.節奏參考).toContain('看得到但未落實');
    expect(d.節奏參考).toContain('落地事件');
    expect(d.節奏參考).toContain('非鐵律');
  });
  it('交脫期：換運前後各一年（2027–2029）標「交脫期」，其他年不標', () => {
    for (const y of [2027, 2028, 2029]) { expect(row(y).extraTags).toContain('交脫期'); expect(row(y).notes.join('')).toContain('第 2–3 年'); }
    for (const y of [2021, 2024, 2026, 2030, 2031]) expect(row(y).extraTags).not.toContain('交脫期');
    expect(rep().dayunStructures[0].交脫期).toContain('2027–2029');
    expect(rep().dayunStructures[0].交脫期).toContain('不等於新運的全貌');
  });
  it('第 5→6 年轉折窗：2022–2023 與 2032–2033 窗內沒有沖日支／合大運干，不亂標；有的盤會標', () => {
    expect(rep().dayunStructures[0].轉折窗).toContain('2022–2023');
    expect(rep().years.rows.some((r) => r.extraTags.some((t) => t.startsWith('轉折窗應期')))).toBe(false);
    // 構造一個窗內有沖日支的盤：日支子，流年午（第 5 或 6 年）
    let found = false;
    for (let y = 1950; y < 2000 && !found; y++) {
      const bz = buildBazi(y, 3, 3, 10, 0, '男');
      if (bz.pillars[2].zhi !== '子' && bz.pillars[2].zhi !== '午') continue;
      const r = buildBaziReport(bz, 2026);
      if (r.years.rows.some((x) => x.extraTags.some((t) => t.startsWith('轉折窗應期')))) { found = true; expect(r.dayunStructures.some((d) => /窗內有/.test(d.轉折窗))).toBe(true); }
    }
    expect(found).toBe(true);
  });
  it('人生階段與十神大運（身弱）', () => {
    const [a, b] = rep().dayunStructures;
    expect(a.人生階段).toContain('第 4 步');
    expect(a.人生階段).toContain('中年');
    expect(b.人生階段).toContain('第 5 步');
    expect(a.十神讀法).toContain('身弱逢傷官');
    expect(b.十神讀法).toContain('身弱逢食神');
  });
  it('大運三級（順運／平運／偏逆運）× 流年順逆：命主 2018–2047 大運分 −5.5、−1.8 是平運，不叫逆；−16 以下才偏逆', () => {
    const sc = (y: number) => buildBaziReport(sam(), y).years.rows.find((r) => r.year === y)!.overlay.scene;
    expect(row(2022).overlay.scene).toBe('平運＋順流年＝穩中有進');
    expect(row(2026).overlay.scene).toBe('平運＋逆流年＝平中小浪');
    expect(sc(2031)).toBe('平運＋順流年＝穩中有進'); // 甲寅運、75.1 大吉，不再寫「逆運」
    expect(sc(2040)).toBe('平運＋順流年＝穩中有進'); // 癸丑 −1.8
    expect(sc(2016)).toBe('偏逆運＋順流年＝喘息之年'); // 丙辰 −16.2
    expect(sc(2017)).toBe('偏逆運＋順流年＝喘息之年');
    expect(sc(2050)).toBe('順運＋順流年＝大發之年'); // 壬子 +18
    expect(sc(2050)).not.toContain('逆運＋');
    for (let y = 2018; y <= 2047; y++) expect(sc(y)).not.toContain('逆運');
    expect(row(2023).overlay.text).toContain('偏輕');
    expect(row(2026).overlay.text).not.toContain('偏輕');
    expect(new Set(rep().years.rows.map((r) => r.overlay.key))).toEqual(new Set(['平順', '平逆']));
  });
  it('偏逆運＋逆流年＝大坎之年；門檻 −8 來自 KB，只換標籤不動分數', () => {
    const bz = sam();
    const rows = buildBaziReport(bz, 1996).years.rows.filter((r) => r.dayun === '戊午');
    const bad = rows.find((r) => r.score < 50)!;
    expect(bad.overlay.scene).toBe(`偏逆運＋逆流年＝大坎之年`);
    expect(bad.overlay.key).toBe('逆逆');
    expect(KB.dayunLevel.mildFloor).toBe(-8);
  });
  it('大運補充說明：調候用神的大運天干、傷官損正官格（逢空減輕）；不影響分數', () => {
    const notes = (y: number) => buildBaziReport(sam(), y).years.rows.find((r) => r.year === y)!.notes.join('');
    expect(notes(2031)).toContain('調候之用');
    expect(notes(2031)).toContain('甲木疏土、調候');
    expect(notes(2031)).not.toContain('傷官容易損正官格');
    expect(notes(2022)).toContain('傷官容易損正官格');
    expect(notes(2022)).toContain('逢空力量減輕');
    expect(notes(2022)).not.toContain('調候之用');
    expect(notes(2040)).not.toContain('調候之用');
    expect(row(2031).score).toBe(80.7);
    expect(row(2022).score).toBe(62.4);
  });
  it('忌神逢空標籤：大運每年都帶，流年只在無沖合時帶，數字等於相對不計空亡的淨差', () => {
    expect(row(2021).extraTags).toContain('大運忌神逢空（減損 +2.0）');
    expect(row(2022).extraTags).toContain('忌神逢空・沖合解空');
    expect(row(2023).extraTags).toContain('忌神逢空・沖合解空');
    expect(rep().dayunStructures.every((d) => d.tags[0] === '大運忌神逢空（減損 +2.0）')).toBe(true);
  });
});

describe('時間與人物情境動態（幼童／高齡／平衡盤／選年連動／LifeContext）', () => {
  it('幼童盤（2024 年生）不出現出生前年份或負歲數，也不出現「中年」與育兒建議', () => {
    const rep = buildBaziReport(buildBazi(2024, 5, 1, 10, 0, '女'), 2026);
    expect(rep.years.rows).toHaveLength(11);
    expect(rep.years.rows[0].year).toBe(2024);
    expect(rep.years.rows.every((r) => r.age >= 1)).toBe(true);
    expect(rep.topics[6].t).not.toContain('中年');
    expect(rep.topics[4].t).not.toContain('孩子有主見');
    expect(rep.topics[0].h).toContain('課業');
  });

  it('高齡已過大運盤（1920 年生）空亡不倒回童年大運，學業不寫中年', () => {
    const rep = buildBaziReport(buildBazi(1920, 5, 1, 8, 0, '男'), 2026);
    expect(rep.kong.runs).toHaveLength(0);
    expect(rep.kong.conclusion).not.toContain('1921');
    expect(rep.topics[6].t).not.toContain('中年');
  });

  it('明面五行均衡且無沖害的盤，健康段不出現殘缺開頭「→；」', () => {
    const rep = buildBaziReport(buildBazi(1962, 3, 10, 14, 0, '男'), 2026);
    expect(rep.topics[2].t.startsWith('→')).toBe(false);
    expect(rep.topics[2].t).toContain('均衡');
  });

  it('跟隨上方所選年份／流月／流日動態切換視窗並產生當期解讀', () => {
    const rep = buildBaziReport(sam(), 2036, { realNowYear: 2026, focusMonthGz: '庚寅', focusDayGz: '丙午' });
    expect(rep.years.rows[0].year).toBe(2031);
    expect(rep.years.rows[rep.years.rows.length - 1].year).toBe(2041);
    expect(rep.years.intro).toContain('2036年');
    expect(rep.focusDetails).toHaveLength(2);
    expect(rep.focusDetails[0].label).toBe('所選流月');
    expect(rep.focusDetails[1].text).toContain('沖日支');
  });

  it('依 LifeContext（職業／婚姻／子女）動態調整分項、建議、交脫期與追問', () => {
    const ownerSingle = buildBaziReport(sam(), 2026, { life: { job: '創業/老闆', marriage: '單身', children: '無' } });
    expect(ownerSingle.topics[0].t).toContain('產品');
    expect(ownerSingle.topics[4].h).toContain('作品');
    expect(ownerSingle.topics[4].t).toContain('無子女者');
    expect(ownerSingle.advice[3].t).not.toContain('高層或伴侶');
    expect(ownerSingle.dayunStructures[0].交脫期).toContain('重大擴張');
    expect(ownerSingle.questions[2]).toContain('事業擴張');

    const retiree = buildBaziReport(sam(), 2026, { life: { job: '退休', marriage: '已婚', children: '有' } });
    expect(retiree.topics[0].h).toContain('生活與重心');
    expect(retiree.topics[1].t).toContain('穩健保本');
    expect(retiree.questions[2]).toContain('資產守成');
  });
});
