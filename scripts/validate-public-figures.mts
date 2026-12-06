/**
 * 產生 docs/validation-public-figures.md 與 src/kb/validationSummary.json。
 * 執行：npx tsx scripts/validate-public-figures.mts
 * 只量測、不調參；亂數種子固定，可重現。
 */
import { writeFileSync } from 'node:fs';
import { PUBLIC_FIGURES } from '../src/lib/publicFigures';
import { validateFigure, pooledBazi, HOURS, type FigureValidation } from '../src/lib/validation';

const N = 1000;
const vs = PUBLIC_FIGURES.map((f) => validateFigure(f, { nPerm: N }));
const pooled = pooledBazi(vs, N);
const pct = (x: number) => `${Math.round(x * 100)}%`;
const f1 = (x: number) => (x >= 0 ? '+' : '') + x.toFixed(1);
const pol = (p: string) => (p === 'good' ? '好' : '壞');
const verdict = (v: FigureValidation) => (v.pGap < 0.05 && v.pBest < 0.05 ? '明顯勝出' : v.pBest < 0.1 ? '略有傾向' : '分不出來（平）');

const L: string[] = [];
L.push('# 算法驗證：公眾人物大事件');
L.push('');
L.push(`> 由 \`scripts/validate-public-figures.mts\` 產生，打亂次數 ${N}，亂數種子固定。這一輪只量測，沒有為了這些事件去調整算法。`);
L.push('');
L.push('## 結論');
L.push('');
L.push('- **時辰定盤沒有鑑別力。** 三位都有一個分數最高的時辰，但把事件年份打亂後，最高時辰也常常拿到一樣高的分數。p 值在 0.2–0.5 之間，代表這只是 12 選 1 的運氣，不能當作定盤結果。');
L.push(`- **八字側命中率沒有贏過隨機。** 三人合計 ${pooled.n} 件事，命中 ${pct(pooled.hit)}；打亂年份的基準是 ${pct(pooled.nullPermMean)}，隨機年份的基準是 ${pct(pooled.nullRandomMean)}（p≈${pooled.pPerm.toFixed(2)}／${pooled.pRandom.toFixed(2)}）。`);
L.push('- **沈伯洋自述的命盤線索，和事件定盤指向不同時辰。** 他 2019 年說「命宮是七殺，三十五歲以後是破軍」；12 個時辰裡只有寅時是命宮七殺、身宮破軍。事件定盤卻把寅時排在最後一名。');
L.push('- 網站上顯示的時辰是事件定盤的最高分時辰，並標明「依事件推定」。依上面的結果，它不比其他時辰可信，使用者可以自己切換。');
L.push('');
L.push('## 方法');
L.push('');
L.push('- 每件事依日期換算成農曆年（與運勢頁「年運」相同；1–2 月初的事件可能落在前一年，例如 2024-01-13 屬癸卯年），再查該年對應類別的分數：工作→工作、財運→財運、愛情婚姻→愛情、健康→健康、家庭與名聲官非→總運。');
L.push('- 好事分數高於 50、壞事分數低於 50，算命中。「有號差」是好事取（分數−50）、壞事取（50−分數）後的平均，越大越吻合。');
L.push('- **(a) 時辰定盤：** 12 個時辰各排一張盤，用綜合分的有號差排名。再把事件年份在事件之間打亂 1000 次，每次都重新取 12 個時辰中的最高分，算出「最高分這麼高」的機率 p(最佳) 與「領先第二名這麼多」的機率 p(差距)。另外也列出站內「定盤」頁原本的四化／宮位計分（0–10 分）排名，作為第二種方法。');
L.push('- **(b) 八字側：** 八字的年月日柱不受時辰影響，但本站的旺衰與喜忌會參考時柱，所以取 12 個時辰八字分的平均。基準一是把事件年份在事件之間打亂，基準二是從出生後到 2026 年隨機抽年份，各 1000 次。p 是基準命中率大於等於實際命中率的比例。');
L.push('- 月層級：有月份或日期的事件，另外用推定時辰查該農曆月的分數，只當參考。');
L.push('');
L.push('## 總表');
L.push('');
L.push('| 人物 | 事件數 | 推定時辰（第二名） | 有號差領先 | z | p(最佳) | p(差距) | 判定 | 定盤頁方法第一名 | 八字命中 | 打亂基準 | 隨機基準 | p(打亂／隨機) |');
L.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const v of vs) {
  L.push(`| ${v.f.name} | ${v.f.events.length} | ${HOURS[v.best]}時（${HOURS[v.second]}時） | ${v.gap.toFixed(2)} | ${v.z.toFixed(2)} | ${v.pBest.toFixed(2)} | ${v.pGap.toFixed(2)} | ${verdict(v)} | ${HOURS[v.rectRanking[0]]}時 | ${pct(v.bazi.avgHit)} | ${pct(v.bazi.nullPermMean)} | ${pct(v.bazi.nullRandomMean)} | ${v.bazi.pPerm.toFixed(2)}／${v.bazi.pRandom.toFixed(2)} |`);
}
L.push(`| 合計 | ${pooled.n} | | | | | | | | ${pct(pooled.hit)} | ${pct(pooled.nullPermMean)} | ${pct(pooled.nullRandomMean)} | ${pooled.pPerm.toFixed(2)}／${pooled.pRandom.toFixed(2)} |`);
L.push('');

