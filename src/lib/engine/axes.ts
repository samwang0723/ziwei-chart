/**
 * ⑤ 吉凶雙軸：當期被引動的吉量 g 與凶量 x（能量單位，點數 ÷ unit）。
 * 每個來源事件（src：同一個四化落點、同一顆流曜、同一條飛星）只算一次，取它在各類別中最強的讀法；
 * 底盤（base）不算。兩軸都超過合成樣本第 70 百分位時，標「高承重」（吉 ≥ 凶）或「高波動」。
 */
import { CFG, SPILL_CATS, type CatKey } from './config';
import type { Factor, LoadInfo, ScopeKind } from './types';

export const LOAD_CATS: CatKey[] = ['總運', ...SPILL_CATS];
const r2 = (v: number) => +v.toFixed(2);

export function axesOf(byCat: Partial<Record<CatKey, Factor[]>>): { g: number; x: number } {
  const pos = new Map<string, number>(), neg = new Map<string, number>();
  for (const cat of LOAD_CATS) for (const f of byCat[cat] ?? []) {
    if (f.base || f.noRaw) continue;
    const k = f.src ?? f.label;
    if (f.value > 0) pos.set(k, Math.max(pos.get(k) ?? 0, f.value));
    else if (f.value < 0) neg.set(k, Math.max(neg.get(k) ?? 0, -f.value));
  }
  const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0) / CFG.unit;
  return { g: sum(pos), x: sum(neg) };
}

/** 在合成樣本十分位中的位置，寫成「前 30–40%」；最高、最低兩端寫「前 10% 內」「後 10% 內」 */
export function bandText(v: number, bands?: number[]): string | undefined {
  const qs = CFG.axes.bandQuantiles; if (!bands?.length || bands.length !== qs.length) return undefined;
  const k = bands.filter((b) => v >= b).length; // 超過幾個分位
  if (k === 0) return `後 ${Math.round(qs[0] * 100)}% 內`;
  if (k === qs.length) return `前 ${Math.round((1 - qs[k - 1]) * 100)}% 內`;
  return `前 ${Math.round((1 - qs[k]) * 100)}–${Math.round((1 - qs[k - 1]) * 100)}%`;
}

export function loadLabel(g: number, x: number, th?: { g: number; x: number; gBands?: number[]; xBands?: number[] }): LoadInfo {
  const gq = th?.g ?? Infinity, xq = th?.x ?? Infinity;
  const info: LoadInfo = { g: r2(g), x: r2(x), gq, xq, gPos: bandText(g, th?.gBands), xPos: bandText(x, th?.xBands) };
  if (g >= gq && x >= xq) {
    info.kind = g >= x ? '高承重' : '高波動';
    info.text = info.kind === '高承重'
      ? '高承重：機會與成就的力道大，壓力與耗損也同樣大。不是衰運，是責任加重、收穫也大的時期；要顧好身體與人際的底線。'
      : '高波動：吉凶都很強，但壓力略多於助力。事情多、變化快，先守住現金流、健康與關係，再談擴張。';
  }
  return info;
}
export type { ScopeKind };
