/** AFTER：修正後引擎＋事件層級方法（另附「修正後引擎＋舊年層級方法」做拆解）。 */
import { writeFileSync } from 'node:fs';
import { PUBLIC_FIGURES } from '../src/lib/publicFigures';
import { HOLDOUT_FIGURES } from '../src/lib/holdoutFigures';
import { validateEvents, validateFigure, pooledEvents, trueRankTest, pooledBazi, HOURS, lunarYearOf } from '../src/lib/validation';
const N = Number(process.env.NPERM || 1000);
const t0 = Date.now();
function one(f: (typeof PUBLIC_FIGURES)[number]) {
  const v = validateEvents(f, { nPerm: N });
  const endYear = Math.min(2026, Math.max(...f.events.map((e) => lunarYearOf(e.date))));
  const old = validateFigure(f, { nPerm: N, endYear });
  console.error(f.name, ((Date.now() - t0) / 1000).toFixed(0) + 's');
  return { v, old, out: {
    id: f.id, name: f.name, n: v.n, best: HOURS[v.best], second: HOURS[v.second], gap: +v.gap.toFixed(3), pBest: v.pBest,
    ranking: v.ranking.map((t) => HOURS[t]), fits: v.fits.map((x) => +x.toFixed(3)),
    trueHour: v.trueHour != null ? HOURS[v.trueHour] : null, trueRank: v.trueRank,
    atHour: HOURS[v.atHour], atHourHit: v.atHourHit, atHourPerm: v.atHourPerm, atHourP: v.atHourP,
    atHourZiweiHit: v.hitAt[v.atHour].ziwei, atHourBaziHit: v.hitAt[v.atHour].bazi,
    baziHit: v.bazi.hit, baziPerm: v.bazi.perm, baziRandom: v.bazi.random, baziPPerm: v.bazi.pPerm, baziPRandom: v.bazi.pRandom,
    rows: v.rowsAtHour.map((x) => ({ ...x, s: { combined: +x.s.combined.toFixed(1), ziwei: +x.s.ziwei.toFixed(1), bazi: +x.s.bazi.toFixed(1) }, fit: +x.fit.toFixed(2) })),
    baziRows: v.bazi.rows,
    yearMethod: { best: HOURS[old.best], pBest: old.pBest, baziHit: old.bazi.avgHit, baziPPerm: old.bazi.pPerm, trueRank: f.publicHour != null ? old.ranking.indexOf(f.publicHour) + 1 : null, trueCombinedHit: f.publicHour != null ? old.hours[f.publicHour].hit.combined : null },
  } };
}
const orig = PUBLIC_FIGURES.map(one), hold = HOLDOUT_FIGURES.map(one);
const res = {
  label: 'after', method: '事件層級：實際日期的流年＋流月（＋流日），八字立春換年、交節換月；定盤一致度＝引動與方向各半', nPerm: N,
  original: orig.map((x) => x.out), holdout: hold.map((x) => x.out),
  pooled: {
    originalBazi: pooledEvents(orig.map((x) => x.v), 'bazi', N), holdoutBazi: pooledEvents(hold.map((x) => x.v), 'bazi', N),
    holdoutAtTrueHour: pooledEvents(hold.map((x) => x.v), 'atHour', N),
    trueRank: trueRankTest(hold.map((x) => x.v.trueRank!)),
    yearMethodHoldoutBazi: pooledBazi(hold.map((x) => x.old), N), yearMethodOriginalBazi: pooledBazi(orig.map((x) => x.old), N),
  },
};
writeFileSync(process.env.OUT || 'docs/validation-runs/after.json', JSON.stringify(res, null, 1));
console.log('written', ((Date.now() - t0) / 1000).toFixed(0) + 's');
