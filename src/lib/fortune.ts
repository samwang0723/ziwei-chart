/**
 * 運勢評分模型（透明、可追溯）
 * ------------------------------------------------------------
 * 每個類別先分別算出「紫微分」與「八字分」，再依權重合成總分（預設各 50%，
 * 可在運勢頁調整，記在 localStorage `zw.fortuneWeight.v1`，紫微權重介於 0.2–0.8）。
 *
 * 紫微側（對應運限盤宮位，例如工作 → 官祿宮）：
 *  A. 本期四化（流日／流月／流年／大限天干）落入該宮：祿 +3、權 +2、科 +1.5、忌 −3.5；
 *     落入對宮：忌 −2（沖）、祿 +1（照）；落入三合宮：上述 ×0.4。
 *  B. 上一層運限四化（日→月、月→年、年→大限）以 ×0.5 計入。
 *  C. 本期流曜入宮：流羊／流陀 −1.5、流祿 +1.5、流魁／流鉞 +1、流昌／流曲 +0.6、
 *     流馬 +0.3（出行 +1）、流鸞／流喜 +1（愛情）。
 *  D. 原局底盤：主星廟旺 +0.6、落陷 −0.6；六吉每顆 +0.3；六煞每顆 −0.5；生年忌 −0.8、生年祿 +0.8。
 *
 * 八字側（本期干支對喜忌與十神；流年層的大運權重 0.55，作為十年底色，避免與流年疊加兩次滿扣）：
 *  E. 喜忌分層級（喜用／次喜／閒／輕忌／忌），天干喜用 +1.2、忌 −1.2、輕忌約 −0.4；調候用神（如夏月壬水之甲）不按純忌滿扣，改為中性略喜。
 *     身弱見傷官／食傷，若原局或流年有印或比劫，再減輕（傷官配印）。地支按藏干比例計分。
 *     類別十神：工作看官殺／印／食傷，財運看財／比劫／食傷，
 *     愛情看配偶星（男財女官）與桃花、日支沖合，
 *     健康看印／食傷／官殺、五行喜忌與藏象（木肝膽筋、火心血目、土脾胃、
 *     金肺呼吸皮膚、水腎膀胱生殖耳）、沖／刑日支與沖日主，
 *     人際看比劫，父母看印，出行看驛馬。
 *     本期地支沖日支 −1.5（健康、愛情加重）、刑日支（健康加重）、合日支 +0.4～+1。
 *
 * 校正（避免分數擠在 50–60）：
 *  單一因子上限放寬為 ±FACTOR_CAP（3.5，化忌原值正好入列）。
 *  紫微、八字各自以「正−負」對照該期、該類、該側的樣本中位數與兩側尺度，
 *  對應到中位數約 55、第 10 百分位約 32、第 90 百分位約 78（每個層級、每個類別各自擬合，見 scripts/fit-calibration.mts）：
 *    分 = 55 + 50·tanh((淨分 − 中位) / 該側尺度)。同向因子以 softenStack 遞減疊加。
 *  綜合分在 u＝atanh((分−55)/50) 空間加權，再除以 √(w²+(1−w)²)（兩側實測幾乎不相關），
 *  使綜合分與單側同一把尺；單側最多以 10／100 分的力道計入。
 *  總運淨分改為「命宮／日主 75% ＋ 工作、財運、愛情、健康平均 25%」。
 *
 * 十年運：R＝½·(各年 u 平均／其標準差)＋½·(大限／大運結構分 u／其標準差)，再以十年聚合值的分布（SPAN_CAL）映到同一把尺。
 * 結構分＝大限天干四化入宮、運羊陀祿等＋大運干支對命局喜忌，依（大限, 大運）組合按年數加權。
 * 不再用 2.7 倍拉伸。能量顏色改看結構因子。審核報告：docs/scoring-audit.md。
 * 重疊時段（大限 × 大運）仍列成時間軸，避免把換運年份平均進整段大限而看不見轉折。
 *
 * 能量顏色看「比例方向 + 確定的喜／忌驅動」：正：負低於 5:5，且本期因子裡有確定的忌
 *（紫微：化忌沖／偏波動，或羊陀火鈴空劫等重煞；八字：流日／流月干支為忌、或沖刑日支／日主），
 * 才標青色負能量，強度為次強／強／暴強。高於 5:5 且有確定的喜（化祿權科入、或喜用神干支）才標紅色正能量。
 * 其餘（含平、以及有傾斜但沒有確定驅動的日子）一律黃色正負能量，標出比例。紅色／青色絕不標「平」。
 * 柱高依校正後的分數，分數越高柱越長。
 * 紫微與八字相差超過 20 分時，畫面上會用白話說明兩邊為什麼看法不同。
 * 總運已把健康算進「四類平均」那 25%，日／周／月／十年畫面也會顯示健康這第五類。
 */
import type { ZChart } from './ziwei';
import { horoscope, starLocator, opposite, sanfang, palaceIndexFrom } from './ziwei';
import { SIHUA, HUA, LUCKY, SHA, STEM_ELEMENT, BRANCH_ELEMENT, BRANCHES } from './consts';
import type { BaZi } from './bazi';
import { tenGod, tenGodOfBranch, GOD_GROUP, ganzhiOf, HIDDEN, elGradeOf, GRADE_STEM_W, GRADE_HIDE_W, groupOfElement, isWeakStrength } from './bazi';
import { STARS } from '../kb/stars';
import { HUA_CITE } from '../kb/sihua';
import type { Cite } from './analysis/types';
import { plainFromFactors, type PlainTalk } from './plain';
import { HEALTH_DISCLAIMER, type LifeContext } from './life';
export { HEALTH_DISCLAIMER };
/** 家庭（六親）分數的提醒 */
export const FAMILY_NOTE = '家庭分數看本命與運限的父母、子女、兄弟宮，以及八字的六親星與宮位（依《子平真詮》《淵海子平》）。這只是傾向提醒：分數低代表家人方面需要多關心，不代表一定有人出事。';
import { jiFactors } from './ji';
import { ENGINE } from './engineParams';
import { liuqinZwFactors, liuqinBzFactors } from './liuqin';
import L from 'lunar-javascript';
import { pickFestivalFrom, toTw } from './zhTw';
const { Solar, Lunar } = L as any;

export type CatKey = '總運' | '工作' | '財運' | '愛情' | '健康' | '家庭' | '人際' | '出行' | '父母' | '子女';
export const CAT_PALACES: Record<CatKey, [string, number][]> = {
  總運: [['命宮', 1], ['遷移', 0.5], ['福德', 0.5]], 工作: [['官祿', 1], ['命宮', 0.3]], 財運: [['財帛', 1], ['田宅', 0.4]],
  愛情: [['夫妻', 1], ['福德', 0.3]], 健康: [['疾厄', 1], ['命宮', 0.3]], 家庭: [['父母', 1], ['子女', 1], ['兄弟', 0.5]], 人際: [['僕役', 1], ['兄弟', 0.5]],
  出行: [['遷移', 1]], 父母: [['父母', 1]], 子女: [['子女', 1]],
};
export const CORE_CATS: CatKey[] = ['工作', '財運', '愛情', '健康'];
export const MAIN_CATS: CatKey[] = ['總運', '工作', '財運', '愛情', '健康', '家庭'];
export type ScopeKind = 'day' | 'month' | 'year' | 'decade';
export interface Factor { label: string; value: number; why: string; cites?: Cite[]; side?: '紫微' | '八字'; /** 白話一句話（目前用於化忌） */ plain?: string; /** 給「好的地方／要注意／建議」用的片段 */ snip?: { good?: string; caution?: string; tip?: string }; /** 十年檢視時，這條因子出現在哪些年 */ years?: number[]; }
export interface SideScore { score: number; pos: number; neg: number; net?: number; factors: Factor[]; }
export interface CatResult {
  key: CatKey; score: number; pos: number; neg: number; label: string; tone: 'pos' | 'neg' | 'mix';
  rating: string; factors: Factor[]; energyWhy?: string; summary: string; plain: PlainTalk;
  ziwei: SideScore; bazi: SideScore; weight: number; diverge?: string; blendNote?: string;
}
export interface DalimInfo { index: number; ages: [number, number]; startYear: number; endYear: number; gz: string; name: string; }
export interface PeriodSeg {
  startYear: number; endYear: number;
  dalim: DalimInfo;
  dayun: { gz: string; startYear: number; endYear: number; startAge: number; endAge: number };
}
export interface YearScore { year: number; score: number; ziwei: number; bazi: number; rating: string }
export interface FortuneResult {
  kind: ScopeKind; title: string; range: string; mingIndex: number; stem: string; branch: string;
  gz: string; dominant: string[]; cats: CatResult[]; horoDate: string; weight: number;
  zwLabel?: string; bzLabel?: string; segments?: { span: PeriodSeg; cats: CatResult[] }[]; years?: number[];
  yearScores?: YearScore[]; bestYear?: YearScore; worstYear?: YearScore;
}
/** anchorDate：以實際日期定運限。紫微取該日所在的農曆年／農曆月，八字取該日的節氣年柱（立春換年）與月柱（交節換月）、該日所在大運。 */
export type FortuneOpt = { /** 十年：只算大限／大運本身的結構因子，不展開各年 */ structural?: boolean; anchorDate?: string; date?: string; year?: number; lunarMonth?: number; decadeIndex?: number; startYear?: number; endYear?: number; weight?: number; life?: LifeContext };

export const FACTOR_CAP = 3.5;
/** @deprecated kept for older notes; day/month/year scores no longer use a single tanh divisor. */
export const TANH_SCALE = 10;
export const DEFAULT_WEIGHT = ENGINE.weight;
/** v2：預設紫微權重改為 0.55（參考命盤校正），舊的 v1 存值不沿用 */
export const WEIGHT_KEY = 'zw.fortuneWeight.v2';
export const DIVERGE_GAP = 20;
export const SCORE_FLOOR = 5;
export const SCORE_CEIL = 98;
/** 舊版綜合分線性拉伸係數，已改為 u 空間合成（finalizePair）；保留給 stretchScore 相容。 */
export const COMBINE_STRETCH = 1.18;
/** 同向因子堆疊時的飽和上限（與單一因子上限相同）：單筆滿額仍足額，第二筆以後遞減。 */
export const STACK_CAP = FACTOR_CAP;
/** Extra stretch for a 10-year mean of already-calibrated yearly scores. Shorter spans interpolate toward 1. */
export const DECADE_STRETCH = 2.7;
/** 總運 net = this share of the 命宮/日主 net, plus the rest from the four core categories. */
export const TOTAL_PALACE_W = 0.75;

