import { describe, expect, it } from 'vitest';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { normalizeBirth } from '../src/lib/input';
import { ensembleFinal, domainWeights, fortune, fortuneSpan, ziweiDecades, SCORE_SCALE, ensText, type CatKey } from '../src/lib/fortune';
import { syntheticBirths } from '../scripts/audit-scoring-lib';

const mk = (B: { y: number; m: number; d: number; h: number; mi: number; g: '男' | '女' }) => {
  const nb = normalizeBirth({ calendar: 'solar', year: B.y, month: B.m, day: B.d, hour: B.h, minute: B.mi });
  return { zw: buildZiwei(nb.solarStr, nb.timeIndex, B.g), bz: buildBazi(B.y, B.m, B.d, B.h, B.mi, B.g), B };
};
const births = syntheticBirths(8, 4242);

describe('站上的雙模型整合：μ、σ 表與權重', () => {
  it('μ、σ 表來自固定種子的合成命盤，涵蓋每個層級 × 類別 × 系統，σ 倍率 κ 已固定', () => {
    expect(SCORE_SCALE.kappa).toBeGreaterThan(0.3);
    for (const lv of ['day', 'month', 'year', 'decade']) for (const cat of ['總運', '總運pre', '工作', '財運', '愛情', '人際', '健康', '家庭', '父母', '子女', '出行']) for (const side of ['ziwei', 'bazi']) {
      const s = SCORE_SCALE.stats[`${lv}|${cat}|${side}`];
      expect(s, `${lv}|${cat}|${side}`).toBeTruthy(); expect(s[1]).toBeGreaterThan(0);
    }
  });
  it('域權重：整體 .6/.4、事業 .45/.55、財富 .5/.5、感情與人際 .35/.65、健康 .65/.35、其餘 .4/.6；滑桿 0／1 為單側', () => {
    const w = (c: CatKey) => domainWeights(c);
    expect(w('總運')).toEqual({ bazi: 0.6, ziwei: 0.4 });
    expect(w('工作').ziwei).toBeCloseTo(0.55, 10); expect(w('財運').ziwei).toBeCloseTo(0.5, 10);
    expect(w('愛情').ziwei).toBeCloseTo(0.65, 10); expect(w('人際').ziwei).toBeCloseTo(0.65, 10);
    expect(w('健康').ziwei).toBeCloseTo(0.35, 10);
    for (const c of ['家庭', '父母', '子女', '出行'] as CatKey[]) expect(w(c).ziwei).toBeCloseTo(0.6, 10);
    expect(domainWeights('工作', 0).ziwei).toBe(0); expect(domainWeights('工作', 1).ziwei).toBe(1);
    expect(domainWeights('工作', 0.7).ziwei).toBeCloseTo(0.75, 10);
  });
  it('顯示分：綜合 = 50 + S/2、紫微 = 50 + 50z、八字 = 50 + 50b；兩邊都在平均水準時約 50', () => {
    const [mz] = SCORE_SCALE.stats['year|工作|ziwei'], [mb] = SCORE_SCALE.stats['year|工作|bazi'];
    const mid = ensembleFinal(mz, mb, 0.5, { kind: 'year', cat: '工作' });
    expect(mid.score).toBe(50); expect(mid.ziwei).toBe(50); expect(mid.bazi).toBe(50);
    const [, sz0] = SCORE_SCALE.stats['year|工作|ziwei'], [, sb0] = SCORE_SCALE.stats['year|工作|bazi'];
    const up = ensembleFinal(mz + 0.8 * sz0, mb + 0.3 * sb0, 0.5, { kind: 'year', cat: '工作' });
    expect(up.score).toBe(Math.round(50 + up.ens.S / 2));
    expect(up.ziwei).toBe(Math.round(50 + 50 * up.ens.z)); expect(up.bazi).toBe(Math.round(50 + 50 * up.ens.b));
    expect(up.ens.S).toBeCloseTo(100 * (up.ens.wB * up.ens.b + up.ens.wZ * up.ens.z) * (1 + 0.2 * up.ens.R), 0);
    expect(ensembleFinal(mz + 60, mb - 3, 0, { kind: 'year', cat: '工作' }).score).toBe(ensembleFinal(mz + 60, mb - 3, 0, { kind: 'year', cat: '工作' }).bazi);
    expect(ensembleFinal(mz + 60, mb - 3, 1, { kind: 'year', cat: '工作' }).score).toBe(ensembleFinal(mz + 60, mb - 3, 1, { kind: 'year', cat: '工作' }).ziwei);
  });
  it('八字好、紫微差（或相反）時，說明文字標出象限與信心度；沒有新增欄位，只在既有說明文字裡', () => {
    const [mz, sz] = SCORE_SCALE.stats['year|工作|ziwei'], [mb, sb] = SCORE_SCALE.stats['year|工作|bazi'];
    const f = ensembleFinal(mz - 2.2 * sz, mb + 2.2 * sb, 0.5, { kind: 'year', cat: '工作' });
    expect(f.ens.label).toBe('外順內耗'); expect(ensText(f.ens)).toMatch(/信心度 \d+%.*外順內耗/);
    const g = ensembleFinal(mz + 2.2 * sz, mb - 2.2 * sb, 0.5, { kind: 'year', cat: '工作' });
    expect(g.ens.label).toBe('逆勢突圍');
    const { zw, bz } = mk(births[0]);
    const r = fortune(zw, bz, 'year', { year: births[0].y + 30 }, ['總運', '工作', '財運', '愛情', '健康']);
    for (const c of r.cats) { expect(c.summary).toMatch(/雙系統：八字 b=/); expect(c.ens).toBeTruthy(); }
    expect(r.cats[0].blendNote).toMatch(/信心度/);
  });
});

