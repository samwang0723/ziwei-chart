/**
 * 運勢評分（只看三合派紫微，可追溯）——畫面與報告用的組裝層。
 * ---------------------------------------------------------
 * 計分本身在 src/lib/engine/（七個階段，見 docs/algorithm/README.md）：
 *   ① 四化落點 → ② 宮位底盤 → ③ 四化力度（唯一的化忌減傷）→ ④ 分派到各類別 → ⑤ 吉凶雙軸 → ⑥ 合成 → ⑦ 顯示分。
 * 全部係數在 src/kb/engine.json。這個檔只負責：把因子組成 CatResult（能量標籤、白話）、總運外溢、
 * 十年＝大限結構與各年（扣掉大限層）的合成，以及標題、日期等展示資料。
 * 八字命盤、大運干支與稱骨只作展示，不計入運勢分數。
 */

import type { ZChart } from './ziwei';
import { opposite, palaceIndexFrom } from './ziwei';
import { BRANCHES } from './consts';
import type { BaZi } from './bazi';
import { STARS } from '../kb/stars';
import type { Cite } from './analysis/types';
import { plainFromFactors, type PlainTalk } from './plain';
import { HEALTH_DISCLAIMER, type LifeContext } from './life';
export { HEALTH_DISCLAIMER };
/** 家庭（六親）分數的提醒 */

export const FAMILY_NOTE = '家庭把田宅（家宅）和父母、子女、兄弟（六親）放在一起看（依《紫微斗數全書》）。這是宮位與星曜的提醒，不是對家人的預測。';
import { ZW_UNIT, factorMag } from './factorMag';
export { ZW_UNIT, factorMag };
import L from 'lunar-javascript';
import { energyClass, balanceSentence, catReads, pickAreas, toilNote, catVolatility, makeBreakdown, periodGroups, decadeGroups, withSpill, type Breakdown, type EnergyTone } from './engine/explain';
import { pickFestivalFrom, toTw } from './zhTw';
import {
  scorePeriod, CFG, CAT_PALACES as CP, SPILL_CATS, SCOPE_NAME, rawOf, layerPart, spillTerms, decadeRaw, loadLabel, loadThreshold, clampValue, scoreMid,
  zwDisplay as zwD, statOf as statOfE, SCORE_SCALE as SS, LOAD_CATS as LC, palaceBaseItems as pbi,
  type CatKey as CK, type Factor as EF, type LoadInfo as LI, type LayerName,
} from './engine';
import { wdFrame, wdCatScore, wdExplain, type WdFrame, type WdResult } from './engine/windada';
const { Solar, Lunar } = L as any;

export type CatKey = CK;
export type LoadInfo = LI;
export const CAT_PALACES: Record<CatKey, [string, number][]> = CP;
export const CORE_CATS: CatKey[] = ['工作', '財運', '愛情', '健康'];
export const MAIN_CATS: CatKey[] = ['總運', '工作', '財運', '愛情', '健康', '家庭'];
export type ScopeKind = 'day' | 'month' | 'year' | 'decade';
export interface Factor extends EF {}
export interface SideScore { score: number; pos: number; neg: number; net?: number; factors: Factor[]; /** 規則層原始分（紫微為點數、八字為能量單位），十年與總運混合前的值 */ raw?: number; /** 總運加上別類外溢後的原始分 */ rawAdj?: number; /** 其中屬於上一層運限（年運的大限層）的點數，十年合成時扣掉 */ rawUpper?: number; /** 吉指數、凶指數（0–1，內部用） */ gIdx?: number; xIdx?: number; }
export interface CatResult {
  key: CatKey; score: number; pos: number; neg: number; label: string; tone: 'pos' | 'neg' | 'mix';
  rating: string; factors: Factor[]; energyWhy?: string; summary: string; plain: PlainTalk;
  ziwei: SideScore; weight: number; blendNote?: string;
  /** ⑧ 分數拆解：各組小計 × 權重加起來就是規則分，再換成顯示分 */
  breakdown?: Breakdown;
  /** 取代「正／負」數字的白話句（好壞比，不含底盤） */
  balance?: string;
  /** 這一類讀哪些運限宮位（取自 engine.json cats） */
  reads?: string;
  /** 雙忌疊在這個領域、分數仍為正 → 操勞・勞而有獲 */
  toil?: { tag: string; text: string };
  /** Windada 算法的分數來源（分數＝這裡的 score） */
  wd?: WdDetail;
  /** 單領域吉凶並強（大破大立／劇變・轉機並見／劇變・吉凶拉扯） */
  volatility?: { tag: string; text: string };
}
export interface WdPart { palace: string; branch: string; weight: number; r: WdResult }
export interface WdDetail { score: number; text: string; parts: WdPart[]; /** 十年跨兩個大限時，各大限的分數與年數 */ spans?: { label: string; score: number; years: number }[] }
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
export const SCORE_FLOOR = 20;
export const SCORE_CEIL = 98;
/** 同向因子堆疊時的飽和上限（與單一因子上限相同），供 softenStack 使用。 */
export const STACK_CAP = FACTOR_CAP;
/** 總運：命宮題材的能量標籤占 75%，別類最強一項占 25%。 */
export const TOTAL_PALACE_W = 0.75;
/** 會外溢到總運的五類（固定集合，結果不因畫面要求哪些類別而變）。 */
export const TOTAL_X_CATS: CatKey[] = SPILL_CATS;

