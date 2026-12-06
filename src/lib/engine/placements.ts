/**
 * ① 四化落點：把命盤與運限框架展開成「哪一層、哪顆星、化什麼、落在哪一宮、沖哪一宮、疊了幾層」。
 * 也提供宮干飛化（stemFly）與來因宮（laiyinIndex）。純函式，不計分。
 */
import type { ZChart } from '../ziwei';
import { horoscope, starLocator, opposite, palaceIndexFrom } from '../ziwei';
import { SIHUA, HUA } from '../consts';
import { CFG, type HuaKind } from './config';
import { ENGINE } from '../engineParams';
import type { Frame, Layer, Placement, ScopeKind } from './types';

export const SCOPE_NAME: Record<ScopeKind, string> = { day: '流日', month: '流月', year: '流年', decade: '大限' };
const FLOW_PREFIX: Record<ScopeKind, string> = { day: '日', month: '月', year: '流', decade: '運' };
const UPPER_NAME = { day: '流月', month: '流年', year: '大限' } as const;
const UPPER_MING_NAME: Record<ScopeKind, string> = { decade: '本命命宮', year: '大限命宮', month: '流年命宮', day: '流月命宮' };

/** 運限框架：本期層（權重 1）＋上一層（ENGINE.zwUpperW）；十年為大限＋生年（layers.birthW）。年／月／日另附 silent 生年層。 */
export function buildFrame(c: ZChart, kind: ScopeKind, date: string): Frame {
  const h = horoscope(c, date);
  const sc = { day: h.daily, month: h.monthly, year: h.yearly, decade: h.decadal }[kind];
  const upper = { day: h.monthly, month: h.yearly, year: h.decadal, decade: null }[kind];
  const layers: Layer[] = [{ stem: sc.stem, weight: 1, name: SCOPE_NAME[kind] as Layer['name'], stars: sc.stars, prefix: FLOW_PREFIX[kind] }];
  if (upper) layers.push({ stem: upper.stem, weight: ENGINE.zwUpperW, name: UPPER_NAME[kind as 'day'] });
  layers.push({ stem: c.yearStem, weight: CFG.layers.birthW, name: '生年', silent: kind !== 'decade' });
  const upperMing = kind === 'decade' ? c.soulIndex : kind === 'year' ? h.decadal.index : kind === 'month' ? h.yearly.index : h.monthly.index;
  return { kind, c, h, date, layers, mingIdx: sc.index, scopeName: SCOPE_NAME[kind], upperMing, upperMingName: UPPER_MING_NAME[kind], idxOf: (pn) => palaceIndexFrom(sc.index, pn) };
}
/** 手動組框架（檢視與測試用）：指定各層天干與本期命宮，不查運限 */
export function makeFrame(c: ZChart, layers: { stem: string; weight: number; name: string }[], mingIdx: number, opt: { kind?: ScopeKind; upperMing?: number; upperMingName?: string } = {}): Frame {
  const Ls: Layer[] = layers.map((l) => ({ stem: l.stem, weight: l.weight, name: l.name as Layer['name'] }));
  if (!Ls.some((l) => l.name === '生年')) Ls.push({ stem: c.yearStem, weight: CFG.layers.birthW, name: '生年', silent: true });
  const kind = opt.kind ?? 'year';
  return { kind, c, h: null as any, date: '', layers: Ls, mingIdx, scopeName: SCOPE_NAME[kind], upperMing: opt.upperMing ?? -1, upperMingName: opt.upperMingName ?? UPPER_MING_NAME[kind], idxOf: (pn) => palaceIndexFrom(mingIdx, pn) };
}
export const scoredLayers = (f: Frame) => f.layers.filter((l) => !l.silent);

/** 同星同化在幾個層級出現（含生年） */
export function stackCount(f: Frame, star: string, hua: string): number {
  const k = HUA.indexOf(hua as any);
  return f.layers.filter((l) => SIHUA[l.stem]?.[k] === star).length;
}

/**
 * 全部四化落點。流命＝上一層命宮（例如流年命宮走到大限命宮）時，上一層落在這一宮的四化視同本期（權重 1），
 * 這取代舊的「流命疊大命」加分（同一份四化不再另加一次）。
 */
export function placeHua(f: Frame): Placement[] {
  const loc = starLocator(f.c); const out: Placement[] = [];
  const overlap = f.kind !== 'decade' && f.mingIdx === f.upperMing;
  for (const L of f.layers) (SIHUA[L.stem] ?? []).forEach((star, k) => {
    const at = loc[star]; if (at == null) return;
    const hua = HUA[k] as HuaKind;
    const promoted = overlap && L.weight < 1 && L.name !== '生年' && at === f.mingIdx;
    out.push({ id: `${L.name}|${star}|${hua}`, layer: L, star, hua, at, chong: opposite(at), stackN: stackCount(f, star, hua), weight: promoted ? 1 : L.weight, promoted });
  });
  return out;
}

/** 疊化標籤：雙疊「疊祿／疊權／疊科／雙忌」，三疊「三祿／三權／三科／三忌」 */
export function stackTag(n: number, hua: string): string {
  if (n >= 3) return ({ 祿: '三祿', 權: '三權', 科: '三科', 忌: '三忌' } as Record<string, string>)[hua];
  if (n >= 2) return hua === '忌' ? '雙忌' : ({ 祿: '疊祿', 權: '疊權', 科: '疊科' } as Record<string, string>)[hua];
  return '';
}
/** 三疊：本期天干＝上一層天干＝生年天干（十年只有兩層，不算三疊） */
export function tripleStack(f: Frame): boolean {
  const moving = f.layers.filter((l) => l.name !== '生年');
  return moving.length >= 2 && moving.every((l) => l.stem === f.c.yearStem);
}

/** 來因宮：與生年天干同干的宮位；甲、乙年各有兩宮同干，取寅卯起算的那一宮（不取子、丑）。 */
export function laiyinIndex(c: ZChart): number {
  const hits = c.palaces.filter((p) => p.stem === c.yearStem);
  if (!hits.length) return -1;
  return (hits.find((p) => p.branch !== '子' && p.branch !== '丑') ?? hits[0]).index;
}
/** 某宮宮干的四化落點 */
export function stemFly(c: ZChart, stem: string): { hua: string; star: string; at: number }[] {
  const loc = starLocator(c);
  return (SIHUA[stem] ?? []).map((star, k) => ({ hua: HUA[k], star, at: loc[star] ?? -1 })).filter((x) => x.at >= 0);
}
export { opposite };
