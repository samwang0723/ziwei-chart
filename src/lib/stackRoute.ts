/**
 * T-15 一般規則（見 src/kb/stackRoute.json、docs/scoring-rules.md「疊化、主題、落宮論事與吉凶雙軸」）：
 *  1. 疊化：同一顆星在兩個以上層級（含生年）化同一種四化，祿 ×1.8、權 ×1.5、科 ×1.4（忌的疊加仍見 ji.ts）。
 *  2. 大限命宮主題：大限命宮落在本命某宮，該宮的事就是十年主題；大限命宮內四化點數的一半另計入該宮的類別（上限 ±10）。
 *     大限命宮同時是身宮或來因宮，總運再加大限命宮四化點數的 1/4（各自上限 ±6）。
 *  3. 落宮論事：運限四化除了依運限宮位（時）計分，也依它落在本命哪一宮（事）計入對應類別 ×0.35；
 *     化忌另以 ×0.5 沖本命對宮的類別。總運不在這裡加（總運另看命宮與疊宮）。
 *  4. 吉凶雙軸：當期被引動的吉量、凶量分開看；兩者都高（合成樣本前 30%）時標「高承重」或「高波動」。
 *  5. 流年：流年命宮的星曜加權、流命疊大命、祿解忌。
 */
import R from '../kb/stackRoute.json';
import type { ZChart } from './ziwei';
import { starLocator, opposite } from './ziwei';
import { SIHUA, HUA } from './consts';
import { jiSeverityOf, JI_STRENGTH } from '../kb/sihuaJi';
import { laiyinIndex } from './feixing';

export const SR = R as unknown as {
  version: number;
  stack: Record<string, number>;
  theme: { w: number; cap: number; bodyW: number; laiyinW: number; coincideCap: number; map: Record<string, string> };
  route: { w: number; chong: number; cap: number; jiLayer: Record<string, number>; palaces: Record<string, [string, number][]>; noJiCats: string[] };
  drag: { weights: Record<string, number>; balanceFloor: number };
  axes: { quantile: number };
  year: { mingBaseW: number; mingBaseCap: number; overlapW: number; overlapCap: number; luJieSameStar: number; luJieSamePalace: number; luJieBirth: number };
  decade: { structW: number; luJieBirth: number };
  stack3: Record<string, number>;
  quanJi: { total: number; wealth: number; toPeople: number; toWork: number; peopleCap: number; workCap: number };
  shaMing: { total: number; toHealth: number; healthCap: number };
  yearAxis: { sanfangW: number };
  loadFloor: { score: number };
};
export interface SLayer { stem: string; weight: number; name: string }
type F = { label: string; value: number; why: string; side?: '紫微'; plain?: string };
const BASE_PTS: Record<string, number> = { 祿: 15, 權: 12, 科: 8 };
const clamp = (v: number, c: number) => Math.max(-c, Math.min(c, v));
const r2 = (v: number) => +v.toFixed(2);
const TAIL = '算法：T-15 一般規則（src/kb/stackRoute.json），不擬合任何人的事件。';

/** 同星同化在幾個層級出現（沒有生年層級時把生年也算進來） */
export function stackCount(c: ZChart, layers: SLayer[], star: string, hua: string): number {
  const k = HUA.indexOf(hua as any);
  const stems = layers.map((l) => l.stem);
  if (!layers.some((l) => l.name === '生年')) stems.push(c.yearStem);
  return stems.filter((s) => SIHUA[s]?.[k] === star).length;
}
/** 疊化倍數：雙疊 祿 1.8、權 1.5、科 1.4；三疊（流年＝大限＝生年天干）祿 2.2、權 1.8、科 1.6；忌不在這裡（ji.ts 的雙忌 1.8、三忌 2.2） */
export function stackMult(c: ZChart, layers: SLayer[], star: string, hua: string): number {
  if (hua === '忌') return 1;
  const n = stackCount(c, layers, star, hua);
  return n >= 3 ? (SR.stack3[hua] ?? SR.stack[hua] ?? 1) : n >= 2 ? (SR.stack[hua] ?? 1) : 1;
}
export const STACK_TAG: Record<string, string> = { 祿: '疊祿', 權: '疊權', 科: '疊科' };
export const STACK3_TAG: Record<string, string> = { 祿: '三祿', 權: '三權', 科: '三科', 忌: '三忌' };
/** 疊化標籤：雙疊「疊祿／疊權／疊科／雙忌」，三疊「三祿／三權／三科／三忌」 */
export function stackTag(n: number, hua: string): string {
  if (n >= 3) return STACK3_TAG[hua];
  if (n >= 2) return hua === '忌' ? '雙忌' : STACK_TAG[hua];
  return '';
}

