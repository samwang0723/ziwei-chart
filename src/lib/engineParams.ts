/**
 * 全域引擎參數（所有命盤共用的通則權重，不含任何個人的喜忌標籤）。
 * 運勢只看三合派紫微；這裡不再有八字計分參數，也不採用依事件擬合的校正值。
 */
export interface EngineParams {
  /** 紫微上一層運限（流年看大限、流月看流年…）的權重 */
  zwUpperW: number;
  /** 紫微四化：化祿／化權／化科的基礎分（再乘 ZW_UNIT 成點數） */
  huaLu: number; huaQuan: number; huaKe: number;
  /** 紫微化忌（依情況評分）的整體倍率 */
  zwJi: number;
  /** 六親規則（本命六親宮見化忌、煞星、流羊陀）的整體倍率 */
  lqZw: number;
}
export const GENERIC_DEFAULTS: Readonly<EngineParams> = Object.freeze({
  zwUpperW: 0.5,
  huaLu: 3, huaQuan: 2.4, huaKe: 1.6, zwJi: 1,
  lqZw: 1,
});
export const CALIBRATED: Readonly<Partial<EngineParams>> = Object.freeze({});
export const ENGINE: EngineParams = { ...GENERIC_DEFAULTS, ...CALIBRATED };
export function setEngineParams(p: Partial<EngineParams>) { Object.assign(ENGINE, p); }
export function resetEngineParams() { Object.assign(ENGINE, GENERIC_DEFAULTS, CALIBRATED); }
