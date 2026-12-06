/** 紫微因子以「點」計（四化 8～20 點），八字因子以能量單位計（約 0.1～6）；排序、挑重點時先換成可比較的量。 */
export const ZW_UNIT = 5;
export const factorMag = (f: { value: number; side?: string }) => Math.abs(f.value) / (f.side === '八字' ? 1 : ZW_UNIT);
