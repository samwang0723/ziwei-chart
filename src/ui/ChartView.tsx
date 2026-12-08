import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useCenterSelected } from './scrollRow';
import type { ZChart, Horo, ZPalace } from '../lib/ziwei';
import { sanfang, starLocator } from '../lib/ziwei';
import { innerAnchor, sanfangSegs, type Pt } from '../lib/sanfangLines';
import { SIHUA, HUA, LUNAR_MONTH_CN, ELEMENT_CLASS, elementClass } from '../lib/consts';
import type { BaZi } from '../lib/bazi';
import type { LifeEvent } from '../lib/input';
import { flowStarsByPalace, FLOW_LAYER_NAME } from '../lib/flow';
import { sanfangFocus } from '../lib/sanfangFocus';
import L from 'lunar-javascript';
const { LunarMonth } = L as any;

const POS: Record<string, [number, number]> = { 巳: [1, 1], 午: [1, 2], 未: [1, 3], 申: [1, 4], 辰: [2, 1], 酉: [2, 4], 卯: [3, 1], 戌: [3, 4], 寅: [4, 1], 丑: [4, 2], 子: [4, 3], 亥: [4, 4] };
const SHORT: Record<string, string> = { 命宮: '命', 兄弟: '兄', 夫妻: '夫', 子女: '子', 財帛: '財', 疾厄: '疾', 遷移: '遷', 僕役: '友', 官祿: '官', 田宅: '田', 福德: '福', 父母: '父' };
export interface Sel { decade: number | null; year: number | null; month: number | null; day?: number | null; }
export interface Layers { decadal: boolean; yearly: boolean; monthly: boolean; }

function HuaBadge({ h, kind }: { h: string; kind: 'birth' | 'self' | 'in' | 'd' | 'y' | 'm' | 'r' }) {
  const pre = { birth: '', self: '↓', in: '↑', d: '大', y: '年', m: '月', r: '日' }[kind];
  return <span class={`hua hua-${h} k-${kind}`} title={{ birth: '生年', self: '離心自化', in: '向心自化',  d: '大限', y: '流年', m: '流月', r: '流日' }[kind] + '化' + h}>{pre}{h}</span>;
}


