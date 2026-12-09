/**
 * Windada 好運指數（fate.windada.com 的「主星亮度與吉凶分析」）。
 * ---------------------------------------------------------
 * 已用 Windada 頁面逐年、逐月、逐日核對：
 *   流年＝⌊(主星亮度指數＋吉凶指數＋格局吉凶指數)÷3⌋
 *   流月、流日＝⌊(主星亮度指數＋吉凶指數)÷2⌋（Windada 流月、流日頁不列格局）
 * ‧ 主星亮度指數：該期命宮主星亮度平均（廟100 旺88 得/地75 平50 陷0），無條件捨去。
 * ‧ 吉凶指數：⌊吉÷(吉＋凶)×100⌋。吉＝三方四正的本命六吉（左右昌曲魁鉞）、祿存，與各層四化的祿權科；
 *   凶＝三方四正的本命六煞（羊陀火鈴空劫）與各層化忌；各層四化各算一顆（同星不同層分開算）。
 *   流年層數：生年、大限、流年；流月再加流月；流日再加流月、流日。
 * ‧ 格局吉凶指數：⌊吉格÷(吉格＋凶格)×100⌋，格局清單見 patterns()。
 * 類別（工作、財運…）與大限：Windada 沒有分類分數，這裡把同一套算法套在該類別的宮位（以該宮為中心看三方四正），
 * 屬於推論，不是 Windada 的數字。
 */
import type { ZChart } from '../ziwei';
import { horoscope, starLocator, sanfang, opposite, palaceIndexFrom } from '../ziwei';
import { SIHUA, HUA } from '../consts';
import L from 'lunar-javascript';
const { Solar } = L as any;

export type WdKind = 'day' | 'month' | 'year' | 'decade';
export type WdLayer = '生年' | '大限' | '流年' | '流月' | '流日';
const PFX: Record<WdLayer, string> = { 生年: '化', 大限: '大限', 流年: '流年', 流月: '流月', 流日: '流日' };
/** Windada 亮度分：廟100 旺88 地(=得)75 平50 陷0；利、不 在核對過的盤沒有出現，暫估 62、25 */
export const WD_BRIGHT: Record<string, number> = { 廟: 100, 旺: 88, 得: 75, 地: 75, 利: 62, 平: 50, 不: 25, 陷: 0 };
const LUCKY6 = ['左輔', '右弼', '文昌', '文曲', '天魁', '天鉞'];
const SHA6 = ['擎羊', '陀羅', '火星', '鈴星', '地空', '地劫'];

export interface WdHua { layer: WdLayer; hua: string; star: string; at: number }
export interface WdPattern { name: string; kind: '吉' | '凶'; why: string }
export interface WdResult {
  /** 中心宮（期命宮或類別宮）index */
  center: number;
  bright: number; brightParts: string[];
  good: string[]; bad: string[]; jx: number;
  patterns: WdPattern[]; geIdx: number | null;
  score: number;
}

const LAYERS: Record<WdKind, WdLayer[]> = {
  decade: ['生年', '大限'], year: ['生年', '大限', '流年'], month: ['生年', '大限', '流年', '流月'], day: ['生年', '大限', '流年', '流月', '流日'],
};

export interface WdFrame { c: ZChart; kind: WdKind; mingIdx: number; hua: WdHua[]; loc: Record<string, number> }

export function wdFrame(c: ZChart, kind: WdKind, date: string, decadeIndex?: number): WdFrame {
  const h = horoscope(c, date);
  const loc = starLocator(c);
  const stems: Record<WdLayer, string> = { 生年: c.yearStem, 大限: h.decadal.stem, 流年: h.yearly.stem, 流月: h.monthly.stem, 流日: h.daily.stem };
  let mingIdx = { day: h.daily.index, month: h.monthly.index, year: h.yearly.index, decade: h.decadal.index }[kind];
  if (kind === 'decade' && decadeIndex != null) { mingIdx = decadeIndex; stems.大限 = c.palaces[decadeIndex].stem; }
  // Windada 的流月命宮＝流年命宮順數到農曆該月（正月在流年命宮，不用斗君）；流日＝流月命宮順數到該日。已用 Windada 頁面核對。
  if (kind === 'month' || kind === 'day') {
    const [y, m, d] = date.split('-').map(Number);
    const lu = Solar.fromYmd(y, m, d).getLunar();
    const lm = Math.abs(lu.getMonth());
    const mIdx = (h.yearly.index + lm - 1) % 12;
    mingIdx = kind === 'month' ? mIdx : (mIdx + lu.getDay() - 1) % 12;
  }
  const hua = LAYERS[kind].flatMap((L) => (SIHUA[stems[L]] ?? []).map((star, k) => ({ layer: L, hua: HUA[k], star, at: loc[star] ?? -1 })));
  return { c, kind, mingIdx, hua, loc };
}