export type CalSide = 'ziwei';
/** 顯示分換算（見 engine/scale.ts）：正向 50＋50·tanh、負向 50＋(50−floor)·tanh，限制在 20–98。 */
export const SCORE_SCALE = SS;
export const LOAD_CATS: CatKey[] = LC;
export const zwDisplay = zwD;
const statOf = statOfE;
const FALLBACK: [number, number] = [0, 40];
const clampDisp = (v: number) => Math.max(SCORE_FLOOR, Math.min(SCORE_CEIL, Math.round(v)));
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

const huaW = (h: string) => CFG.hua.points[h] ?? 0;

export { energyMagLabel, energyRatio, energyClass, isDefiniteJi, isDefiniteLu, balanceSentence, totalGapNote } from './engine/explain';
export type { EnergyTone, EnergyLevel, EnergyClass, Breakdown, BreakdownGroup, BreakdownRow } from './engine/explain';

export function energyLabel(pos: number, neg: number, score?: number, factors: Factor[] = []): { label: string; tone: EnergyTone; why?: string } {
  const c = energyClass(pos, neg, score, factors);
  return { label: c.label, tone: c.tone, why: c.why };
}

/** 柱高跟校正分走，分數越高柱越長。 */
export function energyHeight(pos: number, neg: number, _tone: EnergyTone = 'mix', score?: number, factors: Factor[] = []): number {
  return energyClass(pos, neg, score, factors).height;
}

export const ratingOf = (s: number) => (s >= 82 ? '極佳' : s >= 72 ? '良好' : s >= 64 ? '尚可' : s >= 52 ? '平穩' : s >= 42 ? '欠佳' : '低迷');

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
  const mid = scoreMid();
  const bzZ = Math.tanh((raw - m) / s);
  const bzSpan = bzZ >= 0 ? 100 - mid : mid - SCORE_FLOOR;
  const score = Math.max(SCORE_FLOOR, Math.min(SCORE_CEIL, Math.round(mid + bzSpan * bzZ)));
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

/** 單一宮位的星曜底盤（見 engine/palaceBase.ts）。 */
export const palaceBaseItems = pbi;

const UPPER_LAYER: Record<ScopeKind, LayerName | null> = { decade: null, year: '大限', month: '流年', day: '流月' };
function assembleCat(key: CatKey, zwF: Factor[], summary: string, kind: ScopeKind, life?: LifeContext): CatResult {
  const ziwei = scoreFromFactors(zwF, { kind, cat: key, side: 'ziwei' });
  const up = UPPER_LAYER[kind]; if (up) ziwei.rawUpper = +layerPart(ziwei.factors, up).toFixed(3);
  const fin = zwDisplay(ziwei.raw!, kind, key, key === '總運' ? '總運pre' : undefined);
  ziwei.score = fin.score;
  const score = fin.score;
  const factors = ziwei.factors;
  const el = energyLabel(ziwei.pos, ziwei.neg, score, factors);
  const plain = plainFromFactors(factors, key, { rating: ratingOf(score), life });
  const breakdown = makeBreakdown(periodGroups(factors, kind), kind, key, key === '總運' ? '總運pre' : undefined);
  return { key, score, pos: ziwei.pos, neg: ziwei.neg, label: el.label, tone: el.tone, rating: ratingOf(score), factors, energyWhy: el.why, summary, plain, ziwei, weight: 1, breakdown, balance: balanceSentence(ziwei.pos, ziwei.neg), reads: catReads(key), toil: toilNote(factors, score), volatility: catVolatility(ziwei.pos, ziwei.neg, score) };
}

