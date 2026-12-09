/**
 * ⑧ 說明層（不改分數）：
 *   - 起伏標籤：被引動的吉凶量（不含底盤）有多大 → 起伏小／中／大；方向看顏色規則 → 偏吉／偏凶／略偏吉／略偏凶／吉凶參半。
 *   - 好壞比白話句：取代舊的「正 +x　負 −y」（那是另一種換算過的量，跟因子點數不同尺度）。
 *   - 分數拆解：把因子分組（本期／上一層／生年／底盤；十年為 十年結構／底盤／逐年），各組小計加起來就是規則分，
 *     再寫出規則分怎麼換成顯示分。
 */
import { CFG } from './config';
import type { Factor, LayerName, ScopeKind } from './types';
import { clampValue } from './compose';
import { statOf, scopeKappaOf, scoreMid } from './scale';
import type { CatKey } from './config';

const E = CFG.energy;
const r1 = (x: number) => Math.round(x * 10) / 10;
const zf = (z: number) => `${z < 0 ? '−' : ''}${Math.abs(z).toFixed(2)}`;
const sgn = (x: number) => `${x >= 0 ? '+' : '−'}${Math.abs(r1(x)).toFixed(1)}`;

// ── 起伏標籤 ─────────────────────────────────────────────
export type EnergyTone = 'pos' | 'neg' | 'mix';
export type EnergyLevel = '大' | '中' | '小';
export interface EnergyClass {
  tone: EnergyTone; level: EnergyLevel; direction: string; ratio: string; label: string; height: number; why?: string;
  definiteJi: Factor[]; definiteLu: Factor[];
}
/** 顯示用好壞比，例如 7:3、5:5。 */
export function energyRatio(pos: number, neg: number): string {
  const tot = pos + neg; if (tot <= 0) return '5:5';
  const p = Math.round((pos / tot) * 10); return `${p}:${10 - p}`;
}
export function energyLevel(mass: number): EnergyLevel { return mass >= E.bigMass ? '大' : mass >= E.midMass ? '中' : '小'; }
/** 舊名稱保留給呼叫端：回傳「起伏大／中／小」 */
export function energyMagLabel(mass: number): string { return `起伏${energyLevel(mass)}`; }

const PULSE = /^(?:流日|流年|大運|生年)/;
const MONTHLY_AFFLICTION = /^(?:流月)/;
/** 確定的忌：當期化忌沖（或標偏波動的化忌）、流羊陀、或兩種以上煞星的明顯扣分 */
export function isDefiniteJi(f: Factor): boolean {
  const blob = `${f.label}${f.plain ?? ''}${f.why ?? ''}`;
  const pulseOrMonth = PULSE.test(f.label) || MONTHLY_AFFLICTION.test(f.label);
  if (pulseOrMonth && (/化忌沖/.test(f.label) || (/化忌/.test(f.label) && /偏波動/.test(blob)))) return true;
  if (/(?:^|日|月)[羊陀]/.test(f.label) && f.value <= -0.7) return true;
  const shaHits = blob.match(/擎羊|陀羅|火星|鈴星|地空|地劫/g) ?? [];
  if (new Set(shaHits).size >= 2 && f.value <= -0.8) return true;
  return false;
}
/** 確定的喜：當期（流日／流年／生年）化祿權科入或照 */
export function isDefiniteLu(f: Factor): boolean {
  if (/化忌/.test(f.label) || !PULSE.test(f.label)) return false;
  return /化[祿權科](?:入|照)/.test(f.label) && f.value > 0;
}
/**
 * 顏色：好壞比低於 5:5 且有確定的忌 → 青（偏凶）；高於 5:5 且有確定的喜 → 紅（偏吉）；紅需分數 ≥ redMinScore、青需 ≤ tealMaxScore。
 * 其餘為黃，方向依好壞比寫「略偏吉／略偏凶／吉凶參半」。起伏大小看被引動的吉凶量（不含底盤）。
 */
