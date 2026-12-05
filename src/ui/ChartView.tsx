import { useMemo } from 'preact/hooks';
import type { ZChart, Horo, ZPalace } from '../lib/ziwei';
import { sanfang, opposite, starLocator } from '../lib/ziwei';
import { SIHUA, HUA, LUNAR_MONTH_CN } from '../lib/consts';
import type { BaZi } from '../lib/bazi';

const POS: Record<string, [number, number]> = { 巳: [1, 1], 午: [1, 2], 未: [1, 3], 申: [1, 4], 辰: [2, 1], 酉: [2, 4], 卯: [3, 1], 戌: [3, 4], 寅: [4, 1], 丑: [4, 2], 子: [4, 3], 亥: [4, 4] };
const SHORT: Record<string, string> = { 命宮: '命', 兄弟: '兄', 夫妻: '夫', 子女: '子', 財帛: '財', 疾厄: '疾', 遷移: '遷', 僕役: '友', 官祿: '官', 田宅: '田', 福德: '福', 父母: '父' };
export interface Sel { decade: number | null; year: number | null; month: number | null; }
export interface Layers { decadal: boolean; yearly: boolean; monthly: boolean; }

function HuaBadge({ h, kind }: { h: string; kind: 'birth' | 'self' | 'd' | 'y' | 'm' }) {
  const pre = { birth: '', self: '↓', d: '大', y: '年', m: '月' }[kind];
  return <span class={`hua hua-${h} k-${kind}`} title={{ birth: '生年', self: '自化', d: '大限', y: '流年', m: '流月' }[kind] + '化' + h}>{pre}{h}</span>;
}

export function ChartView({ c, bz, horo, sel, layers, selected, onSelect, name }: { c: ZChart; bz: BaZi; horo: Horo | null; sel: Sel; layers: Layers; selected: number | null; onSelect: (i: number) => void; name: string }) {
  const loc = useMemo(() => starLocator(c), [c]);
  const over = useMemo(() => {
    const m: Record<number, Record<string, { h: string; k: 'd' | 'y' | 'm' }[]>> = {};
    if (!horo) return m;
    const add = (stem: string, k: 'd' | 'y' | 'm') => SIHUA[stem].forEach((star, i) => { const at = loc[star]; if (at == null) return; ((m[at] ||= {})[star] ||= []).push({ h: HUA[i], k }); });
    if (layers.decadal) add(horo.decadal.stem, 'd');
    if (layers.yearly && sel.year) add(horo.yearly.stem, 'y');
    if (layers.monthly && sel.month) add(horo.monthly.stem, 'm');
    return m;
  }, [horo, layers, sel, loc]);
  const sf = selected != null ? sanfang(selected) : [];
  const cells = c.palaces.map((p) => {
    const [r, col] = POS[p.branch];
    const cls = ['cell', selected === p.index ? 'sel' : '', sf.includes(p.index) && selected !== p.index ? (p.index === opposite(selected!) ? 'opp' : 'sf') : '', p.isSoul ? 'ming' : ''].join(' ');
    const flow = horo && layers.yearly && sel.year ? (horo.yearly.stars?.[p.index] || []) : [];
    const dflow = horo && layers.decadal ? (horo.decadal.stars?.[p.index] || []) : [];
    const starCol = (s: any, major: boolean) => <div class={`star ${major ? 'major' : s.type === 'tough' ? 'sha' : 'minor'}`} key={s.name}>
      <span class="sn">{s.name}</span>
      {s.brightness && <span class="br">{s.brightness}</span>}
      {s.birthHua && <HuaBadge h={s.birthHua} kind="birth" />}
      {s.selfHua?.map((h: string) => <HuaBadge key={h} h={h} kind="self" />)}
      {(over[p.index]?.[s.name] || []).map((o, i) => <HuaBadge key={i} h={o.h} kind={o.k} />)}
    </div>;
    return <div class={cls} style={{ gridRow: r, gridColumn: col }} onClick={() => onSelect(p.index)} key={p.index}>
      <div class="stars">{p.major.map((s) => starCol(s, true))}{p.minor.map((s) => starCol(s, false))}</div>
      <div class="adj">{p.adj.slice(0, 6).map((s) => <span key={s.name}>{s.name}</span>)}</div>
      {(flow.length > 0 || dflow.length > 0) && <div class="flow">{[...dflow, ...flow].map((s: any) => <span key={s.name} class={/羊|陀/.test(s.name) ? 'fbad' : ''}>{s.name}</span>)}</div>}
      <div class="foot">
        <div class="foot-l"><span>{p.changsheng}</span><span>{p.boshi}</span></div>
        <div class="foot-c">
          <div class="ovl">{horo && layers.decadal && <i class="od">大{SHORT[horo.decadal.palaceNames[p.index]]}</i>}{horo && layers.yearly && sel.year && <i class="oy">年{SHORT[horo.yearly.palaceNames[p.index]]}</i>}{horo && layers.monthly && sel.month && <i class="om">月{SHORT[horo.monthly.palaceNames[p.index]]}</i>}</div>
          <div class="pname">{p.name}{p.isBody && <b class="body">身</b>}</div>
          <div class="range">{p.decadal[0]}-{p.decadal[1]}</div>
        </div>
        <div class="foot-r">{p.stem}<br />{p.branch}</div>
      </div>
    </div>;
  });
  const ming = c.palaces[c.soulIndex];
  return <div class="board">
    {cells}
    <div class="center" style={{ gridRow: '2 / span 2', gridColumn: '2 / span 2' }}>
      <div class="c-name">{name || '命主'}</div>
      <div class="c-line">{c.gender}・{bz.pillars[0].gan && (['甲', '丙', '戊', '庚', '壬'].includes(bz.pillars[0].gan) ? '陽' : '陰')}{c.gender}・{c.zodiac}</div>
      <div class="c-line">國曆 {c.solarDate} {String(bz.solar.h).padStart(2, '0')}:{String(bz.solar.mi).padStart(2, '0')}</div>
      <div class="c-line">農曆 {c.lunarDate} {c.time}</div>
      <div class="c-bazi">{bz.pillars.map((p) => <span key={p.label}><b>{p.gan}</b><b>{p.zhi}</b></span>)}</div>
      <div class="c-line">{c.fiveElements}・命主{c.soulStar}・身主{c.bodyStar}</div>
      <div class="c-line">命宮{ming.stem}{ming.branch}・身宮{c.palaces[c.bodyIndex].branch}</div>
      {horo && <div class="c-scope">
        <span class="od">大限 {horo.decadal.stem}{horo.decadal.branch}</span>
        {sel.year && <span class="oy">流年 {sel.year} {horo.yearly.stem}{horo.yearly.branch}</span>}
        {sel.month && <span class="om">流月 {LUNAR_MONTH_CN[sel.month - 1]} {horo.monthly.stem}{horo.monthly.branch}</span>}
      </div>}
      <div class="c-tip">點選宮位看詳細分析</div>
    </div>
  </div>;
}

