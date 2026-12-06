/**
 * 由 docs/validation-runs/ 的 before.json、after.json（原 3 人）與 chinese-holdout.json（華人測試組）
 * 產生 docs/validation-public-figures.md 與 src/kb/validationSummary.json。
 * 先跑：npx tsx scripts/validate-after.mts（原 3 人）、npx tsx scripts/validate-chinese.mts（華人測試組）
 * 再跑：npx tsx scripts/validate-public-figures.mts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { PUBLIC_FIGURES } from '../src/lib/publicFigures';
import { HOLDOUT_FIGURES } from '../src/lib/holdoutFigures';
const B = JSON.parse(readFileSync('docs/validation-runs/before.json', 'utf8'));
const A = JSON.parse(readFileSync('docs/validation-runs/after.json', 'utf8'));
const C = JSON.parse(readFileSync('docs/validation-runs/chinese-holdout.json', 'utf8'));
const pct = (x: number | null) => (x == null ? '—' : `${Math.round(x * 100)}%`);
const p2 = (x: number) => x.toFixed(2);
const p3 = (x: number) => (x < 0.005 ? '<0.01' : x.toFixed(2));
const fisher = (ps: number[]) => { const chi = -2 * ps.reduce((a, p) => a + Math.log(Math.max(p, 0.001)), 0); let s = 0, t = 1; const h = chi / 2; for (let i = 0; i < ps.length; i++) { if (i) t *= h / i; s += t; } return Math.min(1, Math.exp(-h) * s); };
const allF = [...PUBLIC_FIGURES, ...HOLDOUT_FIGURES];
const fig = (id: string) => allF.find((f) => f.id === id)!;
const G = C.pooled as Record<string, any>;
const all = G['全部'];
const L: string[] = [];
const P = (s = '') => L.push(s);
const row = (g: string) => { const x = G[g]; return `| ${g} | ${x.people.length}（${x.people.join('、')}） | ${x.bazi.n} | ${pct(x.bazi.hit)} / ${pct(x.bazi.perm)} / ${p3(x.bazi.pFisher)} | ${pct(x.comb.hit)} / ${pct(x.comb.perm)} / ${p3(x.comb.pFisher)} | ${x.rank.meanRank.toFixed(1)}（前三 ${x.rank.top3}/${x.people.length}）/ ${p2(x.rank.p)} |`; };
P('# 算法驗證：公眾人物大事件（第三版：只用華人測試組）');
P();
P(`> 由 \`scripts/validate-public-figures.mts\` 從 \`docs/validation-runs/\` 產生。打亂次數 ${C.nPerm}，亂數種子固定。引擎凍結在 commit 0c90e74（本版沒有改任何算法或權重）；華人測試組資料先凍結提交（commit ${C.frozenDataCommit}），之後才跑驗證。前兩版報告見 git 歷史（fbe0c99、0c90e74）。`);
P();
P('## 為什麼改成華人測試組');
P();
P('Sam 的要求是「不要測外國人，不準，只用中國人」。上一版的歐巴馬、川普、賈伯斯、查爾斯三世已從網站、驗證資料與文件移除。保留李小龍（華人、生於舊金山）當邊界個案；另外新增的張德培、關穎珊也是美國出生的華裔，同樣列為「邊界個案」，結果一律另列「不含海外出生華裔」。');
P();
P('**現代華人的出生時辰很難找到可靠來源。** 掃過 Astro-Databank／Astrotheme 與中文資料後，周杰倫、王菲、周星馳、張學友、梅艷芳、習近平、蔡英文、李嘉誠等多半只有生日、沒有時辰（Astrotheme 標「time unknown」）；成龍有 09:45 但評級 C（準確度存疑）；鄧小平、周恩來、康有為、郭沫若、鄧麗君、張國榮、陳水扁、馬英九等不是時辰有互相衝突的說法、就是只有小說化的傳記描寫，我們一律不收。所以測試組只有 11 人，其中 1940 年後出生只有 4 人（李小龍、姚明、張德培、關穎珊），而且三位是海外出生華裔、姚明的時辰品質低。**這是樣本的天然限制，不是挑選的結果。**');
P();
P('## 結論');
P();
P(`- **仍是隨機水準，沒有一項贏過打亂日期的基準。** 11 人 ${all.bazi.n} 件事：八字命中 ${pct(all.bazi.hit)}，打亂基準 ${pct(all.bazi.perm)}（p＝${p3(all.bazi.pFisher)}）；用真實時辰算的綜合分命中 ${pct(all.comb.hit)}，基準 ${pct(all.comb.perm)}（p＝${p3(all.comb.pFisher)}）。實際命中率甚至略低於基準，但差距小，在這個樣本量下不能說反向有效。`);
P(`- **事件定盤找不回真實時辰。** 真實時辰在 12 個時辰中平均排第 ${all.rank.meanRank.toFixed(1)} 名（亂猜期望 6.5），前三名 ${all.rank.top3}/11 人，p≈${p2(all.rank.p)}。`);
P(`- **各種切法結論一致。** 不含李小龍、不含海外出生華裔、只看 1940 後出生、只看 1920 前的歷史人物、只看時辰品質高的人，八字與綜合命中率都沒有高於基準（見下表）。1940 後出生的現代組八字 ${pct(G['1940 後出生'].bazi.hit)} 對基準 ${pct(G['1940 後出生'].bazi.perm)}，歷史組 ${pct(G['晚清民初（1920 前）'].bazi.hit)} 對 ${pct(G['晚清民初（1920 前）'].bazi.perm)}。唯一八字命中率略高於基準的是時辰品質低的 3 人（${pct(G['時辰品質低'].bazi.hit)} 對 ${pct(G['時辰品質低'].bazi.perm)}，p＝${p2(G['時辰品質低'].bazi.pFisher)}，不顯著，也只有 39 件事）。`);
P('- 所以運勢分數與定盤結果請當作參考與自我觀察的起點，不要當成預測。這個網站比較適合定位成排盤與解讀工具。');
P();
P('## 方法');
P();
P('- 命中：好事分數高於 50、壞事低於 50。類別：工作→工作、財運→財運、愛情婚姻→愛情、健康→健康、家庭與名聲官非→總運。');
P('- 事件只用有日期、有來源的大事；知道日期用流年＋流月＋流日，只知月份用流年＋流月，只知年份用流年（精度寫在每件事的日期欄）。八字用立春換年、節氣換月。');
P('- **八字命中率**取 12 個時辰八字分的平均。**綜合分命中率**用該人的真實時辰。基準：把事件日期在同一人的事件之間打亂 1000 次。p＝打亂後命中率大於等於實際的比例（越小越像有效；接近 1 表示打亂的日期幾乎都比真實日期命中更多）。合併 p 用 Fisher 法。');
P('- **時辰定盤**：12 個時辰各算 `hourFit()` 一致度（引動與方向各半，與定盤頁共用）並排名，看真實時辰排第幾；若沒有鑑別力，名次均勻分布於 1–12（平均 6.5）。合併檢定用 20000 次模擬。');
P('- 外國出生者（李小龍、張德培、關穎珊）用出生地標準時間（扣掉夏令時間），不做真太陽時換算。');
P();
P('## 時辰品質分級（先定義、再套用）');
P();
P('- **高**：出生紀錄／出生證明（Astro-Databank Rodden AA）、官修或編年的年譜。');
P('- **中**：本人在回憶錄／自傳自述，或年表加族譜互證。');
P('- **低**：單一族譜轉錄、傳記轉述、占星書轉引（Astro-Databank A 或 B 級但沒有看到原文）。');
P();
P('## 拆分結果');
P();
P('| 分組 | 人數 | 事件 | 八字：命中 / 打亂基準 / p | 綜合@真實時辰：命中 / 基準 / p | 真實時辰平均名次（亂猜 6.5）/ p |');
P('|---|---|---|---|---|---|');
for (const g of Object.keys(G)) P(row(g));
P();
P('## 每人結果');
P();
P('| 人物 | 出生 | 時辰（品質） | 事件 | 真實時辰名次 | 定盤第一名 | 綜合@真實時辰 / 基準 / p | 八字 / 基準 / p |');
P('|---|---|---|---|---|---|---|---|');
for (const a of C.people) P(`| ${a.name}${a.overseas ? '（華裔・海外出生）' : ''} | ${a.born} | ${a.trueHour}時（${a.quality}：${a.qualityKind}） | ${a.n} | ${a.trueRank} | ${a.best} | ${pct(a.atHourHit)} / ${pct(a.atHourPerm)} / ${p2(a.atHourP)} | ${pct(a.baziHit)} / ${pct(a.baziPerm)} / ${p2(a.baziPPerm)} |`);
P();
P('## 原本 3 人（時辰未公開，沿用上一版）');
P();
P('| 人物 | 事件 | 修正前：推定時辰 p(最佳) | 修正後：推定時辰 p(最佳) | 八字命中 前→後 | 打亂基準 前→後 | p(打亂) 前→後 |');
P('|---|---|---|---|---|---|---|');
B.original.forEach((b: any, i: number) => { const a = A.original[i]; P(`| ${a.name} | ${a.n} | ${b.best} ${p2(b.pBest)} | ${a.best} ${p2(a.pBest)} | ${pct(b.baziHit)}→${pct(a.baziHit)} | ${pct(b.baziPerm)}→${pct(a.baziPerm)} | ${p2(b.baziPPerm)}→${p2(a.baziPPerm)} |`); });
P(`| 合計 | ${A.pooled.originalBazi.n} | | | ${pct(B.pooledOriginal.hit)}→${pct(A.pooled.originalBazi.hit)} | ${pct(B.pooledOriginal.nullPermMean)}→${pct(A.pooled.originalBazi.perm)} | ${p2(fisher(B.original.map((x: any) => x.baziPPerm)))}→${p2(A.pooled.originalBazi.pFisher)}（Fisher） |`);
P();
P('## 上一版（含外國人）的結果，僅供對照');
P();
P('上一版測試組 8 人（含 4 位外國人）修正後：八字命中 50%（基準 52%）、綜合分命中 42%（基準 47%）、真實時辰平均名次 8.3；結論同樣是隨機水準。外國人資料已移除，原始數字見 git 歷史 commit 0c90e74。');
P();
P('## 測試組名單與時辰來源');
P();
for (const f of HOLDOUT_FIGURES) P(`- **${f.name}**（${f.birth.year}-${f.birth.month}-${f.birth.day}，${f.birth.place}${f.overseas ? '；華裔、海外出生' : ''}）【品質：${f.hourQuality?.level}，${f.hourQuality?.kind}】${f.hourNote} 來源：${(f.hourSources ?? []).map((u, i) => `[${i + 1}](${u})`).join('、')}`);
P();
P('## 評估過但沒有收進測試組的人');
P();
P('- 周恩來：1898-03-05 卯時只見於文學筆法的傳記《早年周恩來》（「夜將盡……」），中共中央文獻研究室的年譜沒有時辰。');
P('- 郭沫若：傳記只寫「已近正午」，另有網頁寫午時，沒有本人自述的時辰。');
P('- 鄧小平：來源互相衝突（清晨 5–7 點對子時）；Astro-Databank B 級。');
P('- 康有為：自編年譜沒有時辰，張伯楨記未時、林庚白記子時，互相衝突。');
P('- 成龍：Astro-Databank 09:45 但 C 級（準確度存疑）。');
P('- 蔣經國、梁啟超、胡適、鄧麗君（只記「清晨」）、陳水扁（身分證日期與實際不同，也無時辰）、張國榮（命理文章各說各話）：找不到可靠時辰。');
P('- 布蘭登・李（Astro-Databank AA）：父為李小龍、母為美國人，不算華人，沒有收。');
P();
P('## 每件事的分數（真實時辰）');
P();
for (const a of C.people) {
  const f = fig(a.id);
  P(`### ${a.name}（${a.trueHour}時）`);
  P();
  P('| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |');
  P('|---|---|---|---|---|---|---|---|---|');
  for (const r of a.rows) {
    const e = f.events.find((x) => x.id === r.id)!;
    const d = e.precision === 'year' ? e.date.slice(0, 4) : e.precision === 'month' ? e.date.slice(0, 7) : e.date;
    const ok = (r.polarity === 'good') === (r.s.combined > 50);
    P(`| ${d} | ${r.title} | ${r.polarity === 'good' ? '好' : '壞'} | ${r.cat} | ${r.s.combined}${ok ? ' ✓' : ''} | ${r.s.ziwei} | ${r.s.bazi} | ${r.fit >= 0 ? '+' : ''}${r.fit} | ${e.sources.map((u, i) => `[${i + 1}](${u})`).join(' ')} |`);
  }
  P();
}
P('## 限制');
P();
P('- 每人只有 11–14 件事，好壞二分很粗；即使算法有一點效果，這個樣本量也很難測出小幅差異。');
P('- 事件挑的是公開資料裡的大事，好事偏多（也因此打亂基準高於 50%），類別集中在工作與名聲。只知年份或月份的事件在打亂時仍用原精度，並不完全公平。');
P('- 11 人裡只有 4 人是 1940 後出生，其中 3 人是海外出生華裔；現代華人的可靠時辰來源非常稀少。');
P('- 時辰品質有高有低：毛澤東（族譜轉錄）、李光耀（占星書轉引）、姚明（只知傍晚）為低，結果另列「時辰品質高」的拆分。');
P('- 李敖的日期有家人異說（農曆三月二十三或三月初三）；孫中山另有十月十六日一說（國父年譜採初六）。');
P('- 「方向」與「引動」各半是事先定下的，沒有測試別的比例，避免在同一批資料上挑最好看的。');
writeFileSync('docs/validation-public-figures.md', L.join('\n') + '\n');
const grp = (g: string) => ({ people: G[g].people.length, n: G[g].bazi.n, bazi: G[g].bazi.hit, baziPerm: G[g].bazi.perm, baziP: G[g].bazi.pFisher, comb: G[g].comb.hit, combPerm: G[g].comb.perm, combP: G[g].comb.pFisher, rank: G[g].rank.meanRank, rankP: G[g].rank.p, top3: G[g].rank.top3 });
const sum = {
  generated: '2026-12-06', nPerm: C.nPerm,
  original: A.original.map((a: any, i: number) => ({ id: a.id, name: a.name, n: a.n, bestBefore: B.original[i].best, best: a.best, pBest: a.pBest, baziBefore: B.original[i].baziHit, bazi: a.baziHit, baziPerm: a.baziPerm })),
  originalPooled: { hitBefore: B.pooledOriginal.hit, hit: A.pooled.originalBazi.hit, perm: A.pooled.originalBazi.perm, p: A.pooled.originalBazi.pFisher },
  chinese: C.people.map((a: any) => ({ id: a.id, name: a.name, born: a.born, overseas: a.overseas, quality: a.quality, n: a.n, trueHour: a.trueHour, rank: a.trueRank, comb: a.atHourHit, combPerm: a.atHourPerm, bazi: a.baziHit, baziPerm: a.baziPerm })),
  groups: Object.fromEntries(Object.keys(G).map((g) => [g, grp(g)])),
};
writeFileSync('src/kb/validationSummary.json', JSON.stringify(sum, null, 2) + '\n');
console.log('ok');
