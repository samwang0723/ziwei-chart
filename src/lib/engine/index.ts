/**
 * 紫微評分管線（docs/algorithm/README.md）：
 *   ① placeHua → ② palaceBase（在 ④ 內按宮位讀取）→ ③ huaEffects → ④ routeDomains → ⑤ axesOf → ⑥ compose → ⑦ zwDisplay → ⑧ explain（起伏標籤、分數拆解，不改分數）
 * scorePeriod 執行 ①–⑤；⑥⑦ 由 fortune.ts 在組合年／十年與畫面結果時呼叫。
 */
import type { ZChart } from '../ziwei';
import { buildFrame, placeHua, tripleStack } from './placements';
import { huaEffects } from './huaEffects';
import { routeDomains } from './routing';
import { axesOf } from './axes';
import type { CatKey } from './config';
import type { Factor, Frame, HuaEffect, Placement, ScopeKind } from './types';

export interface PeriodScore {
  frame: Frame; placements: Placement[]; effects: Map<string, HuaEffect>;
  byCat: Partial<Record<CatKey, Factor[]>>; notes: string[]; axes: { g: number; x: number }; triple: boolean;
}
export function scorePeriod(c: ZChart, kind: ScopeKind, date: string, cats: CatKey[]): PeriodScore {
  const frame = buildFrame(c, kind, date);
  const placements = placeHua(frame);
  const effects = huaEffects(frame, placements);
  const triple = kind === 'year' && tripleStack(frame);
  const { byCat, notes } = routeDomains(frame, effects, cats, triple);
  return { frame, placements, effects, byCat, notes, axes: axesOf(byCat), triple };
}
export * from './config';
export * from './types';
export { buildFrame, makeFrame, placeHua, scoredLayers, stackTag, tripleStack, laiyinIndex, stemFly, SCOPE_NAME } from './placements';
export { palaceBaseItems, palaceBase, natalFeixing, shengNianJiPoints, jiSeverityOf } from './palaceBase';
export { huaEffects, starNuance, jiLayerWeight, stackMultOf, huaBasePts } from './huaEffects';
export { routeDomains, framePalace, isShaFactor, jiFactors, movingFeixing, dieGong } from './routing';
export { axesOf, loadLabel, bandText, LOAD_CATS } from './axes';
export { rawOf, layerPart, spillTerms, decadeRaw, clampValue } from './compose';
export { zwDisplay, statOf, scopeKappaOf, scoreMid, SCORE_SCALE, loadThreshold } from './scale';
export { saturate, softCap } from './saturate';
export * from './explain';
