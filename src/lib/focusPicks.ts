import type { CatKey, CatResult, Factor, FortuneResult } from './fortune';

export const FOCUS_HIGH = 78;
export const FOCUS_LOW = 44;

export type FocusSide = 'high' | 'low';

export interface FocusPick<T> {
  item: T;
  side: FocusSide;
  /** 因「前兩名／後兩名」入列 */ ranked: boolean;
  /** 因超過 70 或低於 35 入列 */ threshold: boolean;
}

/** 重點關注：固定列入最好 2 筆與最差 2 筆，並加上分數 ≥70 或 ≤35 的項目。同一筆只出現一次；若最好與最差重疊（分數都一樣），就當作沒有特別突出的起伏。 */
export function pickFocus<T extends { score: number }>(
  items: T[],
  opt?: { high?: number; low?: number; bestN?: number; worstN?: number },
): { highs: FocusPick<T>[]; lows: FocusPick<T>[]; flat: boolean } {
  const high = opt?.high ?? FOCUS_HIGH;
  const low = opt?.low ?? FOCUS_LOW;
  const bestN = opt?.bestN ?? 2;
  const worstN = opt?.worstN ?? 2;
  if (!items.length) return { highs: [], lows: [], flat: true };

  const scores = items.map((x) => x.score);
  const allSame = scores.every((s) => s === scores[0]);
  if (allSame) return { highs: [], lows: [], flat: true };

  const byHigh = items.map((item, i) => ({ item, i })).sort((a, b) => b.item.score - a.item.score || a.i - b.i);
  const byLow = items.map((item, i) => ({ item, i })).sort((a, b) => a.item.score - b.item.score || a.i - b.i);
  const best = new Set(byHigh.slice(0, Math.min(bestN, items.length)).map((x) => x.item));
  const worst = new Set(byLow.slice(0, Math.min(worstN, items.length)).map((x) => x.item));

  const highs: FocusPick<T>[] = [];
  const lows: FocusPick<T>[] = [];
  for (const item of items) {
    const inBest = best.has(item);
    const inWorst = worst.has(item);
    const over = item.score >= high;
    const under = item.score <= low;
    // 短數列時前兩名與後兩名會重疊：依與高低中點的遠近只歸一邊，正好在中點則兩邊都不列。
    if (inBest && inWorst) {
      const mid = (Math.min(...scores) + Math.max(...scores)) / 2;
      if (item.score > mid) highs.push({ item, side: 'high', ranked: true, threshold: over });
      else if (item.score < mid) lows.push({ item, side: 'low', ranked: true, threshold: under });
      continue;
    }
    if (inBest || over) highs.push({ item, side: 'high', ranked: inBest, threshold: over });
    else if (inWorst || under) lows.push({ item, side: 'low', ranked: inWorst, threshold: under });
  }
  highs.sort((a, b) => b.item.score - a.item.score);
  lows.sort((a, b) => a.item.score - b.item.score);
  return { highs, lows, flat: highs.length + lows.length === 0 };
}

const HUA = /化[祿權科忌]/;
const LIU = /(?:流|運)(?:羊|陀|祿|馬|魁|鉞|昌|曲|鸞|喜)|煞坐流命|擎羊|陀羅|火星|鈴星|地空|地劫/;
const GE = /朝垣|並明|火貪|鈴貪|雙祿|殺破狼|機月同梁|權祿巡逢|空宮|夾|紫府同宮|英星入廟|七殺朝斗|擎羊入廟|拱命|祿馬交馳|三奇嘉會|甲第登科|科名會祿|鈴陀|命裡逢空|祿逢衝破/;

export function isHighlightFactor(f: Factor): boolean {
  return HUA.test(f.label) || LIU.test(f.label) || GE.test(f.label);
}

/** 挑出最能說明這一年／月的紫微因子：四化落宮、流曜煞星、被觸發的格局。指定 side 時依「偏旺／偏弱」優先挑同方向因子。 */
export function pickReasonFactors(factors: Factor[], n = 5, side?: FocusSide): Factor[] {
  const usable = factors.filter((f) => !f.noRaw);
  const byMag = (a: Factor, b: Factor) => Math.abs(b.value) - Math.abs(a.value);
  if (side) {
    const match = usable.filter((f) => (side === 'low' ? f.value < 0 : f.value > 0));
    if (match.length) {
      const hi = match.filter(isHighlightFactor).sort(byMag);
      const rest = match.filter((f) => !isHighlightFactor(f)).sort(byMag);
      return [...hi, ...rest].slice(0, n);
    }
  }
  const prefer = usable.filter(isHighlightFactor);
  const pool = prefer.length ? prefer : usable.filter((f) => Math.abs(f.value) >= 5);
  const src = pool.length ? pool : usable;
  return [...src].sort(byMag).slice(0, n);
}

export function formatReason(f: Factor, withSign = false): string {
  // 標籤本身已含四化、流曜與落宮；過長的 why／plain 改留給建議欄，避免重點變成一整段。
  const clean = f.label.replace(/\s+/g, ' ').trim();
  if (!withSign) return clean;
  const s = f.value >= 0 ? `+${f.value.toFixed(1)}` : `−${Math.abs(f.value).toFixed(1)}`;
  return `${clean}（${s}）`;
}

export type AffectedCat = { key: CatKey; score: number; kind: '高' | '低' | '偏高' | '偏低' };

