import { useState } from 'preact/hooks';
import type { LifeContext } from '../lib/life';
import { HEALTH_DISCLAIMER } from '../lib/life';
import { FAMILY_NOTE } from '../lib/fortune';
import type { CatTrend, MonthPoint } from '../lib/trend';
import { TREND_DISCLAIMER } from '../lib/trend';
import { splinePath } from '../lib/spline';
import { trendChartBox } from './chartLayout';
import { useChartWidth } from './useChartSize';
import { toTrendBullets, relativeNote, type TrendBullet } from '../lib/trendBullets';
import { GlossText } from './Gloss';

/** 條列：每個格局／星曜依據一條，附自己的說明；同一依據的建議接在同一條後面 */
function BulletList({ items, cls }: { items: TrendBullet[]; cls?: string }) {
  if (!items.length) return null;
  return <ul class={`tb-list${cls ? ' ' + cls : ''}`}>{items.map((b, i) => <li key={i}>
    {b.label && <b class="tb-k">{b.label}</b>}{b.label ? '：' : ''}<GlossText text={b.text} />
    {b.tips.map((t, j) => <span key={j} class="tb-tip">{/^建議/.test(t) ? null : <span class="tb-tip-k">建議</span>}<GlossText text={t} /></span>)}
  </li>)}</ul>;
}

