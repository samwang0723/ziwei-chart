/**
 * ① 四化落點：把命盤與運限框架展開成「哪一層、哪顆星、化什麼、落在哪一宮、沖哪一宮、疊了幾層」。
 * 第 11 版（V4）：完整層級連動（年含大限、月含流年＋大限、日含流月＋流年＋大限），年帶大限流曜、月帶流年流曜；
 * 流命＝上一層命宮時，提升同時涵蓋入命與忌沖命；化祿另計同宮／對宮雙祿交馳。純函式，不計分。
 */
import type { ZChart } from '../ziwei';
import { horoscope, starLocator, opposite, palaceIndexFrom } from '../ziwei';
import { SIHUA, HUA } from '../consts';
import { CFG, type HuaKind } from './config';
import { ENGINE } from '../engineParams';
import type { Frame, Layer, LayerName, Placement, ScopeKind } from './types';

export const SCOPE_NAME: Record<ScopeKind, string> = { day: '流日', month: '流月', year: '流年', decade: '大限' };
const UPPER_NAME: Record<ScopeKind, LayerName | null> = { day: '流月', month: '流年', year: '大限', decade: null };
const UPPER_MING_NAME: Record<ScopeKind, string> = { decade: '本命命宮', year: '大限命宮', month: '流年命宮', day: '流月命宮' };

/** 運限框架：依 engine.json layers.byScope 建立跨層級計分層，並附大限／流年命宮供三盤疊宮使用。 */
export function buildFrame(c: ZChart, kind: ScopeKind, date: string): Frame {
  const h = horoscope(c, date);
  const sc = { day: h.daily, month: h.monthly, year: h.yearly, decade: h.decadal }[kind];
  const W = CFG.layers.byScope[kind] ?? {};
  const upOverride = ENGINE.zwUpperW !== CFG.layers.upperW ? ENGINE.zwUpperW : null;
  const wOf = (nm: LayerName, fallback: number) => (nm === UPPER_NAME[kind] && upOverride != null ? upOverride : (W[nm] ?? fallback));
  const layers: Layer[] = [];
  if (kind === 'decade') {
    layers.push({ stem: h.decadal.stem, weight: wOf('大限', 1), name: '大限', stars: h.decadal.stars, prefix: '運' });
    layers.push({ stem: c.yearStem, weight: wOf('生年', CFG.layers.birthW), name: '生年' });
  } else if (kind === 'year') {
    layers.push({ stem: h.yearly.stem, weight: wOf('流年', 1), name: '流年', stars: h.yearly.stars, prefix: '流' });
    layers.push({ stem: h.decadal.stem, weight: wOf('大限', CFG.layers.upperW), name: '大限', stars: h.decadal.stars, prefix: '運' });
    layers.push({ stem: c.yearStem, weight: CFG.layers.birthW, name: '生年', silent: true });
  } else if (kind === 'month') {
    layers.push({ stem: h.monthly.stem, weight: wOf('流月', 1), name: '流月', stars: h.monthly.stars, prefix: '月' });
    layers.push({ stem: h.yearly.stem, weight: wOf('流年', 0.6), name: '流年', stars: h.yearly.stars, prefix: '流' });
    layers.push({ stem: h.decadal.stem, weight: wOf('大限', 0.3), name: '大限' });
    layers.push({ stem: c.yearStem, weight: CFG.layers.birthW, name: '生年', silent: true });
  } else {
    layers.push({ stem: h.daily.stem, weight: wOf('流日', 1), name: '流日', stars: h.daily.stars, prefix: '日' });
    layers.push({ stem: h.monthly.stem, weight: wOf('流月', 0.55), name: '流月' });
    layers.push({ stem: h.yearly.stem, weight: wOf('流年', 0.35), name: '流年' });
    layers.push({ stem: h.decadal.stem, weight: wOf('大限', 0.15), name: '大限' });
    layers.push({ stem: c.yearStem, weight: CFG.layers.birthW, name: '生年', silent: true });
  }
  const upperMing = kind === 'decade' ? c.soulIndex : kind === 'year' ? h.decadal.index : kind === 'month' ? h.yearly.index : h.monthly.index;
  return {
    kind, c, h, date, layers, mingIdx: sc.index, scopeName: SCOPE_NAME[kind],
    upperMing, upperMingName: UPPER_MING_NAME[kind],
    decadalMing: h.decadal.index, yearlyMing: h.yearly.index,
    idxOf: (pn) => palaceIndexFrom(sc.index, pn),
  };
}
/** 手動組框架（檢視與測試用）：指定各層天干與本期命宮，不查運限 */
export function makeFrame(c: ZChart, layers: { stem: string; weight: number; name: string }[], mingIdx: number, opt: { kind?: ScopeKind; upperMing?: number; upperMingName?: string; decadalMing?: number; yearlyMing?: number } = {}): Frame {
  const Ls: Layer[] = layers.map((l) => ({ stem: l.stem, weight: l.weight, name: l.name as Layer['name'] }));
  if (!Ls.some((l) => l.name === '生年')) Ls.push({ stem: c.yearStem, weight: CFG.layers.birthW, name: '生年', silent: true });
  const kind = opt.kind ?? 'year';
  return {
    kind, c, h: null as any, date: '', layers: Ls, mingIdx, scopeName: SCOPE_NAME[kind],
    upperMing: opt.upperMing ?? -1, upperMingName: opt.upperMingName ?? UPPER_MING_NAME[kind],
    decadalMing: opt.decadalMing, yearlyMing: opt.yearlyMing,
    idxOf: (pn) => palaceIndexFrom(mingIdx, pn),
  };
}
export const scoredLayers = (f: Frame) => f.layers.filter((l) => !l.silent);

