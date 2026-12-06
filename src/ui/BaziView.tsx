import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { LifeContext } from '../lib/life';
import type { BaZi, MingGongMethod } from '../lib/bazi';
import { tenGod, tenGodOfBranch, liunianList, jieqiMonths, liuriList, mingGongOf, xunkongOf, xingyunOf, zizuoOf, HIDDEN, formatYongshenGrades } from '../lib/bazi';
import { STEM_ELEMENT, BRANCH_ELEMENT, ELEMENT_CLASS, elementClass } from '../lib/consts';
import { analyzeBazi } from '../lib/analysis/bazi';
import { analyzeBaziSchools } from '../lib/schools/bazi';
import { natalCols, extraCols, ganZhiNotes } from '../lib/fine';
import { loadMingGongMethod, saveMingGongMethod } from './store';
import { SchoolView } from './SchoolView';
import { Sections } from './common';
import { IconChevronDown, IconChevronUp } from './icons';
import { ChengguCard } from './ChengguView';
import { centerSelectedRows } from './scrollRow';

const short = (g: string) => ({ 比肩: '比', 劫財: '劫', 食神: '食', 傷官: '傷', 偏財: '才', 正財: '財', 七殺: '殺', 正官: '官', 偏印: '梟', 正印: '印', 日主: '主' } as any)[g] || g;

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function GodPair({ gz, dm }: { gz: string; dm: string }) {
  return <span class="yun-gz">
    <span class="yun-line"><b class={`yun-ch ${elementClass(gz[0])}`}>{gz[0]}</b><i class="yun-god">{short(tenGod(dm, gz[0]))}</i></span>
    <span class="yun-line"><b class={`yun-ch ${elementClass(gz[1])}`}>{gz[1]}</b><i class="yun-god">{short(tenGodOfBranch(dm, gz[1]))}</i></span>
  </span>;
}

function YunRow({ lab, arrow, children, rowRef, tone }: { lab: string; arrow?: boolean; children: any; rowRef: { current: HTMLDivElement | null }; tone: 'a' | 'b' }) {
  return <div class={`yun-row tone-${tone}`}>
    <div class="yun-lab" aria-hidden="true"><span>{lab}</span>{arrow && <span class="yun-arr">→</span>}</div>
    <div class="yun-scroller" ref={rowRef}>{children}</div>
  </div>;
}


export function MingGongSwitch({ value, onChange }: { value: MingGongMethod; onChange: (m: MingGongMethod) => void }) {
  return <div class="seg ming-seg" role="group" aria-label="命宮算法">
    <button type="button" class={value === 'jie' ? 'on' : ''} onClick={() => onChange('jie')}>節氣月（常見）</button>
    <button type="button" class={value === 'zhongqi' ? 'on' : ''} onClick={() => onChange('zhongqi')}>中氣／太陽過宮</button>
  </div>;
}

export function BaziView({ bz, nowYear, life }: { bz: BaZi; nowYear: number; life?: LifeContext }) {
  const [mode, setMode] = useState<'fine' | 'simple'>('fine');
  const [method, setMethod] = useState<MingGongMethod>(() => loadMingGongMethod());
  useEffect(() => saveMingGongMethod(method), [method]);
  return <div class="bazi">
    <div class="toolbar">
      <div class="seg">
        <button type="button" class={mode === 'fine' ? 'on' : ''} onClick={() => setMode('fine')}>細盤</button>
        <button type="button" class={mode === 'simple' ? 'on' : ''} onClick={() => setMode('simple')}>概覽</button>
      </div>
      <MingGongSwitch value={method} onChange={setMethod} />
    </div>
    {mode === 'fine' ? <FineChart bz={bz} nowYear={nowYear} method={method} life={life} /> : <SimpleBazi bz={bz} nowYear={nowYear} method={method} life={life} />}
    <ChengguCard bz={bz} />
  </div>;
}

