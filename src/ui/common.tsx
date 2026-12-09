import { useState } from 'preact/hooks';
import { IconClose, IconChevronDown, IconChevronUp, IconCheck, IconAlert, IconLightbulb } from './icons';
import type { Section, Cite, PlainTalk } from '../lib/analysis/types';
import { bai, inlineQuotes } from '../kb/translate';
import { GlossText } from './Gloss';

export function CiteBox({ c, mine }: { c: Cite; mine?: string }) {
  const b = bai(c.text);
  if (!b) return null; // 沒有白話翻譯的古文不顯示，避免出現讀不懂的引文
  const my = c.mine ?? mine;
  return <blockquote class="cite">
    <div class="cite-src">《{c.book}》{c.chapter ? `・${c.chapter}` : ''}</div>
    <div class="cite-text">{c.text}</div>
    <div class="cite-bai"><b>白話</b><span><GlossText text={b} /></span></div>
    {my && <div class="cite-mine"><b>對你的意思</b><span><GlossText text={my} /></span></div>}
  </blockquote>;
}

function PlainLines({ text }: { text: string }) {
  const parts = text.split('\n').map((s) => s.trim()).filter(Boolean);
  if (parts.length <= 1) return <p><GlossText text={text} /></p>;
  return <ul class="plain-list">{parts.map((l, i) => <li key={i}><GlossText text={l} /></li>)}</ul>;
}

export function PlainBlock({ plain, lead = false }: { plain: PlainTalk; lead?: boolean }) {
  return <div class="plain-block">
    {lead && plain.headline && <div class="plain-one"><span class="plain-one-k">一句話總結</span><p><GlossText text={plain.headline} /></p></div>}
    <div class="plain-row good"><span class="plain-ico" aria-hidden="true"><IconCheck size={20} /></span><div><h4>好的地方</h4><PlainLines text={plain.good} /></div></div>
    <div class="plain-row caution"><span class="plain-ico" aria-hidden="true"><IconAlert size={20} /></span><div><h4>要注意</h4><PlainLines text={plain.caution} /></div></div>
    <div class="plain-row advice"><span class="plain-ico" aria-hidden="true"><IconLightbulb size={20} /></span><div><h4>建議</h4><PlainLines text={plain.advice} /></div></div>
  </div>;
}

export function Sections({ sections, openAll = false }: { sections: Section[]; openAll?: boolean }) {
  return <div class="sections">{sections.map((s, i) => <Sec key={s.title + i} s={s} open={openAll || i < 3} />)}</div>;
}
function ParaView({ p }: { p: Section['paras'][number] }) {
  const iq = inlineQuotes(p.text);
  const cites = (p.cites ?? []).filter(Boolean);
  return <div class={`para tone-${p.tone ?? 'info'}`}>
    {p.label && <div class="para-label">{p.label}</div>}
    <div class="para-text">{p.text.split('\n').map((l, k) => <p key={k}><GlossText text={l} /></p>)}</div>
    {iq.map((x, k) => <div key={'iq' + k} class="inline-bai"><span>「{x.q}」</span><b>白話</b>{x.bai}</div>)}
    {cites.map((c, k) => <CiteBox key={k} c={c} mine={p.label ? `這一段在談「${p.label.replace(/（.*$/, '')}」。` : undefined} />)}
  </div>;
}
function Sec({ s, open }: { s: Section; open: boolean }) {
  const [o, setO] = useState(open);
  const factors = s.factors && s.factors.length ? <>
    <div class="fsum">下列是分數怎麼來的，方便對照。共 {s.factors.length} 項。</div>
    {s.factors.map((f, i) => <div key={i} class="factor"><div class="f-row"><span class={f.value > 0 ? 'fv pos' : 'fv neg'}>{f.value > 0 ? '+' : ''}{Math.abs(f.value) < 1 ? f.value.toFixed(2) : f.value.toFixed(1)}</span><span>{f.label}</span></div>{f.plain && <div class="f-plain">{f.plain}</div>}<div class="f-why">{f.why}</div></div>)}
  </> : null;
  const paras = s.paras.map((p, i) => <ParaView key={i} p={p} />);
  return <section class={`sec ${o ? 'open' : ''}`}>
    <h3 onClick={() => setO(!o)}><span>{s.title}</span><span class="chev" aria-hidden="true">{o ? <IconChevronUp size={16} /> : <IconChevronDown size={16} />}</span></h3>
    {o && <div class="sec-body">
      {s.plain && <PlainBlock plain={s.plain} lead />}
      {(s.plain || factors) ? <details class="basis"><summary>命理依據</summary>{factors}{paras}</details> : paras}
    </div>}
  </section>;
}
export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: any; wide?: boolean }) {
  return <div class="sheet-bg" onClick={onClose}><div class={`sheet ${wide ? 'wide' : ''}`} onClick={(e) => e.stopPropagation()}>
    <div class="sheet-head"><h2>{title}</h2><button class="x icon-btn" onClick={onClose} aria-label="關閉"><IconClose /></button></div>
    <div class="sheet-body">{children}</div></div></div>;
}
export function Donut({ value, label, sub, hint, size = 74, color }: { value: number; label: string; sub?: string; hint?: string; size?: number; color?: string }) {
  const r = size / 2 - 7, C = 2 * Math.PI * r, v = Math.max(0, Math.min(100, value));
  const col = color ?? (v >= 72 ? '#e0533d' : v >= 52 ? '#e6a700' : '#2a9d8f');
  return <div class="donut" style={{ width: size + 'px' }}>
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ fontFamily: "Iansui, cursive, serif" }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#eee6dc" stroke-width="7" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} stroke-width="7" stroke-linecap="round" stroke-dasharray={`${(C * v) / 100} ${C}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="48%" text-anchor="middle" font-size={size / 4.2} font-weight="700" fill="#3a2a22">{v}</text>
      <text x="50%" y="68%" text-anchor="middle" font-size={size / 7.5} fill="#8a776a">{sub}</text>
    </svg>
    <div class="donut-label">{label}</div>
    {hint && <div class="donut-hint">{hint}</div>}
  </div>;
}