/**
 * 總運外溢（對稱）：總運原始分 += k·sd(總運pre)·[最好一類的 w·z⁺ + 最差一類的 w·z⁻]（engine/compose.ts spillTerms）。
 * 取代舊的「只扣不加」拖累、吉凶平衡下限與年運 40 分下限。
 */
function applySpill(cats: CatResult[], kind: ScopeKind, life?: LifeContext) {
  const t = cats.find((c) => c.key === '總運');
  const others = cats.filter((c) => TOTAL_X_CATS.includes(c.key));
  if (!t || others.length < TOTAL_X_CATS.length) return;
  const sp = spillTerms(others.map((o) => ({ cat: o.key, raw: o.ziwei.raw ?? 0 })), kind);
  const aZ = (t.ziwei.raw ?? 0) + sp.delta;
  const fin = zwDisplay(aZ, kind, '總運');
  const pos = TOTAL_PALACE_W * t.ziwei.pos + (1 - TOTAL_PALACE_W) * Math.max(...others.map((p) => p.ziwei.pos));
  const neg = TOTAL_PALACE_W * t.ziwei.neg + (1 - TOTAL_PALACE_W) * Math.max(...others.map((p) => p.ziwei.neg));
  t.ziwei = { ...t.ziwei, score: fin.score, rawAdj: +aZ.toFixed(3), net: +(pos - neg).toFixed(2) };
  t.score = fin.score;
  t.rating = ratingOf(fin.score);
  const W = CFG.spill.weights;
  const bits = [sp.up ? `${sp.up.cat}最強（往上帶）` : '', sp.down ? `${sp.down.cat}最弱（往下拉）` : ''].filter(Boolean).join('、');
  t.blendNote = `總運以命宮題材為主，再把工作、財運、愛情、健康、家庭裡最強的一類往上帶、最弱的一類往下拉，兩邊用同一個係數（${CFG.spill.k}）；健康、家庭 ×${W.健康}、愛情 ×${W.愛情}。${bits ? `這一期：${bits}。` : ''}`;
  t.plain = plainFromFactors(t.factors, '總運', { rating: t.rating, life });
  const el = energyLabel(t.pos, t.neg, t.score, t.factors);
  t.label = el.label; t.tone = el.tone; t.energyWhy = el.why;
  t.toil = toilNote(t.factors, t.score);
  t.volatility = catVolatility(t.pos, t.neg, t.score);
  if (t.breakdown) t.breakdown = withSpill(t.breakdown, sp.delta, kind, sp.up && { cat: sp.up.cat, z: sp.up.z }, sp.down && { cat: sp.down.cat, z: sp.down.z });
}

function neededCats(cats: CatKey[]): CatKey[] {
  if (!cats.includes('總運')) return cats;
  const extra = TOTAL_X_CATS.filter((k) => !cats.includes(k));
  return extra.length ? [...cats, ...extra] : cats;
}

/**
 * 紫微分數改用 Windada 算法（engine/windada.ts）：把顯示分換成 Windada 指數，
 * 原本的四化、星曜因子保留作「命理依據」說明，不再決定分數。
 */