describe('顯示分的分布（合成命盤，非任何人的事件）', () => {
  it('年運：P10 約 25、P90 約 80（容許 ±10）；紫微與八字各自也有高低', { timeout: 120000 }, () => {
    const all: number[] = [], zs: number[] = [], bs: number[] = [];
    for (const B of births) {
      const { zw, bz } = mk(B);
      for (let y = B.y + 8; y <= B.y + 80; y += 4) for (const c of fortune(zw, bz, 'year', { year: y }, ['工作', '財運', '愛情', '健康']).cats) { all.push(c.score); zs.push(c.ziwei.score); bs.push(c.bazi.score); }
    }
    const q = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.floor(p * (xs.length - 1))];
    expect(q(all, 0.1)).toBeGreaterThanOrEqual(15); expect(q(all, 0.1)).toBeLessThanOrEqual(35);
    expect(q(all, 0.9)).toBeGreaterThanOrEqual(70); expect(q(all, 0.9)).toBeLessThanOrEqual(90);
    expect(q(zs, 0.9) - q(zs, 0.1)).toBeGreaterThanOrEqual(30); expect(q(bs, 0.9) - q(bs, 0.1)).toBeGreaterThanOrEqual(30);
  });
  it('十年運：同一張盤各十年的總運差 30 分以上（多數盤），顏色不是全一樣', { timeout: 180000 }, () => {
    let wide = 0; const tones = new Set<string>(); let n = 0;
    for (const B of births) {
      const { zw, bz } = mk(B);
      const sc = ziweiDecades(zw).filter((d) => d.startYear <= B.y + 85).map((d) => fortuneSpan(zw, bz, d.startYear, d.endYear, ['總運'], 0.5, false).cats[0]);
      sc.forEach((c) => tones.add(c.tone)); n++;
      if (Math.max(...sc.map((c) => c.score)) - Math.min(...sc.map((c) => c.score)) >= 30) wide++;
    }
    expect(wide / n).toBeGreaterThanOrEqual(0.7);
    expect(tones.size).toBeGreaterThanOrEqual(2);
  });
});
