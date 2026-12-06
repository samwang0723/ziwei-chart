import { useEffect, useMemo, useState } from 'preact/hooks';
import type { LifeContext } from '../lib/life';
import type { BaZi, MingGongMethod } from '../lib/bazi';
import { tenGod, tenGodOfBranch, liunianList, jieqiMonths, liuriList, mingGongOf, xunkongOf, xingyunOf, zizuoOf, HIDDEN, formatYongshenGrades } from '../lib/bazi';
import { STEM_ELEMENT, BRANCH_ELEMENT, ELEMENT_CLASS } from '../lib/consts';
import { analyzeBazi } from '../lib/analysis/bazi';
import { analyzeBaziSchools } from '../lib/schools/bazi';
import { natalCols, extraCols, ganZhiNotes } from '../lib/fine';
import { loadMingGongMethod, saveMingGongMethod } from './store';
import { SchoolView } from './SchoolView';
import { Sections } from './common';
import { IconChevronDown, IconChevronUp } from './icons';
import { ChengguCard } from './ChengguView';

const short = (g: string) => ({ 比肩: '比', 劫財: '劫', 食神: '食', 傷官: '傷', 偏財: '才', 正財: '財', 七殺: '殺', 正官: '官', 偏印: '梟', 正印: '印', 日主: '主' } as any)[g] || g;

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
      <div class="gz-row">{bz.dayun.map((d, i) => <button key={d.gz} class={i === dyi ? 'on' : ''} onClick={() => { setDyi(i); setYr(d.startYear); setMi(null); }}><GZ gz={d.gz} label={`${d.startAge}-${d.endAge}`} sub={`${d.startYear}`} /></button>)}</div>
      <h4>流年（{dy.gz}運）</h4>
      <div class="gz-row">{years.map((y) => <button key={y.year} class={y.year === yr ? 'on' : ''} onClick={() => { setYr(y.year); setMi(null); }}><GZ gz={y.gz} label={`${y.year}`} sub={`${y.age}歲`} /></button>)}</div>
      <h4>流月（{yr}，節氣月）</h4>
      <div class="gz-row">{months.map((m, i) => <button key={i} class={i === mi ? 'on' : ''} onClick={() => setMi(mi === i ? null : i)}><GZ gz={m.gz} label={m.jie} sub={m.dateLabel} /></button>)}</div>
    </div>
    <SchoolView bundle={analyzeBaziSchools(bz, { dayunGz: dy.gz, yearGz: yGz, monthGz: mi != null ? months[mi]?.gz : undefined }, life)} />
    <details class="more-old"><summary>經典條目（總論）</summary><Sections sections={sections} /></details>
  </>;
}

