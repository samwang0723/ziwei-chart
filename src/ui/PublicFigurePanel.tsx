import type { PublicFigure } from '../lib/publicFigures';
import { SHICHEN_RANGE } from '../lib/consts';

const HOURS = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
export const VALIDATION_DOC = 'https://github.com/samwang0723/ziwei-chart/blob/main/docs/validation-public-figures.md';
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

export function PublicFigurePanel({ f, hour, setHour }: { f: PublicFigure; hour: number; setHour: (t: number) => void }) {
  const b = f.birth;
  const inferred = hour === f.hourIndex;
  return <div class="card pfp">
    <div class="pfp-h"><b>範例：{f.name}</b><span class="small">{f.role}・唯讀</span></div>
    <p class="pfp-birth">{b.year}-{String(b.month).padStart(2, '0')}-{String(b.day).padStart(2, '0')}（國曆）{f.clock ? ` ${String(f.clock[0]).padStart(2, '0')}:${String(f.clock[1]).padStart(2, '0')}（當地標準時間）` : ''}・{b.place}・{f.gender}　{f.birthSources.map((u) => <a key={u} href={u} target="_blank" rel="noopener">{host(u)}</a>)}</p>
    <div class="pfp-hour">
      <span class="pfp-tag">{f.publicHour != null ? `時辰有公開來源：${HOURS[f.publicHour]}時` : f.hourBasis === 'clue' ? `時辰未公開，依本人線索推定：${HOURS[f.hourIndex]}時` : `時辰未公開，依事件推定：${HOURS[f.hourIndex]}時`}</span>
      <label>目前顯示
        <select value={hour} onChange={(e: any) => setHour(+e.target.value)} aria-label="切換時辰">
          {HOURS.map((h, t) => <option key={t} value={t}>{h}時（{SHICHEN_RANGE[t === 0 ? 0 : t].replace('~', '–')}）{t === f.hourIndex ? (f.publicHour != null ? '・公開' : '・推定') : ''}</option>)}
        </select>
      </label>
      {!inferred && <button class="linklike" onClick={() => setHour(f.hourIndex)}>{f.publicHour != null ? '回到公開時辰' : '回到推定時辰'}</button>}
    </div>
    {f.hourQuality && <p class="note">時辰來源品質：<b>{f.hourQuality.level}</b>（{f.hourQuality.kind}）{f.overseas ? '・華裔、海外出生（邊界個案）' : ''}</p>}
    {f.hourNote && <p class="note">時辰來源：{f.hourNote} {f.hourSources?.map((u, i) => <a key={u} href={u} target="_blank" rel="noopener">[{i + 1}]</a>)}</p>}
    {f.clues?.map((c) => <p key={c.source} class="note">本人線索：{c.text} <a href={c.source} target="_blank" rel="noopener">來源</a></p>)}
    <p class="note">{f.holdout ? '這位是測試組：時辰有來源，用來檢查事件定盤能不能找回真實時辰。' : '事件定盤的鑑別力很低，推定時辰不一定比其他時辰可信，可自行切換比較。'}<a href={VALIDATION_DOC} target="_blank" rel="noopener">完整驗證報告</a></p>
    <details class="pfp-ev"><summary>大事件與來源（{f.events.length} 件）</summary>
      <ul>{f.events.map((e) => <li key={e.id}>
        <span class="evd">{e.precision === 'year' ? e.date.slice(0, 4) : e.precision === 'month' ? e.date.slice(0, 7) : e.date}</span>
        <span class={`evc v-${e.polarity === 'good' ? 'good' : 'bad'}`}>{e.domain}</span>
        <span class="evn">{e.title} {e.sources.map((u, i) => <a key={u} href={u} target="_blank" rel="noopener">[{i + 1}]</a>)}</span>
      </li>)}</ul>
      {f.notes?.map((n) => <p key={n} class="note">{n}</p>)}
    </details>
  </div>;
}
