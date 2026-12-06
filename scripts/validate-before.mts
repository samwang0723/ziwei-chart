/** 歷史紀錄：這支腳本只能在「修改前」的引擎（commit 756c167）跑，現在引擎已改，重跑結果不同；輸出已存在 docs/validation-runs/before.json（外國人已於後來移除）。 */
/** BEFORE：用修改前的引擎與年層級方法跑原 3 人與測試組，結果只寫檔，不在修正前查看。 */
import { writeFileSync } from 'node:fs';
import { PUBLIC_FIGURES } from '../src/lib/publicFigures';
import { HOLDOUT_FIGURES } from '../src/lib/holdoutFigures';
import { validateFigure, pooledBazi, HOURS, lunarYearOf } from '../src/lib/validation';
const N = 1000;
const run = (fs: typeof PUBLIC_FIGURES) => fs.map((f) => {
  const endYear = Math.min(2026, Math.max(...f.events.map((e) => lunarYearOf(e.date))));
  const v = validateFigure(f, { nPerm: N, endYear });
  const th = f.publicHour;
  const atTrue = th != null ? v.hours[th] : null;
  return { v, out: {
    id: f.id, name: f.name, n: f.events.length, best: HOURS[v.best], pBest: v.pBest, gap: +v.gap.toFixed(2),
    baziHit: v.bazi.avgHit, baziPerm: v.bazi.nullPermMean, baziRandom: v.bazi.nullRandomMean, baziPPerm: v.bazi.pPerm, baziPRandom: v.bazi.pRandom,
    trueHour: th != null ? HOURS[th] : null,
    trueRank: th != null ? v.ranking.indexOf(th) + 1 : null,
    trueRankRectPage: th != null ? v.rectRanking.indexOf(th) + 1 : null,
    trueCombinedHit: atTrue?.hit.combined ?? null, trueZiweiHit: atTrue?.hit.ziwei ?? null, trueBaziHit: atTrue?.hit.bazi ?? null,
  } };
});
const orig = run(PUBLIC_FIGURES), hold = run(HOLDOUT_FIGURES);
const res = {
  label: 'before', engine: 'fbe0c99/756c167（修改前）', method: '年層級：事件所在農曆年的類別分數', nPerm: N,
  original: orig.map((x) => x.out), holdout: hold.map((x) => x.out),
  pooledOriginal: pooledBazi(orig.map((x) => x.v), N), pooledHoldout: pooledBazi(hold.map((x) => x.v), N),
};
writeFileSync('docs/validation-runs/before.json', JSON.stringify(res, null, 1));
console.log('written');
