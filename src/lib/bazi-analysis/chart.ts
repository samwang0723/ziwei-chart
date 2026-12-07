/**
 * 把使用者原式裡寫死的 USER_CHART 換成「每張盤自己推」：
 *  - natalZhi / dayZhi：原局四支、日支
 *  - kongWang：日柱旬空（另算年柱旬空，給空亡解讀用）
 *  - tiaohouGan：《窮通寶鑑》日干 × 月支，取前兩個用神
 *  - wuxingScore：沿用本站八字頁的扶抑喜忌（calcYongshen），換成 -20..+20 的分數
 */
import KB from '../../kb/baziAnalysis.json';
import type { BaZi } from '../bazi';
import { isWeakStrength, inNeutralBand, groupOfElement } from '../bazi';
import { STEM_ELEMENT, BRANCH_ELEMENT } from '../consts';
import type { AnalysisChart, Element } from './score';

export const ELS: Element[] = ['木', '火', '土', '金', '水'];
export const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
export const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

export type ElGradeName = '喜用' | '次喜' | '閒' | '輕忌' | '忌';
export interface ElDerivation { el: Element; group: string; grade: ElGradeName; score: number; steps: string[] }
export interface DerivedChart extends AnalysisChart {
  yearKong: string[];
  tiaohouAll: string[];
  derivation: ElDerivation[];
  neutral: boolean;
  weak: boolean;
}

export function tiaohouFull(dm: string, monthZhi: string): string[] {
  const t = (KB.tiaohou as Record<string, Record<string, string>>)[dm]?.[monthZhi] ?? '';
  return [...t];
}

/** 原局（四干＋所有藏干）出現過的五行。 */
export function elementsPresent(bz: BaZi): Set<string> {
  const s = new Set<string>();
  bz.pillars.forEach((p) => { s.add(STEM_ELEMENT[p.gan]); p.hidden.forEach((h) => s.add(STEM_ELEMENT[h])); });
  return s;
}
/** 明面五行：四天干＋四地支本氣。 */
export function elementsVisible(bz: BaZi): Record<string, number> {
  const c: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  bz.pillars.forEach((p, i) => { if (i !== 2) c[STEM_ELEMENT[p.gan]]++; c[BRANCH_ELEMENT[p.zhi]]++; });
  c[STEM_ELEMENT[bz.dayMaster]]++;
  return c;
}

export function deriveChart(bz: BaZi): DerivedChart {
  const W = KB.wuxing;
  const dm = bz.dayMaster;
  const natalZhi = bz.pillars.map((p) => p.zhi);
  const tiaohouAll = tiaohouFull(dm, bz.pillars[1].zhi);
  const tiaohouGan = tiaohouAll.slice(0, KB.tiaohouTake);
  const neutral = inNeutralBand(bz.strength);
  const weak = isWeakStrength(bz.strength);
  const fav = bz.yongshen.favorable;
  const present = elementsPresent(bz);

  const derivation: ElDerivation[] = ELS.map((el) => {
    const steps: string[] = [];
    const group = groupOfElement(dm, el);
    const tiao = tiaohouGan.filter((g) => STEM_ELEMENT[g] === el);
    let grade: ElGradeName;
    let score: number;
    if (fav.includes(el)) {
      grade = neutral ? '次喜' : '喜用';
      score = W.grade[grade];
      steps.push(`扶抑${neutral ? '（中和帶）' : ''}取為${grade} ${score > 0 ? '+' : ''}${score}`);
      if (!present.has(el)) { score += W.missingFavBonus; steps.push(`原局四干藏干都缺${el}，喜而缺者略高 +${W.missingFavBonus}`); }
    } else if (tiao.length) {
      grade = '輕忌';
      score = neutral ? W.tiaohouSoftNeutral : W.tiaohouSoftJi;
      steps.push(`扶抑為忌，但${tiao.join('')}是調候用神，扣較輕 ${score}`);
    } else {
      grade = neutral ? '輕忌' : '忌';
      score = W.grade[grade];
      steps.push(`扶抑${neutral ? '（中和帶）' : ''}取為${grade} ${score}`);
      const child = SHENG[el];
      if (fav.includes(child)) { score += W.jiFeedsXiRelief; steps.push(`${el}生${child}（喜用），忌中有生喜之情 +${W.jiFeedsXiRelief}`); }
    }
    score = Math.max(-W.clamp, Math.min(W.clamp, score));
    return { el, group, grade, score, steps };
  });
  const wuxingScore = Object.fromEntries(derivation.map((d) => [d.el, d.score])) as Record<Element, number>;
  return {
    natalZhi, dayZhi: bz.pillars[2].zhi,
    kongWang: [...bz.pillars[2].xunkong], yearKong: [...bz.pillars[0].xunkong],
    tiaohouGan, tiaohouAll, wuxingScore, derivation, neutral, weak,
  };
}
