/**
 * 引擎各階段的輸入輸出型別。管線：
 *   命盤 → ① placements（四化落點）→ ② palaceBase（宮位底盤）→ ③ huaEffects（四化力度）
 *        → ④ routing（分派到各類別）→ ⑤ axes（吉凶雙軸）→ ⑥ compose（年／十年／總運合成）→ ⑦ scale（顯示分）
 */
import type { ZChart, Horo } from '../ziwei';
import type { Cite } from '../analysis/types';
import type { CatKey, HuaKind } from './config';
export type { CatKey, HuaKind };

export type ScopeKind = 'day' | 'month' | 'year' | 'decade';
export type LayerName = '生年' | '大限' | '流年' | '流月' | '流日';

/** 一條可追溯的評分因子（點數）。label 的寫法是 UI 與報告共用的約定，不可隨意改。 */
export interface Factor {
  label: string; value: number; why: string; cites?: Cite[]; side?: '紫微' | '八字';
  /** 白話一句話 */ plain?: string;
  /** 給「好的地方／要注意／建議」用的片段 */ snip?: { good?: string; caution?: string; tip?: string };
  /** 十年檢視時，這條因子出現在哪些年 */ years?: number[];
  /** 只作說明、不計入分數 */ noRaw?: boolean;
  /** 八字結構因子（保留欄位） */ struct?: boolean;
  /** 紫微底盤（本宮、對宮、三合的星曜與格局）：計入原始分，但不算當期被引動的吉凶量 */ base?: boolean;
  /** 來源事件 id（同一個四化落點在不同類別的讀法共用一個 id；吉凶雙軸依 id 去重） */ src?: string;
  /** 運限化忌疊忌（雙忌／三忌）直接落在或沖到這個宮位：給「操勞」標籤用 */ stackJi?: { n: number; star: string; at: string };
  /** 來源層級（十年合成時，用來扣掉各年已含的大限層） */ layer?: LayerName;
}

export interface Layer {
  stem: string;
  /** 祿權科的層級權重（本期 1、上一層 0.5、十年的生年 0.5） */
  weight: number;
  name: LayerName;
  /** 本期層級（權重 1）才帶流曜 */
  stars?: any[][]; prefix?: string;
  /** 只用來判斷疊化與接應、不直接計分（年／月／日的生年天干） */
  silent?: boolean;
}

/** 運限框架：這一期的命宮、各層天干與上一層命宮 */
export interface Frame {
  kind: ScopeKind; c: ZChart; h: Horo; date: string;
  /** 計分層（本期＋上一層；十年為大限＋生年），最後附一個 silent 的生年層 */
  layers: Layer[];
  mingIdx: number; scopeName: string;
  /** 上一層運限的命宮（流年看大限命宮…；十年看本命命宮） */
  upperMing: number; upperMingName: string;
  /** 三盤疊宮用：大限命宮與流年命宮（供流年／流月讀取大限各宮與流年各宮） */
  decadalMing?: number; yearlyMing?: number;
  /** 運限框架下某宮名的位置 */
  idxOf: (pn: string) => number;
}

/** ① 四化落點 */
export interface Placement {
  id: string; layer: Layer; star: string; hua: HuaKind; at: number; chong: number;
  /** 同星同化出現在幾個層級（含生年） */ stackN: number;
  /** 化祿專用：同宮或對宮共有幾層化祿（含不同星雙祿同宮／交馳） */ palaceLuStack?: number;
  /** 實際使用的權重（流命＝上一層命宮時，上一層落在命宮或忌沖命宮的四化提升為本期權重） */ weight: number;
  promoted: boolean;
}

/** ③ 化忌的情況係數 */
export interface JiDetail {
  /** 星曜強度（星性 × 廟陷 × 特例，夾在 multMin–multMax） */ mult: number;
  sev: { severity: number; meaning: string }; bright: string; brightMult: number; nuanceMult: number;
  /** 唯一的減傷：取同宮接應、祿忌同見、權忌交戰中最大的一項 */
  relief: { frac: number; kind: '' | '同宮接應' | '祿忌同見' | '權忌交戰'; reasons: string[] };
  /** 煞星加重 */ amp: number;
  /** 雙忌／三忌 */ stack: number; stackN: number;
  /** 化忌層級權重 */ lw: number;
  notes: string[]; cites: Cite[]; shaN: number;
  /** 權忌交戰時撞上的疊權星 */ quan?: { star: string; n: number };
}
export interface HuaEffect {
  p: Placement;
  /** 標準點數：祿權科＝點數 × 權重 × 疊化倍數；忌＝toPoints × standardIn × 強度 ×（1−減傷）× 煞 × 疊忌 × 層級 */
  pts: number;
  /** 疊化倍數（祿權科） */ stackMult: number;
  ji?: JiDetail;
}

/** ⑤ 吉凶雙軸 */
export type LoadKind = '高承重' | '高波動';
export interface LoadInfo { g: number; x: number; gq: number; xq: number; /** 在同層級合成樣本中的位置（十分位） */ gPos?: string; xPos?: string; kind?: LoadKind; text?: string; good?: string[]; risk?: string[]; notes?: string[] }
