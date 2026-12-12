import { useMemo, useState } from 'preact/hooks';
import { energyClass, type CatResult } from '../lib/fortune';
import { splinePath } from '../lib/spline';
import { monthAxisLabels, monthChartBox } from './chartLayout';
import { useChartWidth } from './useChartSize';

export { monthAxisLabels };

const TONE_COL = { pos: '#e0533d', neg: '#2a9d8f', 'neg-soft': '#4aaea3', mix: '#e6a700' } as const;
const toneKey = (tone: CatResult['tone'], label: string): keyof typeof TONE_COL =>
  tone === 'mix' && label.includes('略偏凶') ? 'neg-soft' : tone;

export type DayEnergy = { date: string; md: string; wd?: string; lunar: string; cat: CatResult };

const solarText = (date: string) => {
  const [y, m, d] = date.split('-');
  return `${y}年${m}月${d}日`;
};

export function MonthEnergyChart({ items, today, caption }: { items: DayEnergy[]; today?: string; caption?: string }) {
  const [wrapRef, width] = useChartWidth();
  const box = monthChartBox(width);
  const { W, H, ML, MR, MT, MB, PW, PH, font, axisFont, markFont, stroke, dot, dotOn, halo } = box;
  const n = items.length;
  const scores = items.map((d) => d.cat.score);
  const best = scores.reduce((a, v, i) => (v > scores[a] ? i : a), 0);
  const worst = scores.reduce((a, v, i) => (v < scores[a] ? i : a), 0);
  const todayI = today ? items.findIndex((d) => d.date === today) : -1;
  const [sel, setSel] = useState(() => (todayI >= 0 ? todayI : best));
  const xOf = (i: number) => ML + (PW * i) / Math.max(1, n - 1);
  const yOf = (score: number) => MT + PH * (1 - Math.max(0, Math.min(100, score)) / 100);
  const pts = useMemo(() => items.map((d, i) => ({ x: xOf(i), y: yOf(d.cat.score) })), [items, n, W, H, ML, MT, PW, PH]);
  const line = splinePath(pts, (y) => Math.max(MT, Math.min(MT + PH, y)));
  const area = n ? `${line} L${pts[n - 1].x.toFixed(1)},${(MT + PH).toFixed(1)} L${pts[0].x.toFixed(1)},${(MT + PH).toFixed(1)} Z` : '';
  const labels = monthAxisLabels(n, PW);
  const cur = items[Math.max(0, Math.min(sel, n - 1))];
  if (!n || !cur) return null;
  const ev = energyClass(cur.cat.pos, cur.cat.neg, cur.cat.score, cur.cat.factors);
  return <div class="menc" ref={wrapRef}>
    {caption ? <div class="mode-cap">{caption}</div> : null}
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="本月每日運勢走勢" style={{ fontFamily: 'Iansui, cursive, serif', width: '100%', height: `${H}px` }}>
      <defs><linearGradient id="menc-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b5452b" stop-opacity=".2" /><stop offset="1" stop-color="#b5452b" stop-opacity="0" /></linearGradient></defs>
      {[0, 20, 40, 60, 80, 100].map((v) => <g key={v}>
        <line x1={ML} x2={W - MR} y1={yOf(v)} y2={yOf(v)} stroke={v === 60 ? '#d9c8b4' : '#eee6dc'} stroke-width="1" stroke-dasharray={v === 60 ? '4 3' : undefined} />
        <text x={ML - 5} y={yOf(v) + 3.5} text-anchor="end" font-size={font} fill="#8a776a">{v}</text>
      </g>)}
      <path d={area} fill="url(#menc-g)" />
      <path d={line} fill="none" stroke="#b5452b" stroke-width={stroke} stroke-linecap="round" stroke-linejoin="round" />
      {todayI >= 0 && <g>
        <line x1={pts[todayI].x} x2={pts[todayI].x} y1={MT} y2={MT + PH} stroke="#b5452b" stroke-width="1" stroke-dasharray="3 3" opacity=".55" />
        <text x={pts[todayI].x} y={MT - 6} text-anchor="middle" font-size={axisFont} font-weight="700" fill="#b5452b">今</text>
      </g>}
      {items.map((d, i) => {
        const col = TONE_COL[toneKey(d.cat.tone, d.cat.label)];
        const on = i === sel, isBest = i === best, isWorst = i === worst, isToday = i === todayI;
        const r = on ? dotOn : isBest || isWorst || isToday ? Math.max(dot + 1.2, 4) : dot;
        const mark = isBest ? '最佳' : isWorst ? '最弱' : isToday && !on ? '今' : '';
        const ty = pts[i].y + (isWorst ? markFont + 4 : -(markFont));
        return <g key={d.date} onClick={() => setSel(i)} onMouseEnter={() => setSel(i)} style={{ cursor: 'pointer' }}>
          <rect x={pts[i].x - Math.max(5, PW / n)} y={MT} width={Math.max(10, (2 * PW) / n)} height={PH} fill="transparent" />
          {on && <circle cx={pts[i].x} cy={pts[i].y} r={halo} fill={col} opacity=".18" />}
          <circle cx={pts[i].x} cy={pts[i].y} r={r} fill={on || isBest || isWorst ? col : '#fff'} stroke={col} stroke-width={on ? 2.1 : 1.7} />
          {mark && <text x={pts[i].x} y={ty} text-anchor="middle" font-size={markFont} font-weight="700" fill={isBest ? '#e0533d' : isWorst ? '#2a9d8f' : '#b5452b'}>{mark}{isBest || isWorst ? d.cat.score : ''}</text>}
        </g>
      })}
      {labels.map((i) => <text key={i} x={xOf(i)} y={H - MB + axisFont + 2} text-anchor="middle" font-size={axisFont} fill={i === sel ? '#b5452b' : '#6a574b'} font-weight={i === sel ? 700 : 400}>{items[i].md}</text>)}
    </svg>
    <div class="menc-read" aria-live="polite">
      <b>{solarText(cur.date)}</b>　農曆{cur.lunar}{cur.wd ? `　週${cur.wd}` : ''}
      <span class="mr-score">{cur.cat.rating}・{cur.cat.score}</span>
      <span class={`elabel t-${toneKey(cur.cat.tone, cur.cat.label)}`}>{cur.cat.label}</span>
      <span class="mr-ratio">好壞比 {ev.ratio}</span>
      {ev.why ? <span class="mr-why">{ev.why}</span> : null}
    </div>
  </div>;
}