/** 以 M 為中心（命宮或類別宮）算 Windada 指數 */
export function wdIndex(f: WdFrame, M: number): WdResult {
  const P = f.c.palaces; const loc = f.loc; const hua = f.hua;
  const sf = sanfang(M); const opp = opposite(M);
  const nb = [(M + 11) % 12, (M + 1) % 12];
  const has = (i: number, n: string) => [...P[i].major, ...P[i].minor].some((s) => s.name === n);
  const rel = (k: number) => (k === M ? '同宮' : '會照');
  // ① 主星亮度（命宮無主星時借對宮主星——Windada 規則未核對）
  const ms = P[M].major.length ? P[M].major : P[opp].major;
  const brightParts = ms.map((s) => `${s.name}${s.brightness || '—'}(${WD_BRIGHT[s.brightness] ?? 50})`);
  const bright = ms.length ? Math.floor(ms.reduce((a, s) => a + (WD_BRIGHT[s.brightness] ?? 50), 0) / ms.length) : 50;
  // ② 吉凶星
  const good: string[] = []; const bad: string[] = [];
  for (const k of sf) for (const s of P[k].minor) {
    if (LUCKY6.includes(s.name) || s.name === '祿存') good.push(`${s.name}${rel(k)}`);
    if (SHA6.includes(s.name)) bad.push(`${s.name}${rel(k)}`);
  }
  for (const x of hua.filter((x) => sf.includes(x.at))) (x.hua === '忌' ? bad : good).push(`${PFX[x.layer]}${x.hua}(${x.star})${rel(x.at)}`);
  const pairNb = (a: string, b: string) => (has(nb[0], a) && has(nb[1], b)) || (has(nb[0], b) && has(nb[1], a));
  const yangTuoJia = pairNb('擎羊', '陀羅');
  // 相夾：成對的吉星、煞星夾住中心宮，各算一顆（Windada 已見：羊陀夾、魁鉞夾；其餘四對同理推論）
  for (const [a, b] of [['左輔', '右弼'], ['文昌', '文曲'], ['天魁', '天鉞']]) if (pairNb(a, b)) good.push(`${a}相夾`, `${b}相夾`);
  for (const [a, b] of [['擎羊', '陀羅'], ['火星', '鈴星'], ['地空', '地劫']]) if (pairNb(a, b)) bad.push(`${a}相夾`, `${b}相夾`);
  const jx = good.length + bad.length ? Math.floor((good.length / (good.length + bad.length)) * 100) : 50;
  // ③ 格局（只有流年、大限）
  let patterns: WdPattern[] = []; let geIdx: number | null = null;
  if (f.kind === 'year' || f.kind === 'decade') {
    patterns = wdPatterns(f, M, yangTuoJia);
    const ji = patterns.filter((g) => g.kind === '吉').length;
    geIdx = patterns.length ? Math.floor((ji / patterns.length) * 100) : 50; // 無格局：Windada 規則未核對，暫用 50
  }
  const score = geIdx == null ? Math.floor((bright + jx) / 2) : Math.floor((bright + jx + geIdx) / 3);
  return { center: M, bright, brightParts, good, bad, jx, patterns, geIdx, score };
}

