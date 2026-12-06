/**
 * 全域引擎參數（所有命盤共用的通則權重，不含任何個人的喜忌標籤）。
 * GENERIC_DEFAULTS 為 0c90e74 版的原始值；ENGINE 為目前實際使用的值。
 * ENGINE 由 calibrate 步驟寫入（見 docs/validation-public-figures.md「全域參數校正」）。
 */
export interface EngineParams {
  /** 紫微占綜合分的預設比例（其餘為八字） */
  weight: number;
  /** 八字流年層中大運的權重 */
  dayunW: number;
  /** 八字流月層中流年、流日層中流月的權重 */
  bzUpperW: number;
  /** 紫微上一層運限（流年看大限、流月看流年…）的權重 */
  zwUpperW: number;
  /** 喜用／次喜的加分倍率 */
  xiScale: number;
  /** 輕忌／忌的扣分倍率 */
  jiScale: number;
  /** 調候用神（扶抑上偏忌時）天干改給的中性略喜分 */
  tiaohouStem: number;
  /** 紫微四化：化祿／化權／化科的基礎分 */
  huaLu: number; huaQuan: number; huaKe: number;
  /** 紫微化忌（依情況評分）的整體倍率 */
  zwJi: number;
  /** 八字沖、刑日主／日支的扣分倍率 */
  chongW: number;
  /** 八字合日支的加分倍率 */
  heW: number;
  /** 六親規則（紫微：本命六親宮見化忌、煞星、流羊陀）的整體倍率 */
  lqZw: number;
  /** 六親規則（八字：歲運沖刑六親宮位、十神剋六親星、喪門弔客）的整體倍率 */
  lqBz: number;
}
export const GENERIC_DEFAULTS: Readonly<EngineParams> = Object.freeze({
  weight: 0.5, dayunW: 0.55, bzUpperW: 0.4, zwUpperW: 0.5, xiScale: 1, jiScale: 1, tiaohouStem: 0.25,
  huaLu: 3, huaQuan: 2.4, huaKe: 1.6, zwJi: 1, chongW: 1, heW: 1,
  // 六親規則在 0c90e74 之後才加入；先驗倍率 1（力度見 src/kb/liuqin.ts 的 LQ_W）
  lqZw: 1, lqBz: 1,
});
/**
 * 以一張私人參考命盤（出生時辰確定，14 件有好壞方向的大事）校正後的全域值。
 * 方法：對上面 13 個通則參數做座標搜尋，目標是好事分數高於 50、壞事低於 50，且好事排在壞事前面；
 * 加上往原始值收斂的 L2 正則，正則強度用該命盤事件的「留一法」與「留一年法」挑選（λ = 0.3）。
 * 結果只有紫微權重 0.50 → 0.55 存活，其餘參數在留一法下都沒有可靠改善，維持原值。
 * 參考命盤的事件與擬合腳本不在 repo 內。對 11 位華人測試組的外部檢驗見 docs/validation-public-figures.md。
 */
// 規則評分版（T-10）起不再採用任何依事件擬合的值，紫微權重回到 0.50。
export const CALIBRATED: Readonly<Partial<EngineParams>> = Object.freeze({});
/** 目前使用的全域參數（可在測試／腳本中暫時改動，用 setEngineParams 還原）。 */
export const ENGINE: EngineParams = { ...GENERIC_DEFAULTS, ...CALIBRATED };
export function setEngineParams(p: Partial<EngineParams>) { Object.assign(ENGINE, p); }
export function resetEngineParams() { Object.assign(ENGINE, GENERIC_DEFAULTS, CALIBRATED); }
