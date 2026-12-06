/**
 * 唯一的飽和機制：同一規則族群（例如同一宮的飛星修正、同一類別的落宮論事）的合計 S，
 * 以軟上限 C·tanh(S/C) 收斂，各因子等比縮放。小量幾乎不變（S = C/4 時只縮 2%），大量平滑趨近 ±C。
 * 取代過去各規則各自的硬上限（±10、±12、±8、±6、±4…）。
 */
import type { Factor } from './types';
export const softCap = (s: number, cap: number) => cap * Math.tanh(s / cap);
export function saturate(list: Factor[], cap: number, family: string): Factor[] {
  const sum = list.reduce((a, b) => a + b.value, 0);
  if (!sum || !list.length) return list;
  const k = softCap(sum, cap) / sum;
  if (Math.abs(1 - k) < 0.005) return list;
  return list.map((f) => ({ ...f, value: +(f.value * k).toFixed(2), why: `${f.why}（${family}合計 ${sum.toFixed(1)} 點，以 ±${cap} 軟上限飽和為 ${(sum * k).toFixed(1)}）` }));
}
