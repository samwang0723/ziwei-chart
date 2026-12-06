/**
 * ⑥ 合成：
 *   規則分 raw = Σ 因子點數（單一因子 |v| ≤ factorCap）。
 *   總運外溢（對稱）：raw總運' = raw總運 + k·sd(總運pre)·[ max_i(w_i·z_i⁺) + min_i(w_i·z_i⁻) ]，
 *     i ∈ 工作、財運、愛情、健康、家庭，z_i 是該類的標準分；最好的一類往上拉、最差的一類往下拉，係數相同。
 *     這取代舊的「只扣不加」拖累、吉凶平衡下限與年運 40 分下限，也讓落在別宮的三疊豐收能反映到總運。
 *   十年：raw = structW·大限結構 + (1 − structW)·平均(各年 raw − 各年中屬於大限層的點數)；大限四化只算一次。
 */
import { CFG, SPILL_CATS, type CatKey } from './config';
import type { Factor, LayerName, ScopeKind } from './types';
import { statOf } from './scale';

export const clampValue = (v: number, cap = CFG.factorCap) => Math.max(-cap, Math.min(cap, v));
export function rawOf(factors: Factor[]): number { return factors.filter((f) => !f.noRaw).reduce((a, f) => a + clampValue(f.value), 0); }
/** 某一層級（例如大限）在這份因子清單中的點數 */
export function layerPart(factors: Factor[], layer: LayerName): number { return factors.filter((f) => !f.noRaw && f.layer === layer).reduce((a, f) => a + clampValue(f.value), 0); }

export interface SpillPart { cat: CatKey; z: number; term: number }
export function spillTerms(others: { cat: CatKey; raw: number }[], kind: ScopeKind): { up?: SpillPart; down?: SpillPart; delta: number } {
  const W = CFG.spill.weights; let up: SpillPart | undefined, down: SpillPart | undefined;
  for (const o of others) {
    if (!SPILL_CATS.includes(o.cat)) continue;
    const [m, s] = statOf(kind, o.cat); const z = (o.raw - m) / s; const term = z * (W[o.cat] ?? 1);
    if (term > 0 && (!up || term > up.term)) up = { cat: o.cat, z, term };
    if (term < 0 && (!down || term < down.term)) down = { cat: o.cat, z, term };
  }
  const sd = statOf(kind, '總運pre')[1];
  return { up, down, delta: CFG.spill.k * sd * ((up?.term ?? 0) + (down?.term ?? 0)) };
}
export function decadeRaw(structRaw: number | null, yearRawsExUpper: number[]): number {
  const mean = yearRawsExUpper.reduce((a, b) => a + b, 0) / (yearRawsExUpper.length || 1);
  if (structRaw == null) return mean;
  const w = CFG.decade.structW; return w * structRaw + (1 - w) * mean;
}
