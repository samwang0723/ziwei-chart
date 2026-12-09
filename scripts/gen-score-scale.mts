/**
 * 產生 src/kb/scoreScale.json：每個「層級（日／月／年／十年）× 類別」的紫微規則層原始分平均 μ 與標準差 sd，
 * 以及全站固定的倍率 κ（σ = κ·sd）。
 * 只用合成命盤（固定種子，出生年 1945–2015、男女交錯、時辰隨機），不用任何人的事件，也不看任何人的命盤。
 *
 * κ 的選法（固定程序，非擬合事件）：在合成樣本上算出紫微顯示分 50＋50·tanh((raw−μ)/(κ·sd))，
 * 取全部層級與類別合併後，讓 P10 靠近 25、P90 靠近 80（兩端的平方誤差和最小），從 κ = 0.30…3.00 每 0.02 搜尋。
 * 因為 tanh 是對稱的，而 25、80 離 50 的距離不同，無法同時剛好壓到兩端，會記下實際分位。
 *
 * 平行跑（8 份）：for i in 0..7: SHARD=$i SHARDS=8 npx tsx scripts/gen-score-scale.mts
 * 合併：MERGE=1 SHARDS=8 npx tsx scripts/gen-score-scale.mts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, fortuneSpan, ziweiDecades, TOTAL_X_CATS } from '../src/lib/fortune';
import { CFG } from '../src/lib/engine/config';
import { syntheticBirths, ALL_CATS } from './audit-scoring-lib';

export const SEED = 20261207, N = Number(process.env.N || 480);
const SHARDS = Number(process.env.SHARDS || 1), SHARD = Number(process.env.SHARD || 0);
const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const file = (i: number) => join(tmpdir(), `scale-shard-${i}.json`);
type Rec = { lv: string; v: Record<string, number> };
const LEVELS = ['day', 'month', 'year', 'decade'];

if (process.env.MERGE) {
  const recs: Rec[] = [];
  for (let i = 0; i < SHARDS; i++) recs.push(...(JSON.parse(readFileSync(file(i), 'utf8')) as Rec[]));
  const stat = (xs: number[]): [number, number] => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length); return [+m.toFixed(4), +sd.toFixed(4)]; };
  const stats: Record<string, [number, number]> = {}; const counts: Record<string, number> = {};
  for (const lv of LEVELS) {
    const rs = recs.filter((r) => r.lv === lv); counts[lv] = rs.length;
    for (const cat of ALL_CATS) {
      const s = stat(rs.map((r) => r.v[cat]));
      stats[`${lv}|${cat}|ziwei`] = s;
      if (cat === '總運') stats[`${lv}|總運pre|ziwei`] = s;
    }
    const sdPre = stats[`${lv}|總運pre|ziwei`][1];
    const adj = rs.map((r) => {
      // 總運外溢（對稱，與 engine/compose.ts spillTerms 相同）：最強一類往上帶、最弱一類往下拉
      let up = 0, down = 0;
      for (const c of TOTAL_X_CATS) { const [m, s] = stats[`${lv}|${c}|ziwei`]; const t = ((r.v[c] - m) / s) * (CFG.spill.weights[c] ?? 1); up = Math.max(up, t); down = Math.min(down, t); }
      const a = r.v['總運'] + CFG.spill.k * sdPre * (up + down);
      r.v['總運adj'] = a;
      return a;
    });
    stats[`${lv}|總運|ziwei`] = stat(adj);
  }
  const mid = CFG.scale.mid ?? 60;
  const upSpan = 100 - mid, dnSpan = mid - CFG.scale.floor;
  const displays = (kappa: number) => {
    const out: number[] = [];
    for (const r of recs) for (const cat of ALL_CATS) {
      const [mu, sd] = cat === '總運' ? stats[`${r.lv}|總運|ziwei`] : stats[`${r.lv}|${cat}|ziwei`];
      const raw = cat === '總運' ? r.v['總運adj'] : r.v[cat];
      const z = Math.tanh((raw - mu) / (sd * kappa));
      out.push(mid + (z >= 0 ? upSpan : dnSpan) * z);
    }
    return out.sort((a, b) => a - b);
  };
  const q = (xs: number[], p: number) => xs[Math.min(xs.length - 1, Math.round(p * (xs.length - 1)))];
  let best = { k: 1, err: 1e9 };
  const [k0, k1, ks] = CFG.scale.kappaGrid;
  for (let i = 0; k0 + i * ks <= k1 + 1e-9; i++) { const k = +(k0 + i * ks).toFixed(2); const d = displays(k); const err = (q(d, 0.1) - CFG.scale.targetP10) ** 2 + (q(d, 0.9) - CFG.scale.targetP90) ** 2; if (err < best.err) best = { k, err }; }
  const d = displays(best.k);
  console.log('kappa', best.k, 'P5/10/25/50/75/90/95', [0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95].map((p) => q(d, p).toFixed(1)).join(' '));
  // 吉凶雙軸門檻：各層級吉量、凶量的第 70 百分位（engine.json axes.quantile）
  const load: Record<string, { g: number; x: number; gBands: number[]; xBands: number[] }> = {};
  for (const lv of LEVELS) {
    const rs = recs.filter((r) => r.lv === lv);
    const g = rs.map((r) => r.v._G).sort((a, b) => a - b), x = rs.map((r) => r.v._X).sort((a, b) => a - b);
    load[lv] = { g: +q(g, CFG.axes.quantile).toFixed(3), x: +q(x, CFG.axes.quantile).toFixed(3), gBands: CFG.axes.bandQuantiles.map((p) => +q(g, p).toFixed(3)), xBands: CFG.axes.bandQuantiles.map((p) => +q(x, p).toFixed(3)) };
    const both = rs.filter((r) => r.v._G >= load[lv].g && r.v._X >= load[lv].x).length;
    console.log('load', lv, { g: load[lv].g, x: load[lv].x }, 'both-high share', (both / rs.length).toFixed(3));
  }
  writeFileSync('src/kb/scoreScale.json', JSON.stringify({ version: 11, engine: CFG.version, seed: SEED, charts: N, generator: 'scripts/gen-score-scale.mts', samples: counts, kappa: best.k, stats, load }));
} else {
  const births = syntheticBirths(N, SEED);
  const out: Rec[] = [];
  const put = (lv: string, r: any) => { const v: Rec['v'] = {}; for (const c of r.cats) { v[c.key] = +c.ziwei.raw.toFixed(3); v[`${c.key}#p`] = +c.ziwei.pos.toFixed(3); v[`${c.key}#n`] = +c.ziwei.neg.toFixed(3); } v._G = r.load?.g ?? 0; v._X = r.load?.x ?? 0; out.push({ lv, v }); };
  const t0 = Date.now();
  births.forEach((B, idx) => {
    if (idx % SHARDS !== SHARD) return;
    const r = rng(SEED * 7 + idx);
    const nb = normalizeBirth({ calendar: 'solar', year: B.y, month: B.m, day: B.d, hour: B.h, minute: B.mi });
    const zw = buildZiwei(nb.solarStr, nb.timeIndex, B.g), bz = buildBazi(B.y, B.m, B.d, B.h, B.mi, B.g);
    for (let i = 0; i < 60; i++) { const dt = new Date(B.y + 5 + Math.floor(r() * 80), Math.floor(r() * 12), 1 + Math.floor(r() * 28)); put('day', fortune(zw, bz, 'day', { date: `${dt.getFullYear()}-${dt.getMonth() + 1}-${dt.getDate()}` }, ALL_CATS)); }
    for (let i = 0; i < 30; i++) put('month', fortune(zw, bz, 'month', { year: B.y + 5 + Math.floor(r() * 80), lunarMonth: 1 + Math.floor(r() * 12) }, ALL_CATS));
    for (let y = B.y + 5; y <= B.y + 85; y++) put('year', fortune(zw, bz, 'year', { year: y }, ALL_CATS));
    for (const d of ziweiDecades(zw)) { if (d.startYear > B.y + 90) continue; put('decade', fortuneSpan(zw, bz, d.startYear, d.endYear, ALL_CATS, undefined, false)); }
    console.error(`shard ${SHARD} chart ${idx}`, ((Date.now() - t0) / 1000).toFixed(0) + 's');
  });
  writeFileSync(file(SHARD), JSON.stringify(out));
}