for (const v of vs) {
  const f = v.f;
  L.push(`## ${f.name}（${f.role}）`);
  L.push('');
  L.push(`- 出生：${f.birth.year}-${String(f.birth.month).padStart(2, '0')}-${String(f.birth.day).padStart(2, '0')}（國曆），${f.birth.place}，${f.gender}。來源：${f.birthSources.map((u) => `<${u}>`).join('、')}`);
  L.push('- 出生時辰：沒有公開資料。');
  for (const n of f.notes ?? []) L.push(`- 備註：${n}`);
  for (const c of f.clues ?? []) L.push(`- 本人線索：${c.text} 來源：<${c.source}>`);
  if (v.clueHours) L.push(`- 符合「命宮七殺、35 歲後破軍」的時辰：${v.clueHours.length ? v.clueHours.map((t) => HOURS[t] + '時').join('、') : '無'}；事件定盤中排名第 ${v.clueHours.length ? v.ranking.indexOf(v.clueHours[0]) + 1 : '-'} 名。`);
  L.push('');
  L.push('### 12 個時辰');
  L.push('');
  L.push('| 時辰 | 命宮 | 主星 | 綜合有號差 | 綜合命中 | 紫微命中 | 八字命中 | 定盤頁平均分 |');
  L.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const t of v.ranking) {
    const h = v.hours[t];
    L.push(`| ${h.label}${t === v.best ? ' ★' : ''} | ${h.ming} | ${h.mingStars} | ${f1(h.margin.combined)} | ${pct(h.hit.combined)} | ${pct(h.hit.ziwei)} | ${pct(h.hit.bazi)} | ${h.rectify.toFixed(2)} |`);
  }
  L.push('');
  L.push(`### 事件（推定時辰 ${HOURS[v.best]}時的分數；八字欄為 12 時辰平均）`);
  L.push('');
  L.push('| 日期 | 農曆年 | 類別 | 好壞 | 事件 | 綜合 | 紫微 | 八字（範圍） | 八字命中 | 來源 |');
  L.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  const hb = v.hours[v.best];
  hb.rows.forEach((x, i) => {
    const b = v.bazi.rows[i];
    const d = x.e.precision === 'year' ? x.e.date.slice(0, 4) : x.e.precision === 'month' ? x.e.date.slice(0, 7) : x.e.date;
    L.push(`| ${d} | ${x.year} | ${x.e.domain}→${x.cat} | ${pol(x.e.polarity)} | ${x.e.title} | ${x.s.combined}${(x.e.polarity === 'good') === (x.s.combined > 50) ? ' ✓' : ' ✗'} | ${x.s.ziwei} | ${b.avg}（${b.min}–${b.max}） | ${b.hit ? '✓' : '✗'} | ${x.e.sources.map((u, k) => `[${k + 1}](${u})`).join(' ')} |`);
  });
  L.push('');
  L.push(`月層級（${v.bestMonth?.n} 件有月份的事件）：綜合命中 ${pct(v.bestMonth?.hit ?? 0)}。`);
  L.push('');
}

