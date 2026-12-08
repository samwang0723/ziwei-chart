/**
 * T-16：七段管線（src/lib/engine/）的規則測試。取代舊的 stackroute／stackroute2 測試。
 * 只用合成命盤（固定參數），與任何人的事件無關。
 */
import { describe, it, expect } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei, horoscope, opposite } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { SIHUA } from '../src/lib/consts';
import { fortune, ziweiDecades, SPAN_STRUCT_W, SCORE_SCALE, MAIN_CATS, CAT_PALACES } from '../src/lib/fortune';
import {
  CFG, makeFrame, buildFrame, placeHua, huaEffects, stackMultOf, stackTag, tripleStack, loadLabel, spillTerms, statOf,
  softCap, saturate, axesOf, scorePeriod, decadeRaw, catVolatility, type Factor,
} from '../src/lib/engine';
import { buildMDoc } from '../src/lib/mschool';

const mk = (y: number, m: number, d: number, h: number, mi: number, g: '男' | '女') => {
  const nb = normalizeBirth({ calendar: 'solar', year: y, month: m, day: d, hour: h, minute: mi } as any);
  return { c: buildZiwei(nb.solarStr, nb.timeIndex, g), bz: buildBazi(y, m, d, h, mi, g) };
};
const CHARTS = [mk(1990, 3, 15, 12, 0, '女'), mk(1972, 11, 2, 6, 0, '男'), mk(1995, 8, 20, 20, 0, '男'), mk(1961, 1, 30, 3, 0, '女'), mk(1983, 6, 9, 9, 0, '男'), mk(1978, 4, 27, 16, 0, '女')];
const ALL = ['總運', '工作', '財運', '愛情', '健康', '家庭', '人際'] as any;
const yearsOf = (c: any, n = 70) => { const b = Number(c.solarDate.split('-')[0]); return Array.from({ length: n }, (_, i) => b + 10 + i); };

describe('① 四化落點與疊化', () => {
  it('雙疊祿權科 1.8／1.5／1.4，三疊 2.2／1.8／1.6，忌不在這裡', () => {
    expect(stackMultOf('祿', 2)).toBe(1.8); expect(stackMultOf('權', 2)).toBe(1.5); expect(stackMultOf('科', 2)).toBe(1.4);
    expect(stackMultOf('祿', 3)).toBe(2.2); expect(stackMultOf('權', 3)).toBe(1.8); expect(stackMultOf('科', 3)).toBe(1.6);
    expect(stackMultOf('忌', 3)).toBe(1); expect(stackMultOf('祿', 1)).toBe(1);
    expect(stackTag(3, '權')).toBe('三權'); expect(stackTag(2, '權')).toBe('疊權'); expect(stackTag(3, '忌')).toBe('三忌'); expect(stackTag(2, '忌')).toBe('雙忌');
  });
  it('三疊只在流年＝大限＝生年天干時成立', () => {
    const { c } = CHARTS[0];
    expect(tripleStack(makeFrame(c, [{ stem: c.yearStem, weight: 1, name: '流年' }, { stem: c.yearStem, weight: 0.5, name: '大限' }], 0))).toBe(true);
    const other = ['甲', '乙', '丙'].find((s) => s !== c.yearStem)!;
    expect(tripleStack(makeFrame(c, [{ stem: other, weight: 1, name: '流年' }, { stem: c.yearStem, weight: 0.5, name: '大限' }], 0))).toBe(false);
    const ps = placeHua(makeFrame(c, [{ stem: c.yearStem, weight: 1, name: '流年' }, { stem: c.yearStem, weight: 0.5, name: '大限' }], 0));
    expect(ps.filter((p) => p.layer.name === '流年').every((p) => p.stackN === 3)).toBe(true);
  });
  it('流命＝上一層命宮時，上一層落在命宮的四化（含對宮忌沖命）視同本期（取代舊的流命疊大命加分）', () => {
    const { c } = CHARTS[1];
    for (const stem of Object.keys(SIHUA)) {
      const at = placeHua(makeFrame(c, [{ stem: '甲', weight: 1, name: '流年' }, { stem, weight: 0.7, name: '大限' }], 0)).find((p) => p.layer.name === '大限')!.at;
      const ps = placeHua(makeFrame(c, [{ stem: '甲', weight: 1, name: '流年' }, { stem, weight: 0.7, name: '大限' }], at, { upperMing: at }));
      for (const p of ps.filter((x) => x.layer.name === '大限')) expect(p.promoted).toBe(p.at === at || (p.hua === '忌' && p.at === opposite(at)));
      for (const p of ps.filter((x) => x.promoted)) expect(p.weight).toBe(1);
    }
  });
});