export function energyClass(pos: number, neg: number, score?: number, factors: Factor[] = []): EnergyClass {
  const tot = pos + neg; const ratio = energyRatio(pos, neg);
  const pShare = tot <= 0 ? 5 : Math.round((pos / tot) * 10);
  const definiteJi = factors.filter(isDefiniteJi); const definiteLu = factors.filter(isDefiniteLu);
  let tone: EnergyTone = 'mix'; let why: string | undefined;
  if (pShare < 5 && definiteJi.length) { tone = 'neg'; why = `偏凶：${definiteJi[0].label}`; }
  else if (pShare > 5 && definiteLu.length) { tone = 'pos'; why = `偏吉：${definiteLu[0].label}`; }
  if (score != null && ((tone === 'pos' && score < E.redMinScore) || (tone === 'neg' && score > E.tealMaxScore))) { tone = 'mix'; why = undefined; }
  const mass = tone === 'pos' ? pos : tone === 'neg' ? neg : Math.max(pos, neg, tot / 2);
  let level = energyLevel(mass);
  if (tone !== 'mix' && level === '小') level = '中';
  const direction = tone === 'pos' ? '偏吉' : tone === 'neg' ? '偏凶' : pShare >= 6 ? '略偏吉' : pShare <= 4 ? '略偏凶' : '吉凶參半';
  const label = `起伏${level}・${direction}`;
  const s = Math.max(0, Math.min(100, score ?? (tone === 'pos' ? 70 : tone === 'neg' ? 30 : 50)));
  return { tone, level, direction, ratio, label, height: Math.max(8, Math.min(100, Math.round(s))), why, definiteJi, definiteLu };
}

/** 取代「正 +x　負 −y」的白話句 */
export function balanceSentence(pos: number, neg: number): string {
  const tot = pos + neg;
  if (tot < E.quietMass) return '這段期間被引動的好事、壞事都不多（不含底盤）。';
  const ratio = energyRatio(pos, neg); const p = Number(ratio.split(':')[0]);
  if (p === 5) return `這段期間被引動的好事和壞事差不多，好壞比約 ${ratio}（不含底盤）。`;
  return `這段期間被引動的${p > 5 ? '好事' : '壞事'}較多，好壞比約 ${ratio}（不含底盤）。`;
}

// ── 看哪些宮、助力與風險、操勞標籤（都只讀分數與因子，不改分數） ───────────────────
/** 類別讀哪些運限宮位，例如「看：父母、子女、兄弟（×0.5）、田宅（×0.5）」（取自 engine.json cats） */
export function catReads(cat: CatKey): string {
  const ps = CFG.cats[cat] ?? [];
  return `看：${ps.map(([n, w]) => (w >= 1 ? n : `${n}（×${w}）`)).join('、')}`;
}
/**
 * 助力與風險：依顯示分挑，與卡片分數同一把尺。
 * 助力 = 分數 ≥ redMinScore 的類別（高到低取前 areaTop 個）；風險 = 分數 ≤ tealMaxScore 的類別（低到高取前 areaTop 個）。
 * 不看吉量、凶量的總和，所以不會出現「助力在 41 分的家庭」。
 */
export function pickAreas<T extends { key: string; score: number }>(list: T[]): { good: string[]; risk: string[] } {
  const good = list.filter((x) => x.score >= E.redMinScore).sort((a, b) => b.score - a.score).slice(0, E.areaTop).map((x) => x.key);
  const risk = list.filter((x) => x.score <= E.tealMaxScore).sort((a, b) => a.score - b.score).slice(0, E.areaTop).map((x) => x.key);
  return { good, risk };
}
/**
 * 操勞標籤：這個類別讀到的宮位上，運限化忌疊忌（雙忌、三忌）直接落入或對沖，但整體分數仍 ≥ toilMinScore（淨值為正）
 * → 「操勞・勞而有獲」；分數更低就不加（那已經是壞事，不必再柔化）。
 */
