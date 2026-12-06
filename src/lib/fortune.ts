/**
 * 運勢評分模型（只看三合派紫微，可追溯）
 * ---------------------------------------------------------
 * 每個類別的規則層原始分是紫微因子點數的總和，再依「層級 × 類別」的 μ、σ 標準化：
 *   z = tanh((raw − μ) / σ)，顯示分 = 50 + 50·z（見 zwDisplay）。
 * 八字命盤、大運干支與稱骨只作展示，不計入運勢分數。
 *
 * 紫微側（三合派，點數制；詳見 palaceFactors、palaceBaseItems）：
 *  四化 祿 +15、權 +12、科 +8、忌 −20（疊祿、雙忌 ×1.8）；底盤 = 本宮 ×1 + 對宮 ×0.5 + 三合 ×0.3 各；
 *  主星 10×廟旺係數、六吉 +5、祿存 +8、六煞 −8×減免、夾宮加減、空宮借對宮 ×0.75；火貪格 +12；命宮格局。
 *  另加飛星、欽天、河洛技法（自化、宮干飛化、來因宮、祿隨忌走、疊宮），每宮合計 ±10 點內（見 feixing.ts）；不用忌轉忌。
 *
 *  十年：大限結構與各年平均各半（原始分），再用「十年」層級的 μ、σ 換算；十年檢視的畫面與切法不變。
 * 總運：命宮題材為主，再計入別類最差一項的拖累（只扣不加）。
 */

import type { ZChart } from './ziwei';
import { natalFeixing, movingFeixing, dieGongFactors } from './feixing';
import { SR, stackMult, stackCount, stackTag, tripleStack, quanJiClashes, isShaFactor, sanfangJiAxis, routeFactors, themeFactors, luJieFactors, loadLabel, fullStack, huaPoints, type LoadInfo } from './stackRoute';
const themeSum = (c: ZChart, idx: number, layers: { stem: string; weight: number; name: string }[]) => huaPoints(c, layers).filter((x) => x.at === idx).reduce((a, x) => a + x.value, 0);
import { horoscope, starLocator, opposite, sanfang, palaceIndexFrom } from './ziwei';
import { SIHUA, HUA, LUCKY, SHA, STEM_ELEMENT, BRANCH_ELEMENT, BRANCHES } from './consts';
import type { BaZi } from './bazi';
import { STARS } from '../kb/stars';
import SCALE from '../kb/scoreScale.json';
import { HUA_CITE } from '../kb/sihua';
import type { Cite } from './analysis/types';
import { plainFromFactors, type PlainTalk } from './plain';
import { HEALTH_DISCLAIMER, type LifeContext } from './life';
export { HEALTH_DISCLAIMER };
/** 家庭（六親）分數的提醒 */
export const FAMILY_NOTE = '家庭分數看本命與運限的父母、子女、兄弟宮（依《紫微斗數全書》）。這是宮位與星曜的提醒，不是對家人的預測。';
import { jiFactors } from './ji';
import { shengNianJiPoints, jiSeverityOf, JI_TO_POINTS } from '../kb/sihuaJi';
import { ENGINE } from './engineParams';
import { ZW_UNIT, factorMag } from './factorMag';
export { ZW_UNIT, factorMag };
import { liuqinZwFactors } from './liuqin';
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
  rating: string; factors: Factor[]; energyWhy?: string; summary: string; plain: PlainTalk;
  ziwei: SideScore; weight: number; blendNote?: string;
}
export interface DalimInfo { index: number; ages: [number, number]; startYear: number; endYear: number; gz: string; name: string; }
export interface PeriodSeg {
  startYear: number; endYear: number;
  dalim: DalimInfo;
  dayun: { gz: string; startYear: number; endYear: number; startAge: number; endAge: number };
}
export interface YearScore { year: number; score: number; ziwei: number; rating: string }
export interface FortuneResult {
  kind: ScopeKind; title: string; range: string; mingIndex: number; stem: string; branch: string;
  gz: string; dominant: string[]; cats: CatResult[]; horoDate: string; weight: number;
  zwLabel?: string; bzLabel?: string; segments?: { span: PeriodSeg; cats: CatResult[] }[]; years?: number[];
  yearScores?: YearScore[]; bestYear?: YearScore; worstYear?: YearScore;
  /** 十年範圍內各年的完整結果，供曲線圖與重點關注使用 */ yearResults?: FortuneResult[];
  /** 吉凶雙軸（當期被引動的吉量、凶量，總運＋五類合計）與「高承重／高波動」標籤 */ load?: LoadInfo;
}
/** anchorDate：以實際日期定運限。紫微取該日所在的農曆年／農曆月，八字取該日的節氣年柱（立春換年）與月柱（交節換月）、該日所在大運。 */
export type FortuneOpt = { /** 十年：只算大限／大運本身的結構因子，不展開各年 */ structural?: boolean; anchorDate?: string; date?: string; year?: number; lunarMonth?: number; decadeIndex?: number; startYear?: number; endYear?: number; weight?: number; life?: LifeContext };

