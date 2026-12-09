import { splinePath } from '../lib/spline';
import { trendChartBox } from './chartLayout';
import { useChartWidth } from './useChartSize';

export type ScorePoint = { id: string; label: string; score: number; rating?: string };

const COL_HI = '#e0533d';
const COL_LO = '#2a9d8f';
const COL_LN = '#b5452b';

export function ScoreLineChart({
  points, currentId, highIds, lowIds, onSelect, xLabel, ariaLabel, uid = 'sc',
}: {
  points: ScorePoint[];
  currentId?: string;
  highIds?: Iterable<string>;
  lowIds?: Iterable<string>;
  onSelect?: (id: string) => void;
  xLabel?: string;
  ariaLabel?: string;
  uid?: string;
}) {
  const [wrapRef, width] = useChartWidth();
  const box = trendChartBox(width);
  const { W, H, ML, MR, MT, MB, PW, PH, font, axisFont, markFont, stroke, dot, dotOn, halo } = box;
  const n = Math.max(1, points.length);
  const xOf = (i: number) => ML + (n === 1 ? PW / 2 : (PW * i) / (n - 1));
  const yOf = (v: number) => MT + PH * (1 - Math.max(0, Math.min(100, v)) / 100);
  const hi = new Set(highIds ?? []);
  const lo = new Set(lowIds ?? []);
  const pts = points.map((p, i) => ({ x: xOf(i), y: yOf(p.score) }));
  const line = pts.length ? splinePath(pts, (y) => Math.max(MT, Math.min(MT + PH, y))) : '';
  const area = pts.length ? `${line} L${pts[pts.length - 1].x.toFixed(1)},${(MT + PH).toFixed(1)} L${pts[0].x.toFixed(1)},${(MT + PH).toFixed(1)} Z` : '';
  const yTicks = [0, 20, 40, 60, 80, 100];
  const compact = W < 520 && n >= 10;
  return <div class="score-chart" ref={wrapRef}>
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={ariaLabel ?? points.map((p) => `${p.label} ${p.score}`).join('，')}
      style={{ fontFamily: 'Iansui, cursive, serif', width: '100%', height: `${H}px` }}>
      <defs>
        <linearGradient id={`sg-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#b5452b" stop-opacity=".22" />
          <stop offset="1" stop-color="#b5452b" stop-opacity="0" />
        </linearGradient>
      </defs>
      {yTicks.map((v) => <g key={v}>
        <line x1={ML} x2={W - MR} y1={yOf(v)} y2={yOf(v)}
          stroke={v === 60 ? '#c9b29a' : '#eee6dc'} stroke-width={v === 60 ? 1.4 : 1}
          stroke-dasharray={v === 60 ? '5 4' : undefined} />
        <text x={ML - 6} y={yOf(v) + 3.5} text-anchor="end" font-size={font} fill={v === 60 ? '#8a776a' : '#a89486'}>{v}</text>
      </g>)}
      {area && <path d={area} fill={`url(#sg-${uid})`} />}
      {line && <path d={line} fill="none" stroke={COL_LN} stroke-width={stroke} stroke-linecap="round" stroke-linejoin="round" />}
      {points.map((p, i) => {
        const isHi = hi.has(p.id), isLo = lo.has(p.id), isCur = currentId != null && p.id === currentId;
        const col = isHi ? COL_HI : isLo ? COL_LO : COL_LN;
        const below = (isLo && !isHi) || pts[i].y < MT + markFont + 6;
        let ty = pts[i].y + (below ? markFont + 5 : -(markFont - 1));
        if (ty < MT + 8) ty = pts[i].y + markFont + 5;
        if (ty > MT + PH - 2) ty = pts[i].y - (markFont - 1);
        const lab = String(p.score);
        const xLab = compact && /^\d{4}$/.test(p.label) ? p.label.slice(2) : p.label;
        return <g key={p.id} onClick={() => onSelect?.(p.id)} style={{ cursor: onSelect ? 'pointer' : 'default' }}>
          <circle cx={pts[i].x} cy={pts[i].y} r="14" fill="transparent" />
          {isCur && <circle cx={pts[i].x} cy={pts[i].y} r={halo + 2} fill="none" stroke={col} stroke-width="1.6" stroke-dasharray="2.5 2" />}
          <circle cx={pts[i].x} cy={pts[i].y} r={halo} fill={col} opacity={isCur || isHi || isLo ? '.18' : '0'} />
          <circle cx={pts[i].x} cy={pts[i].y} r={isCur || isHi || isLo ? dotOn : dot} fill={isHi || isLo || isCur ? col : '#fff'} stroke={col} stroke-width="2" />
          {(isHi || isLo || isCur) && <text x={pts[i].x} y={ty} text-anchor="middle" font-size={markFont} font-weight="700" fill={col}>{lab}</text>}
          <text x={pts[i].x} y={H - MB + axisFont + 5} text-anchor="middle" font-size={axisFont}
            fill={isCur ? COL_LN : '#6a574b'} font-weight={isCur ? 700 : 400}>{xLab}</text>
          {isCur && <text x={pts[i].x} y={H - 4} text-anchor="middle" font-size={font} fill={COL_LN} font-weight="700">今</text>}
        </g>;
      })}
      {xLabel && !points.some((p) => p.id === currentId) && <text x={ML} y={H - 4} font-size={font} fill="#8a776a">{xLabel}</text>}
    </svg>
    <div class="score-legend">
      <span><i style={{ background: COL_HI }} />較旺</span>
      <span><i style={{ background: COL_LO }} />較弱</span>
      <span>虛線 60 分為平</span>
      {currentId != null && points.some((p) => p.id === currentId) && <span>虛圓為當前</span>}
    </div>
  </div>;
}
