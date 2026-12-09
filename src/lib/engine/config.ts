/**
 * 紫微評分引擎的唯一設定（src/kb/engine.json）。所有係數只在這裡讀，各階段不得自帶數字。
 * 文件表格由 scripts/gen-algorithm-docs.mts 產生，tests/docs-sync.test.ts 檢查一致。
 */
import RAW from '../../kb/engine.json';

export type CatKey = '總運' | '工作' | '財運' | '愛情' | '健康' | '家庭' | '人際' | '出行' | '父母' | '子女';
export type HuaKind = '祿' | '權' | '科' | '忌';
type Rec<T = number> = Record<string, T>;

export interface EngineConfig {
  version: number; notes: string;
  /** 舊能量單位 ↔ 點數（1 單位 = 5 點），只用於能量標籤 */
  unit: number;
  /** 單一因子絕對值上限（點） */
  factorCap: number;
  /** 各類別看的運限宮位與權重 */
  cats: Record<CatKey, [string, number][]>;
  layers: { upperW: number; birthW: number; byScope: Record<string, Rec> };
  hua: { points: Rec; relation: { 入: number; 照: number; 空宮照: number; 會: number }; stack2: Rec; stack3: Rec; palaceLu2: number; palaceLu3: number };
  base: {
    major: Rec; majorPts: number; majorNeutral: number; doubleMiaoBonus: number; emptyBorrow: number; scopeW: Record<string, number>; lucky: number; luCun: number; sha: number;
    shaRelief: {
      miaoWang: number; strong: number; both: number; huoTan: number;
      majorMiao: number; lucky: number; shaPoLang: number; kongJieCreative: number;
      majorXianAmp: number; huoJinClashAmp: number; lingShaPoAmp: number;
    }; huoTan: number;
    jia: Rec; ring: { 對宮: number; 三合: number }; birthHua: Rec; birthJi: { min: number; max: number; base: number };
    shuangLu: number; patterns: Rec;
  };
  flowStars: { 羊陀: number; 羊陀制化強: number; 羊陀制化弱: number; 羊陀火金剋: number; 祿: number; 魁鉞: number; 昌曲: number; 馬: { own: number; other: number }; 鸞喜: { own: number; other: number } };
  ji: {
    toPoints: number; standardIn: number; multMin: number; multMax: number; effBand: [number, number]; hui: number;
    brightness: Rec; stars: Record<string, { severity: number; meaning: string }>; defaultStar: { severity: number; meaning: string };
    layer: { 生年: number; 大限主: number; 大限: number; 大限月: number; 大限日: number; 流年主: number; 流年上層: number; 流年日: number; 流月主: number; 流月上層: number; 流日: number };
    sunMoonNuance: { good: number; bad: number; night: number; day: number };
    relief: { 祿同宮: number; 權同宮: number; 科同宮: number; 吉星每顆: number; 吉星上限: number; 同宮上限: number; 祿忌同見: number; 權忌交戰: number };
    sha: { each: number; cap: number }; stack: { 雙忌: number; 三忌: number };
    palace: Record<string, { in: number; eff: number; chong: number }>;
  };
  /** 吉的一側鏡射化忌的細節（見 engine.json good） */
  good: {
    stars: Record<string, Rec>; brightness: Rec;
    relief: { 忌同宮: number; 煞每顆: number; 煞上限: number; 同宮上限: number; 忌吉同見: number };
    lucky: { each: number; cap: number }; stack: { 雙吉: number; 三吉: number };
    luckyBase: { 落陷: number; 同宮煞: number; 主星陷: number; 煞且主星陷: number; 同宮生年忌: number; 主星廟旺無煞: number; 成對同宮無煞: number };
    patterns: { 新吉格: number; 新凶格: number }; patternStack: { 雙格: number; 三格: number };
  };
  feixing: {
    selfOut: Rec; selfIn: Rec; mingFly: { luIn: number; jiIn: number; jiChong: number }; toMing: { luIn: number; jiIn: number; jiChong: number };
    exchange: { luLu: number; jiJi: number }; laiyin: { base: number; movLu: number; movJi: number }; luSuiJi: { into: number; out: number };
    flowPalaceToMing: { luIn: number; jiIn: number; jiChong: number }; dieGong: Rec;
  };
  route: { w: number; threePlate: { yearDecade: number; monthYear: number; monthDecade: number; flowShaW: number }; palaces: Record<string, [string, number][]>; kin: { palaces: string[]; shaEach: number; shaCap: number; flowYangTuo: number } };
  theme: { bodyW: number };
  quanJi: { minQuanStack: number; toWork: number; toPeople: number };
  shaMing: { total: number; toHealth: number; relievedTotal: number; relievedToHealth: number };
  saturation: { feixing: number; dieGong: number; route: number; theme: number };
  spill: { k: number; weights: Rec };
  decade: { structW: number };
  axes: { quantile: number; bandQuantiles: number[] };
  scale: { mid?: number; floor: number; ceil: number; targetP10: number; targetP90: number; kappaGrid: [number, number, number]; scopeKappa?: Partial<Record<'decade' | 'year' | 'month' | 'day', number>>; parentAnchor?: Partial<Record<'month' | 'day', number>> };
  /** ⑧ 說明層：起伏大小（被引動的吉凶量，單位見 unit）與顏色門檻；只影響標籤，不影響分數 */
  energy: { midMass: number; bigMass: number; redMinScore: number; tealMaxScore: number; quietMass: number; toilMinScore: number; areaTop: number; volMinPos: number; volMinNeg: number };
}

export const CFG = RAW as unknown as EngineConfig;
export const CAT_PALACES = CFG.cats;
/** 總運之外、會外溢到總運的五類 */
export const SPILL_CATS: CatKey[] = Object.keys(CFG.spill.weights) as CatKey[];
