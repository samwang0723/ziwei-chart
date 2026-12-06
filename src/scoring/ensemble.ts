/**
 * 八字×紫微 雙模型整合（Two-Model Ensemble）。
 * 標準化 → 維度加權 → 共振計算 → 衝突解讀：
 *   b = tanh((rawB − μB) / σB)，z = tanh((rawZ − μZ) / σZ)，皆落在 (−1, 1)；
 *   S_base = wB·b + wZ·z；R = sign(b·z)·√|b·z|；C = (1 + R) / 2；V = |b − z|；
 *   S_final = 100·S_base·(1 + γR)，限制在 [−100, 100]；顯示分 = 50 + S_final / 2。
 * 這是通用程式碼：μ、σ 由呼叫端依「系統 × 層級 × 類別」的合成命盤樣本提供（見 src/kb/scoreScale.json 與 scripts/gen-score-scale.mts），
 * 預設值（平均 50、標準差 20）只供 0–100 分制的原始分使用。
 *
 * 維度：參考版只有 5 個（整體、事業、財富、感情／人際、健康）。本站另有家庭、父母、子女、出行，
 * 未列在原表中，這裡設為八字 0.40／紫微 0.60（紫微以六親宮位為主），人際沿用「感情／人際」的 0.35／0.65。
 */
export type Dimension = 'overall' | 'career' | 'wealth' | 'relationship' | 'health' | 'family' | 'parents' | 'children' | 'travel';

export enum Quadrant {
  /** 順風共振 */
  TAILWIND_RESONANCE = 'TAILWIND_RESONANCE',
  /** 逆風預警 */
  HEADWIND_WARNING = 'HEADWIND_WARNING',
  /** 外順內耗（八字佳、紫微差） */
  EXTERNAL_SMOOTH_INTERNAL_FRICTION = 'EXTERNAL_SMOOTH_INTERNAL_FRICTION',
  /** 逆勢突圍（八字差、紫微佳） */
  COUNTER_TREND_BREAKTHROUGH = 'COUNTER_TREND_BREAKTHROUGH',
  /** 平穩或單邊訊號 */
  NEUTRAL = 'NEUTRAL',
}
export const QUADRANT_LABEL: Record<Quadrant, string> = {
  [Quadrant.TAILWIND_RESONANCE]: '順風共振',
  [Quadrant.HEADWIND_WARNING]: '逆風預警',
  [Quadrant.EXTERNAL_SMOOTH_INTERNAL_FRICTION]: '外順內耗',
  [Quadrant.COUNTER_TREND_BREAKTHROUGH]: '逆勢突圍',
  [Quadrant.NEUTRAL]: '平穩',
};

export interface SystemStats { /** 該系統的基準平運分 (μ) */ mean: number; /** 標準差 (σ)，控制對極端值的敏感度 */ stdDev: number }
export interface DomainWeight { bazi: number; ziwei: number }
export interface SDKConfig {
  baziStats: SystemStats; ziweiStats: SystemStats;
  weights: Record<Dimension, DomainWeight>;
  /** 共振放大係數 (γ)，建議 0.2 ~ 0.25 */
  gamma: number;
  thresholds: { highConfidence: number; lowConfidence: number; strongScore: number; highVolatility: number };
}
export interface RawScores { bazi: number; ziwei: number }
export interface EvaluationResult {
  dimension: Dimension;
  normalized: { bazi: number; ziwei: number };
  baseScore: number; resonance: number; confidence: number; volatility: number; finalScore: number; quadrant: Quadrant;
}
export interface AnnualReport { year: number; results: Record<Dimension, EvaluationResult> }

export const DEFAULT_CONFIG: SDKConfig = {
  baziStats: { mean: 50, stdDev: 20 },
  ziweiStats: { mean: 50, stdDev: 20 },
  weights: {
    overall: { bazi: 0.60, ziwei: 0.40 },
    career: { bazi: 0.45, ziwei: 0.55 },
    wealth: { bazi: 0.50, ziwei: 0.50 },
    relationship: { bazi: 0.35, ziwei: 0.65 },
    health: { bazi: 0.65, ziwei: 0.35 },
    family: { bazi: 0.40, ziwei: 0.60 },
    parents: { bazi: 0.40, ziwei: 0.60 },
    children: { bazi: 0.40, ziwei: 0.60 },
    travel: { bazi: 0.40, ziwei: 0.60 },
  },
  gamma: 0.2,
  thresholds: { highConfidence: 75, lowConfidence: 35, strongScore: 40, highVolatility: 0.6 },
};

