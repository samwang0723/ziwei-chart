import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ZChart } from '../lib/ziwei';
import type { BaZi } from '../lib/bazi';
import { fortune, fortuneSpan, weekDays, lunarMonthDays, dominantText, ziweiDecades, intersectedPeriods, lifeYearRange, loadFortuneWeight, saveFortuneWeight, loadFortuneDetail, saveFortuneDetail, detailCaption, viewCat, viewFortune, DEFAULT_WEIGHT, MAIN_CATS, HEALTH_DISCLAIMER, FAMILY_NOTE, energyClass, type CatKey, type CatResult, type FortuneResult, type DetailMode } from '../lib/fortune';
import type { LifeContext } from '../lib/life';
import { liunianList } from '../lib/bazi';
import { withTiming, timingFromScores, monthNames } from '../lib/plain';
import { LUNAR_MONTH_CN } from '../lib/consts';
import { Donut, CiteBox, PlainBlock } from './common';
import { MonthEnergyChart } from './MonthEnergyChart';
import { IconBtn, IconChevronLeft, IconChevronRight, IconChevronDown, IconChevronUp } from './icons';
import L from 'lunar-javascript';
const { Solar } = L as any;

const TABS = ['昨日', '今日', '明日', '周運', '月運', '年運', '十年'] as const;
type Tab = (typeof TABS)[number];
const ymd = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const shift = (s: string, n: number) => { const [y, m, d] = s.split('-').map(Number); const x = Solar.fromYmd(y, m, d).next(n); return `${x.getYear()}-${x.getMonth()}-${x.getDay()}`; };

