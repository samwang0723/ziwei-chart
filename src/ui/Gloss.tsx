import { useState } from 'preact/hooks';
import { GLOSSARY } from '../kb/plainText';

const TERMS = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length);
const RE = new RegExp(`(${TERMS.join('|')})`, 'g');

/** 把文字中的專有名詞（每個詞只標第一次）變成可點的小辭典，點一下在下方顯示白話解釋。 */
export function GlossText({ text }: { text: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const seen = new Set<string>();
  const parts = text.split(RE);
  return <>{parts.map((s, i) => {
    if (GLOSSARY[s] && !seen.has(s)) {
      seen.add(s);
      return <span key={i} class={`gloss ${open === s ? 'on' : ''}`} role="button" tabIndex={0} title={GLOSSARY[s]} aria-label={`${s}：${GLOSSARY[s]}`}
        onClick={() => setOpen(open === s ? null : s)} onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(open === s ? null : s); } }}>{s}</span>;
    }
    return s;
  })}{open && <span class="gloss-pop" role="note"><b>{open}</b>：{GLOSSARY[open]}</span>}</>;
}
