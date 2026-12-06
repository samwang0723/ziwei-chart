/**
 * 公眾人物驗證：只量測、不調參。
 * (a) 時辰定盤：12 個時辰各自算事件當年（農曆年）對應類別的分數，看好事是否 >50、壞事是否 <50。
 * (b) 八字側命中率：與隨機年份、打亂年份的基準比較。
 */
import L from 'lunar-javascript';
import { buildZiwei } from './ziwei';
import { buildBazi } from './bazi';
import { fortune, type CatKey } from './fortune';
import { evaluateEvent } from './rectify';
import { timeIndexToClock } from './input';
import { DOMAIN_CAT, figureProfile, type PublicFigure, type PFEvent } from './publicFigures';
const { Solar } = L as any;

export const HOURS = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const CATS: CatKey[] = ['總運', '工作', '財運', '愛情', '健康', '家庭'];

export function lunarYearOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Solar.fromYmd(y, m, d).getLunar().getYear();
}
export function lunarMonthOf(date: string): { year: number; month: number } {
  const [y, m, d] = date.split('-').map(Number);
  const l = Solar.fromYmd(y, m, d).getLunar();
  return { year: l.getYear(), month: Math.abs(l.getMonth()) };
}

export interface SideTriple { combined: number; ziwei: number; bazi: number }
/** table[cat][year] */
export type YearTable = Record<CatKey, Record<number, SideTriple>>;

export interface HourCharts { t: number; zw: ReturnType<typeof buildZiwei>; bz: ReturnType<typeof buildBazi> }
export function chartsFor(f: PublicFigure, t: number): HourCharts {
  const { year, month, day } = f.birth;
  const solar = `${year}-${month}-${day}`;
  const [hh, mm] = timeIndexToClock(t);
  return { t, zw: buildZiwei(solar, t, f.gender), bz: buildBazi(year, month, day, hh, mm, f.gender) };
}

export function yearTable(h: HourCharts, y0: number, y1: number): YearTable {
  const tab = Object.fromEntries(CATS.map((k) => [k, {}])) as YearTable;
  for (let y = y0; y <= y1; y++) {
    const r = fortune(h.zw, h.bz, 'year', { year: y }, CATS);
    for (const c of r.cats) tab[c.key][y] = { combined: c.score, ziwei: c.ziwei.score, bazi: c.bazi.score };
  }
  return tab;
}

export const signed = (e: PFEvent, s: number) => (e.polarity === 'good' ? 1 : -1) * (s - 50);
export const isHit = (e: PFEvent, s: number) => signed(e, s) > 0;

export interface EventRow { e: PFEvent; year: number; cat: CatKey; s: SideTriple; rect: number; month?: SideTriple }
export interface HourResult {
  t: number; label: string; rows: EventRow[];
  hit: { combined: number; ziwei: number; bazi: number };
  margin: { combined: number; ziwei: number; bazi: number };
  rectify: number;
  ming: string; mingStars: string;
}

function mean(a: number[]) { return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; }
function sd(a: number[]) { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); }