export function toilNote(factors: Factor[], score: number): { tag: string; text: string } | undefined {
  if (score < E.toilMinScore) return undefined;
  const seen = new Map<string, NonNullable<Factor['stackJi']>>();
  for (const f of factors) if (f.stackJi && !f.noRaw) seen.set(`${f.stackJi.star}|${f.stackJi.at}`, f.stackJi);
  const hits = [...seen.values()]; if (!hits.length) return undefined;
  const n = Math.max(...hits.map((h) => h.n));
  const where = hits.map((h) => `${h.star}化忌（${h.at}）`).join('、');
  return { tag: '操勞・勞而有獲', text: `${n >= 3 ? '三忌' : '雙忌'}疊在這個領域：${where}。要多費心、壓力來自自我要求與放不下，但吉的部分更多（分數 ${score}），屬於勞而有獲，不是壞運。` };
}
/**
 * 單領域雙軸「劇變／大破大立」標籤：當同一領域被引動的吉量（pos）與凶量（neg）同時超過門檻，
 * 代表吉凶強碰、變動幅度大（避免淨值相抵時誤以為「平穩無事」）。
 */
export function catVolatility(pos: number, neg: number, score: number): { tag: string; text: string } | undefined {
  if (pos < E.volMinPos || neg < E.volMinNeg) return undefined;
  if (score >= E.redMinScore) return { tag: '大破大立', text: `這個領域同時出現強吉化與強衝擊（吉量 ${r1(pos)}、凶量 ${r1(neg)}，不含底盤），屬於大破大立、邊扛壓力邊突破的時期，先守底線再把握機會。` };
  if (score <= E.tealMaxScore) return { tag: '劇變・轉機並見', text: `這個領域承受強烈衝擊的同時也有明顯助力（吉量 ${r1(pos)}、凶量 ${r1(neg)}，不含底盤），壓力雖大但轉機往往在同一段時間出現，別忽略新的出路。` };
  return { tag: '劇變・吉凶拉扯', text: `這個領域分數看似平穩（${score} 分），實際上是強吉化與強衝擊互相抵銷（吉量 ${r1(pos)}、凶量 ${r1(neg)}，不含底盤），變動幅度大，不宜當作平靜無事。` };
}

/**
 * 總運（命宮主軸）與其餘主類別平均落差達門檻時的白話拆解，避免誤以為總運是各分項平均。
 * 不改動任何分數；只做說明層解讀。
 */
export function totalGapNote(
  cats: { key: string; score: number }[],
  opt: { unit?: string; labelOf?: (key: string) => string; minGap?: number } = {},
): string | undefined {
  const total = cats.find((c) => c.key === '總運');
  const subs = cats.filter((c) => c.key !== '總運');
  if (!total || subs.length < 2) return undefined;
  const avg = Math.round(subs.reduce((a, x) => a + x.score, 0) / subs.length);
  const diff = total.score - avg;
  const minGap = opt.minGap ?? 15;
  if (Math.abs(diff) < minGap) return undefined;
  const unit = opt.unit ?? '這段期間';
  const nameOf = opt.labelOf ?? ((k: string) => k);
  if (diff <= -minGap) {
    const highs = subs.filter((x) => x.score >= E.redMinScore).sort((a, b) => b.score - a.score).slice(0, 3);
    const highTxt = highs.length
      ? `${highs.map((x) => `${nameOf(x.key)}（${x.score}）`).join('、')}等外在領域仍屬平穩偏佳`
      : `各分項平均仍有 ${avg} 分`;
    return `${unit}總運（命宮主軸 ${total.score} 分）明顯低於各分項平均（${avg} 分）：主要反映當期命宮承壓、內耗或奔波較重，但${highTxt}，屬於本人扛壓較辛苦、並非全面走低。`;
  }
  const lows = subs.filter((x) => x.score <= E.tealMaxScore).sort((a, b) => a.score - b.score).slice(0, 3);
  const lowTxt = lows.length
    ? `${lows.map((x) => `${nameOf(x.key)}（${x.score}）`).join('、')}仍有明顯短板需要分神照顧`
    : `各分項平均（${avg} 分）相對平淡`;
  return `${unit}總運（命宮主軸 ${total.score} 分）明顯高於各分項平均（${avg} 分）：代表你本人的氣勢、主導力與推進能量較強，但${lowTxt}，不宜只看總運而忽略單一領域的風險。`;
}

