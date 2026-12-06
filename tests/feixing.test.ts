import { describe, it, expect } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei, opposite } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { SIHUA, HUA } from '../src/lib/consts';
import { laiyinIndex, natalFeixing, movingFeixing, dieGong, stemFly, makeFrame, CFG } from '../src/lib/engine';
const FX = { cap: CFG.saturation.feixing };
import { fortune } from '../src/lib/fortune';
import { buildMDoc, mdocText } from '../src/lib/mschool';

const mk = (y: number, m: number, d: number, h: number, mi: number, g: '男' | '女') => {
  const nb = normalizeBirth({ calendar: 'solar', year: y, month: m, day: d, hour: h, minute: mi } as any);
  return { c: buildZiwei(nb.solarStr, nb.timeIndex, g), bz: buildBazi(y, m, d, h, mi, g) };
};
const { c, bz } = mk(1990, 3, 15, 12, 0, '女');

describe('自化標記', () => {
  it('離心＝本宮宮干化本宮星；向心＝對宮宮干化入本宮星', () => {
    for (const p of c.palaces) for (const s of [...p.major, ...p.minor]) {
      const own = SIHUA[p.stem].map((n, k) => (n === s.name ? HUA[k] : '')).filter(Boolean);
      const inn = SIHUA[c.palaces[opposite(p.index)].stem].map((n, k) => (n === s.name ? HUA[k] : '')).filter(Boolean);
      expect(s.selfHua).toEqual(own);
      expect(s.inHua).toEqual(inn);
    }
  });
});

describe('飛星、欽天、河洛因子', () => {
  it('來因宮：宮干等於生年天干，甲乙年不取子丑', () => {
    for (const [y, m, d] of [[1990, 3, 15], [1984, 5, 5], [1985, 7, 7], [2001, 9, 9]] as const) {
      const x = mk(y, m, d, 10, 0, '男').c;
      const li = laiyinIndex(x);
      expect(x.palaces[li].stem).toBe(x.yearStem);
      expect(['子', '丑']).not.toContain(x.palaces[li].branch);
    }
  });
  it('每宮的飛星修正合計不超過上限，且都有白話與算法', () => {
    for (let i = 0; i < 12; i++) {
      const f = natalFeixing(c, i);
      expect(Math.abs(f.reduce((a, b) => a + b.value, 0))).toBeLessThanOrEqual(FX.cap + 1e-6);
      for (const x of f) { expect(x.plain).toMatch(/^〔(飛星|欽天)〕/); expect(x.why).toMatch(/算法：/); expect(x.base).toBe(true); }
    }
  });
  it('離心自化扣分、向心化祿加分', () => {
    let out = 0, inn = 0;
    for (const y of [1980, 1985, 1990, 1995, 2000, 2005]) {
      const x = mk(y, 6, 10, 8, 0, '男').c;
      for (let i = 0; i < 12; i++) for (const f of natalFeixing(x, i)) {
        if (/離心/.test(f.label)) { expect(f.value).toBeLessThan(0); out++; }
        if (/向心化祿/.test(f.label)) { expect(f.value).toBeGreaterThan(0); inn++; }
      }
    }
    expect(out).toBeGreaterThan(0); expect(inn).toBeGreaterThan(0);
  });
  it('祿隨忌走：祿所在宮的宮干化忌飛到哪，祿就記在哪', () => {
    const lu = stemFly(c, '甲').find((x) => x.hua === '祿')!;
    const ji = stemFly(c, c.palaces[lu.at].stem).find((x) => x.hua === '忌')!;
    if (ji.at !== lu.at) {
      const into = movingFeixing(makeFrame(c, [{ stem: '甲', weight: 1, name: '流年' }], c.soulIndex), ji.at, '流X').find((f) => /祿隨忌走入/.test(f.label));
      expect(into?.value).toBeGreaterThan(0);
      const out = movingFeixing(makeFrame(c, [{ stem: '甲', weight: 1, name: '流年' }], c.soulIndex), lu.at, '流Y').find((f) => /隨忌走出/.test(f.label));
      expect(out?.value).toBeLessThan(0);
    }
  });
  it('河洛疊宮：本期化忌入上一層命宮扣分、化祿入加分；上一層命宮正是本期命宮時不重算（T-16）', () => {
    for (const stem of Object.keys(SIHUA)) {
      const fl = stemFly(c, stem);
      const ji = fl.find((x) => x.hua === '忌')!, lu = fl.find((x) => x.hua === '祿')!;
      const fr = (um: number) => makeFrame(c, [{ stem, weight: 1, name: '流年' }], (um + 1) % 12, { upperMing: um });
      expect(dieGong(fr(ji.at)).some((f) => /化忌入大限命宮/.test(f.label) && f.value < 0)).toBe(true);
      expect(dieGong(fr(lu.at)).some((f) => /化祿入大限命宮/.test(f.label) && f.value > 0)).toBe(true);
      expect(dieGong(makeFrame(c, [{ stem, weight: 1, name: '流年' }], ji.at, { upperMing: ji.at }))).toEqual([]);
    }
  });
  it('年運總運帶疊宮因子；化忌修正（T-13）仍在', () => {
    const labels = [2018, 2020, 2022, 2024, 2026, 2028].flatMap((y) => fortune(c, bz, 'year', { year: y }).cats.flatMap((x) => x.factors.map((f) => f.label)));
    expect(labels.some((l) => /疊宮/.test(l))).toBe(true);
    expect(labels.some((l) => /生年.+化忌（底盤）/.test(l))).toBe(true);
  });
});

describe('多派綜合命書', () => {
  const doc = buildMDoc(c, bz);
  it('結構齊全：結論、三派、六面向、轉折表、八大限各十年、一句話與娛樂聲明', () => {
    expect(doc.lead[0]).toMatch(/^先說結論/);
    expect(doc.schools.map((s) => s.title).join()).toMatch(/三合.*欽天.*飛星/);
    expect(doc.aspects.map((a) => a.title)).toEqual(['學業與天賦', '事業與成就', '財運與置產', '健康與體質', '人際與六親', '婚姻與感情']);
    for (const a of doc.aspects) { expect(a.trait).toBeTruthy(); expect(a.blind).toBeTruthy(); expect(a.advice).toBeTruthy(); }
    expect(doc.turns).toHaveLength(8);
    for (const t of doc.turns) expect(t.stars).toBeGreaterThanOrEqual(1);
    expect(doc.decades).toHaveLength(8);
    for (const d of doc.decades) { expect(d.years).toHaveLength(10); expect(d.summary).toMatch(/^大限四化/); }
    expect(doc.disclaimer).toMatch(/娛樂/);
    expect(mdocText(doc)).toMatch(/四、前八大限逐年/);
  });
  it('同天干的年份（相隔十年）句子不重複', () => {
    const ys = doc.decades.flatMap((d) => d.years);
    let same = 0, n = 0;
    for (const y of ys) { const z = ys.find((q) => q.year === y.year + 10); if (z) { n++; if (z.text === y.text) same++; } }
    expect(n).toBeGreaterThan(50); expect(same).toBe(0);
  });
  it('疊忌年份才會標「本限最重要年份」，每個大限最多一個', () => {
    for (const d of doc.decades) expect(d.years.filter((y) => y.text.startsWith('本限最重要年份')).length).toBeLessThanOrEqual(1);
    expect(doc.decades.some((d) => d.years.some((y) => y.key))).toBe(true);
  });
  it('出現祿解忌的寫法', () => {
    expect(doc.decades.flatMap((d) => d.years).some((y) => /祿解忌/.test(y.text))).toBe(true);
  });
});
