import { useState } from 'preact/hooks';
import type { SchoolBundle, SchoolBlock } from '../lib/schools/types';
import { Sections, PlainBlock } from './common';

export function SchoolView({ bundle, openAll = false }: { bundle: SchoolBundle; openAll?: boolean }) {
  const [id, setId] = useState(bundle.schools[0]?.id);
  const cur = bundle.schools.find((s) => s.id === id) ?? bundle.schools[0];
  return <div class="schools">
    {bundle.plain && <PlainBlock plain={bundle.plain} />}
    {bundle.intro && <Sections sections={[bundle.intro]} openAll />}
    <div class="school-tabs" role="tablist" aria-label="流派">
      {bundle.schools.map((s) => (
        <button type="button" role="tab" aria-selected={s.id === cur.id} class={s.id === cur.id ? 'on' : ''} onClick={() => setId(s.id)}>{s.name}</button>
      ))}
    </div>
    {cur && <SchoolCard s={cur} openAll={openAll} />}
    <Sections sections={[bundle.compare]} openAll />
  </div>;
}

function SchoolCard({ s, openAll }: { s: SchoolBlock; openAll?: boolean }) {
  return <div class={`school-card tone-${s.tone || 'info'}`}>
    <div class="school-kicker">{s.method}</div>
    {s.plain && <PlainBlock plain={s.plain} lead />}
    {s.plain ? <details class="basis"><summary>命理依據（{s.name}）</summary>
      <div class="school-verdict">{s.verdict}</div>
      <Sections sections={s.sections} openAll={openAll} />
    </details> : <>
      <div class="school-verdict">{s.verdict}</div>
      <Sections sections={s.sections} openAll={openAll} />
    </>}
  </div>;
}
