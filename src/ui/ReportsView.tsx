import { useMemo, useRef, useState } from 'preact/hooks';
import { useCenterSelected } from './scrollRow';
import type { ZChart } from '../lib/ziwei';
import type { BaZi } from '../lib/bazi';
import { natalReport, yearReport, decadeReport, marriageReport, type Report } from '../lib/reports';
import { Sections } from './common';
import { ReadingView } from './ReadingView';
import { readingText } from '../lib/reading';
import { SchoolView } from './SchoolView';
import { TrendSection } from './TrendView';
import type { LifeContext } from '../lib/life';
import { IconChevronLeft, IconChevronRight, IconPrinter, IconShare, IconBtn } from './icons';
import { ChengguCard } from './ChengguView';
import { buildMDoc, mdocText, type MDoc } from '../lib/mschool';
import { topicReport, topicPalaceSubtitle, cardTitle, isTopicId, topicGradient, TOPIC_IDS, type TopicId } from '../lib/topics';

const CARDS = [
  { id: 'natal', title: '先天報告', sub: '多派綜合命書', g: 'radial-gradient(85% 70% at 100% 100%, rgba(255,255,255,.30) 0%, rgba(255,255,255,0) 60%), linear-gradient(150deg, #C0103A 0%, #E8264F 55%, #F2566B 100%)' },
  { id: 'thisyear', title: '今年報告', sub: '流年命盤分析', g: 'radial-gradient(85% 70% at 100% 100%, rgba(255,255,255,.30) 0%, rgba(255,255,255,0) 60%), linear-gradient(150deg, #4F2FA8 0%, #6A45CC 55%, #8A63E0 100%)' },
  { id: 'nextyear', title: '明年報告', sub: '流年命盤分析', g: 'radial-gradient(85% 70% at 100% 100%, rgba(255,255,255,.30) 0%, rgba(255,255,255,0) 60%), linear-gradient(150deg, #0B6478 0%, #10808F 55%, #1AA3A6 100%)' },
  { id: 'decade', title: '大限報告', sub: '紫微大限運勢', g: 'radial-gradient(85% 70% at 100% 100%, rgba(255,255,255,.30) 0%, rgba(255,255,255,0) 60%), linear-gradient(150deg, #B8480A 0%, #DE6418 55%, #F2873A 100%)' },
  { id: 'marriage', title: '姻緣', sub: '夫妻宮分析', g: 'radial-gradient(85% 70% at 100% 100%, rgba(255,255,255,.30) 0%, rgba(255,255,255,0) 60%), linear-gradient(150deg, #9E1E53 0%, #C92E6B 55%, #E4518A 100%)' },
];
// 主題區塊：財運／學業或事業／健康（標題依「今年」年齡切換），與姻緣同一套白話解讀結構（lib/reading.ts）

export function StarBadge({ star, size = 64 }: { star: string; size?: number }) {
  // 純 SVG 裝飾：星芒＋星名徽章（無任何版權角色圖）
  const pts = Array.from({ length: 16 }, (_, i) => { const a = (Math.PI * 2 * i) / 16, r = i % 2 ? size * 0.28 : size * 0.48; return `${size / 2 + r * Math.cos(a)},${size / 2 + r * Math.sin(a)}`; }).join(' ');
  return <svg class="badge" width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ fontFamily: "Iansui, cursive, serif" }}>
    <polygon points={pts} fill="rgba(255,255,255,.35)" />
    <circle cx={size / 2} cy={size / 2} r={size * 0.3} fill="rgba(255,255,255,.9)" />
    <text x="50%" y="56%" text-anchor="middle" font-size={size * 0.2} font-weight="700" fill="#7a2e2e">{star.slice(0, 2)}</text>
  </svg>;
}

