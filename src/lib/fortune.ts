/**
 * 運勢評分模型（透明、可追溯）
 * ---------------------------------------------------------
 * 每個類別先分別算出「紫微」與「八字」的規則分（原始分），各自依「系統 × 層級 × 類別」的 μ、σ 標準化成 b、z（tanh），
 * 再依域權重整合：S_final = 100·(w_B·b + w_Z·z)·(1 + 0.2R)，顯示分 = 50 + S_final/2（見 src/scoring/ensemble.ts）。
 * 滑桿記在 localStorage `zw.fortuneWeight.v3`：以 0.5 為中心平移紫微權重，0／1 為單看八字／紫微。
 *
 * 紫微側（三合派，點數制；詳見 palaceFactors、palaceBaseItems）：
 *  四化 祿 +15、權 +12、科 +8、忌 −20（疊祿、雙忌 ×1.8）；底盤 = 本宮 ×1 + 對宮 ×0.5 + 三合 ×0.3 各；
 *  主星 10×廟旺係數、六吉 +5、祿存 +8、六煞 −8×減免、夾宮加減、空宮借對宮 ×0.75；火貪格 +12；命宮格局。
 *  流曜入宮（流羊陀 −7.5、流祿 +7.5…）。不用飛星派的宮干飛化、自化、來因宮、忌轉忌。
 *
 * 八字側（子平；詳見 baziEnergyFactors、natalEnergy、congInfo）：
 *  五行能量 = 柱位權重 × 藏干比例 × 得令係數（旺 1.5、相 1.2、休 1.0、囚 0.8、死 0.6）；
 *  本期干支的能量依喜忌層級計分，喜用 ×α=1、忌神 ×β=1.3；刑沖會合、格局成敗另計（不乘 α、β）；
 *  日主與印比劫極弱又無根為從格，喜忌反過來；類別十神（工作看官殺印食傷等）保留；
 *  大運前五年看天干、後五年看地支（依實際交運日）。
 *
 * 十年：六成大限／大運結構 + 四成各年平均（原始分），再標準化整合；十年檢視的畫面與切法不變。
 * 總運：命宮／日主題材為主，再計入別類最差一項的拖累（只扣不加）。
 */
