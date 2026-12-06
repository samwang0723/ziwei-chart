/**
 * 運勢評分模型（透明、可追溯）
 * ------------------------------------------------------------
 * 每個類別先分別算出「紫微分」與「八字分」，再依權重合成總分（預設各 50%，
 * 可在運勢頁調整，記在 localStorage `zw.fortuneWeight.v3`，紫微權重介於 0.2–0.8）。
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
 * 流派：紫微採三合派（不用飛星派的宮干飛化、自化、來因宮、忌轉忌），八字採子平法（《子平真詮》《滴天髓》）。
 *  紫微另計三方四正吉煞會照（對宮 ×0.5、三合 ×0.4）、羊陀夾 −1、祿存坐守 +0.8、雙祿會照 +0.8、
 *  生年權 +0.5／科 +0.4／忌 −1（底盤），命宮格局：紫府朝垣、府相朝垣、日月並明、機月同梁。
 *  八字另計：沖月令 −0.9、伏吟 −0.6、天剋地沖 −1～−1.5、三合三會成局（依五行喜忌 ±）、歲運並臨（喜 +0.8／忌 −1.5）、
 *  《子平真詮》格局成敗：歲運透出相神為成格 +0.8、透出破格之神為敗格 −0.8（只計總運、工作）。
 *  大運前五年看天干、後五年看地支（依實際交運日）：天干段另看運干剋／合日主、與流年天干剋合；地支段另看與流年地支沖合。
 *
 * 換算（固定公式，不依任何人的事件或分布擬合，見 docs/scoring-rules.md）：
 *  吉、凶分開累計，吉凶比 r =(Σ吉 − Σ凶)/(Σ吉 + Σ凶 + 0.5)，力度 I = 1 − e^(−(Σ吉+Σ凶)/3.5)，分 = 50 + 45·r·I。
 *  綜合分 = 紫微 50% ＋ 八字 50%（可調）。同向因子以 softenStack 遞減疊加，單一因子上限 ±FACTOR_CAP。
 *  總運：吉、凶各由命宮／日主 75% ＋ 五類（工作、財運、愛情、健康、家庭）中最吉／最凶一類 25% 合成。
 *
 * 十年運：吉、凶指數＝大限／大運結構 60% ＋ 各年平均 40%，再用同一公式換算。
 * 結構分＝大限天干四化入宮、運羊陀祿等＋大運干支對命局喜忌，依（大限, 大運）組合按年數加權。能量顏色看結構因子。
 * 重疊時段（大限 × 大運）仍列成時間軸，避免把換運年份平均進整段大限而看不見轉折。
 *
 * 能量顏色看「比例方向 + 確定的喜／忌驅動」：正：負低於 5:5，且本期因子裡有確定的忌
 *（紫微：化忌沖／偏波動，或羊陀火鈴空劫等重煞；八字：流日／流月干支為忌、或沖刑日支／日主），
 * 才標青色負能量，強度為次強／強／暴強。高於 5:5 且有確定的喜（化祿權科入、或喜用神干支）才標紅色正能量。
 * 其餘（含平、以及有傾斜但沒有確定驅動的日子）一律黃色正負能量，標出比例。紅色／青色絕不標「平」。
 * 柱高依分數，分數越高柱越長。
 * 紫微與八字相差超過 20 分時，畫面上會用白話說明兩邊為什麼看法不同。
 */
import type { ZChart } from './ziwei';
import { horoscope, starLocator, opposite, sanfang, palaceIndexFrom } from './ziwei';
import { SIHUA, HUA, LUCKY, SHA, STEM_ELEMENT, BRANCH_ELEMENT, BRANCHES } from './consts';
import type { BaZi } from './bazi';
import { gzParts, dayunAt, type GzLayer } from './bazi';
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
export interface SideScore { score: number; pos: number; neg: number; net?: number; factors: Factor[]; /** 吉指數、凶指數（0–1，內部用） */ gIdx?: number; xIdx?: number; }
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
/** v3：改回規則評分後預設紫微、八字各半，舊存值不沿用 */
export const WEIGHT_KEY = 'zw.fortuneWeight.v3';
export const DIVERGE_GAP = 20;
export const SCORE_FLOOR = 5;
export const SCORE_CEIL = 98;
/** 同向因子堆疊時的飽和上限（與單一因子上限相同），供 softenStack 使用。 */
export const STACK_CAP = FACTOR_CAP;
/** 總運：命宮／日主題材占 75%，工作、財運、愛情、健康占 25%（吉取平均、凶取最重的一類）。 */
export const TOTAL_PALACE_W = 0.75;
/** 總運的凶要看的其他類別（固定集合，結果不因畫面要求哪些類別而變）。 */
export const TOTAL_X_CATS: CatKey[] = ['工作', '財運', '愛情', '健康', '家庭'];

