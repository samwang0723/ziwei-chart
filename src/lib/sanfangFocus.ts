/**
 * 盤面虛線（三方四正）從哪個宮畫出去。
 * 順序：點選的宮位 → 流日命宮 → 流月命宮 → 流年命宮 → 大限命宮 → 本命命宮。
 * 「有選」的條件與盤面上的大/年/月/日標籤一致：該層勾選且時間軸有選到該層。
 */
import type { ZChart, Horo, Scope } from './ziwei';
import type { Sel, Layers } from '../ui/ChartView';

export type FocusKind = '點選' | '流日' | '流月' | '流年' | '大限' | '本命';
export interface SanfangFocus { index: number; kind: FocusKind }

/** 某層運限的命宮所在宮位索引：先找 palaceNames 裡的「命宮」，找不到才用 scope.index。 */
export function scopeMingIndex(sc: Scope): number {
  const i = sc.palaceNames.indexOf('命宮');
  return i >= 0 ? i : sc.index;
}

export function sanfangFocus(c: ZChart, horo: Horo | null, sel: Sel, layers: Layers, selected: number | null): SanfangFocus {
  if (selected != null) return { index: selected, kind: '點選' };
  if (horo) {
    const monthlyOn = layers.monthly && !!sel.year && !!sel.month;
    if (monthlyOn && sel.day) return { index: scopeMingIndex(horo.daily), kind: '流日' };
    if (monthlyOn) return { index: scopeMingIndex(horo.monthly), kind: '流月' };
    if (layers.yearly && sel.year) return { index: scopeMingIndex(horo.yearly), kind: '流年' };
    if (layers.decadal) return { index: scopeMingIndex(horo.decadal), kind: '大限' };
  }
  return { index: c.soulIndex, kind: '本命' };
}
