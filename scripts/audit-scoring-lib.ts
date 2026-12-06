/** 審核與擬合共用：合成命盤產生器（固定種子）。 */
import type { CatKey } from '../src/lib/fortune';
export const ALL_CATS: CatKey[] = ['總運', '工作', '財運', '愛情', '健康', '家庭', '人際', '出行', '父母', '子女'];
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function syntheticBirths(n: number, seed = 20261206) {
  const r = rng(seed); const out: { id: string; y: number; m: number; d: number; h: number; mi: number; g: '男' | '女' }[] = [];
  for (let i = 0; i < n; i++) {
    const y = 1945 + Math.floor(r() * 71), m = 1 + Math.floor(r() * 12), d = 1 + Math.floor(r() * 28);
    out.push({ id: `s${String(i + 1).padStart(2, '0')}`, y, m, d, h: Math.floor(r() * 24), mi: Math.floor(r() * 60), g: i % 2 ? '女' : '男' });
  }
  return out;
}