import type { ZChart } from './ziwei';
import { horoscope, starLocator, opposite, sanfang, palaceIndexFrom } from './ziwei';
import { SIHUA, HUA, LUCKY, SHA, STEM_ELEMENT, BRANCH_ELEMENT, BRANCHES } from './consts';
import type { BaZi } from './bazi';
import { gzParts, dayunAt, buildYongGrades, type GzLayer } from './bazi';
import { tenGod, tenGodOfBranch, GOD_GROUP, ganzhiOf, HIDDEN, elGradeOf, GRADE_STEM_W, GRADE_HIDE_W, groupOfElement, isWeakStrength } from './bazi';
import { STARS } from '../kb/stars';
import SCALE from '../kb/scoreScale.json';
import { FortuneEnsembleSDK, DEFAULT_CONFIG, Quadrant, QUADRANT_LABEL, type Dimension } from '../scoring/ensemble';
import { HUA_CITE } from '../kb/sihua';
import type { Cite } from './analysis/types';
import { plainFromFactors, type PlainTalk } from './plain';
import { HEALTH_DISCLAIMER, type LifeContext } from './life';
export { HEALTH_DISCLAIMER };
/** 家庭（六親）分數的提醒 */
export const FAMILY_NOTE = '家庭分數看本命與運限的父母、子女、兄弟宮，以及八字的六親星與宮位（依《子平真詮》《淵海子平》）。這只是傾向提醒：分數低代表家人方面需要多關心，不代表一定有人出事。';
import { jiFactors } from './ji';
import { ENGINE } from './engineParams';
import { ZW_UNIT, factorMag } from './factorMag';
export { ZW_UNIT, factorMag };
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
export interface Factor { label: string; value: number; why: string; cites?: Cite[]; side?: '紫微' | '八字'; /** 白話一句話（目前用於化忌） */ plain?: string; /** 給「好的地方／要注意／建議」用的片段 */ snip?: { good?: string; caution?: string; tip?: string }; /** 十年檢視時，這條因子出現在哪些年 */ years?: number[]; /** 只作說明、不計入分數（例如被五行能量項取代的逐柱喜忌） */ noRaw?: boolean; /** 八字：刑沖會合等結構因子，不乘喜忌係數 α、β */ struct?: boolean; /** 紫微底盤（本宮、對宮、三合的星曜與格局）：計入原始分，但不算「正負能量」的吉凶量（那是看當期被引動的事） */ base?: boolean; }
export interface SideScore { score: number; pos: number; neg: number; net?: number; factors: Factor[]; /** 規則層原始分（紫微為點數、八字為能量單位），十年與總運混合前的值 */ raw?: number; /** 總運混入別類重凶後的原始分 */ rawAdj?: number; /** 吉指數、凶指數（0–1，內部用） */ gIdx?: number; xIdx?: number; }
export interface CatResult {
  key: CatKey; score: number; pos: number; neg: number; label: string; tone: 'pos' | 'neg' | 'mix';
  rating: string; factors: Factor[]; energyWhy?: string; summary: string; plain: PlainTalk; /** 雙系統整合：標準化後的 b、z、共振 R、信心度 C、波動 V、象限 */ ens?: EnsInfo;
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
 * 規則分 → 顯示分（兩套模型各自標準化，再整合；見 src/scoring/ensemble.ts）：
 *   原始分 raw（紫微為點數、八字為五行能量加權單位）→ 標準化 b、z = tanh((raw − μ) / σ)，
 *   μ、σ 依「系統 × 層級（日／月／年／十年）× 類別」取自 src/kb/scoreScale.json（固定種子的合成命盤統計，與任何人的事件無關），
 *   σ = κ × 該表標準差，κ 是全站一個固定倍率（由 gen-score-scale.mts 依「合成樣本的顯示分 P10≈25、P90≈80」選定）。
 *   綜合分 = 50 + S_final / 2，S_final = 100 × (w_B·b + w_Z·z) × (1 + 0.2R)，R = sign(bz)·√|bz|。
 *   紫微、八字各自的顯示分 = 50 + 50z、50 + 50b。
 */
export const SCORE_SCALE = SCALE as unknown as { version: number; kappa: number; stats: Record<string, [number, number]> };
export const RULE_S = 3.5;
export const saturate = (sum: number) => 1 - Math.exp(-Math.max(0, sum) / RULE_S);
const FALLBACK_STATS: Record<CalSide, [number, number]> = { ziwei: [0, 40], bazi: [0, 5] };
const statOf = (kind: ScopeKind, cat: CatKey | '總運pre', side: CalSide): [number, number] => SCORE_SCALE.stats[`${kind}|${cat}|${side}`] ?? FALLBACK_STATS[side];
const KAPPA = () => SCORE_SCALE.kappa || 1;
const SDK = new FortuneEnsembleSDK({ gamma: 0.2 });
const DIM: Record<CatKey, Dimension> = { 總運: 'overall', 工作: 'career', 財運: 'wealth', 愛情: 'relationship', 人際: 'relationship', 健康: 'health', 家庭: 'family', 父母: 'parents', 子女: 'children', 出行: 'travel' };
export const QUADRANT_NOTE: Record<Quadrant, string> = {
  [Quadrant.TAILWIND_RESONANCE]: '兩套都偏好，方向一致，順勢而為、可積極進行',
  [Quadrant.HEADWIND_WARNING]: '兩套都偏差，方向一致，先守住底線、避免大動作',
  [Quadrant.EXTERNAL_SMOOTH_INTERNAL_FRICTION]: '八字（外在環境）順、紫微（內在處境）卡，表面順利但自己心裡拉扯、容易內耗',
  [Quadrant.COUNTER_TREND_BREAKTHROUGH]: '八字（外在環境）逆、紫微（內在處境）順，環境不順但自己有動力，適合逆勢突圍、靠自己撐起來',
  [Quadrant.NEUTRAL]: '兩套沒有明顯的共振或衝突',
};
export interface EnsInfo { b: number; z: number; R: number; C: number; V: number; S: number; wB: number; wZ: number; quadrant: Quadrant; label: string }
/** 域權重：整體 .6/.4、事業 .45/.55、財富 .5/.5、感情／人際 .35/.65、健康 .65/.35、家庭／父母／子女／出行 .4/.6；滑桿偏離 0.5 時，紫微權重照偏離量加減。 */
export function domainWeights(cat: CatKey, weight = DEFAULT_WEIGHT): { bazi: number; ziwei: number } {
  const base = DEFAULT_CONFIG.weights[DIM[cat]];
  const wZ = weight <= 0 ? 0 : weight >= 1 ? 1 : Math.min(1, Math.max(0, base.ziwei + (weight - DEFAULT_WEIGHT)));
  return { ziwei: wZ, bazi: 1 - wZ };
}
export const SCORE_LABELS = QUADRANT_LABEL;
const clampDisp = (v: number) => Math.max(SCORE_FLOOR, Math.min(SCORE_CEIL, Math.round(v)));
/** 以原始分與（層級、類別）的 μ、σ 計算顯示分與整合資訊。 */
export function ensembleFinal(rawZ: number, rawB: number, weight = DEFAULT_WEIGHT, ctx: { kind: ScopeKind; cat: CatKey; zKey?: CatKey | '總運pre' }) {
  const [mz, sz] = statOf(ctx.kind, ctx.zKey ?? ctx.cat, 'ziwei'), [mb, sb] = statOf(ctx.kind, ctx.zKey ?? ctx.cat, 'bazi');
  const k = KAPPA();
  const w = domainWeights(ctx.cat, weight);
  const r = SDK.evaluateDimension(DIM[ctx.cat], { ziwei: rawZ, bazi: rawB }, { ziweiStats: { mean: mz, stdDev: sz * k }, baziStats: { mean: mb, stdDev: sb * k }, weights: w });
  const z = r.normalized.ziwei, b = r.normalized.bazi;
  const zs = clampDisp(50 + 50 * z), bs = clampDisp(50 + 50 * b);
  const score = weight <= 0 ? bs : weight >= 1 ? zs : clampDisp(50 + r.finalScore / 2);
  const ens: EnsInfo = { b, z, R: r.resonance, C: r.confidence, V: r.volatility, S: r.finalScore, wB: w.bazi, wZ: w.ziwei, quadrant: r.quadrant, label: QUADRANT_LABEL[r.quadrant] };
  return { ziwei: zs, bazi: bs, score, ens };
}
/** 舊介面（沒有層級／類別）：只是兩邊顯示分的加權平均，給單元測試與外部呼叫用。 */
export function finalizePair(z: number, b: number, weight = DEFAULT_WEIGHT) {
  const zs = clampDisp(z), bs = clampDisp(b);
  return { ziwei: zs, bazi: bs, score: Math.round(weight <= 0 ? bs : weight >= 1 ? zs : zs * weight + bs * (1 - weight)) };
}
/** 說明文字：標準化後的 b、z、共振 R、信心度 C、波動度 V 與象限。 */
export function ensText(e: EnsInfo): string {
  const sg = (x: number) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(2);
  return `雙系統：八字 b=${sg(e.b)}、紫微 z=${sg(e.z)}，共振 R=${sg(e.R)}、信心度 ${e.C.toFixed(0)}%、波動 V=${e.V.toFixed(2)}${e.quadrant === Quadrant.NEUTRAL ? '，沒有明顯的共振或衝突' : `，屬「${e.label}」：${QUADRANT_NOTE[e.quadrant]}`}。`;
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
  // 顏色要跟顯示分一致：紅（正能量）需分數 ≥ 55，青（負能量）需分數 ≤ 45，否則算黃（吉凶並見）
  if (score != null && ((tone === 'pos' && score < 55) || (tone === 'neg' && score > 45))) { tone = 'mix'; why = undefined; }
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

/** 單一因子的上限：紫微以點數計（四化 15～20、格局 ≤ 12，疊加後最多 40）、八字以能量單位計。 */
export const ZW_FACTOR_CAP = 40;
export const FACTOR_CAP_BY_SIDE: Record<CalSide, number> = { ziwei: ZW_FACTOR_CAP, bazi: 6 };
/** 八字：喜用能量的加分係數 α、忌神能量的扣分係數 β（忌神的傷害比喜用的幫助略重）。 */
export const BAZI_ALPHA = 1.0, BAZI_BETA = 1.3;
export function clampFactor(f: Factor, cap = FACTOR_CAP): Factor {
  const v = Math.max(-cap, Math.min(cap, f.value));
  return v === f.value ? f : { ...f, value: +v.toFixed(3) };
}

/** 同向堆疊遞減：cap · (1 − Π(1 − min(1, |xᵢ|/cap)))。單一因子維持原值，多筆同向不再線性加總。 */
export function softenStack(values: number[], cap = STACK_CAP): number {
  if (!values.length) return 0;
  let remain = 1;
  for (const v of values) remain *= 1 - Math.min(1, Math.max(0, Math.abs(v) / cap));
  return +(cap * (1 - remain)).toFixed(4);
}

/**
 * 規則層原始分。紫微：Σ 各因子點數；八字：α·Σ喜用能量 + β·Σ忌神能量（β 為負）+ 刑沖會合（struct，不乘 α、β）。
 * pos、neg 是「吉、凶的量」，換成舊的單位（紫微 ÷ ZW_UNIT）供能量標籤使用。
 * 這裡的 score 只是直接呼叫（沒有層級、類別的 μ、σ）時的備用換算，正式分數由 ensembleFinal 決定。
 */
export function scoreFromFactors(factors: Factor[], opt?: { kind: ScopeKind; cat: CatKey; side: CalSide }): SideScore {
  const side: CalSide = opt?.side ?? 'ziwei';
  const cap = FACTOR_CAP_BY_SIDE[side];
  const capped = factors.map((f) => clampFactor(f, cap)).filter((x) => Math.abs(x.value) >= 0.05).sort((a, b) => factorMag(b) - factorMag(a));
  const counted = capped.filter((x) => !x.noRaw);
  const unit = side === 'ziwei' ? ZW_UNIT : 1;
  const dyn = counted.filter((x) => !x.base);
  const pos = dyn.filter((x) => x.value > 0).reduce((a, x) => a + x.value, 0) / unit;
  const neg = dyn.filter((x) => x.value < 0).reduce((a, x) => a - x.value, 0) / unit;
  const raw = side === 'ziwei'
    ? counted.reduce((a, x) => a + x.value, 0)
    : counted.reduce((a, x) => a + (x.struct ? x.value : x.value > 0 ? BAZI_ALPHA * x.value : BAZI_BETA * x.value), 0);
  const [m, s] = FALLBACK_STATS[side];
  const score = Math.max(SCORE_FLOOR, Math.min(SCORE_CEIL, Math.round(50 + 50 * Math.tanh((raw - m) / s))));
  return { score, pos: +pos.toFixed(2), neg: +neg.toFixed(2), net: +(pos - neg).toFixed(2), factors: capped, raw: +raw.toFixed(3) };
}

export function divergeText(z: number, b: number, factors?: Factor[]): string | undefined {
  if (Math.abs(z - b) <= DIVERGE_GAP) return undefined;
  const top = (side: '紫微' | '八字') => factors?.filter((f) => (f.side ?? (side === '八字' ? '八字' : '紫微')) === side).slice().sort((a, c) => factorMag(c) - factorMag(a))[0];
  const tz = top('紫微'), tb = top('八字');
  const zBit = tz ? `偏${ratingOf(z)}（${z} 分），主要是「${tz.label}」` : `偏${ratingOf(z)}（${z} 分）`;
  const bBit = tb ? `較${b > z ? '順' : '緊'}（${b} 分），主要是「${tb.label}」` : `較${b > z ? '順' : '緊'}（${b} 分）`;
  return `兩邊差比較大：紫微看來${zBit}；八字看來${bBit}。兩套層次本來就不同，分數分開看會更準。`;
}

interface Layer { stem: string; weight: number; name: string; stars?: any[][]; prefix?: string }

/**
 * 紫微規則層（三合派，點數制）：四化 祿 +15、權 +12、科 +8、忌 −20（疊祿、雙忌 ×1.8）；
 * 底盤 = 本宮 ×1.0 + 對宮 ×0.5 + 兩個三合宮 ×0.3；主星 10 × 廟旺係數（廟 1.2、旺 1、得 0.8、利 0.6、平 0.5、不 0.3、陷 0.1），
 * 六吉每顆 +5、祿存 +8、六煞每顆 −8 × 減免（入廟旺 0.4；同宮有紫微、天府或祿存 0.5；兩者都有 0.3）；
 * 夾宮加減、空宮借對宮主星 ×0.75；火貪格另加分（並讓火鈴減免到 0.3）。沒有飛星，也不看「忌轉忌」。
 */
/** 舊「化忌規則表」是以約 −1.6 為標準，換算成 −20 */
export const ZW_JI = 12.5;
const ZW_LEVEL: Record<string, number> = { 廟: 1.2, 旺: 1.0, 得: 0.8, 利: 0.6, 平: 0.5, 不: 0.3, 陷: 0.1 };
const zwLevel = (b: string) => ZW_LEVEL[b] ?? 0.5;
const allStars = (p: ZChart['palaces'][number]) => [...p.major, ...p.minor, ...p.adj];
type BaseItem = { label: string; value: number; why: string };
/** 單一宮位的底盤點數（不含四化）；空宮借對宮主星 ×0.75。 */
export function palaceBaseItems(c: ZChart, i: number): BaseItem[] {
  const P = c.palaces, p = P[i]; const out: BaseItem[] = [];
  const names = allStars(p).map((s) => s.name);
  const empty = p.major.length === 0;
  const majors = empty ? P[(i + 6) % 12].major : p.major; const k = empty ? 0.75 : 1;
  for (const s of majors) {
    const v = +(10 * zwLevel(s.brightness) * k).toFixed(2);
    out.push({ label: `${empty ? '借對宮' : ''}${s.name}${s.brightness || ''}`, value: v, why: `主星${s.name}${s.brightness ? `在此宮${s.brightness}` : ''}，基本分 10 × ${zwLevel(s.brightness)}${empty ? '，本宮無主星，借對宮主星 ×0.75' : ''}。` });
  }
  const strong = names.includes('紫微') || names.includes('天府') || names.includes('祿存') || (empty && majors.some((s) => ['紫微', '天府'].includes(s.name)));
  const huoTan = names.includes('貪狼') && (names.includes('火星') || names.includes('鈴星'));
  for (const s of p.minor) {
    if (LUCKY.includes(s.name)) out.push({ label: s.name, value: 5, why: `${s.name}為六吉星，有助力，每顆 +5。` });
    else if (s.name === '祿存') out.push({ label: '祿存', value: 8, why: '祿存主財祿、保守穩定，+8。' });
    else if (SHA.includes(s.name)) {
      const hi = ['廟', '旺'].includes(s.brightness);
      let D = 1; const why: string[] = [];
      if (hi) { D = 0.4; why.push('煞星入廟旺'); }
      if (strong) { D = hi ? 0.3 : 0.5; why.push('同宮有紫微、天府或祿存'); }
      if (huoTan && (s.name === '火星' || s.name === '鈴星')) { D = 0.3; why.push('火貪、鈴貪格'); }
      out.push({ label: s.name, value: +(-8 * D).toFixed(2), why: `${s.name}為六煞，基本 −8${D < 1 ? ` × 減免 ${D}（${why.join('、')}）` : ''}。` });
    }
  }
  if (huoTan) out.push({ label: names.includes('火星') ? '火貪格' : '鈴貪格', value: 12, why: '貪狼與火星或鈴星同宮，稱火貪（鈴貪）格，主突發的機遇與爆發力，+12。' });
  const nb = [P[(i + 11) % 12], P[(i + 1) % 12]].map((x) => allStars(x).map((s) => s.name));
  const pair = (a: string, b: string) => (nb[0].includes(a) && nb[1].includes(b)) || (nb[0].includes(b) && nb[1].includes(a));
  const sd = c.palaces[i].name;
  if (pair('太陽', '太陰')) out.push({ label: '日月夾', value: 8, why: `太陽、太陰分居${sd}左右，日月夾，+8。` });
  if (pair('左輔', '右弼')) out.push({ label: '左右夾', value: 8, why: `左輔、右弼分居${sd}左右，+8。` });
  if (pair('文昌', '文曲')) out.push({ label: '昌曲夾', value: 5, why: `文昌、文曲分居${sd}左右，+5。` });
  if (pair('天魁', '天鉞')) out.push({ label: '魁鉞夾', value: 5, why: `天魁、天鉞分居${sd}左右，+5。` });
  const birthLuStar = SIHUA[c.yearStem]?.[0];
  if ((nb[0].includes('祿存') && nb[1].includes(birthLuStar)) || (nb[1].includes('祿存') && nb[0].includes(birthLuStar))) out.push({ label: '雙祿夾', value: 8, why: `祿存與生年化祿星分居${sd}左右，雙祿夾，+8。` });
  if (pair('擎羊', '陀羅')) out.push({ label: '羊陀夾', value: -12, why: `擎羊、陀羅分居${sd}左右，羊陀夾，受制、進退兩難，−12。` });
  if (pair('火星', '鈴星')) out.push({ label: '火鈴夾', value: -10, why: `火星、鈴星分居${sd}左右，火鈴夾，−10。` });
  if (pair('地空', '地劫')) out.push({ label: '空劫夾', value: -10, why: `地空、地劫分居${sd}左右，空劫夾，−10。` });
  return out;
}

function palaceFactors(c: ZChart, natalIdx: number, palName: string, cat: CatKey, layers: Layer[], pn: string): Factor[] {
  const f: Factor[] = []; const loc = starLocator(c); const p = c.palaces[natalIdx];
  // 疊祿：同一顆星在多個層級（含生年）都化祿
  const luCount: Record<string, number> = {};
  const addLu = (stem: string) => { const s = SIHUA[stem]?.[0]; if (s) luCount[s] = (luCount[s] || 0) + 1; };
  layers.forEach((L) => addLu(L.stem)); if (!layers.some((L) => L.name === '生年')) addLu(c.yearStem);
  const layerStart = f.length;
  for (const L of layers) {
    SIHUA[L.stem].forEach((star, k) => {
      const hua = HUA[k], at = loc[star]; if (at == null) return;
      if (hua === '忌') return; // 化忌依情況另算（見 ji.ts）
      const stack = hua === '祿' && luCount[star] >= 2 ? 1.8 : 1;
      const tag = stack > 1 ? '（疊祿）' : '';
      const base = huaW(hua) * L.weight * stack;
      if (at === natalIdx) f.push({ label: `${L.name}${star}化${hua}入${palName}${tag}`, value: base, why: `${L.name}天干${L.stem}使${star}化${hua}，正落${palName}（原局${p.name}位）。${stack > 1 ? '同一顆星在多個層級都化祿，稱疊祿，加成 ×1.8。' : ''}`, cites: Math.abs(base) >= 1.5 && HUA_CITE[hua] ? [HUA_CITE[hua]] : undefined, side: '紫微' });
      else if (at === opposite(natalIdx) && hua === '祿') f.push({ label: `${L.name}${star}化祿照${palName}${tag}`, value: 1 * L.weight * stack, why: `${star}化祿落在${palName}的對宮，從對宮照入，有外來助力。`, side: '紫微' });
      else if (sanfang(natalIdx).slice(1, 3).includes(at)) f.push({ label: `${L.name}${star}化${hua}會${palName}${tag}`, value: base * 0.4, why: `${star}化${hua}落在${palName}的三合宮，間接影響。`, side: '紫微' });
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
  // 化忌（ji.ts 依星曜廟陷、煞星、祿忌同宮、雙忌調整，這裡把它換成 −20 的標準）
  const jiF = jiFactors(c, natalIdx, pn, palName, layers).map((x) => ({ ...x, value: +(x.value * ZW_JI / ZW_UNIT * (ENGINE.zwJi === 1 ? 1 : ENGINE.zwJi)).toFixed(3) }));
  // 其餘規則層的舊單位 → 點數
  const scaled = [...f.slice(layerStart), ...jiF].map((x) => ({ ...x, value: +(x.value * ZW_UNIT).toFixed(2) }));
  const out: Factor[] = scaled;
  // 底盤：本宮 1.0、對宮 0.5、三合 0.3
  for (const it of palaceBaseItems(c, natalIdx)) out.push({ label: `${it.label}（底盤）`, value: it.value, why: it.why, side: '紫微', base: true });
  const ring: [number, number, string][] = [[(natalIdx + 6) % 12, 0.5, '對宮'], [(natalIdx + 4) % 12, 0.3, '三合'], [(natalIdx + 8) % 12, 0.3, '三合']];
  for (const [kIdx, w, nm] of ring) {
    const items = palaceBaseItems(c, kIdx); const sum = items.reduce((a, b) => a + b.value, 0);
    if (Math.abs(sum) >= 0.5) out.push({ label: `${nm}${c.palaces[kIdx].name}底盤（×${w}）`, base: true, value: +(sum * w).toFixed(2), why: `${palName}的${nm}（${c.palaces[kIdx].name}）底盤合計 ${sum.toFixed(1)} 點，三合派以三方四正論吉凶，${nm}宮 ×${w}。${items.map((x) => `${x.label}${x.value > 0 ? '+' : ''}${x.value}`).join('、')}`, side: '紫微' });
  }
  out.push(...sanheBase(c, natalIdx, palName, cat, layers).map((x) => ({ ...x, base: true })));
  return out;
}

/** 三合派底盤規則（本宮、對宮、三合的星曜與夾宮已在 palaceBaseItems 計算）：這裡只留生年四化底盤、雙祿會照與命宮格局。 */
function sanheBase(c: ZChart, i: number, palName: string, cat: CatKey, layers: Layer[]): Factor[] {
  const f: Factor[] = []; const P = c.palaces;
  const sf = [i, (i + 4) % 12, (i + 8) % 12, (i + 6) % 12];
  const luHere = sf.some((k) => allStars(P[k]).some((s) => s.birthHua === '祿')) || layers.some((L) => { const st = SIHUA[L.stem]?.[0]; const at = st ? starLocator(c)[st] : undefined; return at != null && sf.includes(at); });
  const cunHere = sf.some((k) => allStars(P[k]).some((s) => s.name === '祿存'));
  if (luHere && cunHere) f.push({ label: `${palName}雙祿會照`, value: 8, why: '祿存與化祿同會於三方四正，稱雙祿交流，主財祿豐厚（三合派常用格），+8。', side: '紫微' });
  // 生年四化（沒有生年層級時當作先天底盤，點數 ×0.5）
  if (!layers.some((l) => l.name === '生年')) for (const s of P[i].major.concat(P[i].minor)) {
    if (s.birthHua === '祿') f.push({ label: `生年${s.name}化祿（底盤）`, value: 7.5, why: '原局生年化祿在此，先天有福（+15 的一半）。', side: '紫微' });
    if (s.birthHua === '權') f.push({ label: `生年${s.name}化權（底盤）`, value: 6, why: '生年化權坐本宮，先天有掌握力（+12 的一半）。', side: '紫微' });
    if (s.birthHua === '科') f.push({ label: `生年${s.name}化科（底盤）`, value: 4, why: '生年化科坐本宮，先天有名聲、貴人（+8 的一半）。', side: '紫微' });
    if (s.birthHua === '忌') f.push({ label: `生年${s.name}化忌（底盤）`, value: -10, why: '生年化忌坐本宮，先天在此較執著、多牽絆。算法：底盤生年忌 −10 點（化忌 −20 的一半）。', side: '紫微', plain: `〔底盤〕${s.name}生年化忌坐${palName}：這方面一向比較在意、容易牽掛，遇到流年再引動時要多留心。` });
  }
  if (cat === '總運' && palName.endsWith('命宮')) {
    const inSf = (n: string) => sf.some((k) => P[k].major.some((s) => s.name === n));
    const br = (n: string) => sf.flatMap((k) => P[k].major).find((s) => s.name === n)?.brightness ?? '';
    const good = (b: string) => b === '廟' || b === '旺';
    if (inSf('紫微') && inSf('天府')) f.push({ label: '紫府朝垣', value: 8, why: '紫微、天府會於命宮三方四正，三合派稱紫府朝垣，主格局穩重、有領導力，+8。', side: '紫微' });
    if (inSf('天府') && inSf('天相') && !inSf('紫微')) f.push({ label: '府相朝垣', value: 6, why: '天府、天相會照命宮，稱府相朝垣，主衣祿穩定，+6。', side: '紫微' });
    if (inSf('太陽') && inSf('太陰') && good(br('太陽')) && good(br('太陰'))) f.push({ label: '日月並明', value: 8, why: '太陽、太陰皆廟旺且會照命宮，稱日月並明，主光明、得貴，+8。', side: '紫微' });
    if (['天機', '太陰', '天同', '天梁'].every(inSf)) f.push({ label: '機月同梁格', value: 4, why: '天機、太陰、天同、天梁會於命宮三方，稱機月同梁，主宜公職、穩定任事，+4。', side: '紫微' });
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

/**
 * 八字規則層（子平）：五行能量。
 *  原局 E_x = Σ 柱位權重 × 藏干比例 × 得令係數 M（月支 40%、日支 15%、時支 12%、月干 10%、時干 10%、年支 8%、年干 5%；日干是自己，不計）。
 *  得令係數 M：旺 1.5、相 1.2、休 1.0、囚 0.8、死 0.6（以該五行對月令的關係）。藏干比例：單藏 1、二藏 .7/.3、三藏 .6/.3/.1。
 *  大運、流年等本期干支逐柱加入能量 d_x（天干 0.15、地支 0.40，乘層級權重、藏干比例、M），
 *  ΔE_x ≈ d_x / E 總量；喜用的 ΔE 乘 α = 1、忌神的 ΔE 乘 β = 1.3（見 scoreFromFactors）。
 *  從格：日主與印、比劫的力量極弱又無根，改依五行所從的方向定喜忌（見 congInfo）。
 */
export const BAZI_POS_W = { yearGan: 0.05, yearZhi: 0.08, monthGan: 0.10, monthZhi: 0.40, dayZhi: 0.15, hourGan: 0.10, hourZhi: 0.12 } as const;
export const SEASON_M = { 旺: 1.5, 相: 1.2, 休: 1.0, 囚: 0.8, 死: 0.6 } as const;
const EL_ORDER = ['木', '火', '土', '金', '水'];
const elGen = (e: string) => EL_ORDER[(EL_ORDER.indexOf(e) + 1) % 5];
const elKe = (e: string) => EL_ORDER[(EL_ORDER.indexOf(e) + 2) % 5];
/** 五行 el 在月令 monthBranch 的旺相休囚死 */
export function seasonState(monthBranch: string, el: string): keyof typeof SEASON_M {
  const me = BRANCH_ELEMENT[monthBranch];
  if (el === me) return '旺';
  if (elGen(me) === el) return '相';
  if (elGen(el) === me) return '休';
  if (elKe(el) === me) return '囚';
  return '死';
}
export const seasonM = (monthBranch: string, el: string) => SEASON_M[seasonState(monthBranch, el)];
const HIDE_RATIO: Record<number, number[]> = { 1: [1], 2: [0.7, 0.3], 3: [0.6, 0.3, 0.1] };
/** 原局五行能量（日干不計） */
export function natalEnergy(bz: BaZi): Record<string, number> {
  const E: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  const P = bz.pillars; const mb = P[1].zhi;
  const addStem = (g: string, w: number) => { const el = STEM_ELEMENT[g]; E[el] += w * seasonM(mb, el); };
  const addBranch = (z: string, w: number) => { const h = HIDDEN[z] || []; const r = HIDE_RATIO[h.length] || [1]; h.forEach((s, k) => { const el = STEM_ELEMENT[s]; E[el] += w * r[k] * seasonM(mb, el); }); };
  addStem(P[0].gan, BAZI_POS_W.yearGan); addBranch(P[0].zhi, BAZI_POS_W.yearZhi);
  addStem(P[1].gan, BAZI_POS_W.monthGan); addBranch(P[1].zhi, BAZI_POS_W.monthZhi);
  addBranch(P[2].zhi, BAZI_POS_W.dayZhi);
  addStem(P[3].gan, BAZI_POS_W.hourGan); addBranch(P[3].zhi, BAZI_POS_W.hourZhi);
  return E;
}
/** 日主自己（比劫）加印的力量占比、以及有沒有地支之根（比劫、印在地支藏干的能量）。 */
export function selfShare(bz: BaZi): { share: number; root: number; groups: Record<string, number> } {
  const E = natalEnergy(bz); const dm = bz.dayMaster;
  const tot = Object.values(E).reduce((a, b) => a + b, 0) || 1;
  const g = { 比劫: E[elOf(dm, '比劫')], 印: E[elOf(dm, '印')], 食傷: E[elOf(dm, '食傷')], 財: E[elOf(dm, '財')], 官殺: E[elOf(dm, '官殺')] };
  // 根：地支藏干中屬比劫、印的能量
  let root = 0; const mb = bz.pillars[1].zhi;
  const wz: [string, number][] = [[bz.pillars[0].zhi, BAZI_POS_W.yearZhi], [mb, BAZI_POS_W.monthZhi], [bz.pillars[2].zhi, BAZI_POS_W.dayZhi], [bz.pillars[3].zhi, BAZI_POS_W.hourZhi]];
  for (const [z, w] of wz) { const h = HIDDEN[z] || []; const r = HIDE_RATIO[h.length] || [1]; h.forEach((s, k) => { const el = STEM_ELEMENT[s]; if (el === elOf(dm, '比劫') || el === elOf(dm, '印')) root += w * r[k] * seasonM(mb, el); }); }
  return { share: (g.比劫 + g.印) / tot, root: root / tot, groups: g };
}
export const CONG_SHARE_MAX = 0.10, CONG_ROOT_MAX = 0.03;
export interface CongInfo { kind: '從財' | '從殺' | '從兒'; favorable: string[]; unfavorable: string[] }
/** 從格判定：日主與印、比劫的能量占比低於 10% 且地支幾乎無根（比劫、印的根低於 3%）；依食傷、財、官殺三者最強的方向分類。 */
export function congInfo(bz: BaZi): CongInfo | null {
  const s = selfShare(bz);
  if (s.share >= CONG_SHARE_MAX || s.root >= CONG_ROOT_MAX) return null;
  const dm = bz.dayMaster; const { 食傷, 財, 官殺 } = s.groups;
  const top = Math.max(食傷, 財, 官殺);
  const el = (g: string) => elOf(dm, g);
  if (top === 財) return { kind: '從財', favorable: [el('財'), el('食傷'), el('官殺')], unfavorable: [el('印'), el('比劫')] };
  if (top === 官殺) return { kind: '從殺', favorable: [el('官殺'), el('財')], unfavorable: [el('印'), el('比劫'), el('食傷')] };
  return { kind: '從兒', favorable: [el('食傷'), el('財')], unfavorable: [el('印'), el('官殺'), el('比劫')] };
}
const effCache = new WeakMap<BaZi, BaZi>();
/** 從格時把喜忌反過來（順著強勢的五行）；一般命局原樣回傳。 */
export function effectiveBazi(bz: BaZi): BaZi {
  const hit = effCache.get(bz); if (hit) return hit;
  const ci = congInfo(bz);
  let out = bz;
  if (ci) {
    const { grades, tiaohou } = buildYongGrades(bz.dayMaster, ci.favorable, ci.unfavorable, bz.lunarMonth);
    out = { ...bz, yongshen: { ...bz.yongshen, favorable: ci.favorable, unfavorable: ci.unfavorable, grades, tiaohou, reasons: [`${ci.kind}：日主與印、比劫力量極弱且無根，改順勢取用，喜 ${ci.favorable.join('')}，忌 ${ci.unfavorable.join('')}`, ...bz.yongshen.reasons] } };
  }
  effCache.set(bz, out); return out;
}
const GRADE_E: Record<string, number> = { 喜用: 1, 次喜: 0.5, 閒: 0, 輕忌: -0.4, 忌: -1 };
/** 本期干支帶來的五行能量變化（喜用為正、忌神為負）；天干 0.15、地支 0.40 乘層級權重，再乘 ENERGY_K / 原局能量總量。 */
export const ENERGY_K = 6;
function baziEnergyFactors(bz: BaZi, gzs: GzLayer[], cat: CatKey): Factor[] {
  const f: Factor[] = []; const mb = bz.pillars[1].zhi;
  const tot = Object.values(natalEnergy(bz)).reduce((a, b) => a + b, 0) || 1;
  const kc = cat === '總運' || cat === '健康' ? 1 : 0.6;
  for (const e of gzs) {
    const { g, z } = gzParts(e); const w = e.weight;
    if (g) {
      const el = STEM_ELEMENT[g]; const gr = elGradeOf(bz.yongshen, el).grade; const m = seasonM(mb, el);
      const d = 0.15 * w * m; const v = GRADE_E[gr] * d / tot * ENERGY_K * kc;
      if (Math.abs(v) >= 0.02) f.push({ side: '八字', label: `${e.name}${g}（${el}能量，${gr}）`, value: v, why: `${e.name}天干${g}屬${el}，在月令${mb}為${seasonState(mb, el)}（×${m}），對日主為${gr}；能量 0.15 × 層級權重 ${w} × ${m}。喜用乘 α=1、忌神乘 β=1.3。` });
    }
    if (z) {
      const hs = HIDDEN[z] || []; const r = HIDE_RATIO[hs.length] || [1];
      const byEl = new Map<string, number>();
      hs.forEach((s, k) => { const el = STEM_ELEMENT[s]; byEl.set(el, (byEl.get(el) ?? 0) + r[k]); });
      for (const [el, ratio] of byEl) {
        const gr = elGradeOf(bz.yongshen, el).grade; const m = seasonM(mb, el);
        const d = 0.4 * w * ratio * m; const v = GRADE_E[gr] * d / tot * ENERGY_K * kc;
        if (Math.abs(v) >= 0.02) f.push({ side: '八字', label: `${e.name}${z}${STEM_ELEMENT[hs[0]] === el ? '本氣' : '藏'}（${el}能量，${gr}）`, value: v, why: `${e.name}地支${z}藏${el}氣（占 ${Math.round(ratio * 100)}%），在月令${mb}為${seasonState(mb, el)}（×${m}），對日主為${gr}；能量 0.40 × 層級權重 ${w} × ${Math.round(ratio * 100)}% × ${m}。` });
      }
    }
  }
  return f;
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
      f.push({ side: '八字', noRaw: true, label: `${name}${g}（${tenGod(dm, g)}，${st.grade}）`, value: st.value * w, why: `${name}天干${g}屬${STEM_ELEMENT[g]}，為日主${dm}的${tenGod(dm, g)}，${st.why}${e.part ? '（大運前五年看天干）' : ''}` }); }
      const ws = hidAll.length === 1 ? [1.2] : hidAll.length === 2 ? [0.8, 0.4] : [0.7, 0.35, 0.15];
      hidAll.forEach((s, k) => {
        const el = STEM_ELEMENT[s], god = tenGod(dm, s), tag = k === 0 ? `本氣${s}` : `藏${s}`;
        const hd = polarizeHidden(bz, s, gzs);
        f.push({ side: '八字', noRaw: true, label: `${name}${z}${tag}（${god}，${hd.grade}）`, value: hd.value * ws[k] * w, why: `${name}地支${z}${k === 0 ? '本氣' : '所藏'}${s}屬${el}，為${god}，${hd.why}地支按藏干比例計分，不以本氣五行一概而論。${e.part ? '（大運後五年看地支）' : ''}` });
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
        side: '八字', noRaw: true, label: `${name}${g}屬${el}（${stH.grade}）`,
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
          side: '八字', noRaw: true, label: `${name}${z}屬${bel}（${bg.grade}${bg.note ? `，${bg.note}` : ''}）`,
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
  const fin = ensembleFinal(ziwei.raw!, bazi.raw!, weight, { kind, cat: key, zKey: key === '總運' ? '總運pre' : undefined });
  ziwei.score = fin.ziwei; bazi.score = fin.bazi;
  const score = fin.score;
  const pos = +(ziwei.pos * weight + bazi.pos * (1 - weight)).toFixed(2);
  const neg = +(ziwei.neg * weight + bazi.neg * (1 - weight)).toFixed(2);
  const factors = [...ziwei.factors, ...bazi.factors].sort((a, b) => factorMag(b) - factorMag(a));
  const el = energyLabel(pos, neg, score, factors);
  const plain = plainFromFactors(factors, key, { rating: ratingOf(score), life });
  const text = key === '總運' ? summary : `${summary}${ensText(fin.ens)}`;
  return { key, score, pos, neg, label: el.label, tone: el.tone, rating: ratingOf(score), factors, energyWhy: el.why, summary: text, plain, ziwei, bazi, weight, ens: fin.ens, diverge: divergeText(ziwei.score, bazi.score, factors) };
}

/** 總運混入別類的重凶：總運原始分 += TOTAL_DRAG × σ(總運) × min(0, 工作、財運、愛情、健康、家庭中最低的標準分)；吉不外溢。 */
export const TOTAL_DRAG = 0.4;
export function blendTotalRaw(rawT: number, otherRaws: { cat: CatKey; raw: number }[], kind: ScopeKind, side: CalSide): number {
  const sd = statOf(kind, '總運pre', side)[1];
  let minS = 0;
  for (const o of otherRaws) { const [m, s] = statOf(kind, o.cat, side); minS = Math.min(minS, (o.raw - m) / s); }
  return rawT + TOTAL_DRAG * sd * minS;
}
function applyTotalBlend(cats: CatResult[], weight: number, kind: ScopeKind, life?: LifeContext) {
  const t = cats.find((c) => c.key === '總運');
  const parts = CORE_CATS.map((k) => cats.find((c) => c.key === k)).filter((x): x is CatResult => !!x);
  if (!t || parts.length < 4) return;
  const others = cats.filter((c) => TOTAL_X_CATS.includes(c.key));
  const adj = (k: 'ziwei' | 'bazi') => blendTotalRaw(t[k].raw ?? 0, others.map((o) => ({ cat: o.key, raw: o[k].raw ?? 0 })), kind, k);
  const aZ = adj('ziwei'), aB = adj('bazi');
  const fin = ensembleFinal(aZ, aB, weight, { kind, cat: '總運' });
  const mix = (k: 'ziwei' | 'bazi') => {
    const pos = TOTAL_PALACE_W * t[k].pos + (1 - TOTAL_PALACE_W) * Math.max(...others.map((p) => p[k].pos));
    const neg = TOTAL_PALACE_W * t[k].neg + (1 - TOTAL_PALACE_W) * Math.max(...others.map((p) => p[k].neg));
    return { pos, neg };
  };
  const mz = mix('ziwei'), mb = mix('bazi');
  t.ziwei = { ...t.ziwei, score: fin.ziwei, rawAdj: +aZ.toFixed(3), net: +(mz.pos - mz.neg).toFixed(2) };
  t.bazi = { ...t.bazi, score: fin.bazi, rawAdj: +aB.toFixed(3), net: +(mb.pos - mb.neg).toFixed(2) };
  t.score = fin.score; t.ens = fin.ens;
  t.rating = ratingOf(fin.score);
  t.diverge = divergeText(fin.ziwei, fin.bazi, t.factors);
  t.blendNote = `總運以命宮／日主題材為主，再把工作、財運、愛情、健康、家庭中最差的一類的拖累計入一部分（只扣不加，別處的重凶不會被命宮的吉抵掉）；兩套各自標準化後再整合。紫微 ${fin.ziwei}、八字 ${fin.bazi}。${ensText(fin.ens)}`;
  t.summary = `${t.summary}${ensText(fin.ens)}`;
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
  const sw = sN ? SPAN_STRUCT_W : 0;
  const rawSpan = (k: 'ziwei' | 'bazi') => sw * sMean((x) => x[k].raw ?? 0) + (1 - sw) * mean((x) => x[k].raw ?? 0);
  const rZ = rawSpan('ziwei'), rB = rawSpan('bazi');
  const fin = ensembleFinal(rZ, rB, weight, { kind: 'decade', cat: key, zKey: key === '總運' ? '總運pre' : undefined });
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
      if (!cur || factorMag(f) > factorMag(cur)) freq.set(f.label, f);
      if (y != null) seenYears.set(f.label, [...(seenYears.get(f.label) ?? []), y]);
    }
  });
  const byAbs = (a: Factor, b: Factor) => factorMag(b) - factorMag(a);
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
  const allFactors = [...structF.filter((f) => f.side !== '八字').slice(0, 5), ...structF.filter((f) => f.side === '八字').slice(0, 5), ...factors];
  const summary = `這段期間共 ${n} 年。分數六成看大限／大運本身（四化入宮、大運干支對命局的喜忌），四成看各年的吉凶；八字大運前五年看天干、後五年看地支，兩段分開算再平均；兩套各自標準化後再整合。主要影響：${allFactors.slice(0, 3).map((x) => x.label).join('、') || '各年流年起伏為主'}。${key === '總運' ? '' : ensText(fin.ens)}`;
  const ziwei: SideScore = { score: zwS, pos: zp, neg: zn, factors: allFactors.filter((f) => f.side !== '八字'), raw: +rZ.toFixed(3) };
  const bazi: SideScore = { score: bzS, pos: bp, neg: bn, factors: allFactors.filter((f) => f.side === '八字'), raw: +rB.toFixed(3) };
  // 能量顏色：用大限／大運結構因子判斷（各年因子聯集幾乎一定含「確定喜」，會讓 95% 的十年都變紅）
  const sp = sN ? structs.reduce((a, s) => a + s.cat.pos * s.n, 0) / sN : pos;
  const sn = sN ? structs.reduce((a, s) => a + s.cat.neg * s.n, 0) / sN : neg;
  const el = energyLabel(sp, sn, score, sN ? structF : factors);
  const plain = plainFromFactors(allFactors, key, { rating: ratingOf(score), life });
  const blendNote = key === '總運' ? `十年分＝大限／大運結構 ${Math.round(SPAN_STRUCT_W * 100)}%＋各年吉凶 ${Math.round((1 - SPAN_STRUCT_W) * 100)}%；大運天干五年、地支五年分開算（紫微 ${zwS}、八字 ${bzS}，綜合 ${score}）。` : undefined;
  return { key, score, pos: sN ? +sp.toFixed(2) : pos, neg: sN ? +sn.toFixed(2) : neg, label: el.label, tone: el.tone, rating: ratingOf(score), factors: allFactors, energyWhy: el.why, summary, plain, ziwei, bazi, weight, ens: fin.ens, diverge: divergeText(zwS, bzS, allFactors), blendNote };
}

export function fortuneSpan(c: ZChart, bz: BaZi, startYear: number, endYear: number, cats: CatKey[] = MAIN_CATS, weight = DEFAULT_WEIGHT, attachSegments = true, life?: LifeContext): FortuneResult {
  const w = clampWeight(weight);
  const years: number[] = [];
  const yearly: FortuneResult[] = [];
  for (let y = startYear; y <= endYear; y++) {
    years.push(y);
    yearly.push(fortune(c, bz, 'year', { year: y, weight: w }, neededCats(cats)));
  }
  const keys = neededCats(cats);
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
    groups.push({ key: gk, years: [y], res: fortune(c, bz, 'decade', { structural: true, decadeIndex: dl.index, anchorDate: `${y}-7-1`, weight: w, startYear: y, endYear: y }, keys) });
  }
  const structsFor = (k: CatKey, ys: number[]): StructPart[] => groups.map((g) => ({ cat: g.res.cats.find((x) => x.key === k)!, n: g.years.filter((y) => ys.includes(y)).length })).filter((s) => s.n > 0 && s.cat);
  const finish = (list: CatResult[]) => {
    const t = list.find((x) => x.key === '總運');
    const note = t?.blendNote;
    applyTotalBlend(list, w, 'decade', life);
    if (t && note) t.blendNote = `${note.replace(/。$/, '')}。${ensText(t.ens!)}`;
    return cats.map((k) => list.find((x) => x.key === k)!);
  };
  const out = finish(keys.map((k) => avgCat(k, yearly.map((r) => r.cats.find((x) => x.key === k)!), w, years, life, structsFor(k, years))));
  const mid = yearly[Math.floor(yearly.length / 2)] ?? yearly[0];
  const segs = attachSegments ? intersectedPeriods(c, bz).filter((s) => s.endYear >= startYear && s.startYear <= endYear) : [];
  const segments = segs.length > 1 ? segs.map((span) => {
    const y0 = Math.max(span.startYear, startYear), y1 = Math.min(span.endYear, endYear);
    const part = yearly.filter((r, i) => years[i] >= y0 && years[i] <= y1);
    const partYears = years.filter((y) => y >= y0 && y <= y1);
    return { span: { ...span, startYear: y0, endYear: y1 }, cats: finish(keys.map((k) => avgCat(k, part.map((r) => r.cats.find((x) => x.key === k)!), w, partYears, life, structsFor(k, partYears)))) };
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
    const ebz = effectiveBazi(bz);
    const isStruct = (x: Factor) => /沖|刑|合|害|會局|成局|伏吟|反吟|並臨/.test(x.label);
    const bzF = [...baziEnergyFactors(ebz, gzs, key), ...baziFactors(ebz, gzs, key).map((x) => (isStruct(x) ? { ...x, struct: true } : x)), ...baziClassicRules(ebz, gzs, key).map((x) => ({ ...x, struct: true }))];
    if (key === '愛情' || key === '家庭') { zwF.push(...liuqinZwFactors(c, key, layers).map((x) => ({ ...x, value: +(x.value * ZW_UNIT).toFixed(2) }))); bzF.push(...liuqinBzFactors(ebz, key, gzs)); }
    const ni = palaceIndexFrom(mingIdx, CAT_PALACES[key][0][0]);
    const np = c.palaces[ni];
    const top = [...zwF, ...bzF].sort((a, b) => factorMag(b) - factorMag(a)).slice(0, 3).map((x) => x.label).join('、');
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
