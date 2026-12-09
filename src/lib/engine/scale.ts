/**
 * ⑦ 顯示分：規則分（點）依「層級 × 類別」的 μ、σ 標準化：
 *   z = tanh((raw − μ) / (κ·sd))，正向幅度 50（50→98）、負向幅度 50−floor（50→20，平滑收斂、不貼底），限制在 floor–ceil。
 * μ、sd、κ 與雙軸門檻都來自 src/kb/scoreScale.json（scripts/gen-score-scale.mts 以固定種子的合成命盤產生）。
 */
import SCALE from '../../kb/scoreScale.json';
import { CFG, type CatKey } from './config';
import type { ScopeKind } from './types';

export const SCORE_SCALE = SCALE as unknown as { version: number; kappa: number; stats: Record<string, [number, number]>; load?: Record<string, { g: number; x: number; gBands?: number[]; xBands?: number[] }> };
const FALLBACK: [number, number] = [0, 40];
export const statOf = (kind: ScopeKind, cat: CatKey | '總運pre'): [number, number] => SCORE_SCALE.stats[`${kind}|${cat}|ziwei`] ?? FALLBACK;
export const clampDisp = (v: number) => Math.max(CFG.scale.floor, Math.min(CFG.scale.ceil, Math.round(v)));
export const scoreMid = () => CFG.scale.mid ?? 60;
export const scopeKappaOf = (kind: ScopeKind) => (SCORE_SCALE.kappa || 1) * (CFG.scale.scopeKappa?.[kind] ?? 1);
export function zwDisplay(raw: number, kind: ScopeKind, cat: CatKey, zKey?: CatKey | '總運pre') {
  const [m, s] = statOf(kind, zKey ?? cat);
  const mid = scoreMid();
  const z = Math.tanh((raw - m) / (Math.max(s, 1e-9) * scopeKappaOf(kind)));
  const span = z >= 0 ? 100 - mid : mid - CFG.scale.floor;
  return { score: clampDisp(mid + span * z), z: +z.toFixed(4), raw };
}
export const loadThreshold = (kind: ScopeKind) => SCORE_SCALE.load?.[kind];