export const FACTOR_CAP = 3.5;
/** @deprecated kept for older notes; day/month/year scores no longer use a single tanh divisor. */
export const TANH_SCALE = 10;
export const DEFAULT_WEIGHT = 1;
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

export type CalSide = 'ziwei';
/**
 * 運勢分數只看三合派紫微。規則層原始分（點數）依「層級 × 類別」的 μ、σ 標準化：
 *   z = tanh((raw − μ) / σ)，σ = κ × 該組標準差；
 *   顯示分 = 50 + 50·z，限制在 5–98。
 * μ、σ 來自固定種子的合成命盤（src/kb/scoreScale.json），與任何人的事件無關。
 * κ 由 gen-score-scale.mts 依「合成樣本顯示分 P10≈25、P90≈80」選定，全站同一個倍率。
 */
export const SCORE_SCALE = SCALE as unknown as { version: number; kappa: number; stats: Record<string, [number, number]>; load?: Record<string, { g: number; x: number }> };
/** 吉凶雙軸：總運＋工作、財運、愛情、健康、家庭的吉量、凶量合計，門檻是合成樣本同層級的第 70 百分位 */
export const LOAD_CATS: CatKey[] = ['總運', ...TOTAL_X_CATS_LIST()];
function TOTAL_X_CATS_LIST(): CatKey[] { return ['工作', '財運', '愛情', '健康', '家庭']; }
export function loadOf(list: CatResult[], kind: ScopeKind, gExtra = 0): LoadInfo {
  const xs = list.filter((x) => LOAD_CATS.includes(x.key));
  const g = xs.reduce((a, x) => a + x.pos, 0) + gExtra, n = xs.reduce((a, x) => a + x.neg, 0);
  const info = loadLabel(g, n, SCORE_SCALE.load?.[kind]);
  const sub = xs.filter((x) => x.key !== '總運');
  info.good = sub.filter((x) => x.pos >= 1).sort((a, b) => b.pos - a.pos).slice(0, 2).map((x) => x.key);
  info.risk = sub.filter((x) => x.neg >= 1).sort((a, b) => b.neg - a.neg).slice(0, 2).map((x) => x.key);
  return info;
}
const FALLBACK: [number, number] = [0, 40];
const statOf = (kind: ScopeKind, cat: CatKey | '總運pre'): [number, number] => SCORE_SCALE.stats[`${kind}|${cat}|ziwei`] ?? FALLBACK;
const KAPPA = () => SCORE_SCALE.kappa || 1;
const clampDisp = (v: number) => Math.max(SCORE_FLOOR, Math.min(SCORE_CEIL, Math.round(v)));
/** 把紫微規則層原始分換成顯示分。 */
export function zwDisplay(raw: number, kind: ScopeKind, cat: CatKey, zKey?: CatKey | '總運pre') {
  const [m, s] = statOf(kind, zKey ?? cat);
  const z = Math.tanh((raw - m) / (Math.max(s, 1e-9) * KAPPA()));
  return { score: clampDisp(50 + 50 * z), z: +z.toFixed(4), raw };
}
/** @deprecated 運勢已改為只看紫微；保留簽名以免舊測試立即失敗。 */
export function finalizePair(z: number, _b?: number, _weight?: number) {
  const zs = clampDisp(z);
  return { ziwei: zs, bazi: zs, score: zs };
}
export const combineScore = (ziwei: number, _bazi?: number, _weight?: number) => finalizePair(ziwei).score;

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
export const clampWeight = (w?: number) => 1;

export type DetailMode = 'all' | '紫微';
export const DETAIL_KEY = 'zw.fortuneDetail.v1';
export const detailCaption = (_d?: DetailMode) => '';
export function loadFortuneDetail(): DetailMode { return 'all'; }
export function saveFortuneDetail(d: DetailMode) { return d; }
export function viewCat(r: CatResult, _detail?: DetailMode): CatResult { return r; }
export function viewYearScore(y: YearScore, _detail?: DetailMode): YearScore { return y; }
export function viewFortune(r: FortuneResult, _detail?: DetailMode): FortuneResult { return r; }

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
  return false;
}

