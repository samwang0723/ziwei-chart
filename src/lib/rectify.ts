/**
 * 定盤（校正出生時辰）：以使用者標記的人生大事件，比對相鄰時辰候選命盤的運限反應。
 * 每個事件依類別對應「應事宮位」，在該事件發生的年份檢查：
 *  1. 流年命宮／大限命宮／小限是否落在應事宮或其對宮（宮位被「點到」）  +2 / +1.5 / +1
 *  2. 流年四化、大限四化是否落入應事宮（吉事看祿權科、凶事看忌，變動事件祿忌皆算） +2 / +1.5
 *     化忌落在應事宮對宮（沖）且為凶事 +1
 *  3. 流年流曜：凶事見流羊陀入應事宮 +1；婚戀見流鸞喜入命／夫妻 +1.5；遷移類見流馬入命／遷移 +1
 * 事件得分上限 10（引動分）。命盤一致度改由 eventScore.hourFit 計算：引動分與事件當時運勢方向各占一半，定盤頁與驗證報告共用。
 * （舊版：一致度 = 各事件引動分平均。）流年天干四化對所有候選相同，差異來自宮位排列與大限起訖不同。
 */
import type { ZChart } from './ziwei';
import { buildZiwei, horoscope, starLocator, opposite, palaceIndexFrom, palaceNameFrom } from './ziwei';
import { SIHUA, HUA, SHICHEN } from './consts';
import type { Gender, LifeEvent, EventCategory } from './input';
import { timeIndexToClock } from './input';
import { buildBazi } from './bazi';
import { hourFit, toRectEvent } from './eventScore';

export const EVENT_RULES: Record<EventCategory, { palaces: string[]; valence: 'good' | 'bad' | 'change' }> = {
  婚姻: { palaces: ['夫妻'], valence: 'good' }, 戀愛: { palaces: ['夫妻'], valence: 'good' }, 離婚: { palaces: ['夫妻'], valence: 'bad' },
  生子: { palaces: ['子女'], valence: 'good' }, 搬家: { palaces: ['田宅', '遷移'], valence: 'change' }, 購屋: { palaces: ['田宅'], valence: 'good' },
  升遷: { palaces: ['官祿'], valence: 'good' }, 創業: { palaces: ['官祿', '財帛'], valence: 'change' }, 離職: { palaces: ['官祿'], valence: 'change' },
  考試: { palaces: ['官祿', '父母'], valence: 'good' }, 生病: { palaces: ['疾厄'], valence: 'bad' }, 手術: { palaces: ['疾厄'], valence: 'bad' },
  親人過世: { palaces: ['父母', '兄弟'], valence: 'bad' }, 意外: { palaces: ['疾厄', '遷移'], valence: 'bad' }, 官司: { palaces: ['官祿', '父母'], valence: 'bad' },
  財務進帳: { palaces: ['財帛'], valence: 'good' }, 財務破耗: { palaces: ['財帛', '田宅'], valence: 'bad' }, 出國: { palaces: ['遷移'], valence: 'change' },
  換工作: { palaces: ['官祿'], valence: 'change' }, 公司倒閉: { palaces: ['官祿', '財帛'], valence: 'bad' }, '流產／墮胎': { palaces: ['子女', '疾厄'], valence: 'bad' }, 其他: { palaces: ['命宮'], valence: 'change' },
};
export const EVENT_CATEGORIES = Object.keys(EVENT_RULES) as EventCategory[];

export interface EventEval { eventId: string; score: number; notes: string[]; yearly: string; decadal: string; }
export interface Candidate { timeIndex: number; label: string; ming: string; mingStars: string; fiveElements: string; hourPillar: string; events: (EventEval & { fortune: number; fit: number })[]; consistency: number; }