describe('③ 化忌只有一個減傷', () => {
  it('同宮接應、祿忌同見、權忌交戰取最大、不相乘（減傷比例不超過三者的最大值）', () => {
    const R = CFG.ji.relief; const top = Math.max(R.同宮上限, R.祿忌同見, R.權忌交戰);
    let n = 0; const kinds = new Set<string>();
    for (const { c } of CHARTS) for (const y of yearsOf(c, 40)) {
      const f = buildFrame(c, 'year', `${y}-7-1`);
      for (const e of huaEffects(f, placeHua(f)).values()) if (e.ji) {
        n++; expect(e.ji.relief.frac).toBeLessThanOrEqual(top + 1e-9); expect(e.ji.relief.frac).toBeGreaterThanOrEqual(0);
        if (e.ji.relief.kind) kinds.add(e.ji.relief.kind);
        if (e.ji.relief.kind === '權忌交戰') expect(e.ji.relief.frac).toBe(R.權忌交戰);
        if (e.ji.relief.kind === '祿忌同見') expect(e.ji.relief.frac).toBe(R.祿忌同見);
      }
    }
    expect(n).toBeGreaterThan(200); expect(kinds.size).toBeGreaterThanOrEqual(2);
  }, 300000);
  it('同一顆忌不論從哪一類讀，強度（標準點數）都一樣', () => {
    const { c } = CHARTS[2];
    const f = buildFrame(c, 'year', '2030-7-1');
    const e1 = huaEffects(f, placeHua(f)), e2 = huaEffects(f, placeHua(f));
    for (const [k, e] of e1) expect(e2.get(k)!.pts).toBeCloseTo(e.pts, 9);
  });
});