export function TrendChart({ t, uid }: { t: CatTrend; uid: string }) {
  const [wrapRef, width] = useChartWidth();
  const box = trendChartBox(width);
  const { W, H, ML, MR, MT, MB, PW, PH, font, axisFont, markFont, stroke, dot, dotOn, halo } = box;
  const xOf = (i: number) => ML + (PW * i) / 11;
  const yOf = (v: number) => MT + PH * (1 - Math.max(0, Math.min(12, v)) / 12);
  const bestSet = new Set(t.best.map((b) => b.m)), worstSet = new Set(t.worst.map((b) => b.m));
  const [sel, setSel] = useState<number>(t.best[0]?.m ?? 1);
  const pts = t.points.map((p, i) => ({ x: xOf(i), y: yOf(p.v) }));
  const line = splinePath(pts, (y) => Math.max(MT, Math.min(MT + PH, y)));
  const area = `${line} L${pts[11].x.toFixed(1)},${(MT + PH).toFixed(1)} L${pts[0].x.toFixed(1)},${(MT + PH).toFixed(1)} Z`;
  const cur = t.points.find((p) => p.m === sel) as MonthPoint;
  return <div class="trend-chart" ref={wrapRef}>
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${t.title}：${t.points.map((p) => `${p.label}${p.v}`).join('，')}`} style={{ fontFamily: 'Iansui, cursive, serif', width: '100%', height: `${H}px` }}>
      <defs><linearGradient id={`g-${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b5452b" stop-opacity=".22" /><stop offset="1" stop-color="#b5452b" stop-opacity="0" /></linearGradient></defs>
      {[0, 2, 4, 6, 8, 10, 12].map((v) => <g key={v}>
        <line x1={ML} x2={W - MR} y1={yOf(v)} y2={yOf(v)} stroke={v === 6 ? '#d9c8b4' : '#eee6dc'} stroke-width="1" stroke-dasharray={v === 6 ? '4 3' : undefined} />
        <text x={ML - 6} y={yOf(v) + 3.5} text-anchor="end" font-size={font} fill="#8a776a">{v}</text>
      </g>)}
      <path d={area} fill={`url(#g-${uid})`} />
      <path d={line} fill="none" stroke="#b5452b" stroke-width={stroke} stroke-linecap="round" stroke-linejoin="round" />
      {t.points.map((p, i) => {
        const isBest = bestSet.has(p.m), isWorst = worstSet.has(p.m), on = p.m === sel;
        const col = isBest ? '#e0533d' : isWorst ? '#2a9d8f' : '#b5452b';
        const lab = p.v.toFixed(1);
        const ty = yOf(p.v) + (isWorst ? markFont + 5 : -(markFont - 1));
        return <g key={p.m} onClick={() => setSel(p.m)} style={{ cursor: 'pointer' }}>
          <circle cx={pts[i].x} cy={pts[i].y} r="13" fill="transparent" />
          {on && <circle cx={pts[i].x} cy={pts[i].y} r={halo} fill={col} opacity=".18" />}
          <circle cx={pts[i].x} cy={pts[i].y} r={on ? dotOn : dot} fill={isBest || isWorst ? col : '#fff'} stroke={col} stroke-width="2" />
          {(isBest || isWorst || on) && <text x={pts[i].x} y={ty} text-anchor="middle" font-size={markFont} font-weight="700" fill={col}>{lab}</text>}
          <text x={pts[i].x} y={H - MB + axisFont + 5} text-anchor="middle" font-size={axisFont} fill={on ? '#b5452b' : '#6a574b'} font-weight={on ? 700 : 400}>{p.label}</text>
        </g>;
      })}
      <text x={ML} y={H - 4} font-size={font} fill="#8a776a">農曆月份</text>
    </svg>
    <div class="trend-legend"><span><i style={{ background: '#e0533d' }} />最順的月份</span><span><i style={{ background: '#2a9d8f' }} />最弱的月份</span><span>縱軸 0–12（6 為中間）</span></div>
    <div class="trend-read" aria-live="polite"><b>農曆{cur.label}</b>・{cur.gz}月 <span class="tr-score">{cur.v.toFixed(1)}<small> / 12</small></span> <span class="tr-rate">{cur.rating}</span><br /><small>{cur.range.text}</small></div>
  </div>;
}

function Period({ title, cls, items }: { title: string; cls: string; items: CatTrend['best'] }) {
  return <div class={`period ${cls}`}><h5>◎{title}</h5>{items.map((n) => {
    const rel = relativeNote(n.text);
    return <div key={n.m} class="period-item">
      <p class="period-head"><b>{n.head.split("（")[0]}</b><wbr /><span class="period-range">{n.head.includes("（") ? "（" + n.head.split("（").slice(1).join("（") : ""}</span>{rel && <small class="period-rel">{rel}</small>}</p>
      <BulletList items={toTrendBullets(n.text)} />
    </div>;
  })}</div>;
}

function LoveSplit({ love, side, marriage }: { love: NonNullable<CatTrend['love']>; side: 'best' | 'worst'; marriage?: string }) {
  const block = love[side];
  if (marriage === '已婚' || marriage === '交往中') {
    const title = marriage === '已婚' ? '與配偶的相處' : '與交往對象的相處';
    return <div class="love-split one"><div><h6>{title}</h6><p>{block.partner}</p></div></div>;
  }
  if (marriage === '單身' || marriage === '離婚/喪偶') {
    const title = marriage === '離婚/喪偶' ? '感情與自我整理' : '沒有另一半';
    return <div class="love-split one"><div><h6>{title}</h6><p>{block.single}</p></div></div>;
  }
  return <div class="love-split">
    <div><h6>有另一半</h6><p>{block.partner}</p></div>
    <div><h6>沒有另一半</h6><p>{block.single}</p></div>
  </div>;
}

export function TrendCard({ t, idx, life }: { t: CatTrend; idx: number; life?: LifeContext }) {
  const shortHead = t.short ?? ({ 總運: '自身', 工作: '事業', 財運: '財運', 愛情: '感情', 健康: '健康', 家庭: '家庭' } as Record<string, string>)[t.key];
  const tone = t.energy.dir === '正能量' ? 'pos' : t.energy.dir === '負能量' ? 'neg' : 'mix';
  return <section class="trend-card" id={`trend-${t.key}`}>
    <h3 class="trend-title">{t.title}</h3>
    <div class={`energy-head ${tone}`}>{shortHead}：{t.energy.head}</div>
    <TrendChart t={t} uid={`${idx}`} />
    {t.leapNote && <p class="trend-flat">{t.leapNote}</p>}
    <h4 class="trend-sub">強弱時期說明</h4>
    {t.flat && <p class="trend-flat">這一項全年起伏不大，下列只是「相對」比較順或比較吃力的月份，不必過度解讀。</p>}
    <Period title="最佳時期" cls="best" items={t.best} />
    {t.love && <LoveSplit love={t.love} side="best" marriage={life?.marriage} />}
    <Period title="最差時期" cls="worst" items={t.worst} />
    {t.love && <LoveSplit love={t.love} side="worst" marriage={life?.marriage} />}
    {t.key === '健康' && <p class="note health-note">{HEALTH_DISCLAIMER}</p>}
    {t.key === '家庭' && <p class="note health-note">{FAMILY_NOTE}</p>}
    <h4 class="trend-sub">{shortHead}運勢摘要</h4>
    <div class={`energy-head small ${tone}`}>{shortHead}：{t.energy.head}</div>
    <div class="sum-list">
      <div><h6>我的運勢</h6><BulletList items={toTrendBullets(t.summary.fortune)} /></div>
      <div><h6>困擾點</h6><BulletList items={toTrendBullets(t.summary.trouble)} /></div>
      <div class="do"><h6>最適合做</h6><BulletList items={toTrendBullets(t.summary.doGood, { splitSemicolon: true })} /></div>
      <div class="dont"><h6>不適合做</h6><BulletList items={toTrendBullets(t.summary.avoid, { splitSemicolon: true })} /></div>
    </div>
    <details class="basis"><summary>命理依據</summary>
      <p class="note">分數來自「運勢」頁同一套三合派紫微規則：每個農曆月以流月天干四化落入相關宮位、流曜計分，換算成 0–12 的走勢（分數 ÷ 100 × 12）。月份範圍是農曆月的公曆起訖；八字月柱以節氣為界，另列於下表。</p>
      <div class="trend-table-wrap"><table class="trend-table"><thead><tr><th>農曆月</th><th>公曆範圍</th><th>八字月柱（節氣）</th><th>分數</th></tr></thead><tbody>
        {t.points.map((p) => <tr key={p.m}><td>{p.label}</td><td>{p.range.start.m}/{p.range.start.d}–{p.range.end.m}/{p.range.end.d}</td><td>{p.jieqi}</td><td>{p.v.toFixed(1)}（{p.score}）</td></tr>)}
      </tbody></table></div>
      <p class="note">全年主要因素（正分＝加分、負分＝減分）：</p>
      {t.yearFactors.slice(0, 10).map((f, i) => <div key={i} class="factor"><div class="f-row"><span class={f.value > 0 ? 'fv pos' : 'fv neg'}>{f.value > 0 ? '+' : ''}{f.value.toFixed(1)}</span><span>{f.label}</span></div><div class="f-why">{f.why}</div></div>)}
    </details>
  </section>;
}

export function TrendSection({ trends, life, caption }: { trends: CatTrend[]; life?: LifeContext; caption?: string }) {
  return <div class="trends">
    {caption ? <p class="mode-cap">{caption}</p> : null}
    <div class="trend-nav noprint">{trends.map((t) => <button key={t.key} onClick={() => document.getElementById(`trend-${t.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>{t.short ?? ({ 總運: '自身', 工作: '事業', 財運: '財運', 愛情: '感情', 健康: '健康', 家庭: '家庭' } as any)[t.key]}</button>)}</div>
    {trends.map((t, i) => <TrendCard key={t.key} t={t} idx={i} life={life} />)}
    <p class="note trend-disclaimer">{TREND_DISCLAIMER}</p>
  </div>;
}
