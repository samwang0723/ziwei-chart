import { useState } from 'preact/hooks';
import { IconClose, IconChevronDown, IconChevronUp } from './icons';
import type { Section, Cite } from '../lib/analysis/types';

export function CiteBox({ c }: { c: Cite }) {
  return <blockquote class="cite"><div class="cite-src">《{c.book}》{c.chapter ? `・${c.chapter}` : ''}</div><div class="cite-text">{c.text}</div></blockquote>;
}
export function Sections({ sections, openAll = false }: { sections: Section[]; openAll?: boolean }) {
  return <div class="sections">{sections.map((s, i) => <Sec key={s.title + i} s={s} open={openAll || i < 3} />)}</div>;
}
function Sec({ s, open }: { s: Section; open: boolean }) {
  const [o, setO] = useState(open);
  return <section class={`sec ${o ? 'open' : ''}`}>
    <h3 onClick={() => setO(!o)}><span>{s.title}</span><span class="chev" aria-hidden="true">{o ? <IconChevronUp size={16} /> : <IconChevronDown size={16} />}</span></h3>
    {o && s.paras.map((p, i) => <div key={i} class={`para tone-${p.tone ?? 'info'}`}>
      {p.label && <div class="para-label">{p.label}</div>}
      <div class="para-text">{p.text.split('\n').map((l, k) => <p key={k}>{l}</p>)}</div>
      {p.cites?.filter(Boolean).map((c, k) => <CiteBox key={k} c={c} />)}
    </div>)}
  </section>;
}
export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: any; wide?: boolean }) {
  return <div class="sheet-bg" onClick={onClose}><div class={`sheet ${wide ? 'wide' : ''}`} onClick={(e) => e.stopPropagation()}>
    <div class="sheet-head"><h2>{title}</h2><button class="x icon-btn" onClick={onClose} aria-label="關閉"><IconClose /></button></div>
    <div class="sheet-body">{children}</div></div></div>;
}
export function Donut({ value, label, sub, size = 74, color }: { value: number; label: string; sub?: string; size?: number; color?: string }) {
  const r = size / 2 - 7, C = 2 * Math.PI * r, v = Math.max(0, Math.min(100, value));
  const col = color ?? (v >= 65 ? '#e0533d' : v >= 45 ? '#e6a700' : '#2a9d8f');
  return <div class="donut" style={{ width: size + 'px' }}>
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ fontFamily: "Iansui, cursive, serif" }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#eee6dc" stroke-width="7" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} stroke-width="7" stroke-linecap="round" stroke-dasharray={`${(C * v) / 100} ${C}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="48%" text-anchor="middle" font-size={size / 4.2} font-weight="700" fill="#3a2a22">{v}</text>
      <text x="50%" y="68%" text-anchor="middle" font-size={size / 7.5} fill="#8a776a">{sub}</text>
    </svg>
    <div class="donut-label">{label}</div>
  </div>;
}
