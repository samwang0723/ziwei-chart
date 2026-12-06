/**
 * 產生 src/kb/scoreScale.json：每個「層級（日／月／年／十年）× 類別 × 系統（紫微／八字）」的原始規則分平均 μ 與標準差 sd，
 * 以及全站固定的倍率 κ（σ = κ·sd）。
 * 只用合成命盤（固定種子，出生年 1945–2015、男女交錯、時辰隨機），不用任何人的事件，也不看任何人的命盤。
 *
 * κ 的選法（固定程序，非擬合事件）：在合成樣本上，以預設權重算出綜合顯示分，取全部層級與類別合併後，
 * 讓 P10 靠近 25、P90 靠近 80（兩端的平方誤差和最小），從 κ = 0.30…3.00 每 0.01 搜尋。
 *
 * 平行跑（8 份）：for i in 0..7: SHARD=$i SHARDS=8 npx tsx scripts/gen-score-scale.mts
 * 合併：MERGE=1 SHARDS=8 npx tsx scripts/gen-score-scale.mts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, fortuneSpan, ziweiDecades, TOTAL_DRAG, TOTAL_X_CATS, type CatKey } from '../src/lib/fortune';
import { FortuneEnsembleSDK, DEFAULT_CONFIG, type Dimension } from '../src/scoring/ensemble';
import { syntheticBirths, ALL_CATS } from './audit-scoring-lib';

export const SEED = 20261207, N = Number(process.env.N || 480);
const SHARDS = Number(process.env.SHARDS || 1), SHARD = Number(process.env.SHARD || 0);
const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const file = (i: number) => `/tmp/scale-shard-${i}.json`;
const DIM: Record<CatKey, Dimension> = { 總運: 'overall', 工作: 'career', 財運: 'wealth', 愛情: 'relationship', 人際: 'relationship', 健康: 'health', 家庭: 'family', 父母: 'parents', 子女: 'children', 出行: 'travel' };
type Rec = { lv: string; v: Record<string, [number, number]> };
const LEVELS = ['day', 'month', 'year', 'decade'];

if (process.env.MERGE) {
  const recs: Rec[] = [];
  for (let i = 0; i < SHARDS; i++) recs.push(...(JSON.parse(readFileSync(file(i), 'utf8')) as Rec[]));
  const stat = (xs: number[]): [number, number] => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length); return [+m.toFixed(4), +sd.toFixed(4)]; };
  const stats: Record<string, [number, number]> = {}; const counts: Record<string, number> = {};
  const SIDES = ['ziwei', 'bazi'] as const;
  for (const lv of LEVELS) {
    const rs = recs.filter((r) => r.lv === lv); counts[lv] = rs.length;
    for (const cat of ALL_CATS) SIDES.forEach((side, si) => { const s = stat(rs.map((r) => r.v[cat][si])); stats[`${lv}|${cat}|${side}`] = s; if (cat === '總運') stats[`${lv}|總運pre|${side}`] = s; });
    // 總運：混入別類最差一項的拖累後再重算 μ、sd
    SIDES.forEach((side, si) => {
      const sdPre = stats[`${lv}|總運pre|${side}`][1];
      const adj = rs.map((r) => { let minS = 0; for (const c of TOTAL_X_CATS) { const [m, s] = stats[`${lv}|${c}|${side}`]; minS = Math.min(minS, (r.v[c][si] - m) / s); } r.v['總運adj'] ??= [0, 0]; const a = r.v['總運'][si] + TOTAL_DRAG * sdPre * minS; r.v['總運adj'][si] = a; return a; });
      stats[`${lv}|總運|${side}`] = stat(adj);
    });
  }
  const displays = (kappa: number) => {
    const sdk = new FortuneEnsembleSDK({ gamma: 0.2 }); const out: number[] = [];
    for (const r of recs) for (const cat of ALL_CATS) {
      const zs = cat === '總運' ? stats[`${r.lv}|總運|ziwei`] : stats[`${r.lv}|${cat}|ziwei`], bs = cat === '總運' ? stats[`${r.lv}|總運|bazi`] : stats[`${r.lv}|${cat}|bazi`];
      const [rz, rb] = cat === '總運' ? r.v['總運adj'] : r.v[cat];
      const e = sdk.evaluateDimension(DIM[cat], { ziwei: rz, bazi: rb }, { ziweiStats: { mean: zs[0], stdDev: zs[1] * kappa }, baziStats: { mean: bs[0], stdDev: bs[1] * kappa } });
      out.push(50 + e.finalScore / 2);
    }
    return out.sort((a, b) => a - b);
  };
  const q = (xs: number[], p: number) => xs[Math.min(xs.length - 1, Math.round(p * (xs.length - 1)))];
  let best = { k: 1, err: 1e9 };
  const sub = recs.length > 20000 ? 1 : 1; void sub;
  for (let k = 30; k <= 300; k += 2) { const d = displays(k / 100); const err = (q(d, 0.1) - 25) ** 2 + (q(d, 0.9) - 80) ** 2; if (err < best.err) best = { k: k / 100, err }; }
  const d = displays(best.k);
  console.log('kappa', best.k, 'P5/10/25/50/75/90/95', [0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95].map((p) => q(d, p).toFixed(1)).join(' '));
  writeFileSync('src/kb/scoreScale.json', JSON.stringify({ version: 3, seed: SEED, charts: N, generator: 'scripts/gen-score-scale.mts', samples: counts, kappa: best.k, stats }));
} else {
  const births = syntheticBirths(N, SEED);
  const out: Rec[] = [];
  const put = (lv: string, r: any) => { const v: Rec['v'] = {}; for (const c of r.cats) v[c.key] = [+c.ziwei.raw.toFixed(3), +c.bazi.raw.toFixed(3)]; out.push({ lv, v }); };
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