export type CalSide = 'ziwei' | 'bazi';
/** 各層級（日／月／年／十年結構）× 10 類 × 兩側的 tanh 校正，scripts/fit-calibration.mts 以 60 張合成命盤（種子 777）擬合，目標 P10≈32、P50≈55、P90≈78。decade 列是大限／大運結構淨分。 */
export const CAL: Record<string, { mid: number; lo: number; hi: number }> = {
  'day:總運:ziwei': { mid: 1.150, lo: 1.790, hi: 1.689 },
  'day:總運:bazi': { mid: -0.130, lo: 2.152, hi: 2.071 },
  'day:工作:ziwei': { mid: 1.150, lo: 3.036, hi: 2.554 },
  'day:工作:bazi': { mid: 0.975, lo: 1.961, hi: 1.337 },
  'day:財運:ziwei': { mid: 1.330, lo: 2.956, hi: 2.272 },
  'day:財運:bazi': { mid: 0.450, lo: 1.448, hi: 1.528 },
  'day:愛情:ziwei': { mid: 0.840, lo: 2.855, hi: 2.574 },
  'day:愛情:bazi': { mid: 0.400, lo: 2.274, hi: 1.790 },
  'day:健康:ziwei': { mid: 1.090, lo: 2.775, hi: 2.312 },
  'day:健康:bazi': { mid: -0.430, lo: 2.071, hi: 1.649 },
  'day:家庭:ziwei': { mid: 0.710, lo: 1.749, hi: 2.051 },
  'day:家庭:bazi': { mid: -0.610, lo: 1.448, hi: 1.488 },
  'day:人際:ziwei': { mid: 1.280, lo: 2.514, hi: 2.252 },
  'day:人際:bazi': { mid: 0.320, lo: 1.991, hi: 1.468 },
  'day:出行:ziwei': { mid: 1.010, lo: 3.159, hi: 2.795 },
  'day:出行:bazi': { mid: 0.300, lo: 1.005, hi: 1.408 },
  'day:父母:ziwei': { mid: 1.080, lo: 3.119, hi: 2.694 },
  'day:父母:bazi': { mid: 0.660, lo: 1.387, hi: 0.784 },
  'day:子女:ziwei': { mid: 1.070, lo: 3.077, hi: 2.654 },
  'day:子女:bazi': { mid: 0.390, lo: 0.985, hi: 0.824 },
  'month:總運:ziwei': { mid: 1.080, lo: 1.950, hi: 1.910 },
  'month:總運:bazi': { mid: -0.150, lo: 2.212, hi: 1.850 },
  'month:工作:ziwei': { mid: 1.060, lo: 3.139, hi: 2.735 },
  'month:工作:bazi': { mid: 0.930, lo: 2.312, hi: 1.247 },
  'month:財運:ziwei': { mid: 1.240, lo: 2.938, hi: 2.312 },
  'month:財運:bazi': { mid: 0.500, lo: 1.669, hi: 1.327 },
  'month:愛情:ziwei': { mid: 0.810, lo: 3.097, hi: 2.735 },
  'month:愛情:bazi': { mid: 0.490, lo: 2.272, hi: 2.111 },
  'month:健康:ziwei': { mid: 0.950, lo: 2.777, hi: 2.534 },
  'month:健康:bazi': { mid: -0.450, lo: 2.172, hi: 1.629 },
  'month:家庭:ziwei': { mid: 0.670, lo: 1.830, hi: 2.071 },
  'month:家庭:bazi': { mid: -0.670, lo: 1.589, hi: 1.528 },
  'month:人際:ziwei': { mid: 1.290, lo: 3.117, hi: 2.272 },
  'month:人際:bazi': { mid: 0.100, lo: 1.548, hi: 1.910 },
  'month:出行:ziwei': { mid: 0.990, lo: 3.521, hi: 3.036 },
  'month:出行:bazi': { mid: 0.000, lo: 0.704, hi: 1.729 },
  'month:父母:ziwei': { mid: 1.040, lo: 3.157, hi: 2.916 },
  'month:父母:bazi': { mid: 0.660, lo: 1.387, hi: 0.784 },
  'month:子女:ziwei': { mid: 1.040, lo: 3.038, hi: 2.916 },
  'month:子女:bazi': { mid: 0.400, lo: 1.086, hi: 0.804 },
  'year:總運:ziwei': { mid: 0.980, lo: 1.930, hi: 1.912 },
  'year:總運:bazi': { mid: -0.090, lo: 2.373, hi: 2.111 },
  'year:工作:ziwei': { mid: 0.940, lo: 3.298, hi: 2.755 },
  'year:工作:bazi': { mid: 0.970, lo: 2.051, hi: 1.609 },
  'year:財運:ziwei': { mid: 1.170, lo: 2.976, hi: 2.433 },
  'year:財運:bazi': { mid: 0.480, lo: 1.649, hi: 1.589 },
  'year:愛情:ziwei': { mid: 0.670, lo: 3.117, hi: 2.835 },
  'year:愛情:bazi': { mid: 0.570, lo: 2.576, hi: 1.649 },
  'year:健康:ziwei': { mid: 1.030, lo: 3.016, hi: 2.413 },
  'year:健康:bazi': { mid: -0.440, lo: 2.111, hi: 1.830 },
  'year:家庭:ziwei': { mid: 0.730, lo: 1.870, hi: 2.172 },
  'year:家庭:bazi': { mid: -0.690, lo: 1.609, hi: 1.609 },
  'year:人際:ziwei': { mid: 1.325, lo: 2.787, hi: 2.222 },
  'year:人際:bazi': { mid: 0.250, lo: 1.991, hi: 1.790 },
  'year:出行:ziwei': { mid: 1.010, lo: 3.539, hi: 2.875 },
  'year:出行:bazi': { mid: 0.000, lo: 0.704, hi: 1.790 },
  'year:父母:ziwei': { mid: 1.090, lo: 3.137, hi: 2.875 },
  'year:父母:bazi': { mid: 0.630, lo: 1.267, hi: 1.026 },
  'year:子女:ziwei': { mid: 1.100, lo: 3.217, hi: 2.875 },
  'year:子女:bazi': { mid: 0.400, lo: 1.026, hi: 0.945 },
  'decade:總運:ziwei': { mid: 1.245, lo: 1.942, hi: 1.860 },
  'decade:總運:bazi': { mid: 0.000, lo: 2.815, hi: 2.057 },
  'decade:工作:ziwei': { mid: 1.075, lo: 2.912, hi: 2.847 },
  'decade:工作:bazi': { mid: 0.650, lo: 2.011, hi: 1.568 },
  'decade:財運:ziwei': { mid: 1.335, lo: 2.727, hi: 2.365 },
  'decade:財運:bazi': { mid: 0.500, lo: 1.890, hi: 0.865 },
  'decade:愛情:ziwei': { mid: 0.935, lo: 3.008, hi: 2.584 },
  'decade:愛情:bazi': { mid: 0.200, lo: 2.011, hi: 1.609 },
  'decade:健康:ziwei': { mid: 1.250, lo: 2.759, hi: 2.355 },
  'decade:健康:bazi': { mid: -0.255, lo: 2.343, hi: 1.699 },
  'decade:家庭:ziwei': { mid: 1.060, lo: 2.192, hi: 2.254 },
  'decade:家庭:bazi': { mid: -0.440, lo: 1.609, hi: 1.488 },
  'decade:人際:ziwei': { mid: 1.525, lo: 2.606, hi: 2.085 },
  'decade:人際:bazi': { mid: 0.000, lo: 1.005, hi: 1.609 },
  'decade:出行:ziwei': { mid: 1.130, lo: 3.398, hi: 2.797 },
  'decade:出行:bazi': { mid: 0.000, lo: 0.704, hi: 2.011 },
  'decade:父母:ziwei': { mid: 1.280, lo: 3.139, hi: 2.534 },
  'decade:父母:bazi': { mid: 0.450, lo: 0.905, hi: 0.704 },
  'decade:子女:ziwei': { mid: 1.205, lo: 2.849, hi: 2.769 },
  'decade:子女:bazi': { mid: 0.250, lo: 0.704, hi: 0.704 },
};

export function calKey(kind: ScopeKind, cat: CatKey, side: CalSide) {
  return `${kind}:${cat}:${side}`;
}
/** 校正目標：每個層級、每個類別各自擬合，P10≈32、P50≈55、P90≈78（tanh 在 ±0.46 處）。 */
export const CAL_P = 0.46;
export function calibrateNet(net: number, kind: ScopeKind, cat: CatKey, side: CalSide): number {
  const c = CAL[calKey(kind, cat, side)] ?? CAL[calKey(kind === 'decade' ? 'year' : kind, cat, side)] ?? CAL[calKey(kind, '總運', side)] ?? { mid: 0, lo: 4, hi: 4 };
  const scale = net >= c.mid ? c.hi : c.lo;
  return 55 + 50 * Math.tanh((net - c.mid) / Math.max(0.3, scale));
}
/** 合成時單側最多以 10／100 分的力道計入，避免一側貼地板、另一側中性時，綜合被拖到個位數。 */
const U_MAX = 0.9;
/** 分數 → 校正前的 tanh 內部值（u）。55 分＝0，32／78 分≈∓0.5。 */
export const toU = (s: number) => Math.atanh(Math.max(-U_MAX, Math.min(U_MAX, (s - 55) / 50)));
export const fromU = (u: number) => Math.max(SCORE_FLOOR, Math.min(SCORE_CEIL, 55 + 50 * Math.tanh(u)));
export function stretchScore(score: number, k = COMBINE_STRETCH): number {
  return Math.max(SCORE_FLOOR, Math.min(SCORE_CEIL, 55 + (score - 55) * k));
}
export function spanStretchFactor(nYears: number): number {
  if (nYears <= 1) return 1;
  const t = Math.min(1, (nYears - 1) / 9);
  return 1 + (DECADE_STRETCH - 1) * Math.sqrt(t);
}
/**
 * 紫微、八字合成：兩側在 u 空間加權，再除以 √(w²+(1−w)²)。
 * 審核發現兩側幾乎不相關（r≈0），直接平均會讓綜合分縮到 40–75；這樣合成後綜合分與單側用同一把尺（P10≈32、P90≈78）。
 * 權重 0 或 1 時就是該側原分。
 */
