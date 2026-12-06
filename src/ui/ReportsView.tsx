import { useMemo, useState } from 'preact/hooks';
import type { ZChart } from '../lib/ziwei';
import type { BaZi } from '../lib/bazi';
import { natalReport, yearReport, decadeReport, marriageReport, type Report } from '../lib/reports';
import { Sections } from './common';
import { SchoolView } from './SchoolView';
import { TrendSection } from './TrendView';
import type { LifeContext } from '../lib/life';
import { loadFortuneWeight, saveFortuneWeight, loadFortuneDetail, saveFortuneDetail, detailCaption, type DetailMode } from '../lib/fortune';
import { WeightBar } from './FortuneView';
import { IconChevronLeft, IconChevronRight, IconPrinter, IconShare, IconBtn } from './icons';
import { ChengguCard } from './ChengguView';

const CARDS = [
  { id: 'natal', title: '先天報告', sub: '先天命盤分析', g: 'linear-gradient(135deg,#ff9a8b,#ff6a88 55%,#ff99ac)' },
  { id: 'thisyear', title: '今年報告', sub: '流年命盤分析', g: 'linear-gradient(135deg,#a18cd1,#fbc2eb)' },
  { id: 'nextyear', title: '明年報告', sub: '流年命盤分析', g: 'linear-gradient(135deg,#84fab0,#8fd3f4)' },
  { id: 'decade', title: '大限報告', sub: '紫微大限與八字大運綜合', g: 'linear-gradient(135deg,#f6d365,#fda085)' },
  { id: 'marriage', title: '姻緣報告', sub: '夫妻宮分析', g: 'linear-gradient(135deg,#fccb90,#d57eeb)' },
];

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
  const [weight, setWeight] = useState(loadFortuneWeight);
  const [detail, setDetail] = useState<DetailMode>(loadFortuneDetail);
  const setW = (w: number) => setWeight(saveFortuneWeight(w));
  const setD = (d: DetailMode) => setDetail(saveFortuneDetail(d));
  const year = new Date().getFullYear();
  const birthY = Number(c.solarDate.split('-')[0]);
  const curDecade = c.palaces.find((p) => year - birthY + 1 >= p.decadal[0] && year - birthY + 1 <= p.decadal[1])?.index ?? c.soulIndex;
  const [dec, setDec] = useState(curDecade);
  const scoreOpt = { weight, detail };
  const reports = useMemo(() => {
    const m: Record<string, () => Report> = {
      natal: () => natalReport(c, bz, life), thisyear: () => yearReport(c, bz, year, 'thisyear', `今年報告（${year}）`, life, scoreOpt), nextyear: () => yearReport(c, bz, year + 1, 'nextyear', `明年報告（${year + 1}）`, life, scoreOpt),
      decade: () => decadeReport(c, bz, dec, life, scoreOpt), marriage: () => marriageReport(c, bz, life),
    };
    return m;
  }, [c, bz, dec, life, weight, detail]);
  const all = useMemo(() => Object.fromEntries(CARDS.map((x) => [x.id, reports[x.id]()])) as Record<string, Report>, [reports]);
  const rep = open ? all[open] : null;
  if (rep) {
    const decs = [...c.palaces].sort((a, b) => a.decadal[0] - b.decadal[0]).filter((p) => p.decadal[0] < 100);
    return <div class="report-page">
      <WeightBar weight={weight} setWeight={setW} detail={detail} setDetail={setD} />
      <div class="report-hero" style={{ background: CARDS.find((x) => x.id === open)!.g }}>
        <button class="back noprint" onClick={() => setOpen(null)}><IconChevronLeft size={18} /> 返回</button>
        <StarBadge star={rep.star} size={76} />
        <div><h2>{rep.title}</h2><p>{rep.subtitle}・{name}</p><p class="rmeta">{c.solarDate} {c.time}・{c.gender}・{c.fiveElements}</p></div>
        <div class="ractions noprint"><button onClick={() => window.print()}><IconPrinter size={16} /> 列印／存 PDF</button><button onClick={() => share(rep)}><IconShare size={16} /> 分享</button></div>
      </div>
      {open === 'decade' && <div class="msel noprint">{decs.map((p) => <button key={p.index} class={p.index === dec ? 'on' : ''} onClick={() => setDec(p.index)}><b>大限 {p.decadal[0]}-{p.decadal[1]}</b><small>{p.stem}{p.branch}・{p.name}</small></button>)}</div>}
      {rep.headline && <section class="plain-lead"><h3>一句話總結</h3><p>{rep.headline}</p></section>}
      {rep.reminders && rep.reminders.length > 0 && <section class="plain-remind"><h3>{rep.remindTitle || '重點提醒'}</h3><ul>{rep.reminders.map((x, i) => <li key={i}>{x}</li>)}</ul></section>}
      {rep.trends && <TrendSection trends={rep.trends} life={life} caption={detailCaption(detail)} />}
      <Sections sections={rep.sections} openAll />
      {rep.schools?.map((b, i) => <SchoolView key={i} bundle={b} openAll />)}
      <p class="note">本報告由規則引擎依命盤自動產生；古籍原文皆可在「說明」頁所列的公版文本中逐字查到，現代解說為本站整理。命理僅供參考。</p>
    </div>;
  }
  return <div class="reports">
    <WeightBar weight={weight} setWeight={setW} detail={detail} setDetail={setD} />
    <div class="rgrid">{CARDS.map((x) => <button key={x.id} class="rcard" style={{ background: x.g }} onClick={() => setOpen(x.id)}>
      <StarBadge star={all[x.id].star} />
      <div class="rc-t">{x.title}</div><div class="rc-s">{x.sub}</div><div class="rc-y">{x.id === 'thisyear' ? year : x.id === 'nextyear' ? year + 1 : x.id === 'decade' ? `${c.palaces[curDecade].decadal[0]}–${c.palaces[curDecade].decadal[1]}歲` : ''}</div><div class="rc-go">查看 <IconChevronRight size={16} /></div>
    </button>)}</div>
    <ChengguCard bz={bz} />
  </div>;
}
function share(r: Report) {
  const text = `${r.title}\n` + (r.headline ? `一句話總結：${r.headline}\n` : '') + (r.reminders?.length ? `${r.remindTitle || '重點提醒'}：\n` + r.reminders.map((x) => '・' + x).join('\n') + '\n' : '') + r.sections.map((s) => `【${s.title}】\n` + (s.plain ? `好的地方：${s.plain.good}\n要注意：${s.plain.caution}\n建議：${s.plain.advice}\n` : '') + s.paras.map((p) => (p.label ? p.label + '：' : '') + p.text).join('\n')).join('\n\n');
  if ((navigator as any).share) (navigator as any).share({ title: r.title, text: text.slice(0, 6000) }).catch(() => {});
  else navigator.clipboard?.writeText(text).then(() => alert('報告文字已複製到剪貼簿'));
}