export function ReportsView({ c, bz, name, life }: { c: ZChart; bz: BaZi; name: string; life?: LifeContext }) {
  const [open, setOpen] = useState<string | null>(null);
  const year = new Date().getFullYear();
  const birthY = Number(c.solarDate.split('-')[0]);
  const curDecade = c.palaces.find((p) => year - birthY + 1 >= p.decadal[0] && year - birthY + 1 <= p.decadal[1])?.index ?? c.soulIndex;
  const [dec, setDec] = useState(curDecade);
  const decRow = useRef<HTMLDivElement>(null);
  useCenterSelected(() => [decRow.current], [dec, open]);
  const reports = useMemo(() => {
    const m: Record<string, () => Report> = {
      natal: () => natalReport(c, bz, life), thisyear: () => yearReport(c, bz, year, 'thisyear', `今年報告（${year}）` , life), nextyear: () => yearReport(c, bz, year + 1, 'nextyear', `明年報告（${year + 1}）` , life),
      decade: () => decadeReport(c, bz, dec , life), marriage: () => marriageReport(c, bz, life),
    };
    return m;
  }, [c, bz, dec, life]);
  const all = useMemo(() => Object.fromEntries(CARDS.map((x) => [x.id, reports[x.id]()])) as Record<string, Report>, [reports]);
  const topicRep = useMemo(() => (isTopicId(open) ? topicReport(c, bz, open, life, year) : null), [open, c, bz, life, year]);
  const rep = open ? (topicRep ?? all[open]) : null;
  const doc = useMemo(() => (open === 'natal' ? buildMDoc(c, bz) : null), [open, c, bz]);
  if (rep) {
    const decs = [...c.palaces].sort((a, b) => a.decadal[0] - b.decadal[0]).filter((p) => p.decadal[0] < 100);
    return <div class="report-page">
      <div class="report-hero" style={{ background: topicRep ? topicRep.gradient : CARDS.find((x) => x.id === open)!.g }}>
        <button class="back noprint" onClick={() => setOpen(null)}><IconChevronLeft size={18} /> 返回</button>
        <StarBadge star={rep.star} size={76} />
        <div><h2>{rep.title}</h2><p>{rep.subtitle}・{name}</p><p class="rmeta">{c.solarDate} {c.time}・{c.gender}・{c.fiveElements}</p></div>
        <div class="ractions noprint"><button onClick={() => window.print()}><IconPrinter size={16} /> 列印／存 PDF</button><button onClick={() => share(rep, doc, name)}><IconShare size={16} /> 分享</button></div>
      </div>
      {open === 'decade' && <div class="msel noprint" ref={decRow}>{decs.map((p) => <button key={p.index} class={p.index === dec ? 'on' : ''} onClick={() => setDec(p.index)}><b>大限 {p.decadal[0]}-{p.decadal[1]}</b><small>{p.stem}{p.branch}・{p.name}</small></button>)}</div>}
      {doc && <MDocView doc={doc} />}
      {doc && <h3 class="mdoc-appx">附錄：各宮細論</h3>}
      {rep.reading && <ReadingView r={rep.reading} />}
      {rep.headline && <section class="plain-lead"><h3>一句話總結</h3><p>{rep.headline}</p></section>}
      {rep.reminders && rep.reminders.length > 0 && <section class="plain-remind"><h3>{rep.remindTitle || '重點提醒'}</h3><ul>{rep.reminders.map((x, i) => <li key={i}>{x}</li>)}</ul></section>}
      {rep.trends && <TrendSection trends={rep.trends} life={life} />}
      {rep.reading
        ? <details class="rd-basis"><summary>命理依據與分派對讀（給懂命理的人，預設收合）</summary>
          <p class="note">上面的白話解讀，都是從這裡的星曜、亮度、四化與三方四正整理出來的；古籍原文與各派論法也收在這裡，可逐條對照。</p>
          <div class="rd-basis-yr">{rep.reading.years.map((y) => <p key={y.year}><b>{y.year} {y.score.label}（{y.score.score} 分・{y.score.rating}）分數依據</b>：{y.basis}</p>)}</div>
          <Sections sections={rep.sections} openAll />
          {rep.schools?.map((b, i) => <SchoolView key={i} bundle={b} openAll />)}
        </details>
        : <><Sections sections={rep.sections} openAll />
          {rep.schools?.map((b, i) => <SchoolView key={i} bundle={b} openAll />)}</>}
      <p class="note">本報告由規則引擎依命盤自動產生；古籍原文皆可在「說明」頁所列的公版文本中逐字查到，現代解說為本站整理。命理僅供參考。</p>
    </div>;
  }
  return <div class="reports">
    <div class="rgrid">{CARDS.map((x) => <button key={x.id} class="rcard" style={{ background: x.g }} onClick={() => setOpen(x.id)}>
      <StarBadge star={all[x.id].star} />
      <div class="rc-t">{x.title}</div><div class="rc-s">{x.sub}</div><div class="rc-y">{x.id === 'thisyear' ? year : x.id === 'nextyear' ? year + 1 : x.id === 'decade' ? `${c.palaces[curDecade].decadal[0]}–${c.palaces[curDecade].decadal[1]}歲` : ''}</div><div class="rc-go">查看 <IconChevronRight size={16} /></div>
    </button>)}
      {TOPIC_IDS.map((id) => <button key={id} class="rcard rcard-topic" style={{ background: topicGradient(id) }} onClick={() => setOpen(id)}>
        <StarBadge star={cardTitle(id, birthY, year)} />
        <div class="rc-t">{cardTitle(id, birthY, year)}</div><div class="rc-s">{topicPalaceSubtitle(id)}</div><div class="rc-go">查看 <IconChevronRight size={16} /></div>
      </button>)}</div>
    <ChengguCard bz={bz} />
  </div>;
}
function share(r: Report, doc?: MDoc | null, name?: string) {
  if (r.reading) { const t = readingText(r.reading, name); if ((navigator as any).share) (navigator as any).share({ title: r.title, text: t }).catch(() => {}); else navigator.clipboard?.writeText(t).then(() => alert('報告文字已複製到剪貼簿')); return; }
  const text = `${r.title}\n` + (doc ? mdocText(doc) + '\n\n' : '') + (r.headline ? `一句話總結：${r.headline}\n` : '') + (r.reminders?.length ? `${r.remindTitle || '重點提醒'}：\n` + r.reminders.map((x) => '・' + x).join('\n') + '\n' : '') + r.sections.map((s) => `【${s.title}】\n` + (s.plain ? `好的地方：${s.plain.good}\n要注意：${s.plain.caution}\n建議：${s.plain.advice}\n` : '') + s.paras.map((p) => (p.label ? p.label + '：' : '') + p.text).join('\n')).join('\n\n');
  if ((navigator as any).share) (navigator as any).share({ title: r.title, text: text.slice(0, 6000) }).catch(() => {});
  else navigator.clipboard?.writeText(text).then(() => alert('報告文字已複製到剪貼簿'));
}