export type CalSide = 'ziwei' | 'bazi';
/**
 * 規則分 → 0–100 的固定公式（不依任何人的事件或分布擬合）：
 *   吉、凶分開累計（Σ吉、Σ凶），不先互相抵銷。
 *   吉凶比 r = (Σ吉 − Σ凶) / (Σ吉 + Σ凶 + RULE_EPS)，介於 −1 與 1；
 *   力度 I = 1 − e^(−(Σ吉 + Σ凶) / RULE_S)，RULE_S = 3.5（一條滿額化祿或化忌 ≈ 0.63）。
 *   分數 = 50 + 45·r·I。
 * 古法「吉多凶少為吉、凶多吉少為凶、吉凶相半論平（主起伏）」：大起大落的時段吉凶比接近 0，
 * 不會讀成很好；只有吉明顯多於凶、且力度夠時才高。吉指數 G、凶指數 X（各自 1 − e^(−Σ/RULE_S)）只供內部檢查。
 */
export const RULE_S = 3.5;
export const RULE_EPS = 0.5;
export const saturate = (sum: number) => 1 - Math.exp(-Math.max(0, sum) / RULE_S);
const unsat = (i: number) => -RULE_S * Math.log(1 - Math.min(Math.max(i, 0), 0.99999));
/** 以 Σ吉、Σ凶 直接計分。 */
export function ruleScoreSums(g: number, x: number): number {
  g = Math.max(0, g); x = Math.max(0, x);
  const r = (g - x) / (g + x + RULE_EPS), I = 1 - Math.exp(-(g + x) / RULE_S);
  return Math.max(SCORE_FLOOR, Math.min(SCORE_CEIL, Math.round(50 + 45 * r * I)));
}
/** 以吉、凶指數計分（十年結構與各年指數加權後使用），先還原成等效的 Σ。 */
export function ruleScore(G: number, X: number): number { return ruleScoreSums(unsat(G), unsat(X)); }
/** 紫微、八字合成：直接加權平均（預設各半），權重 0 或 1 時就是該側原分。 */
export function finalizePair(z: number, b: number, weight = DEFAULT_WEIGHT) {
  const zs = Math.max(SCORE_FLOOR, Math.min(SCORE_CEIL, z));
  const bs = Math.max(SCORE_FLOOR, Math.min(SCORE_CEIL, b));
  const mixed = weight <= 0 ? bs : weight >= 1 ? zs : zs * weight + bs * (1 - weight);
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
  void opt;
  const G = saturate(pos), X = saturate(neg);
  return { score: Math.round(ruleScore(G, X)), pos: +pos.toFixed(2), neg: +neg.toFixed(2), net: +(pos - neg).toFixed(2), factors: capped, gIdx: +G.toFixed(4), xIdx: +X.toFixed(4) };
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
  f.push(...sanheBase(c, natalIdx, palName, cat, layers));
  const g = p.minor.filter((s) => LUCKY.includes(s.name)), b = p.minor.filter((s) => SHA.includes(s.name));
  if (g.length) f.push({ label: `${g.map((s) => s.name).join('')}（底盤）`, value: 0.3 * g.length, why: '原局六吉星在此，有助力。', side: '紫微' });
  if (b.length) f.push({ label: `${b.map((s) => s.name).join('')}（底盤）`, value: -0.5 * b.length, why: '原局六煞星在此，帶來壓力或波折。', side: '紫微' });
  return f;
}

/**
 * 三合派底盤規則（本宮以外）：三方四正的吉煞會照、羊陀夾、祿存與雙祿、生年權科忌，以及命宮常見格局。
 * 分值固定：本宮已另計；對宮 ×0.5、三合宮 ×0.4。
 */
