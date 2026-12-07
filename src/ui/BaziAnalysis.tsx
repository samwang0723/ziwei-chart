import { useMemo, useState } from 'preact/hooks';
import type { BaZi } from '../lib/bazi';
import { buildBaziReport, type YearRow } from '../lib/bazi-analysis';
import { STEM_ELEMENT, BRANCH_ELEMENT, ELEMENT_CLASS } from '../lib/consts';
import { splinePath } from '../lib/spline';
import { monthChartBox } from './chartLayout';
import { useChartWidth } from './useChartSize';

const DOC = 'https://github.com/samwang0723/ziwei-chart/blob/main/docs/bazi-analysis.md';
const TONE: Record<string, 'pos' | 'mix' | 'neg'> = { 大吉: 'pos', 吉: 'pos', 中吉: 'pos', 中平: 'mix', 平: 'mix', 平中帶動: 'mix', 凶: 'neg' };
const TONE_COL = { pos: '#e0533d', neg: '#2a9d8f', mix: '#e6a700' } as const;

function Gz({ gz }: { gz: string }) {
  return <span class="ba-gz"><b class={ELEMENT_CLASS[STEM_ELEMENT[gz[0]]]}>{gz[0]}</b><b class={ELEMENT_CLASS[BRANCH_ELEMENT[gz[1]]]}>{gz[1]}</b></span>;
}

function TrendChart({ rows, sel, onSel }: { rows: YearRow[]; sel: number; onSel: (i: number) => void }) {
  const [wrapRef, width] = useChartWidth();
  const box = monthChartBox(width);
  const { W, H, ML, MR, MT, MB, PW, PH, font, axisFont, markFont, stroke, dot, dotOn, halo } = box;
  const n = rows.length;
  const xOf = (i: number) => ML + (PW * i) / Math.max(1, n - 1);
  const yOf = (s: number) => MT + PH * (1 - Math.max(0, Math.min(100, s)) / 100);
  const pts = rows.map((r, i) => ({ x: xOf(i), y: yOf(r.score) }));
  const line = splinePath(pts, (y) => Math.max(MT, Math.min(MT + PH, y)));
  const area = `${line} L${pts[n - 1].x.toFixed(1)},${(MT + PH).toFixed(1)} L${pts[0].x.toFixed(1)},${(MT + PH).toFixed(1)} Z`;
  const nowI = rows.findIndex((r) => r.isNow);
  const barW = Math.max(6, Math.min(16, PW / n / 2.4));
  const volH = (v: number) => (PH * 0.32 * Math.min(v, 45)) / 45;
  return <div class="menc ba-chart" ref={wrapRef}>
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="前後五年吉凶分走勢" style={{ fontFamily: 'Iansui, cursive, serif', width: '100%', height: `${H}px` }}>
      <defs><linearGradient id="ba-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b5452b" stop-opacity=".2" /><stop offset="1" stop-color="#b5452b" stop-opacity="0" /></linearGradient></defs>
      {[0, 25, 50, 75, 100].map((v) => <g key={v}>
        <line x1={ML} x2={W - MR} y1={yOf(v)} y2={yOf(v)} stroke={v === 50 ? '#d9c8b4' : '#eee6dc'} stroke-width="1" stroke-dasharray={v === 50 ? '4 3' : undefined} />
        <text x={ML - 5} y={yOf(v) + 3.5} text-anchor="end" font-size={font} fill="#8a776a">{v}</text>
      </g>)}
      {rows.map((r, i) => r.vol > 0 && <rect key={'v' + i} x={xOf(i) - barW / 2} y={MT + PH - volH(r.vol)} width={barW} height={volH(r.vol)} rx="2" fill="#8a776a" opacity=".18" />)}
      <path d={area} fill="url(#ba-g)" />
      <path d={line} fill="none" stroke="#b5452b" stroke-width={stroke} stroke-linecap="round" stroke-linejoin="round" />
      {nowI >= 0 && <g>
        <line x1={pts[nowI].x} x2={pts[nowI].x} y1={MT} y2={MT + PH} stroke="#b5452b" stroke-width="1" stroke-dasharray="3 3" opacity=".55" />
        <text x={pts[nowI].x} y={MT - 6} text-anchor="middle" font-size={axisFont} font-weight="700" fill="#b5452b">今</text>
      </g>}
      {rows.map((r, i) => {
        const col = TONE_COL[TONE[r.label]]; const on = i === sel;
        return <g key={r.year} onClick={() => onSel(i)} onMouseEnter={() => onSel(i)} style={{ cursor: 'pointer' }}>
          <rect x={xOf(i) - PW / n / 2} y={MT} width={PW / n} height={PH} fill="transparent" />
          {on && <circle cx={pts[i].x} cy={pts[i].y} r={halo} fill={col} opacity=".18" />}
          <circle cx={pts[i].x} cy={pts[i].y} r={on ? dotOn : dot + 0.6} fill={on ? col : '#fff'} stroke={col} stroke-width={on ? 2.1 : 1.7} />
          {on && <text x={pts[i].x} y={pts[i].y - markFont} text-anchor="middle" font-size={markFont} font-weight="700" fill={col}>{r.score}</text>}
        </g>;
      })}
      {rows.map((r, i) => <text key={'a' + i} x={xOf(i)} y={H - MB + axisFont + 2} text-anchor="middle" font-size={axisFont} fill={i === sel ? '#b5452b' : '#6a574b'} font-weight={i === sel ? 700 : 400}>{W < 480 ? `'${String(r.year).slice(2)}` : r.year}</text>)}
    </svg>
  </div>;
}