function ItemList(items: { label: string; text: string }[], tone: 'good' | 'bad') {
  return <ul class={`mdoc-items ${tone}`}>{items.map((x) => <li key={x.label}><span class="mdoc-itemlabel">{x.label}</span><span class="mdoc-itemtext">{x.text}</span></li>)}</ul>;
}
function Stars5({ n }: { n: number }) {
  return <span class="mdoc-stars" aria-label={`影響程度 ${n} 顆星`}>{'★'.repeat(n)}<span class="off">{'☆'.repeat(5 - n)}</span></span>;
}
function MDocView({ doc }: { doc: MDoc }) {
  const [openDec, setOpenDec] = useState<number | null>(null);
  return <div class="mdoc">
    <section class="mdoc-lead">{doc.lead.map((x, i) => <p key={i}>{x}</p>)}</section>
    <section class="mdoc-sec"><h3>一、命盤核心格局總論（多流派綜合）</h3>
      {doc.schools.map((s) => <div key={s.title} class="mdoc-school"><h4>{s.title}</h4><ul>{s.items.map((it, i) => <li key={i}><b>{it.label}</b>：{it.text}</li>)}</ul></div>)}
    </section>
    <section class="mdoc-sec"><h3>二、六大人生面向</h3>
      {doc.aspects.map((a, i) => <div key={a.title} class="mdoc-aspect"><h4>{i + 1}. {a.title}</h4><ul>
        <li><b>特質</b>：{a.trait}</li>
        {a.strengths.length > 0 && <li><b>先天助力</b>{ItemList(a.strengths, 'good')}</li>}
        {a.blindItems.length > 0 ? <li><b>盲點</b>{ItemList(a.blindItems, 'bad')}</li> : <li><b>盲點</b>：{a.blind}</li>}
        <li><b>建議</b>：{a.advice}</li></ul></div>)}
    </section>
    <section class="mdoc-sec"><h3>三、關鍵人生轉折點</h3>
      <div class="mdoc-tablewrap"><table class="mdoc-table"><thead><tr><th>時間範圍</th><th>大限</th><th>吉凶屬性</th><th>影響程度</th><th>事件與應對</th></tr></thead>
        <tbody>{doc.turns.map((x) => <tr key={x.range}><td>{x.range}</td><td>{x.dalim}</td><td>{x.nature}</td><td><Stars5 n={x.stars} /></td><td>{x.text}</td></tr>)}</tbody></table></div>
    </section>
    <section class="mdoc-sec"><h3>四、前八大限逐年</h3>
      {doc.decades.map((d) => <div key={d.no} class="mdoc-dec">
        <button class="mdoc-dech" onClick={() => setOpenDec(openDec === d.no ? null : d.no)}><b>{d.title}</b>{d.load && <span class={`mdoc-load${d.load === '高波動' ? ' wave' : ''}`}>{d.load}</span>}<span>{d.range}</span>{openDec === d.no ? <IconChevronLeft size={14} /> : <IconChevronRight size={14} />}</button>
        <p class="mdoc-decs">{d.summary}</p>
        {<ul class={openDec === d.no || openDec === -1 ? 'mdoc-years' : 'mdoc-years mdoc-hide'}>{d.years.map((y) => <li key={y.year} class={y.key ? 'key' : ''}><b>{y.year}（{y.age}歲）</b>：{y.text}{y.pressure && <dl class="mdoc-press"><dt>好的一面</dt><dd>{y.pressure.good}</dd><dt>差的根源</dt><dd>{y.pressure.root}</dd><dt>實際體感</dt><dd><ul>{y.pressure.feel.map((t) => <li key={t}>{t}</li>)}</ul></dd><dt>應對策略</dt><dd>{y.pressure.plan}</dd></dl>}</li>)}
          {d.contrast && <li class="mdoc-contrast"><b>重點對照</b><div class="mdoc-tablewrap"><table class="mdoc-table"><thead><tr><th>年份</th><th>核心結構</th><th>好的面向</th><th>風險點</th><th>避險法則</th></tr></thead><tbody>{d.contrast.map((x) => <tr key={x.year}><td>{x.year}（{x.gz}）</td><td>{x.core}</td><td>{x.good}</td><td>{x.risk}</td><td>{x.rule}</td></tr>)}</tbody></table></div></li>}</ul>}
      </div>)}
      <button class="mdoc-all noprint" onClick={() => setOpenDec(openDec === -1 ? null : -1)}>{openDec === -1 ? '收合逐年' : '展開全部逐年'}</button>
    </section>
    <section class="mdoc-close"><p><b>給你的一句話</b>：{doc.closing}</p><p class="note">{doc.disclaimer}</p></section>
  </div>;
}
