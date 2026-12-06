/**
 * 華人測試組驗證（凍結引擎 0c90e74，只換資料）。結果寫入 docs/validation-runs/chinese-holdout.json。
 * 執行：npx tsx scripts/validate-chinese.mts（約 50 秒／人）
 */
import { writeFileSync } from 'node:fs';
import { HOLDOUT_FIGURES } from '../src/lib/holdoutFigures';
import { validateEvents, pooledEvents, trueRankTest, HOURS } from '../src/lib/validation';
const N = Number(process.env.NPERM || 1000);
const t0 = Date.now();
const runs = HOLDOUT_FIGURES.map((f) => {
  const v = validateEvents(f, { nPerm: N });
  console.error(f.name, ((Date.now() - t0) / 1000).toFixed(0) + 's');
  return { f, v, out: {
    id: f.id, name: f.name, born: f.birth.year, overseas: !!f.overseas, quality: f.hourQuality?.level, qualityKind: f.hourQuality?.kind, n: v.n,
    trueHour: HOURS[v.trueHour!], trueRank: v.trueRank, best: HOURS[v.best], pBest: v.pBest,
    ranking: v.ranking.map((t) => HOURS[t]),
    atHourHit: v.atHourHit, atHourPerm: v.atHourPerm, atHourP: v.atHourP,
    atHourZiweiHit: v.hitAt[v.atHour].ziwei, atHourBaziHit: v.hitAt[v.atHour].bazi,
    baziHit: v.bazi.hit, baziPerm: v.bazi.perm, baziRandom: v.bazi.random, baziPPerm: v.bazi.pPerm, baziPRandom: v.bazi.pRandom,
    rows: v.rowsAtHour.map((x) => ({ ...x, s: { combined: +x.s.combined.toFixed(1), ziwei: +x.s.ziwei.toFixed(1), bazi: +x.s.bazi.toFixed(1) }, fit: +x.fit.toFixed(2) })),
  } };
});
const groups: Record<string, (r: (typeof runs)[number]) => boolean> = {
  全部: () => true,
  不含李小龍: (r) => r.f.id !== 'pf-lee',
  不含海外出生華裔: (r) => !r.f.overseas,
  '1940 後出生': (r) => r.f.birth.year >= 1940,
  '1920–1939 出生': (r) => r.f.birth.year >= 1920 && r.f.birth.year < 1940,
  '晚清民初（1920 前）': (r) => r.f.birth.year < 1920,
  '1920 後出生（近現代）': (r) => r.f.birth.year >= 1920,
  時辰品質高: (r) => r.f.hourQuality?.level === '高',
  時辰品質高或中: (r) => r.f.hourQuality?.level !== '低',
  時辰品質低: (r) => r.f.hourQuality?.level === '低',
};
const pooled: Record<string, any> = {};
for (const [g, fn] of Object.entries(groups)) {
  const rs = runs.filter(fn); if (!rs.length) continue; const vs = rs.map((r) => r.v);
  pooled[g] = { people: rs.map((r) => r.f.name), bazi: pooledEvents(vs, 'bazi', N), comb: pooledEvents(vs, 'atHour', N), rank: trueRankTest(rs.map((r) => r.v.trueRank!)) };
}
writeFileSync(process.env.OUT || 'docs/validation-runs/chinese-holdout.json', JSON.stringify({
  label: 'chinese-holdout', engine: '0c90e74（凍結，未改任何算法或權重）', frozenDataCommit: '90934e4', nPerm: N,
  method: '事件層級：實際日期流年＋流月（＋流日）；八字立春換年、交節換月；定盤一致度＝引動與方向各半', people: runs.map((r) => r.out), pooled,
}, null, 1));
console.log('written', ((Date.now() - t0) / 1000).toFixed(0) + 's');
