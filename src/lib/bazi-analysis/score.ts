/**
 * 流年吉凶分：使用者提供的 Python `evaluate_year` / `calc_pillar_score` 逐行移植。
 * 係數在 src/kb/baziAnalysis.json 的 score 段。
 * 空亡係數拆開：地支五行是忌（分數 < 0）打 0.25，是喜打 0.5；原式兩者都是 0.5。
 * 與原式的差別：沖、害、三合改用完整表（六沖、六害、四個三合），
 * 原式只列了它那張盤用得到的幾組；三合成「忌神局」時按該五行忌度比例扣分
 * （sanheJi × |五行分| / sanheJiScale，見 docs/bazi-analysis.md），喜用局仍是固定 +12。
 */
import KB from '../../kb/baziAnalysis.json';
import { STEM_ELEMENT, BRANCH_ELEMENT } from '../consts';

export type Element = '木' | '火' | '土' | '金' | '水';
export interface AnalysisChart {
  /** 原局四支（年、月、日、時） */
  natalZhi: string[];
  dayZhi: string;
  /** 日柱旬空 */
  kongWang: string[];
  /** 調候用神天干 */
  tiaohouGan: string[];
  /** 五行喜忌分，-20..+20 */
  wuxingScore: Record<Element, number>;
}
export interface YearEval {
  流年: string;
  大運: string;
  吉凶分: number;
  變動值: number;
  關鍵標籤: string[];
  /** 拆解，方便畫面解釋 */
  parts: { dayun: number; year: number; interaction: number; tiaohou: number; hasInteraction: boolean };
  /** 空亡對這一年的影響（不計入關鍵標籤，因為關鍵標籤與使用者原式的輸出對齊） */
  kong: KongEffect[];
  hits: { kind: '沖' | '害' | '三合'; with: string; dayZhi?: boolean; element?: string; xi?: boolean; penalty?: number; jiName?: string }[];
}

const S = KB.score;
const pairMap = (pairs: string[][]) => {
  const m: Record<string, string> = {};
  for (const [a, b] of pairs) { m[a] = b; m[b] = a; }
  return m;
};
export const CHONG_MAP = pairMap(KB.chong);
export const HAI_MAP = pairMap(KB.hai);
export const LIUHE_MAP = pairMap(KB.liuhe);
export const SANHE = KB.sanhe as [string, string, string, string][];

/** 對齊 Python round(x, 1)：依二進位實值取最近，剛好一半時取偶數。 */
export function round1(x: number): number {
  // 真正的「剛好一半」只會出現在 x 為 1/4 的倍數（.25／.75）；其餘交給 toFixed（依二進位實值取最近）
  if (Number.isInteger(x * 4) && !Number.isInteger(x * 2)) {
    const f = Math.floor(x * 10);
    return (f % 2 === 0 ? f : f + 1) / 10;
  }
  return Number(x.toFixed(1));
}

/** 空亡係數：忌神（五行分 < 0）0.25，喜神 0.5。 */
export function kongWangK(zhiScore: number): number {
  return zhiScore < 0 ? S.kongWangJi : S.kongWangXi;
}

export function calcPillarScore(gan: string, zhi: string, chart: AnalysisChart, hasChongOrHe = false): number {
  const ganScore = chart.wuxingScore[STEM_ELEMENT[gan] as Element];
  const zhiScore = chart.wuxingScore[BRANCH_ELEMENT[zhi] as Element];
  const k = chart.kongWang.includes(zhi) && !hasChongOrHe ? kongWangK(zhiScore) : 1.0;
  return S.pillarGanW * ganScore + S.pillarZhiW * (zhiScore * k);
}

export interface KongEffect {
  /** 哪一柱的地支 */
  who: '大運' | '流年';
  zhi: string;
  element: string;
  /** 地支五行分打折前、後 */
  before: number;
  after: number;
  k: number;
  ji: boolean;
  /** 是否被沖／害／三合解空（只有流年可能） */
  cleared: boolean;
  /** 對最終吉凶分的影響（相對「不打空亡折扣」）：忌神為正（減損），喜神為負（助力減少） */
  effect: number;
  tag: string;
}