export function Timeline({ c, bz, sel, setSel, layers, setLayers, eventYears }: { c: ZChart; bz: BaZi; sel: Sel; setSel: (s: Sel) => void; layers: Layers; setLayers: (l: Layers) => void; eventYears?: Set<number> }) {
  const birthY = Number(c.solarDate.split('-')[0]);
  const decades = [...c.palaces].sort((a, b) => a.decadal[0] - b.decadal[0]);
  const cur: ZPalace | undefined = sel.decade != null ? c.palaces[sel.decade] : undefined;
  const years = cur ? Array.from({ length: 10 }, (_, i) => birthY + cur.decadal[0] - 1 + i) : [];
  const GZ = (y: number) => { const s = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'][(y - 4) % 10] + ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][(y - 4) % 12]; return s; };
  return <div class="timeline">
    <div class="tl-row"><div class="tl-h">大限</div><div class="tl-items">{decades.map((p) => <button key={p.index} class={sel.decade === p.index ? 'on' : ''} onClick={() => setSel({ decade: p.index, year: sel.decade === p.index ? sel.year : null, month: null })}><b>{p.decadal[0]}-{p.decadal[1]}</b><small>{p.stem}{p.branch}</small>{eventYears && [...eventYears].some((y) => y - birthY + 1 >= p.decadal[0] && y - birthY + 1 <= p.decadal[1]) && <i class="evdot" title="有標記事件" />}</button>)}</div></div>
    {cur && <div class="tl-row"><div class="tl-h">流年</div><div class="tl-items">{years.map((y) => <button key={y} class={sel.year === y ? 'on' : ''} onClick={() => setSel({ ...sel, year: sel.year === y ? null : y, month: null })}><b>{y}</b><small>{GZ(y)}・{y - birthY + 1}歲</small>{eventYears?.has(y) && <i class="evdot" title="有標記事件" />}</button>)}</div></div>}
    {sel.year && <div class="tl-row"><div class="tl-h">流月</div><div class="tl-items">{LUNAR_MONTH_CN.map((m, i) => <button key={m} class={sel.month === i + 1 ? 'on' : ''} onClick={() => setSel({ ...sel, month: sel.month === i + 1 ? null : i + 1 })}><b>{m}</b></button>)}</div></div>}
    <div class="tl-layers">
      <label><input type="checkbox" checked={layers.decadal} onChange={(e: any) => setLayers({ ...layers, decadal: e.target.checked })} /> 大限四化</label>
      <label><input type="checkbox" checked={layers.yearly} onChange={(e: any) => setLayers({ ...layers, yearly: e.target.checked })} /> 流年四化</label>
      <label><input type="checkbox" checked={layers.monthly} onChange={(e: any) => setLayers({ ...layers, monthly: e.target.checked })} /> 流月四化</label>
      <span class="legend"><span class="hua hua-祿">祿</span><span class="hua hua-權">權</span><span class="hua hua-科">科</span><span class="hua hua-忌">忌</span> ↓=自化 大/年/月=運限四化</span>
    </div>
  </div>;
}