function SimpleBazi({ bz, nowYear, method, life }: { bz: BaZi; nowYear: number; method: MingGongMethod; life?: LifeContext }) {
  const dm = bz.dayMaster;
  const curIdx = Math.max(0, bz.dayun.findIndex((d) => nowYear >= d.startYear && nowYear <= d.endYear));
  const [dyi, setDyi] = useState(curIdx);
  const dy = bz.dayun[dyi];
  const years = useMemo(() => liunianList(dy.startYear, 10, bz.birthYear), [dy, bz]);
  const [yr, setYr] = useState<number>(nowYear >= dy.startYear && nowYear <= dy.endYear ? nowYear : dy.startYear);
  const months = useMemo(() => jieqiMonths(yr), [yr]);
  const [mi, setMi] = useState<number | null>(null);
  const yGz = years.find((y) => y.year === yr)?.gz ?? liunianList(yr, 1, bz.birthYear)[0].gz;
  const sections = useMemo(() => analyzeBazi(bz, { dayunGz: dy.gz, yearGz: yGz, monthGz: mi != null ? months[mi]?.gz : undefined }, life), [bz, dy, yGz, mi, months]);
  const sYun = useRef<HTMLDivElement>(null);
  const sYear = useRef<HTMLDivElement>(null);
  const sMonth = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { centerSelectedRows([sYun.current, sYear.current, sMonth.current]); }, [dyi, yr, mi, years, months]);
  const GZ = ({ gz, label, sub }: { gz: string; label?: string; sub?: string }) => <div class="gz">
    {label && <div class="gz-l">{label}</div>}
    <div class="gz-god">{short(tenGod(dm, gz[0]))}</div>
    <div class={`gz-c ${ELEMENT_CLASS[STEM_ELEMENT[gz[0]]]}`}>{gz[0]}</div>
    <div class={`gz-c ${ELEMENT_CLASS[BRANCH_ELEMENT[gz[1]]]}`}>{gz[1]}</div>
    <div class="gz-god">{short(tenGodOfBranch(dm, gz[1]))}</div>
    {sub && <div class="gz-s">{sub}</div>}
  </div>;
  const mg = mingGongOf(bz, method);
  return <>
    <div class="card">
      <table class="pillars">
        <thead><tr><th></th>{bz.pillars.map((p) => <th key={p.label}>{p.label}</th>)}</tr></thead>
        <tbody>
          <tr><td class="rh">十神</td>{bz.pillars.map((p) => <td key={p.label}>{p.ganGod}</td>)}</tr>
          <tr class="big"><td class="rh">天干</td>{bz.pillars.map((p) => <td key={p.label} class={ELEMENT_CLASS[STEM_ELEMENT[p.gan]]}>{p.gan}</td>)}</tr>
          <tr class="big"><td class="rh">地支</td>{bz.pillars.map((p) => <td key={p.label} class={ELEMENT_CLASS[BRANCH_ELEMENT[p.zhi]]}>{p.zhi}</td>)}</tr>
          <tr><td class="rh">藏干</td>{bz.pillars.map((p) => <td key={p.label}><div class="hid">{HIDDEN[p.zhi].map((s, i) => <div key={i}><span class={ELEMENT_CLASS[STEM_ELEMENT[s]]}>{s}</span>{short(p.zhiGods[i])}</div>)}</div></td>)}</tr>
          <tr><td class="rh">納音</td>{bz.pillars.map((p) => <td key={p.label}>{p.nayin}</td>)}</tr>
          <tr><td class="rh">地勢</td>{bz.pillars.map((p) => <td key={p.label}>{p.dishi}</td>)}</tr>
          <tr><td class="rh">自坐</td>{bz.pillars.map((p) => <td key={p.label}>{zizuoOf(p.gan, p.zhi)}</td>)}</tr>
          <tr><td class="rh">空亡</td>{bz.pillars.map((p) => <td key={p.label}>{p.xunkong}</td>)}</tr>
        </tbody>
      </table>
      <div class="kv">
        <span>日主 <b>{dm}{STEM_ELEMENT[dm]}</b>（{bz.strength.verdict}，生扶 {(bz.strength.ratio * 100).toFixed(0)}%）</span>
        <span>格局 <b>{bz.geju.name}</b></span>
        <span>喜忌 <b>{formatYongshenGrades(bz.yongshen.grades)}</b></span>
        <span>命宮 {mg}（{method === 'jie' ? '節氣月' : '中氣'}）・身宮 {bz.shenGong}・胎元 {bz.taiYuan}・胎息 {bz.taiXi}</span>
        <span>命卦 <b>{bz.mingGua}</b>{bz.guaGroup}・司令 {bz.renyuan}</span>
        <span>大運{bz.forward ? '順' : '逆'}行・{bz.startText}（{bz.startSolarHms} 交運；{bz.jiaoyunText}）</span>
      </div>
    </div>
    <div class="card">
      <h4>大運</h4>
      <div class="gz-row" ref={sYun}>{bz.dayun.map((d, i) => <button key={d.gz} class={i === dyi ? 'on' : ''} onClick={() => { setDyi(i); setYr(d.startYear); setMi(null); }}><GZ gz={d.gz} label={`${d.startAge}-${d.endAge}`} sub={`${d.startYear}`} /></button>)}</div>
      <h4>流年（{dy.gz}運）</h4>
      <div class="gz-row" ref={sYear}>{years.map((y) => <button key={y.year} class={y.year === yr ? 'on' : ''} onClick={() => { setYr(y.year); setMi(null); }}><GZ gz={y.gz} label={`${y.year}`} sub={`${y.age}歲`} /></button>)}</div>
      <h4>流月（{yr}，節氣月）</h4>
      <div class="gz-row" ref={sMonth}>{months.map((m, i) => <button key={i} class={i === mi ? 'on' : ''} onClick={() => setMi(mi === i ? null : i)}><GZ gz={m.gz} label={m.jie} sub={m.dateLabel} /></button>)}</div>
    </div>
    <SchoolView bundle={analyzeBaziSchools(bz, { dayunGz: dy.gz, yearGz: yGz, monthGz: mi != null ? months[mi]?.gz : undefined }, life)} />
    <details class="more-old"><summary>經典條目（總論）</summary><Sections sections={sections} /></details>
  </>;
}