export function finalizePair(z: number, b: number, weight = DEFAULT_WEIGHT) {
  const zs = Math.max(SCORE_FLOOR, Math.min(SCORE_CEIL, z));
  const bs = Math.max(SCORE_FLOOR, Math.min(SCORE_CEIL, b));
  const mixed = weight <= 0 ? bs : weight >= 1 ? zs : fromU((weight * toU(zs) + (1 - weight) * toU(bs)) / Math.sqrt(weight * weight + (1 - weight) * (1 - weight)));
  return { ziwei: Math.round(zs), bazi: Math.round(bs), score: Math.round(mixed) };
}

export function loadFortuneWeight(): number {
  try {
    const n = Number(localStorage.getItem(WEIGHT_KEY));
    if (Number.isFinite(n) && n >= 0.2 && n <= 0.8) return Math.round(n * 20) / 20;
  } catch { /* ignore */ }
  return DEFAULT_WEIGHT;
}
export function saveFortuneWeight(w: number) {
  const n = Math.min(0.8, Math.max(0.2, Math.round(w * 20) / 20));
  try { localStorage.setItem(WEIGHT_KEY, String(n)); } catch { /* ignore */ }
  return n;
}
export const clampWeight = (w?: number) => (w == null || !Number.isFinite(w) ? ENGINE.weight : Math.min(1, Math.max(0, w)));
export const combineScore = (ziwei: number, bazi: number, weight = DEFAULT_WEIGHT) => finalizePair(ziwei, bazi, weight).score;

export type DetailMode = 'all' | '紫微' | '八字';
export const DETAIL_KEY = 'zw.fortuneDetail.v1';
export const detailCaption = (d: DetailMode) => (d === 'all' ? '' : d === '紫微' ? '只看紫微' : '只看八字');
export function loadFortuneDetail(): DetailMode {
  try {
    const s = localStorage.getItem(DETAIL_KEY);
    if (s === '紫微' || s === '八字' || s === 'all') return s;
  } catch { /* ignore */ }
  return 'all';
}
export function saveFortuneDetail(d: DetailMode) {
  try { localStorage.setItem(DETAIL_KEY, d); } catch { /* ignore */ }
  return d;
}

/** 只看單邊時，分數、正負質量、標籤與柱高都改用該邊校正後的結果。 */
export function viewCat(r: CatResult, detail: DetailMode = 'all'): CatResult {
  if (detail === 'all') return r;
  const side = detail === '紫微' ? r.ziwei : r.bazi;
  const factors = side.factors;
  const el = energyClass(side.pos, side.neg, side.score, factors);
  return { ...r, score: side.score, pos: side.pos, neg: side.neg, label: el.label, tone: el.tone, rating: ratingOf(side.score), factors, energyWhy: el.why };
}

export function viewYearScore(y: YearScore, detail: DetailMode = 'all'): YearScore {
  if (detail === 'all') return y;
  const score = detail === '紫微' ? y.ziwei : y.bazi;
  return { ...y, score, rating: ratingOf(score) };
}

export function viewFortune(r: FortuneResult, detail: DetailMode = 'all'): FortuneResult {
  if (detail === 'all') return r;
  const cats = r.cats.map((c) => viewCat(c, detail));
  const yearScores = r.yearScores?.map((y) => viewYearScore(y, detail));
  const bestYear = yearScores?.length ? yearScores.reduce((a, b) => (a.score >= b.score ? a : b)) : r.bestYear;
  const worstYear = yearScores?.length ? yearScores.reduce((a, b) => (a.score <= b.score ? a : b)) : r.worstYear;
  const segments = r.segments?.map((s) => ({ ...s, cats: s.cats.map((c) => viewCat(c, detail)) }));
  return { ...r, cats, yearScores, bestYear, worstYear, segments };
}

const huaW = (h: string) => (h === '祿' ? ENGINE.huaLu : h === '權' ? ENGINE.huaQuan : h === '科' ? ENGINE.huaKe : -3.5);
const SCOPE_NAME: Record<ScopeKind, string> = { day: '流日', month: '流月', year: '流年', decade: '大限' };
const FLOW_PREFIX: Record<ScopeKind, string> = { day: '日', month: '月', year: '流', decade: '運' };

export function energyMagLabel(mass: number): string {
  if (mass >= 8) return '暴強';
  if (mass >= 5) return '強';
  if (mass >= 2) return '次強';
  return '平';
}

/** 顯示用正負比，例如 7:3、5:5。 */
export function energyRatio(pos: number, neg: number): string {
  const tot = pos + neg;
  if (tot <= 0) return '5:5';
  const p = Math.round((pos / tot) * 10);
  return `${p}:${10 - p}`;
}

export type EnergyTone = 'pos' | 'neg' | 'mix';
export type EnergyLevel = '暴強' | '強' | '次強' | '平';
export interface EnergyClass {
  tone: EnergyTone;
  level: EnergyLevel;
  ratio: string;
  label: string;
  height: number;
  why?: string;
  definiteJi: Factor[];
  definiteLu: Factor[];
}

/** 流月單獨的喜或化祿不夠當作「確定」驅動：整月都在，日子會幾乎全紅。日紫微煞與流日／流年／大運才算當期。 */
const PULSE = /^(?:流日|流年|大運|生年)/;
const MONTHLY_AFFLICTION = /^(?:流月)/;

/** 確定的忌：化忌沖／偏波動，或重煞；八字忌神（不含輕忌、不含藏干）或沖刑日支／日主。流月的忌與化忌沖也算。 */
export function isDefiniteJi(f: Factor): boolean {
  const blob = `${f.label}${f.plain ?? ''}${f.why ?? ''}`;
  const pulseOrMonth = PULSE.test(f.label) || MONTHLY_AFFLICTION.test(f.label);
  if (pulseOrMonth && (/化忌沖/.test(f.label) || (/化忌/.test(f.label) && /偏波動/.test(blob)))) return true;
  if (/(?:^|日|月)[羊陀]/.test(f.label) && f.value <= -0.7) return true;
  const shaHits = blob.match(/擎羊|陀羅|火星|鈴星|地空|地劫/g) ?? [];
  if (new Set(shaHits).size >= 2 && f.value <= -0.8) return true;
  // 忌神：流日／流月／流年／大運的天干或本氣，不含藏干、不含輕忌
  if (pulseOrMonth && /，忌）/.test(f.label) && !/輕忌/.test(f.label) && !/藏/.test(f.label)) return true;
  if (/沖日支|刑日支|自刑日支|沖日主/.test(f.label)) return true;
  return false;
}

/** 確定的喜：當期（流日／流年／大運）化祿權科入或照，或同層的喜用神干支／本氣；不含日祿、流月、藏干。 */
export function isDefiniteLu(f: Factor): boolean {
  if (/化忌/.test(f.label)) return false;
  if (!PULSE.test(f.label)) return false;
  if (/化[祿權科](?:入|照)/.test(f.label) && f.value > 0) return true;
  if (/，喜用）/.test(f.label) && !/藏/.test(f.label)) return true;
  return false;
}

function energyLevel(mass: number): EnergyLevel {
  if (mass >= 8) return '暴強';
  if (mass >= 5) return '強';
  if (mass >= 2) return '次強';
  return '平';
}

/**
 * 顏色看比例方向加上確定的喜／忌驅動。低於 5:5 且有確定忌 → 青；高於 5:5 且有確定喜 → 紅；
 * 其餘為黃並標比例。紅／青只標次強／強／暴強，絕不標「平」。柱高跟校正分走。
 */
export function energyClass(pos: number, neg: number, score?: number, factors: Factor[] = []): EnergyClass {
  const tot = pos + neg;
  const ratio = energyRatio(pos, neg);
  const pShare = tot <= 0 ? 5 : Math.round((pos / tot) * 10);
  // 用顯示用的正負比判斷「低於／高於 5:5」，避免 5:5 因小數差被標成紅或青。
  const leanNeg = pShare < 5;
  const leanPos = pShare > 5;
  const definiteJi = factors.filter(isDefiniteJi);
  const definiteLu = factors.filter(isDefiniteLu);
  let tone: EnergyTone = 'mix';
  let why: string | undefined;
  if (leanNeg && definiteJi.length) {
    tone = 'neg';
    why = `負能量：${definiteJi[0].label}`;
  } else if (leanPos && definiteLu.length) {
    tone = 'pos';
    why = `正能量：${definiteLu[0].label}`;
  }
  const mass = tone === 'pos' ? pos : tone === 'neg' ? neg : Math.max(pos, neg, tot / 2);
  let level = energyLevel(mass);
  // 已確認驅動的紅／青，強度至少是次強，避免標成「平」。
  if (tone !== 'mix' && level === '平') level = '次強';
  const label = tone === 'mix' ? ratio : level;
  const s = Math.max(0, Math.min(100, score ?? (tone === 'pos' ? 70 : tone === 'neg' ? 30 : 50)));
  const height = Math.max(8, Math.min(100, Math.round(s)));
  return { tone, level, ratio, label, height, why, definiteJi, definiteLu };
}

export function energyLabel(pos: number, neg: number, score?: number, factors: Factor[] = []): { label: string; tone: EnergyTone; why?: string } {
  const c = energyClass(pos, neg, score, factors);
  return { label: c.label, tone: c.tone, why: c.why };
}

/** 柱高跟校正分走，分數越高柱越長。 */
export function energyHeight(pos: number, neg: number, _tone: EnergyTone = 'mix', score?: number, factors: Factor[] = []): number {
  return energyClass(pos, neg, score, factors).height;
}

export const ratingOf = (s: number) => (s >= 80 ? '極佳' : s >= 65 ? '良好' : s >= 55 ? '尚可' : s >= 45 ? '平穩' : s >= 35 ? '欠佳' : '低迷');

export function clampFactor(f: Factor): Factor {
  const v = Math.max(-FACTOR_CAP, Math.min(FACTOR_CAP, f.value));
  return v === f.value ? f : { ...f, value: +v.toFixed(3) };
}

/** 同向堆疊遞減：cap · (1 − Π(1 − min(1, |xᵢ|/cap)))。單一因子維持原值，多筆同向不再線性加總。 */
export function softenStack(values: number[], cap = STACK_CAP): number {
  if (!values.length) return 0;
  let remain = 1;
  for (const v of values) remain *= 1 - Math.min(1, Math.max(0, Math.abs(v) / cap));
  return +(cap * (1 - remain)).toFixed(4);
}