function wdPatterns(f: WdFrame, M: number, yangTuoJia: boolean): WdPattern[] {
  const P = f.c.palaces; const loc = f.loc; const hua = f.hua;
  const sf = sanfang(M); const opp = opposite(M); const nb = [(M + 11) % 12, (M + 1) % 12];
  const BR = (i: number) => P[i]?.branch ?? '?';
  const majors = (i: number) => P[i].major.map((s) => s.name);
  const has = (i: number, n: string) => [...P[i].major, ...P[i].minor].some((s) => s.name === n);
  const posOf = (n: string) => loc[n] ?? -1;
  const inSf = (n: string) => sf.includes(posOf(n));
  const huaIn = (idxs: number[], t: string[] | string, layers?: WdLayer[]) =>
    hua.filter((x) => idxs.includes(x.at) && ([] as string[]).concat(t).includes(x.hua) && (!layers || layers.includes(x.layer)));
  const desc = (xs: WdHua[]) => xs.map((x) => `${PFX[x.layer]}${x.hua}${x.star}@${BR(x.at)}`).join('、');
  const good2 = (n: string) => { const p = posOf(n); return p >= 0 && ['廟', '旺'].includes(P[p].major.find((s) => s.name === n)?.brightness ?? ''); };
  const anyLu = huaIn(sf, '祿'); const anyQuan = huaIn(sf, '權'); const anyKe = huaIn(sf, '科');
  const out: WdPattern[] = [];
  const G = (name: string, kind: '吉' | '凶', ok: boolean, why: () => string) => { if (ok) out.push({ name, kind, why: why() }); };
  G('紫府同宮', '吉', majors(M).includes('紫微') && majors(M).includes('天府'), () => '紫微、天府同坐');
  // Windada 只在天府或天相坐守時才算（2024 辰宮兩星都在三合時不算）
  G('府相朝垣', '吉', inSf('天府') && inSf('天相') && (has(M, '天府') || has(M, '天相')), () => `天府@${BR(posOf('天府'))}、天相@${BR(posOf('天相'))}在三方四正`);
  G('將星得地', '吉', P[M].major.some((s) => s.name === '武曲' && ['廟', '旺'].includes(s.brightness)), () => `武曲${P[M].major.find((s) => s.name === '武曲')?.brightness}坐守`);
  G('英星入廟', '吉', majors(M).includes('破軍') && ['子', '午'].includes(BR(M)), () => `破軍坐${BR(M)}`);
  G('七殺朝斗', '吉', majors(M).includes('七殺') && ['寅', '申', '子', '午'].includes(BR(M)), () => `七殺坐${BR(M)}`);
  G('日月並明', '吉', inSf('太陽') && inSf('太陰') && good2('太陽') && good2('太陰') && !has(M, '太陽') && !has(M, '太陰'),
    () => `太陽@${BR(posOf('太陽'))}、太陰@${BR(posOf('太陰'))}皆廟旺，從三方拱照`);
  G('擎羊入廟', '吉', has(M, '擎羊') && ['辰', '戌', '丑', '未'].includes(BR(M)), () => `擎羊坐${BR(M)}（四墓廟地）`);
  G('文星拱命', '吉', inSf('文昌') && inSf('文曲'), () => `文昌@${BR(posOf('文昌'))}、文曲@${BR(posOf('文曲'))}`);
  G('天乙拱命', '吉', inSf('天魁') && inSf('天鉞'), () => `天魁@${BR(posOf('天魁'))}、天鉞@${BR(posOf('天鉞'))}`);
  G('祿馬交馳', '吉', inSf('天馬') && anyLu.length > 0, () => `天馬@${BR(posOf('天馬'))}＋${desc(anyLu)}`);
  const cun = posOf('祿存');
  G('雙祿交流', '吉', sf.includes(cun) && anyLu.length > 0, () => `祿存@${BR(cun)}＋${desc(anyLu)}`);
  const luAt = (k: number) => has(k, '祿存') || huaIn([k], '祿').length > 0;
  G('財祿夾馬', '吉', has(M, '天馬') && ((has(nb[0], '武曲') && luAt(nb[1])) || (has(nb[1], '武曲') && luAt(nb[0]))), () => `天馬坐守，武曲與祿相夾`);
  G('權祿巡逢', '吉', anyLu.length > 0 && anyQuan.length > 0, () => `${desc(anyLu)}；${desc(anyQuan)}`);
  G('三奇嘉會', '吉', anyLu.length > 0 && anyQuan.length > 0 && anyKe.length > 0, () => `${desc(anyLu)}；${desc(anyQuan)}；${desc(anyKe)}`);
  // 科權祿夾不計本期這一層的四化（流年不計流年四化、大限不計大限四化）
  const jiaLayers: WdLayer[] = f.kind === 'decade' ? ['生年'] : ['生年', '大限'];
  const jiaHua = nb.map((k) => huaIn([k], ['祿', '權', '科'], jiaLayers));
  G('科權祿夾', '吉', jiaHua[0].some((a) => jiaHua[1].some((b) => a.hua !== b.hua)) && !yangTuoJia, () => `${desc(jiaHua[0])}／${desc(jiaHua[1])}相夾`);
  const keM = huaIn([M], '科');
  G('甲第登科', '吉', keM.length > 0 && anyQuan.length > 0, () => `${desc(keM)}坐守，${desc(anyQuan)}會照`);
  G('科名會祿', '吉', keM.length > 0 && anyLu.length > 0, () => `${desc(keM)}坐守，${desc(anyLu)}會照`);
  G('火鈴貪', '吉', majors(M).includes('貪狼') && (inSf('火星') || inSf('鈴星')), () => `貪狼坐守，見${['火星', '鈴星'].filter(inSf).join('、')}`);
  G('鈴陀', '吉', inSf('鈴星') && inSf('陀羅') && (has(M, '鈴星') || has(M, '陀羅')), () => `鈴星@${BR(posOf('鈴星'))}、陀羅@${BR(posOf('陀羅'))}`);
  G('命裡逢空', '凶', has(M, '地空') || has(M, '地劫'), () => '地空／地劫坐守');
  // 祿逢衝破：坐守有祿存或任一層化祿，三方四正見空劫、或命遷見生年化忌（2031 辰時盤流年祿也算）
  const luInM = has(M, '祿存') || huaIn([M], '祿').length > 0;
  const breaker = sf.filter((k) => has(k, '地空') || has(k, '地劫') || ((k === M || k === opp) && huaIn([k], '忌', ['生年']).length > 0));
  G('祿逢衝破', '凶', luInM && breaker.length > 0, () => `祿見${breaker.map(BR).join('、')}的空劫或化忌`);
  G('羊陀夾命', '凶', yangTuoJia, () => `擎羊、陀羅分居${BR(nb[0])}、${BR(nb[1])}`);
  const pairNb = (a: string, b: string) => (has(nb[0], a) && has(nb[1], b)) || (has(nb[0], b) && has(nb[1], a));
  G('空劫夾命', '凶', pairNb('地空', '地劫'), () => '地空、地劫相夾');
  G('火鈴夾命', '凶', pairNb('火星', '鈴星'), () => '火星、鈴星相夾');
  G('昌曲夾命', '吉', pairNb('文昌', '文曲'), () => '文昌、文曲相夾');
  const shaJia = pairNb('擎羊', '陀羅') || pairNb('地空', '地劫') || pairNb('火星', '鈴星');
  G('文星遇夾', '凶', (has(M, '文昌') || has(M, '文曲')) && shaJia, () => '昌曲坐守，被煞星相夾');
  G('命無正曜', '凶', P[M].major.length === 0, () => '無主星');
  return out;
}