describe('④ 分派', () => {
  it('權忌交戰：那顆忌本身標（權忌交戰），工作、人際各有一條摩擦，並寫入說明', () => {
    let found = 0;
    for (const { c, bz } of CHARTS) for (const y of yearsOf(c)) {
      const S = scorePeriod(c, 'year', `${y}-7-1`, ALL);
      const clash = [...S.effects.values()].find((e) => e.ji?.relief.kind === '權忌交戰'); if (!clash) continue;
      found++;
      const r = fortune(c, bz, 'year', { year: y }, ALL);
      const lbl = `${clash.p.layer.name}${clash.p.star}化忌`;
      for (const f of r.cats.flatMap((x) => x.factors).filter((f) => f.label.startsWith(lbl))) expect(f.label).toMatch(/權忌交戰/);
      expect(r.cats.find((x) => x.key === '工作')!.factors.some((f) => f.label.startsWith('〔權忌交戰〕'))).toBe(true);
      expect(r.cats.find((x) => x.key === '人際')!.factors.some((f) => f.label.startsWith('〔權忌交戰〕'))).toBe(true);
      expect(r.load?.notes?.some((n) => n.startsWith('權忌交戰'))).toBe(true);
      if (found >= 4) return;
    }
    expect(found).toBeGreaterThan(0);
  }, 300000);
  it('三盤疊宮與落宮論事：總運不加落宮論事；財運的化忌只看本命財帛／田宅；家庭的化忌落六親宮標（六親）；跨類別轉移合計在軟上限內', () => {
    let kin = 0, threePlate = 0;
    for (const { c, bz } of CHARTS) for (const y of [2000, 2006, 2012, 2018, 2024, 2030]) {
      const r = fortune(c, bz, 'year', { year: y }, ALL);
      for (const x of r.cats) {
        const fs = x.factors.filter((f) => /^〔(三盤疊宮|落宮論事|權忌交戰|煞坐流命)〕|（六親）$/.test(f.label));
        expect(Math.abs(fs.reduce((a, f) => a + f.value, 0))).toBeLessThanOrEqual(CFG.saturation.route + 0.1);
        if (x.key === '財運') for (const f of fs.filter((f) => /^〔落宮論事〕.*化忌/.test(f.label))) expect(f.label).toMatch(/本命(財帛|田宅)/);
        if (x.key === '總運') expect(fs.filter((f) => /^〔落宮論事〕/.test(f.label)).length).toBe(0);
        if (x.key === '家庭') kin += fs.filter((f) => /化忌.*（六親）$/.test(f.label)).length;
        threePlate += fs.filter((f) => f.label.startsWith('〔三盤疊宮〕')).length;
      }
    }
    expect(kin).toBeGreaterThan(0);
    expect(threePlate).toBeGreaterThan(0);
  }, 300000);
  it('第 11 版（V4）公理：對宮開放化權化科照、雙忌不給正分、單領域雙軸標示大破大立／劇變', () => {
    const { c } = CHARTS[0];
    let qkZhao = 0;
    for (const y of [2016, 2018, 2020, 2022, 2024, 2026, 2028]) {
      const S = scorePeriod(c, 'year', `${y}-7-1`, ALL);
      for (const fs of Object.values(S.byCat)) for (const f of fs ?? []) {
        if (/化[權科]照/.test(f.label) && f.value > 0) qkZhao++;
        if (f.stackJi) expect(f.value, f.label).toBeLessThanOrEqual(0);
      }
    }
    expect(qkZhao).toBeGreaterThan(0);
    expect(catVolatility(4, 4, 65)?.tag).toBe('大破大立');
    expect(catVolatility(4, 4, 35)?.tag).toBe('劇變・轉機並見');
    expect(catVolatility(4, 4, 50)?.tag).toBe('劇變・吉凶拉扯');
    expect(catVolatility(4, 1, 65)).toBeUndefined();
  });
  it('煞坐流命：無制化用 ×0.6/×0.4、有制化無忌用 ×0.8/×0.2，健康一條〔煞坐流命〕；流月不套用', () => {
    let found = 0; let foundRelieved = 0;
    for (const { c, bz } of CHARTS.slice(0, 3)) for (const y of yearsOf(c, 24)) {
      const r = fortune(c, bz, 'year', { year: y }, MAIN_CATS);
      const totF = r.cats.find((x) => x.key === '總運')!.factors;
      if (!totF.some((f) => /煞坐流命/.test(f.label))) continue;
      found++;
      if (totF.some((f) => /煞坐流命 ×0\.8/.test(f.label))) foundRelieved++;
      const hf = r.cats.find((x) => x.key === '健康')!.factors.filter((f) => f.label.startsWith('〔煞坐流命〕'));
      expect(hf.length).toBe(1); expect(hf[0].value).toBeLessThan(0);
    }
    expect(found).toBeGreaterThan(3);
    expect(foundRelieved).toBeGreaterThan(0);
    const r = fortune(CHARTS[1].c, CHARTS[1].bz, 'month', { year: 2030, lunarMonth: 5 }, MAIN_CATS);
    expect(r.cats.flatMap((x) => x.factors).some((f) => /煞坐流命/.test(f.label))).toBe(false);
  }, 300000);
  it('六煞星條件判斷：流羊陀遇祿權／廟旺制化減免、忌煞交沖不減免；原局六煞看甲級主星亮度與火金相剋', () => {
    let relievedFlow = 0; let rawOrJiFlow = 0;
    for (const { c, bz } of CHARTS.slice(0, 3)) for (const y of yearsOf(c, 24)) {
      const r = fortune(c, bz, 'year', { year: y }, MAIN_CATS);
      for (const f of r.cats.flatMap((x) => x.factors)) {
        if (!/^(運羊|運陀|流羊|流陀)入/.test(f.label)) continue;
        if (f.why.includes('制化')) {
          relievedFlow++;
          expect(Math.abs(f.value)).toBeLessThan(6);
        } else {
          rawOrJiFlow++;
        }
      }
    }
    expect(relievedFlow).toBeGreaterThan(0);
    expect(rawOrJiFlow).toBeGreaterThan(0);
  }, 300000);
  it('舊的重複規則已移除：沒有〔流命星曜〕〔流命疊大命〕〔祿解忌〕或十年主題的類別份', () => {
    for (const { c, bz } of CHARTS.slice(0, 2)) {
      for (const y of yearsOf(c, 30)) for (const f of fortune(c, bz, 'year', { year: y }, MAIN_CATS).cats.flatMap((x) => x.factors)) expect(f.label).not.toMatch(/〔流命星曜〕|〔流命疊大命〕|〔祿解忌〕/);
      for (const d of ziweiDecades(c).slice(0, 8)) for (const f of fortune(c, bz, 'decade', { decadeIndex: d.index, structural: true } as any, ALL).cats.flatMap((x) => x.factors)) expect(f.label).not.toMatch(/大限命宮走本命|大限命宮走來因宮/);
    }
  }, 300000);
  it('每條動態因子都帶來源 src；四化類因子帶 layer', () => {
    const { c } = CHARTS[0];
    const S = scorePeriod(c, 'year', '2026-7-1', ALL);
    for (const f of Object.values(S.byCat).flat() as Factor[]) {
      if (f.base) continue;
      expect(f.src, f.label).toBeTruthy();
      if (/化[祿權科忌](入|照|會|沖)/.test(f.label) && !/宮干/.test(f.label)) expect(f.layer, f.label).toBeTruthy();
    }
  });
});

