/**
 * 運限流曜（大限／流年／流月／流日 四層）：祿存、擎羊、陀羅、文昌、文曲、天魁、天鉞、天馬、紅鸞、天喜。
 * 位置由 iztro 依運限天干地支算出；這裡負責：
 *  1. 統一稱呼成「大X／年X／月X／日X」（iztro 原名為 運X／流X／月X／日X）
 *  2. 依各層是否選取，決定畫面上要顯示哪些層
 *  3. expectedFlow()：不依賴 iztro、按通行口訣獨立推出的位置，給測試對照用
 */
import type { Horo } from './ziwei';
import { BRANCHES } from './consts';

export type FlowLayer = 'd' | 'y' | 'm' | 'r';
export interface FlowStar { name: string; layer: FlowLayer; bad: boolean }
export const FLOW_PREFIX: Record<FlowLayer, string> = { d: '大', y: '年', m: '月', r: '日' };
export const FLOW_LAYER_NAME: Record<FlowLayer, string> = { d: '大限', y: '流年', m: '流月', r: '流日' };

/** iztro 星名 → 統一稱呼（只改前綴字，後面的星名不變） */
export function flowLabel(raw: string, layer: FlowLayer): string {
  if (layer === 'd') return raw.replace(/^運/, '大');
  if (layer === 'y') return raw.replace(/^流/, '年');
  return raw;
}
export const isFlowBad = (label: string) => /羊|陀/.test(label);

export interface FlowShow { decadal: boolean; yearly: boolean; monthly: boolean; daily: boolean }

/** 每個宮位 index 要顯示的流曜（依 大→年→月→日 排列） */
export function flowStarsByPalace(horo: Horo | null, show: FlowShow): Record<number, FlowStar[]> {
  const out: Record<number, FlowStar[]> = {};
  if (!horo) return out;
  const layers: [FlowLayer, boolean, any[][] | undefined][] = [
    ['d', show.decadal, horo.decadal.stars], ['y', show.yearly, horo.yearly.stars], ['m', show.monthly, horo.monthly.stars], ['r', show.daily, horo.daily.stars],
  ];
  for (const [layer, on, stars] of layers) {
    if (!on || !stars) continue;
    stars.forEach((arr, idx) => { for (const s of arr || []) { const name = flowLabel(s.name, layer); (out[idx] ||= []).push({ name, layer, bad: isFlowBad(name) }); } });
  }
  return out;
}

/* ---------- 獨立口訣（測試用） ---------- */
const STEMS = '甲乙丙丁戊己庚辛壬癸';
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const CHANG: Record<string, string> = { 甲: '巳', 乙: '午', 丙: '申', 丁: '酉', 戊: '申', 己: '酉', 庚: '亥', 辛: '子', 壬: '寅', 癸: '卯' };
const QU: Record<string, string> = { 甲: '酉', 乙: '申', 丙: '午', 丁: '巳', 戊: '午', 己: '巳', 庚: '卯', 辛: '寅', 壬: '子', 癸: '亥' };
// 甲戊庚牛羊、乙己鼠猴鄉、丙丁豬雞位、壬癸兔蛇藏、六辛逢馬虎（iztro 預設採《全書》版：庚＝丑未，辛＝午寅）
const KUIYUE: Record<string, [string, string]> = { 甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'], 乙: ['子', '申'], 己: ['子', '申'], 丙: ['亥', '酉'], 丁: ['亥', '酉'], 壬: ['卯', '巳'], 癸: ['卯', '巳'], 辛: ['午', '寅'] };
const MA: Record<string, string> = { 寅: '申', 午: '申', 戌: '申', 申: '寅', 子: '寅', 辰: '寅', 巳: '亥', 酉: '亥', 丑: '亥', 亥: '巳', 卯: '巳', 未: '巳' };
const BR: readonly string[] = BRANCHES;
const bAt = (i: number) => BR[((i % 12) + 12) % 12];

/** 某運限（天干＋地支）的流曜所在地支（以字串名稱的「X」部分為鍵，如 祿、羊、陀、昌、曲、魁、鉞、馬、鸞、喜） */
export function expectedFlow(stem: string, branch: string): Record<string, string> {
  if (!STEMS.includes(stem)) throw new Error('bad stem ' + stem);
  const lu = BR.indexOf(LU[stem]);
  const bi = BR.indexOf(branch);
  const luan = bAt(3 - bi); // 紅鸞：卯起子，逆數至該支
  return { 祿: LU[stem], 羊: bAt(lu + 1), 陀: bAt(lu - 1), 昌: CHANG[stem], 曲: QU[stem], 魁: KUIYUE[stem][0], 鉞: KUIYUE[stem][1], 馬: MA[branch], 鸞: luan, 喜: bAt(BR.indexOf(luan) + 6) };
}