export interface HuaPt { star: string; hua: string; at: number; layer: SLayer; value: number; stacked: boolean; n: number }
/** 各層四化的落點與點數（祿權科含疊化；忌以 −20 × 星性 × 廟陷 × 層級，雙忌 ×1.8） */
export function huaPoints(c: ZChart, layers: SLayer[]): HuaPt[] {
  const loc = starLocator(c); const out: HuaPt[] = [];
  const allStars = (i: number) => [...c.palaces[i].major, ...c.palaces[i].minor];
  for (const L of layers) (SIHUA[L.stem] ?? []).forEach((star, k) => {
    const hua = HUA[k]; const at = loc[star]; if (at == null) return;
    const n = stackCount(c, layers, star, hua);
    if (hua === '忌') {
      const br = allStars(at).find((s) => s.name === star)?.brightness ?? '';
      const lw = L.name === '生年' ? 0.25 : L.weight === 1 ? (SR.route.jiLayer[L.name] ?? 1) : SR.route.jiLayer.upper;
      out.push({ star, hua, at, layer: L, value: -20 * jiSeverityOf(star).severity * (JI_STRENGTH[br] ?? 1) * lw * (n >= 3 ? 2.2 : n >= 2 ? 1.8 : 1), stacked: n >= 2, n });
    } else out.push({ star, hua, at, layer: L, value: BASE_PTS[hua] * L.weight * stackMult(c, layers, star, hua), stacked: n >= 2, n });
  });
  return out;
}

/** 規則 3：依本命落宮論事。各類別看的本命宮位見 stackRoute.json route.palaces（財運含田宅 0.6、家庭含田宅 0.5）；movingIdx(pn) 是運限框架下該宮的位置（相同就不重複算）。 */
export function routeFactors(c: ZChart, cat: string, layers: SLayer[], movingIdx: (pn: string) => number): F[] {
  const catPalaces = SR.route.palaces[cat]; if (!catPalaces) return []; // 總運不在這裡
  const noJi = SR.route.noJiCats.includes(cat);
  const out: F[] = []; let sum = 0;
  for (const hp of huaPoints(c, layers)) {
    if (hp.layer.name === '生年') continue; // 生年四化本來就在本命宮位
    if (noJi && hp.hua === '忌') continue;
    const nn = c.palaces[hp.at].name, on = c.palaces[opposite(hp.at)].name;
    for (const [pn, w] of catPalaces) {
      if (movingIdx(pn) === hp.at) continue;
      const tag = hp.stacked ? `（${stackTag(hp.n, hp.hua)}）` : '';
      if (nn === pn) {
        const v = hp.value * w * SR.route.w; sum += v;
        out.push({ label: `〔落宮論事〕${hp.layer.name}${hp.star}化${hp.hua}落本命${pn}${tag}`, value: v, why: `${hp.layer.name}${hp.star}化${hp.hua}落在本命${pn}宮，依落宮的宮位論事，計入「${cat}」×${SR.route.w}${w !== 1 ? `（此宮在本類權重 ${w}）` : ''}。運限宮位那一份另計。${TAIL}`, side: '紫微', plain: `〔落宮論事〕${hp.star}化${hp.hua}落在本命${pn}：${hp.hua === '忌' ? `${pn}的事要多費心，這裡只計一小部分（×${SR.route.w}）` : `${pn}的事得到助力（×${SR.route.w}）`}。` });
      } else if (hp.hua === '忌' && on === pn) {
        const v = hp.value * w * SR.route.w * SR.route.chong; sum += v;
        out.push({ label: `〔落宮論事〕${hp.layer.name}${hp.star}化忌沖本命${pn}${tag}`, value: v, why: `${hp.layer.name}${hp.star}化忌落本命${nn}，沖對宮${pn}，計入「${cat}」×${SR.route.w}×${SR.route.chong}。${TAIL}`, side: '紫微', plain: `〔落宮論事〕${hp.star}化忌沖本命${pn}：${pn}的事受到牽動，只計一小部分。` });
      }
    }
  }
  // 每類合計上限
  if (Math.abs(sum) > SR.route.cap) { const k = SR.route.cap / Math.abs(sum); for (const f of out) f.value *= k; }
  return out.map((f) => ({ ...f, value: r2(f.value) })).filter((f) => Math.abs(f.value) >= 0.05);
}

