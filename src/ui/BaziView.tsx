import { useMemo, useState } from 'preact/hooks';
import type { BaZi } from '../lib/bazi';
import { tenGod, tenGodOfBranch, liunianList, liuyueList, HIDDEN } from '../lib/bazi';
import { STEM_ELEMENT, BRANCH_ELEMENT } from '../lib/consts';
import { analyzeBazi } from '../lib/analysis/bazi';
import { Sections } from './common';

const EC: Record<string, string> = { 木: 'e-wood', 火: 'e-fire', 土: 'e-earth', 金: 'e-metal', 水: 'e-water' };
const short = (g: string) => ({ 比肩: '比', 劫財: '劫', 食神: '食', 傷官: '傷', 偏財: '才', 正財: '財', 七殺: '殺', 正官: '官', 偏印: '梟', 正印: '印' } as any)[g] || g;

export function BaziView({ bz, nowYear }: { bz: BaZi; nowYear: number }) {
  const dm = bz.dayMaster;
  const curIdx = Math.max(0, bz.dayun.findIndex((d) => nowYear >= d.startYear && nowYear <= d.endYear));
  const [dyi, setDyi] = useState(curIdx);
  const dy = bz.dayun[dyi];
  const years = useMemo(() => liunianList(dy.startYear, 10, bz.birthYear), [dy, bz]);
  const [yr, setYr] = useState<number>(nowYear >= dy.startYear && nowYear <= dy.endYear ? nowYear : dy.startYear);
  const months = useMemo(() => liuyueList(yr), [yr]);
  const [mi, setMi] = useState<number | null>(null);
  const yGz = years.find((y) => y.year === yr)?.gz ?? liunianList(yr, 1, bz.birthYear)[0].gz;
  const sections = useMemo(() => analyzeBazi(bz, { dayunGz: dy.gz, yearGz: yGz, monthGz: mi != null ? months[mi]?.gz : undefined }), [bz, dy, yGz, mi, months]);
  const GZ = ({ gz, label, sub }: { gz: string; label?: string; sub?: string }) => <div class="gz">
    {label && <div class="gz-l">{label}</div>}
    <div class="gz-god">{short(tenGod(dm, gz[0]))}</div>
    <div class={`gz-c ${EC[STEM_ELEMENT[gz[0]]]}`}>{gz[0]}</div>
    <div class={`gz-c ${EC[BRANCH_ELEMENT[gz[1]]]}`}>{gz[1]}</div>
    <div class="gz-god">{short(tenGodOfBranch(dm, gz[1]))}</div>
    {sub && <div class="gz-s">{sub}</div>}
  </div>;
  return <div class="bazi">
    <div class="card">
      <table class="pillars">
        <thead><tr><th></th>{bz.pillars.map((p) => <th key={p.label}>{p.label}</th>)}</tr></thead>
        <tbody>
          <tr><td class="rh">十神</td>{bz.pillars.map((p) => <td key={p.label}>{p.ganGod}</td>)}</tr>
          <tr class="big"><td class="rh">天干</td>{bz.pillars.map((p) => <td key={p.label} class={EC[STEM_ELEMENT[p.gan]]}>{p.gan}</td>)}</tr>
          <tr class="big"><td class="rh">地支</td>{bz.pillars.map((p) => <td key={p.label} class={EC[BRANCH_ELEMENT[p.zhi]]}>{p.zhi}</td>)}</tr>
          <tr><td class="rh">藏干</td>{bz.pillars.map((p) => <td key={p.label}><div class="hid">{HIDDEN[p.zhi].map((s, i) => <div key={i}><span class={EC[STEM_ELEMENT[s]]}>{s}</span>{short(p.zhiGods[i])}</div>)}</div></td>)}</tr>
          <tr><td class="rh">納音</td>{bz.pillars.map((p) => <td key={p.label}>{p.nayin}</td>)}</tr>
          <tr><td class="rh">地勢</td>{bz.pillars.map((p) => <td key={p.label}>{p.dishi}</td>)}</tr>
          <tr><td class="rh">空亡</td>{bz.pillars.map((p) => <td key={p.label}>{p.xunkong}</td>)}</tr>
          <tr><td class="rh">神煞</td>{bz.pillars.map((p) => <td key={p.label} class="ss">{bz.shensha.filter((s) => s.pillars.includes(p.label)).map((s) => <div key={s.name}>{s.name}</div>)}</td>)}</tr>
        </tbody>
      </table>
      <div class="kv">
        <span>日主 <b>{dm}{STEM_ELEMENT[dm]}</b>（{bz.strength.verdict}，生扶 {(bz.strength.ratio * 100).toFixed(0)}%）</span>
        <span>格局 <b>{bz.geju.name}</b></span>
        <span>喜用 <b>{bz.yongshen.favorable.join('、')}</b>・忌 {bz.yongshen.unfavorable.join('、')}</span>
        <span>命宮 {bz.mingGong}・身宮 {bz.shenGong}・胎元 {bz.taiYuan}・胎息 {bz.taiXi}</span>
        <span>大運{bz.forward ? '順' : '逆'}行・{bz.startText}（{bz.startSolar} 交運）</span>
        <span>關係：{bz.relations.map((r) => r.desc).join('、') || '—'}</span>
      </div>
    </div>
    <div class="card">
      <h4>大運</h4>
      <div class="gz-row">{bz.dayun.map((d, i) => <button key={d.gz} class={i === dyi ? 'on' : ''} onClick={() => { setDyi(i); setYr(d.startYear); setMi(null); }}><GZ gz={d.gz} label={`${d.startAge}-${d.endAge}`} sub={`${d.startYear}`} /></button>)}</div>
      <h4>流年（{dy.gz}運）</h4>
      <div class="gz-row">{years.map((y) => <button key={y.year} class={y.year === yr ? 'on' : ''} onClick={() => { setYr(y.year); setMi(null); }}><GZ gz={y.gz} label={`${y.year}`} sub={`${y.age}歲`} /></button>)}</div>
      <h4>流月（{yr} 農曆，依節氣月）</h4>
      <div class="gz-row">{months.map((m, i) => <button key={i} class={i === mi ? 'on' : ''} onClick={() => setMi(mi === i ? null : i)}><GZ gz={m.gz} label={`${m.month}月`} sub={m.start.slice(5).replace('-', '/')} /></button>)}</div>
    </div>
    <Sections sections={sections} />
  </div>;
}