export function scoreFromFactors(factors: Factor[], opt?: { kind: ScopeKind; cat: CatKey; side: CalSide }): SideScore {
  const capped = factors.map(clampFactor).filter((x) => Math.abs(x.value) >= 0.05).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  const posParts = capped.filter((x) => x.value > 0).map((x) => x.value);
  const negParts = capped.filter((x) => x.value < 0).map((x) => -x.value);
  const pos = posParts.reduce((a, b) => a + b, 0);
  const neg = negParts.reduce((a, b) => a + b, 0);
  const net = softenStack(posParts) - softenStack(negParts);
  const raw = opt ? calibrateNet(net, opt.kind, opt.cat, opt.side) : 55 + 50 * Math.tanh(net / 5);
  return { score: Math.round(raw), pos: +pos.toFixed(2), neg: +neg.toFixed(2), net: +net.toFixed(2), factors: capped };
}

export function divergeText(z: number, b: number, factors?: Factor[]): string | undefined {
  if (Math.abs(z - b) <= DIVERGE_GAP) return undefined;
  const top = (side: '紫微' | '八字') => factors?.filter((f) => (f.side ?? (side === '八字' ? '八字' : '紫微')) === side).slice().sort((a, c) => Math.abs(c.value) - Math.abs(a.value))[0];
  const tz = top('紫微'), tb = top('八字');
  const zBit = tz ? `偏${ratingOf(z)}（${z} 分），主要是「${tz.label}」` : `偏${ratingOf(z)}（${z} 分）`;
  const bBit = tb ? `較${b > z ? '順' : '緊'}（${b} 分），主要是「${tb.label}」` : `較${b > z ? '順' : '緊'}（${b} 分）`;
  return `兩邊差比較大：紫微看來${zBit}；八字看來${bBit}。兩套層次本來就不同，分數分開看會更準。`;
}

interface Layer { stem: string; weight: number; name: string; stars?: any[][]; prefix?: string }

function palaceFactors(c: ZChart, natalIdx: number, palName: string, cat: CatKey, layers: Layer[], pn: string): Factor[] {
  const f: Factor[] = []; const loc = starLocator(c); const p = c.palaces[natalIdx];
  for (const L of layers) {
    SIHUA[L.stem].forEach((star, k) => {
      const hua = HUA[k], at = loc[star]; if (at == null) return;
      if (hua === '忌') return; // 化忌依情況另算（見 ji.ts）
      const base = huaW(hua) * L.weight;
      if (at === natalIdx) f.push({ label: `${L.name}${star}化${hua}入${palName}`, value: base, why: `${L.name}天干${L.stem}使${star}化${hua}，正落${palName}（原局${p.name}位）。`, cites: Math.abs(base) >= 1.5 && HUA_CITE[hua] ? [HUA_CITE[hua]] : undefined, side: '紫微' });
      else if (at === opposite(natalIdx) && hua === '祿') f.push({ label: `${L.name}${star}化祿照${palName}`, value: 1 * L.weight, why: `${star}化祿落在${palName}的對宮，從對宮照入，有外來助力。`, side: '紫微' });
      else if (sanfang(natalIdx).slice(1, 3).includes(at)) f.push({ label: `${L.name}${star}化${hua}會${palName}`, value: base * 0.4, why: `${star}化${hua}落在${palName}的三合宮，間接影響。`, side: '紫微' });
    });
    if (L.stars && L.prefix) for (const s of L.stars[natalIdx] || []) {
      const n: string = s.name; const k = n.slice(1);
      let v = 0; let why = '';
      if (/羊|陀/.test(k)) { v = -1.5; why = '流羊／流陀入宮，主阻礙、衝突、拖延。'; }
      else if (k === '祿') { v = 1.5; why = '流祿入宮，主得財、得利。'; }
      else if (/魁|鉞/.test(k)) { v = 1; why = '流魁鉞入宮，主貴人、機會。'; }
      else if (/昌|曲/.test(k)) { v = 0.6; why = '流昌曲入宮，利文書、考試、表達。'; }
      else if (k === '馬') { v = cat === '出行' ? 1 : 0.3; why = '流馬入宮，主變動、出行。'; }
      else if (/鸞|喜/.test(k)) { v = cat === '愛情' ? 1 : 0.3; why = '流鸞／流喜入宮，主喜慶、桃花。'; }
      if (v) f.push({ label: `${n}入${palName}`, value: v * L.weight, why, cites: /羊|陀/.test(k) ? [{ book: '紫微斗數全書', chapter: '太微賦', text: '羊陀憑太歲以引行，病符官符皆作禍' }] : undefined, side: '紫微' });
    }
  }
  for (const s of p.major) {
    if (['廟', '旺'].includes(s.brightness)) f.push({ label: `${s.name}${s.brightness}（底盤）`, value: 0.6, why: `${palName}所在原局宮位的主星${s.name}${s.brightness}，先天條件較佳。`, side: '紫微' });
    if (['陷', '不'].includes(s.brightness)) f.push({ label: `${s.name}${s.brightness}（底盤）`, value: -0.6, why: `原局主星${s.name}${s.brightness}，先天力量較弱。`, side: '紫微' });
    if (s.birthHua === '祿' && !layers.some((l) => l.name === '生年')) f.push({ label: `生年${s.name}化祿（底盤）`, value: 0.8, why: '原局生年化祿在此，先天有福。', side: '紫微' });
  }
  f.push(...jiFactors(c, natalIdx, pn, palName, layers).map((x) => (ENGINE.zwJi === 1 ? x : { ...x, value: +(x.value * ENGINE.zwJi).toFixed(3) })));
  const g = p.minor.filter((s) => LUCKY.includes(s.name)), b = p.minor.filter((s) => SHA.includes(s.name));
  if (g.length) f.push({ label: `${g.map((s) => s.name).join('')}（底盤）`, value: 0.3 * g.length, why: '原局六吉星在此，有助力。', side: '紫微' });
  if (b.length) f.push({ label: `${b.map((s) => s.name).join('')}（底盤）`, value: -0.5 * b.length, why: '原局六煞星在此，帶來壓力或波折。', side: '紫微' });
  return f;
}

function periodHasSupport(bz: BaZi, gzs: { gz: string }[]): boolean {
  const yin = elOf(bz.dayMaster, '印'), peer = elOf(bz.dayMaster, '比劫');
  const els: string[] = [];
  for (const p of bz.pillars) els.push(STEM_ELEMENT[p.gan], BRANCH_ELEMENT[p.zhi], ...p.hidden.map((s) => STEM_ELEMENT[s]));
  for (const { gz } of gzs) {
    const g = gz[0], z = gz[1];
    els.push(STEM_ELEMENT[g], BRANCH_ELEMENT[z], ...(HIDDEN[z] || []).map((s) => STEM_ELEMENT[s]));
  }
  return els.includes(yin) || els.includes(peer);
}
function softenShiShang(bz: BaZi, el: string, grade: string, value: number, gzs: { gz: string }[]): { value: number; extra: string } {
  if (grade !== '輕忌' || groupOfElement(bz.dayMaster, el) !== '食傷' || !isWeakStrength(bz.strength) || !periodHasSupport(bz, gzs)) {
    return { value, extra: '' };
  }
  return { value: value * 0.45, extra: '；身弱見食傷本為輕洩，但原局或流年有印／比劫可配印或生身，扣分再減輕' };
}
const gradeScale = (v: number) => v * (v > 0 ? ENGINE.xiScale : v < 0 ? ENGINE.jiScale : 1);
function polarizeStem(bz: BaZi, stem: string, gzs: { gz: string }[]): { value: number; grade: string; why: string } {
  const el = STEM_ELEMENT[stem];
  const g = elGradeOf(bz.yongshen, el);
  // 調候用神只有在扶抑上偏忌時才改成中性略喜；本身已是喜用的辛、癸保持喜用分。
  if (bz.yongshen.tiaohou?.includes(stem) && g.grade !== '喜用' && g.grade !== '次喜') {
    return { value: ENGINE.tiaohouStem, grade: '調候用神', why: `${stem}為調候用神（${el}），雖扶抑上不是主喜，仍作中性略喜，不按忌神滿扣。` };
  }
  const soft = softenShiShang(bz, el, g.grade, gradeScale(GRADE_STEM_W[g.grade]), gzs);
  const tiao = bz.yongshen.tiaohou?.includes(stem) ? '（兼調候用神）' : '';
  return { value: soft.value, grade: g.grade, why: `屬${g.grade}${g.note ? `（${g.note}）` : ''}${tiao}。${soft.extra}` };
}
function polarizeHidden(bz: BaZi, stem: string, gzs: { gz: string }[]): { value: number; grade: string; why: string } {
  const el = STEM_ELEMENT[stem];
  const g = elGradeOf(bz.yongshen, el);
  if (bz.yongshen.tiaohou?.includes(stem) && g.grade !== '喜用' && g.grade !== '次喜') {
    return { value: ENGINE.tiaohouStem * 0.4, grade: '調候用神', why: `所藏${stem}為調候用神，不按忌神滿扣。` };
  }
  const soft = softenShiShang(bz, el, g.grade, gradeScale(GRADE_HIDE_W[g.grade]), gzs);
  const tiao = bz.yongshen.tiaohou?.includes(stem) ? '（兼調候用神）' : '';
  return { value: soft.value, grade: g.grade, why: `屬${g.grade}${g.note ? `（${g.note}）` : ''}${tiao}。${soft.extra}` };
}