/** 類別 → 宮位與權重（推論：Windada 沒有分類分數）。總運只看期命宮，與 Windada 相同。 */
export const WD_CAT_PALACES: Record<string, [string, number][]> = {
  總運: [['命宮', 1]],
  工作: [['官祿', 1]],
  財運: [['財帛', 1]],
  愛情: [['夫妻', 1]],
  健康: [['疾厄', 1]],
  家庭: [['父母', 1], ['子女', 1], ['兄弟', 0.5], ['田宅', 0.5]],
  人際: [['僕役', 1]],
  出行: [['遷移', 1]],
  父母: [['父母', 1]],
  子女: [['子女', 1]],
};

export interface WdCatResult { score: number; parts: { palace: string; weight: number; r: WdResult }[] }
export function wdCatScore(f: WdFrame, cat: string): WdCatResult {
  const list = WD_CAT_PALACES[cat] ?? [['命宮', 1]];
  const parts = list.map(([pn, w]) => ({ palace: pn, weight: w, r: wdIndex(f, palaceIndexFrom(f.mingIdx, pn)) }));
  const W = parts.reduce((a, p) => a + p.weight, 0);
  const score = parts.length === 1 ? parts[0].r.score : Math.floor(parts.reduce((a, p) => a + p.r.score * p.weight, 0) / W);
  return { score, parts };
}

/** 給畫面用的一句說明 */
export function wdExplain(r: WdResult, kind: WdKind): string {
  const bits = [`主星亮度 ${r.bright}%（${r.brightParts.join('、') || '無主星'}）`, `吉凶星 ${r.good.length} 吉 ${r.bad.length} 凶＝${r.jx}%`];
  if (r.geIdx != null) {
    const ji = r.patterns.filter((p) => p.kind === '吉').length;
    bits.push(`格局 ${ji} 吉 ${r.patterns.length - ji} 凶＝${r.geIdx}%`);
  }
  return `Windada 算法：${bits.join('；')}，${r.geIdx != null ? '三項' : '兩項'}平均（捨去小數）＝${r.score}。`;
}