function wdDetailOf(c: ZChart, f: WdFrame, key: CatKey, kind: ScopeKind): WdDetail {
  const w = wdCatScore(f, key);
  const parts = w.parts.map((p) => ({ palace: p.palace, branch: c.palaces[p.r.center].branch, weight: p.weight, r: p.r }));
  const head = key === '總運' ? '' : `看${SCOPE_NAME[kind]}${parts.map((p) => `${p.palace}（${p.branch}）`).join('、')}${parts.length > 1 ? '，依權重平均' : ''}。`;
  const text = parts.length === 1 ? `${head}${wdExplain(parts[0].r, kind)}` : `${head}${parts.map((p) => `${p.palace} ${p.r.score}（×${p.weight}）`).join('、')}，加權平均＝${w.score}。`;
  return { score: w.score, text, parts };
}
function applyWd(t: CatResult, wd: WdDetail, life?: LifeContext) {
  const score = Math.max(0, Math.min(100, wd.score));
  t.score = score;
  t.ziwei = { ...t.ziwei, score };
  t.rating = ratingOf(score);
  t.wd = wd;
  t.blendNote = wd.text;
  t.plain = plainFromFactors(t.factors, t.key, { rating: t.rating, life });
  const el = energyLabel(t.pos, t.neg, score, t.factors);
  t.label = el.label; t.tone = el.tone; t.energyWhy = el.why;
  t.toil = toilNote(t.factors, score);
  t.volatility = catVolatility(t.pos, t.neg, score);
}
function applyWdPeriod(c: ZChart, cats: CatResult[], kind: ScopeKind, date: string, decadeIndex: number | undefined, life?: LifeContext) {
  const f = wdFrame(c, kind, date, kind === 'decade' ? decadeIndex : undefined);
  for (const t of cats) applyWd(t, wdDetailOf(c, f, t.key, kind), life);
}
/** 十年範圍：各大限的 Windada 大限指數，依範圍內年數加權 */
function applyWdSpan(c: ZChart, cats: CatResult[], startYear: number, endYear: number, life?: LifeContext) {
  const dals = ziweiDecades(c).map((d) => ({ d, n: Math.max(0, Math.min(d.endYear, endYear) - Math.max(d.startYear, startYear) + 1) })).filter((x) => x.n > 0);
  if (!dals.length) return;
  const frames = dals.map((x) => ({ ...x, f: wdFrame(c, 'decade', `${Math.max(x.d.startYear, startYear) + 1}-7-1`, x.d.index) }));
  for (const t of cats) {
    const per = frames.map((x) => ({ x, w: wdDetailOf(c, x.f, t.key, 'decade') }));
    if (per.length === 1) { applyWd(t, per[0].w, life); continue; }
    const N = per.reduce((a, p) => a + p.x.n, 0);
    const score = Math.floor(per.reduce((a, p) => a + p.w.score * p.x.n, 0) / N);
    const spans = per.map((p) => ({ label: `${p.x.d.gz}大限（${p.x.d.ages[0]}–${p.x.d.ages[1]}歲）`, score: p.w.score, years: p.x.n }));
    const text = `這段期間跨 ${per.length} 個大限，依年數加權：${spans.map((s) => `${s.label} ${s.score}×${s.years}年`).join('、')}＝${score}。${per.map((p) => p.w.text).join(' ')}`;
    applyWd(t, { score, text, parts: per[0].w.parts, spans }, life);
  }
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

/** 十年：大限結構占 structW，十年內各年（扣掉各年已含的大限層點數）平均占其餘；大限四化只算一次（engine/compose.ts decadeRaw）。 */
export const SPAN_STRUCT_W = CFG.decade.structW;
type StructPart = { cat: CatResult; n: number };
function avgCat(key: CatKey, list: CatResult[], yrs?: number[], life?: LifeContext, structs: StructPart[] = []): CatResult {
  const n = list.length || 1;
  const mean = (f: (x: CatResult) => number) => list.reduce((a, x) => a + f(x), 0) / n;
  const sN = structs.reduce((a, s) => a + s.n, 0);
  const sMean = (f: (x: CatResult) => number) => (sN ? structs.reduce((a, s) => a + f(s.cat) * s.n, 0) / sN : 0);
  const rZ = decadeRaw(sN ? sMean((x) => x.ziwei.raw ?? 0) : null, list.map((x) => (x.ziwei.raw ?? 0) - (sN ? x.ziwei.rawUpper ?? 0 : 0)));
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
  const summary = `這段期間共 ${n} 年。分數一半看大限本身（四化入宮、底盤與格局），一半看各年流年的吉凶（大限四化只在前一半算一次）。主要影響：${allFactors.slice(0, 3).map((x) => x.label).join('、') || '各年流年起伏'}。`;
  const ziwei: SideScore = { score: zwS, pos: zp, neg: zn, factors: allFactors, raw: +rZ.toFixed(3) };
  const sp = sN ? structs.reduce((a, s) => a + s.cat.pos * s.n, 0) / sN : pos;
  const sn = sN ? structs.reduce((a, s) => a + s.cat.neg * s.n, 0) / sN : neg;
  const el = energyLabel(sp, sn, score, sN ? structF : factors);
  const plain = plainFromFactors(allFactors, key, { rating: ratingOf(score), life });
  const blendNote = key === '總運' ? `十年分＝大限結構 ${Math.round(SPAN_STRUCT_W * 100)}%＋各年流年吉凶 ${Math.round((1 - SPAN_STRUCT_W) * 100)}%（各年已含的大限四化扣掉，不重複計）。` : undefined;
  const breakdown = makeBreakdown(decadeGroups(structs.map((s) => ({ factors: s.cat.factors, n: s.n })), list.map((x, i) => ({ year: yrs?.[i] ?? i, value: (x.ziwei.raw ?? 0) - (sN ? x.ziwei.rawUpper ?? 0 : 0) }))), 'decade', key, key === '總運' ? '總運pre' : undefined);
  // 逐年那一組附上各年主要因子（只作說明，點數已含在各年分數裡）
  const yg = breakdown.groups.find((g) => g.key === '逐年'); if (yg) yg.highlights = factors.slice(0, 12);
  const bp = sN ? sp : pos, bn = sN ? sn : neg;
  return { key, score, pos: sN ? +sp.toFixed(2) : pos, neg: sN ? +sn.toFixed(2) : neg, label: el.label, tone: el.tone, rating: ratingOf(score), factors: allFactors, energyWhy: el.why, summary, plain, ziwei, weight: 1, blendNote, breakdown, balance: balanceSentence(bp, bn), reads: catReads(key), volatility: catVolatility(bp, bn, score) };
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
    applySpill(list, 'decade', life);
    if (t && note) t.blendNote = `${note}${t.blendNote ? ' ' + t.blendNote : ''}`;
    return cats.map((k) => list.find((x) => x.key === k)!);
  };
  const fullList = keys.map((k) => avgCat(k, yearly.map((r) => r.cats.find((x) => x.key === k)!), years, life, structsFor(k, years)));
  const out = finish(fullList);
  applyWdSpan(c, fullList, startYear, endYear, life);
  const load = spanLoad(groups, fullList);
  const mid = yearly[Math.floor(yearly.length / 2)] ?? yearly[0];
  const segs = attachSegments ? intersectedPeriods(c, bz).filter((s) => s.endYear >= startYear && s.startYear <= endYear) : [];
  const segments = segs.length > 1 ? segs.map((span) => {
    const y0 = Math.max(span.startYear, startYear), y1 = Math.min(span.endYear, endYear);
    const part = yearly.filter((r, i) => years[i] >= y0 && years[i] <= y1);
    const partYears = years.filter((y) => y >= y0 && y <= y1);
    const segCats = finish(keys.map((k) => avgCat(k, part.map((r) => r.cats.find((x) => x.key === k)!), partYears, life, structsFor(k, partYears))));
    applyWdSpan(c, segCats, y0, y1, life);
    return { span: { ...span, startYear: y0, endYear: y1 }, cats: segCats };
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

const ALL_ANCHOR_CATS: CatKey[] = ['總運', '工作', '財運', '愛情', '健康', '家庭', '人際', '出行', '父母', '子女'];
const PARENT_RAW_CACHE = new WeakMap<ZChart, Map<string, Partial<Record<CatKey, number>>>>();

function parentRawsFor(c: ZChart, bz: BaZi, kind: 'month' | 'day', date: string, opt: FortuneOpt): { raws: Partial<Record<CatKey, number>>; pKind: 'year' | 'month'; tag: string } {
  let map = PARENT_RAW_CACHE.get(c);
  if (!map) { map = new Map(); PARENT_RAW_CACHE.set(c, map); }
  if (kind === 'month') {
    const py = opt.year ?? Solar.fromYmd(...(date.split('-').map(Number) as [number, number, number])).getLunar().getYear();
    const k = `Y|${py}`;
    let raws = map.get(k);
    if (!raws) {
      const pr = fortune(c, bz, 'year', { year: py }, ALL_ANCHOR_CATS);
      raws = {};
      for (const x of pr.cats) raws[x.key] = x.key === '總運' ? (x.ziwei.rawAdj ?? x.ziwei.raw ?? 0) : (x.ziwei.raw ?? 0);
      map.set(k, raws);
    }
    return { raws, pKind: 'year', tag: `${py}年` };
  }
  const [yy, mm, dd] = date.split('-').map(Number);
  const lun = Solar.fromYmd(yy, mm, dd).getLunar();
  const py = lun.getYear(), pm = Math.abs(lun.getMonth());
  const k = `M|${py}|${pm}`;
  let raws = map.get(k);
  if (!raws) {
    const pr = fortune(c, bz, 'month', { year: py, lunarMonth: pm }, ALL_ANCHOR_CATS);
    raws = {};
    for (const x of pr.cats) raws[x.key] = x.key === '總運' ? (x.ziwei.rawAdj ?? x.ziwei.raw ?? 0) : (x.ziwei.raw ?? 0);
    map.set(k, raws);
  }
  const mName = toTw(Lunar.fromYmd(py, pm, 1).getMonthInChinese());
  return { raws, pKind: 'month', tag: `農曆${mName}月` };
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
  const want = cats;
  const compute = neededCats(cats);
  const S = scorePeriod(c, kind, date, compute);
  const anchorW = (kind === 'month' || kind === 'day') ? (CFG.scale.parentAnchor?.[kind] ?? 0) : 0;
  const parent = anchorW > 0 && (kind === 'month' || kind === 'day') ? parentRawsFor(c, bz, kind, date, opt) : null;
  const fr = S.frame; const mingIdx = fr.mingIdx; const sc = { day: fr.h.daily, month: fr.h.monthly, year: fr.h.yearly, decade: fr.h.decadal }[kind];
  const all: CatResult[] = compute.map((key) => {
    const baseZwF = (S.byCat[key] ?? []) as Factor[];
    let zwF = baseZwF;
    if (parent && anchorW > 0) {
      const pRaw = parent.raws[key];
      if (pRaw != null) {
        const [muP] = statOfE(parent.pKind, key);
        const diff = pRaw - muP;
        const delta = clampValue(+(anchorW * diff).toFixed(2));
        if (Math.abs(delta) >= 0.05) {
          const isM = kind === 'month';
          zwF = [...baseZwF, {
            label: `${isM ? '〔流年基底〕' : '〔流月基底〕'}${parent.tag}${key}`,
            value: delta,
            why: `${isM ? '流年' : '流月'}大氣候錨定：${parent.tag}${key}規則分偏離同層級均值 ${diff >= 0 ? '+' : ''}${diff.toFixed(1)} 點，依係數 ×${anchorW} 帶入底盤，避免跨奇偶宮單期劇烈震盪。`,
            layer: isM ? '流年' : '流月',
            base: true,
            src: `${isM ? '流年基底' : '流月基底'}|${key}`,
          }];
        }
      }
    }
    const np = c.palaces[palaceIndexFrom(mingIdx, CAT_PALACES[key][0][0])];
    const top = zwF.slice().sort((a, b) => factorMag(b) - factorMag(a)).slice(0, 3).map((x) => x.label).join('、');
    const summary = `${SCOPE_NAME[kind]}${CAT_PALACES[key][0][0]}落在原局${np.name}（${np.stem}${np.branch}，${np.major.map((s) => s.name).join('、') || '無主星'}）。主要影響：${top || '無明顯引動'}。`;
    return assembleCat(key, zwF, summary, kind, opt.life);
  });
  applySpill(all, kind, opt.life);
  applyWdPeriod(c, all, kind, date, opt.decadeIndex, opt.life);
  const load = withTops(loadLabel(S.axes.g, S.axes.x, loadThreshold(kind)), all);
  if (S.notes.length) load.notes = S.notes;
  const out = want.map((k) => all.find((x) => x.key === k)!);
  const mp = c.palaces[mingIdx];
  const zwName = SCOPE_NAME[kind];
  return { kind, title, range, mingIndex: mingIdx, stem: sc.stem, branch: sc.branch, gz: sc.stem + sc.branch, dominant: (mp.major.length ? mp.major : c.palaces[opposite(mingIdx)].major).map((s) => s.name), cats: out, horoDate: date, weight: 1, zwLabel: `紫微${zwName} ${sc.stem}${sc.branch}`, load };
}

/** 吉量、凶量最大的類別（說明用） */
function withTops(info: LoadInfo, list: CatResult[]): LoadInfo {
  const sub = list.filter((x) => TOTAL_X_CATS.includes(x.key));
  const { good, risk } = pickAreas(sub);
  info.good = good; info.risk = risk;
  return info;
}
/** 十年的雙軸：各大限結構的雙軸，依年數加權 */
function spanLoad(groups: { years: number[]; res: FortuneResult }[], list: CatResult[]): LoadInfo {
  const n = groups.reduce((a, g) => a + g.years.length, 0) || 1;
  const g = groups.reduce((a, x) => a + (x.res.load?.g ?? 0) * x.years.length, 0) / n;
  const x = groups.reduce((a, y) => a + (y.res.load?.x ?? 0) * y.years.length, 0) / n;
  return withTops(loadLabel(g, x, loadThreshold('decade')), list);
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