L.push('## 值得注意的命中與落空');
L.push('');
L.push('（由上表整理，數字可在表中核對。）');
L.push('');
const byId = (pid: string, eid: string) => { const v = vs.find((x) => x.f.id === pid)!; const i = v.f.events.findIndex((e) => e.id === eid); return { v, x: v.hours[v.best].rows[i], b: v.bazi.rows[i] }; };
const say = (pid: string, eid: string, label: string, extra = '') => { const { x, b } = byId(pid, eid); return `${label}：綜合 ${x.s.combined}、紫微 ${x.s.ziwei}、八字 ${b.avg}${extra}`; };
L.push('**命中**');
L.push('');
L.push(`- ${say('pf-huang', 'jh-2008', '黃仁勳 2008 GPU 瑕疵提列損失（財運）', '，三邊都判低。')}`);
L.push(`- ${say('pf-huang', 'jh-2007', '黃仁勳 CUDA 發表（2007-02-16，仍屬丙戌年，工作）', '，八字給到接近滿分。')}`);
L.push(`- ${say('pf-lai', 'lai-2010', '賴清德 2010 當選臺南市長（工作）')}；${say('pf-lai', 'lai-2014', '2014 連任')}。`);
L.push(`- ${say('pf-lai', 'lai-1960', '賴清德 1960-01 父親過世（總運）', '。紫微判很低，八字反而判高，靠紫微才算命中。')}`);
L.push('');
L.push('**落空**');
L.push('');
L.push(`- 黃仁勳 AI 熱潮三年（財運）：${['jh-2023', 'jh-2024', 'jh-2025'].map((id) => { const { x, b } = byId('pf-huang', id); return `${x.year} 年綜合 ${x.s.combined}（紫微 ${x.s.ziwei}、八字 ${b.avg}）`; }).join('；')}。市值破兆的 2023 年綜合分反而低於 50，紫微財帛只有 ${byId('pf-huang', 'jh-2023').x.s.ziwei}。`);
L.push(`- ${say('pf-lai', 'lai-2024', '賴清德當選總統（2024-01-13，屬癸卯年，工作）', '。三邊都低，是明顯落空。')}`);
L.push(`- ${say('pf-lai', 'lai-2018', '賴清德 2018 九合一慘敗、請辭閣揆（工作）', '，紫微判很高（八字低於 50，算命中）。')}`);
L.push(`- ${say('pf-shen', 'sh-2024b', '沈伯洋 2024 國會衝突腦震盪（健康）', '。八字健康分在 12 個時辰都將近 90。')}`);
L.push(`- 沈伯洋 2024–2025 被制裁、收恐嚇信、遭立案偵查（總運）：八字 ${byId('pf-shen', 'sh-2024c').b.avg}、${byId('pf-shen', 'sh-2025a').b.avg}，都在 50 以上。`);
L.push(`- ${say('pf-huang', 'jh-2022', '黃仁勳 2022 SEC 罰款（總運）')}。`);
L.push('');
L.push('## 待查的可能問題（這一輪沒有修）');
L.push('');
L.push('- **沈伯洋的八字側是反向的。** 15 件命中 3 件，比隨機還低（p≈0.99）。2024–2025 年制裁、恐嚇、立案偵查都落在八字總運 56–90 分。引擎把他判為中和偏弱到身弱（依時辰），喜土金，庚戌大運（2022–2031）因此整段加分。外部兩個網站對他的身強身弱也互相矛盾。午月辛金的旺衰與調候判斷值得檢查，但要用更多命例，不能只為這 15 件事改。');
L.push('- **1–2 月初的事件算在前一個農曆年。** 這跟紫微流年與八字立春換年的定義一致，不是程式錯誤，但會讓選舉這類一月的事件落在前一年的分數上（賴清德 2024-01-13 當選總統 → 癸卯年工作分 34）。是否改用事件月份所屬的流月，或讓「年運」以立春切換，值得討論。');
L.push('- **同一年的好壞事件無法用年分數區分。** 例如黃仁勳 2026 年 11 月辭職又復職、賴清德 2019 年初選落敗與年底選上副總統（同屬己亥年）。這是年層級驗證的先天限制。');
L.push('- **站內定盤頁的計分和年分數方法，排出的第一名都不同。** 兩種方法各說各話，本身就是鑑別力不足的訊號。');
L.push('');
L.push('## 限制');
L.push('');
L.push('- 每人只有 15 件事，而且是公開報導挑得出來的大事，政治人物偏向選舉勝敗，有選擇偏差。');
L.push('- 「好／壞」由本站依常識判定，例如被制裁對政治聲望未必全是壞事。');
L.push('- 生日以維基百科為準；若戶籍登記與實際生日不同，所有結論都會受影響。');

writeFileSync('docs/validation-public-figures.md', L.join('\n') + '\n');
const summary = {
  generated: new Date().toISOString().slice(0, 10), nPerm: N,
  people: vs.map((v) => ({
    id: v.f.id, name: v.f.name, events: v.f.events.length,
    best: HOURS[v.best], second: HOURS[v.second], gap: +v.gap.toFixed(2), z: +v.z.toFixed(2), pBest: v.pBest, pGap: v.pGap,
    rectBest: HOURS[v.rectRanking[0]], bestCombinedHit: +v.hours[v.best].hit.combined.toFixed(2),
    baziHit: +v.bazi.avgHit.toFixed(2), baziPerm: +v.bazi.nullPermMean.toFixed(2), baziRandom: +v.bazi.nullRandomMean.toFixed(2), pPerm: v.bazi.pPerm, pRandom: v.bazi.pRandom,
    clueHours: v.clueHours?.map((t) => HOURS[t]), clueRank: v.clueHours?.length ? v.ranking.indexOf(v.clueHours[0]) + 1 : undefined,
  })),
  pooled: { n: pooled.n, hit: +pooled.hit.toFixed(2), perm: +pooled.nullPermMean.toFixed(2), random: +pooled.nullRandomMean.toFixed(2), pPerm: pooled.pPerm, pRandom: pooled.pRandom },
};
writeFileSync('src/kb/validationSummary.json', JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 2));
