import { astro } from 'iztro';
import { BRANCHES, PALACE_ORDER, SIHUA, HUA, type Hua, MAIN_STARS } from './consts';
import type { Gender } from './input';

/** selfHua＝離心自化（本宮宮干化本宮星，↓）；inHua＝向心自化（對宮宮干化入本宮星，↑，飛星派） */
export interface ZStar { name: string; type: string; brightness: string; birthHua: Hua | ''; selfHua: Hua[]; inHua?: Hua[]; }
export interface ZPalace {
  index: number; branch: string; stem: string; name: string;
  isBody: boolean; isSoul: boolean;
  major: ZStar[]; minor: ZStar[]; adj: ZStar[];
  changsheng: string; boshi: string; jiangqian: string; suiqian: string;
  decadal: [number, number]; ages: number[];
}
export interface ZChart {
  raw: any; palaces: ZPalace[]; soulIndex: number; bodyIndex: number;
  fiveElements: string; soulStar: string; bodyStar: string; zodiac: string; sign: string;
  solarDate: string; lunarDate: string; chineseDate: string; time: string; timeRange: string; gender: Gender;
  timeIndex: number; yearStem: string; yearBranch: string;
}
export const branchOfIndex = (i: number) => BRANCHES[(i + 2) % 12];
export const indexOfBranch = (b: string) => (BRANCHES.indexOf(b as any) + 10) % 12;
export const opposite = (i: number) => (i + 6) % 12;
/** 三方四正：本宮、兩個三合宮（±4）、對宮。回傳 [本宮, 三合, 三合, 對宮]。 */
export const sanfang = (i: number) => [i, (i + 4) % 12, (i + 8) % 12, (i + 6) % 12];
/** 以某宮為「命宮」時，名為 name 的宮位所在 index */
export const palaceIndexFrom = (mingIndex: number, name: string) => { const k = PALACE_ORDER.indexOf(name as any); return (mingIndex - k + 24) % 12; };
/** 以某宮為「命宮」時，index 宮位的名稱 */
export const palaceNameFrom = (mingIndex: number, index: number) => PALACE_ORDER[(mingIndex - index + 24) % 12];

const HUA_MAP: Record<string, Hua> = { 祿: '祿', 權: '權', 科: '科', 忌: '忌' };

export function buildZiwei(solarStr: string, timeIndex: number, gender: Gender): ZChart {
  const a: any = astro.bySolar(solarStr, timeIndex, gender, true, 'zh-TW');
  const conv = (s: any): ZStar => ({ name: s.name, type: s.type, brightness: s.brightness || '', birthHua: HUA_MAP[s.mutagen] || '', selfHua: [], inHua: [] });
  const palaces: ZPalace[] = a.palaces.map((p: any) => ({
    index: p.index, branch: p.earthlyBranch, stem: p.heavenlyStem, name: p.name === '命宮' ? '命宮' : p.name,
    isBody: p.isBodyPalace, isSoul: p.name === '命宮',
    major: p.majorStars.map(conv), minor: p.minorStars.map(conv), adj: p.adjectiveStars.map(conv),
    changsheng: p.changsheng12, boshi: p.boshi12, jiangqian: p.jiangqian12, suiqian: p.suiqian12,
    decadal: p.decadal.range, ages: p.ages,
  }));
  // 自化：本宮宮干四化落在本宮星曜
  for (const p of palaces) {
    const tbl = SIHUA[p.stem];
    for (const s of [...p.major, ...p.minor]) tbl.forEach((n, k) => { if (n === s.name) s.selfHua.push(HUA[k]); });
  }
  // 向心自化：對宮宮干四化落在本宮星曜
  for (const p of palaces) {
    const tbl = SIHUA[palaces[(p.index + 6) % 12].stem];
    for (const s of [...p.major, ...p.minor]) tbl.forEach((n, k) => { if (n === s.name) s.inHua!.push(HUA[k]); });
  }
  const soulIndex = palaces.findIndex((p) => p.isSoul);
  const bodyIndex = palaces.findIndex((p) => p.isBody);
  const [ys, , , ] = a.chineseDate.split(' ');
  return {
    raw: a, palaces, soulIndex, bodyIndex, fiveElements: a.fiveElementsClass, soulStar: a.soul, bodyStar: a.body,
    zodiac: a.zodiac, sign: a.sign, solarDate: a.solarDate, lunarDate: a.lunarDate, chineseDate: a.chineseDate,
    time: a.time, timeRange: a.timeRange, gender, timeIndex, yearStem: ys[0], yearBranch: ys[1],
  };
}

/** 所有星曜所在宮位 index */
export function starLocator(c: ZChart): Record<string, number> {
  const m: Record<string, number> = {};
  for (const p of c.palaces) for (const s of [...p.major, ...p.minor, ...p.adj]) m[s.name] = p.index;
  return m;
}
/** 某天干四化落宮：[{hua, star, index}] */
export function flyHua(c: ZChart, stem: string) {
  const loc = starLocator(c);
  return SIHUA[stem].map((star, k) => ({ hua: HUA[k], star, index: loc[star] ?? -1 }));
}
export function birthHuaList(c: ZChart) { return flyHua(c, c.yearStem); }
export const isMain = (n: string) => MAIN_STARS.includes(n);

export interface Scope { index: number; name: string; stem: string; branch: string; mutagen: string[]; palaceNames: string[]; stars?: any[][]; }
export interface Horo { decadal: Scope; age: Scope & { nominalAge: number }; yearly: Scope; monthly: Scope; daily: Scope; solarDate: string; lunarDate: string; }
/** 運限計算很重（iztro），同一張盤同一天的結果不會變，做小型快取。 */
const HORO_CACHE = new WeakMap<object, Map<string, Horo>>();
export function horoscope(c: ZChart, solarStr: string, timeIndex?: number): Horo {
  let m = HORO_CACHE.get(c.raw);
  if (!m) { m = new Map(); HORO_CACHE.set(c.raw, m); }
  const key = `${solarStr}|${timeIndex ?? 6}`;
  const hit = m.get(key);
  if (hit) return hit;
  if (m.size > 4000) m.clear();
  const out = horoscopeRaw(c, solarStr, timeIndex);
  m.set(key, out);
  return out;
}
function horoscopeRaw(c: ZChart, solarStr: string, timeIndex?: number): Horo {
  const h: any = c.raw.horoscope(solarStr, timeIndex ?? 6);
  const pick = (x: any) => ({ index: x.index, name: x.name, stem: x.heavenlyStem, branch: x.earthlyBranch, mutagen: x.mutagen, palaceNames: x.palaceNames, stars: x.stars });
  return { decadal: pick(h.decadal), age: { ...pick(h.age), nominalAge: h.age.nominalAge }, yearly: { ...pick(h.yearly), stars: h.yearly.stars }, monthly: pick(h.monthly), daily: pick(h.daily), solarDate: h.solarDate, lunarDate: h.lunarDate };
}
export { branchOfIndex as br };
