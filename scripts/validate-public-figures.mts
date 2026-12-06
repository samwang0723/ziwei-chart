/**
 * 由 docs/validation-runs/before.json 與 after.json 產生 docs/validation-public-figures.md 與 src/kb/validationSummary.json。
 * 先跑：npx tsx scripts/validate-before.mts（只能在修改前的版本跑）、npx tsx scripts/validate-after.mts
 * 再跑：npx tsx scripts/validate-public-figures.mts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { PUBLIC_FIGURES } from '../src/lib/publicFigures';
import { HOLDOUT_FIGURES } from '../src/lib/holdoutFigures';
import { trueRankTest } from '../src/lib/validation';
const B = JSON.parse(readFileSync('docs/validation-runs/before.json', 'utf8'));
const A = JSON.parse(readFileSync('docs/validation-runs/after.json', 'utf8'));
const pct = (x: number | null) => (x == null ? '—' : `${Math.round(x * 100)}%`);
const p2 = (x: number) => x.toFixed(2);
const fisher = (ps: number[]) => { const chi = -2 * ps.reduce((a, p) => a + Math.log(Math.max(p, 0.001)), 0); let s = 0, t = 1; const h = chi / 2; for (let i = 0; i < ps.length; i++) { if (i) t *= h / i; s += t; } return Math.min(1, Math.exp(-h) * s); };
const allF = [...PUBLIC_FIGURES, ...HOLDOUT_FIGURES];
const fig = (id: string) => allF.find((f) => f.id === id)!;
const beforeRanks = B.holdout.map((x: any) => x.trueRank as number);
const beforeRankRect = B.holdout.map((x: any) => x.trueRankRectPage as number);
const afterRanks = A.holdout.map((x: any) => x.trueRank as number);
const trB = trueRankTest(beforeRanks), trBR = trueRankTest(beforeRankRect), trA = trueRankTest(afterRanks);
const nH = A.holdout.reduce((a: number, x: any) => a + x.n, 0);
const sumHit = (arr: any[], k: string) => arr.reduce((a, x) => a + x[k] * x.n, 0) / arr.reduce((a, x) => a + x.n, 0);
const bHoldTrueComb = sumHit(B.holdout, 'trueCombinedHit');
const L: string[] = [];
const P = (s = '') => L.push(s);
P('# 算法驗證：公眾人物大事件（第二版：修正前後＋測試組）');
P();
P(`> 由 \`scripts/validate-public-figures.mts\` 從 \`docs/validation-runs/\` 的 before.json、after.json 產生。打亂次數 ${A.nPerm}，亂數種子固定。第一版報告見 git 歷史（commit fbe0c99）。`);
P();
P('## 結論');
P();
P(`- **修正後仍是隨機水準。** 原本 3 人的八字命中率 ${pct(A.pooled.originalBazi.hit)}（打亂基準 ${pct(A.pooled.originalBazi.perm)}），測試組 8 人 ${nH} 件事 ${pct(A.pooled.holdoutBazi.hit)}（基準 ${pct(A.pooled.holdoutBazi.perm)}）。用測試組的真實時辰算綜合分，命中 ${pct(A.pooled.holdoutAtTrueHour.hit)}，基準 ${pct(A.pooled.holdoutAtTrueHour.perm)}。沒有一項贏過基準。`);
P(`- **時辰定盤找不回真實時辰。** 測試組 8 人的真實時辰在 12 個時辰中平均排第 ${trA.meanRank.toFixed(1)} 名（亂猜的期望是 6.5 名），只有 ${trA.top3} 人進前三（p≈${p2(trA.p)}）。修正前是平均第 ${trB.meanRank.toFixed(1)} 名（p≈${p2(trB.p)}），定盤頁舊計分是第 ${trBR.meanRank.toFixed(1)} 名。`);
P('- **修正改善了邏輯，但沒有改善準度。** 事件改用實際日期（流年＋流月＋流日、立春換年）之後，同一年內的事件會拿到不同分數，但方向大多沒對上：李小龍 1965 年 2 月長子出生 47 分、一週後父親過世 55 分，剛好相反；川普 2024 年 11 月勝選 48 分，比 5 月被判重罪（58）還低。身強身弱跨時辰的翻轉變少（12 張盤相鄰時辰的強弱方向翻轉，11 人合計由 18 次降為 12 次），定盤頁和驗證也共用一套計分。這些都是本來就該有的正確性，但命中率沒有因此超過隨機。');
P('- 這一輪沒有為了這些人調整任何權重；測試組名單在修改算法之前就定稿並提交（commit ffde4b3），修改前的結果也先寫檔提交（before.json），修改完成後才打開來比較。');
P();
P('## 這一輪的四項修正');
P();
P('1. **事件看實際日期，不只看年。** 只知年份的事件看流年；知道月份加流月；知道日期再加流日，各層等權平均。紫微用該日所在的農曆年、農曆月；八字用該日的節氣年柱（立春換年）、月柱（交節換月）與當時的大運（`src/lib/eventScore.ts`、`fortune()` 的 `anchorDate`）。');
P('2. **身強身弱分項明確、加中和帶。** 生扶比例＝得令（月支藏干）45%＋得地（日支 0.4、年支 0.3、時支 0.3 的通根）30%＋得勢（年月時干）25%。58% 以上身強、42% 以下身弱，中間是中和帶；中和帶內扶抑方向保留，但喜用降為次喜、忌降為輕忌，不再因一個時辰之差讓喜忌整個顛倒。Sam 的盤（癸亥 己未 壬子 甲辰）生扶比例 28%，仍是身弱，金水喜用、木輕忌（調候用甲）不變。');
P('3. **定盤頁與驗證共用 `hourFit()`。** 每件事的吻合度＝一半看「引動」（應事宮是否被流年、大限、小限點到或四化入宮，原定盤頁規則），一半看「方向」（事件當時的運勢分，好事高、壞事低）。只知是變動的事件只看引動。');
P('4. **沈伯洋預設寅時。** 依他本人說的「命宮七殺、35 歲後破軍」，12 個時辰只有寅時相符；仍可切換 12 個時辰。');
P();
P('## 方法');
P();
P('- 命中：好事分數高於 50、壞事低於 50。類別：工作→工作、財運→財運、愛情婚姻→愛情、健康→健康、家庭與名聲官非→總運。');
P('- **八字命中率**取 12 個時辰八字分的平均（年月日柱與時辰無關，但旺衰會參考時柱）。基準一：把事件日期在同一人的事件之間打亂；基準二：從出生到最後一件事之間隨機抽日期。p 是基準命中率大於等於實際的比例。');
P('- **時辰定盤**：12 個時辰各算一致度並排名；打亂事件日期重算，得到「最高分這麼高」的機率 p(最佳)。測試組另看真實時辰的名次；若定盤沒有鑑別力，名次會在 1–12 之間均勻分布。');
P('- 修正前（BEFORE）沿用第一版方法：事件所在農曆年的年分數；定盤用綜合分的有號差，另列定盤頁舊計分（四化／宮位 0–10 分）。合併 p 值用 Fisher 法合併各人的打亂 p 值。');
P('- 外國出生者用出生地標準時間（扣掉夏令時間），本站不做真太陽時換算。歐巴馬、賈伯斯換成真太陽時會從戌時落到酉時，報告以鐘錶時間的戌時為真實時辰。');
P();
P('## 原本 3 人（時辰未公開）');
P();
P('| 人物 | 事件 | 修正前：推定時辰 p(最佳) | 修正後：推定時辰 p(最佳) | 八字命中 前→後 | 打亂基準 前→後 | p(打亂) 前→後 |');
P('|---|---|---|---|---|---|---|');
B.original.forEach((b: any, i: number) => { const a = A.original[i]; P(`| ${a.name} | ${a.n} | ${b.best} ${p2(b.pBest)} | ${a.best} ${p2(a.pBest)} | ${pct(b.baziHit)}→${pct(a.baziHit)} | ${pct(b.baziPerm)}→${pct(a.baziPerm)} | ${p2(b.baziPPerm)}→${p2(a.baziPPerm)} |`); });
P(`| 合計 | ${A.pooled.originalBazi.n} | | | ${pct(B.pooledOriginal.hit)}→${pct(A.pooled.originalBazi.hit)} | ${pct(B.pooledOriginal.nullPermMean)}→${pct(A.pooled.originalBazi.perm)} | ${p2(fisher(B.original.map((x: any) => x.baziPPerm)))}→${p2(A.pooled.originalBazi.pFisher)}（Fisher） |`);
P();
P('網站預設時辰：黃仁勳、賴清德改用修正後定盤的第一名（' + A.original[0].best + '時、' + A.original[2].best + '時），沈伯洋用本人線索的寅時。三位的 p(最佳) 都不顯著，預設時辰只是起點。');
P();
P('## 測試組 8 人（時辰有來源）');
P();
P('| 人物 | 事件 | 真實時辰 | 真實時辰名次 前→後（定盤頁舊計分） | 修正後第一名 | 綜合命中＠真實時辰 前→後 | 打亂基準 | p | 八字命中 前→後 | 八字基準 | p |');
P('|---|---|---|---|---|---|---|---|---|---|---|');
B.holdout.forEach((b: any, i: number) => { const a = A.holdout[i]; P(`| ${a.name} | ${a.n} | ${a.trueHour} | ${b.trueRank}→${a.trueRank}（${b.trueRankRectPage}） | ${a.best} | ${pct(b.trueCombinedHit)}→${pct(a.atHourHit)} | ${pct(a.atHourPerm)} | ${p2(a.atHourP)} | ${pct(b.baziHit)}→${pct(a.baziHit)} | ${pct(a.baziPerm)} | ${p2(a.baziPPerm)} |`); });
P(`| 合計 | ${nH} | | 平均 ${trB.meanRank.toFixed(1)}→${trA.meanRank.toFixed(1)}（${trBR.meanRank.toFixed(1)}） | | ${pct(bHoldTrueComb)}→${pct(A.pooled.holdoutAtTrueHour.hit)} | ${pct(A.pooled.holdoutAtTrueHour.perm)} | ${p2(A.pooled.holdoutAtTrueHour.pFisher)} | ${pct(B.pooledHoldout.hit)}→${pct(A.pooled.holdoutBazi.hit)} | ${pct(A.pooled.holdoutBazi.perm)} | ${p2(A.pooled.holdoutBazi.pFisher)} |`);
P();
P(`真實時辰名次的合併檢定（名次越小越好，亂猜期望 6.5）：修正前 p≈${p2(trB.p)}、定盤頁舊計分 p≈${p2(trBR.p)}、修正後 p≈${p2(trA.p)}。`);
P();
P('### 拆解：修正後引擎＋舊的年層級方法');
P();
P('為了分開「引擎修正（旺衰）」和「方法修正（事件改看日期、新一致度）」的效果，也用修正後的引擎跑一次舊方法：');
P();
P('| 人物 | 年層級推定時辰 p(最佳) | 年層級八字命中 | p(打亂) | 真實時辰名次 |');
P('|---|---|---|---|---|');
[...A.original, ...A.holdout].forEach((a: any) => P(`| ${a.name} | ${a.yearMethod.best} ${p2(a.yearMethod.pBest)} | ${pct(a.yearMethod.baziHit)} | ${p2(a.yearMethod.baziPPerm)} | ${a.yearMethod.trueRank ?? '—'} |`));
P(`| 測試組合計 | | ${pct(A.pooled.yearMethodHoldoutBazi.hit)}（基準 ${pct(A.pooled.yearMethodHoldoutBazi.nullPermMean)}） | ${p2(A.pooled.yearMethodHoldoutBazi.pPerm)} | |`);
P();
P('## 測試組名單與時辰來源');
P();
for (const f of HOLDOUT_FIGURES) {
  P(`- **${f.name}**（${f.birth.year}-${f.birth.month}-${f.birth.day}，${f.birth.place}）：${f.hourNote} 來源：${(f.hourSources ?? []).map((u, i) => `[${i + 1}](${u})`).join('、')}`);
}
P();
P('## 每件事的分數（修正後；測試組用真實時辰，原 3 人用表頭標示的時辰）');
P();
for (const a of [...A.original, ...A.holdout]) {
  const f = fig(a.id);
  P(`### ${a.name}（${a.atHour}時）`);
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
P('- 每人只有 11–15 件事，好壞二分也很粗；即使算法真的有一點效果，這個樣本量也很難測出小幅差異。');
P('- 事件挑的是公開資料裡的大事，政治人物、企業家的「好事」偏多，類別也集中在工作、名聲。');
P('- 外國出生者沒有做真太陽時與時區換算；節氣交接時刻以東八區計算。');
P('- 毛澤東的時辰出自族譜轉錄，可信度低於出生證明；孫中山出生日期另有十月十六日一說（國父年譜採初六）。');
P('- 「方向」吻合度與「引動」各半是事先定下的，沒有測試別的比例，避免在同一批資料上挑最好看的。');
writeFileSync('docs/validation-public-figures.md', L.join('\n') + '\n');
const sum = {
  generated: '2026-12-06', nPerm: A.nPerm,
  original: A.original.map((a: any, i: number) => ({ id: a.id, name: a.name, n: a.n, bestBefore: B.original[i].best, best: a.best, pBest: a.pBest, baziBefore: B.original[i].baziHit, bazi: a.baziHit, baziPerm: a.baziPerm })),
  holdout: A.holdout.map((a: any, i: number) => ({ id: a.id, name: a.name, n: a.n, trueHour: a.trueHour, rankBefore: B.holdout[i].trueRank, rank: a.trueRank, combBefore: B.holdout[i].trueCombinedHit, comb: a.atHourHit, combPerm: a.atHourPerm })),
  pooled: {
    originalBazi: { hitBefore: B.pooledOriginal.hit, hit: A.pooled.originalBazi.hit, perm: A.pooled.originalBazi.perm, p: A.pooled.originalBazi.pFisher },
    holdoutBazi: { hitBefore: B.pooledHoldout.hit, hit: A.pooled.holdoutBazi.hit, perm: A.pooled.holdoutBazi.perm, p: A.pooled.holdoutBazi.pFisher, n: nH },
    holdoutComb: { hitBefore: bHoldTrueComb, hit: A.pooled.holdoutAtTrueHour.hit, perm: A.pooled.holdoutAtTrueHour.perm, p: A.pooled.holdoutAtTrueHour.pFisher },
    trueRank: { before: trB.meanRank, after: trA.meanRank, pBefore: trB.p, pAfter: trA.p, top3: trA.top3 },
  },
};
writeFileSync('src/kb/validationSummary.json', JSON.stringify(sum, null, 2) + '\n');
console.log('ok');
