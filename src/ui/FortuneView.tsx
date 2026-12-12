import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ZChart } from '../lib/ziwei';
import type { BaZi } from '../lib/bazi';
import { fortune, fortuneSpan, weekDays, lunarMonthDays, dominantText, ziweiDecades, intersectedPeriods, lifeYearRange, MAIN_CATS, HEALTH_DISCLAIMER, FAMILY_NOTE, energyClass, totalGapNote, type CatKey, type CatResult, type FortuneResult, type Breakdown, type BreakdownGroup, type WdDetail } from '../lib/fortune';
import type { Factor } from '../lib/engine/types';
import { ScorePeriodSection } from './ScorePeriodSection';
import { isYouthAge, youthLife, catDisplayLabel, filterYouthCats, filterYouthKeys, type LifeContext } from '../lib/life';
import { liunianList } from '../lib/bazi';
import { withTiming, timingFromScores, monthNames } from '../lib/plain';
import { LUNAR_MONTH_CN } from '../lib/consts';
import { Donut, CiteBox, PlainBlock } from './common';
import { MonthEnergyChart } from './MonthEnergyChart';
import { IconBtn, IconChevronLeft, IconChevronRight, IconChevronDown, IconChevronUp } from './icons';
import { useCenterSelected } from './scrollRow';
import L from 'lunar-javascript';
const { Solar, Lunar } = L as any;

const TABS = ['昨日', '今日', '明日', '周運', '月運', '年運', '十年'] as const;
type Tab = (typeof TABS)[number];
const solarFromLunar = (year: number, month: number, day: number) => {
  const s = Lunar.fromYmd(year, month, day).getSolar();
  return `${s.getYear()}-${s.getMonth()}-${s.getDay()}`;
};

const ymd = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const shift = (s: string, n: number) => { const [y, m, d] = s.split('-').map(Number); const x = Solar.fromYmd(y, m, d).next(n); return `${x.getYear()}-${x.getMonth()}-${x.getDay()}`; };

