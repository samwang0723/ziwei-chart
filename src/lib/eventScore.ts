/**
 * 事件評分與定盤一致度（定盤頁與驗證腳本共用同一套）。
 *
 * 單一事件的運勢分：依日期精度，取得到的各層運限分數「等權平均」——
 *  只知年份：流年；知道月份：流年＋流月；知道日期：流年＋流月＋流日。
 *  每一層都用事件的實際日期定位（FortuneOpt.anchorDate）：紫微看該日所在農曆年／農曆月，
 *  八字看該日的節氣年柱（立春換年）、月柱（交節換月）與當時大運。
 *
 * 單一事件的吻合度 fit（−1 ~ +1）：
 *  方向：好事 (分數−50)/50、壞事 (50−分數)/50；
 *  引動：定盤規則（應事宮被流年、大限、小限點到或四化入宮，0–10 分）換成 2·(分/10)−1；
 *  好壞事 fit = 0.5·方向 + 0.5·引動；只知是「變動」的事件（搬家、創業等）fit = 引動。
 * 命盤一致度 = 所有事件 fit 的平均，畫面上換成 0–100%。
 * 這裡的權重（等權、各半）是事先定下的；綜合分裡紫微／八字的比例則見 engineParams.ts（依一張參考命盤校正為 0.55）。
 */
import type { ZChart } from './ziwei';
import type { BaZi } from './bazi';
import { fortune, type CatKey } from './fortune';
import { CFG, scoreMid } from './engine';
import { evaluateEvent, EVENT_RULES, type EventEval } from './rectify';
import type { EventCategory, LifeEvent } from './input';
import L from 'lunar-javascript';
const { Solar } = L as any;

export const EVENT_CAT: Record<EventCategory, CatKey> = {
  婚姻: '愛情', 戀愛: '愛情', 離婚: '愛情', 生子: '家庭', 搬家: '總運', 購屋: '財運', 升遷: '工作', 創業: '工作', 離職: '工作',
  考試: '工作', 生病: '健康', 手術: '健康', 親人過世: '家庭', 意外: '健康', 官司: '總運', 財務進帳: '財運', 財務破耗: '財運', 出國: '總運', 換工作: '工作', 公司倒閉: '工作', '流產／墮胎': '家庭', 其他: '總運',
};
export const ALL_CATS: CatKey[] = ['總運', '工作', '財運', '愛情', '健康', '家庭'];

export interface Triple { combined: number; ziwei: number; bazi: number }
export type Precision = 'day' | 'month' | 'year';
export type LevelScores = Partial<Record<CatKey, Triple>>;

function ymd(date: string) { return date.split('-').map(Number) as [number, number, number]; }
function pick(r: ReturnType<typeof fortune>): LevelScores {
  const o: LevelScores = {};
  for (const c of r.cats) o[c.key] = { combined: c.score, ziwei: c.ziwei.score, bazi: c.score };
  return o;
}

/** 某日期各層（年／月／日）的分數；cats 預設五類一次算完 */
export function levelScores(zw: ZChart, bz: BaZi, date: string, precision: Precision, cats: CatKey[] = ALL_CATS): LevelScores[] {
  const [y, m, d] = ymd(date);
  const lu = Solar.fromYmd(y, m, d).getLunar();
  const ly = lu.getYear(), lm = Math.abs(lu.getMonth());
  const iso = `${y}-${m}-${d}`;
  const out: LevelScores[] = [pick(fortune(zw, bz, 'year', { year: ly, anchorDate: iso }, cats))];
  if (precision !== 'year') out.push(pick(fortune(zw, bz, 'month', { year: ly, lunarMonth: lm, anchorDate: iso }, cats)));
  if (precision === 'day') out.push(pick(fortune(zw, bz, 'day', { date: iso }, cats)));
  return out;
}

export function combineLevels(levels: LevelScores[], cat: CatKey): Triple {
  const xs = levels.map((l) => l[cat]!).filter(Boolean);
  const avg = (k: keyof Triple) => xs.reduce((a, b) => a + b[k], 0) / xs.length;
  return { combined: avg('combined'), ziwei: avg('ziwei'), bazi: avg('bazi') };
}

export interface RectEvent { id: string; date: string; precision: Precision; category: EventCategory; cat: CatKey; polarity: 'good' | 'bad' | 'change' }
export function toRectEvent(e: LifeEvent): RectEvent {
  const v = EVENT_RULES[e.category]?.valence ?? 'change';
  return { id: e.id, date: e.date, precision: e.precision ?? 'day', category: e.category, cat: e.cat ?? EVENT_CAT[e.category] ?? '總運', polarity: e.polarity ?? v };
}

export const directionOf = (polarity: RectEvent['polarity'], score: number) => {
  const mid = scoreMid();
  return (polarity === 'good' ? 1 : polarity === 'bad' ? -1 : 0) * (score - mid) / Math.max(100 - mid, mid - CFG.scale.floor);
};
export function eventFit(polarity: RectEvent['polarity'], score: number, activation10: number): number {
  const act = 2 * (activation10 / 10) - 1;
  return polarity === 'change' ? act : 0.5 * directionOf(polarity, score) + 0.5 * act;
}

export interface ScoredEvent { ev: RectEvent; s: Triple; eval: EventEval; fit: number }
export interface HourFit { events: ScoredEvent[]; fit: number; consistency: number }

/** 一張命盤（一個候選時辰）對一組事件的吻合度：定盤頁與驗證共用 */
export function hourFit(zw: ZChart, bz: BaZi, events: RectEvent[]): HourFit {
  const scored = events.map((ev) => {
    const s = combineLevels(levelScores(zw, bz, ev.date, ev.precision, [ev.cat]), ev.cat);
    const e = evaluateEvent(zw, { id: ev.id, date: ev.date, category: ev.category });
    return { ev, s, eval: e, fit: eventFit(ev.polarity, s.combined, e.score) };
  });
  const fit = scored.length ? scored.reduce((a, b) => a + b.fit, 0) / scored.length : 0;
  return { events: scored, fit, consistency: Math.round(((fit + 1) / 2) * 100) };
}
