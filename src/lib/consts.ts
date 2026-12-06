export const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;
export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;
export type Stem = (typeof STEMS)[number];
export type Branch = (typeof BRANCHES)[number];
export const SHICHEN = ['早子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '晚子'];
export const SHICHEN_RANGE = ['00:00~01:00', '01:00~03:00', '03:00~05:00', '05:00~07:00', '07:00~09:00', '09:00~11:00', '11:00~13:00', '13:00~15:00', '15:00~17:00', '17:00~19:00', '19:00~21:00', '21:00~23:00', '23:00~24:00'];
/** 十干四化（祿、權、科、忌），採通行版本（與 iztro 預設一致）。 */
export const SIHUA: Record<string, [string, string, string, string]> = {
  甲: ['廉貞', '破軍', '武曲', '太陽'],
  乙: ['天機', '天梁', '紫微', '太陰'],
  丙: ['天同', '天機', '文昌', '廉貞'],
  丁: ['太陰', '天同', '天機', '巨門'],
  戊: ['貪狼', '太陰', '右弼', '天機'],
  己: ['武曲', '貪狼', '天梁', '文曲'],
  庚: ['太陽', '武曲', '太陰', '天同'],
  辛: ['巨門', '太陽', '文曲', '文昌'],
  壬: ['天梁', '紫微', '左輔', '武曲'],
  癸: ['破軍', '巨門', '太陰', '貪狼'],
};
export const HUA = ['祿', '權', '科', '忌'] as const;
export type Hua = (typeof HUA)[number];
/** 宮位順序：自命宮逆數 */
export const PALACE_ORDER = ['命宮', '兄弟', '夫妻', '子女', '財帛', '疾厄', '遷移', '僕役', '官祿', '田宅', '福德', '父母'] as const;
export type PalaceName = (typeof PALACE_ORDER)[number];
export const MAIN_STARS = ['紫微', '天機', '太陽', '武曲', '天同', '廉貞', '天府', '太陰', '貪狼', '巨門', '天相', '天梁', '七殺', '破軍'];
export const LUCKY = ['左輔', '右弼', '文昌', '文曲', '天魁', '天鉞'];
export const SHA = ['擎羊', '陀羅', '火星', '鈴星', '地空', '地劫'];
export const STEM_ELEMENT: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
export const BRANCH_ELEMENT: Record<string, string> = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
export const LUNAR_MONTH_CN = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '臘月'];
export const ELEMENT_CLASS: Record<string, string> = { 木: 'e-wood', 火: 'e-fire', 土: 'e-earth', 金: 'e-metal', 水: 'e-water' };
/** 天干或地支對應的五行；無法辨識時回傳空字串。 */
export function elementOfChar(ch: string): string {
  return STEM_ELEMENT[ch] ?? BRANCH_ELEMENT[ch] ?? '';
}
/** 給天干、地支用的五行色 class（e-wood / e-fire / e-earth / e-metal / e-water）。 */
export function elementClass(ch: string): string {
  const el = elementOfChar(ch);
  return el ? ELEMENT_CLASS[el] : '';
}