function baziFactors(bz: BaZi, gzs: { gz: string; name: string; weight: number }[], cat: CatKey): Factor[] {
  const f: Factor[] = []; const dm = bz.dayMaster; const fav = (el: string) => bz.yongshen.favorable.includes(el);
  const dayZhi = bz.pillars[2].zhi;
  const CH: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
  const HE: Record<string, string> = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
  const TAOHUA: Record<string, string> = { 申: '酉', 子: '酉', 辰: '酉', 寅: '卯', 午: '卯', 戌: '卯', 巳: '午', 酉: '午', 丑: '午', 亥: '子', 卯: '子', 未: '子' };
  const YIMA: Record<string, string> = { 申: '寅', 子: '寅', 辰: '寅', 寅: '申', 午: '申', 戌: '申', 巳: '亥', 酉: '亥', 丑: '亥', 亥: '巳', 卯: '巳', 未: '巳' };
  for (const { gz, name, weight: w } of gzs) {
    const [g, z] = gz.split('');
    const gg = GOD_GROUP[tenGod(dm, g)], zg = GOD_GROUP[tenGodOfBranch(dm, z)];
    const hidAll = HIDDEN[z] || [];
    const groups = [gg, zg, ...hidAll.map((s) => GOD_GROUP[tenGod(dm, s)])];
    const has = (x: string) => groups.includes(x);
    if (cat === '總運') {
      const st = polarizeStem(bz, g, gzs);
      f.push({ side: '八字', label: `${name}${g}（${tenGod(dm, g)}，${st.grade}）`, value: st.value * w, why: `${name}天干${g}屬${STEM_ELEMENT[g]}，為日主${dm}的${tenGod(dm, g)}，${st.why}` });
      const ws = hidAll.length === 1 ? [1.2] : hidAll.length === 2 ? [0.8, 0.4] : [0.7, 0.35, 0.15];
      hidAll.forEach((s, k) => {
        const el = STEM_ELEMENT[s], god = tenGod(dm, s), tag = k === 0 ? `本氣${s}` : `藏${s}`;
        const hd = polarizeHidden(bz, s, gzs);
        f.push({ side: '八字', label: `${name}${z}${tag}（${god}，${hd.grade}）`, value: hd.value * ws[k] * w, why: `${name}地支${z}${k === 0 ? '本氣' : '所藏'}${s}屬${el}，為${god}，${hd.why}地支按藏干比例計分，不以本氣五行一概而論。` });
      });
    }
    if (cat === '工作') {
      if (has('官殺')) f.push({ side: '八字', label: `${name}見官殺`, value: (fav(STEM_ELEMENT[g]) || fav(BRANCH_ELEMENT[z]) ? 1 : -0.6) * w, why: `官殺代表職位與壓力；對本命為${fav(elOf(dm, '官殺')) ? '喜，主得職權' : '忌，主壓力、責任加重'}。` });
      if (has('印')) f.push({ side: '八字', label: `${name}見印星`, value: 0.6 * w, why: '印星代表貴人、資格、上司支持。' });
      if (has('食傷')) f.push({ side: '八字', label: `${name}見食傷`, value: (has('官殺') ? 0.25 : 0.65) * w, why: has('官殺') ? '食傷剋官，職位上容易意見不合，但技能與表達仍用得上。' : '食傷主技能、表達與創意，工作上是把本事做出來，不一定是壞事。' });
    }
    if (cat === '財運') {
      if (has('財')) f.push({ side: '八字', label: `${name}見財星`, value: (fav(elOf(dm, '財')) ? 1.5 : 0.5) * w, why: `財星透出／坐支，${fav(elOf(dm, '財')) ? '為喜，主進財' : '有財可見，但對身弱者是「財多身弱」，求財辛苦'}。` });
      if (has('比劫')) f.push({ side: '八字', label: `${name}見比劫`, value: (fav(elOf(dm, '比劫')) ? -0.3 : -1) * w, why: '比劫主競爭與分財，花費、借貸、合夥需留意。' });
      if (has('食傷')) f.push({ side: '八字', label: `${name}見食傷`, value: 0.5 * w, why: '食傷生財，靠技能與創意賺錢。' });
    }
    if (cat === '愛情') {
      const spouse = bz.gender === '男' ? '財' : '官殺';
      if (has(spouse)) f.push({ side: '八字', label: `${name}見配偶星（${spouse}）`, value: 1 * w, why: `${bz.gender === '男' ? '男命以財為妻' : '女命以官殺為夫'}，配偶星出現主感情議題被引動。` });
      if (TAOHUA[bz.pillars[0].zhi] === z || TAOHUA[dayZhi] === z) f.push({ side: '八字', label: `${name}${z}為桃花`, value: 1 * w, why: '咸池桃花支出現，人緣與異性緣增加。' });
    }
    if (cat === '出行' && (YIMA[bz.pillars[0].zhi] === z || YIMA[dayZhi] === z)) f.push({ side: '八字', label: `${name}${z}為驛馬`, value: 1 * w, why: '驛馬支出現，主出行、變動。' });
    if (cat === '父母' && has('印')) f.push({ side: '八字', label: `${name}見印星`, value: 0.8 * w, why: '印星代表母親與長輩。' });
    if (cat === '子女' && has('食傷')) f.push({ side: '八字', label: `${name}見食傷`, value: 0.6 * w, why: '食傷為子女星。' });
    if (cat === '健康') {
      const el = STEM_ELEMENT[g];
      if (has('印')) f.push({ side: '八字', label: `${name}見印星`, value: (fav(elOf(dm, '印')) ? 0.8 : 0.3) * w, why: '印星主身體資源與休養；印為喜時較能養身，為忌時容易思慮過重。' });
      if (has('食傷')) {
        const sg = elGradeOf(bz.yongshen, elOf(dm, '食傷')).grade;
        const sv = sg === '喜用' || sg === '次喜' ? 0.2 : sg === '閒' ? 0 : sg === '輕忌' ? -0.25 : -0.8;
        const soft = softenShiShang(bz, elOf(dm, '食傷'), sg, sv, gzs);
        f.push({ side: '八字', label: `${name}見食傷`, value: soft.value * w, why: `食傷主洩氣與勞心勞力，五行屬${sg}。${soft.extra}` });
      }
      if (has('官殺')) f.push({ side: '八字', label: `${name}見官殺`, value: (fav(elOf(dm, '官殺')) ? 0.2 : -0.5) * w, why: '官殺主壓力，壓力過大時身體也容易緊繃。' });
      const organ = ORGAN[el];
      const lifeEl = LIFESTYLE[el];
      const stH = polarizeStem(bz, g, gzs);
      const gW = stH.grade === '調候用神' ? 0.1 : stH.value >= 0 ? 0.3 * (stH.value / 1.2) : Math.max(-0.35, stH.value * 0.3);
      f.push({
        side: '八字', label: `${name}${g}屬${el}（${stH.grade}）`,
        value: gW * w,
        why: `${name}天干${g}屬${el}，對日主為${stH.grade}。依傳統五行藏象，${el}對應${organ}；這只是保養傾向，不是診斷或預測疾病。`,
        snip: stH.value >= 0
          ? { good: `${el}氣較得用，${organ}這塊相對有休養的本錢`, tip: lifeEl.tip }
          : { caution: `${el}氣偏旺或偏耗時，${lifeEl.watch}`, tip: lifeEl.tip },
      });
      const bel = BRANCH_ELEMENT[z];
      if (bel && bel !== el) {
        const bg = elGradeOf(bz.yongshen, bel);
        const lifeB = LIFESTYLE[bel];
        const bW = bg.grade === '喜用' || bg.grade === '次喜' ? 0.18 : bg.grade === '閒' || bg.grade === '輕忌' ? (bg.grade === '輕忌' ? -0.1 : 0) : -0.22;
        f.push({
          side: '八字', label: `${name}${z}屬${bel}（${bg.grade}${bg.note ? `，${bg.note}` : ''}）`,
          value: bW * w,
          why: `${name}地支${z}屬${bel}，對日主為${bg.grade}${bg.note ? `（${bg.note}）` : ''}。${bel}對應${ORGAN[bel]}，宜從作息與飲食上留意，不是疾病預測。`,
          snip: bW >= 0
            ? { good: `地支${bel}氣較得用，${ORGAN[bel]}相對較有休養空間`, tip: lifeB.tip }
            : { caution: `地支${bel}氣較擾或偏耗時，${lifeB.watch}`, tip: lifeB.tip },
        });
      }
      if (STEM_CH[dm] === g) {
        f.push({
          side: '八字', label: `${name}${g}沖日主${dm}`, value: -0.55 * ENGINE.chongW * w,
          why: '流運天干沖日主，心神較易起伏，作息容易被打亂。這是節奏上的提醒，不是診斷。',
          snip: { caution: '心神較易起伏，睡眠或精神消耗會明顯一些', tip: '事情排滿也要留睡前緩衝；若有不適，以醫療檢查為準，不要自行解讀成病兆' },
        });
      }
    }
    if (cat === '人際' && has('比劫')) f.push({ side: '八字', label: `${name}見比劫`, value: (fav(elOf(dm, '比劫')) ? 0.8 : -0.5) * w, why: '比劫代表朋友同儕。' });
    if (CH[dayZhi] === z) f.push({ side: '八字', label: `${name}${z}沖日支${dayZhi}`, value: (['健康', '愛情'].includes(cat) ? -1.5 : -0.7) * ENGINE.chongW * w, why: '日支為自身與配偶宮，被沖主身體、情緒或婚姻上的波動。', cites: [{ book: '滴天髓闡微', chapter: '通神論·歲運', text: '休囚繫乎運，尤系乎歲，戰衝視孰降，和好視孰切。' }], snip: cat === '健康' ? { caution: '身體節奏或情緒較容易起伏，宜放慢、少硬撐', tip: '作息先求規律；若有不適就去檢查，不要自己對號入座' } : undefined });
    if (XING[dayZhi]?.includes(z)) f.push({ side: '八字', label: `${name}${z}${dayZhi === z ? '自刑' : '刑'}日支${dayZhi}`, value: (cat === '健康' ? -0.8 : -0.35) * ENGINE.chongW * w, why: '刑主牽制與內耗，身體或作息較容易緊繃，宜放慢。這是傾向提醒，不是診斷。', snip: { caution: '作息或身體容易有緊繃、不順的感覺，宜放慢、少硬撐', tip: '睡眠與飲食先求規律；不適就去檢查，不要自己硬扛' } });
    if (HE[dayZhi] === z) f.push({ side: '八字', label: `${name}${z}合日支${dayZhi}`, value: (cat === '愛情' ? 1 : 0.4) * ENGINE.heW * w, why: '與日支相合，主和諧、有人相伴。' });
  }
  return f;
}
const ORGAN: Record<string, string> = { 木: '肝膽與筋膜、眼目', 火: '心臟、血液循環與用眼', 土: '脾胃與消化', 金: '肺部、呼吸道與皮膚', 水: '腎、泌尿、生殖與耳' };
const LIFESTYLE: Record<string, { watch: string; tip: string }> = {
  木: { watch: '宜留意眼睛痠脹、筋膜緊繃或情緒容易煩躁的傾向', tip: '適度伸展、減少長時間盯螢幕，睡前少生悶氣' },
  火: { watch: '宜留意心跳加快、口乾或睡眠較淺的傾向', tip: '白天事情排滿也要留睡前緩衝，少熬夜、少過量興奮性飲料' },
  土: { watch: '宜留意消化、胃口或身體沉重的傾向', tip: '飲食定時、少暴飲暴食，飯後散散步' },
  金: { watch: '宜留意呼吸道乾燥、皮膚或容易疲乏的傾向', tip: '注意空氣流通與保濕，運動以能說話的強度為宜' },
  水: { watch: '宜留意腰腎負擔、水腫或作息不穩的傾向', tip: '規律睡眠、避免憋尿與受寒，喝水但不要一次灌太多' },
};
const STEM_CH: Record<string, string> = { 甲: '庚', 庚: '甲', 乙: '辛', 辛: '乙', 丙: '壬', 壬: '丙', 丁: '癸', 癸: '丁' };
const XING: Record<string, string[]> = {
  寅: ['巳', '申'], 巳: ['寅', '申'], 申: ['寅', '巳'],
  丑: ['戌', '未'], 戌: ['丑', '未'], 未: ['丑', '戌'],
  子: ['卯'], 卯: ['子'],
  辰: ['辰'], 午: ['午'], 酉: ['酉'], 亥: ['亥'],
};
function elOf(dm: string, g: string) { const order = ['木', '火', '土', '金', '水']; const a = STEM_ELEMENT[dm]; const i = order.indexOf(a); return { 比劫: a, 食傷: order[(i + 1) % 5], 財: order[(i + 2) % 5], 官殺: order[(i + 3) % 5], 印: order[(i + 4) % 5] }[g]!; }