// ── 分數拆解 ─────────────────────────────────────────────
export interface BreakdownRow { label: string; value: number; factor?: Factor; years?: number[] }
export interface BreakdownGroup {
  key: string; title: string; note?: string;
  /** 組內小計（點）；avg 組是各列平均 */ subtotal: number;
  /** 這一組取平均而不是加總（十年的逐年） */ avg?: boolean;
  /** 這一組乘上的權重（十年：結構與逐年各 structW／1 − structW） */ weight: number;
  rows: BreakdownRow[];
  /** 只作說明的重點因子（十年的逐年組：各年主要因子，點數已含在各年分數） */ highlights?: Factor[];
}
export interface Breakdown {
  groups: BreakdownGroup[];
  /** Σ 小計 × 權重 */ raw: number;
  spill?: { delta: number; up?: { cat: CatKey; z: number }; down?: { cat: CatKey; z: number }; note: string };
  display: { raw: number; mu: number; sd: number; kappa: number; z: number; score: number; text: string };
}
const LAYER_TITLE: Record<LayerName, string> = { 流日: '流日四化與流曜', 流月: '流月四化與流曜', 流年: '流年四化與流曜', 大限: '大限四化', 生年: '生年四化' };
const CUR: Record<ScopeKind, LayerName> = { day: '流日', month: '流月', year: '流年', decade: '大限' };
const UPPER: Record<ScopeKind, LayerName | null> = { day: '流月', month: '流年', year: '大限', decade: '生年' };

function groupKey(f: Factor): string { return f.base ? '底盤' : f.layer ?? '其他'; }
function rowsOf(fs: Factor[], scale = 1): BreakdownRow[] {
  return fs.filter((f) => !f.noRaw).map((f) => ({ label: f.label, value: +(clampValue(f.value) * scale).toFixed(3), factor: f }))
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
}
function mkGroup(key: string, title: string, rows: BreakdownRow[], weight = 1, note?: string): BreakdownGroup {
  return { key, title, note, rows, weight, subtotal: +rows.reduce((a, r) => a + r.value, 0).toFixed(3) };
}

/** 單期（日／月／年）：依來源層級分組（涵蓋跨層級聯動的大限／流年／流月／流日） */
export function periodGroups(factors: Factor[], kind: ScopeKind): BreakdownGroup[] {
  const cur = CUR[kind], up = UPPER[kind];
  const order: string[] = ['流日', '流月', '流年', '大限', '生年', '其他', '底盤'];
  const by = new Map<string, Factor[]>();
  for (const f of factors) { if (f.noRaw) continue; const k = groupKey(f); by.set(k, [...(by.get(k) ?? []), f]); }
  const keys = [...order.filter((k) => by.has(k)), ...[...by.keys()].filter((k) => !order.includes(k))];
  return keys.map((k) => {
    const title = k === '底盤' ? '底盤（本命星曜、格局，每期都在）' : k === '其他' ? '其他（飛星、分派）' : `${LAYER_TITLE[k as LayerName] ?? k}${k === up ? '（上一層運限）' : k === cur ? '（本期）' : ''}`;
    return mkGroup(k, title, rowsOf(by.get(k)!));
  });
}