export function FortuneView({ c, bz, onEnter, life }: { c: ZChart; bz: BaZi; onEnter: (t: { year?: number; month?: number; decade?: number }) => void; life?: LifeContext }) {
  const today = ymd(new Date());
  const [tab, setTab] = useState<Tab>('今日');
  const [base, setBase] = useState(today);
  const goYear = (year: number) => { setBase(solarFromLunar(year, 6, 1)); setTab('年運'); };
  const goMonth = (year: number, lunarMonth: number) => { setBase(solarFromLunar(year, lunarMonth, 1)); setTab('月運'); };
  return <div class="fortune">
    <div class="ftabs">{TABS.map((t) => <button key={t} class={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>
    {tab !== '十年' && tab !== '年運' && <DateStrip base={base} setBase={setBase} />}
    {(tab === '昨日' || tab === '今日' || tab === '明日') && <DayPanel c={c} bz={bz} date={shift(base, tab === '昨日' ? -1 : tab === '明日' ? 1 : 0)} life={life} />}
    {tab === '周運' && <WeekPanel c={c} bz={bz} date={base} life={life} />}
    {tab === '月運' && <MonthPanel c={c} bz={bz} date={base} onEnter={onEnter} life={life} />}
    {tab === '年運' && <YearPanel c={c} bz={bz} date={base} onEnter={onEnter} onJumpMonth={goMonth} life={life} />}
    {tab === '十年' && <DecadePanel c={c} bz={bz} onEnter={onEnter} onJumpYear={goYear} life={life} />}
    <p class="note">運勢分數只看三合派紫微。點類別卡片可看命理依據。八字命盤、大運干支與稱骨仍可在「八字」頁查看，不計入分數。模型說明見「說明」頁。</p>
  </div>;
}

function DateStrip({ base, setBase }: { base: string; setBase: (s: string) => void }) {
  const days = weekDays(base);
  const [y, m] = base.split('-');
  return <div class="dstrip">
    <div class="dstrip-h"><IconBtn label="上一週" onClick={() => setBase(shift(base, -7))}><IconChevronLeft /></IconBtn><span>{y}年{m}月</span><IconBtn label="下一週" onClick={() => setBase(shift(base, 7))}><IconChevronRight /></IconBtn><button class="today" onClick={() => setBase(ymd(new Date()))}>今天</button></div>
    <div class="dstrip-days">{days.map((d) => <button key={d.date} class={d.date === base ? 'on' : ''} onClick={() => setBase(d.date)}><small>{d.wd}</small><b>{d.md.split('.')[1]}</b><small class={d.fest ? 'fest' : ''}>{d.fest || d.lunar}</small></button>)}</div>
  </div>;
}

/** 吉凶雙軸：吉量（機會、成就）與凶量（壓力、耗損）分開看；兩者都高時標「高承重／高波動」 */
function LoadCard({ r, unit, youth = false }: { r: FortuneResult; unit: string; youth?: boolean }) {
  const l = r.load; if (!l) return null;
  const lv = (v: number, q: number, pos?: string) => `${Number.isFinite(q) && v >= q ? '偏強' : '一般'}${pos ? `（同層級${pos}）` : ''}`;
  const fmtAreas = (arr?: string[]) => {
    if (!arr?.length) return [];
    const filtered = youth ? arr.filter((k) => k !== '愛情' && k !== '子女') : arr;
    return filtered.map((k) => (youth && k === '工作' ? '學業' : k));
  };
  const good = fmtAreas(l.good);
  const risk = fmtAreas(l.risk);
  return <div class={`loadcard${l.kind ? ` k-${l.kind === '高承重' ? 'bear' : 'wave'}` : ''}`}>
    <div class="ld-h">{l.kind && <span class="ld-badge">{l.kind}</span>}<span class="ld-axes">吉凶雙軸：吉（機會、成就）<b>{lv(l.g, l.gq, l.gPos)}</b>・凶（壓力、耗損）<b>{lv(l.x, l.xq, l.xPos)}</b></span></div>
    {l.kind && <p class="ld-t">{unit}{l.text!.replace(/^高承重：|^高波動：/, '屬於' + l.kind + '：')}</p>}
    {(l.kind || l.notes?.length) && (good.length || risk.length) ? <p class="ld-areas">{good.length ? <span>助力在<b>{good.join('、')}</b></span> : null}{risk.length ? <span>風險在<b>{risk.join('、')}</b></span> : null}</p> : null}
    {l.notes?.length ? <ul class="ld-notes">{l.notes.map((n) => <li key={n}>{n}</li>)}</ul> : null}
  </div>;
}

function ScoreBits({ r }: { r: CatResult }) {
  return <span class="cc-scores">
    <span class="cc-r">{r.rating}・{r.score}</span>
  </span>;
}

const toneCls = (tone: string, label: string) => (tone === 'mix' && label.includes('略偏凶') ? 'neg-soft' : tone);

function CatCard({ r, title, youth = false }: { r: CatResult; title?: string; youth?: boolean }) {
  const [open, setOpen] = useState(false);
  const factors = r.factors;
  const tc = toneCls(r.tone, r.label);
  return <div class={`catcard t-${tc}`}>
    <div class="cc-h" onClick={() => setOpen(!open)}>
      <span class="cc-t">{title ?? catDisplayLabel(r.key, youth)}</span>
      <span class={`elabel t-${tc}`}>{r.label}</span>
      {r.toil && <span class="toil-badge">{r.toil.tag}</span>}
      {!r.toil && r.volatility && <span class="toil-badge">{r.volatility.tag}</span>}
      <ScoreBits r={r} />
      <span class="chev">{open ? <IconChevronUp size={16} /> : <>命理依據<IconChevronDown size={16} /></>}</span>
    </div>
    {r.reads && <p class="cc-reads">{r.reads}</p>}
    {r.toil && <p class="cc-toil">{r.toil.text}</p>}
    {!r.toil && r.volatility && <p class="cc-toil">{r.volatility.text}</p>}
    <PlainBlock plain={r.plain} />
    {r.key === '健康' && <p class="note health-note">{HEALTH_DISCLAIMER}</p>}
    {r.key === '家庭' && <p class="note health-note">{FAMILY_NOTE}</p>}
    {open && <div class="factors">
      {r.blendNote && <p class="cc-blend">{r.blendNote}</p>}
      {r.wd && <WdView d={r.wd} />}
      {r.balance && <p class="cc-bal">{r.balance}</p>}
      <p class="cc-s">{r.summary}</p>
      {r.wd ? <details class="bg-hl"><summary>四化與星曜細項（只作說明，不計入分數）</summary>{r.breakdown ? <BreakdownView b={r.breakdown} /> : factors.map((f, i) => <FactorRow key={i} f={f} />)}</details>
        : r.breakdown ? <BreakdownView b={r.breakdown} /> : factors.map((f, i) => <FactorRow key={i} f={f} />)}
    </div>}
  </div>;
}

/** Windada 算法的分數來源：主星亮度、三方四正吉凶星、格局 */
function WdView({ d }: { d: WdDetail }) {
  return <div class="wd-detail">
    {d.parts.map((p) => <div class="bgroup" key={p.palace}>
      <div class="bg-h"><span class="bg-t">{p.palace}（{p.branch}）</span><span class="bg-sub">指數 <b>{p.r.score}</b>{d.parts.length > 1 && <> × {p.weight}</>}</span></div>
      <div class="bg-note">主星亮度 {p.r.bright}%：{p.r.brightParts.join('、') || '無主星'}</div>
      <div class="bg-note">吉星 {p.r.good.length}：{p.r.good.join('、') || '無'}</div>
      <div class="bg-note">凶星 {p.r.bad.length}：{p.r.bad.join('、') || '無'}　→ 吉凶指數 {p.r.jx}%</div>
      {p.r.geIdx != null && <div class="bg-note">格局：{p.r.patterns.map((g) => `${g.name}（${g.kind}）`).join('、') || '無'}　→ 格局吉凶指數 {p.r.geIdx}%</div>}
    </div>)}
  </div>;
}

const sgn = (x: number) => `${x >= 0 ? '+' : '−'}${Math.abs(x) < 1 && x !== 0 ? Math.abs(x).toFixed(2) : Math.abs(x).toFixed(1)}`;

function FactorRow({ f, label }: { f: Factor; label?: string }) {
  const [on, setOn] = useState(false);
  return <div class="factor" onClick={() => setOn(!on)}>
    <div class="f-row"><span class={f.value > 0 ? 'fv pos' : 'fv neg'}>{sgn(f.value)}</span><span class="f-side">{f.side ?? ''}</span><span>{label ?? f.label}</span></div>
    {f.plain && <div class="f-plain">{f.plain}</div>}
    {on && <div class="f-why">{f.why}{f.cites?.map((c, k) => <CiteBox key={k} c={c} mine={`這一項在你這段時間的盤面上對應到：${f.label}。`} />)}</div>}
  </div>;
}

const SHOW_ROWS = 6;
function GroupView({ g }: { g: BreakdownGroup }) {
  const [all, setAll] = useState(false);
  const lim = g.avg ? g.rows.length : SHOW_ROWS;
  const rows = all ? g.rows : g.rows.slice(0, lim);
  const rest = g.rows.slice(lim);
  const restSum = rest.reduce((a, x) => a + x.value, 0);
  return <div class="bgroup">
    <div class="bg-h"><span class="bg-t">{g.title}</span><span class="bg-sub">{g.avg ? '平均' : '小計'} <b>{sgn(g.subtotal)}</b>{g.weight !== 1 && <> × {g.weight} ＝ <b>{sgn(g.subtotal * g.weight)}</b></>}</span></div>
    {g.note && <div class="bg-note">{g.note}</div>}
    {rows.map((x, i) => x.factor ? <FactorRow key={i} f={{ ...x.factor, value: x.value }} /> : <div key={i} class="factor plainrow"><div class="f-row"><span class={x.value >= 0 ? 'fv pos' : 'fv neg'}>{sgn(x.value)}</span><span>{x.label}</span></div></div>)}
    {rest.length > 0 && <button class="bg-more" onClick={() => setAll(!all)}>{all ? '收起' : `其餘 ${rest.length} 項，合計 ${sgn(restSum)}（展開）`}</button>}
    {g.highlights && g.highlights.length > 0 && <details class="bg-hl"><summary>各年的主要因子（點數已含在上面各年的分數裡，不另計）</summary>{g.highlights.map((f, i) => <FactorRow key={i} f={f} />)}</details>}
  </div>;
}

function BreakdownView({ b }: { b: Breakdown }) {
  const parts = b.groups.map((g) => (g.weight !== 1 ? `${sgn(g.subtotal)}×${g.weight}` : sgn(g.subtotal))).join(' ');
  return <div class="breakdown">
    {b.groups.map((g) => <GroupView key={g.key} g={g} />)}
    <div class="bd-sum">
      <div>規則分 ＝ {parts} ＝ <b>{b.raw.toFixed(1)}</b></div>
      {b.spill && <div>{b.spill.note}規則分 {b.raw.toFixed(1)} {sgn(b.spill.delta)} ＝ <b>{(b.raw + b.spill.delta).toFixed(1)}</b></div>}
      <div class="bd-disp">{b.display.text}</div>
    </div>
  </div>;
}

function Donuts({ r, youth = false }: { r: FortuneResult; youth?: boolean }) {
  const shown = filterYouthCats(r.cats, youth);
  const n = shown.length;
  const cls = n === 9 ? 'donuts nine' : n === 5 ? 'donuts five' : 'donuts';
  return <div class={cls}>{shown.map((x) => <div class="donut-wrap" key={x.key}><Donut value={x.score} label={catDisplayLabel(x.key, youth)} sub={x.rating} hint={x.key === '總運' ? '命宮主軸' : undefined} /></div>)}</div>;
}

function DayPanel({ c, bz, date, life }: { c: ZChart; bz: BaZi; date: string; life?: LifeContext }) {
  const youth = isYouthAge(bz.birthYear, Number(date.split('-')[0]));
  const effLife = useMemo(() => youthLife(life, youth), [life, youth]);
  const r = useMemo(() => (fortune(c, bz, 'day', { date, life: effLife })), [c, bz, date, effLife]);
  const shown = filterYouthCats(r.cats, youth);
  return <div class="fpanel">
    <div class="fhead"><h3>{r.title}</h3><span>{r.zwLabel}　{r.bzLabel}</span></div>
    <Donuts r={r} youth={youth} />
    <p class="dom">{dominantText(r)}</p>
    {shown.map((x) => <CatCard key={x.key} r={x} youth={youth} />)}
  </div>;
}

const subTabs = (youth: boolean): { k: CatKey; t: string }[] =>
  filterYouthKeys(MAIN_CATS, youth).map((k) => ({ k, t: k === '總運' ? '總體' : catDisplayLabel(k, youth) }));

function EnergyBars({ items, today }: { items: { key: string; md: string; wd?: string; prefix?: string; cat: CatResult }[]; today?: string }) {
  return <div class="bars clean">{items.map((d) => {
    const x = d.cat;
    const ev = energyClass(x.pos, x.neg, x.score, x.factors);
    const tc = toneCls(ev.tone, ev.label);
    const isToday = today != null && d.key === today;
    return <div class="bar" key={d.key} title={ev.why ?? `${ev.label}　好壞比 ${ev.ratio}（不含底盤）`}>
      <span class="blabel">起伏{ev.level}<br />{ev.direction}</span>
      <div class="bwrap"><div class={`bfill t-${tc}`} style={{ height: `${ev.height}%` }} /></div>
      {d.wd && <small class={isToday ? 'is-today' : ''}>{d.prefix ?? '週'}{d.wd}</small>}
    </div>;
  })}</div>;
}

function WeekPanel({ c, bz, date, life }: { c: ZChart; bz: BaZi; date: string; life?: LifeContext }) {
  const days = weekDays(date);
  const youth = isYouthAge(bz.birthYear, Number(date.split('-')[0]));
  const effLife = useMemo(() => youthLife(life, youth), [life, youth]);
  const res = useMemo(() => days.map((d) => (fortune(c, bz, 'day', { date: d.date, life: effLife }))), [c, bz, date, effLife]);
  const subs = subTabs(youth);
  const [sub, setSub] = useState<CatKey>('總運');
  const activeSub: CatKey = subs.some((s) => s.k === sub) ? sub : '總運';
  const pickCat = (r: FortuneResult, k: CatKey) => r.cats.find((x) => x.key === k) ?? r.cats[0];
  return <div class="fpanel">
    <div class="fhead"><h3>本周能量（{days[0].md}-{days[6].md}）</h3></div>
    <div class="subtabs">{subs.map((s) => <button key={s.k} class={s.k === activeSub ? 'on' : ''} onClick={() => setSub(s.k)}>{s.t}</button>)}</div>
    <div class="energy-box">
      <div class="blegend above"><span><i class="t-pos" />偏吉</span><span><i class="t-neg" />偏凶／略偏凶</span><span><i class="t-mix" />略偏吉／吉凶並見</span></div>
      <EnergyBars today={ymd(new Date())} items={res.map((r, i) => ({ key: days[i].date, md: days[i].md, wd: days[i].wd, cat: pickCat(r, activeSub) }))} />
    </div>
    {subs.map((s) => { const best = res.reduce((a, r, i) => (pickCat(r, s.k).score > pickCat(res[a], s.k).score ? i : a), 0); const worst = res.reduce((a, r, i) => (pickCat(r, s.k).score < pickCat(res[a], s.k).score ? i : a), 0); return <div key={s.k}>
      <CatCard r={pickCat(res[best], s.k)} title={`${s.k === '總運' ? '總運' : s.t} 週${days[best].wd}最強`} youth={youth} />
      {s.k === activeSub && <p class="note">最弱：週{days[worst].wd}（{pickCat(res[worst], s.k).rating}・{pickCat(res[worst], s.k).score}）</p>}
    </div>; })}
  </div>;
}

function MonthPanel({ c, bz, date, onEnter, life }: { c: ZChart; bz: BaZi; date: string; onEnter: (t: any) => void; life?: LifeContext }) {
  const [y, m, d] = date.split('-').map(Number);
  const lun = Solar.fromYmd(y, m, d).getLunar();
  const [ly, setLy] = useState(lun.getYear());
  const [lm, setLm] = useState(Math.abs(lun.getMonth()));
  const [sub, setSub] = useState<CatKey>('總運');
  const monthRow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const [yy, mm, dd] = date.split('-').map(Number);
    const L = Solar.fromYmd(yy, mm, dd).getLunar();
    const ny = L.getYear(), nm = Math.abs(L.getMonth());
    setLy((p) => (p === ny ? p : ny));
    setLm((p) => (p === nm ? p : nm));
  }, [date]);
  useCenterSelected(() => [monthRow.current], [ly, lm]);
  const youth = isYouthAge(bz.birthYear, ly);
  const effLife = useMemo(() => youthLife(life, youth), [life, youth]);
  const r = useMemo(() => (fortune(c, bz, 'month', { year: ly, lunarMonth: lm, life: effLife })), [c, bz, ly, lm, effLife]);
  const list = useMemo(() => Array.from({ length: 12 }, (_, i) => fortune(c, bz, 'month', { year: ly, lunarMonth: i + 1, life: effLife }, ['總運'])), [c, bz, ly, effLife]);
  const days = useMemo(() => lunarMonthDays(ly, lm), [ly, lm]);
  const dayRes = useMemo(() => days.map((d) => fortune(c, bz, 'day', { date: d.date, life: effLife })), [c, bz, days, effLife]);
  const subs = subTabs(youth);
  const activeSub: CatKey = subs.some((s) => s.k === sub) ? sub : '總運';
  const shown = filterYouthCats(r.cats, youth);
  return <div class="fpanel">
    <div class="fhead"><h3>{ly}年 農曆{LUNAR_MONTH_CN[lm - 1]}（{r.range}）</h3><span>{r.zwLabel}　{r.bzLabel}</span></div>
    <div class="msel" ref={monthRow}><button onClick={() => setLy(ly - 1)} aria-label="上一年"><IconChevronLeft size={16} />{ly - 1}</button>{list.map((x, i) => <button key={i} class={i + 1 === lm ? 'on' : ''} onClick={() => setLm(i + 1)}><b>{LUNAR_MONTH_CN[i]}</b><small>{x.range}</small></button>)}<button onClick={() => setLy(ly + 1)} aria-label="下一年">{ly + 1}<IconChevronRight size={16} /></button></div>
    <Donuts r={r} youth={youth} />
    <div class="subtabs">{subs.map((s) => <button key={s.k} class={s.k === activeSub ? 'on' : ''} onClick={() => setSub(s.k)}>{s.t}</button>)}</div>
    <div class="energy-box">
      <div class="blegend above"><span><i class="t-pos" />偏吉</span><span><i class="t-neg" />偏凶／略偏凶</span><span><i class="t-mix" />略偏吉／吉凶並見</span></div>
      <MonthEnergyChart today={ymd(new Date())} items={dayRes.map((fr, i) => ({ date: days[i].date, md: days[i].md, wd: days[i].wd, lunar: days[i].lunar, cat: fr.cats.find((x) => x.key === activeSub) ?? fr.cats[0] }))} />
    </div>
    <button class="enter" onClick={() => onEnter({ year: ly, month: lm })}>進入流月盤 <IconChevronRight size={16} /></button>
    <p class="dom">本月{dominantText(r)}</p>
    {(() => { const g = totalGapNote(shown, { unit: '本月', labelOf: (k) => catDisplayLabel(k as CatKey, youth) }); return g ? <p class="cc-toil">{g}</p> : null; })()}
    {shown.map((x) => <CatCard key={x.key} r={x} youth={youth} />)}
  </div>;
}

function YearPanel({ c, bz, date, onEnter, onJumpMonth, life }: { c: ZChart; bz: BaZi; date: string; onEnter: (t: any) => void; onJumpMonth: (year: number, lunarMonth: number) => void; life?: LifeContext }) {
  const todayY = new Date().getFullYear();
  const { start, end } = useMemo(() => lifeYearRange(c, bz), [c, bz]);
  const clampY = (n: number) => Math.min(end, Math.max(start, n));
  const [y, setY] = useState(() => clampY(Number(date.split('-')[0]) || todayY));
  const decs = useMemo(() => {
    const a: number[] = [];
    for (let d = Math.floor(start / 10) * 10; d <= end; d += 10) a.push(d);
    return a;
  }, [start, end]);
  const decade = Math.floor(y / 10) * 10;
  const years = useMemo(() => {
    const a = Math.max(start, decade), b = Math.min(end, decade + 9);
    return liunianList(a, b - a + 1, bz.birthYear);
  }, [decade, start, end, bz.birthYear]);
  const decRow = useRef<HTMLDivElement>(null);
  const yearRow = useRef<HTMLDivElement>(null);
  useCenterSelected(() => [decRow.current, yearRow.current], [y, decade]);
  const pickDec = (d: number) => {
    const a = Math.max(start, d), b = Math.min(end, d + 9);
    setY(todayY >= a && todayY <= b ? todayY : a);
  };
  const cur = years.find((x) => x.year === y);
  const youth = isYouthAge(bz.birthYear, y);
  const effLife = useMemo(() => youthLife(life, youth), [life, youth]);
  const all: CatKey[] = ['總運', '工作', '財運', '愛情', '健康', '家庭', '人際', '出行', '父母', '子女'];
  const r = useMemo(() => (fortune(c, bz, 'year', { year: y, life: effLife }, all)), [c, bz, y, effLife]);
  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => (fortune(c, bz, 'month', { year: y, lunarMonth: i + 1, life: effLife }, all))), [c, bz, y, effLife]);
  const cats = useMemo(() => filterYouthCats(r.cats, youth).map((x) => ({ ...x, plain: withTiming(x.plain, timingFromScores(months.map((m, i) => ({ name: monthNames(i + 1), score: m.cats.find((c) => c.key === x.key)?.score ?? m.cats[0].score })))) })), [r, months, youth]);
  return <div class="fpanel">
    <div class="ysel">
      <div class="ysel-nav">
        <IconBtn label="上一年" disabled={y <= start} onClick={() => setY(clampY(y - 1))}><IconChevronLeft /></IconBtn>
        <span class="ysel-now">{y}年{cur ? `　${cur.gz}・${cur.age}歲` : ''}</span>
        <IconBtn label="下一年" disabled={y >= end} onClick={() => setY(clampY(y + 1))}><IconChevronRight /></IconBtn>
        {y !== clampY(todayY) && <button class="today" onClick={() => setY(clampY(todayY))}>今年</button>}
      </div>
      <div class="carousel ysel-dec" ref={decRow} role="listbox" aria-label="年代">
        {decs.map((d) => {
          const a = Math.max(start, d), b = Math.min(end, d + 9);
          return <button key={d} class={d === decade ? 'on' : ''} onClick={() => pickDec(d)} aria-pressed={d === decade}><b>{a}–{b}</b></button>;
        })}
      </div>
      <div class="msel ysel-years" ref={yearRow} role="listbox" aria-label="年份">
        {years.map((x) => <button key={x.year} class={x.year === y ? 'on' : ''} onClick={() => setY(x.year)} aria-pressed={x.year === y}><b>{x.year}</b><small>{x.gz}・{x.age}歲</small></button>)}
      </div>
    </div>
    <div class="fhead"><h3>{y}年（農曆 {r.range}）</h3><span>{r.zwLabel}　{r.bzLabel}</span></div>
    <div class="donuts nine">{cats.map((x) => <div class="donut-wrap" key={x.key}><Donut value={x.score} label={catDisplayLabel(x.key, youth)} sub={x.rating} hint={x.key === '總運' ? '命宮主軸' : undefined} size={68} /></div>)}</div>
    <LoadCard r={r} unit="這一年" youth={youth} />
    <button class="enter" onClick={() => onEnter({ year: y })}>進入流年盤 <IconChevronRight size={16} /></button>
    <p class="dom">{dominantText(r)}</p>
    {(() => { const mainShown = cats.filter((x) => MAIN_CATS.includes(x.key)); const g = totalGapNote(mainShown, { unit: '這一年', labelOf: (k) => catDisplayLabel(k as CatKey, youth) }); return g ? <p class="cc-toil">{g}</p> : null; })()}
    <ScorePeriodSection
      uid={`year-${y}`}
      unit="month"
      cats={filterYouthKeys(MAIN_CATS, youth)}
      labelOf={(k) => catDisplayLabel(k, youth)}
      currentId={(() => { const t = new Date(); const l = Solar.fromYmd(t.getFullYear(), t.getMonth() + 1, t.getDate()).getLunar(); return l.getYear() === y ? String(Math.abs(l.getMonth())) : undefined; })()}
      items={months.map((m, i) => ({ id: String(i + 1), label: LUNAR_MONTH_CN[i], result: m }))}
      onOpen={(id) => onJumpMonth(y, Number(id))}
    />
    {cats.map((x) => <CatCard key={x.key} r={x} youth={youth} />)}
  </div>;
}

