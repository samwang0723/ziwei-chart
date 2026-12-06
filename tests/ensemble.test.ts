import { describe, expect, it } from 'vitest';
import { FortuneEnsembleSDK, DEFAULT_CONFIG, Quadrant } from '../src/scoring/ensemble';

/** 讓標準化後剛好等於 b、z：raw = μ + σ·atanh(x)，用預設 μ=50、σ=20。 */
const raw = (x: number) => 50 + 20 * Math.atanh(x);
const sdk = new FortuneEnsembleSDK({ weights: { ...DEFAULT_CONFIG.weights, wealth: { bazi: 0.5, ziwei: 0.5 } } });

describe('整合模組：三個驗算案例（財富，各 0.5、γ=0.2）', () => {
  it('案例 A：b = z = +0.8 → 92.8，信心度 90%，順風共振', () => {
    const r = sdk.evaluateDimension('wealth', { bazi: raw(0.8), ziwei: raw(0.8) });
    expect(r.normalized).toEqual({ bazi: 0.8, ziwei: 0.8 });
    expect(r.resonance).toBeCloseTo(0.8, 4); expect(r.finalScore).toBe(92.8); expect(r.confidence).toBe(90);
    expect(r.quadrant).toBe(Quadrant.TAILWIND_RESONANCE);
  });
  it('案例 B：b = z = −0.7 → −79.8，信心度 85%，逆風預警（兩者皆負仍是同向共振）', () => {
    const r = sdk.evaluateDimension('wealth', { bazi: raw(-0.7), ziwei: raw(-0.7) });
    expect(r.resonance).toBeCloseTo(0.7, 4); expect(r.finalScore).toBe(-79.8); expect(r.confidence).toBe(85);
    expect(r.quadrant).toBe(Quadrant.HEADWIND_WARNING);
  });
  it('案例 C：b = +0.8、z = −0.4 → 17.7，信心度約 21.7%，外順內耗', () => {
    const r = sdk.evaluateDimension('wealth', { bazi: raw(0.8), ziwei: raw(-0.4) });
    expect(r.resonance).toBeCloseTo(-0.5657, 3); expect(r.finalScore).toBe(17.7); expect(r.confidence).toBeCloseTo(21.7, 1);
    expect(r.quadrant).toBe(Quadrant.EXTERNAL_SMOOTH_INTERNAL_FRICTION);
  });
});

describe('整合模組：參考用法與象限規則', () => {
  it('事業例：八字 82、紫微 42（八字 μ50/σ25、紫微 μ60/σ20）→ 外順內耗', () => {
    const s = new FortuneEnsembleSDK({ baziStats: { mean: 50, stdDev: 25 }, ziweiStats: { mean: 60, stdDev: 20 }, gamma: 0.2 });
    const r = s.evaluateDimension('career', { bazi: 82, ziwei: 42 });
    expect(r.normalized.bazi).toBeGreaterThan(0.8); expect(r.normalized.ziwei).toBeLessThan(-0.6);
    expect(r.confidence).toBeLessThan(35); expect(r.volatility).toBeGreaterThanOrEqual(0.6);
    expect(r.quadrant).toBe(Quadrant.EXTERNAL_SMOOTH_INTERNAL_FRICTION);
  });
  it('逆勢突圍：八字差、紫微佳；兩邊都在 0 附近（平運）不是高度共振', () => {
    expect(sdk.evaluateDimension('overall', { bazi: raw(-0.8), ziwei: raw(0.7) }).quadrant).toBe(Quadrant.COUNTER_TREND_BREAKTHROUGH);
    const flat = sdk.evaluateDimension('overall', { bazi: 50, ziwei: 50 });
    expect(flat.confidence).toBe(50); expect(flat.finalScore).toBe(0); expect(flat.quadrant).toBe(Quadrant.NEUTRAL);
  });
  it('高信心但分數不夠強 → 平穩；波動度 ≥ 0.6 也算衝突（即使信心度高於 35%）', () => {
    expect(sdk.evaluateDimension('wealth', { bazi: raw(0.3), ziwei: raw(0.3) }).quadrant).toBe(Quadrant.NEUTRAL);
    const r = sdk.evaluateDimension('wealth', { bazi: raw(0.6), ziwei: raw(-0.05) });
    expect(r.confidence).toBeGreaterThan(35); expect(r.volatility).toBeGreaterThanOrEqual(0.6);
    expect(r.quadrant).toBe(Quadrant.EXTERNAL_SMOOTH_INTERNAL_FRICTION);
  });
  it('各維度權重：整體 0.6/0.4、事業 0.45/0.55、感情 0.35/0.65、健康 0.65/0.35；本站另加維度 0.4/0.6', () => {
    const w = DEFAULT_CONFIG.weights;
    expect(w.overall).toEqual({ bazi: 0.6, ziwei: 0.4 }); expect(w.career).toEqual({ bazi: 0.45, ziwei: 0.55 });
    expect(w.relationship).toEqual({ bazi: 0.35, ziwei: 0.65 }); expect(w.health).toEqual({ bazi: 0.65, ziwei: 0.35 });
    for (const d of ['family', 'parents', 'children', 'travel'] as const) expect(w[d]).toEqual({ bazi: 0.4, ziwei: 0.6 });
    for (const v of Object.values(w)) expect(v.bazi + v.ziwei).toBeCloseTo(1, 10);
  });
  it('單次覆寫的 μ/σ、權重生效；stdDev ≤ 0 會丟錯；evaluateYear 批次評估', () => {
    const r = sdk.evaluateDimension('career', { bazi: 70, ziwei: 70 }, { baziStats: { mean: 70, stdDev: 10 }, ziweiStats: { mean: 70, stdDev: 10 } });
    expect(r.finalScore).toBe(0);
    expect(() => sdk.evaluateDimension('career', { bazi: 1, ziwei: 1 }, { baziStats: { mean: 0, stdDev: 0 } })).toThrow();
    const rep = sdk.evaluateYear(2026, { overall: { bazi: 75, ziwei: 78 }, health: { bazi: 35, ziwei: 40 } });
    expect(rep.year).toBe(2026); expect(Object.keys(rep.results)).toEqual(['overall', 'health']);
    expect(rep.results.overall.finalScore).toBeGreaterThan(0); expect(rep.results.health.finalScore).toBeLessThan(0);
  });
});