const allStars = (p: ZChart['palaces'][number]) => [...p.major, ...p.minor, ...p.adj];
function sanheBase(c: ZChart, i: number, palName: string, cat: CatKey, layers: Layer[]): Factor[] {
  const f: Factor[] = []; const P = c.palaces;
  const ring = [[(i + 6) % 12, 0.5, '對宮'], [(i + 4) % 12, 0.4, '三合'], [(i + 8) % 12, 0.4, '三合']] as [number, number, string][];
  let gW = 0, bW = 0; const gN: string[] = [], bN: string[] = [];
  for (const [k, w] of ring) for (const s of P[k].minor) {
    if (LUCKY.includes(s.name)) { gW += 0.3 * w; gN.push(s.name); }
    if (SHA.includes(s.name)) { bW += 0.5 * w; bN.push(s.name); }
  }
  if (gW) f.push({ label: `三方四正會${[...new Set(gN)].join('')}`, value: +gW.toFixed(3), why: `${palName}的三方四正有六吉星會照（對宮 ×0.5、三合 ×0.4），三合派以「三方四正」論吉凶，吉多則得助。`, side: '紫微' });
  if (bW) f.push({ label: `三方四正會${[...new Set(bN)].join('')}`, value: -(+bW.toFixed(3)), why: `${palName}的三方四正有六煞（含空劫）會照，煞多則多阻滯波折。`, side: '紫微' });
  const nb = [P[(i + 11) % 12], P[(i + 1) % 12]].map((x) => allStars(x).map((s) => s.name));
  if ((nb[0].includes('擎羊') && nb[1].includes('陀羅')) || (nb[0].includes('陀羅') && nb[1].includes('擎羊'))) f.push({ label: `羊陀夾${palName}`, value: -1, why: '擎羊、陀羅分居左右夾宮，三合派以羊陀夾為受制、進退兩難。', side: '紫微' });
  const self = allStars(P[i]).map((s) => s.name);
  const sf = [i, (i + 4) % 12, (i + 8) % 12, (i + 6) % 12];
  if (self.includes('祿存')) f.push({ label: `祿存坐${palName}`, value: 0.8, why: '祿存主財祿、保守穩定，坐守本宮有底氣。', side: '紫微' });
  const luHere = sf.some((k) => allStars(P[k]).some((s) => s.birthHua === '祿')) || layers.some((L) => { const st = SIHUA[L.stem]?.[0]; const at = st ? starLocator(c)[st] : undefined; return at != null && sf.includes(at); });
  const cunHere = sf.some((k) => allStars(P[k]).some((s) => s.name === '祿存'));
  if (luHere && cunHere) f.push({ label: `${palName}雙祿會照`, value: 0.8, why: '祿存與化祿同會於三方四正，稱雙祿交流，主財祿豐厚（三合派常用格）。', side: '紫微' });
  if (!layers.some((l) => l.name === '生年')) for (const s of P[i].major.concat(P[i].minor)) {
    if (s.birthHua === '權') f.push({ label: `生年${s.name}化權（底盤）`, value: 0.5, why: '生年化權坐本宮，先天有掌握力。', side: '紫微' });
    if (s.birthHua === '科') f.push({ label: `生年${s.name}化科（底盤）`, value: 0.4, why: '生年化科坐本宮，先天有名聲、貴人。', side: '紫微' });
    if (s.birthHua === '忌') f.push({ label: `生年${s.name}化忌（底盤）`, value: -1, why: '生年化忌坐本宮，先天在此較執著、多牽絆。算法：底盤生年忌固定 −1（三合派以生年四化為先天背景）。', side: '紫微', plain: `〔底盤〕${s.name}生年化忌坐${palName}：這方面先天容易執著、放不下，遇事多一層牽絆。` });
  }
  if (cat === '總運' && palName.endsWith('命宮')) {
    const inSf = (n: string) => sf.some((k) => P[k].major.some((s) => s.name === n));
    const br = (n: string) => sf.flatMap((k) => P[k].major).find((s) => s.name === n)?.brightness ?? '';
    const good = (b: string) => b === '廟' || b === '旺';
    if (inSf('紫微') && inSf('天府')) f.push({ label: '紫府朝垣', value: 0.8, why: '紫微、天府會於命宮三方四正，三合派稱紫府朝垣，主格局穩重、有領導力。', side: '紫微' });
    if (inSf('天府') && inSf('天相') && !inSf('紫微')) f.push({ label: '府相朝垣', value: 0.6, why: '天府、天相會照命宮，稱府相朝垣，主衣祿穩定。', side: '紫微' });
    if (inSf('太陽') && inSf('太陰') && good(br('太陽')) && good(br('太陰'))) f.push({ label: '日月並明', value: 0.8, why: '太陽、太陰皆廟旺且會照命宮，稱日月並明，主光明、得貴。', side: '紫微' });
    if (['天機', '太陰', '天同', '天梁'].every(inSf)) f.push({ label: '機月同梁格', value: 0.4, why: '天機、太陰、天同、天梁會於命宮三方，稱機月同梁，主宜公職、穩定任事。', side: '紫微' });
    if (['七殺', '破軍', '貪狼'].every(inSf)) f.push({ label: '殺破狼格', value: 0, why: '七殺、破軍、貪狼會於命宮三方，主變動開創，吉凶看四化與煞忌，不另加減分。', side: '紫微' });
  }
  return f;
}
function periodHasSupport(bz: BaZi, gzs: { gz: string; part?: '干' | '支' }[]): boolean {
  const yin = elOf(bz.dayMaster, '印'), peer = elOf(bz.dayMaster, '比劫');
  const els: string[] = [];
  for (const p of bz.pillars) els.push(STEM_ELEMENT[p.gan], BRANCH_ELEMENT[p.zhi], ...p.hidden.map((s) => STEM_ELEMENT[s]));
  for (const e of gzs) {
    const { g, z } = gzParts(e);
    els.push(STEM_ELEMENT[g], BRANCH_ELEMENT[z], ...(HIDDEN[z] || []).map((s) => STEM_ELEMENT[s]));
  }
  return els.includes(yin) || els.includes(peer);
}
function softenShiShang(bz: BaZi, el: string, grade: string, value: number, gzs: { gz: string; part?: '干' | '支' }[]): { value: number; extra: string } {
  if (grade !== '輕忌' || groupOfElement(bz.dayMaster, el) !== '食傷' || !isWeakStrength(bz.strength) || !periodHasSupport(bz, gzs)) {
    return { value, extra: '' };
  }
  return { value: value * 0.45, extra: '；身弱見食傷本為輕洩，但原局或流年有印／比劫可配印或生身，扣分再減輕' };
}
const gradeScale = (v: number) => v * (v > 0 ? ENGINE.xiScale : v < 0 ? ENGINE.jiScale : 1);
function polarizeStem(bz: BaZi, stem: string, gzs: { gz: string; part?: '干' | '支' }[]): { value: number; grade: string; why: string } {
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
function polarizeHidden(bz: BaZi, stem: string, gzs: { gz: string; part?: '干' | '支' }[]): { value: number; grade: string; why: string } {
  const el = STEM_ELEMENT[stem];
  const g = elGradeOf(bz.yongshen, el);
  if (bz.yongshen.tiaohou?.includes(stem) && g.grade !== '喜用' && g.grade !== '次喜') {
    return { value: ENGINE.tiaohouStem * 0.4, grade: '調候用神', why: `所藏${stem}為調候用神，不按忌神滿扣。` };
  }
  const soft = softenShiShang(bz, el, g.grade, gradeScale(GRADE_HIDE_W[g.grade]), gzs);
  const tiao = bz.yongshen.tiaohou?.includes(stem) ? '（兼調候用神）' : '';
  return { value: soft.value, grade: g.grade, why: `屬${g.grade}${g.note ? `（${g.note}）` : ''}${tiao}。${soft.extra}` };
}

function baziFactors(bz: BaZi, gzs: GzLayer[], cat: CatKey): Factor[] {
  const f: Factor[] = []; const dm = bz.dayMaster; const fav = (el: string) => bz.yongshen.favorable.includes(el);
  const dayZhi = bz.pillars[2].zhi;
  const CH: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
  const HE: Record<string, string> = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
  const TAOHUA: Record<string, string> = { 申: '酉', 子: '酉', 辰: '酉', 寅: '卯', 午: '卯', 戌: '卯', 巳: '午', 酉: '午', 丑: '午', 亥: '子', 卯: '子', 未: '子' };
  const YIMA: Record<string, string> = { 申: '寅', 子: '寅', 辰: '寅', 寅: '申', 午: '申', 戌: '申', 巳: '亥', 酉: '亥', 丑: '亥', 亥: '巳', 卯: '巳', 未: '巳' };
  for (const e of gzs) {
    const { name, weight: w } = e; const { g, z } = gzParts(e);
    const gg = g ? GOD_GROUP[tenGod(dm, g)] : '', zg = z ? GOD_GROUP[tenGodOfBranch(dm, z)] : '';
    const hidAll = z ? HIDDEN[z] || [] : [];
    const groups = [gg, zg, ...hidAll.map((s) => GOD_GROUP[tenGod(dm, s)])].filter(Boolean);
    const has = (x: string) => groups.includes(x);
    if (cat === '總運') {
      if (g) { const st = polarizeStem(bz, g, gzs);
      f.push({ side: '八字', label: `${name}${g}（${tenGod(dm, g)}，${st.grade}）`, value: st.value * w, why: `${name}天干${g}屬${STEM_ELEMENT[g]}，為日主${dm}的${tenGod(dm, g)}，${st.why}${e.part ? '（大運前五年看天干）' : ''}` }); }
      const ws = hidAll.length === 1 ? [1.2] : hidAll.length === 2 ? [0.8, 0.4] : [0.7, 0.35, 0.15];
      hidAll.forEach((s, k) => {
        const el = STEM_ELEMENT[s], god = tenGod(dm, s), tag = k === 0 ? `本氣${s}` : `藏${s}`;
        const hd = polarizeHidden(bz, s, gzs);
        f.push({ side: '八字', label: `${name}${z}${tag}（${god}，${hd.grade}）`, value: hd.value * ws[k] * w, why: `${name}地支${z}${k === 0 ? '本氣' : '所藏'}${s}屬${el}，為${god}，${hd.why}地支按藏干比例計分，不以本氣五行一概而論。${e.part ? '（大運後五年看地支）' : ''}` });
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
      const el = g ? STEM_ELEMENT[g] : '';
      if (has('印')) f.push({ side: '八字', label: `${name}見印星`, value: (fav(elOf(dm, '印')) ? 0.8 : 0.3) * w, why: '印星主身體資源與休養；印為喜時較能養身，為忌時容易思慮過重。' });
      if (has('食傷')) {
        const sg = elGradeOf(bz.yongshen, elOf(dm, '食傷')).grade;
        const sv = sg === '喜用' || sg === '次喜' ? 0.2 : sg === '閒' ? 0 : sg === '輕忌' ? -0.25 : -0.8;
        const soft = softenShiShang(bz, elOf(dm, '食傷'), sg, sv, gzs);
        f.push({ side: '八字', label: `${name}見食傷`, value: soft.value * w, why: `食傷主洩氣與勞心勞力，五行屬${sg}。${soft.extra}` });
      }
      if (has('官殺')) f.push({ side: '八字', label: `${name}見官殺`, value: (fav(elOf(dm, '官殺')) ? 0.2 : -0.5) * w, why: '官殺主壓力，壓力過大時身體也容易緊繃。' });
      if (g) {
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
      }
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
      if (g && STEM_CH[dm] === g) {
        f.push({
          side: '八字', label: `${name}${g}沖日主${dm}`, value: -0.55 * ENGINE.chongW * w,
          why: '流運天干沖日主，心神較易起伏，作息容易被打亂。這是節奏上的提醒，不是診斷。',
          snip: { caution: '心神較易起伏，睡眠或精神消耗會明顯一些', tip: '事情排滿也要留睡前緩衝；若有不適，以醫療檢查為準，不要自行解讀成病兆' },
        });
      }
    }
    if (cat === '人際' && has('比劫')) f.push({ side: '八字', label: `${name}見比劫`, value: (fav(elOf(dm, '比劫')) ? 0.8 : -0.5) * w, why: '比劫代表朋友同儕。' });
    if (z && CH[dayZhi] === z) f.push({ side: '八字', label: `${name}${z}沖日支${dayZhi}`, value: (['健康', '愛情'].includes(cat) ? -1.5 : -0.7) * ENGINE.chongW * w, why: '日支為自身與配偶宮，被沖主身體、情緒或婚姻上的波動。', cites: [{ book: '滴天髓闡微', chapter: '通神論·歲運', text: '休囚繫乎運，尤系乎歲，戰衝視孰降，和好視孰切。' }], snip: cat === '健康' ? { caution: '身體節奏或情緒較容易起伏，宜放慢、少硬撐', tip: '作息先求規律；若有不適就去檢查，不要自己對號入座' } : undefined });
    if (z && XING[dayZhi]?.includes(z)) f.push({ side: '八字', label: `${name}${z}${dayZhi === z ? '自刑' : '刑'}日支${dayZhi}`, value: (cat === '健康' ? -0.8 : -0.35) * ENGINE.chongW * w, why: '刑主牽制與內耗，身體或作息較容易緊繃，宜放慢。這是傾向提醒，不是診斷。', snip: { caution: '作息或身體容易有緊繃、不順的感覺，宜放慢、少硬撐', tip: '睡眠與飲食先求規律；不適就去檢查，不要自己硬扛' } });
    if (z && HE[dayZhi] === z) f.push({ side: '八字', label: `${name}${z}合日支${dayZhi}`, value: (cat === '愛情' ? 1 : 0.4) * ENGINE.heW * w, why: '與日支相合，主和諧、有人相伴。' });
  }
  return f;
}
/**
 * 子平通行的歲運結構規則（固定分值，依通行斷法的輕重排序，不依事件擬合）：
 *  沖提綱（月令）、天剋地沖（反吟）、伏吟、歲運並臨、三合／三會成局。
 */
const BR_CH: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const SANHE: [string[], string][] = [[['申', '子', '辰'], '水'], [['亥', '卯', '未'], '木'], [['寅', '午', '戌'], '火'], [['巳', '酉', '丑'], '金']];
const SANHUI: [string[], string][] = [[['亥', '子', '丑'], '水'], [['寅', '卯', '辰'], '木'], [['巳', '午', '未'], '火'], [['申', '酉', '戌'], '金']];
const STEM_KE: Record<string, string> = { 甲: '戊', 乙: '己', 丙: '庚', 丁: '辛', 戊: '壬', 己: '癸', 庚: '甲', 辛: '乙', 壬: '丙', 癸: '丁' };
const stemClash = (a: string, b: string) => STEM_KE[a] === b || STEM_KE[b] === a;
const PILLAR_NAME = ['年柱', '月柱', '日柱', '時柱'];
const CAT_PILLAR: Partial<Record<CatKey, number[]>> = { 總運: [1, 2], 工作: [1], 父母: [0, 1], 家庭: [0, 3], 愛情: [2], 健康: [2], 子女: [3] };
const STEM_HE: Record<string, string> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };
const BR_HE6: Record<string, string> = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
function baziClassicRules(bz: BaZi, gzs: GzLayer[], cat: CatKey): Factor[] {
  const f: Factor[] = [];
  const P = bz.pillars;
  const want = CAT_PILLAR[cat] ?? [];
  const gradeOf = (el: string) => elGradeOf(bz.yongshen, el).grade;
  const good = (g: string) => g === '喜用' || g === '次喜';
  const ly = gzs.find((x) => x.name === '流年');
  for (const e of gzs) {
    const { gz, name, weight: w } = e; const { g, z } = gzParts(e);
    if (cat === '總運' || cat === '工作' || cat === '父母') {
      if (z && BR_CH[P[1].zhi] === z) f.push({ side: '八字', label: `${name}${z}沖月令${P[1].zhi}`, value: -0.9 * w, why: '月令為提綱，被歲運所沖，主環境、工作或長輩方面的根本變動（子平「提綱不可沖」）。' });
    }
    // 大運只看半邊（前五年天干、後五年地支）：天干看剋日主、與流年天干的剋合；地支看與流年地支的沖合
    if (e.part === '干' && (cat === '總運' || cat === '健康')) {
      if (STEM_KE[g] === bz.dayMaster) { const gr = gradeOf(STEM_ELEMENT[g]); f.push({ side: '八字', label: `${name}${g}剋日主${bz.dayMaster}`, value: (good(gr) ? -0.3 : -0.8) * w, why: `大運前五年看天干：${g}剋日主${bz.dayMaster}，主壓力、身心受制${good(gr) ? '；但此五行為喜用，壓力可化為動力，減輕' : ''}。` }); }
      if (cat === '總運' && STEM_HE[g] === bz.dayMaster) f.push({ side: '八字', label: `${name}${g}合日主${bz.dayMaster}`, value: 0.4 * w, why: '大運前五年看天干：運干與日主相合，主人際和合、有人相助。' });
      if (cat === '總運' && ly && ly.gz[0] !== g) {
        const lg = ly.gz[0];
        if (stemClash(g, lg)) f.push({ side: '八字', label: `歲運天干相剋（大運${g}・流年${lg}）`, value: -0.6 * w, why: '《滴天髓》「戰衝視孰降」：大運天干與流年天干相剋，主內外拉扯、計畫多變。' });
        else if (STEM_HE[g] === lg) f.push({ side: '八字', label: `歲運天干相合（大運${g}・流年${lg}）`, value: 0.3 * w, why: '《滴天髓》「和好視孰切」：大運天干與流年天干相合，主順勢、助力。' });
      }
    }
    if (e.part === '支' && cat === '總運' && ly && ly.gz[1] !== z) {
      const lz = ly.gz[1];
      if (BR_CH[z] === lz) f.push({ side: '八字', label: `歲運地支相沖（大運${z}・流年${lz}）`, value: -0.6 * w, why: '大運後五年看地支：運支與流年地支相沖，主變動、奔波（「戰衝視孰降」）。' });
      else if (BR_HE6[z] === lz) f.push({ side: '八字', label: `歲運地支相合（大運${z}・流年${lz}）`, value: 0.3 * w, why: '大運後五年看地支：運支與流年地支六合，主和順。' });
    }
    if (g && z) for (const i of want) {
      const pl = P[i];
      if (pl.gan + pl.zhi === gz) f.push({ side: '八字', label: `${name}${gz}伏吟${PILLAR_NAME[i]}`, value: -0.6 * w, why: `歲運干支與原局${PILLAR_NAME[i]}相同，稱伏吟，主事情反覆、心中不安（「伏吟反吟，哭泣淋淋」）。` });
      else if (stemClash(pl.gan, g) && BR_CH[pl.zhi] === z) f.push({ side: '八字', label: `${name}${gz}天剋地沖${PILLAR_NAME[i]}`, value: (i === 2 ? -1.5 : -1) * w, why: `歲運與原局${PILLAR_NAME[i]}天干相剋、地支相沖，稱反吟（天剋地沖），主劇烈變動${i === 2 ? '，日柱為自身與配偶，影響最直接' : ''}。` });
    }
    if (cat === '總運' && z) {
      const branches = [...P.map((x) => x.zhi), z];
      for (const [set, el] of [...SANHE, ...SANHUI]) {
        if (!set.includes(z)) continue;
        if (!set.every((b) => branches.includes(b)) || set.every((b) => P.some((x) => x.zhi === b))) continue;
        const gr = gradeOf(el);
        const kind = SANHE.some(([s]) => s === set) ? '三合' : '三會';
        const v = good(gr) ? 1 : gr === '閒' ? 0 : gr === '輕忌' ? -0.5 : -1;
        if (v) f.push({ side: '八字', label: `${name}${z}與原局成${set.join('')}${kind}${el}局（${gr}）`, value: v * w, why: `歲運地支補齊${kind}${el}局，${el}氣大增；對本命為${gr}，${v > 0 ? '主助力集中而來' : '主忌神成勢、壓力集中'}。` });
      }
    }
  }
  // 《子平真詮》格局成敗：歲運帶來相神為成、帶來破格之神為敗（只計總運、工作）
  if (cat === '總運' || cat === '工作') {
    const gj = bz.geju?.name ?? '';
    const RULE: Record<string, { good: string[]; bad: string[]; gw: string; bw: string }> = {
      正官格: { good: ['財', '印'], bad: ['傷官', '七殺'], gw: '官逢財印', bw: '傷官見官、官殺混雜' },
      七殺格: { good: ['食神', '印'], bad: ['財'], gw: '殺逢食制、印化', bw: '財黨七殺' },
      正財格: { good: ['食傷', '正官'], bad: ['比劫'], gw: '財逢食傷生、官護', bw: '比劫奪財' },
      偏財格: { good: ['食傷', '正官'], bad: ['比劫'], gw: '財逢食傷生、官護', bw: '比劫奪財' },
      正印格: { good: ['官殺'], bad: ['財'], gw: '印逢官殺生', bw: '財星壞印' },
      偏印格: { good: ['官殺'], bad: ['財'], gw: '印逢官殺生', bw: '財星壞印' },
      食神格: { good: ['財'], bad: ['偏印'], gw: '食神生財', bw: '梟神奪食' },
      傷官格: { good: ['印', '財'], bad: ['正官'], gw: '傷官配印、傷官生財', bw: '傷官見官' },
    };
    const r = RULE[gj];
    if (r) for (const e of gzs) {
      const { name, weight: w } = e; const { g } = gzParts(e); if (!g) continue; const god = tenGod(bz.dayMaster, g); const grp = GOD_GROUP[god];
      const hit = (xs: string[]) => xs.some((x) => x === god || x === grp);
      if (hit(r.bad)) f.push({ side: '八字', label: `${name}${g}（${god}）破${gj}`, value: -0.8 * w, why: `《子平真詮》論${gj}：${r.bw}為敗格之象，歲運透出${god}，格局受損。` });
      else if (hit(r.good)) f.push({ side: '八字', label: `${name}${g}（${god}）成${gj}`, value: 0.8 * w, why: `《子平真詮》論${gj}：${r.gw}為成格，歲運透出${god}，格局得用。` });
    }
  }
  // 歲運並臨：流年干支與大運相同
  const ln = gzs.find((x) => x.name === '流年'), dy = gzs.find((x) => x.name === '大運');
  if (ln && dy && ln.gz === dy.gz && (cat === '總運' || cat === '健康')) {
    const gr = gradeOf(STEM_ELEMENT[ln.gz[0]]);
    f.push({ side: '八字', label: `歲運並臨（${ln.gz}，${gr}）`, value: good(gr) ? 0.8 : -1.5, why: `流年與大運干支相同，稱歲運並臨，力量加倍；${good(gr) ? '為喜用則吉上加吉' : '為忌則凶上加凶（「歲運並臨，災殃立至」）'}。` });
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
  const others = cats.filter((c) => TOTAL_X_CATS.includes(c.key));
  const side = (k: 'ziwei' | 'bazi') => {
    const gSum = TOTAL_PALACE_W * t[k].pos + (1 - TOTAL_PALACE_W) * Math.max(...others.map((p) => p[k].pos));
    const xSum = TOTAL_PALACE_W * t[k].neg + (1 - TOTAL_PALACE_W) * Math.max(...others.map((p) => p[k].neg));
    const G = saturate(gSum), X = saturate(xSum);
    return { G, X, score: ruleScore(G, X), net: gSum - xSum };
  };
  const sz = side('ziwei'), sb = side('bazi');
  const origZ = t.ziwei.score, origB = t.bazi.score;
  const fin = finalizePair(sz.score, sb.score, weight);
  t.ziwei = { ...t.ziwei, score: fin.ziwei, net: +sz.net.toFixed(2), gIdx: +sz.G.toFixed(4), xIdx: +sz.X.toFixed(4) };
  t.bazi = { ...t.bazi, score: fin.bazi, net: +sb.net.toFixed(2), gIdx: +sb.G.toFixed(4), xIdx: +sb.X.toFixed(4) };
  t.score = fin.score;
  t.rating = ratingOf(fin.score);
  t.diverge = divergeText(fin.ziwei, fin.bazi, t.factors);
  t.blendNote = `總運的吉、凶各自由命宮／日主題材 ${Math.round(TOTAL_PALACE_W * 100)}% 加工作、財運、愛情、健康、家庭中最強的一類 ${Math.round((1 - TOTAL_PALACE_W) * 100)}% 合成（吉取最吉、凶取最凶），別處的重凶不會被命宮的吉抵掉。吉、凶分開累計，依吉凶比與力度換算（吉凶相半論平）：紫微 ${fin.ziwei}（宮位題材原 ${origZ}），八字 ${fin.bazi}（干支題材原 ${origB}），紫微 ${Math.round(weight * 100)}%・八字 ${Math.round((1 - weight) * 100)}% 平均得 ${fin.score} 分。`;
  t.plain = plainFromFactors(t.factors, '總運', { rating: t.rating, life });
  const el = energyLabel(t.pos, t.neg, t.score, t.factors);
  t.label = el.label; t.tone = el.tone; t.energyWhy = el.why;
}

function neededCats(cats: CatKey[]): CatKey[] {
  if (!cats.includes('總運')) return cats;
  const extra = TOTAL_X_CATS.filter((k) => !cats.includes(k));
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

/** 十年：大限／大運本身的結構占 60%，十年內各年的吉、凶指數平均占 40%（吉、凶各自平均，不互抵）。 */
export const SPAN_STRUCT_W = 0.6;
type StructPart = { cat: CatResult; n: number };
function avgCat(key: CatKey, list: CatResult[], weight: number, yrs?: number[], life?: LifeContext, structs: StructPart[] = []): CatResult {
  const n = list.length || 1;
  const mean = (f: (x: CatResult) => number) => list.reduce((a, x) => a + f(x), 0) / n;
  const sN = structs.reduce((a, s) => a + s.n, 0);
  const sMean = (f: (x: CatResult) => number) => (sN ? structs.reduce((a, s) => a + f(s.cat) * s.n, 0) / sN : 0);
  const sideSpan = (k: 'ziwei' | 'bazi') => {
    const gY = mean((x) => x[k].gIdx ?? saturate(x[k].pos)), xY = mean((x) => x[k].xIdx ?? saturate(x[k].neg));
    const sw = sN ? SPAN_STRUCT_W : 0;
    const G = sw * sMean((x) => x[k].gIdx ?? saturate(x[k].pos)) + (1 - sw) * gY;
    const X = sw * sMean((x) => x[k].xIdx ?? saturate(x[k].neg)) + (1 - sw) * xY;
    return { G, X, score: ruleScore(G, X) };
  };
  const SZ = sideSpan('ziwei'), SB = sideSpan('bazi');
  const zsc = SZ.score, bsc = SB.score;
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
  const summary = `這段期間共 ${n} 年。分數六成看大限／大運本身（四化入宮、大運干支對命局的喜忌），四成看各年的吉凶；八字大運前五年看天干、後五年看地支，兩段分開算再平均；吉與凶分開計，吉凶相半論平。主要影響：${allFactors.slice(0, 3).map((x) => x.label).join('、') || '各年流年起伏為主'}。`;
  const ziwei: SideScore = { score: zwS, pos: zp, neg: zn, factors: allFactors.filter((f) => f.side !== '八字'), gIdx: +SZ.G.toFixed(4), xIdx: +SZ.X.toFixed(4) };
  const bazi: SideScore = { score: bzS, pos: bp, neg: bn, factors: allFactors.filter((f) => f.side === '八字'), gIdx: +SB.G.toFixed(4), xIdx: +SB.X.toFixed(4) };
  // 能量顏色：用大限／大運結構因子判斷（各年因子聯集幾乎一定含「確定喜」，會讓 95% 的十年都變紅）
  const sp = sN ? structs.reduce((a, s) => a + s.cat.pos * s.n, 0) / sN : pos;
  const sn = sN ? structs.reduce((a, s) => a + s.cat.neg * s.n, 0) / sN : neg;
  const el = energyLabel(sp, sn, score, sN ? structF : factors);
  const plain = plainFromFactors(allFactors, key, { rating: ratingOf(score), life });
  const blendNote = key === '總運' ? `十年分＝大限／大運結構 ${Math.round(SPAN_STRUCT_W * 100)}%＋各年吉凶 ${Math.round((1 - SPAN_STRUCT_W) * 100)}%，吉、凶分開累計，吉凶相半論平；大運天干五年、地支五年分開算（紫微 ${zwS}、八字 ${bzS}，綜合 ${score}）。` : undefined;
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
    const du = dayunAt(bz, `${y}-7-1`);
    if (!dl) continue;
    // 同一（大限, 大運, 干／支半段）只算一次結構分；十年分因此是天干五年與地支五年按年數平均，吉、凶各自平均，壞的半段不會被好的半段抵掉
    const gk = `${dl.index}|${du?.dy.gz ?? ''}|${du?.k ?? ''}|${du?.part ?? ''}`;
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
  // 依實際交運日定大運；子平「大運前五年看天干、後五年看地支」
  const du = dayunAt(bz, date);
  const dayun = du?.dy;
  const gzs: GzLayer[] = kind === 'day' ? [{ gz: gzi.day, name: '流日', weight: 1 }, { gz: gzi.month, name: '流月', weight: ENGINE.bzUpperW }]
    : kind === 'month' ? [{ gz: gzi.month, name: '流月', weight: 1 }, { gz: gzi.year, name: '流年', weight: ENGINE.bzUpperW }]
    : kind === 'year' ? [{ gz: gzi.year, name: '流年', weight: 1 }, ...(du ? [{ gz: du.dy.gz, name: '大運', weight: ENGINE.dayunW, part: du.part }] : [])]
    : du ? [{ gz: du.dy.gz, name: '大運', weight: 1, part: du.part }] : [];
  const mingIdx = sc.index;
  const want = cats;
  const compute = neededCats(cats);
  const all: CatResult[] = compute.map((key) => {
    const zwF: Factor[] = [];
    for (const [pn, pw] of CAT_PALACES[key]) {
      const ni = palaceIndexFrom(mingIdx, pn);
      zwF.push(...palaceFactors(c, ni, `${SCOPE_NAME[kind][0]}${pn}`, key, layers, pn).map((x) => ({ ...x, value: x.value * pw })));
    }
    const bzF = [...baziFactors(bz, gzs, key), ...baziClassicRules(bz, gzs, key)];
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
  const bzBits = gzs.map((g) => `${g.name} ${g.part ? `${g.gz}（${g.part === '干' ? '前五年看天干' : '後五年看地支'}${g.part === '干' ? g.gz[0] : g.gz[1]}）` : g.gz}`).join('、');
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
