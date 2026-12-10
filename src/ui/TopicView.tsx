import { useState } from 'preact/hooks';
import type { TopicReportData, TopicGroup } from '../lib/topics';

function Group({ g }: { g: TopicGroup }) {
  const list = <ul class="tp-list">{g.bullets.map((b, i) => <li key={i} class={`tp-${b.tone}`}>
    <b class="tp-k">{b.label}</b>
    <span class="tp-m">{b.meaning}{b.show ? ` ${b.show}` : ''}</span>
    <span class="tp-tip"><span class="tp-tip-k">小提醒</span>{b.tip}</span>
  </li>)}</ul>;
  return <section class="tp-group">
    {g.fold
      ? <details><summary>{g.title}（{g.bullets.length} 項）</summary>{g.note && <p class="tp-note">{g.note}</p>}{list}</details>
      : <><h4>{g.title}</h4>{g.note && <p class="tp-note">{g.note}</p>}{list}</>}
  </section>;
}

export function TopicView({ data }: { data: TopicReportData }) {
  const [sel, setSel] = useState<string>('thisyear');
  const part = data.parts.find((p) => p.id === sel) ?? data.parts[1];
  return <div class="topic">
    <div class="msel noprint">{data.parts.map((p) => <button key={p.id} class={p.id === part.id ? 'on' : ''} onClick={() => setSel(p.id)}><b>{p.title}</b><small>{p.id === 'natal' ? p.label : `${p.year}・${p.label}`}</small></button>)}</div>
    <section class="tp-part">
      <h3>{part.title}{part.label}{part.id === 'natal' ? '' : `（${part.year}）`}</h3>
      <p class="tp-intro">{part.intro}</p>
      {part.score && <div class="tp-score"><span class="tp-score-n">{part.score.score}</span><div><b>{part.score.label}：{part.score.rating}</b><p>{part.score.summary}</p></div></div>}
      {part.groups.map((g, i) => <Group key={part.id + i} g={g} />)}
    </section>
    {data.disclaimer && <p class="tp-disclaimer">{data.disclaimer}</p>}
  </div>;
}