describe('飽和', () => {
  it('軟上限 C·tanh(S/C)：小量幾乎不變、大量趨近 ±C、方向不變', () => {
    expect(softCap(1, 12)).toBeCloseTo(1, 1);
    expect(softCap(100, 12)).toBeLessThan(12); expect(softCap(100, 12)).toBeGreaterThan(11.9);
    expect(softCap(-100, 12)).toBeGreaterThan(-12);
    const out = saturate([{ label: 'a', value: 20, why: '' }, { label: 'b', value: 10, why: '' }], 10, 'x');
    expect(out[0].value / out[1].value).toBeCloseTo(2, 1);
    expect(out[0].value + out[1].value).toBeLessThanOrEqual(10);
  });
});

describe('⑤ 吉凶雙軸', () => {
  it('兩軸都過門檻才標；吉 ≥ 凶 為高承重，否則高波動', () => {
    expect(loadLabel(10, 10, { g: 5, x: 5 }).kind).toBe('高承重');
    expect(loadLabel(6, 10, { g: 5, x: 5 }).kind).toBe('高波動');
    expect(loadLabel(10, 2, { g: 5, x: 5 }).kind).toBeUndefined();
    expect(loadLabel(10, 10).kind).toBeUndefined();
    expect(loadLabel(10, 10, { g: 5, x: 5 }).text).toMatch(/不是衰運/);
  });
  it('同一個來源事件只算一次（取各類中最強的讀法）', () => {
    const byCat: any = { 工作: [{ label: 'a', value: 10, why: '', src: 'X' }], 財運: [{ label: 'b', value: 6, why: '', src: 'X' }, { label: 'c', value: -5, why: '', src: 'Y' }], 總運: [{ label: 'd', value: 50, why: '', base: true }] };
    const ax = axesOf(byCat);
    expect(ax.g).toBeCloseTo(10 / CFG.unit); expect(ax.x).toBeCloseTo(5 / CFG.unit);
  });
  it('門檻凍結在 scoreScale（四個層級），結果附在年運與十年', () => {
    for (const lv of ['day', 'month', 'year', 'decade']) expect(SCORE_SCALE.load?.[lv]?.g).toBeGreaterThan(0);
    const { c, bz } = CHARTS[0];
    expect(fortune(c, bz, 'year', { year: 2020 }).load).toBeTruthy();
    expect(fortune(c, bz, 'decade', { decadeIndex: ziweiDecades(c)[3].index }).load).toBeTruthy();
  });
});