/** 確定的喜：當期（流日／流年／大運）化祿權科入或照，或同層的喜用神干支／本氣；不含日祿、流月、藏干。 */
export function isDefiniteLu(f: Factor): boolean {
  if (/化忌/.test(f.label)) return false;
  if (!PULSE.test(f.label)) return false;
  if (/化[祿權科](?:入|照)/.test(f.label) && f.value > 0) return true;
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
export const FACTOR_CAP_BY_SIDE: Record<string, number> = { ziwei: ZW_FACTOR_CAP };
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
/**
 * 紫微規則層原始分＝各因子點數的總和。pos、neg 是當期被引動的吉、凶量（底盤不算進去），換成舊單位（÷ ZW_UNIT）供能量標籤使用。
 * 這裡的 score 是沒有層級／類別 μ、σ 時的備用換算，正式分數由 zwDisplay 決定。
 */
export function scoreFromFactors(factors: Factor[], opt?: { kind: ScopeKind; cat: CatKey; side?: CalSide }): SideScore {
  const cap = ZW_FACTOR_CAP;
  const capped = factors.map((f) => clampFactor(f, cap)).filter((x) => Math.abs(x.value) >= 0.05).sort((a, b) => factorMag(b) - factorMag(a));
  const counted = capped.filter((x) => !x.noRaw);
  const dyn = counted.filter((x) => !x.base);
  const pos = dyn.filter((x) => x.value > 0).reduce((a, x) => a + x.value, 0) / ZW_UNIT;
  const neg = dyn.filter((x) => x.value < 0).reduce((a, x) => a - x.value, 0) / ZW_UNIT;
  const raw = counted.reduce((a, x) => a + x.value, 0);
  const [m, s] = FALLBACK;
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
 * 夾宮加減、空宮借對宮主星 ×0.75；火貪格另加分（並讓火鈴減免到 0.3）。之後再接飛星／欽天修正（natalFeixing、movingFeixing），不看「忌轉忌」。
 */
/** 舊「化忌規則表」是以約 −1.6 為標準，換算成 −20 */
export const ZW_JI = JI_TO_POINTS;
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

function palaceFactors(c: ZChart, natalIdx: number, palName: string, cat: CatKey, layers: Layer[], pn: string, flowMing: number = c.soulIndex): Factor[] {
  const f: Factor[] = []; const loc = starLocator(c); const p = c.palaces[natalIdx];
  // 疊化：同一顆星在多個層級（含生年）化同一種四化，祿 ×1.8、權 ×1.5、科 ×1.4（見 stackRoute.ts）
  const layerStart = f.length;
  for (const L of layers) {
    SIHUA[L.stem].forEach((star, k) => {
      const hua = HUA[k], at = loc[star]; if (at == null) return;
      if (hua === '忌') return; // 化忌依情況另算（見 ji.ts）
      const stack = stackMult(c, layers, star, hua);
      const sn = stackCount(c, layers, star, hua);
      const tag = stack > 1 ? `（${stackTag(sn, hua)}）` : '';
      const base = huaW(hua) * L.weight * stack;
      if (at === natalIdx) f.push({ label: `${L.name}${star}化${hua}入${palName}${tag}`, value: base, why: `${L.name}天干${L.stem}使${star}化${hua}，正落${palName}（原局${p.name}位）。${stack > 1 ? `同一顆星在${sn >= 3 ? '流年、大限、生年三層' : '多個層級'}都化${hua}，稱${stackTag(sn, hua)}，加成 ×${stack}。` : ''}`, cites: Math.abs(base) >= 1.5 && HUA_CITE[hua] ? [HUA_CITE[hua]] : undefined, side: '紫微' });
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
  // 多派技法（飛星、欽天、河洛），每宮各自限制在 ±FX.cap 點
  out.push(...natalFeixing(c, natalIdx, palName));
  out.push(...movingFeixing(c, natalIdx, palName, layers, flowMing));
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
    if (s.birthHua === '忌') {
      const pts = shengNianJiPoints(s.name);
      const sev = jiSeverityOf(s.name);
      f.push({
        label: `生年${s.name}化忌（底盤）`, value: pts,
        why: `生年化忌坐本宮，是常駐的執念與在意，不是突發的災難。${s.name}化忌偏${sev.meaning}。算法：底盤生年忌依星性 ×${sev.severity}，扣 ${-pts} 點（介於 3～5，不再用 −10）。唯有被大限忌或流年忌疊上或對沖時，才對大限／流年那一條加重。`,
        side: '紫微',
        plain: `〔常駐執念〕${s.name}生年化忌坐${palName}：這是常駐的執念與在意，不是突發的災難，偏${sev.meaning}；被大限忌或流年忌疊上時再提高警覺。`,
        snip: { caution: `${s.name}生年化忌是常駐的執念與在意，不是突發災難`, tip: '被大限忌或流年忌疊上時再提高警覺' },
      });
    }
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
function assembleCat(key: CatKey, zwF: Factor[], summary: string, kind: ScopeKind, life?: LifeContext): CatResult {
  const ziwei = scoreFromFactors(zwF, { kind, cat: key, side: 'ziwei' });
  const fin = zwDisplay(ziwei.raw!, kind, key, key === '總運' ? '總運pre' : undefined);
  ziwei.score = fin.score;
  const score = fin.score;
  const factors = ziwei.factors;
  const el = energyLabel(ziwei.pos, ziwei.neg, score, factors);
  const plain = plainFromFactors(factors, key, { rating: ratingOf(score), life });
  return { key, score, pos: ziwei.pos, neg: ziwei.neg, label: el.label, tone: el.tone, rating: ratingOf(score), factors, energyWhy: el.why, summary, plain, ziwei, weight: 1 };
}

/** 總運混入別類的重凶：總運原始分 += TOTAL_DRAG × σ(總運) × min(0, 工作、財運、愛情、健康、家庭中最低的標準分)；吉不外溢。 */
export const TOTAL_DRAG = 0.4;
/**
 * 單一類別對總運的拖累（標準分，≤ 0）：z × 類別權重（健康、家庭 0.6，愛情 0.8，工作、財運 1；落在疾厄、六親的忌只以較小份量影響總運）
 * × 吉凶平衡係數 max(0.5, 凶量／(吉量＋凶量))（同一類吉也一樣強時，凶不再全額拖累）。
 */
export function dragTerm(cat: CatKey, z: number, p = 0, n = 0): number {
  if (z >= 0) return 0;
  const w = SR.drag.weights[cat] ?? 1;
  const bal = p + n > 0 ? Math.max(SR.drag.balanceFloor, n / (p + n)) : 1;
  return z * w * bal;
}
export function blendTotalRaw(rawT: number, otherRaws: { cat: CatKey; raw: number; pos?: number; neg?: number }[], kind: ScopeKind): number {
  const sd = statOf(kind, '總運pre')[1];
  let minS = 0;
  for (const o of otherRaws) { const [m, s] = statOf(kind, o.cat); minS = Math.min(minS, dragTerm(o.cat, (o.raw - m) / s, o.pos, o.neg)); }
  return rawT + TOTAL_DRAG * sd * minS;
}
function applyTotalBlend(cats: CatResult[], kind: ScopeKind, life?: LifeContext) {
  const t = cats.find((c) => c.key === '總運');
  const parts = CORE_CATS.map((k) => cats.find((c) => c.key === k)).filter((x): x is CatResult => !!x);
  if (!t || parts.length < 4) return;
  const others = cats.filter((c) => TOTAL_X_CATS.includes(c.key));
  const aZ = blendTotalRaw(t.ziwei.raw ?? 0, others.map((o) => ({ cat: o.key, raw: o.ziwei.raw ?? 0, pos: o.ziwei.pos, neg: o.ziwei.neg })), kind);
  const fin = zwDisplay(aZ, kind, '總運');
  const pos = TOTAL_PALACE_W * t.ziwei.pos + (1 - TOTAL_PALACE_W) * Math.max(...others.map((p) => p.ziwei.pos));
  const neg = TOTAL_PALACE_W * t.ziwei.neg + (1 - TOTAL_PALACE_W) * Math.max(...others.map((p) => p.ziwei.neg));
  t.ziwei = { ...t.ziwei, score: fin.score, rawAdj: +aZ.toFixed(3), net: +(pos - neg).toFixed(2) };
  t.score = fin.score;
  t.rating = ratingOf(fin.score);
  t.blendNote = `總運以命宮題材為主，再把工作、財運、愛情、健康、家庭中最差的一類的拖累計入一部分（只扣不加）；健康、家庭的拖累 ×0.6、愛情 ×0.8，同一類吉凶並見時拖累最多減半。`;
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

/** 十年：大限本身的結構占 50%，十年內各年平均占 50%（T-15 由 6:4 改為 5:5：各年已帶入大限四化，結構再給六成會重複計入）。 */
export const SPAN_STRUCT_W = SR.decade.structW;
type StructPart = { cat: CatResult; n: number };
function avgCat(key: CatKey, list: CatResult[], yrs?: number[], life?: LifeContext, structs: StructPart[] = []): CatResult {
  const n = list.length || 1;
  const mean = (f: (x: CatResult) => number) => list.reduce((a, x) => a + f(x), 0) / n;
  const sN = structs.reduce((a, s) => a + s.n, 0);
  const sMean = (f: (x: CatResult) => number) => (sN ? structs.reduce((a, s) => a + f(s.cat) * s.n, 0) / sN : 0);
  const sw = sN ? SPAN_STRUCT_W : 0;
  const rZ = sw * sMean((x) => x.ziwei.raw ?? 0) + (1 - sw) * mean((x) => x.ziwei.raw ?? 0);
  const fin = zwDisplay(rZ, 'decade', key, key === '總運' ? '總運pre' : undefined);
  const score = fin.score, zwS = fin.score;
  const pos = +(list.reduce((a, x) => a + x.pos, 0) / n).toFixed(2);
  const neg = +(list.reduce((a, x) => a + x.neg, 0) / n).toFixed(2);
  const zp = +(list.reduce((a, x) => a + x.ziwei.pos, 0) / n).toFixed(2);
  const zn = +(list.reduce((a, x) => a + x.ziwei.neg, 0) / n).toFixed(2);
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
  const picked = yrs ? [...allF.filter((f) => !/化忌/.test(f.label)).slice(0, 20), ...allF.filter((f) => /化忌/.test(f.label))].sort(byAbs) : allF.slice(0, 16);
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
  const summary = `這段期間共 ${n} 年。分數一半看大限本身（四化入宮、底盤與格局），一半看各年的吉凶。主要影響：${allFactors.slice(0, 3).map((x) => x.label).join('、') || '各年流年起伏'}。`;
  const ziwei: SideScore = { score: zwS, pos: zp, neg: zn, factors: allFactors, raw: +rZ.toFixed(3) };
  const sp = sN ? structs.reduce((a, s) => a + s.cat.pos * s.n, 0) / sN : pos;
  const sn = sN ? structs.reduce((a, s) => a + s.cat.neg * s.n, 0) / sN : neg;
  const el = energyLabel(sp, sn, score, sN ? structF : factors);
  const plain = plainFromFactors(allFactors, key, { rating: ratingOf(score), life });
  const blendNote = key === '總運' ? `十年分＝大限結構 ${Math.round(SPAN_STRUCT_W * 100)}%＋各年吉凶 ${Math.round((1 - SPAN_STRUCT_W) * 100)}%。` : undefined;
  return { key, score, pos: sN ? +sp.toFixed(2) : pos, neg: sN ? +sn.toFixed(2) : neg, label: el.label, tone: el.tone, rating: ratingOf(score), factors: allFactors, energyWhy: el.why, summary, plain, ziwei, weight: 1, blendNote };
}

export function fortuneSpan(c: ZChart, bz: BaZi, startYear: number, endYear: number, cats: CatKey[] = MAIN_CATS, _weight?: number, attachSegments = true, life?: LifeContext): FortuneResult {
  const years: number[] = [];
  const yearly: FortuneResult[] = [];
  for (let y = startYear; y <= endYear; y++) {
    years.push(y);
    yearly.push(fortune(c, bz, 'year', { year: y }, neededCats(cats)));
  }
  const keys = neededCats(cats);
  // 每一年所屬的（大限, 大運）組合；同一組合只算一次結構分
  const dals = ziweiDecades(c);
  const groups: { key: string; years: number[]; res: FortuneResult }[] = [];
  for (const y of years) {
    const dl = dals.find((d) => y >= d.startYear && y <= d.endYear);
    if (!dl) continue;
    const gk = String(dl.index);
    const g = groups.find((x) => x.key === gk);
    if (g) { g.years.push(y); continue; }
    groups.push({ key: gk, years: [y], res: fortune(c, bz, 'decade', { structural: true, decadeIndex: dl.index, anchorDate: `${y}-7-1`, startYear: y, endYear: y }, keys) });
  }
  const structsFor = (k: CatKey, ys: number[]): StructPart[] => groups.map((g) => ({ cat: g.res.cats.find((x) => x.key === k)!, n: g.years.filter((y) => ys.includes(y)).length })).filter((s) => s.n > 0 && s.cat);
  const finish = (list: CatResult[]) => {
    const t = list.find((x) => x.key === '總運');
    const note = t?.blendNote;
    applyTotalBlend(list, 'decade', life);
    if (t && note) t.blendNote = note;
    return cats.map((k) => list.find((x) => x.key === k)!);
  };
  const fullList = keys.map((k) => avgCat(k, yearly.map((r) => r.cats.find((x) => x.key === k)!), years, life, structsFor(k, years)));
  const out = finish(fullList);
  const load = loadOf(fullList, 'decade');
  const mid = yearly[Math.floor(yearly.length / 2)] ?? yearly[0];
  const segs = attachSegments ? intersectedPeriods(c, bz).filter((s) => s.endYear >= startYear && s.startYear <= endYear) : [];
  const segments = segs.length > 1 ? segs.map((span) => {
    const y0 = Math.max(span.startYear, startYear), y1 = Math.min(span.endYear, endYear);
    const part = yearly.filter((r, i) => years[i] >= y0 && years[i] <= y1);
    const partYears = years.filter((y) => y >= y0 && y <= y1);
    return { span: { ...span, startYear: y0, endYear: y1 }, cats: finish(keys.map((k) => avgCat(k, part.map((r) => r.cats.find((x) => x.key === k)!), partYears, life, structsFor(k, partYears)))) };
  }) : undefined;
  const dl = ziweiDecades(c).find((d) => mid && mid.horoDate && Number(mid.horoDate.split('-')[0]) >= d.startYear && Number(mid.horoDate.split('-')[0]) <= d.endYear) ?? ziweiDecades(c).find((d) => startYear <= d.endYear && endYear >= d.startYear);
  const dy = bz.dayun.filter((d) => d.endYear >= startYear && d.startYear <= endYear);
  const zwLabel = segs.length === 1 ? `紫微大限 ${segs[0].dalim.gz}・${segs[0].dalim.name}（${segs[0].dalim.ages[0]}–${segs[0].dalim.ages[1]}歲）` : `紫微大限 ${[...new Set(segs.map((s) => `${s.dalim.gz}・${s.dalim.name}`))].join('、') || dl?.gz || ''}`;
  const bzLabel = dy.length === 1 ? `八字大運 ${dy[0].gz}（${dy[0].startYear}–${dy[0].endYear}，${dy[0].startAge}–${dy[0].endAge}歲）` : `八字大運 ${dy.map((d) => `${d.gz} ${d.startYear}–${d.endYear}`).join('、')}`;
  const yearScores: YearScore[] = yearly.map((r, i) => {
    const t = r.cats.find((c) => c.key === '總運') ?? r.cats[0];
    return { year: years[i], score: t.score, ziwei: t.ziwei.score, rating: t.rating };
  });
  const bestYear = yearScores.reduce((a, x) => (x.score > a.score || (x.score === a.score && x.year < a.year) ? x : a), yearScores[0]);
  const worstYear = yearScores.reduce((a, x) => (x.score < a.score || (x.score === a.score && x.year < a.year) ? x : a), yearScores[0]);
  return {
    kind: 'decade', title: `${startYear}–${endYear}年`, range: `${startYear}-${endYear}`,
    mingIndex: mid?.mingIndex ?? (dl?.index ?? 0), stem: mid?.stem ?? '', branch: mid?.branch ?? '',
    gz: segs.length === 1 ? segs[0].dalim.gz : (dy.length === 1 ? dy[0].gz : `${startYear}–${endYear}`),
    dominant: mid?.dominant ?? [], cats: out, horoDate: mid?.horoDate ?? `${startYear}-7-1`,
    weight: 1, zwLabel, bzLabel, segments, years, yearScores, bestYear, worstYear, yearResults: yearly, load,
  };
}

export function fortune(c: ZChart, bz: BaZi, kind: ScopeKind, opt: FortuneOpt, cats: CatKey[] = MAIN_CATS): FortuneResult {
  if (kind === 'decade') {
    const birthY = Number(c.solarDate.split('-')[0]);
    let y0 = opt.startYear, y1 = opt.endYear;
    if ((y0 == null || y1 == null) && opt.decadeIndex != null) {
      const p = c.palaces[opt.decadeIndex];
      y0 = birthY + p.decadal[0] - 1; y1 = birthY + p.decadal[1] - 1;
    }
    if (y0 != null && y1 != null && !opt.structural) return fortuneSpan(c, bz, y0, y1, cats, undefined, true, opt.life);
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
  const mingIdx = sc.index;
  const want = cats;
  const compute = neededCats(cats);
  // T-15：十年主題、祿解忌、流命加權（見 stackRoute.ts）
  const extra: Partial<Record<CatKey, Factor[]>> = {};
  const addX = (k: string, f: Factor) => { (extra[k as CatKey] ??= []).push({ side: '紫微', ...f }); };
  const jiCats = (jiAt: number) => compute.filter((k) => k !== '總運' && CAT_PALACES[k].some(([pn]) => palaceIndexFrom(mingIdx, pn) === jiAt));
  if (kind === 'decade') {
    for (const x of themeFactors(c, mingIdx, layers)) addX(x.cat, x.f);
    for (const x of luJieFactors(c, sc.stem, null, '大限', '生年')) { addX('總運', x.f); for (const k of jiCats(x.jiAt)) addX(k, x.f); }
  }
  if (kind === 'year') {
    const items = palaceBaseItems(c, mingIdx); const s = items.reduce((a, b) => a + b.value, 0);
    const mp0 = c.palaces[mingIdx]; const nm = (mp0.major.length ? mp0.major : c.palaces[opposite(mingIdx)].major).map((x) => x.name).join('') || '空宮';
    const v = Math.max(-SR.year.mingBaseCap, Math.min(SR.year.mingBaseCap, s * SR.year.mingBaseW));
    if (Math.abs(v) >= 0.5) addX('總運', { label: `〔流命星曜〕流年命宮坐${nm}（原局${mp0.name}）`, value: +v.toFixed(2), why: `流年命宮所坐的星曜決定這一年的基調（例如紫府坐流命），底盤 ${s.toFixed(1)} 點再加 ×${SR.year.mingBaseW}，上限 ±${SR.year.mingBaseCap}。算法：T-15 一般規則。` });
    if (mingIdx === h.decadal.index) {
      const dl = [{ stem: h.decadal.stem, weight: 1, name: '大限' }, { stem: c.yearStem, weight: 0.5, name: '生年' }];
      const S = themeSum(c, mingIdx, dl);
      const ov = Math.max(-SR.year.overlapCap, Math.min(SR.year.overlapCap, S * SR.year.overlapW));
      addX('總運', { label: '〔流命疊大命〕流年命宮與大限命宮同宮', value: +ov.toFixed(2), why: `流年命宮走到大限命宮，十年的主題在這一年被直接引動；大限命宮內的四化（合計 ${S.toFixed(1)} 點）再計 ×${SR.year.overlapW}，上限 ±${SR.year.overlapCap}。算法：T-15 一般規則。` });
    }
    for (const x of luJieFactors(c, sc.stem, h.decadal.stem, '流年', '大限')) { addX('總運', x.f); for (const k of jiCats(x.jiAt)) addX(k, x.f); }
  }
  // 規則（T-15 續）：權忌交戰、煞坐流命（見 stackRoute.json quanJi、shaMing）
  const clashes = quanJiClashes(c, layers);
  const triple = tripleStack(c, layers);
  const notes: string[] = [];
  if (triple) notes.push(`三疊四化：流年、大限、生年天干都是${sc.stem}，祿權科忌整組三疊（祿 ×${SR.stack3.祿}、權 ×${SR.stack3.權}、科 ×${SR.stack3.科}、忌 ×2.2），收穫與風險都放大`);
  for (const q of clashes) notes.push(`權忌交戰：${q.layer}${q.jiStar}化忌進入${q.quanStar}${stackTag(q.n, '權')}所在的本命${c.palaces[q.at].name}，凶主要是口舌、職場政治與合約／分潤摩擦，不是錢沒了`);
  let shaMoved = 0; const shaNames: string[] = [];
  const hp0 = huaPoints(c, layers);
  const clashPts = clashes.map((q) => hp0.find((h) => h.hua === '忌' && h.star === q.jiStar && h.layer.name === q.layer)?.value ?? 0);
  const rawF: Partial<Record<CatKey, Factor[]>> = {};
  const all: CatResult[] = compute.map((key) => {
    const zwF: Factor[] = [];
    zwF.push(...routeFactors(c, key, layers, (pn) => palaceIndexFrom(mingIdx, pn)) as Factor[]);
    zwF.push(...(extra[key] ?? []));
    for (const [pn, pw] of CAT_PALACES[key]) {
      const ni = palaceIndexFrom(mingIdx, pn);
      let pf = palaceFactors(c, ni, `${SCOPE_NAME[kind][0]}${pn}`, key, layers, pn, mingIdx).map((x) => ({ ...x, value: x.value * pw }));
      if (kind === 'year' && key === '總運' && pn === '命宮') pf = pf.map((x) => {
        if (!isShaFactor(x.label) || x.value >= 0) return x;
        shaMoved += x.value * SR.shaMing.toHealth; shaNames.push(x.label.replace('（底盤）', ''));
        return { ...x, label: `${x.label}（煞坐流命 ×${SR.shaMing.total}）`, value: +(x.value * SR.shaMing.total).toFixed(2), why: `${x.why}煞星坐流年命宮，主要應在健康與突發變動：總運只計 ×${SR.shaMing.total}，其餘 ×${SR.shaMing.toHealth} 改計健康。算法：T-15 一般規則。` };
      });
      zwF.push(...pf);
    }
    if (key === '總運') {
      const um = kind === 'decade' ? c.soulIndex : kind === 'year' ? h.decadal.index : kind === 'month' ? h.yearly.index : h.monthly.index;
      const un = { decade: '本命命宮', year: '大限命宮', month: '流年命宮', day: '流月命宮' }[kind];
      zwF.push(...dieGongFactors(c, sc.stem, SCOPE_NAME[kind], um, un));
    }
    if (key === '愛情' || key === '家庭') zwF.push(...liuqinZwFactors(c, key, layers).map((x) => ({ ...x, value: +(x.value * ZW_UNIT).toFixed(2) })));
    if (clashes.length && (key === '總運' || key === '財運')) clashes.forEach((q, qi) => {
      const k = key === '總運' ? SR.quanJi.total : SR.quanJi.wealth; const pat = `${q.layer}${q.jiStar}化忌`;
      for (let i = 0; i < zwF.length; i++) {
        const x = zwF[i];
        if (x.value >= 0 || !x.label.includes(pat) || x.label.includes('權忌交戰')) continue;
                zwF[i] = { ...x, label: `${x.label}（權忌交戰 ×${k}）`, value: +(x.value * k).toFixed(2), why: `${x.why}${q.jiStar}化忌進入${q.quanStar}${stackTag(q.n, '權')}所在的宮位，權忌交戰：有實權、也有是非，凶多半是口舌與摩擦而不是失去，${key}只計 ×${k}，扣掉的一部分改計人際、工作的摩擦。算法：T-15 一般規則。`, plain: `〔權忌交戰〕${q.jiStar}化忌撞上${stackTag(q.n, '權')}：煩在是非、口舌與分潤拉扯，不是沒有錢。` };
      }
    });
    const ni = palaceIndexFrom(mingIdx, CAT_PALACES[key][0][0]);
    const np = c.palaces[ni];
    const top = zwF.slice().sort((a, b) => factorMag(b) - factorMag(a)).slice(0, 3).map((x) => x.label).join('、');
    const summary = `${SCOPE_NAME[kind]}${CAT_PALACES[key][0][0]}落在原局${np.name}（${np.stem}${np.branch}，${np.major.map((s) => s.name).join('、') || '無主星'}）。主要影響：${top || '無明顯引動'}。`;
    rawF[key] = zwF;
    return assembleCat(key, zwF, summary, kind, opt.life);
  });
  // 權忌交戰扣掉的部分改計人際、工作摩擦；煞坐流命移出的部分改計健康
  const pushF = (k: CatKey, f: Factor) => { const i = all.findIndex((x) => x.key === k); if (i < 0) return; rawF[k] = [...rawF[k]!, f]; all[i] = assembleCat(k, rawF[k]!, all[i].summary, kind, opt.life); };
  clashes.forEach((q, qi) => {
    const R0 = clashPts[qi]; if (R0 >= -0.05) return;
    const lbl = `〔權忌交戰〕${q.layer}${q.jiStar}化忌撞${q.quanStar}${stackTag(q.n, '權')}`;
    const why = `${q.layer}${q.jiStar}化忌進入${q.quanStar}${stackTag(q.n, '權')}所在的本命${c.palaces[q.at].name}。總運、財運的扣分減輕（×${SR.quanJi.total}、×${SR.quanJi.wealth}），這顆忌（${R0.toFixed(1)} 點）改以 ×${SR.quanJi.toWork} 計工作、×${SR.quanJi.toPeople} 計人際，寫成口舌、職場政治、合約／分潤的摩擦。算法：T-15 一般規則（src/kb/stackRoute.json quanJi）。`;
    pushF('工作', { label: `${lbl}：職場政治與口舌`, value: +Math.max(-SR.quanJi.workCap, R0 * SR.quanJi.toWork).toFixed(2), why, side: '紫微', plain: '〔權忌交戰〕職場政治、口舌與分潤拉扯多，事情做得好也要應付是非。' });
    pushF('人際', { label: `${lbl}：人際摩擦`, value: +Math.max(-SR.quanJi.peopleCap, R0 * SR.quanJi.toPeople).toFixed(2), why, side: '紫微', plain: '〔權忌交戰〕容易遇到強勢的對手或意見分歧，公事公辦、白紙黑字。' });
  });
  if (shaMoved <= -0.05) pushF('健康', { label: `〔煞坐流命〕${[...new Set(shaNames)].join('、')}坐流年命宮：健康與突發變動`, value: +Math.max(-SR.shaMing.healthCap, shaMoved).toFixed(2), why: `煞星坐流年命宮，主急躁、發炎、外傷、開刀或突如其來的變動；從總運移出 ×${SR.shaMing.toHealth} 改計健康（上限 ${SR.shaMing.healthCap}）。算法：T-15 一般規則（src/kb/stackRoute.json shaMing）。`, side: '紫微', plain: '〔煞坐流命〕這一年容易急躁、發炎或有突發變動，健康要多留意。' });
  if (shaMoved <= -0.05) notes.push(`煞坐流命：${[...new Set(shaNames)].join('、')}在流年命宮，主要應在健康與突發變動，總運只計一部分`);
  applyTotalBlend(all, kind, opt.life);
  const load = loadOf(all, kind, kind === 'year' ? sanfangJiAxis(c, layers, mingIdx) : 0);
  if (notes.length) load.notes = notes;
  // 年運兩軸都高：總運不再被別類拖累，最低 40（吉凶並存不判為衰年）
  if (kind === 'year' && load.kind) {
    const t = all.find((x) => x.key === '總運');
    if (t) {
      const raw = t.ziwei.raw ?? 0; const fin = zwDisplay(Math.max(raw, t.ziwei.rawAdj ?? raw), kind, '總運');
      const sc2 = Math.max(SR.loadFloor.score, fin.score);
      if (sc2 !== t.score) { t.score = sc2; t.ziwei = { ...t.ziwei, score: sc2 }; t.rating = ratingOf(sc2); load.floored = true; t.blendNote = `${t.blendNote ?? ''}這一年吉凶兩軸都高（${load.kind}），總運不再計入別類的拖累，且最低 ${SR.loadFloor.score}：吉凶並存的壓力年，不判為衰年。`; }
    }
  }
  const out = want.map((k) => all.find((x) => x.key === k)!);
  const mp = c.palaces[mingIdx];
  const zwName = SCOPE_NAME[kind];
  return { kind, title, range, mingIndex: mingIdx, stem: sc.stem, branch: sc.branch, gz: sc.stem + sc.branch, dominant: (mp.major.length ? mp.major : c.palaces[opposite(mingIdx)].major).map((s) => s.name), cats: out, horoDate: date, weight: 1, zwLabel: `紫微${zwName} ${sc.stem}${sc.branch}`, load };
}

export function dominantText(r: FortuneResult) {
  const d = r.dominant.map((n) => `${n}（${STARS[n]?.keywords.slice(0, 3).join('、')}）`).join('、');
  if (r.kind === 'decade') {
    const bits = [r.zwLabel, r.bzLabel].filter(Boolean).join('；');
    return bits ? `${bits}。` : `${SCOPE_NAME[r.kind]}命宮在${BRANCHES[(r.mingIndex + 2) % 12]}，由${d || '借對宮星'}主導。`;
  }
  return `${SCOPE_NAME[r.kind]}命宮在${BRANCHES[(r.mingIndex + 2) % 12]}，由${d || '借對宮星'}主導。`;
}
const ymd = (s: any) => `${s.getYear()}-${s.getMonth()}-${s.getDay()}`;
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