export function evaluateEvent(c: ZChart, ev: LifeEvent): EventEval {
  const rule = EVENT_RULES[ev.category] ?? EVENT_RULES['其他'];
  const [y, m, d] = ev.date.split('-').map(Number);
  const h = horoscope(c, `${y}-${m}-${d}`);
  const loc = starLocator(c); const notes: string[] = []; let score = 0;
  const targets = rule.palaces.map((n) => palaceIndexFrom(c.soulIndex, n));
  const nameOf = (i: number) => palaceNameFrom(c.soulIndex, i);
  const hit = (i: number) => targets.includes(i), hitOpp = (i: number) => targets.includes(opposite(i));
  const okHua = (hua: string) => rule.valence === 'change' ? hua === '祿' || hua === '忌' || hua === '權' : rule.valence === 'good' ? hua !== '忌' : hua === '忌';
  for (const [lab, sc, wMing, wHua] of [['流年', h.yearly, 2, 2], ['大限', h.decadal, 1.5, 1.5]] as const) {
    if (hit(sc.index)) { score += wMing; notes.push(`${lab}命宮（${sc.branch}）正落原局${nameOf(sc.index)}`); }
    else if (hitOpp(sc.index)) { score += wMing * 0.6; notes.push(`${lab}命宮（${sc.branch}）在原局${nameOf(sc.index)}，沖照應事宮`); }
    SIHUA[sc.stem].forEach((star, k) => {
      const hua = HUA[k]; const at = loc[star]; if (at == null) return;
      if (hit(at) && okHua(hua)) { score += wHua; notes.push(`${lab}${sc.stem}干${star}化${hua}入${nameOf(at)}`); }
      else if (hitOpp(at) && hua === '忌' && rule.valence !== 'good') { score += 1; notes.push(`${lab}${star}化忌沖${nameOf(opposite(at))}`); }
    });
  }
  if (hit(h.age.index)) { score += 1; notes.push(`小限（${h.age.branch}）落${nameOf(h.age.index)}`); }
  const flows = (h.yearly.stars || []) as any[][];
  targets.forEach((ti) => { for (const s of flows[ti] || []) {
    if (rule.valence === 'bad' && /羊|陀/.test(s.name)) { score += 1; notes.push(`${s.name}入${nameOf(ti)}`); }
  } });
  if (['婚姻', '戀愛'].includes(ev.category)) for (const ti of [c.soulIndex, palaceIndexFrom(c.soulIndex, '夫妻'), h.yearly.index]) for (const s of flows[ti] || []) if (/鸞|喜/.test(s.name)) { score += 1.5; notes.push(`${s.name}入${nameOf(ti)}`); break; }
  if (['搬家', '出國'].includes(ev.category)) for (const ti of [h.yearly.index, palaceIndexFrom(c.soulIndex, '遷移')]) for (const s of flows[ti] || []) if (/馬/.test(s.name)) { score += 1; notes.push(`${s.name}入${nameOf(ti)}`); }
  return { eventId: ev.id, score: Math.min(10, +score.toFixed(1)), notes, yearly: `${h.yearly.stem}${h.yearly.branch}・在原局${nameOf(h.yearly.index)}`, decadal: `${h.decadal.stem}${h.decadal.branch}・在原局${nameOf(h.decadal.index)}` };
}

export function rectify(solarStr: string, baseTimeIndex: number, gender: Gender, events: LifeEvent[], spread = 2): Candidate[] {
  const base = baseTimeIndex === 12 ? 0 : baseTimeIndex;
  const out: Candidate[] = [];
  const [y, m, d] = solarStr.split('-').map(Number);
  for (let k = -spread; k <= spread; k++) {
    const t = (base + k + 12) % 12;
    const c = buildZiwei(solarStr, t, gender);
    const [hh, mm] = timeIndexToClock(t);
    const bz = buildBazi(y, m, d, hh, mm, gender);
    // 與驗證腳本共用同一套一致度（見 eventScore.ts）
    const hf = hourFit(c, bz, events.map(toRectEvent));
    const evs = hf.events.map((x) => ({ ...x.eval, fortune: Math.round(x.s.combined), fit: x.fit }));
    const consistency = evs.length ? hf.consistency : 0;
    const mp = c.palaces[c.soulIndex];
    out.push({ timeIndex: t, label: `${SHICHEN[t].replace('早子', '子')}時${k === 0 ? '（目前）' : k > 0 ? `（+${k}）` : `（${k}）`}`, ming: mp.stem + mp.branch, mingStars: mp.major.map((s) => s.name).join('') || '無主星', fiveElements: c.fiveElements, hourPillar: bz.pillars[3].gz, events: evs, consistency });
  }
  return out;
}
