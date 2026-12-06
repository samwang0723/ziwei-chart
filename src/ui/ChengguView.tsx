import { useEffect, useMemo, useState } from 'preact/hooks';
import type { BaZi } from '../lib/bazi';
import { CHENG_MAX, CHENG_MIN, METHOD_NOTES, weighBoneFromBazi, type ChengguResult, type ChengguSong } from '../lib/chenggu';

export function ChengguCard({ bz }: { bz: BaZi }) {
  const r = useMemo(() => weighBoneFromBazi(bz), [bz]);
  return <ChengguReading r={r} />;
}

export function ChengguReading({ r }: { r: ChengguResult }) {
  const defaultSide: 'male' | 'female' = r.gender === '女' ? 'female' : 'male';
  const [side, setSide] = useState<'male' | 'female'>(defaultSide);
  useEffect(() => { setSide(defaultSide); }, [defaultSide, r.lunarText, r.totalQian]);
  const song: ChengguSong = side === 'female' ? r.female : r.male;
  const pct = ((r.totalQian - CHENG_MIN) / (CHENG_MAX - CHENG_MIN)) * 100;

  return <section class="card chenggu" aria-labelledby="chenggu-title">
    <div class="chenggu-head">
      <h3 id="chenggu-title">袁天罡稱骨</h3>
      <span class="chenggu-tag">民俗簡法</span>
    </div>
    <p class="chenggu-lunar">{r.lunarText}{r.leapNote ? `・${r.leapNote}` : ''}</p>
    <div class="chenggu-hero">
      <div class="chenggu-total">{r.totalText}</div>
      <div class="chenggu-subtitle">{song.title}</div>
    </div>
    <div class="chenggu-scale" role="img" aria-label={`骨重 ${r.totalText}，介於二兩一錢與七兩一錢之間`}>
      <span class="chenggu-scale-l">二兩一</span>
      <div class="chenggu-scale-track">
        <i class="chenggu-scale-mark" style={{ left: `${pct}%` }} />
      </div>
      <span class="chenggu-scale-l">七兩一</span>
    </div>
    <div class="chenggu-parts">
      {r.parts.map((p) => <div class="chenggu-part" key={p.label}>
        <div class="chenggu-part-l">{p.label}</div>
        <div class="chenggu-part-k">{p.key}</div>
        <div class="chenggu-part-w">{p.text}</div>
      </div>)}
    </div>
    <div class="seg chenggu-seg" role="group" aria-label="稱骨歌版本">
      <button type="button" class={side === 'male' ? 'on' : ''} onClick={() => setSide('male')}>通行稱骨歌</button>
      <button type="button" class={side === 'female' ? 'on' : ''} onClick={() => setSide('female')}>女命異本</button>
    </div>
    <p class="chenggu-seg-note">{side === 'female' ? '女命歌是後世民間異本，各本字句差異較大，下面是整理過的通行字句。' : r.gender === '女' ? '這是較早流傳、通常不分男女的稱骨歌，可與女命異本對照。' : '男女用同一張骨重表。女命另有後世異本，可切過去看。'}</p>
    <section class="chenggu-poem-block">
      <h4>原歌</h4>
      <blockquote class="chenggu-poem">
        {song.poem.map((line, i) => <p key={i}>{line}{i % 2 === 0 ? '，' : '。'}</p>)}
      </blockquote>
    </section>
    <section class="chenggu-plain">
      <h4>白話</h4>
      <p>{song.vernacular}</p>
    </section>
    <section class="chenggu-plain">
      <h4>解讀</h4>
      <p>{song.reading}</p>
    </section>
    <p class="note chenggu-caution">稱骨只把出生年、月、日、時換成四個固定數字，是比紫微斗數、八字細盤粗得多的民間簡法，只能當民俗參考，不能取代上面的分析。</p>
    <details class="chenggu-method">
      <summary>計算方法與資料來源</summary>
      <ul>{METHOD_NOTES.map((n, i) => <li key={i}>{n}</li>)}</ul>
    </details>
  </section>;
}
