import { useMemo, useState } from 'preact/hooks';
import { energyClass, type CatResult } from '../lib/fortune';
import { splinePath } from '../lib/spline';

const W = 360, H = 160, ML = 34, MR = 34, MT = 18, MB = 22;
const PW = W - ML - MR, PH = H - MT - MB;
const TONE_COL = { pos: '#e0533d', neg: '#2a9d8f', mix: '#e6a700' } as const;

export type DayEnergy = { date: string; md: string; wd?: string; lunar: string; cat: CatResult };

/** 月初、月末，再加上大約每週一個標籤，避免貼太近。 */
export function monthAxisLabels(n: number): number[] {
  if (n <= 2) return Array.from({ length: n }, (_, i) => i);
  const out = new Set([0, n - 1]);
  for (let i = 7; i < n - 1; i += 7) {
    if (i >= 2 && i <= n - 3) out.add(i);
  }
  return [...out].sort((a, b) => a - b);
}

const xOf = (i: number, n: number) => ML + (PW * i) / Math.max(1, n - 1);
const yOf = (score: number) => MT + PH * (1 - Math.max(0, Math.min(100, score)) / 100);
const solarText = (date: string) => {
  const [y, m, d] = date.split('-');
  return `${y}年${m}月${d}日`;
};

export function MonthEnergyChart({ items, today, caption }: { items: DayEnergy[]; today?: string; caption?: string }) {
  const n = items.length;
  const scores = items.map((d) => d.cat.score);
  const best = scores.reduce((a, v, i) => (v > scores[a] ? i : a), 0);
  const worst = scores.reduce((a, v, i) => (v < scores[a] ? i : a), 0);
  const todayI = today ? items.findIndex((d) => d.date === today) : -1;
  const [sel, setSel] = useState(() => (todayI >= 0 ? todayI : best));
  const pts = useMemo(() => items.map((d, i) => ({ x: xOf(i, n), y: yOf(d.cat.score) })), [items, n]);
  const line = splinePath(pts, (y) => Math.max(MT, Math.min(MT + PH, y)));
  const area = n ? `${line} L${pts[n - 1].x.toFixed(1)},${(MT + PH).toFixed(1)} L${pts[0].x.toFixed(1)},${(MT + PH).toFixed(1)} Z` : '';
  const labels = monthAxisLabels(n);
  const cur = items[Math.max(0, Math.min(sel, n - 1))];
  if (!n || !cur) return null;
  const ev = energyClass(cur.cat.pos, cur.cat.neg, cur.cat.score, cur.cat.factors);
  return <div class="menc">
    {caption ? <div class="mode-cap">{caption}</div> : null}
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="本月每日運勢走勢" style={{ fontFamily: 'Iansui, cursive, serif' }}>
      <defs><linearGradient id="menc-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b5452b" stop-opacity=".2" /><stop offset="1" stop-color="#b5452b" stop-opacity="0" /></linearGradient></defs>
      {[0, 25, 50, 75, 100].map((v) => <g key={v}>
        <line x1={ML} x2={W - MR} y1={yOf(v)} y2={yOf(v)} stroke={v === 50 ? '#d9c8b4' : '#eee6dc'} stroke-width="1" stroke-dasharray={v === 50 ? '4 3' : undefined} />
        <text x={ML - 5} y={yOf(v) + 3.5} text-anchor="end" font-size="9.5" fill="#8a776a">{v}</text>
      </g>)}
      <path d={area} fill="url(#menc-g)" />
      <path d={line} fill="none" stroke="#b5452b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      {todayI >= 0 && <g>
        <line x1={pts[todayI].x} x2={pts[todayI].x} y1={MT} y2={MT + PH} stroke="#b5452b" stroke-width="1" stroke-dasharray="3 3" opacity=".55" />
        <text x={pts[todayI].x} y={MT - 6} text-anchor="middle" font-size="10" font-weight="700" fill="#b5452b">今</text>
      </g>}
      {items.map((d, i) => {
        const col = TONE_COL[d.cat.tone];
        const on = i === sel, isBest = i === best, isWorst = i === worst, isToday = i === todayI;
        const r = on ? 4.6 : isBest || isWorst || isToday ? 4 : 2.8;
        const mark = isBest ? '最佳' : isWorst ? '最弱' : isToday && !on ? '今' : '';
        const ty = pts[i].y + (isWorst ? 14 : -9);
        return <g key={d.date} onClick={() => setSel(i)} onMouseEnter={() => setSel(i)} style={{ cursor: 'pointer' }}>
          <rect x={pts[i].x - Math.max(5, PW / n)} y={MT} width={Math.max(10, (2 * PW) / n)} height={PH} fill="transparent" />
          {on && <circle cx={pts[i].x} cy={pts[i].y} r="8" fill={col} opacity=".18" />}
          <circle cx={pts[i].x} cy={pts[i].y} r={r} fill={on || isBest || isWorst ? col : '#fff'} stroke={col} stroke-width={on ? 2.1 : 1.7} />
          {mark && <text x={pts[i].x} y={ty} text-anchor="middle" font-size="9.5" font-weight="700" fill={isBest ? '#e0533d' : isWorst ? '#2a9d8f' : '#b5452b'}>{mark}{isBest || isWorst ? d.cat.score : ''}</text>}
        </g>
      })}
      {labels.map((i) => <text key={i} x={xOf(i, n)} y={H - 8} text-anchor="middle" font-size="10" fill={i === sel ? '#b5452b' : '#6a574b'} font-weight={i === sel ? 700 : 400}>{items[i].md}</text>)}
    </svg>
    <div class="menc-read" aria-live="polite">
      <b>{solarText(cur.date)}</b>　農曆{cur.lunar}{cur.wd ? `　週${cur.wd}` : ''}
      <span class="mr-score">{cur.cat.rating}・{cur.cat.score}</span>
      <span class={`elabel t-${cur.cat.tone}`}>{cur.cat.label}</span>
      <span class="mr-ratio">正負 {ev.ratio}</span>
      {ev.why ? <span class="mr-why">{ev.why}</span> : null}
    </div>
  </div>;
}