function FineChart({ bz, nowYear, method, life }: { bz: BaZi; nowYear: number; method: MingGongMethod; life?: LifeContext }) {
  const dm = bz.dayMaster;
  const today = new Date();
  const ty = today.getFullYear(), todayStr = ymd(today);
  const curYun = Math.max(0, bz.dayun.findIndex((d) => nowYear >= d.startYear && nowYear <= d.endYear));
  const [yunKey, setYunKey] = useState<string>(() => bz.dayun[curYun] ? `d-${curYun}` : 'x');
  const [yr, setYr] = useState(nowYear);
  const months = useMemo(() => jieqiMonths(yr), [yr]);
  const [mi, setMi] = useState(() => {
    const list = jieqiMonths(ty);
    const i = list.findIndex((m) => todayStr >= m.start && todayStr <= m.end);
    return i >= 0 ? i : 0;
  });
  const days = useMemo(() => months[mi] ? liuriList(months[mi].start, months[mi].end) : [], [months, mi]);
  const [day, setDay] = useState<string>(todayStr);
  const [tai, setTai] = useState(false);
  const [showDay, setShowDay] = useState(true);
  const [openSha, setOpenSha] = useState(false);
  const yunRow = useRef<HTMLDivElement>(null);
  const yearRow = useRef<HTMLDivElement>(null);
  const monthRow = useRef<HTMLDivElement>(null);
  const dayRow = useRef<HTMLDivElement>(null);

  const applyYear = (year: number, list = jieqiMonths(year)) => {
    setYr(year);
    if (year === ty) {
      const i = list.findIndex((m) => todayStr >= m.start && todayStr <= m.end);
      setMi(i >= 0 ? i : 0);
      setDay(todayStr);
    } else {
      setMi(0);
      setDay(list[0]?.start ?? '');
    }
  };

  const jumpToday = () => {
    const di = bz.dayun.findIndex((d) => ty >= d.startYear && ty <= d.endYear);
    if (di >= 0) setYunKey(`d-${di}`);
    else setYunKey('x');
    applyYear(ty);
    setShowDay(true);
  };

  const yunSel = yunKey === 'x' ? undefined : bz.dayun[Number(yunKey.slice(2))];
  const yunLabel = yunKey === 'x' ? '小運' : '大運';
  const yunGz = yunKey === 'x' ? bz.xiaoyun[0]?.gz : yunSel?.gz;
  const years = useMemo(() => {
    if (yunKey === 'x') return bz.xiaoyun.map((x) => ({ year: x.year, gz: x.gz, age: x.age }));
    const d = yunSel;
    return d ? liunianList(d.startYear, d.endYear - d.startYear + 1, bz.birthYear) : liunianList(yr, 10, bz.birthYear);
  }, [yunKey, yunSel, bz]);

  useEffect(() => {
    if (!years.some((y) => y.year === yr) && years[0]) applyYear(years[0].year);
  }, [years]);

  useEffect(() => {
    if (!days.length) return;
    if (days.some((d) => d.date === day)) return;
    setDay(days.some((d) => d.date === todayStr) ? todayStr : days[0].date);
  }, [days]);

  useEffect(() => { jumpToday(); }, [bz.birthYear, bz.solar.y, bz.solar.m, bz.solar.d, bz.solar.h, bz.gender]);

  useLayoutEffect(() => {
    centerSelectedRows([yunRow.current, yearRow.current, monthRow.current, dayRow.current]);
  }, [yunKey, yr, mi, day, showDay, years, months, days]);

  const yInfo = years.find((y) => y.year === yr) ?? years[0];
  const yGz = yInfo?.gz;
  const m = months[mi];
  const dInfo = day ? days.find((x) => x.date === day) : undefined;

  const cols = useMemo(() => [
    ...natalCols(bz),
    ...extraCols(bz, method, {
      yun: yunGz ? { label: yunLabel, gz: yunGz, age: yunSel?.startAge ?? bz.xiaoyun[0]?.age, year: yunSel?.startYear ?? bz.xiaoyun[0]?.year } : undefined,
      yearGz: yGz, year: yInfo?.year, yearAge: yInfo?.age,
      monthGz: m?.gz, dayGz: showDay && dInfo ? dInfo.gz : undefined, taiShenMing: tai,
    }),
  ], [bz, method, yunGz, yunLabel, yunSel, yGz, yInfo, m, showDay, dInfo, tai]);

  const notes = useMemo(() => ganZhiNotes(bz, cols.filter((c) => c.highlight).map((c) => ({ label: c.label, gan: c.gan, zhi: c.zhi }))), [bz, cols]);
  const bundle = useMemo(() => analyzeBaziSchools(bz, { dayunGz: yunKey === 'x' ? undefined : yunGz, yearGz: yGz, monthGz: m?.gz, dayGz: showDay && dInfo ? dInfo.gz : undefined }, life), [bz, yunKey, yunGz, yGz, m, showDay, dInfo, life]);
  const age = ty - bz.birthYear + 1;
  const mg = mingGongOf(bz, method);
  const xiao = bz.xiaoyun[0];

  const row = (rh: string, cell: (c: typeof cols[0]) => any, cls = '') =>
    <tr class={cls}><td class="rh">{rh}</td>{cols.map((c) => <td key={c.key} class={c.highlight ? 'hi' : ''}>{cell(c)}</td>)}</tr>;

  return <>
    <div class="card fine-card">
      <div class="fine-scroll">
        <table class="pillars fine-table">
          <thead><tr><th></th>{cols.map((c) => <th key={c.key} class={c.highlight ? 'hi' : ''}>{c.label}</th>)}</tr></thead>
          <tbody>
            {row('歲／年', (c) => c.age ? `${c.age}歲` : c.year ? `${c.year}` : (c.label.endsWith('柱') ? '' : ''))}
            {row('主星', (c) => c.ganGod)}
            {row('天干', (c) => <span class={ELEMENT_CLASS[STEM_ELEMENT[c.gan]]}>{c.gan}</span>, 'big')}
            {row('地支', (c) => <span class={ELEMENT_CLASS[BRANCH_ELEMENT[c.zhi]]}>{c.zhi}</span>, 'big')}
            {row('藏干', (c) => <div class="hid">{c.hidden.map((s, i) => <div key={i}><span class={ELEMENT_CLASS[STEM_ELEMENT[s]]}>{s}</span>{short(c.hiddenGods[i])}</div>)}</div>)}
            {row('星運', (c) => c.xingyun)}
            {row('自坐', (c) => c.zizuo)}
            {row('空亡', (c) => c.xunkong)}
            {row('納音', (c) => c.nayin)}
            <tr class="sha-row">
              <td class="rh"><button type="button" class="linkish" onClick={() => setOpenSha(!openSha)} aria-expanded={openSha}>神煞 {openSha ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}</button></td>
              {cols.map((c) => <td key={c.key} class={`ss ${c.highlight ? 'hi' : ''}`}>{openSha ? (c.shensha.join('、') || '—') : (c.shensha.length ? `${c.shensha.length}　` : '—')}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <div class="fine-tools">
        <label class="chk"><input type="checkbox" checked={tai} onChange={(e: any) => setTai(e.target.checked)} />顯示胎／身／命</label>
        <label class="chk"><input type="checkbox" checked={showDay} onChange={(e: any) => setShowDay(e.target.checked)} />流日柱</label>
      </div>
      <div class="kv info-line">
        <span>日主 <b>{dm}{STEM_ELEMENT[dm]}</b>（{bz.strength.verdict}）・喜忌 {formatYongshenGrades(bz.yongshen.grades)}</span>
        <span>命卦 <b>{bz.mingGua}</b>{bz.guaGroup}・命宮 {mg}（{method === 'jie' ? '節氣月' : '中氣'}）・身宮 {bz.shenGong}・胎元 {bz.taiYuan}</span>
        <span>交運時刻 {bz.startSolarHms}（與部分軟體差 1 時，本站依函式庫分鐘數為 {bz.startYMDH[3]} 時）</span>
      </div>
    </div>

    <div class="card yun-card">
      <div class="yun-head">
        <div class="yun-head-l">
          <div><b>起運：</b>出生後{bz.startText}</div>
          <div><b>交運：</b>{bz.jiaoyunText}</div>
        </div>
        <div class="yun-head-r">
          <div class="yun-now"><b>{age}歲</b><span>司令：{bz.renyuan[0]}</span></div>
          <button type="button" class="today-btn" onClick={jumpToday} aria-label="回到今天">今</button>
        </div>
      </div>
      <YunRow lab="大運" arrow rowRef={yunRow} tone="a">
        {xiao && <button type="button" class={`yun-col ${yunKey === 'x' ? 'on' : ''}`} aria-pressed={yunKey === 'x'} onClick={() => { setYunKey('x'); applyYear(xiao.year); }}>
          <span class="yun-meta">{xiao.year}</span><span class="yun-meta">小運</span>
          <GodPair gz={xiao.gz} dm={dm} />
        </button>}
        {bz.dayun.map((d, i) => <button type="button" key={'d'+i} class={`yun-col ${yunKey === 'd-'+i ? 'on' : ''}`} aria-pressed={yunKey === 'd-'+i} onClick={() => { setYunKey('d-'+i); applyYear(nowYear >= d.startYear && nowYear <= d.endYear ? nowYear : d.startYear); }}>
          <span class="yun-meta">{d.startYear}</span><span class="yun-meta">{d.startAge}歲</span>
          <GodPair gz={d.gz} dm={dm} />
        </button>)}
      </YunRow>
      <YunRow lab="流年" arrow rowRef={yearRow} tone="b">
        {years.map((y) => <button type="button" key={y.year} class={`yun-col ${y.year === yr ? 'on' : ''}`} aria-pressed={y.year === yr} onClick={() => applyYear(y.year)}>
          <span class="yun-meta">{y.year}</span><span class="yun-meta">{y.age}歲</span>
          <GodPair gz={y.gz} dm={dm} />
          <span class="yun-extra">{xunkongOf(y.gz)}</span>
          <span class="yun-extra">{xingyunOf(dm, y.gz[1])}</span>
        </button>)}
      </YunRow>
      <YunRow lab="流月" rowRef={monthRow} tone="a">
        {months.map((mth, i) => <button type="button" key={mth.jie} class={`yun-col ${i === mi ? 'on' : ''}`} aria-pressed={i === mi} onClick={() => { setMi(i); const list = liuriList(mth.start, mth.end); setDay(list.some((d) => d.date === todayStr) ? todayStr : list[0]?.date); }}>
          <span class="yun-meta">{mth.jie}</span><span class="yun-meta">{mth.dateLabel}</span>
          <GodPair gz={mth.gz} dm={dm} />
        </button>)}
      </YunRow>
      {showDay && <YunRow lab="流日" rowRef={dayRow} tone="b">
        {days.map((dd) => <button type="button" key={dd.date} class={`yun-col ${day === dd.date ? 'on' : ''}`} aria-pressed={day === dd.date} onClick={() => setDay(dd.date)}>
          <span class="yun-meta">{dd.lunarText}</span><span class="yun-meta">{dd.date.slice(5).split('-').map(Number).join('.')}</span>
          <GodPair gz={dd.gz} dm={dm} />
        </button>)}
      </YunRow>}
    </div>

    <div class="card notes">
      <h4>干支留意</h4>
      <div class="note-block"><b>歲運天干</b>　{notes.gan.join('、') || '本期天干與原局無明顯合化、相克或相沖。'}</div>
      <div class="note-block"><b>地支</b>　{notes.zhi.join('、') || '本期地支與原局無明顯六合、三合、半合、三會、沖、刑、害、破或自刑。'}</div>
    </div>

    <SchoolView bundle={bundle} />
  </>;
}