/** 可重現的亂數 */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle<T>(a: T[], r: () => number): T[] { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

export interface FigureValidation {
  f: PublicFigure;
  y0: number; y1: number;
  hours: HourResult[];
  tables: YearTable[];
  ranking: number[];
  best: number; second: number;
  gap: number; z: number;
  pBest: number; pGap: number;
  rectRanking: number[];
  bazi: {
    perHourHit: number[];
    avgHit: number; avgMargin: number;
    pPerm: number; pRandom: number;
    nullPermMean: number; nullRandomMean: number;
    rows: { e: PFEvent; year: number; cat: CatKey; avg: number; min: number; max: number; hit: boolean }[];
  };
  bestMonth?: { n: number; hit: number };
  clueHours?: number[];
}

export function validateFigure(f: PublicFigure, opts: { nPerm?: number; seed?: number; endYear?: number } = {}): FigureValidation {
  const nPerm = opts.nPerm ?? 1000;
  const r = rng(opts.seed ?? 20261206);
  const y0 = f.birth.year;
  const y1 = opts.endYear ?? 2026;
  const evs = f.events;
  const years = evs.map((e) => lunarYearOf(e.date));
  const cats = evs.map((e) => DOMAIN_CAT[e.domain]);
  const charts = Array.from({ length: 12 }, (_, t) => chartsFor(f, t));
  const tables = charts.map((h) => yearTable(h, y0, y1));
  const prof = figureProfile(f);

  const hours: HourResult[] = charts.map((h, t) => {
    const rows: EventRow[] = evs.map((e, i) => {
      const s = tables[t][cats[i]][years[i]];
      const rect = evaluateEvent(h.zw, { id: e.id, date: prof.events[i].date, category: e.appCategory }).score;
      return { e, year: years[i], cat: cats[i], s, rect };
    });
    const side = (k: keyof SideTriple) => ({ hit: mean(rows.map((x) => (isHit(x.e, x.s[k]) ? 1 : 0))), margin: mean(rows.map((x) => signed(x.e, x.s[k]))) });
    const c = side('combined'), z = side('ziwei'), b = side('bazi');
    const mp = h.zw.palaces[h.zw.soulIndex];
    return {
      t, label: `${HOURS[t]}時`, rows,
      hit: { combined: c.hit, ziwei: z.hit, bazi: b.hit },
      margin: { combined: c.margin, ziwei: z.margin, bazi: b.margin },
      rectify: mean(rows.map((x) => x.rect)),
      ming: mp.stem + mp.branch, mingStars: mp.major.map((s) => s.name).join('') || '無主星',
    };
  });

  // 主指標：綜合分的平均有號差（好事 +、壞事 −），越大代表事件年份越對得上
  const key = (x: HourResult) => x.margin.combined + x.hit.combined * 1e-3;
  const ranking = [...hours].sort((a, b) => key(b) - key(a)).map((x) => x.t);
  const best = ranking[0], second = ranking[1];
  const ms = hours.map((x) => x.margin.combined);
  const gap = hours[best].margin.combined - hours[second].margin.combined;
  const z = sd(ms) ? (hours[best].margin.combined - mean(ms)) / sd(ms) : 0;
  const rectRanking = [...hours].sort((a, b) => b.rectify - a.rectify).map((x) => x.t);

  // 鑑別力：把事件年份打亂，看「最佳時辰」的分數與領先差距是否一樣大
  let geBest = 0, geGap = 0;
  for (let k = 0; k < nPerm; k++) {
    const py = shuffle(years, r);
    const m = tables.map((tab) => mean(evs.map((e, i) => signed(e, tab[cats[i]][py[i]].combined))));
    const sorted = [...m].sort((a, b) => b - a);
    if (sorted[0] >= hours[best].margin.combined) geBest++;
    if (sorted[0] - sorted[1] >= gap) geGap++;
  }

  // (b) 八字側：12 個時辰的八字分數平均（引擎的旺衰會用到時柱，所以也列出每個時辰的命中率）
  const baziAvg = (cat: CatKey, y: number) => mean(tables.map((tab) => tab[cat][y].bazi));
  const brow = evs.map((e, i) => {
    const vals = tables.map((tab) => tab[cats[i]][years[i]].bazi);
    const avg = mean(vals);
    return { e, year: years[i], cat: cats[i], avg: +avg.toFixed(1), min: Math.min(...vals), max: Math.max(...vals), hit: isHit(e, avg) };
  });
  const avgHit = mean(brow.map((x) => (x.hit ? 1 : 0)));
  const avgMargin = mean(brow.map((x) => signed(x.e, x.avg)));
  const perHourHit = hours.map((x) => x.hit.bazi);
  let gePerm = 0, geRand = 0; const permHits: number[] = [], randHits: number[] = [];
  for (let k = 0; k < nPerm; k++) {
    const py = shuffle(years, r);
    const hp = mean(evs.map((e, i) => (isHit(e, baziAvg(cats[i], py[i])) ? 1 : 0)));
    permHits.push(hp); if (hp >= avgHit) gePerm++;
    const hr = mean(evs.map((e, i) => { const y = y0 + 1 + Math.floor(r() * (y1 - y0)); return isHit(e, baziAvg(cats[i], y)) ? 1 : 0; }));
    randHits.push(hr); if (hr >= avgHit) geRand++;
  }

  // 月層級（只算有月或日精度的事件），用推定時辰
  const hb = charts[best];
  const mRows = evs.filter((e) => e.precision !== 'year').map((e) => {
    const lm = lunarMonthOf(e.date);
    const c = fortune(hb.zw, hb.bz, 'month', { year: lm.year, lunarMonth: lm.month }, [DOMAIN_CAT[e.domain]]).cats[0];
    return isHit(e, c.score);
  });

  let clueHours: number[] | undefined;
  if (f.clues?.some((c) => /七殺/.test(c.text))) {
    clueHours = charts.filter((h) => {
      const ming = h.zw.palaces[h.zw.soulIndex].major.map((s) => s.name);
      // 「三十五歲以後是破軍」：坊間常說命宮管前半生、身宮管 35 歲後；也一併接受 33–37 歲起的大限有破軍
      const body = h.zw.palaces[h.zw.bodyIndex];
      const dec = h.zw.palaces.find((p) => p.decadal[0] >= 33 && p.decadal[0] <= 37);
      const po = (p?: { major: { name: string }[] }) => !!p?.major.some((s) => s.name === '破軍');
      return ming.includes('七殺') && (po(body) || po(dec));
    }).map((h) => h.t);
  }

  return {
    f, y0, y1, hours, tables, ranking, best, second, gap, z,
    pBest: geBest / nPerm, pGap: geGap / nPerm, rectRanking,
    bazi: { perHourHit, avgHit, avgMargin, pPerm: gePerm / nPerm, pRandom: geRand / nPerm, nullPermMean: mean(permHits), nullRandomMean: mean(randHits), rows: brow },
    bestMonth: { n: mRows.length, hit: mean(mRows.map((x) => (x ? 1 : 0))) },
    clueHours,
  };
}

/** 三人合併的八字命中率與基準（合併打亂） */
export function pooledBazi(vs: FigureValidation[], nPerm = 1000, seed = 7): { n: number; hit: number; pPerm: number; pRandom: number; nullPermMean: number; nullRandomMean: number } {
  const r = rng(seed);
  const all = vs.flatMap((v) => v.bazi.rows.map((x) => ({ v, x })));
  const hit = mean(all.map((a) => (a.x.hit ? 1 : 0)));
  const avgAt = (v: FigureValidation, cat: CatKey, y: number) => mean(v.tables.map((tab) => tab[cat][y].bazi));
  let geP = 0, geR = 0; const ph: number[] = [], rh: number[] = [];
  for (let k = 0; k < nPerm; k++) {
    let hp = 0, hr = 0;
    for (const v of vs) {
      const rows = v.bazi.rows; const py = shuffle(rows.map((x) => x.year), r);
      rows.forEach((x, i) => {
        if (isHit(x.e, avgAt(v, x.cat, py[i]))) hp++;
        const y = v.y0 + 1 + Math.floor(r() * (v.y1 - v.y0));
        if (isHit(x.e, avgAt(v, x.cat, y))) hr++;
      });
    }
    hp /= all.length; hr /= all.length; ph.push(hp); rh.push(hr);
    if (hp >= hit) geP++; if (hr >= hit) geR++;
  }
  return { n: all.length, hit, pPerm: geP / nPerm, pRandom: geR / nPerm, nullPermMean: mean(ph), nullRandomMean: mean(rh) };
}

// ---------------------------------------------------------------------------
// 事件層級驗證（修正後）：每件事用實際日期打分（年＋月＋日，依精度），定盤一致度與定盤頁共用 eventScore 的同一套函式。
import { levelScores, combineLevels, eventFit, type LevelScores, type Triple, type Precision } from './eventScore';
import { evaluateEvent as evalEv } from './rectify';
const { Solar: S2 } = L as any;

export interface EventValidation {
  f: PublicFigure; n: number;
  /** 依一致度排序的時辰 */
  ranking: number[]; fits: number[]; best: number; second: number; gap: number; pBest: number;
  trueHour: number | null; trueRank: number | null;
  /** 各時辰的命中率（綜合／紫微／八字） */
  hitAt: { combined: number; ziwei: number; bazi: number }[];
  /** 真實（或預設）時辰的綜合分命中率與打亂基準 */
  atHour: number; atHourHit: number; atHourPerm: number; atHourP: number;
  bazi: { hit: number; perm: number; random: number; pPerm: number; pRandom: number; rows: { id: string; title: string; date: string; polarity: string; cat: CatKey; avg: number; hit: boolean }[] };
  rowsAtHour: { id: string; title: string; date: string; polarity: string; cat: CatKey; s: Triple; fit: number }[];
}

function randomDates(y0: number, y1: number, k: number, r: () => number): string[] {
  const a = S2.fromYmd(y0, 1, 1), days = S2.fromYmd(y1, 12, 31).subtract(a);
  return Array.from({ length: k }, () => { const x = a.next(Math.floor(r() * days)); return `${x.getYear()}-${x.getMonth()}-${x.getDay()}`; });
}

export function validateEvents(f: PublicFigure, opts: { nPerm?: number; nRandom?: number; seed?: number; hour?: number } = {}): EventValidation {
  const nPerm = opts.nPerm ?? 1000, nR = opts.nRandom ?? 36;
  const r = rng(opts.seed ?? 20261206);
  const evs = f.events, n = evs.length;
  const cats = evs.map((e) => DOMAIN_CAT[e.domain]);
  const dates = evs.map((e) => e.date.split('-').map(Number).join('-'));
  const precs = evs.map((e) => e.precision as Precision);
  const pol = evs.map((e) => e.polarity);
  const charts = Array.from({ length: 12 }, (_, t) => chartsFor(f, t));
  // lv[t][j]：第 t 時辰、第 j 個事件日期的各層分數（五類）
  const lv: LevelScores[][][] = charts.map((h) => dates.map((d, j) => levelScores(h.zw, h.bz, d, precs[j])));
  // act[t][i][j]：事件 i（類別）放在日期 j 時的引動分
  const act = charts.map((h) => evs.map((e, i) => dates.map((d) => evalEv(h.zw, { id: e.id, date: d, category: e.appCategory }).score)));
  const sc = (t: number, i: number, j: number) => combineLevels(lv[t][j], cats[i]);
  const fitOf = (t: number, perm: number[]) => mean(evs.map((_, i) => eventFit(pol[i], sc(t, i, perm[i]).combined, act[t][i][perm[i]])));
  const id = evs.map((_, i) => i);
  const fits = charts.map((_, t) => fitOf(t, id));
  const ranking = [...fits.keys()].sort((a, b) => fits[b] - fits[a]);
  const best = ranking[0], second = ranking[1];
  const hitAt = charts.map((_, t) => {
    const h = (k: keyof Triple) => mean(evs.map((e, i) => (isHit(e, sc(t, i, i)[k]) ? 1 : 0)));
    return { combined: h('combined'), ziwei: h('ziwei'), bazi: h('bazi') };
  });
  const atHour = opts.hour ?? f.publicHour ?? f.hourIndex;
  const atHourHit = hitAt[atHour].combined;
  // 八字側（12 時辰平均）
  const bAvg = (i: number, j: number) => mean(charts.map((_, t) => sc(t, i, j).bazi));
  const bRows = evs.map((e, i) => { const avg = bAvg(i, i); return { id: e.id, title: e.title, date: e.date, polarity: e.polarity, cat: cats[i], avg: +avg.toFixed(1), hit: isHit(e, avg) }; });
  const bHit = mean(bRows.map((x) => (x.hit ? 1 : 0)));
  // 隨機日期基準
  const birthY = f.birth.year;
  const endY = Math.min(2026, Math.max(...evs.map((e) => Number(e.date.slice(0, 4)))));
  const rd = randomDates(birthY + 1, endY, nR, r);
  const rlv = charts.map((h) => rd.map((d) => levelScores(h.zw, h.bz, d, 'day')));
  let geBest = 0, geAt = 0, geBP = 0, geBR = 0; const permAt: number[] = [], permB: number[] = [], randB: number[] = [];
  for (let k = 0; k < nPerm; k++) {
    const p = shuffle(id, r);
    const fs = charts.map((_, t) => fitOf(t, p)).sort((a, b) => b - a);
    if (fs[0] >= fits[best]) geBest++;
    const ha = mean(evs.map((e, i) => (isHit(e, sc(atHour, i, p[i]).combined) ? 1 : 0))); permAt.push(ha); if (ha >= atHourHit) geAt++;
    const hb = mean(evs.map((e, i) => (isHit(e, bAvg(i, p[i])) ? 1 : 0))); permB.push(hb); if (hb >= bHit) geBP++;
    const hr = mean(evs.map((e, i) => { const j = Math.floor(r() * nR); return isHit(e, mean(charts.map((_, t) => combineLevels(rlv[t][j], cats[i]).bazi))) ? 1 : 0; })); randB.push(hr); if (hr >= bHit) geBR++;
  }
  const th = f.publicHour;
  return {
    f, n, ranking, fits, best, second, gap: fits[best] - fits[second], pBest: geBest / nPerm,
    trueHour: th, trueRank: th != null ? ranking.indexOf(th) + 1 : null,
    hitAt, atHour, atHourHit, atHourPerm: mean(permAt), atHourP: geAt / nPerm,
    bazi: { hit: bHit, perm: mean(permB), random: mean(randB), pPerm: geBP / nPerm, pRandom: geBR / nPerm, rows: bRows },
    rowsAtHour: evs.map((e, i) => ({ id: e.id, title: e.title, date: e.date, polarity: e.polarity, cat: cats[i], s: sc(atHour, i, i), fit: eventFit(pol[i], sc(atHour, i, i).combined, act[atHour][i][i]) })),
  };
}

/** 合併多人：命中率與置換檢定（每人各自打亂日期） */
export function pooledEvents(vs: EventValidation[], key: 'bazi' | 'atHour', nPerm = 1000, seed = 7) {
  // 用每人的打亂分佈近似：以常態近似合併（各人 perm 平均與實際命中數）
  const obs = vs.reduce((a, v) => a + (key === 'bazi' ? v.bazi.hit : v.atHourHit) * v.n, 0);
  const exp = vs.reduce((a, v) => a + (key === 'bazi' ? v.bazi.perm : v.atHourPerm) * v.n, 0);
  const N = vs.reduce((a, v) => a + v.n, 0);
  // 置換 p 值：Fisher 合併各人的單尾 p
  const ps = vs.map((v) => Math.max(1 / nPerm, key === 'bazi' ? v.bazi.pPerm : v.atHourP));
  const chi = -2 * ps.reduce((a, p) => a + Math.log(p), 0);
  return { n: N, hit: obs / N, perm: exp / N, pFisher: chiSqSurvival(chi, 2 * ps.length), seed };
}
function chiSqSurvival(x: number, k: number): number {
  // k 為偶數時的封閉解
  let sum = 0, term = 1; const h = x / 2;
  for (let i = 0; i < k / 2; i++) { if (i > 0) term *= h / i; sum += term; }
  return Math.min(1, Math.exp(-h) * sum);
}

/** 測試組真實時辰名次的合併檢定：若定盤沒有鑑別力，名次是 1–12 均勻分布 */
export function trueRankTest(ranks: number[], nSim = 20000, seed = 11): { meanRank: number; p: number; top3: number } {
  const r = rng(seed); const obs = mean(ranks);
  let ge = 0; for (let k = 0; k < nSim; k++) { const m = mean(ranks.map(() => 1 + Math.floor(r() * 12))); if (m <= obs) ge++; }
  return { meanRank: obs, p: ge / nSim, top3: ranks.filter((x) => x <= 3).length };
}