function Tags({ tags }: { tags: string[] }) {
  return tags.length ? <span class="ba-tags">{tags.map((t) => <i key={t}>{t}</i>)}</span> : <span class="ba-none">—</span>;
}

export function BaziAnalysis({ bz, nowYear }: { bz: BaZi; nowYear: number }) {
  const rep = useMemo(() => buildBaziReport(bz, nowYear), [bz, nowYear]);
  const rows = rep.years.rows;
  const [sel, setSel] = useState(() => Math.max(0, rows.findIndex((r) => r.isNow)));
  const cur = rows[Math.min(sel, rows.length - 1)];
  const [showWs, setShowWs] = useState(false);
  return <div class="card ba">
    <h3>八字命書分析</h3>
    <p class="ba-disc">{rep.disclaimer}</p>

    <section class="ba-sec">
      <h4>空亡解讀</h4>
      <p class="ba-q">問：{rep.kong.question}</p>
      <p>{rep.kong.conclusion}</p>
      <ul>{rep.kong.points.map((p) => <li key={p.h}><b>{p.h}：</b>{p.t}</li>)}</ul>
      <p class="ba-end"><b>{rep.kong.ending.split('。')[0]}。</b>{rep.kong.ending.split('。').slice(1).join('。')}</p>
    </section>

    <section class="ba-sec">
      <h4>一、命盤技法解讀</h4>
      <ul>{rep.natal.map((p) => <li key={p.h}><b>{p.h}：</b>{p.t}</li>)}</ul>
      <button type="button" class="linkish ba-ws-btn" aria-expanded={showWs} onClick={() => setShowWs(!showWs)}>{showWs ? '收起' : '看'}五行分怎麼算</button>
      {showWs && <div class="ba-ws">
        {rep.chart.derivation.map((d) => <div key={d.el}><b class={ELEMENT_CLASS[d.el]}>{d.el}</b>（{d.group}）<span class="ba-ws-n">{d.score > 0 ? '+' : ''}{d.score}</span>：{d.steps.join('；')}</div>)}
        <div class="note">日柱空亡 {rep.chart.kongWang.join('')}・年柱空亡 {rep.chart.yearKong.join('')}・調候 {rep.chart.tiaohouGan.join('')}（《窮通寶鑑》{bz.dayMaster}日{bz.pillars[1].zhi}月：{rep.chart.tiaohouAll.join('')}，取前兩個）</div>
      </div>}
    </section>

    <section class="ba-sec">
      <h4>二、分項解讀</h4>
      <ul class="ba-topics">{rep.topics.map((p) => <li key={p.h}><b>{p.h}：</b>{p.t}</li>)}</ul>
    </section>

    <section class="ba-sec">
      <h4>三、前後五年大運流年走勢（{rows[0].year}–{rows[rows.length - 1].year}）</h4>
      <p>{rep.years.intro}</p>
      {rep.dayunStructures.length ? <div class="ba-dy-list">
        {rep.dayunStructures.map((d) => <article key={d.gz + d.startYear} class={`ba-dy ${d.isCurrent ? 'now' : ''}`}>
          <h5>{d.isCurrent ? '當步' : ''}{d.gz}大運（{d.startYear}–{d.endYear}，{d.startAge}–{d.endAge}歲）</h5>
          <ul>
            <li><b>基調：</b>{d.基調}</li>
            <li><b>主題：</b>{d.主題}</li>
            <li><b>節奏參考：</b>{d.節奏參考}</li>
            <li><b>應期：</b>{d.應期}</li>
          </ul>
          <p class="note">上五年看天干、下五年看地支，只是參考刻度，不是鐵律。</p>
        </article>)}
      </div> : null}
      <TrendChart rows={rows} sel={sel} onSel={setSel} />
      <div class="menc-read ba-read" aria-live="polite">
        <b>{cur.year}</b> <Gz gz={cur.gz} />（{cur.dayunLabel}{cur.dayun}）
        <span class="mr-score">吉凶分 {cur.score}</span>
        <span class={`elabel t-${TONE[cur.label]}`}>{cur.label}</span>
        <span class="mr-ratio">變動值 {cur.vol}</span>
      </div>
      <div class="note ba-legend">線：吉凶分（0–100，60 為基準）；灰柱：變動值（沖 +30、害 +15）。點一下年份看細節。</div>
      <div class="ba-scroll">
        <table class="ba-table">
          <thead><tr><th>年份</th><th>流年</th><th>十神與喜忌</th><th>影響領域與強弱</th><th>重點趨勢</th><th>吉凶分</th><th>變動值</th><th>關鍵標籤</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={r.year} class={`${r.isNow ? 'now' : ''} ${i === sel ? 'sel' : ''}`} onClick={() => setSel(i)}>
            <td>{r.year}<div class="small">{r.age}歲</div></td>
            <td><Gz gz={r.gz} /><div class="small">{r.dayunLabel}{r.dayun}</div></td>
            <td>{r.godText}</td>
            <td>{r.areas}</td>
            <td class="ba-trend">{r.trend}</td>
            <td class={`ba-num t-${TONE[r.label]}`}>{r.score}</td>
            <td class="ba-num">{r.vol}</td>
            <td><Tags tags={r.tags} /></td>
          </tr>)}</tbody>
        </table>
      </div>
      <div class="ba-cards">{rows.map((r, i) => <div key={r.year} class={`ba-card t-${TONE[r.label]} ${r.isNow ? 'now' : ''} ${i === sel ? 'sel' : ''}`} onClick={() => setSel(i)}>
        <div class="ba-card-h">
          <b>{r.year}</b><Gz gz={r.gz} /><span class="small">{r.age}歲・{r.dayunLabel}{r.dayun}</span>
          <span class="ba-card-s"><span class={`elabel t-${TONE[r.label]}`}>{r.label}</span> {r.score}{r.vol ? <span class="small">・變動 {r.vol}</span> : null}</span>
        </div>
        <div class="ba-card-g">{r.godText}・{r.areas}</div>
        <div class="ba-card-t">{r.trend}</div>
        {r.tags.length ? <Tags tags={r.tags} /> : null}
      </div>)}</div>
    </section>

    <section class="ba-sec">
      <h4>四、核心建議與風險規避</h4>
      <ul>{rep.advice.map((p) => <li key={p.h}><b>{p.h}：</b>{p.t}</li>)}</ul>
    </section>

    <section class="ba-sec">
      <h4>五、後續可追問的問題</h4>
      <ul>{rep.questions.map((q) => <li key={q}>{q}</li>)}</ul>
    </section>
    <p class="note">吉凶分只算八字（大運 0.4＋流年 0.6，加上沖害合與調候），不影響紫微的運勢分數。<a href={DOC} target="_blank" rel="noopener">算法說明</a></p>
  </div>;
}
