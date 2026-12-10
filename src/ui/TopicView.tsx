import type { TopicReportData, TopicPart, TopicGroup } from '../lib/topics';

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

/** 與姻緣（夫妻宮）報告相同：宮位分析（先天）為主體，今年／明年流年依序排在下方 */
export function partHeading(p: TopicPart, palaceSub: string): string {
  if (p.id === 'natal') return palaceSub;
  return `${p.year} ${p.id === 'thisyear' ? '今年' : '明年'}流年・${p.label}`;
}

function Part({ p, heading }: { p: TopicPart; heading: string }) {
  return <section class={`tp-part tp-${p.id}`}>
    <h3>{heading}</h3>
    <p class="tp-intro">{p.intro}</p>
    {p.score && <div class="tp-score"><span class="tp-score-n">{p.score.score}</span><div><b>{p.score.label}：{p.score.rating}</b><p>{p.score.summary}</p></div></div>}
    {p.groups.map((g, i) => <Group key={p.id + i} g={g} />)}
  </section>;
}

export function TopicView({ data, palaceSub }: { data: TopicReportData; palaceSub: string }) {
  const natal = data.parts.find((p) => p.id === 'natal')!;
  const years = data.parts.filter((p) => p.id !== 'natal');
  return <div class="topic">
    <Part p={natal} heading={partHeading(natal, palaceSub)} />
    {years.map((p) => <Part key={p.id} p={p} heading={partHeading(p, palaceSub)} />)}
    {data.disclaimer && <p class="tp-disclaimer">{data.disclaimer}</p>}
  </div>;
}