export function FortuneView({ c, bz, onEnter, life }: { c: ZChart; bz: BaZi; onEnter: (t: { year?: number; month?: number; decade?: number }) => void; life?: LifeContext }) {
  const today = ymd(new Date());
  const [tab, setTab] = useState<Tab>('今日');
  const [base, setBase] = useState(today);
  const [weight, setWeight] = useState(loadFortuneWeight);
  const [detail, setDetail] = useState<DetailMode>(loadFortuneDetail);
  const setW = (w: number) => setWeight(saveFortuneWeight(w));
  const setD = (d: DetailMode) => setDetail(saveFortuneDetail(d));
  return <div class="fortune">
    <div class="ftabs">{TABS.map((t) => <button key={t} class={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>
    <WeightBar weight={weight} setWeight={setW} detail={detail} setDetail={setD} />
    {tab !== '十年' && tab !== '年運' && <DateStrip base={base} setBase={setBase} />}
    {(tab === '昨日' || tab === '今日' || tab === '明日') && <DayPanel c={c} bz={bz} date={shift(base, tab === '昨日' ? -1 : tab === '明日' ? 1 : 0)} weight={weight} detail={detail} life={life} />}
    {tab === '周運' && <WeekPanel c={c} bz={bz} date={base} weight={weight} detail={detail} life={life} />}
    {tab === '月運' && <MonthPanel c={c} bz={bz} date={base} onEnter={onEnter} weight={weight} detail={detail} life={life} />}
    {tab === '年運' && <YearPanel c={c} bz={bz} date={base} onEnter={onEnter} weight={weight} detail={detail} life={life} />}
    {tab === '十年' && <DecadePanel c={c} bz={bz} onEnter={onEnter} weight={weight} detail={detail} life={life} />}
    <p class="note">每個分數都是「紫微＋八字」的綜合分，預設紫微 55%、八字 45%（依參考命盤校正），可在上方調整比重。點類別卡片可看兩邊明細與命理依據。模型說明見「說明」頁。</p>
  </div>;
}

export function WeightBar({ weight, setWeight, detail, setDetail }: { weight: number; setWeight: (w: number) => void; detail: DetailMode; setDetail: (d: DetailMode) => void }) {
  const z = Math.round(weight * 100), b = 100 - z;
  return <div class="wbar">
    <div class="wbar-row">
      <span class="wbar-l">評分比重</span>
      <span class="wbar-t">紫微 {z}%</span>
      <input class="wbar-range" type="range" min="20" max="80" step="5" value={z} aria-label="紫微評分比重" onInput={(e) => setWeight(Number((e.target as HTMLInputElement).value) / 100)} />
      <span class="wbar-t">八字 {b}%</span>
      {weight !== DEFAULT_WEIGHT && <button class="wbar-reset" onClick={() => setWeight(DEFAULT_WEIGHT)}>恢復預設</button>}
    </div>
    <div class="wbar-row">
      <span class="wbar-l">明細</span>
      {([['all', '綜合'], ['紫微', '只看紫微'], ['八字', '只看八字']] as const).map(([k, lab]) => <button key={k} class={detail === k ? 'on' : ''} onClick={() => setDetail(k)}>{lab}</button>)}
    </div>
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

function ScoreBits({ r }: { r: CatResult }) {
  return <span class="cc-scores">
    <span class="cc-r">{r.rating}・{r.score}</span>
    <span class="cc-split">紫微 {r.ziwei.score}・八字 {r.bazi.score}</span>
  </span>;
}

function CatCard({ r, title, detail = 'all' }: { r: CatResult; title?: string; detail?: 'all' | '紫微' | '八字' }) {
  const [open, setOpen] = useState(false);
  const [fi, setFi] = useState<number | null>(null);
  const factors = detail === 'all' ? r.factors : r.factors.filter((f) => (f.side ?? (detail === '紫微' ? '紫微' : '八字')) === detail);
  return <div class={`catcard t-${r.tone}`}>
    <div class="cc-h" onClick={() => setOpen(!open)}>
      <span class="cc-t">{title ?? r.key}</span>
      <span class={`elabel t-${r.tone}`}>{r.label}</span>
      <ScoreBits r={r} />
      <span class="chev">{open ? <IconChevronUp size={16} /> : <>命理依據<IconChevronDown size={16} /></>}</span>
    </div>
    <PlainBlock plain={r.plain} />
    {r.key === '健康' && <p class="note health-note">{HEALTH_DISCLAIMER}</p>}
    {r.key === '家庭' && <p class="note health-note">{FAMILY_NOTE}</p>}
    {r.diverge && <p class="diverge-note">{r.diverge}</p>}
    {open && <div class="factors">
      <div class="fsum">綜合 {r.score}　＝　紫微 {Math.round(r.weight * 100)}% × {r.ziwei.score} ＋ 八字 {Math.round((1 - r.weight) * 100)}% × {r.bazi.score}</div>
      {r.blendNote && <p class="cc-blend">{r.blendNote}</p>}
      <div class="fsum side">紫微　正 +{r.ziwei.pos.toFixed(1)}　負 −{r.ziwei.neg.toFixed(1)}　　八字　正 +{r.bazi.pos.toFixed(1)}　負 −{r.bazi.neg.toFixed(1)}</div>
      <p class="cc-s">{r.summary}</p>
      {factors.map((f, i) => <div key={i} class="factor" onClick={() => setFi(fi === i ? null : i)}>
        <div class="f-row"><span class={f.value > 0 ? 'fv pos' : 'fv neg'}>{f.value > 0 ? '+' : ''}{Math.abs(f.value) < 1 ? f.value.toFixed(2) : f.value.toFixed(1)}</span><span class="f-side">{f.side ?? ''}</span><span>{f.label}</span></div>
        {f.plain && <div class="f-plain">{f.plain}</div>}
        {fi === i && <div class="f-why">{f.why}{f.cites?.map((c, k) => <CiteBox key={k} c={c} mine={`這一項在你這段時間的盤面上對應到：${f.label}。`} />)}</div>}
      </div>)}
    </div>}
  </div>;
}

function Donuts({ r }: { r: FortuneResult }) {
  const n = r.cats.length;
  const cls = n === 9 ? 'donuts nine' : n === 5 ? 'donuts five' : 'donuts';
  return <div class={cls}>{r.cats.map((x) => <div class="donut-wrap" key={x.key}><Donut value={x.score} label={x.key} sub={x.rating} /><span class="donut-split">紫微 {x.ziwei.score}・八字 {x.bazi.score}</span></div>)}</div>;
}

function DayPanel({ c, bz, date, weight, detail, life }: { c: ZChart; bz: BaZi; date: string; weight: number; detail: DetailMode; life?: LifeContext }) {
  const r = useMemo(() => viewFortune(fortune(c, bz, 'day', { date, weight, life }), detail), [c, bz, date, weight, life, detail]);
  return <div class="fpanel">
    <div class="fhead"><h3>{r.title}</h3><span>{r.zwLabel}　{r.bzLabel}</span></div>
    <ModeCap detail={detail} />
    <Donuts r={r} />
    <p class="dom">{dominantText(r)}</p>
    {r.cats.map((x) => <CatCard key={x.key} r={x} detail={detail} />)}
  </div>;
}

const SUB: { k: CatKey; t: string }[] = [{ k: '總運', t: '總體' }, { k: '工作', t: '工作' }, { k: '財運', t: '財運' }, { k: '愛情', t: '愛情' }, { k: '健康', t: '健康' }, { k: '家庭', t: '家庭' }];
function ModeCap({ detail }: { detail: DetailMode }) {
  const cap = detailCaption(detail);
  return cap ? <span class="mode-cap">{cap}</span> : null;
}

function EnergyBars({ items, today }: { items: { key: string; md: string; wd?: string; prefix?: string; cat: CatResult }[]; today?: string }) {
  return <div class="bars clean">{items.map((d) => {
    const x = d.cat;
    const ev = energyClass(x.pos, x.neg, x.score, x.factors);
    const isToday = today != null && d.key === today;
    return <div class="bar" key={d.key} title={ev.why ?? `${ev.label}　正負 ${ev.ratio}`}>
      <span class="blabel">{ev.label}</span>
      <div class="bwrap"><div class={`bfill t-${ev.tone}`} style={{ height: `${ev.height}%` }} /></div>
      {d.wd && <small class={isToday ? 'is-today' : ''}>{d.prefix ?? '週'}{d.wd}</small>}
    </div>;
  })}</div>;
}

function WeekPanel({ c, bz, date, weight, detail, life }: { c: ZChart; bz: BaZi; date: string; weight: number; detail: DetailMode; life?: LifeContext }) {
  const days = weekDays(date);
  const res = useMemo(() => days.map((d) => viewFortune(fortune(c, bz, 'day', { date: d.date, weight, life }), detail)), [c, bz, date, weight, life, detail]);
  const [sub, setSub] = useState<CatKey>('總運');
  const ci = SUB.findIndex((s) => s.k === sub);
  return <div class="fpanel">
    <div class="fhead"><h3>本周能量（{days[0].md}-{days[6].md}）</h3></div>
    <div class="subtabs">{SUB.map((s) => <button key={s.k} class={s.k === sub ? 'on' : ''} onClick={() => setSub(s.k)}>{s.t}</button>)}</div>
    <div class="energy-box">
      <div class="blegend above"><ModeCap detail={detail} /><span><i class="t-pos" />正能量</span><span><i class="t-neg" />負能量</span><span><i class="t-mix" />正負能量</span></div>
      <EnergyBars today={ymd(new Date())} items={res.map((r, i) => ({ key: days[i].date, md: days[i].md, wd: days[i].wd, cat: r.cats[ci] }))} />
    </div>
    {SUB.map((s, k) => { const best = res.reduce((a, r, i) => (r.cats[k].score > res[a].cats[k].score ? i : a), 0); const worst = res.reduce((a, r, i) => (r.cats[k].score < res[a].cats[k].score ? i : a), 0); return <div key={s.k}>
      <CatCard r={res[best].cats[k]} title={`${s.k === '總運' ? '總運' : s.t} 週${days[best].wd}最強`} detail={detail} />
      {s.k === sub && <p class="note">最弱：週{days[worst].wd}（{res[worst].cats[k].rating}・{res[worst].cats[k].score}，紫微 {res[worst].cats[k].ziwei.score}・八字 {res[worst].cats[k].bazi.score}）</p>}
    </div>; })}
  </div>;
}

function MonthPanel({ c, bz, date, onEnter, weight, detail, life }: { c: ZChart; bz: BaZi; date: string; onEnter: (t: any) => void; weight: number; detail: DetailMode; life?: LifeContext }) {
  const [y, m, d] = date.split('-').map(Number);
  const lun = Solar.fromYmd(y, m, d).getLunar();
  const [ly, setLy] = useState(lun.getYear());
  const [lm, setLm] = useState(Math.abs(lun.getMonth()));
  const [sub, setSub] = useState<CatKey>('總運');
  const r = useMemo(() => viewFortune(fortune(c, bz, 'month', { year: ly, lunarMonth: lm, weight, life }), detail), [c, bz, ly, lm, weight, life, detail]);
  const list = useMemo(() => Array.from({ length: 12 }, (_, i) => fortune(c, bz, 'month', { year: ly, lunarMonth: i + 1, weight, life }, ['總運'])), [c, bz, ly, weight, life]);
  const days = useMemo(() => lunarMonthDays(ly, lm), [ly, lm]);
  const dayRes = useMemo(() => days.map((d) => fortune(c, bz, 'day', { date: d.date, weight, life })), [c, bz, days, weight, life]);
  const ci = SUB.findIndex((s) => s.k === sub);
  return <div class="fpanel">
    <div class="fhead"><h3>{ly}年 農曆{LUNAR_MONTH_CN[lm - 1]}（{r.range}）</h3><span>{r.zwLabel}　{r.bzLabel}</span></div>
    <div class="msel"><button onClick={() => setLy(ly - 1)} aria-label="上一年"><IconChevronLeft size={16} />{ly - 1}</button>{list.map((x, i) => <button key={i} class={i + 1 === lm ? 'on' : ''} onClick={() => setLm(i + 1)}><b>{LUNAR_MONTH_CN[i]}</b><small>{x.range}</small></button>)}<button onClick={() => setLy(ly + 1)} aria-label="下一年">{ly + 1}<IconChevronRight size={16} /></button></div>
    <ModeCap detail={detail} />
    <Donuts r={r} />
    <div class="subtabs">{SUB.map((s) => <button key={s.k} class={s.k === sub ? 'on' : ''} onClick={() => setSub(s.k)}>{s.t}</button>)}</div>
    <div class="energy-box">
      <div class="blegend above"><ModeCap detail={detail} /><span><i class="t-pos" />正能量</span><span><i class="t-neg" />負能量</span><span><i class="t-mix" />正負能量</span></div>
      <MonthEnergyChart today={ymd(new Date())} items={dayRes.map((fr, i) => ({ date: days[i].date, md: days[i].md, wd: days[i].wd, lunar: days[i].lunar, cat: viewCat(fr.cats[ci], detail) }))} />
    </div>
    <button class="enter" onClick={() => onEnter({ year: ly, month: lm })}>進入流月盤 <IconChevronRight size={16} /></button>
    <p class="dom">本月{dominantText(r)}</p>
    {r.cats.map((x) => <CatCard key={x.key} r={x} detail={detail} />)}
  </div>;
}

function YearPanel({ c, bz, date, onEnter, weight, detail, life }: { c: ZChart; bz: BaZi; date: string; onEnter: (t: any) => void; weight: number; detail: DetailMode; life?: LifeContext }) {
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
  useEffect(() => {
    decRow.current?.querySelector<HTMLElement>('.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    yearRow.current?.querySelector<HTMLElement>('.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [y, decade]);
  const pickDec = (d: number) => {
    const a = Math.max(start, d), b = Math.min(end, d + 9);
    setY(todayY >= a && todayY <= b ? todayY : a);
  };
  const cur = years.find((x) => x.year === y);
  const all: CatKey[] = ['總運', '工作', '財運', '愛情', '健康', '家庭', '人際', '出行', '父母', '子女'];
  const r = useMemo(() => viewFortune(fortune(c, bz, 'year', { year: y, weight, life }, all), detail), [c, bz, y, weight, life, detail]);
  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => viewFortune(fortune(c, bz, 'month', { year: y, lunarMonth: i + 1, weight, life }, all), detail)), [c, bz, y, weight, life, detail]);
  const cats = useMemo(() => r.cats.map((x) => ({ ...x, plain: withTiming(x.plain, timingFromScores(months.map((m, i) => ({ name: monthNames(i + 1), score: m.cats.find((c) => c.key === x.key)?.score ?? m.cats[0].score })))) })), [r, months]);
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
    <ModeCap detail={detail} />
    <div class="donuts nine">{cats.map((x) => <div class="donut-wrap" key={x.key}><Donut value={x.score} label={x.key} sub={x.rating} size={68} /><span class="donut-split">紫微 {x.ziwei.score}・八字 {x.bazi.score}</span></div>)}</div>
    <button class="enter" onClick={() => onEnter({ year: y })}>進入流年盤 <IconChevronRight size={16} /></button>
    <p class="dom">{dominantText(r)}</p>
    {cats.map((x) => <CatCard key={x.key} r={x} detail={detail} />)}
  </div>;
}

const NUM = '一二三四五六七八九十';
function DecadePanel({ c, bz, onEnter, weight, detail, life }: { c: ZChart; bz: BaZi; onEnter: (t: any) => void; weight: number; detail: DetailMode; life?: LifeContext }) {
  const now = new Date().getFullYear();
  const dalims = ziweiDecades(c);
  const dayuns = bz.dayun;
  const segs = useMemo(() => intersectedPeriods(c, bz), [c, bz]);
  const dayunRow = useRef<HTMLDivElement>(null);
  const curDalim = Math.max(0, dalims.findIndex((d) => now >= d.startYear && now <= d.endYear));
  const [mode, setMode] = useState<'dalim' | 'dayun' | 'seg'>('dalim');
  const [di, setDi] = useState(curDalim);
  const [yi, setYi] = useState(Math.max(0, dayuns.findIndex((d) => now >= d.startYear && now <= d.endYear)));
  const [si, setSi] = useState(Math.max(0, segs.findIndex((s) => now >= s.startYear && now <= s.endYear)));
  const span = mode === 'dalim' ? { y0: dalims[di].startYear, y1: dalims[di].endYear }
    : mode === 'dayun' ? { y0: dayuns[yi].startYear, y1: dayuns[yi].endYear }
    : { y0: segs[si].startYear, y1: segs[si].endYear };
  const cats: CatKey[] = MAIN_CATS;
  const r = useMemo(() => viewFortune(fortuneSpan(c, bz, span.y0, span.y1, cats, weight, true, life), detail), [c, bz, span.y0, span.y1, weight, life, detail]);
  useEffect(() => {
    const el = dayunRow.current?.querySelector('button.on, button.dim') as HTMLElement | null;
    el?.scrollIntoView({ inline: 'start', block: 'nearest', behavior: 'instant' as ScrollBehavior });
  }, [span.y0, span.y1, mode]);
  const pickDalim = (k: number) => { setMode('dalim'); setDi(k); const hits = segs.map((s, i) => ({ s, i })).filter((x) => x.s.dalim.index === dalims[k].index); if (hits[0]) setSi(hits[0].i); const yk = dayuns.findIndex((d) => d.endYear >= dalims[k].startYear && d.startYear <= dalims[k].endYear); if (yk >= 0) setYi(yk); };
  const pickDayun = (k: number) => { setMode('dayun'); setYi(k); const hits = segs.map((s, i) => ({ s, i })).filter((x) => x.s.dayun.gz === dayuns[k].gz && x.s.dayun.startYear === dayuns[k].startYear); if (hits[0]) setSi(hits[0].i); const dk = dalims.findIndex((d) => d.endYear >= dayuns[k].startYear && d.startYear <= dayuns[k].endYear); if (dk >= 0) setDi(dk); };
  const pickSeg = (k: number) => { setMode('seg'); setSi(k); const s = segs[k]; const dk = dalims.findIndex((d) => d.index === s.dalim.index); if (dk >= 0) setDi(dk); const yk = dayuns.findIndex((d) => d.gz === s.dayun.gz && d.startYear === s.dayun.startYear); if (yk >= 0) setYi(yk); };
  const overlap = (r.segments ?? []).filter((x) => x.span.endYear >= span.y0 && x.span.startYear <= span.y1);
  return <div class="fpanel">
    <p class="row-lab">紫微大限</p>
    <div class="carousel">{dalims.map((d, k) => <button key={k} class={mode === 'dalim' && k === di ? 'on' : (mode !== 'dalim' && d.startYear <= span.y1 && d.endYear >= span.y0 ? 'dim' : '')} onClick={() => pickDalim(k)}><b>第{NUM[k] ?? k + 1}大限</b><small>{d.startYear}–{d.endYear}</small><small>{d.gz}・{d.name}</small></button>)}</div>
    <p class="row-lab">八字大運</p>
    <div class="carousel" ref={dayunRow}>{dayuns.map((d, k) => <button key={k} class={mode === 'dayun' && k === yi ? 'on' : (mode !== 'dayun' && d.startYear <= span.y1 && d.endYear >= span.y0 ? 'dim' : '')} onClick={() => pickDayun(k)}><b>{d.gz}</b><small>{d.startYear}–{d.endYear}</small><small>{d.startAge}–{d.endAge}歲</small></button>)}</div>
    {overlap.length > 0 && <>
      <p class="row-lab">重疊時段（大限 × 大運）</p>
      <div class="carousel segs">{overlap.map((x) => {
        const k = segs.findIndex((s) => s.startYear === x.span.startYear && s.endYear === x.span.endYear && s.dalim.gz === x.span.dalim.gz);
        const t = x.cats.find((c) => c.key === '總運');
        return <button key={`${x.span.startYear}-${x.span.dalim.gz}`} class={mode === 'seg' && k === si ? 'on' : ''} onClick={() => k >= 0 && pickSeg(k)}>
          <b>{x.span.startYear}–{x.span.endYear}</b>
          <small>{x.span.dalim.gz}·{x.span.dalim.name} × {x.span.dayun.gz}</small>
          <small>綜合 {t?.score}（紫微 {t?.ziwei.score}・八字 {t?.bazi.score}）</small>
        </button>;
      })}</div>
    </>}
    <div class="fhead"><h3>{r.title}</h3><span>{r.zwLabel}</span><span>{r.bzLabel}</span></div>
    <ModeCap detail={detail} />
    <Donuts r={r} />
    {mode !== 'dayun' && <button class="enter" onClick={() => onEnter({ decade: dalims[di].index })}>進入大限盤 <IconChevronRight size={16} /></button>}
    <div class="catcard"><div class="cc-h"><span class="cc-t">這段總結</span></div><p class="cc-s">{dominantText(r)}分數是 {span.y0}–{span.y1} 各年綜合分的平均，{r.cats.map((x) => `${x.key}${x.rating} ${x.score}（紫微 ${x.ziwei.score}・八字 ${x.bazi.score}）`).join('、')}。{r.bestYear && r.worstYear && r.bestYear.year !== r.worstYear.year ? `這段期間較旺的是 ${r.bestYear.year} 年（總運 ${r.bestYear.score}），較弱的是 ${r.worstYear.year} 年（總運 ${r.worstYear.score}）。` : ''}{r.cats[0]?.diverge ?? ''}</p></div>
    {r.cats.map((x) => <CatCard key={x.key} r={x} detail={detail} />)}
  </div>;
}