const ymd = (s: any) => `${s.getYear()}-${s.getMonth()}-${s.getDay()}`;

function assembleCat(key: CatKey, zwF: Factor[], bzF: Factor[], weight: number, summary: string, kind: ScopeKind, life?: LifeContext): CatResult {
  const ziwei = scoreFromFactors(zwF, { kind, cat: key, side: 'ziwei' });
  const bazi = scoreFromFactors(bzF, { kind, cat: key, side: 'bazi' });
  const fin = finalizePair(ziwei.score, bazi.score, weight);
  ziwei.score = fin.ziwei; bazi.score = fin.bazi;
  const score = fin.score;
  const pos = +(ziwei.pos * weight + bazi.pos * (1 - weight)).toFixed(2);
  const neg = +(ziwei.neg * weight + bazi.neg * (1 - weight)).toFixed(2);
  const factors = [...ziwei.factors, ...bazi.factors].sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  const el = energyLabel(pos, neg, score, factors);
  const plain = plainFromFactors(factors, key, { rating: ratingOf(score), life });
  return { key, score, pos, neg, label: el.label, tone: el.tone, rating: ratingOf(score), factors, energyWhy: el.why, summary, plain, ziwei, bazi, weight, diverge: divergeText(ziwei.score, bazi.score, factors) };
}

function applyTotalBlend(cats: CatResult[], weight: number, kind: ScopeKind, life?: LifeContext) {
  const t = cats.find((c) => c.key === '總運');
  const parts = CORE_CATS.map((k) => cats.find((c) => c.key === k)).filter((x): x is CatResult => !!x);
  if (!t || parts.length < 4) return;
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const palaceZ = t.ziwei.net ?? (t.ziwei.pos - t.ziwei.neg);
  const palaceB = t.bazi.net ?? (t.bazi.pos - t.bazi.neg);
  const coreZ = avg(parts.map((p) => p.ziwei.net ?? (p.ziwei.pos - p.ziwei.neg)));
  const coreB = avg(parts.map((p) => p.bazi.net ?? (p.bazi.pos - p.bazi.neg)));
  const netZ = TOTAL_PALACE_W * palaceZ + (1 - TOTAL_PALACE_W) * coreZ;
  const netB = TOTAL_PALACE_W * palaceB + (1 - TOTAL_PALACE_W) * coreB;
  const origZ = t.ziwei.score, origB = t.bazi.score;
  const fin = finalizePair(calibrateNet(netZ, kind, '總運', 'ziwei'), calibrateNet(netB, kind, '總運', 'bazi'), weight);
  t.ziwei = { ...t.ziwei, score: fin.ziwei, net: +netZ.toFixed(2) };
  t.bazi = { ...t.bazi, score: fin.bazi, net: +netB.toFixed(2) };
  t.score = fin.score;
  t.rating = ratingOf(fin.score);
  t.diverge = divergeText(fin.ziwei, fin.bazi, t.factors);
  t.blendNote = `總運淨分由命宮／日主題材 ${Math.round(TOTAL_PALACE_W * 100)}% 與工作、財運、愛情、健康平均 ${Math.round((1 - TOTAL_PALACE_W) * 100)}% 合成後再校正：紫微 ${fin.ziwei}（宮位題材原 ${origZ}），八字 ${fin.bazi}（干支題材原 ${origB}），以紫微 ${Math.round(weight * 100)}%・八字 ${Math.round((1 - weight) * 100)}% 加權並輕微拉伸，得 ${fin.score} 分。`;
  t.plain = plainFromFactors(t.factors, '總運', { rating: t.rating, life });
  const el = energyLabel(t.pos, t.neg, t.score, t.factors);
  t.label = el.label; t.tone = el.tone; t.energyWhy = el.why;
}

function neededCats(cats: CatKey[]): CatKey[] {
  if (!cats.includes('總運')) return cats;
  const extra = CORE_CATS.filter((k) => !cats.includes(k));
  return extra.length ? [...cats, ...extra] : cats;
}

export function ziweiDecades(c: ZChart): DalimInfo[] {
  const birthY = Number(c.solarDate.split('-')[0]);
  return [...c.palaces].sort((a, b) => a.decadal[0] - b.decadal[0]).filter((p) => p.decadal[0] < 100).map((p) => ({
    index: p.index, ages: [p.decadal[0], p.decadal[1]] as [number, number],
    startYear: birthY + p.decadal[0] - 1, endYear: birthY + p.decadal[1] - 1,
    gz: p.stem + p.branch, name: p.name,
  }));
}

/** 年運可選範圍：出生年至約 90 歲，並涵蓋全部大限與大運。 */
export function lifeYearRange(c: ZChart, bz: BaZi): { start: number; end: number } {
  const birth = bz.birthYear;
  const dals = ziweiDecades(c);
  const start = Math.min(birth, dals[0]?.startYear ?? birth, bz.xiaoyun[0]?.year ?? birth, bz.dayun[0]?.startYear ?? birth);
  const end = Math.max(birth + 90, dals[dals.length - 1]?.endYear ?? birth, bz.dayun[bz.dayun.length - 1]?.endYear ?? birth);
  return { start, end };
}

export function intersectedPeriods(c: ZChart, bz: BaZi): PeriodSeg[] {
  const segs: PeriodSeg[] = [];
  for (const dl of ziweiDecades(c)) {
    for (const dy of bz.dayun) {
      const s = Math.max(dl.startYear, dy.startYear), e = Math.min(dl.endYear, dy.endYear);
      if (s <= e) segs.push({
        startYear: s, endYear: e, dalim: dl,
        dayun: { gz: dy.gz, startYear: dy.startYear, endYear: dy.endYear, startAge: dy.startAge, endAge: dy.endAge },
      });
    }
  }
  return segs.sort((a, b) => a.startYear - b.startYear);
}

function yearTag(ys: number[], n: number): string {
  if (ys.length === 1) return `（${ys[0]}年）`;
  if (ys.length <= 3) return `（${ys.join('、')}年）`;
  return ys.length >= n ? `（每年）` : `（${ys.length} 年有）`;
}

/**
 * 十年（或大限×大運重疊段）分數的校正參數，依合成命盤的「十年聚合值」分布擬合，不沿用年度曲線。
 * s1：單年 u 的標準差；s10：十年平均 u 的標準差（兩者推出年與年之間的相關，用來換算任意年數的平均）；
 * sS：大限／大運結構分 u 的標準差；mid/lo/hi：把合成值 R 映到 P10≈32、P50≈55、P90≈78。
 */