export function kongEffect(who: '大運' | '流年', zhi: string, chart: AnalysisChart, has: boolean): KongEffect | null {
  if (!chart.kongWang.includes(zhi)) return null;
  const el = BRANCH_ELEMENT[zhi];
  const before = chart.wuxingScore[el as Element];
  if (before === 0) return null;
  const ji = before < 0;
  const k = kongWangK(before);
  const cleared = who === '流年' && has;
  const after = cleared ? before : before * k;
  const w = (who === '大運' ? S.dayunW : S.yearW) * S.pillarZhiW;
  const effect = round1(w * (after - before));
  const eff = Math.abs(effect).toFixed(1);
  let tag: string;
  if (cleared) tag = ji ? '忌神逢空・沖合解空' : '喜神逢空・沖合解空';
  else if (ji) tag = `${who === '大運' ? '大運' : ''}忌神逢空（減損 +${eff}）`;
  else tag = `${who === '大運' ? '大運' : ''}喜神逢空（助力減半 −${eff}）`;
  return { who, zhi, element: el, before, after: Math.round(after * 100) / 100, k: cleared ? 1 : k, ji, cleared, effect: cleared ? 0 : effect, tag };
}

/** 流年三合：流年地支加上原局另外兩支湊成完整三合局。 */
export function sanheOf(yZhi: string, natalZhi: string[]): { members: string; element: string } | null {
  for (const [a, b, c, el] of SANHE) {
    const g = [a, b, c];
    if (!g.includes(yZhi)) continue;
    if (g.filter((z) => z !== yZhi).every((z) => natalZhi.includes(z))) return { members: g.join(''), element: el };
  }
  return null;
}


/** 忌神三合扣分：sanheJi × |該五行分| / sanheJiScale，四捨五入到 0.1。例：木 −10 → −6。喜用局不走這條，固定 +12。 */
export function sanheJiPenalty(elScore: number): number {
  return round1(S.sanheJi * Math.abs(elScore) / S.sanheJiScale);
}

/** 依五行分判斷忌的輕重，給標籤用。滿忌約 −18（生喜減免後可到 −15），輕忌約 −10。 */
export function jiDegreeName(elScore: number): string {
  if (elScore >= 0) return '';
  return elScore > -15 ? '輕忌' : '忌';
}

export function evaluateYear(dyGan: string, dyZhi: string, yGan: string, yZhi: string, chart: AnalysisChart): YearEval {
  let volatility = 0;
  const tags: string[] = [];
  const hits: YearEval['hits'] = [];
  let interaction = 0;
  let has = false;
  const ws = chart.wuxingScore;

  const chong = CHONG_MAP[yZhi];
  if (chong && chart.natalZhi.includes(chong)) {
    has = true; volatility += S.volChong;
    if (chong === chart.dayZhi) {
      interaction += ws[BRANCH_ELEMENT[yZhi] as Element] < 0 ? S.chongDayZhiJi : S.chongDayZhiOther;
      tags.push('沖夫妻宮/根基動盪');
      hits.push({ kind: '沖', with: chong, dayZhi: true });
    } else {
      interaction += S.chongOther;
      tags.push('地支相沖');
      hits.push({ kind: '沖', with: chong });
    }
  }
  const hai = HAI_MAP[yZhi];
  if (hai && chart.natalZhi.includes(hai)) {
    has = true; volatility += S.volHai; interaction += S.hai;
    tags.push('地支相害（留意人際/健康）');
    hits.push({ kind: '害', with: hai, dayZhi: hai === chart.dayZhi });
  }
  const sh = sanheOf(yZhi, chart.natalZhi);
  if (sh) {
    has = true;
    const elScore = ws[sh.element as Element];
    const xi = elScore >= 0;
    const delta = xi ? S.sanheXi : sanheJiPenalty(elScore);
    interaction += delta;
    const jiName = xi ? '' : jiDegreeName(elScore);
    tags.push(`${sh.members}三合${xi ? '喜用局' : `忌神局（${jiName}）`}`);
    hits.push({ kind: '三合', with: sh.members, element: sh.element, xi, penalty: delta, jiName: jiName || undefined });
  }

  const sDayun = calcPillarScore(dyGan, dyZhi, chart);
  const sYear = calcPillarScore(yGan, yZhi, chart, has);
  let sTiaohou = 0;
  if (chart.tiaohouGan.includes(yGan)) { sTiaohou = S.tiaohou; tags.push(`透出調候用神(${yGan})`); }

  const raw = S.base + S.dayunW * sDayun + S.yearW * sYear + interaction + sTiaohou;
  const final = Math.max(S.min, Math.min(S.max, round1(raw)));
  return {
    流年: yGan + yZhi, 大運: dyGan + dyZhi, 吉凶分: final, 變動值: volatility, 關鍵標籤: tags,
    parts: { dayun: round1(sDayun), year: round1(sYear), interaction, tiaohou: sTiaohou, hasInteraction: has },
    kong: [kongEffect('大運', dyZhi, chart, false), kongEffect('流年', yZhi, chart, has)].filter((x): x is KongEffect => !!x),
    hits,
  };
}

export function scoreLabel(score: number): string {
  return (KB.labels.find((l) => score >= l.min) ?? KB.labels[KB.labels.length - 1]).label;
}