/** 同星同化在幾個層級出現（含生年） */
export function stackCount(f: Frame, star: string, hua: string): number {
  const k = HUA.indexOf(hua as any);
  return f.layers.filter((l) => SIHUA[l.stem]?.[k] === star).length;
}

/**
 * 全部四化落點。
 * - 流命＝上一層命宮時，上一層落在命宮的四化（或落在對宮沖命宮的化忌）視同本期（權重 1）。
 * - 化祿另記錄 palaceLuStack（同宮或對宮共有幾層化祿，供不同星雙祿同宮／交馳判斷）。
 */
export function placeHua(f: Frame): Placement[] {
  const loc = starLocator(f.c); const out: Placement[] = [];
  const overlap = f.kind !== 'decade' && f.mingIdx === f.upperMing;
  const upName = UPPER_NAME[f.kind];
  for (const L of f.layers) (SIHUA[L.stem] ?? []).forEach((star, k) => {
    const at = loc[star]; if (at == null) return;
    const hua = HUA[k] as HuaKind;
    const isUpper = upName ? L.name === upName : L.weight < 1 && L.name !== '生年';
    const promoted = overlap && isUpper && L.weight < 1 && (at === f.mingIdx || (hua === '忌' && at === opposite(f.mingIdx)));
    out.push({ id: `${L.name}|${star}|${hua}`, layer: L, star, hua, at, chong: opposite(at), stackN: stackCount(f, star, hua), weight: promoted ? 1 : L.weight, promoted });
  });
  for (const p of out) {
    if (p.hua !== '祿') continue;
    p.palaceLuStack = new Set(out.filter((x) => x.hua === '祿' && (x.at === p.at || x.at === p.chong)).map((x) => x.layer.name)).size;
  }
  return out;
}

/** 疊化標籤：雙疊「疊祿／疊權／疊科／雙忌」，三疊「三祿／三權／三科／三忌」 */
export function stackTag(n: number, hua: string): string {
  if (n >= 3) return ({ 祿: '三祿', 權: '三權', 科: '三科', 忌: '三忌' } as Record<string, string>)[hua];
  if (n >= 2) return hua === '忌' ? '雙忌' : ({ 祿: '疊祿', 權: '疊權', 科: '疊科' } as Record<string, string>)[hua];
  return '';
}
/** 三疊：流年、大限、生年天干相同（十年只有兩層，不算三疊） */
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