export const SPAN_ALPHA = 0.5;
export const SPAN_CAL: Record<string, { s1: number; s10: number; sS: number; mid: number; lo: number; hi: number }> = {
  '總運:ziwei': { s1: 0.387, s10: 0.122, sS: 0.373, mid: -0.035, lo: 1.985, hi: 1.902 },
  '總運:bazi': { s1: 0.378, s10: 0.177, sS: 0.319, mid: 0.006, lo: 2.550, hi: 2.655 },
  '工作:ziwei': { s1: 0.383, s10: 0.121, sS: 0.379, mid: -0.005, lo: 1.926, hi: 1.992 },
  '工作:bazi': { s1: 0.383, s10: 0.183, sS: 0.318, mid: 0.163, lo: 2.867, hi: 2.235 },
  '財運:ziwei': { s1: 0.384, s10: 0.121, sS: 0.387, mid: 0.034, lo: 1.903, hi: 1.658 },
  '財運:bazi': { s1: 0.400, s10: 0.173, sS: 0.388, mid: -0.053, lo: 2.184, hi: 2.318 },
  '愛情:ziwei': { s1: 0.378, s10: 0.126, sS: 0.382, mid: 0.015, lo: 1.830, hi: 2.051 },
  '愛情:bazi': { s1: 0.411, s10: 0.183, sS: 0.384, mid: 0.374, lo: 2.918, hi: 2.020 },
  '健康:ziwei': { s1: 0.381, s10: 0.113, sS: 0.384, mid: 0.004, lo: 1.757, hi: 1.756 },
  '健康:bazi': { s1: 0.383, s10: 0.195, sS: 0.306, mid: 0.031, lo: 2.511, hi: 2.599 },
  '家庭:ziwei': { s1: 0.386, s10: 0.118, sS: 0.362, mid: -0.040, lo: 1.831, hi: 2.082 },
  '家庭:bazi': { s1: 0.378, s10: 0.171, sS: 0.332, mid: 0.101, lo: 2.785, hi: 2.101 },
  '人際:ziwei': { s1: 0.380, s10: 0.099, sS: 0.389, mid: 0.033, lo: 1.857, hi: 1.630 },
  '人際:bazi': { s1: 0.354, s10: 0.277, sS: 0.362, mid: 0.211, lo: 3.285, hi: 1.998 },
  '出行:ziwei': { s1: 0.379, s10: 0.117, sS: 0.374, mid: -0.016, lo: 1.764, hi: 1.973 },
  '出行:bazi': { s1: 0.387, s10: 0.167, sS: 0.274, mid: 0.044, lo: 2.487, hi: 2.324 },
  '父母:ziwei': { s1: 0.377, s10: 0.106, sS: 0.379, mid: 0.018, lo: 1.758, hi: 1.720 },
  '父母:bazi': { s1: 0.430, s10: 0.191, sS: 0.475, mid: 0.121, lo: 2.578, hi: 2.063 },
  '子女:ziwei': { s1: 0.371, s10: 0.105, sS: 0.378, mid: -0.048, lo: 1.605, hi: 1.815 },
  '子女:bazi': { s1: 0.434, s10: 0.193, sS: 0.450, mid: 0.142, lo: 2.409, hi: 2.163 },
};
function spanSd(p: { s1: number; s10: number }, n: number) {
  const rho = Math.min(1, Math.max(0, ((p.s10 * p.s10) / (p.s1 * p.s1) - 0.1) / 0.9));
  return p.s1 * Math.sqrt(rho + (1 - rho) / Math.max(1, n));
}
/** 合成值 R＝α·(各年平均 u／其標準差)＋(1−α)·(結構 u／其標準差)。 */
export function spanR(uMean: number, uStruct: number, n: number, cat: CatKey, side: CalSide): number {
  const p = SPAN_CAL[`${cat}:${side}`] ?? SPAN_CAL[`總運:${side}`] ?? { s1: 0.39, s10: 0.15, sS: 0.39, mid: 0, lo: 2, hi: 2 };
  return SPAN_ALPHA * (uMean / Math.max(0.02, spanSd(p, n))) + (1 - SPAN_ALPHA) * (uStruct / Math.max(0.02, p.sS));
}
export function spanScore(uMean: number, uStruct: number, n: number, cat: CatKey, side: CalSide): number {
  const p = SPAN_CAL[`${cat}:${side}`] ?? SPAN_CAL[`總運:${side}`] ?? { s1: 0.39, s10: 0.15, sS: 0.39, mid: 0, lo: 2, hi: 2 };
  const r = spanR(uMean, uStruct, n, cat, side);
  return Math.max(SCORE_FLOOR, Math.min(SCORE_CEIL, 55 + 50 * Math.tanh((r - p.mid) / Math.max(0.3, r >= p.mid ? p.hi : p.lo))));
}
type StructPart = { cat: CatResult; n: number };
function avgCat(key: CatKey, list: CatResult[], weight: number, yrs?: number[], life?: LifeContext, structs: StructPart[] = []): CatResult {
  const n = list.length || 1;
  const mean = (f: (x: CatResult) => number) => list.reduce((a, x) => a + f(x), 0) / n;
  const sN = structs.reduce((a, s) => a + s.n, 0);
  const sMean = (f: (x: CatResult) => number) => (sN ? structs.reduce((a, s) => a + f(s.cat) * s.n, 0) / sN : 0);
  const zsc = spanScore(mean((x) => toU(x.ziwei.score)), sMean((x) => toU(x.ziwei.score)), n, key, 'ziwei');
  const bsc = spanScore(mean((x) => toU(x.bazi.score)), sMean((x) => toU(x.bazi.score)), n, key, 'bazi');
  const fin = finalizePair(zsc, bsc, weight);
  const score = fin.score, zwS = fin.ziwei, bzS = fin.bazi;
  const pos = +(list.reduce((a, x) => a + x.pos, 0) / n).toFixed(2);
  const neg = +(list.reduce((a, x) => a + x.neg, 0) / n).toFixed(2);
  const zp = +(list.reduce((a, x) => a + x.ziwei.pos, 0) / n).toFixed(2);
  const zn = +(list.reduce((a, x) => a + x.ziwei.neg, 0) / n).toFixed(2);
  const bp = +(list.reduce((a, x) => a + x.bazi.pos, 0) / n).toFixed(2);
  const bn = +(list.reduce((a, x) => a + x.bazi.neg, 0) / n).toFixed(2);
  // 十年清單：每條因子只列一次，標上出現的年份；各年的流年忌已算在當年分數裡，不在這裡疊加
  const freq = new Map<string, Factor>();
  const seenYears = new Map<string, number[]>();
  list.forEach((x, idx) => {
    const y = yrs?.[idx];
    for (const f of x.factors) {
      const cur = freq.get(f.label);
      if (!cur || Math.abs(f.value) > Math.abs(cur.value)) freq.set(f.label, f);
      if (y != null) seenYears.set(f.label, [...(seenYears.get(f.label) ?? []), y]);
    }
  });
  const byAbs = (a: Factor, b: Factor) => Math.abs(b.value) - Math.abs(a.value);
  const allF = [...freq.values()].sort(byAbs);
  // 十年清單裡，每個化忌因子都要列出（各年的忌各一條、附年份），其餘因子取份量最大的前幾項
  const picked = yrs ? [...allF.filter((f) => !/化忌/.test(f.label)).slice(0, 20), ...allF.filter((f) => /化忌/.test(f.label))].sort(byAbs) : allF.slice(0, 16);
  // 大限／大運本身的結構因子（十年都在），放在最前面並標明
  const structF: Factor[] = [];
  const seenS = new Set<string>();
  for (const s of structs) for (const f of s.cat.factors) {
    if (seenS.has(f.label) || /（底盤）/.test(f.label)) continue;
    seenS.add(f.label); structF.push({ ...f, label: `${f.label}（十年結構）` });
  }
  structF.sort(byAbs);
  const factors = picked.map((f) => {
    const ys = seenYears.get(f.label);
    if (!yrs || !ys) return f;
    const tw = ys.length === 1 ? `${ys[0]}年` : ys.length >= n ? '這段期間每年' : '這幾年';
    return { ...f, label: f.label + yearTag(ys, n), years: ys, plain: f.plain?.replace(/^(〔[^〕]*〕)今年/, `$1${tw}`) };
  });
  const allFactors = [...structF.slice(0, 8), ...factors];
  const summary = `這段期間共 ${n} 年。分數一半看大限／大運本身（四化入宮、大運干支對命局的喜忌），一半看各年平均，再和許多命盤的十年分布比較後校正。主要影響：${allFactors.slice(0, 3).map((x) => x.label).join('、') || '各年流年起伏為主'}。`;
  const ziwei: SideScore = { score: zwS, pos: zp, neg: zn, factors: allFactors.filter((f) => f.side !== '八字') };
  const bazi: SideScore = { score: bzS, pos: bp, neg: bn, factors: allFactors.filter((f) => f.side === '八字') };
  // 能量顏色：用大限／大運結構因子判斷（各年因子聯集幾乎一定含「確定喜」，會讓 95% 的十年都變紅）
  const sp = sN ? structs.reduce((a, s) => a + s.cat.pos * s.n, 0) / sN : pos;
  const sn = sN ? structs.reduce((a, s) => a + s.cat.neg * s.n, 0) / sN : neg;
  const el = energyLabel(sp, sn, score, sN ? structF : factors);
  const plain = plainFromFactors(allFactors, key, { rating: ratingOf(score), life });
  const blendNote = key === '總運' ? `十年分＝大限／大運結構 ${Math.round((1 - SPAN_ALPHA) * 100)}%＋各年平均 ${Math.round(SPAN_ALPHA * 100)}%，再依合成命盤的十年分布校正（紫微 ${zwS}、八字 ${bzS}，綜合 ${score}）。` : undefined;
  return { key, score, pos: sN ? +sp.toFixed(2) : pos, neg: sN ? +sn.toFixed(2) : neg, label: el.label, tone: el.tone, rating: ratingOf(score), factors: allFactors, energyWhy: el.why, summary, plain, ziwei, bazi, weight, diverge: divergeText(zwS, bzS, allFactors), blendNote };
}

export function fortuneSpan(c: ZChart, bz: BaZi, startYear: number, endYear: number, cats: CatKey[] = MAIN_CATS, weight = DEFAULT_WEIGHT, attachSegments = true, life?: LifeContext): FortuneResult {
  const w = clampWeight(weight);
  const years: number[] = [];
  const yearly: FortuneResult[] = [];
  for (let y = startYear; y <= endYear; y++) {
    years.push(y);
    yearly.push(fortune(c, bz, 'year', { year: y, weight: w }, cats));
  }
  const keys = cats;
  // 每一年所屬的（大限, 大運）組合；同一組合只算一次結構分
  const dals = ziweiDecades(c);
  const groups: { key: string; years: number[]; res: FortuneResult }[] = [];
  for (const y of years) {
    const dl = dals.find((d) => y >= d.startYear && y <= d.endYear);
    const dy = bz.dayun.find((d) => y >= d.startYear && y <= d.endYear);
    if (!dl) continue;
    const gk = `${dl.index}|${dy?.gz ?? ''}|${dy?.startYear ?? ''}`;
    const g = groups.find((x) => x.key === gk);
    if (g) { g.years.push(y); continue; }
    groups.push({ key: gk, years: [y], res: fortune(c, bz, 'decade', { structural: true, decadeIndex: dl.index, anchorDate: `${y}-7-1`, weight: w, startYear: y, endYear: y }, cats) });
  }
  const structsFor = (k: CatKey, ys: number[]): StructPart[] => groups.map((g) => ({ cat: g.res.cats.find((x) => x.key === k)!, n: g.years.filter((y) => ys.includes(y)).length })).filter((s) => s.n > 0 && s.cat);
  const out = keys.map((k) => avgCat(k, yearly.map((r) => r.cats.find((x) => x.key === k)!), w, years, life, structsFor(k, years)));
  const mid = yearly[Math.floor(yearly.length / 2)] ?? yearly[0];
  const segs = attachSegments ? intersectedPeriods(c, bz).filter((s) => s.endYear >= startYear && s.startYear <= endYear) : [];
  const segments = segs.length > 1 ? segs.map((span) => {
    const y0 = Math.max(span.startYear, startYear), y1 = Math.min(span.endYear, endYear);
    const part = yearly.filter((r, i) => years[i] >= y0 && years[i] <= y1);
    const partYears = years.filter((y) => y >= y0 && y <= y1);
    return { span: { ...span, startYear: y0, endYear: y1 }, cats: keys.map((k) => avgCat(k, part.map((r) => r.cats.find((x) => x.key === k)!), w, partYears, life, structsFor(k, partYears))) };
  }) : undefined;
  const dl = ziweiDecades(c).find((d) => mid && mid.horoDate && Number(mid.horoDate.split('-')[0]) >= d.startYear && Number(mid.horoDate.split('-')[0]) <= d.endYear) ?? ziweiDecades(c).find((d) => startYear <= d.endYear && endYear >= d.startYear);
  const dy = bz.dayun.filter((d) => d.endYear >= startYear && d.startYear <= endYear);
  const zwLabel = segs.length === 1 ? `紫微大限 ${segs[0].dalim.gz}・${segs[0].dalim.name}（${segs[0].dalim.ages[0]}–${segs[0].dalim.ages[1]}歲）` : `紫微大限 ${[...new Set(segs.map((s) => `${s.dalim.gz}・${s.dalim.name}`))].join('、') || dl?.gz || ''}`;
  const bzLabel = dy.length === 1 ? `八字大運 ${dy[0].gz}（${dy[0].startYear}–${dy[0].endYear}，${dy[0].startAge}–${dy[0].endAge}歲）` : `八字大運 ${dy.map((d) => `${d.gz} ${d.startYear}–${d.endYear}`).join('、')}`;
  const yearScores: YearScore[] = yearly.map((r, i) => {
    const t = r.cats.find((c) => c.key === '總運') ?? r.cats[0];
    return { year: years[i], score: t.score, ziwei: t.ziwei.score, bazi: t.bazi.score, rating: t.rating };
  });
  const bestYear = yearScores.reduce((a, x) => (x.score > a.score || (x.score === a.score && x.year < a.year) ? x : a), yearScores[0]);
  const worstYear = yearScores.reduce((a, x) => (x.score < a.score || (x.score === a.score && x.year < a.year) ? x : a), yearScores[0]);
  return {
    kind: 'decade', title: `${startYear}–${endYear}年`, range: `${startYear}-${endYear}`,
    mingIndex: mid?.mingIndex ?? (dl?.index ?? 0), stem: mid?.stem ?? '', branch: mid?.branch ?? '',
    gz: segs.length === 1 ? segs[0].dalim.gz : (dy.length === 1 ? dy[0].gz : `${startYear}–${endYear}`),
    dominant: mid?.dominant ?? [], cats: out, horoDate: mid?.horoDate ?? `${startYear}-7-1`,
    weight: w, zwLabel, bzLabel, segments, years, yearScores, bestYear, worstYear,
  };
}

