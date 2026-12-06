import { useMemo, useState } from 'preact/hooks';
import { IconClose } from './icons';
import type { Profile, LifeEvent, EventCategory } from '../lib/input';
import { uid, normalizeBirth } from '../lib/input';
import { rectify, EVENT_CATEGORIES, EVENT_RULES } from '../lib/rectify';

export function RectifyView({ p, update, readOnly = false }: { p: Profile; update: (p: Profile) => void; readOnly?: boolean }) {
  const nb = normalizeBirth(p);
  const [date, setDate] = useState('');
  const [cat, setCat] = useState<EventCategory>('婚姻');
  const [note, setNote] = useState('');
  const [spread, setSpread] = useState(2);
  const events = [...p.events].sort((a, b) => a.date.localeCompare(b.date));
  const cands = useMemo(() => (events.length ? rectify(nb.solarStr, nb.timeIndex, p.gender, events, spread) : []), [p, spread]);
  const best = cands.length ? Math.max(...cands.map((c) => c.consistency)) : 0;
  const add = () => { if (!date) return; const d = date.split('-').map(Number).join('-'); update({ ...p, events: [...p.events, { id: uid(), date: d, category: cat, note }] }); setNote(''); };
  const del = (id: string) => update({ ...p, events: p.events.filter((e) => e.id !== id) });
  const birthY = nb.y;
  return <div class="rectify">
    <div class="card">
      <h4>{readOnly ? '公開大事件（唯讀）' : '標記人生大事件'}</h4>
      {readOnly && <p class="note">這是內建範例，事件與來源見上方卡片，不能新增或刪除。</p>}
      {!readOnly && <div class="evform">
        <input type="date" value={date} onInput={(e: any) => setDate(e.target.value)} />
        <select value={cat} onChange={(e: any) => setCat(e.target.value)}>{EVENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <input placeholder="備註（選填）" value={note} onInput={(e: any) => setNote(e.target.value)} />
        <button class="primary" onClick={add}>新增</button>
      </div>}
      {events.length === 0 && <p class="note">加入 3 件以上有明確日期的大事（結婚、生子、升遷、搬家、重病、親人過世…），系統會比對相鄰時辰的命盤，看哪一個時辰的運限最能「解釋」這些事件。</p>}
      <ul class="evlist">{events.map((e: LifeEvent) => <li key={e.id}><span class="evd">{e.date}</span><span class={`evc v-${EVENT_RULES[e.category].valence}`}>{e.category}</span><span class="evn">{e.note}（{Number(e.date.split('-')[0]) - birthY + 1}歲）</span>{!readOnly && <button class="x icon-btn" onClick={() => del(e.id)} aria-label="刪除此事件"><IconClose size={16} /></button>}</li>)}</ul>
    </div>
    {cands.length > 0 && <div class="card">
      <h4>候選時辰比對 <select value={spread} onChange={(e: any) => setSpread(+e.target.value)}><option value={1}>±1 時辰</option><option value={2}>±2 時辰</option><option value={3}>±3 時辰</option></select></h4>
      <div class="cand-grid">{cands.map((c) => <div key={c.timeIndex} class={`cand ${c.consistency === best ? 'best' : ''}`}>
        <div class="cand-h"><b>{c.label}</b><span class="score">{c.consistency}%</span></div>
        <div class="cand-meta">命宮{c.ming}（{c.mingStars}）・{c.fiveElements}・時柱{c.hourPillar}</div>
        <div class="meter"><div style={{ width: `${c.consistency}%` }} /></div>
        {c.events.map((ev) => { const e = p.events.find((x) => x.id === ev.eventId)!; return <div key={ev.eventId} class="cand-ev"><div><b>{e.date.slice(0, 4)} {e.category}</b> <span class="evs">引動 {ev.score}/10・運勢 {ev.fortune}</span></div><div class="small">流年{ev.yearly}；大限{ev.decadal}</div><div class="small">{ev.notes.join('；') || '應事宮未被運限引動'}</div></div>; })}
      </div>)}</div>
      <p class="note">計分方式（與驗證報告同一套）：每件事各看兩半。一半是「引動」：事件那年的流年命宮、大限命宮、小限是否落在應事宮（例：婚姻→夫妻宮、生病→疾厄宮），流年／大限四化、流羊陀、流鸞喜、流馬是否引動應事宮。另一半是「方向」：用事件的實際日期算當時的運勢分（只知年份看流年，知道月份加流月，知道日期再加流日；八字以立春換年、交節換月），好事分數高、壞事分數低才算吻合。搬家、創業這類只算變動的事件只看引動。一致度最高者以框線標示。實測這套方法分辨時辰的能力有限（見說明頁「算法驗證」），仍建議搭配個性、外貌與六親狀況綜合判斷。</p>
    </div>}
  </div>;
}