/** 十年：十年結構（大限本身，不含底盤）＋底盤 各乘 structW；逐年（各年規則分扣掉大限層）平均乘 1 − structW */
export function decadeGroups(structs: { factors: Factor[]; n: number }[], years: { year: number; value: number }[]): BreakdownGroup[] {
  const sN = structs.reduce((a, s) => a + s.n, 0);
  const w = sN ? CFG.decade.structW : 0;
  const merge = (pick: (f: Factor) => boolean) => {
    const m = new Map<string, BreakdownRow>();
    for (const s of structs) for (const r of rowsOf(s.factors.filter(pick), s.n / sN)) {
      const cur = m.get(r.label); if (cur) cur.value = +(cur.value + r.value).toFixed(3); else m.set(r.label, { ...r });
    }
    return [...m.values()].sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  };
  const gs: BreakdownGroup[] = [];
  if (sN) {
    gs.push(mkGroup('十年結構', '十年結構（大限四化、流曜與飛星）', merge((f) => !f.base), w));
    gs.push(mkGroup('底盤', '底盤（大限命宮看到的星曜與格局）', merge((f) => !!f.base), w));
  }
  const n = years.length || 1;
  const yr = years.map((y) => ({ label: `${y.year} 年`, value: +y.value.toFixed(3), years: [y.year] }));
  const g: BreakdownGroup = { key: '逐年', title: `逐年（各年的流年分${sN ? '，已扣掉大限四化' : ''}）`, note: `取 ${years.length} 年平均`, rows: yr, weight: 1 - w, avg: true,
    subtotal: +(yr.reduce((a, r) => a + r.value, 0) / n).toFixed(3) };
  gs.push(g);
  return gs;
}

export function displayLine(raw: number, kind: ScopeKind, cat: CatKey, zKey?: CatKey | '總運pre'): Breakdown['display'] {
  const [mu, sd] = statOf(kind, zKey ?? cat); const kRaw = scopeKappaOf(kind); const kappa = +kRaw.toFixed(2);
  const mid = scoreMid();
  const z = Math.tanh((raw - mu) / (Math.max(sd, 1e-9) * kRaw));
  const span = z >= 0 ? 100 - mid : mid - CFG.scale.floor;
  const score = Math.max(CFG.scale.floor, Math.min(CFG.scale.ceil, Math.round(mid + span * z)));
  const lv = { day: '日', month: '月', year: '年', decade: '十年' }[kind];
  const text = `換成顯示分：同層級（${lv}）同類別的合成命盤平均 μ＝${r1(mu)}、標準差 ${r1(sd)}、刻度 κ＝${kappa}；顯示分 ＝ ${mid} ＋ ${span} × tanh((${r1(raw)} − ${r1(mu)}) ÷ (${kappa} × ${r1(sd)})) ＝ ${score}（限制在 ${CFG.scale.floor}–${CFG.scale.ceil}）。${mid} 是一般命盤的同一段時間。`;
  return { raw: +raw.toFixed(3), mu, sd, kappa, z: +z.toFixed(4), score, text };
}

export function makeBreakdown(groups: BreakdownGroup[], kind: ScopeKind, cat: CatKey, zKey?: CatKey | '總運pre'): Breakdown {
  const raw = groups.reduce((a, g) => a + g.subtotal * g.weight, 0);
  return { groups, raw: +raw.toFixed(3), display: displayLine(raw, kind, cat, zKey) };
}
/** 總運外溢加進拆解：最後一列，換算改用總運（外溢後）的 μ、σ */
export function withSpill(b: Breakdown, delta: number, kind: ScopeKind, up?: { cat: CatKey; z: number }, down?: { cat: CatKey; z: number }): Breakdown {
  const parts = [up ? `${up.cat}最強（z＝${zf(up.z)}，往上帶）` : '', down ? `${down.cat}最弱（z＝${zf(down.z)}，往下拉）` : ''].filter(Boolean).join('、');
  const note = `別類外溢 ${sgn(delta)}：${parts || '各類都接近一般'}。`;
  return { ...b, spill: { delta: +delta.toFixed(3), up, down, note }, display: displayLine(b.raw + delta, kind, '總運') };
}
export { sgn as signed };