export function fortune(c: ZChart, bz: BaZi, kind: ScopeKind, opt: FortuneOpt, cats: CatKey[] = MAIN_CATS): FortuneResult {
  const weight = clampWeight(opt.weight);
  if (kind === 'decade') {
    const birthY = Number(c.solarDate.split('-')[0]);
    let y0 = opt.startYear, y1 = opt.endYear;
    if ((y0 == null || y1 == null) && opt.decadeIndex != null) {
      const p = c.palaces[opt.decadeIndex];
      y0 = birthY + p.decadal[0] - 1; y1 = birthY + p.decadal[1] - 1;
    }
    if (y0 != null && y1 != null && !opt.structural) return fortuneSpan(c, bz, y0, y1, cats, weight, true, opt.life);
  }
  let date: string; let title = ''; let range = '';
  if (kind === 'day') { date = opt.date!; const s = Solar.fromYmd(...date.split('-').map(Number) as [number, number, number]); const l = s.getLunar(); title = `${s.getMonth()}/${s.getDay()}（農曆${toTw(l.getMonthInChinese())}月${l.getDayInChinese()}）`; range = date; }
  else if (kind === 'month') { const lm = Lunar.fromYmd(opt.year!, opt.lunarMonth!, 1); const s = lm.getSolar(); const days = (L as any).LunarMonth.fromYm(opt.year!, opt.lunarMonth!).getDayCount(); const e = s.next(days - 1); date = ymd(Lunar.fromYmd(opt.year!, opt.lunarMonth!, 15).getSolar()); title = `農曆${toTw(lm.getMonthInChinese())}月`; range = `${s.getMonth()}.${s.getDay()}-${e.getMonth()}.${e.getDay()}`; }
  else if (kind === 'year') { const s = Lunar.fromYmd(opt.year!, 1, 1).getSolar(); const e = Lunar.fromYmd(opt.year! + 1, 1, 1).getSolar().next(-1); date = ymd(Lunar.fromYmd(opt.year!, 6, 1).getSolar()); title = `${opt.year}年`; range = `${s.getYear()}.${s.getMonth()}.${s.getDay()}-${e.getYear()}.${e.getMonth()}.${e.getDay()}`; }
  else { const p = c.palaces[opt.decadeIndex!]; const birthY = Number(c.solarDate.split('-')[0]); const y = birthY + p.decadal[0]; date = `${y}-7-1`; title = `${p.decadal[0]}–${p.decadal[1]}歲大限`; range = `${birthY + p.decadal[0] - 1}-${birthY + p.decadal[1] - 1}`; }
  if (opt.anchorDate && (kind === 'year' || kind === 'month' || kind === 'decade')) date = opt.anchorDate;
  const h = horoscope(c, date);
  const sc = { day: h.daily, month: h.monthly, year: h.yearly, decade: h.decadal }[kind];
  const upper = { day: h.monthly, month: h.yearly, year: h.decadal, decade: null }[kind];
  const layers: Layer[] = [{ stem: sc.stem, weight: 1, name: SCOPE_NAME[kind], stars: sc.stars, prefix: FLOW_PREFIX[kind] }];
  if (upper) layers.push({ stem: upper.stem, weight: ENGINE.zwUpperW, name: { day: '流月', month: '流年', year: '大限' }[kind as 'day'] });
  else layers.push({ stem: c.yearStem, weight: 0.5, name: '生年' });
  const [Y, M, D] = date.split('-').map(Number);
  const gzi = ganzhiOf(Y, M, D);
  const dayun = bz.dayun.find((d) => Y >= d.startYear && Y <= d.endYear);
  const gzs = kind === 'day' ? [{ gz: gzi.day, name: '流日', weight: 1 }, { gz: gzi.month, name: '流月', weight: ENGINE.bzUpperW }]
    : kind === 'month' ? [{ gz: gzi.month, name: '流月', weight: 1 }, { gz: gzi.year, name: '流年', weight: ENGINE.bzUpperW }]
    : kind === 'year' ? [{ gz: gzi.year, name: '流年', weight: 1 }, ...(dayun ? [{ gz: dayun.gz, name: '大運', weight: ENGINE.dayunW }] : [])]
    : dayun ? [{ gz: dayun.gz, name: '大運', weight: 1 }] : [];
  const mingIdx = sc.index;
  const want = cats;
  const compute = neededCats(cats);
  const all: CatResult[] = compute.map((key) => {
    const zwF: Factor[] = [];
    for (const [pn, pw] of CAT_PALACES[key]) {
      const ni = palaceIndexFrom(mingIdx, pn);
      zwF.push(...palaceFactors(c, ni, `${SCOPE_NAME[kind][0]}${pn}`, key, layers, pn).map((x) => ({ ...x, value: x.value * pw })));
    }
    const bzF = baziFactors(bz, gzs, key);
    if (key === '愛情' || key === '家庭') { zwF.push(...liuqinZwFactors(c, key, layers)); bzF.push(...liuqinBzFactors(bz, key, gzs)); }
    const ni = palaceIndexFrom(mingIdx, CAT_PALACES[key][0][0]);
    const np = c.palaces[ni];
    const top = [...zwF, ...bzF].sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 3).map((x) => x.label).join('、');
    const summary = `${SCOPE_NAME[kind]}${CAT_PALACES[key][0][0]}落在原局${np.name}（${np.stem}${np.branch}，${np.major.map((s) => s.name).join('、') || '無主星'}）。主要影響：${top || '無明顯引動'}。`;
    return assembleCat(key, zwF, bzF, weight, summary, kind, opt.life);
  });
  applyTotalBlend(all, weight, kind, opt.life);
  const out = want.map((k) => all.find((x) => x.key === k)!);
  const mp = c.palaces[mingIdx];
  const zwName = SCOPE_NAME[kind];
  const bzBits = gzs.map((g) => `${g.name} ${g.gz}`).join('、');
  return { kind, title, range, mingIndex: mingIdx, stem: sc.stem, branch: sc.branch, gz: sc.stem + sc.branch, dominant: (mp.major.length ? mp.major : c.palaces[opposite(mingIdx)].major).map((s) => s.name), cats: out, horoDate: date, weight, zwLabel: `紫微${zwName} ${sc.stem}${sc.branch}`, bzLabel: bzBits ? `八字 ${bzBits}` : undefined };
}

export function dominantText(r: FortuneResult) {
  const d = r.dominant.map((n) => `${n}（${STARS[n]?.keywords.slice(0, 3).join('、')}）`).join('、');
  if (r.kind === 'decade') {
    const bits = [r.zwLabel, r.bzLabel].filter(Boolean).join('；');
    return bits ? `${bits}。` : `${SCOPE_NAME[r.kind]}命宮在${BRANCHES[(r.mingIndex + 2) % 12]}，由${d || '借對宮星'}主導。`;
  }
  return `${SCOPE_NAME[r.kind]}命宮在${BRANCHES[(r.mingIndex + 2) % 12]}，由${d || '借對宮星'}主導。`;
}
export function weekDays(date: string) {
  const [y, m, d] = date.split('-').map(Number); const s = Solar.fromYmd(y, m, d); const wd = s.getWeek(); const mon = s.next(-(wd === 0 ? 6 : wd - 1));
  return Array.from({ length: 7 }, (_, i) => { const x = mon.next(i); const l = x.getLunar(); const fest = pickFestivalFrom(x.getYear(), x.getMonth(), x.getDay(), [...l.getFestivals(), ...x.getFestivals()], l.getJieQi()); return { date: ymd(x), md: `${x.getMonth()}.${x.getDay()}`, wd: '一二三四五六日'[i], lunar: l.getDayInChinese() === '初一' ? toTw(l.getMonthInChinese()) + '月' : l.getDayInChinese(), fest }; });
}
export function lunarMonthDays(year: number, lunarMonth: number) {
  const s = Lunar.fromYmd(year, lunarMonth, 1).getSolar();
  const days = (L as any).LunarMonth.fromYm(year, lunarMonth).getDayCount();
  return Array.from({ length: days }, (_, i) => {
    const x = s.next(i);
    const l = x.getLunar();
    return { date: ymd(x), md: `${x.getMonth()}.${x.getDay()}`, wd: '日一二三四五六'[x.getWeek()], lunar: l.getDayInChinese() === '初一' ? toTw(l.getMonthInChinese()) + '月' : l.getDayInChinese() };
  });
}