/** 列出明顯偏高（≥70）或偏低（≤35）的類別；指定 side 時也會補上該側最突出的類別（例如較弱卡的偏低項），避免只剩反方向類別。 */
export function affectedCats(
  cats: Pick<CatResult, 'key' | 'score'>[],
  opt?: { high?: number; low?: number; gap?: number; side?: FocusSide },
): AffectedCat[] {
  const hi = opt?.high ?? FOCUS_HIGH;
  const lo = opt?.low ?? FOCUS_LOW;
  const gap = opt?.gap ?? 15;
  const side = opt?.side;
  const rest = cats.filter((c) => c.key !== '總運');
  const highs = rest.filter((c) => c.score >= hi).sort((a, b) => b.score - a.score);
  const lows = rest.filter((c) => c.score <= lo).sort((a, b) => a.score - b.score);

  if (side === 'low') {
    const weakList: AffectedCat[] = lows.length
      ? lows.map((c) => ({ key: c.key, score: c.score, kind: '低' as const }))
      : rest.filter((c) => c.score < 52).sort((a, b) => a.score - b.score).map((c) => ({ key: c.key, score: c.score, kind: '偏低' as const }));
    if (!weakList.length && rest.length) {
      const weakest = [...rest].sort((a, b) => a.score - b.score)[0];
      if (weakest.score < 60) weakList.push({ key: weakest.key, score: weakest.score, kind: '偏低' });
    }
    if (weakList.length || highs.length) {
      return [...weakList, ...highs.map((c) => ({ key: c.key, score: c.score, kind: '高' as const }))];
    }
  } else if (side === 'high') {
    const strongList: AffectedCat[] = highs.length
      ? highs.map((c) => ({ key: c.key, score: c.score, kind: '高' as const }))
      : rest.filter((c) => c.score >= 68).sort((a, b) => b.score - a.score).map((c) => ({ key: c.key, score: c.score, kind: '偏高' as const }));
    if (strongList.length || lows.length) {
      return [...strongList, ...lows.map((c) => ({ key: c.key, score: c.score, kind: '低' as const }))];
    }
  } else if (highs.length || lows.length) {
    return [
      ...highs.map((c) => ({ key: c.key, score: c.score, kind: '高' as const })),
      ...lows.map((c) => ({ key: c.key, score: c.score, kind: '低' as const })),
    ];
  }
  if (rest.length < 2) return [];
  const ranked = [...rest].sort((a, b) => b.score - a.score);
  const top = ranked[0], bot = ranked[ranked.length - 1];
  if (top.score - bot.score < gap) return [];
  return [
    { key: top.key, score: top.score, kind: '高' },
    { key: bot.key, score: bot.score, kind: '低' },
  ];
}

export interface FocusDetail {
  score: number;
  rating: string;
  reasons: string[];
  cats: AffectedCat[];
  advice: string;
}

function firstSentence(s: string | undefined): string {
  if (!s) return '';
  const t = s.replace(/\s+/g, ' ').trim();
  const m = t.match(/[^。！？]+[。！？]?/);
  return (m ? m[0] : t).trim();
}

/** 從既有的因子說明整理出這一年／月要關注的理由與建議。 */
export function focusDetail(r: FortuneResult, cat: CatKey = '總運', allowKeys?: CatKey[], side?: FocusSide): FocusDetail {
  const poolCats = allowKeys ? r.cats.filter((c) => allowKeys.includes(c.key)) : r.cats;
  const main = poolCats.find((c) => c.key === cat) ?? poolCats[0] ?? r.cats[0];
  const dedup = (fs: Factor[]) => {
    const seen = new Set<string>();
    const out: Factor[] = [];
    for (const f of fs) {
      if (seen.has(f.label)) continue;
      seen.add(f.label);
      out.push(f);
    }
    return out;
  };
  let chosen: Factor[];
  if (side) {
    // 優先從所選類別本身挑出同方向（偏弱挑扣分、偏旺挑加分）因子，避免被其他類別反方向大項洗版。
    const mainPicked = pickReasonFactors(dedup(main.factors), 5, side);
    if (mainPicked.length >= 3) {
      chosen = mainPicked;
    } else {
      const others = poolCats
        .filter((c) => c.key !== main.key)
        .sort((a, b) => (side === 'low' ? a.score - b.score : b.score - a.score));
      const extra = pickReasonFactors(dedup(others.flatMap((c) => c.factors)), 5, side);
      chosen = dedup([...mainPicked, ...extra]).slice(0, 5);
    }
  } else {
    const uniq = dedup([
      ...main.factors,
      ...poolCats.filter((c) => c.key !== main.key).flatMap((c) => c.factors),
    ]);
    chosen = pickReasonFactors(uniq);
  }
  const reasons = chosen.map((f) => formatReason(f, !!side));
  const advice = (side === 'low'
    ? firstSentence(main.plain?.caution)
      || firstSentence(chosen.find((f) => f.value < 0 && f.snip?.tip)?.snip?.tip)
      || firstSentence(main.plain?.advice)
    : firstSentence(main.plain?.advice)
      || firstSentence(main.plain?.caution))
    || firstSentence(chosen.find((f) => f.snip?.tip)?.snip?.tip)
    || firstSentence(main.summary)
    || '宜按這段的流年（或流月）四化與宮位提醒，穩妥安排，不必把分數當成預測。';
  return {
    score: main.score,
    rating: main.rating,
    reasons,
    cats: affectedCats(poolCats, { side }),
    advice,
  };
}
