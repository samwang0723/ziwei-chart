/**
 * 擬合各層級校正表（CAL）與十年校正表（SPAN_CAL）。只用合成命盤（固定種子，與審核用的種子不同）。
 * 用法：N=60 npx tsx scripts/fit-calibration.mts > /tmp/cal.ts
 */
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, ziweiDecades, CAL, CAL_P, calibrateNet, toU, spanR, SPAN_CAL, SCORE_FLOOR, SCORE_CEIL, type CatKey, type ScopeKind } from '../src/lib/fortune';
import { syntheticBirths, ALL_CATS } from './audit-scoring-lib';

const N = Number(process.env.N || 60);
const births = syntheticBirths(N, 777);
const A = Math.atanh(CAL_P);
const nets: Record<string, number[]> = {};
const add = (k: string, v: number | undefined, times = 1) => { if (v == null) return; for (let i = 0; i < times; i++) (nets[k] ??= []).push(v); };
type YearRec = { y: number; n: Record<string, number> };
type DecRec = { years: number[]; struct: { n: number; nets: Record<string, number> }[] };
const perChart: { years: YearRec[]; decs: DecRec[] }[] = [];
const t0 = Date.now();
for (const B of births) {
  const nb = normalizeBirth({ calendar: 'solar', year: B.y, month: B.m, day: B.d, hour: B.h, minute: B.mi });
  const zw = buildZiwei(nb.solarStr, nb.timeIndex, B.g); const bz = buildBazi(B.y, B.m, B.d, B.h, B.mi, B.g);
  const push = (kind: string, r: any, times = 1) => { const o: Record<string, number> = {}; for (const c of r.cats) for (const side of ['ziwei', 'bazi']) { add(`${kind}:${c.key}:${side}`, c[side].net, times); o[`${c.key}:${side}`] = c[side].net; } return o; };
  const d0 = new Date(2026, 0, 1);
  for (let i = 0; i < 60; i++) { const d = new Date(d0); d.setDate(d0.getDate() + i * 6); push('day', fortune(zw, bz, 'day', { date: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` }, ALL_CATS)); }
  for (const year of [2025, 2026, 2027]) for (let m = 1; m <= 12; m++) push('month', fortune(zw, bz, 'month', { year, lunarMonth: m }, ALL_CATS));
  const years: YearRec[] = [];
  for (let y = B.y + 5; y <= B.y + 85; y++) years.push({ y, n: push('year', fortune(zw, bz, 'year', { year: y }, ALL_CATS)) });
  const structCache = new Map<string, Record<string, number>>();
  const structOf = (y: number) => {
    const dl = ziweiDecades(zw).find((d) => y >= d.startYear && y <= d.endYear); const dy = bz.dayun.find((d) => y >= d.startYear && y <= d.endYear);
    if (!dl) return undefined;
    const k = `${dl.index}|${dy?.gz}|${dy?.startYear}`;
    if (!structCache.has(k)) structCache.set(k, push('decade', fortune(zw, bz, 'decade', { structural: true, decadeIndex: dl.index, anchorDate: `${y}-7-1`, startYear: y, endYear: y }, ALL_CATS), 0) as any);
    return { k, nets: structCache.get(k)! };
  };
  const decs: DecRec[] = [];
  for (const d of ziweiDecades(zw)) {
    if (d.startYear > B.y + 85) continue;
    const ys: number[] = []; const groups = new Map<string, { n: number; nets: Record<string, number> }>();
    for (let y = d.startYear; y <= d.endYear; y++) { const s = structOf(y); if (!s) continue; ys.push(y); const g = groups.get(s.k) ?? { n: 0, nets: s.nets }; g.n++; groups.set(s.k, g); }
    decs.push({ years: ys, struct: [...groups.values()] });
    for (const g of groups.values()) for (const [k, v] of Object.entries(g.nets)) add(`decade:${k}`, v, g.n);
  }
  perChart.push({ years, decs });
  console.error(B.id, ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
const q = (xs: number[], p: number) => { const a = [...xs].sort((x, y) => x - y); const i = (a.length - 1) * p; const lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); };
const sd = (xs: number[]) => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length); };
const fit = (xs: number[]) => { const p10 = q(xs, 0.1), p50 = q(xs, 0.5), p90 = q(xs, 0.9); return { mid: +p50.toFixed(3), lo: +Math.max(0.3, (p50 - p10) / A).toFixed(3), hi: +Math.max(0.3, (p90 - p50) / A).toFixed(3) }; };
const order: ScopeKind[] = ['day', 'month', 'year', 'decade'];
const newCal: Record<string, { mid: number; lo: number; hi: number }> = {};
for (const kind of order) for (const cat of ALL_CATS) for (const side of ['ziwei', 'bazi']) { const k = `${kind}:${cat}:${side}`; if (nets[k]?.length) newCal[k] = fit(nets[k]); }
for (const k of Object.keys(CAL)) delete (CAL as any)[k];
Object.assign(CAL, newCal);
// 十年：用新 CAL 換算各年分數，算 s1、s10、sS，再擬合 R 的分布
const sideScore = (net: number, kind: ScopeKind, cat: CatKey, side: 'ziwei' | 'bazi') => Math.round(Math.max(SCORE_FLOOR, Math.min(SCORE_CEIL, calibrateNet(net, kind, cat, side))));
const newSpan: Record<string, any> = {};
for (const cat of ALL_CATS) for (const side of ['ziwei', 'bazi'] as const) {
  const k = `${cat}:${side}`; const u1: number[] = [], um: number[] = [], us: number[] = [], n: number[] = [];
  for (const ch of perChart) {
    const uy = new Map(ch.years.map((r) => [r.y, toU(sideScore(r.n[k], 'year', cat, side))]));
    for (const v of uy.values()) u1.push(v);
    for (const d of ch.decs) {
      const vals = d.years.map((y) => uy.get(y)).filter((x): x is number => x != null); if (vals.length < 5) continue;
      um.push(vals.reduce((a, b) => a + b, 0) / vals.length); n.push(vals.length);
      const tot = d.struct.reduce((a, g) => a + g.n, 0);
      us.push(d.struct.reduce((a, g) => a + toU(sideScore(g.nets[k], 'decade', cat, side)) * g.n, 0) / tot);
    }
  }
  const p = { s1: +sd(u1).toFixed(4), s10: +sd(um).toFixed(4), sS: +sd(us).toFixed(4), mid: 0, lo: 1, hi: 1 };
  SPAN_CAL[k] = p;
  const R = um.map((m, i) => spanR(m, us[i], n[i], cat, side));
  const f = fit(R);
  newSpan[k] = { ...p, ...f };
  const cm = (() => { const ma = um.reduce((a, b) => a + b, 0) / um.length, mb = us.reduce((a, b) => a + b, 0) / us.length; let c = 0; for (let i = 0; i < um.length; i++) c += (um[i] - ma) * (us[i] - mb); return c / um.length / sd(um) / sd(us); })();
  console.error(`span ${k}: r(mean,struct)=${cm.toFixed(2)}`);
}
console.log('export const CAL: Record<string, { mid: number; lo: number; hi: number }> = {');
for (const [k, v] of Object.entries(newCal)) console.log(`  '${k}': { mid: ${v.mid.toFixed(3)}, lo: ${v.lo.toFixed(3)}, hi: ${v.hi.toFixed(3)} },`);
console.log('};');
console.log('export const SPAN_CAL: Record<string, { s1: number; s10: number; sS: number; mid: number; lo: number; hi: number }> = {');
for (const [k, v] of Object.entries(newSpan)) console.log(`  '${k}': { s1: ${v.s1.toFixed(3)}, s10: ${v.s10.toFixed(3)}, sS: ${v.sS.toFixed(3)}, mid: ${v.mid.toFixed(3)}, lo: ${v.lo.toFixed(3)}, hi: ${v.hi.toFixed(3)} },`);
console.log('};');