function FineChart({ bz, nowYear, method, life }: { bz: BaZi; nowYear: number; method: MingGongMethod; life?: LifeContext }) {
  const dm = bz.dayMaster;
  const today = new Date();
  const ty = today.getFullYear(), tm = today.getMonth() + 1, td = today.getDate();
  const curYun = Math.max(0, bz.dayun.findIndex((d) => nowYear >= d.startYear && nowYear <= d.endYear));
  const [yunKey, setYunKey] = useState<string>(() => bz.dayun[curYun] ? `d-${curYun}` : (bz.xiaoyun[0] ? `x-0` : 'd-0'));
  const [yr, setYr] = useState(nowYear);
  const months = useMemo(() => jieqiMonths(yr), [yr]);
  const [mi, setMi] = useState(() => {
    const ymd = `${ty}-${String(tm).padStart(2, '0')}-${String(td).padStart(2, '0')}`;
    const i = jieqiMonths(ty).findIndex((m) => ymd >= m.start && ymd <= m.end);
    return i >= 0 ? i : 0;
  });
  const days = useMemo(() => months[mi] ? liuriList(months[mi].start, months[mi].end) : [], [months, mi]);
  const [day, setDay] = useState<string | null>(null);
  const [tai, setTai] = useState(false);
  const [showDay, setShowDay] = useState(true);
  const [openSha, setOpenSha] = useState(false);

  const jumpToday = () => {
    const ymd = `${ty}-${String(tm).padStart(2, '0')}-${String(td).padStart(2, '0')}`;
    const di = bz.dayun.findIndex((d) => ty >= d.startYear && ty <= d.endYear);
    if (di >= 0) setYunKey(`d-${di}`);
    else {
      const xi = bz.xiaoyun.findIndex((x) => x.year === ty);
      if (xi >= 0) setYunKey(`x-${xi}`);
    }
    setYr(ty);
    const list = jieqiMonths(ty);
    const i = list.findIndex((m) => ymd >= m.start && ymd <= m.end);
    setMi(i >= 0 ? i : 0);
    setDay(ymd);
    setShowDay(true);
  };

  const yunSel = yunKey.startsWith('x-') ? bz.xiaoyun[Number(yunKey.slice(2))] : bz.dayun[Number(yunKey.slice(2))];
  const yunLabel = yunKey.startsWith('x-') ? '小運' : '大運';
  const yunGz = (yunSel as any)?.gz as string | undefined;
  const years = useMemo(() => {
    if (yunKey.startsWith('x-')) {
      const span = bz.xiaoyun;
      return span.map((x) => ({ year: x.year, gz: liunianList(x.year, 1, bz.birthYear)[0].gz, age: x.age }));
    }
    const d = yunSel as any;
    return d ? liunianList(d.startYear, d.endYear - d.startYear + 1, bz.birthYear) : liunianList(yr, 10, bz.birthYear);
  }, [yunKey, yunSel, bz]);

  useEffect(() => {
    if (!years.some((y) => y.year === yr) && years[0]) setYr(years[0].year);
  }, [years]);

  const yInfo = years.find((y) => y.year === yr) ?? years[0];
  const yGz = yInfo?.gz;
  const m = months[mi];
  const dInfo = day ? days.find((x) => x.date === day) : undefined;

  const cols = useMemo(() => [
    ...natalCols(bz),
    ...extraCols(bz, method, {
      yun: yunGz ? { label: yunLabel, gz: yunGz, age: (yunSel as any)?.startAge ?? (yunSel as any)?.age, year: (yunSel as any)?.startYear ?? (yunSel as any)?.year } : undefined,
      yearGz: yGz, year: yInfo?.year, yearAge: yInfo?.age,
      monthGz: m?.gz, dayGz: showDay && dInfo ? dInfo.gz : undefined, taiShenMing: tai,
    }),
  ], [bz, method, yunGz, yunLabel, yunSel, yGz, yInfo, m, showDay, dInfo, tai]);

  const notes = useMemo(() => ganZhiNotes(bz, cols.filter((c) => c.highlight).map((c) => ({ label: c.label, gan: c.gan, zhi: c.zhi }))), [bz, cols]);
  const bundle = useMemo(() => analyzeBaziSchools(bz, { dayunGz: yunGz, yearGz: yGz, monthGz: m?.gz, dayGz: showDay && dInfo ? dInfo.gz : undefined }, life), [bz, yunGz, yGz, m, showDay, dInfo]);
  const age = ty - bz.birthYear + 1;
  const mg = mingGongOf(bz, method);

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
        <span>起運 <b>{bz.startText}</b>（交運 {bz.startSolarHms}；與部分軟體差 1 時，本站依函式庫分鐘數為 {bz.startYMDH[3]} 時）</span>
        <span>交運 {bz.jiaoyunText}</span>
        <span>日主 <b>{dm}{STEM_ELEMENT[dm]}</b>（{bz.strength.verdict}）・喜忌 {formatYongshenGrades(bz.yongshen.grades)}</span>
        <span>現年虛歲 <b>{age}</b>・司令 {bz.renyuan}</span>
        <span>命卦 <b>{bz.mingGua}</b>{bz.guaGroup}・命宮 {mg}（{method === 'jie' ? '節氣月' : '中氣'}）・身宮 {bz.shenGong}・胎元 {bz.taiYuan}</span>
      </div>
    </div>

    <div class="card selectors">
      <div class="sel-h"><h4>大運</h4><button type="button" class="today-btn" onClick={jumpToday}>今</button></div>
      <div class="chip-row">
        {bz.xiaoyun.map((x, i) => <button type="button" key={'x'+i} class={`chip ${yunKey === 'x-'+i ? 'on' : ''}`} onClick={() => { setYunKey('x-'+i); setYr(x.year); setDay(null); }}>
          <span class="chip-k">小運</span><span class="chip-g">{x.gz}</span><span class="chip-s">{x.age}歲・{x.year}</span>
        </button>)}
        {bz.dayun.map((d, i) => <button type="button" key={'d'+i} class={`chip ${yunKey === 'd-'+i ? 'on' : ''}`} onClick={() => { setYunKey('d-'+i); setYr(nowYear >= d.startYear && nowYear <= d.endYear ? nowYear : d.startYear); setDay(null); }}>
          <span class="chip-g">{d.gz}</span><span class="chip-s">{d.startAge}歲・{d.startYear}</span>
        </button>)}
      </div>
      <h4>流年</h4>
      <div class="chip-row">
        {years.map((y) => <button type="button" key={y.year} class={`chip ${y.year === yr ? 'on' : ''}`} onClick={() => { setYr(y.year); setDay(null); }}>
          <span class="chip-g">{y.gz}</span><span class="chip-god">{short(tenGod(dm, y.gz[0]))}</span>
          <span class="chip-s">{y.year}・{y.age}歲</span>
          <span class="chip-s">{xunkongOf(y.gz)}・{xingyunOf(dm, y.gz[1])}</span>
        </button>)}
      </div>
      <h4>流月（節氣）</h4>
      <div class="chip-row">
        {months.map((mth, i) => <button type="button" key={mth.jie} class={`chip ${i === mi ? 'on' : ''}`} onClick={() => { setMi(i); setDay(null); }}>
          <span class="chip-k">{mth.jie} {mth.dateLabel}</span><span class="chip-g">{mth.gz}</span>
        </button>)}
      </div>
      {showDay && <>
        <h4>流日（農曆）</h4>
        <div class="chip-row">
          {days.map((dd) => <button type="button" key={dd.date} class={`chip ${day === dd.date ? 'on' : ''}`} onClick={() => setDay(dd.date)}>
            <span class="chip-g">{dd.gz}</span><span class="chip-s">{dd.label}</span>
          </button>)}
        </div>
      </>}
    </div>

    <div class="card notes">
      <h4>干支留意</h4>
      <div class="note-block"><b>歲運天干</b>　{notes.gan.join('、') || '本期天干與原局無明顯合化、相克或相沖。'}</div>
      <div class="note-block"><b>地支</b>　{notes.zhi.join('、') || '本期地支與原局無明顯六合、三合、半合、三會、沖、刑、害、破或自刑。'}</div>
    </div>

    <SchoolView bundle={bundle} />
  </>;
}