/** 規則 2：大限命宮主題（只在十年／大限結構用）。回傳 { cat, factor } 清單。 */
export function themeFactors(c: ZChart, mingIdx: number, layers: SLayer[]): { cat: string; f: F }[] {
  const pts = huaPoints(c, layers).filter((h) => h.at === mingIdx);
  const S = pts.reduce((a, h) => a + h.value, 0);
  if (Math.abs(S) < 0.5) return [];
  const desc = pts.map((h) => `${h.layer.name}${h.star}化${h.hua}${h.stacked ? '（疊）' : ''}`).join('、');
  const nn = c.palaces[mingIdx].name; const out: { cat: string; f: F }[] = [];
  const cat = SR.theme.map[nn];
  if (cat) out.push({ cat, f: { label: `〔十年主題〕大限命宮走本命${nn}`, value: r2(clamp(S * SR.theme.w, SR.theme.cap)), why: `大限命宮落在本命${nn}，這十年的重心就是${nn}的事；大限命宮內的四化（${desc}，合計 ${r2(S)} 點）另以 ×${SR.theme.w} 計入「${cat}」，上限 ±${SR.theme.cap}。${TAIL}`, side: '紫微' } });
  if (mingIdx === c.bodyIndex) out.push({ cat: '總運', f: { label: '〔十年主題〕大限命宮走身宮', value: r2(clamp(S * SR.theme.bodyW, SR.theme.coincideCap)), why: `大限命宮正是身宮（後天著力點），大限命宮的四化（${desc}）對整體的影響加重 ×${SR.theme.bodyW}，上限 ±${SR.theme.coincideCap}。${TAIL}`, side: '紫微' } });
  if (mingIdx === laiyinIndex(c)) out.push({ cat: '總運', f: { label: '〔十年主題〕大限命宮走來因宮', value: r2(clamp(S * SR.theme.laiyinW, SR.theme.coincideCap)), why: `大限命宮正是來因宮（宮干同生年天干，欽天四化看作人生主軸），大限命宮的四化（${desc}）對整體的影響加重 ×${SR.theme.laiyinW}，上限 ±${SR.theme.coincideCap}。${TAIL}`, side: '紫微' } });
  return out;
}

/** 大限干同生年干：四化全疊（說明用） */
export function fullStack(c: ZChart, stem: string): boolean { return stem === c.yearStem; }

/** 規則 5：祿解忌。cur 為本期天干、upper 為上一層天干（流年看大限；大限看生年）。回傳落在忌所在宮位的因子與忌宮。 */
export function luJieFactors(c: ZChart, cur: string, upper: string | null, curName: string, upperName: string): { f: F; jiAt: number }[] {
  const loc = starLocator(c); const out: { f: F; jiAt: number }[] = [];
  const lu = SIHUA[cur]?.[0]; if (!lu || loc[lu] == null) return out;
  const luAt = loc[lu];
  if (upper) {
    const ji = SIHUA[upper]?.[3]; const jiAt = ji ? loc[ji] : undefined;
    if (ji && jiAt != null) {
      if (ji === lu) out.push({ jiAt, f: { label: `〔祿解忌〕${curName}${lu}化祿解${upperName}${ji}忌`, value: SR.year.luJieSameStar, why: `${curName}天干使${lu}化祿，正是${upperName}化忌的同一顆星，祿解忌，卡關鬆動 +${SR.year.luJieSameStar}。${TAIL}`, side: '紫微' } });
      else if (luAt === jiAt) out.push({ jiAt, f: { label: `〔祿解忌〕${curName}${lu}化祿入${upperName}忌宮`, value: SR.year.luJieSamePalace, why: `${curName}${lu}化祿落在${upperName}${ji}化忌的同一宮（本命${c.palaces[jiAt].name}），祿解忌 +${SR.year.luJieSamePalace}。${TAIL}`, side: '紫微' } });
    }
  }
  const bJi = SIHUA[c.yearStem]?.[3];
  if (bJi && bJi === lu && upperName !== '生年' && cur !== c.yearStem) out.push({ jiAt: loc[bJi]!, f: { label: `〔祿解忌〕${curName}${lu}化祿解生年${bJi}忌`, value: SR.year.luJieBirth, why: `${curName}${lu}化祿，正是生年化忌的同一顆星，常駐的執念得到舒緩 +${SR.year.luJieBirth}。${TAIL}`, side: '紫微' } });
  if (upperName === '生年' && bJi && bJi === lu && cur !== c.yearStem) out.push({ jiAt: loc[bJi]!, f: { label: `〔祿解忌〕${curName}${lu}化祿解生年${bJi}忌`, value: SR.decade.luJieBirth, why: `${curName}${lu}化祿，正是生年化忌的同一顆星，十年內常駐的執念得到舒緩 +${SR.decade.luJieBirth}。${TAIL}`, side: '紫微' } });
  return out;
}

