import { useMemo, useState } from 'preact/hooks';
import type { ZChart } from '../lib/ziwei';
import type { BaZi } from '../lib/bazi';
import { fortune, weekDays, dominantText, type CatKey, type CatResult, type FortuneResult } from '../lib/fortune';
import { withTiming, timingFromScores, monthNames } from '../lib/plain';
import { LUNAR_MONTH_CN } from '../lib/consts';
import { Donut, CiteBox, PlainBlock } from './common';
import { IconBtn, IconChevronLeft, IconChevronRight, IconChevronDown, IconChevronUp } from './icons';
import L from 'lunar-javascript';
const { Solar } = L as any;

const TABS = ['昨日', '今日', '明日', '周運', '月運', '年運', '大運'] as const;
type Tab = (typeof TABS)[number];
const ymd = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const shift = (s: string, n: number) => { const [y, m, d] = s.split('-').map(Number); const x = Solar.fromYmd(y, m, d).next(n); return `${x.getYear()}-${x.getMonth()}-${x.getDay()}`; };

export function FortuneView({ c, bz, onEnter }: { c: ZChart; bz: BaZi; onEnter: (t: { year?: number; month?: number; decade?: number }) => void }) {
  const today = ymd(new Date());
  const [tab, setTab] = useState<Tab>('今日');
  const [base, setBase] = useState(today);
  return <div class="fortune">
    <div class="ftabs">{TABS.map((t) => <button key={t} class={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>
    <DateStrip base={base} setBase={setBase} />
    {(tab === '昨日' || tab === '今日' || tab === '明日') && <DayPanel c={c} bz={bz} date={shift(base, tab === '昨日' ? -1 : tab === '明日' ? 1 : 0)} />}
    {tab === '周運' && <WeekPanel c={c} bz={bz} date={base} />}
    {tab === '月運' && <MonthPanel c={c} bz={bz} date={base} onEnter={onEnter} />}
    {tab === '年運' && <YearPanel c={c} bz={bz} date={base} onEnter={onEnter} />}
    {tab === '大運' && <DecadePanel c={c} bz={bz} onEnter={onEnter} />}
    <p class="note">評分模型完全透明：每個分數都由「哪顆星、哪個化、哪組干支」加減而來，點各類別卡片可看明細。模型說明見「說明」頁。</p>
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

function CatCard({ r, title }: { r: CatResult; title?: string }) {
  const [open, setOpen] = useState(false);
  const [fi, setFi] = useState<number | null>(null);
  return <div class={`catcard t-${r.tone}`}>
    <div class="cc-h" onClick={() => setOpen(!open)}>
      <span class="cc-t">{title ?? r.key}</span>
      <span class={`elabel t-${r.tone}`}>{r.label}</span>
      <span class="cc-r">{r.rating}・{r.score}</span>
      <span class="chev">{open ? <IconChevronUp size={16} /> : <>命理依據<IconChevronDown size={16} /></>}</span>
    </div>
    <PlainBlock plain={r.plain} />
    {open && <div class="factors">
      <div class="fsum">命理依據　正能量 +{r.pos.toFixed(1)}　負能量 −{r.neg.toFixed(1)}</div>
      <p class="cc-s">{r.summary}</p>
      {r.factors.map((f, i) => <div key={i} class="factor" onClick={() => setFi(fi === i ? null : i)}>
        <div class="f-row"><span class={f.value > 0 ? 'fv pos' : 'fv neg'}>{f.value > 0 ? '+' : ''}{f.value.toFixed(1)}</span><span>{f.label}</span></div>
        {fi === i && <div class="f-why">{f.why}{f.cites?.map((c, k) => <CiteBox key={k} c={c} mine={`這一項在你這段時間的盤面上對應到：${f.label}。`} />)}</div>}
      </div>)}
    </div>}
  </div>;
}

function Donuts({ r }: { r: FortuneResult }) {
  return <div class="donuts">{r.cats.map((x) => <Donut key={x.key} value={x.score} label={x.key} sub={x.rating} />)}</div>;
}

function DayPanel({ c, bz, date }: { c: ZChart; bz: BaZi; date: string }) {
  const r = useMemo(() => fortune(c, bz, 'day', { date }), [c, bz, date]);
  return <div class="fpanel">
    <div class="fhead"><h3>{r.title}</h3><span>流日 {r.gz}</span></div>
    <Donuts r={r} />
    <p class="dom">{dominantText(r)}</p>
    {r.cats.map((x) => <CatCard key={x.key} r={x} />)}
  </div>;
}

const SUB: { k: CatKey; t: string }[] = [{ k: '總運', t: '總體' }, { k: '工作', t: '工作' }, { k: '財運', t: '財運' }, { k: '愛情', t: '愛情' }];
function WeekPanel({ c, bz, date }: { c: ZChart; bz: BaZi; date: string }) {
  const days = weekDays(date);
  const res = useMemo(() => days.map((d) => fortune(c, bz, 'day', { date: d.date })), [c, bz, date]);
  const [sub, setSub] = useState<CatKey>('總運');
  const ci = SUB.findIndex((s) => s.k === sub);
  return <div class="fpanel">
    <div class="fhead"><h3>本周能量（{days[0].md}-{days[6].md}）</h3></div>
    <div class="subtabs">{SUB.map((s) => <button key={s.k} class={s.k === sub ? 'on' : ''} onClick={() => setSub(s.k)}>{s.t}</button>)}</div>
    <div class="bars">{res.map((r, i) => { const x = r.cats[ci]; return <div class="bar" key={i}><span class={`blabel t-${x.tone}`}>{x.label}</span><div class="bwrap"><div class={`bfill t-${x.tone}`} style={{ height: `${Math.max(6, x.score)}%` }} /></div><small>週{days[i].wd}</small><small class="bd">{days[i].md}</small></div>; })}</div>
    <div class="blegend"><span><i class="t-pos" />正能量</span><span><i class="t-neg" />負能量</span><span><i class="t-mix" />正負能量</span></div>
    {SUB.map((s, k) => { const best = res.reduce((a, r, i) => (r.cats[k].score > res[a].cats[k].score ? i : a), 0); const worst = res.reduce((a, r, i) => (r.cats[k].score < res[a].cats[k].score ? i : a), 0); return <div key={s.k}>
      <CatCard r={res[best].cats[k]} title={`${s.k === '總運' ? '總運' : s.t} 週${days[best].wd}最強`} />
      {s.k === sub && <p class="note">最弱：週{days[worst].wd}（{res[worst].cats[k].rating}・{res[worst].cats[k].factors[0]?.label ?? ''}）</p>}
    </div>; })}
  </div>;
}

function MonthPanel({ c, bz, date, onEnter }: { c: ZChart; bz: BaZi; date: string; onEnter: (t: any) => void }) {
  const [y, m, d] = date.split('-').map(Number);
  const lun = Solar.fromYmd(y, m, d).getLunar();
  const [ly, setLy] = useState(lun.getYear());
  const [lm, setLm] = useState(Math.abs(lun.getMonth()));
  const r = useMemo(() => fortune(c, bz, 'month', { year: ly, lunarMonth: lm }), [c, bz, ly, lm]);
  const list = useMemo(() => Array.from({ length: 12 }, (_, i) => fortune(c, bz, 'month', { year: ly, lunarMonth: i + 1 }, ['總運'])), [c, bz, ly]);
  return <div class="fpanel">
    <div class="fhead"><h3>{ly}年 農曆{LUNAR_MONTH_CN[lm - 1]}（{r.range}）</h3><span>流月 {r.gz}</span></div>
    <div class="msel"><button onClick={() => setLy(ly - 1)} aria-label="上一年"><IconChevronLeft size={16} />{ly - 1}</button>{list.map((x, i) => <button key={i} class={i + 1 === lm ? 'on' : ''} onClick={() => setLm(i + 1)}><b>{LUNAR_MONTH_CN[i]}</b><small>{x.range}</small></button>)}<button onClick={() => setLy(ly + 1)} aria-label="下一年">{ly + 1}<IconChevronRight size={16} /></button></div>
    <Donuts r={r} />
    <button class="enter" onClick={() => onEnter({ year: ly, month: lm })}>進入流月盤 <IconChevronRight size={16} /></button>
    <p class="dom">本月{dominantText(r)}</p>
    {r.cats.map((x) => <CatCard key={x.key} r={x} />)}
  </div>;
}

function YearPanel({ c, bz, date, onEnter }: { c: ZChart; bz: BaZi; date: string; onEnter: (t: any) => void }) {
  const [y0] = date.split('-').map(Number);
  const [y, setY] = useState(y0);
  const all: CatKey[] = ['總運', '工作', '財運', '愛情', '健康', '人際', '出行', '父母', '子女'];
  const r = useMemo(() => fortune(c, bz, 'year', { year: y }, all), [c, bz, y]);
  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => fortune(c, bz, 'month', { year: y, lunarMonth: i + 1 }, all)), [c, bz, y]);
  const cats = useMemo(() => r.cats.map((x) => ({ ...x, plain: withTiming(x.plain, timingFromScores(months.map((m, i) => ({ name: monthNames(i + 1), score: m.cats.find((c) => c.key === x.key)?.score ?? m.cats[0].score })))) })), [r, months]);
  return <div class="fpanel">
    <div class="msel">{[y0 - 2, y0 - 1, y0, y0 + 1, y0 + 2].map((x) => <button key={x} class={x === y ? 'on' : ''} onClick={() => setY(x)}><b>{x}</b></button>)}</div>
    <div class="fhead"><h3>{y}年（農曆 {r.range}）</h3><span>流年 {r.gz}</span></div>
    <div class="donuts nine">{cats.map((x) => <Donut key={x.key} value={x.score} label={x.key} sub={x.rating} size={68} />)}</div>
    <button class="enter" onClick={() => onEnter({ year: y })}>進入流年盤 <IconChevronRight size={16} /></button>
    <p class="dom">{dominantText(r)}</p>
    {cats.map((x) => <CatCard key={x.key} r={x} />)}
  </div>;
}

function DecadePanel({ c, bz, onEnter }: { c: ZChart; bz: BaZi; onEnter: (t: any) => void }) {
  const birthY = Number(c.solarDate.split('-')[0]); const now = new Date().getFullYear();
  const decs = [...c.palaces].sort((a, b) => a.decadal[0] - b.decadal[0]).filter((p) => p.decadal[0] < 100);
  const curI = Math.max(0, decs.findIndex((p) => now - birthY + 1 >= p.decadal[0] && now - birthY + 1 <= p.decadal[1]));
  const [i, setI] = useState(curI);
  const p = decs[i];
  const r = useMemo(() => fortune(c, bz, 'decade', { decadeIndex: p.index }), [c, bz, p]);
  const NUM = '一二三四五六七八九十';
  return <div class="fpanel">
    <div class="carousel">{decs.map((d, k) => <button key={k} class={k === i ? 'on' : ''} onClick={() => setI(k)}><b>第{NUM[k] ?? k + 1}大運</b><small>{birthY + d.decadal[0] - 1}-{birthY + d.decadal[1] - 1}</small><small>{d.stem}{d.branch}・{d.name}</small></button>)}</div>
    <div class="fhead"><h3>{r.title}（{r.range}）</h3><span>大限 {r.gz}</span></div>
    <Donuts r={r} />
    <button class="enter" onClick={() => onEnter({ decade: p.index })}>進入大運盤 <IconChevronRight size={16} /></button>
    <div class="catcard"><div class="cc-h"><span class="cc-t">十年總結</span></div><p class="cc-s">{dominantText(r)}這十年以「{p.name}」為大限命宮。{r.cats.map((x) => `${x.key}${x.rating}`).join('、')}。最大的正面力量是「{r.cats.flatMap((x) => x.factors).filter((f) => f.value > 0).sort((a, b) => b.value - a.value)[0]?.label ?? '—'}」，最需要留意的是「{r.cats.flatMap((x) => x.factors).filter((f) => f.value < 0).sort((a, b) => a.value - b.value)[0]?.label ?? '—'}」。</p></div>
    {r.cats.map((x) => <CatCard key={x.key} r={x} />)}
  </div>;
}