const NUM = '一二三四五六七八九十';
function DecadePanel({ c, bz, onEnter, onJumpYear, life }: { c: ZChart; bz: BaZi; onEnter: (t: any) => void; onJumpYear: (year: number) => void; life?: LifeContext }) {
  const now = new Date().getFullYear();
  const dalims = ziweiDecades(c);
  const dayuns = bz.dayun;
  const segs = useMemo(() => intersectedPeriods(c, bz), [c, bz]);
  const dayunRow = useRef<HTMLDivElement>(null);
  const dalimRow = useRef<HTMLDivElement>(null);
  const segRow = useRef<HTMLDivElement>(null);
  const curDalim = Math.max(0, dalims.findIndex((d) => now >= d.startYear && now <= d.endYear));
  const [mode, setMode] = useState<'dalim' | 'dayun' | 'seg'>('dalim');
  const [di, setDi] = useState(curDalim);
  const [yi, setYi] = useState(Math.max(0, dayuns.findIndex((d) => now >= d.startYear && now <= d.endYear)));
  const [si, setSi] = useState(Math.max(0, segs.findIndex((s) => now >= s.startYear && now <= s.endYear)));
  const span = mode === 'dalim' ? { y0: dalims[di].startYear, y1: dalims[di].endYear }
    : mode === 'dayun' ? { y0: dayuns[yi].startYear, y1: dayuns[yi].endYear }
    : { y0: segs[si].startYear, y1: segs[si].endYear };
  const youth = isYouthAge(bz.birthYear, Math.floor((span.y0 + span.y1) / 2));
  const effLife = useMemo(() => youthLife(life, youth), [life, youth]);
  const cats: CatKey[] = MAIN_CATS;
  const r = useMemo(() => (fortuneSpan(c, bz, span.y0, span.y1, cats, undefined, true, effLife)), [c, bz, span.y0, span.y1, effLife]);
  const shown = filterYouthCats(r.cats, youth);
  useCenterSelected(() => [dalimRow.current, dayunRow.current, segRow.current], [span.y0, span.y1, mode]);
  const pickDalim = (k: number) => { setMode('dalim'); setDi(k); const hits = segs.map((s, i) => ({ s, i })).filter((x) => x.s.dalim.index === dalims[k].index); if (hits[0]) setSi(hits[0].i); const yk = dayuns.findIndex((d) => d.endYear >= dalims[k].startYear && d.startYear <= dalims[k].endYear); if (yk >= 0) setYi(yk); };
  const pickDayun = (k: number) => { setMode('dayun'); setYi(k); const hits = segs.map((s, i) => ({ s, i })).filter((x) => x.s.dayun.gz === dayuns[k].gz && x.s.dayun.startYear === dayuns[k].startYear); if (hits[0]) setSi(hits[0].i); const dk = dalims.findIndex((d) => d.endYear >= dayuns[k].startYear && d.startYear <= dayuns[k].endYear); if (dk >= 0) setDi(dk); };
  const pickSeg = (k: number) => { setMode('seg'); setSi(k); const s = segs[k]; const dk = dalims.findIndex((d) => d.index === s.dalim.index); if (dk >= 0) setDi(dk); const yk = dayuns.findIndex((d) => d.gz === s.dayun.gz && d.startYear === s.dayun.startYear); if (yk >= 0) setYi(yk); };
  const overlap = (r.segments ?? []).filter((x) => x.span.endYear >= span.y0 && x.span.startYear <= span.y1);
  return <div class="fpanel">
    <p class="row-lab">紫微大限</p>
    <div class="carousel" ref={dalimRow}>{dalims.map((d, k) => <button key={k} class={mode === 'dalim' && k === di ? 'on' : (mode !== 'dalim' && d.startYear <= span.y1 && d.endYear >= span.y0 ? 'dim' : '')} onClick={() => pickDalim(k)}><b>第{NUM[k] ?? k + 1}大限</b><small>{d.startYear}–{d.endYear}</small><small>{d.gz}・{d.name}</small></button>)}</div>
    <p class="row-lab">八字大運</p>
    <div class="carousel" ref={dayunRow}>{dayuns.map((d, k) => <button key={k} class={mode === 'dayun' && k === yi ? 'on' : (mode !== 'dayun' && d.startYear <= span.y1 && d.endYear >= span.y0 ? 'dim' : '')} onClick={() => pickDayun(k)}><b>{d.gz}</b><small>{d.startYear}–{d.endYear}</small><small>{d.startAge}–{d.endAge}歲</small></button>)}</div>
    {overlap.length > 0 && <>
      <p class="row-lab">重疊時段（大限 × 大運）</p>
      <div class="carousel segs" ref={segRow}>{overlap.map((x) => {
        const k = segs.findIndex((s) => s.startYear === x.span.startYear && s.endYear === x.span.endYear && s.dalim.gz === x.span.dalim.gz);
        const t = x.cats.find((c) => c.key === '總運');
        return <button key={`${x.span.startYear}-${x.span.dalim.gz}`} class={mode === 'seg' && k === si ? 'on' : ''} onClick={() => k >= 0 && pickSeg(k)}>
          <b>{x.span.startYear}–{x.span.endYear}</b>
          <small>{x.span.dalim.gz}·{x.span.dalim.name} × {x.span.dayun.gz}</small>
          <small>{t?.rating} {t?.score}</small>
        </button>;
      })}</div>
    </>}
    <div class="fhead"><h3>{r.title}</h3><span>{r.zwLabel}</span><span>{r.bzLabel}</span></div>
    <Donuts r={r} youth={youth} />
    <LoadCard r={r} unit="這段期間" youth={youth} />
    {mode !== 'dayun' && <button class="enter" onClick={() => onEnter({ decade: dalims[di].index })}>進入大限盤 <IconChevronRight size={16} /></button>}
    <div class="catcard"><div class="cc-h"><span class="cc-t">這段總結</span></div><p class="cc-s">{dominantText(r)}分數由 {span.y0}–{span.y1} 的大限結構與各年平均（各占一半）合成：{shown.map((x) => `${catDisplayLabel(x.key, youth)}${x.rating} ${x.score}`).join('、')}。{r.bestYear && r.worstYear && r.bestYear.year !== r.worstYear.year ? `這段期間較旺的是 ${r.bestYear.year} 年（總運 ${r.bestYear.score}），較弱的是 ${r.worstYear.year} 年（總運 ${r.worstYear.score}）。` : ''}</p>{(() => { const g = totalGapNote(shown, { unit: '這段期間', labelOf: (k) => catDisplayLabel(k as CatKey, youth) }); return g ? <p class="cc-toil">{g}</p> : null; })()}</div>
    {r.yearResults && r.years && r.yearResults.length > 0 && <ScorePeriodSection
      uid={`dec-${span.y0}-${span.y1}`}
      unit="year"
      cats={filterYouthKeys(MAIN_CATS, youth)}
      labelOf={(k) => catDisplayLabel(k, youth)}
      currentId={now >= span.y0 && now <= span.y1 ? String(now) : undefined}
      items={r.yearResults.map((yr, i) => ({ id: String(r.years![i]), label: String(r.years![i]), result: yr }))}
      onOpen={(id) => onJumpYear(Number(id))}
    />}
    {shown.map((x) => <CatCard key={x.key} r={x} youth={youth} />)}
  </div>;
}