/** 規則 4：吉凶雙軸標籤 */
export type LoadKind = '高承重' | '高波動';
export interface LoadInfo { g: number; x: number; gq: number; xq: number; kind?: LoadKind; text?: string; /** 吉量最大的類別 */ good?: string[]; /** 凶量最大的類別 */ risk?: string[]; /** 權忌交戰、三疊、煞坐流命等說明 */ notes?: string[]; /** 年運兩軸都高時，總運不計拖累、最低 40 */ floored?: boolean }
export function loadLabel(g: number, x: number, th?: { g: number; x: number }): LoadInfo {
  const gq = th?.g ?? Infinity, xq = th?.x ?? Infinity;
  const info: LoadInfo = { g: r2(g), x: r2(x), gq, xq };
  if (g >= gq && x >= xq) {
    info.kind = g >= x ? '高承重' : '高波動';
    info.text = info.kind === '高承重'
      ? '高承重：機會與成就的力道大，壓力與耗損也同樣大。不是衰運，是責任加重、收穫也大的時期；要顧好身體與人際的底線。'
      : '高波動：吉凶都很強，但壓力略多於助力。事情多、變化快，先守住現金流、健康與關係，再談擴張。';
  }
  return info;
}

/** 三疊：本期天干＝上一層天干＝生年天干（流年看大限；大限只有兩層，不算三疊） */
export function tripleStack(c: ZChart, layers: SLayer[]): boolean {
  const moving = layers.filter((l) => l.name !== '生年');
  return moving.length >= 2 && moving.every((l) => l.stem === c.yearStem);
}

export interface QuanJiClash { layer: string; jiStar: string; at: number; quanStar: string; n: number }
/** 權忌交戰：運限（非生年）化忌落進有疊權（雙權以上）的宮位。 */
export function quanJiClashes(c: ZChart, layers: SLayer[]): QuanJiClash[] {
  const loc = starLocator(c); const out: QuanJiClash[] = [];
  const quanStars = [...new Set([...layers.map((l) => l.stem), c.yearStem].map((st) => SIHUA[st]?.[1]).filter(Boolean) as string[])];
  for (const L of layers) {
    if (L.name === '生年') continue;
    const ji = SIHUA[L.stem]?.[3]; const at = ji ? loc[ji] : undefined; if (!ji || at == null) continue;
    for (const q of quanStars) {
      if (loc[q] !== at) continue;
      const n = stackCount(c, layers, q, '權');
      if (n >= 2) { out.push({ layer: L.name, jiStar: ji, at, quanStar: q, n }); break; }
    }
  }
  return out;
}
const SHA_RE = /^(擎羊|陀羅|火星|鈴星|地空|地劫)(（底盤）)?$|^流[羊陀]入/;
export const isShaFactor = (label: string) => SHA_RE.test(label);

/** 吉軸補項：各層祿權科落在命宮三方四正（本宮、兩個三合、對宮）的點數 × sanfangW，換成能量單位（÷5） */
export function sanfangJiAxis(c: ZChart, layers: SLayer[], mingIdx: number): number {
  const sf = [mingIdx, (mingIdx + 4) % 12, (mingIdx + 8) % 12, (mingIdx + 6) % 12];
  const s = huaPoints(c, layers).filter((h) => h.hua !== '忌' && sf.includes(h.at)).reduce((a, h) => a + h.value, 0);
  return r2(s * SR.yearAxis.sanfangW / 5);
}