describe('⑥ 合成', () => {
  it('總運外溢對稱：某類 +z 往上帶與 −z 往下拉的量相同', () => {
    const base = Object.fromEntries((['工作', '財運', '愛情', '健康', '家庭'] as const).map((k) => [k, statOf('year', k)[0]]));
    const mkO = (k: string, dz: number) => Object.entries(base).map(([cat, raw]) => ({ cat: cat as any, raw: cat === k ? raw + dz * statOf('year', cat as any)[1] : raw }));
    const up = spillTerms(mkO('工作', 1.5), 'year'), down = spillTerms(mkO('工作', -1.5), 'year');
    expect(up.delta).toBeGreaterThan(0); expect(up.delta).toBeCloseTo(-down.delta, 6);
    const h = spillTerms(mkO('健康', 1.5), 'year');
    expect(h.delta).toBeCloseTo(up.delta * CFG.spill.weights.健康, 6);
  });
  it('十年＝大限結構 50%＋各年（扣掉大限層）平均 50%；大限四化只算一次', () => {
    expect(SPAN_STRUCT_W).toBe(CFG.decade.structW);
    const { c, bz } = CHARTS[1]; const d = ziweiDecades(c)[3];
    const r = fortune(c, bz, 'decade', { decadeIndex: d.index }, ALL);
    const st = fortune(c, bz, 'decade', { decadeIndex: d.index, structural: true, anchorDate: `${d.startYear}-7-1`, startYear: d.startYear, endYear: d.startYear } as any, ALL);
    for (const k of ['工作', '財運'] as const) {
      const ys = r.yearResults!.map((y) => y.cats.find((x) => x.key === k)!.ziwei);
      expect(ys.some((z) => Math.abs(z.rawUpper ?? 0) > 0)).toBe(true);
      const want = decadeRaw(st.cats.find((x) => x.key === k)!.ziwei.raw!, ys.map((z) => z.raw! - (z.rawUpper ?? 0)));
      expect(r.cats.find((x) => x.key === k)!.ziwei.raw).toBeCloseTo(want, 2);
    }
  });
  it('年運不再有 40 分下限；高承重／高波動只是標籤', () => {
    let n = 0;
    for (const { c, bz } of CHARTS) for (const y of yearsOf(c)) {
      const r = fortune(c, bz, 'year', { year: y }, MAIN_CATS);
      if (!r.load?.kind) continue;
      n++; expect((r.load as any).floored).toBeUndefined();
      expect(r.load.risk!.length + r.load.good!.length).toBeGreaterThan(0);
    }
    expect(n).toBeGreaterThan(0);
  }, 300000);
  it('每類運限宮位只來自 engine.json cats', () => { expect(CAT_PALACES).toBe(CFG.cats); });
});

describe('命書：壓力年的四段文字與重點對照', () => {
  it('壓力年有好的一面、差的根源、實際體感、應對策略；兩年以上才出重點對照', () => {
    let seen = 0;
    for (const { c, bz } of CHARTS.slice(0, 4)) {
      const doc = buildMDoc(c, bz);
      for (const d of doc.decades) {
        const ps = d.years.filter((y) => y.pressure);
        for (const y of ps) { seen++; const p = y.pressure!; expect(p.good.length && p.root.length && p.plan.length).toBeTruthy(); expect(p.feel.length).toBeGreaterThan(0); expect(y.text).not.toMatch(/宜守之年/); }
        if (ps.length >= 2) expect(d.contrast!.length).toBe(ps.length); else expect(d.contrast).toBeUndefined();
      }
    }
    expect(seen).toBeGreaterThan(0);
  }, 300000);
});