function SanfangOverlay({ boardRef, focus, deps }: { boardRef: { current: HTMLDivElement | null }; focus: number; deps: unknown }) {
  const [geo, setGeo] = useState<{ w: number; h: number; lines: [number, number, number, number][] } | null>(null);
  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const measure = () => {
      const centerEl = board.querySelector('.center');
      if (!(centerEl instanceof HTMLElement)) { setGeo(null); return; }
      const cr = centerEl.getBoundingClientRect();
      if (!cr.width || !cr.height) return;
      const center = { left: 0, top: 0, width: cr.width, height: cr.height };
      const pts = sanfang(focus).map((i) => {
        const el = board.querySelector(`[data-pi="${i}"]`);
        if (!(el instanceof HTMLElement)) return null;
        const r = el.getBoundingClientRect();
        return innerAnchor(center, { left: r.left - cr.left, top: r.top - cr.top, width: r.width, height: r.height });
      });
      if (pts.some((p) => !p)) { setGeo(null); return; }
      const [self, he1, he2, opp] = pts as Pt[];
      setGeo({ w: cr.width, h: cr.height, lines: sanfangSegs(self, he1, he2, opp) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(board);
    const centerEl = board.querySelector('.center');
    if (centerEl) ro.observe(centerEl);
    board.querySelectorAll('.cell').forEach((el) => ro.observe(el));
    return () => ro.disconnect();
  }, [focus, deps, boardRef]);
  if (!geo) return null;
  return <svg class="sf-lines" width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`} preserveAspectRatio="none" aria-hidden="true">
    {geo.lines.map((d, i) => <line key={i} x1={d[0]} y1={d[1]} x2={d[2]} y2={d[3]} />)}
  </svg>;
}

export function ChartView({ c, bz, horo, sel, layers, selected, onSelect, name }: { c: ZChart; bz: BaZi; horo: Horo | null; sel: Sel; layers: Layers; selected: number | null; onSelect: (i: number) => void; name: string }) {
  const loc = useMemo(() => starLocator(c), [c]);
  const over = useMemo(() => {
    const m: Record<number, Record<string, { h: string; k: 'd' | 'y' | 'm' | 'r' }[]>> = {};
    if (!horo) return m;
    const add = (stem: string, k: 'd' | 'y' | 'm' | 'r') => SIHUA[stem].forEach((star, i) => { const at = loc[star]; if (at == null) return; ((m[at] ||= {})[star] ||= []).push({ h: HUA[i], k }); });
    if (layers.decadal) add(horo.decadal.stem, 'd');
    if (layers.yearly && sel.year) add(horo.yearly.stem, 'y');
    if (layers.monthly && sel.month) add(horo.monthly.stem, 'm');
    if (layers.monthly && sel.month && sel.day) add(horo.daily.stem, 'r');
    return m;
  }, [horo, layers, sel, loc]);
  const flows = useMemo(() => flowStarsByPalace(horo, { decadal: layers.decadal, yearly: layers.yearly && !!sel.year, monthly: layers.monthly && !!sel.year && !!sel.month, daily: layers.monthly && !!sel.year && !!sel.month && !!sel.day }), [horo, layers, sel]);
  const focus = sanfangFocus(c, horo, sel, layers, selected).index;
  const boardRef = useRef<HTMLDivElement>(null);
  const cells = c.palaces.map((p) => {
    const [r, col] = POS[p.branch];
    const cls = ['cell', focus === p.index ? 'sel' : '', p.isSoul ? 'ming' : ''].join(' ');
    const flow = flows[p.index] || [];
    const starCol = (s: any, major: boolean) => <div class={`star ${major ? 'major' : s.type === 'tough' ? 'sha' : 'minor'}`} key={s.name}>
      <span class="sn">{s.name}</span>
      {s.brightness && <span class="br">{s.brightness}</span>}
      {s.birthHua && <HuaBadge h={s.birthHua} kind="birth" />}
      {s.selfHua?.map((h: string) => <HuaBadge key={h} h={h} kind="self" />)}
      {s.inHua?.map((h: string) => <HuaBadge key={'i' + h} h={h} kind="in" />)}
      {(over[p.index]?.[s.name] || []).map((o, i) => <HuaBadge key={i} h={o.h} kind={o.k} />)}
    </div>;
    return <div class={cls} data-pi={p.index} style={{ gridRow: r, gridColumn: col }} onClick={() => onSelect(p.index)} key={p.index}>
      <div class="stars">{p.major.map((s) => starCol(s, true))}{p.minor.map((s) => starCol(s, false))}</div>
      <div class="adj">{p.adj.slice(0, 6).map((s) => <span key={s.name}>{s.name}</span>)}</div>
      {flow.length > 0 && <div class="flow" aria-label="流曜">{flow.map((s) => <span key={s.layer + s.name} class={`fs fs-${s.layer}${s.bad ? ' fbad' : ''}`} title={`${FLOW_LAYER_NAME[s.layer]}・${s.name}`}>{s.name}</span>)}</div>}
      <div class="foot">
        <div class="foot-l"><span>{p.changsheng}</span><span>{p.boshi}</span></div>
        <div class="foot-c">
          <div class="ovl">{horo && layers.decadal && <i class="od">大{SHORT[horo.decadal.palaceNames[p.index]]}</i>}{horo && layers.yearly && sel.year && <i class="oy">年{SHORT[horo.yearly.palaceNames[p.index]]}</i>}{horo && layers.monthly && sel.month && <i class="om">月{SHORT[horo.monthly.palaceNames[p.index]]}</i>}{horo && layers.monthly && sel.month && sel.day && <i class="or">日{SHORT[horo.daily.palaceNames[p.index]]}</i>}</div>
          <div class="pname">{p.name}{p.isBody && <b class="body">身</b>}</div>
          <div class="range">{p.decadal[0]}-{p.decadal[1]}</div>
        </div>
        <div class="foot-r">{p.stem}<br />{p.branch}</div>
      </div>
    </div>;
  });
  const ming = c.palaces[c.soulIndex];
  return <div class="board" ref={boardRef}>
    {cells}
    <div class="center" style={{ gridRow: '2 / span 2', gridColumn: '2 / span 2' }}>
      <SanfangOverlay boardRef={boardRef} focus={focus} deps={`${!!horo}-${layers.decadal}-${layers.yearly}-${layers.monthly}-${sel.year}-${sel.month}-${sel.day}`} />
      <div class="c-name">{name || '命主'}</div>
      <div class="c-line">{c.gender}・{bz.pillars[0].gan && (['甲', '丙', '戊', '庚', '壬'].includes(bz.pillars[0].gan) ? '陽' : '陰')}{c.gender}・{c.zodiac}</div>
      <div class="c-line">國曆 {c.solarDate} {String(bz.solar.h).padStart(2, '0')}:{String(bz.solar.mi).padStart(2, '0')}</div>
      <div class="c-line">農曆 {c.lunarDate} {c.time}</div>
      <div class="c-bazi">{bz.pillars.map((p) => <span key={p.label}><b class={elementClass(p.gan)}>{p.gan}</b><b class={elementClass(p.zhi)}>{p.zhi}</b></span>)}</div>
      <div class="c-el" aria-label="五行顏色">{(['木', '火', '土', '金', '水'] as const).map((el) => <span key={el} class={ELEMENT_CLASS[el]}>{el}</span>)}</div>
      <div class="c-line">{c.fiveElements}・命主{c.soulStar}・身主{c.bodyStar}</div>
      <div class="c-line">命宮{ming.stem}{ming.branch}・身宮{c.palaces[c.bodyIndex].branch}</div>
      {horo && <div class="c-scope">
        <span class="od">大限 {horo.decadal.stem}{horo.decadal.branch}</span>
        {sel.year && <span class="oy">流年 {sel.year} {horo.yearly.stem}{horo.yearly.branch}</span>}
        {sel.month && <span class="om">流月 {LUNAR_MONTH_CN[sel.month - 1]} {horo.monthly.stem}{horo.monthly.branch}</span>}
        {sel.month && sel.day && <span class="or">流日 {horo.daily.stem}{horo.daily.branch}</span>}
      </div>}
      <div class="c-tip">點選宮位看詳細分析</div>
    </div>
  </div>;
}

export function Timeline({ c, bz, sel, setSel, layers, setLayers, eventYears, events }: { c: ZChart; bz: BaZi; sel: Sel; setSel: (s: Sel) => void; layers: Layers; setLayers: (l: Layers) => void; eventYears?: Set<number>; events?: LifeEvent[] }) {
  const birthY = Number(c.solarDate.split('-')[0]);
  const decades = [...c.palaces].sort((a, b) => a.decadal[0] - b.decadal[0]);
  const cur: ZPalace | undefined = sel.decade != null ? c.palaces[sel.decade] : undefined;
  const years = cur ? Array.from({ length: 10 }, (_, i) => birthY + cur.decadal[0] - 1 + i) : [];
  const GZ = (y: number) => { const s = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'][(y - 4) % 10] + ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][(y - 4) % 12]; return s; };
  const decRow = useRef<HTMLDivElement>(null);
  const yearRow = useRef<HTMLDivElement>(null);
  const monthRow = useRef<HTMLDivElement>(null);
  const dayRow = useRef<HTMLDivElement>(null);
  useCenterSelected(() => [decRow.current, yearRow.current, monthRow.current, dayRow.current], [sel.decade, sel.year, sel.month, sel.day, years.length]);
  return <div class="timeline">
    <div class="tl-row"><div class="tl-h">大限</div><div class="tl-items" ref={decRow}>{decades.map((p) => <button key={p.index} class={sel.decade === p.index ? 'on' : ''} onClick={() => setSel({ decade: p.index, year: sel.decade === p.index ? sel.year : null, month: null, day: null })}><b>{p.decadal[0]}-{p.decadal[1]}</b><small>{p.stem}{p.branch}</small>{eventYears && [...eventYears].some((y) => y - birthY + 1 >= p.decadal[0] && y - birthY + 1 <= p.decadal[1]) && <i class="evdot" title="有標記事件" />}</button>)}</div></div>
    {cur && <div class="tl-row"><div class="tl-h">流年</div><div class="tl-items" ref={yearRow}>{years.map((y) => <button key={y} class={sel.year === y ? 'on' : ''} onClick={() => setSel({ ...sel, year: sel.year === y ? null : y, month: null, day: null })}><b>{y}</b><small>{GZ(y)}・{y - birthY + 1}歲</small>{eventYears?.has(y) && <i class="evdot" title="有標記事件" />}</button>)}</div></div>}
    {sel.year && <div class="tl-row"><div class="tl-h">流月</div><div class="tl-items" ref={monthRow}>{LUNAR_MONTH_CN.map((m, i) => <button key={m} class={sel.month === i + 1 ? 'on' : ''} onClick={() => setSel({ ...sel, month: sel.month === i + 1 ? null : i + 1, day: null })}><b>{m}</b></button>)}</div></div>}
    {sel.year && sel.month && <div class="tl-row"><div class="tl-h">流日</div><div class="tl-items" ref={dayRow}>{Array.from({ length: LunarMonth.fromYm(sel.year, sel.month).getDayCount() }, (_, i) => i + 1).map((d) => <button key={d} class={sel.day === d ? 'on' : ''} onClick={() => setSel({ ...sel, day: sel.day === d ? null : d })}><b>{d}</b></button>)}</div></div>}
    {(() => {
      if (!events?.length || !cur) return null;
      const inYear = sel.year ? events.filter((e) => Number(e.date.split('-')[0]) === sel.year) : [];
      const list = inYear.length ? inYear : events.filter((e) => { const a = Number(e.date.split('-')[0]) - birthY + 1; return a >= cur.decadal[0] && a <= cur.decadal[1]; });
      if (!list.length) return null;
      return <div class="ev-note" role="note"><i class="evdot-inline" />{inYear.length ? `${sel.year} 年` : `${cur.decadal[0]}-${cur.decadal[1]} 歲這步大限`}的定盤標記事件：{list.map((e) => `${e.date} ${e.category}${e.note ? '（' + e.note + '）' : ''}`).join('；')}</div>;
    })()}
    <div class="tl-layers">
      <label><input type="checkbox" checked={layers.decadal} onChange={(e: any) => setLayers({ ...layers, decadal: e.target.checked })} /> 大限四化＋流曜</label>
      <label><input type="checkbox" checked={layers.yearly} onChange={(e: any) => setLayers({ ...layers, yearly: e.target.checked })} /> 流年四化＋流曜</label>
      <label><input type="checkbox" checked={layers.monthly} onChange={(e: any) => setLayers({ ...layers, monthly: e.target.checked })} /> 流月／流日四化＋流曜</label>
      {eventYears && eventYears.size > 0 && <span class="ev-legend"><i class="evdot-inline" />有定盤標記事件</span>}
      <span class="flow-legend"><span class="fs fs-d">大祿</span><span class="fs fs-y">年羊</span><span class="fs fs-m">月曲</span><span class="fs fs-r">日昌</span> 小字＝流曜（祿存、羊陀、昌曲、魁鉞、馬、鸞喜）</span>
      <span class="legend"><span class="hua hua-祿">祿</span><span class="hua hua-權">權</span><span class="hua hua-科">科</span><span class="hua hua-忌">忌</span> ↓=自化 大/年/月/日=運限四化</span>
    </div>
  </div>;
}
