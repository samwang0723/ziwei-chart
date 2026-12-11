import type { Reading, ReadingGroup, ReadingItem, ReadingSection, ReadingYear, ReadingExtra } from '../lib/reading';

const NUM = ['一', '二', '三', '四'];

function Items({ items, tone }: { items: ReadingItem[]; tone?: ReadingGroup['tone'] }) {
  return <ul class={`rd-list rd-${tone ?? 'info'}`}>{items.map((x, i) => <li key={i}>{x.lead && <b class="rd-k">{x.lead}</b>}<span class="rd-t">{x.text}</span></li>)}</ul>;
}

function Sec({ n, s }: { n: number; s: ReadingSection }) {
  return <section class="rd-card rd-sec">
    <h3><span class="rd-num">{NUM[n]}</span>{s.title}</h3>
    {s.paras.map((p, i) => <p key={i} class="rd-p">{p}</p>)}
    {s.groups?.map((g, i) => <div key={i} class={`rd-group rd-g-${g.tone}`}><h4>{g.title}</h4><Items items={g.items} tone={g.tone} /></div>)}
    {s.tips && s.tips.length > 0 && <ol class="rd-tips">{s.tips.map((x, i) => <li key={i}>{x.lead && <b class="rd-k">{x.lead}</b>}<span class="rd-t">{x.text}</span></li>)}</ol>}
    {s.note && <p class="rd-note">{s.note}</p>}
  </section>;
}

function Year({ y }: { y: ReadingYear }) {
  return <div class={`rd-year rd-year-${y.tag === '今年' ? 'now' : 'next'}`}>
    <div class="rd-yhead">
      <div class="rd-score"><b>{y.score.score}</b><small>分</small></div>
      <div><div class="rd-ytitle">{y.year} {y.tag}・{y.score.label}</div><div class="rd-rating">{y.score.rating}</div></div>
    </div>
    <p class="rd-p">{y.lead}</p>
    <Items items={y.points} />
    {y.tips.length > 0 && <div class="rd-ytips"><b>{y.tag}小提醒</b><ul>{y.tips.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
  </div>;
}

function Extra({ e }: { e: ReadingExtra }) {
  return <section class="rd-card rd-extra">
    <h3>{e.title}</h3>
    <p class="rd-note">{e.note}</p>
    <Items items={e.items} />
  </section>;
}

export function ReadingView({ r }: { r: Reading }) {
  return <div class="rd">
    <section class="rd-card rd-overview">
      <h3>核心總覽</h3>
      <div class="rd-chips">{r.chips.map((c) => <span key={c} class="rd-chip">{c}</span>)}</div>
      {r.overview.map((x, i) => <p key={i} class="rd-p">{x}</p>)}
    </section>
    {r.sections.map((s, i) => <Sec key={s.title} n={i} s={s} />)}
    <section class="rd-card rd-sec rd-years">
      <h3><span class="rd-num">{NUM[3]}</span>{r.yearsTitle}</h3>
      {r.years.map((y) => <Year key={y.year} y={y} />)}
    </section>
    {r.extra?.map((e) => <Extra key={e.title} e={e} />)}
    {r.disclaimer && <p class="rd-disclaimer">{r.disclaimer}</p>}
  </div>;
}