/** 單次呼叫可覆寫的系統統計與權重（站上每個「層級 × 類別」各有自己的 μ、σ）。 */
export interface EvalOverride { baziStats?: SystemStats; ziweiStats?: SystemStats; weights?: DomainWeight }

export class FortuneEnsembleSDK {
  private readonly config: SDKConfig;
  constructor(customConfig?: Partial<SDKConfig>) {
    this.config = {
      ...DEFAULT_CONFIG, ...customConfig,
      baziStats: { ...DEFAULT_CONFIG.baziStats, ...customConfig?.baziStats },
      ziweiStats: { ...DEFAULT_CONFIG.ziweiStats, ...customConfig?.ziweiStats },
      weights: { ...DEFAULT_CONFIG.weights, ...customConfig?.weights },
      thresholds: { ...DEFAULT_CONFIG.thresholds, ...customConfig?.thresholds },
    };
  }
  private normalize(raw: number, stats: SystemStats): number {
    if (stats.stdDev <= 0) throw new Error('stdDev must be greater than 0');
    return Math.tanh((raw - stats.mean) / stats.stdDev);
  }
  private clamp(v: number, lo: number, hi: number) { return Math.max(lo, Math.min(hi, v)); }
  private round(v: number, d = 2) { const f = Math.pow(10, d); return Math.round(v * f) / f; }
  private classifyQuadrant(b: number, z: number, finalScore: number, confidence: number, volatility: number): Quadrant {
    const { highConfidence, lowConfidence, strongScore, highVolatility } = this.config.thresholds;
    if (confidence >= highConfidence) {
      if (finalScore >= strongScore) return Quadrant.TAILWIND_RESONANCE;
      if (finalScore <= -strongScore) return Quadrant.HEADWIND_WARNING;
    }
    if (confidence <= lowConfidence || volatility >= highVolatility) {
      if (b > 0 && z < 0) return Quadrant.EXTERNAL_SMOOTH_INTERNAL_FRICTION;
      if (b < 0 && z > 0) return Quadrant.COUNTER_TREND_BREAKTHROUGH;
    }
    return Quadrant.NEUTRAL;
  }
  /** 評估單一維度的雙系統整合結果。 */
  public evaluateDimension(dimension: Dimension, scores: RawScores, override?: EvalOverride): EvaluationResult {
    const b = this.normalize(scores.bazi, override?.baziStats ?? this.config.baziStats);
    const z = this.normalize(scores.ziwei, override?.ziweiStats ?? this.config.ziweiStats);
    const { bazi: wB, ziwei: wZ } = override?.weights ?? this.config.weights[dimension];
    const baseScore = wB * b + wZ * z;
    const product = b * z;
    const sign = product === 0 ? 0 : Math.sign(product);
    const resonance = sign * Math.sqrt(Math.abs(product));
    const confidence = ((1 + resonance) / 2) * 100;
    const volatility = Math.abs(b - z);
    const finalScore = this.clamp(100 * baseScore * (1 + this.config.gamma * resonance), -100, 100);
    const quadrant = this.classifyQuadrant(b, z, finalScore, confidence, volatility);
    return {
      dimension,
      normalized: { bazi: this.round(b, 4), ziwei: this.round(z, 4) },
      baseScore: this.round(baseScore, 4), resonance: this.round(resonance, 4), confidence: this.round(confidence, 1),
      volatility: this.round(volatility, 4), finalScore: this.round(finalScore, 1), quadrant,
    };
  }
  /** 批次評估整年度的各維度流年報告。 */
  public evaluateYear(year: number, scoresByDimension: Partial<Record<Dimension, RawScores>>): AnnualReport {
    const results = {} as Record<Dimension, EvaluationResult>;
    for (const dim of Object.keys(scoresByDimension) as Dimension[]) results[dim] = this.evaluateDimension(dim, scoresByDimension[dim]!);
    return { year, results };
  }
  /** 取得（合併預設後的）設定，給站上的換算程式讀域權重與 γ。 */
  public getConfig(): SDKConfig { return this.config; }
}
