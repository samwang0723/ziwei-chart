import { describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { energyLabel, energyHeight, energyRatio, energyClass, isDefiniteJi, isDefiniteLu, fortune, weekDays, lunarMonthDays, viewCat, type CatKey, type Factor } from '../src/lib/fortune';
import { monthAxisLabels } from '../src/ui/MonthEnergyChart';

function chart(y: number, m: number, d: number, h: number, mi: number, g: '男' | '女') {
  const nb = normalizeBirth({ calendar: 'solar', year: y, month: m, day: d, hour: h, minute: mi });
  return { zw: buildZiwei(nb.solarStr, nb.timeIndex, g), bz: buildBazi(y, m, d, h, mi, g) };
}

const jiChong: Factor = { label: '流日天同化忌沖命宮', value: -2, why: '忌沖', plain: '〔偏波動〕從對宮沖入。', side: '紫微' };
const luIn: Factor = { label: '流日紫微化祿入命宮', value: 3, why: '化祿入', side: '紫微' };
const jiGan: Factor = { label: '流日丙（偏財，忌）', value: -1.2, why: '忌神', side: '八字' };
const luGan: Factor = { label: '流日壬（比肩，喜用）', value: 1.2, why: '喜用', side: '八字' };
const qingJi: Factor = { label: '大運乙（傷官，輕忌）', value: -0.4, why: '輕忌', side: '八字' };
const jiRu: Factor = { label: '流日廉貞化忌入命宮', value: -0.5, why: '化忌入', plain: '〔偏投入〕放不下。', side: '紫微' };

describe('確定的喜忌驅動', () => {
  it('化忌沖、忌神、沖日支是確定忌；化忌入偏投入與輕忌不是', () => {
    expect(isDefiniteJi(jiChong)).toBe(true);
    expect(isDefiniteJi(jiGan)).toBe(true);
    expect(isDefiniteJi({ label: '流日午沖日支子', value: -0.7, why: '', side: '八字' })).toBe(true);
    expect(isDefiniteJi(qingJi)).toBe(false);
    expect(isDefiniteJi(jiRu)).toBe(false);
    expect(isDefiniteLu(luIn)).toBe(true);
    expect(isDefiniteLu(luGan)).toBe(true);
    expect(isDefiniteLu({ label: '流日貪狼化祿會命宮', value: 1.2, why: '', side: '紫微' })).toBe(false);
    expect(isDefiniteLu({ ...luIn, label: '流日太陽化忌入命宮' })).toBe(false);
    expect(isDefiniteLu({ label: '日祿入流命宮', value: 2, why: '', side: '紫微' })).toBe(false);
    expect(isDefiniteLu({ label: '流月庚（偏印，喜用）', value: 1.2, why: '', side: '八字' })).toBe(false);
    expect(isDefiniteLu({ label: '流日丑藏癸（劫財，喜用）', value: 0.4, why: '', side: '八字' })).toBe(false);
    expect(isDefiniteJi({ label: '流日戌藏丁（正財，忌）', value: -0.4, why: '', side: '八字' })).toBe(false);
  });
});

describe('能量正／負／混合分類', () => {
  it('沒有確定驅動時，即使 7:3、2:8 也是黃，並標比例', () => {
    expect(energyLabel(7, 3).tone).toBe('mix');
    expect(energyLabel(7, 3).label).toBe('7:3');
    expect(energyLabel(2, 8).tone).toBe('mix');
    expect(energyLabel(2, 8).label).toBe('2:8');
    expect(energyLabel(5, 5).tone).toBe('mix');
    expect(energyLabel(5, 5).label).toBe('5:5');
    expect(energyLabel(3, 7).tone).toBe('mix');
    expect(energyLabel(0, 3).tone).toBe('mix');
  });

  it('低於 5:5 且有確定忌為青；高於 5:5 且有確定喜為紅；5:5 即使有忌仍是黃', () => {
    const neg = energyClass(2, 6, 30, [jiGan]);
    expect(neg.tone).toBe('neg');
    expect(neg.label).toBe('強');
    expect(neg.why).toMatch(/負能量：流日丙/);
    const pos = energyClass(8, 1, 90, [luIn]);
    expect(pos.tone).toBe('pos');
    expect(pos.label).toBe('暴強');
    expect(pos.why).toMatch(/正能量：流日紫微化祿入命宮/);
    const flat = energyClass(5, 5, 50, [jiGan, luIn]);
    expect(flat.tone).toBe('mix');
    expect(flat.label).toBe('5:5');
  });

  it('紅、青只標次強／強／暴強，從不標平或比例；黃一律標比例', () => {
    const rows = [
      energyClass(8, 1, 90, [luIn]),
      energyClass(6, 2, 72, [luGan]),
      energyClass(3, 1, 58, [luGan]),
      energyClass(2, 8, 28, [jiChong]),
      energyClass(1, 6, 35, [jiGan]),
      energyClass(0.5, 0.8, 48, [jiGan]),
      energyClass(5, 5, 55),
      energyClass(7, 3, 70),
      energyClass(3, 7, 40),
      energyClass(2, 8, 30),
      energyClass(0.2, 0.2, 50),
    ];
    for (const r of rows) {
      if (r.tone === 'mix') {
        expect(r.label, `黃 ${r.ratio}`).toMatch(/^\d+:\d+$/);
        expect(r.label).not.toBe('平');
      } else {
        expect(['次強', '強', '暴強']).toContain(r.label);
        expect(r.label).not.toMatch(/:/);
        expect(r.label).not.toBe('平');
      }
    }
  });

  it('柱高跟分數單調：分數越高柱越高', () => {
    const a = energyClass(8, 1, 90, [luIn]);
    const b = energyClass(5, 5, 55);
    const c = energyClass(2, 8, 20, [jiGan]);
    expect(a.height).toBeGreaterThan(b.height);
    expect(b.height).toBeGreaterThan(c.height);
    expect(a.height).toBe(90);
    expect(c.height).toBe(20);
    expect(energyHeight(8, 0, 'pos', 90, [luIn])).toBe(90);
  });

  it('月運橫軸只標月初、月末與大約每週一天', () => {
    expect(monthAxisLabels(30)).toEqual([0, 7, 14, 21, 29]);
    expect(monthAxisLabels(29)).toEqual([0, 7, 14, 21, 28]);
    expect(monthAxisLabels(1)).toEqual([0]);
  });

  it('桌機繪圖區夠寬時橫軸刻度更密', () => {
    expect(monthAxisLabels(30, 800)).toEqual([0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 29]);
    expect(monthAxisLabels(30, 400).length).toBeGreaterThan(monthAxisLabels(30).length);
    expect(monthAxisLabels(30, 400)[0]).toBe(0);
    expect(monthAxisLabels(30, 400).at(-1)).toBe(29);
  });

  it('典型月份裡紅、青、黃都有合理比例', () => {
    const people = [
      chart(1983, 7, 23, 8, 30, '男'),
      chart(1968, 2, 29, 4, 30, '男'),
      chart(1975, 4, 1, 9, 0, '男'),
      chart(1988, 1, 8, 11, 11, '男'),
      chart(1992, 2, 14, 20, 20, '男'),
      chart(1999, 8, 8, 8, 8, '女'),
      chart(2005, 4, 22, 19, 15, '男'),
      chart(2011, 11, 30, 2, 45, '女'),
    ];
    const cats: CatKey[] = ['總運', '工作', '財運', '愛情', '健康'];
    const days = lunarMonthDays(2026, 10);
    const counts = { pos: 0, neg: 0, mix: 0 };
    let disagree = 0;
    let n = 0;
    for (const { zw, bz } of people) {
      for (const d of days) {
        const r = fortune(zw, bz, 'day', { date: d.date }, cats);
        for (const c of r.cats) {
          counts[c.tone]++;
          n++;
          if (c.tone === 'pos' && c.score < 45) disagree++;
          if (c.tone === 'neg' && c.score > 55) disagree++;
          if (c.tone === 'mix') expect(c.label).toMatch(/^\d+:\d+$/);
          else expect(['次強', '強', '暴強']).toContain(c.label);
        }
      }
    }
    const pct = (k: keyof typeof counts) => counts[k] / n;
    expect(n).toBeGreaterThan(200);
    // 低於 5:5 才可能出青，且須有確定忌，青會少於紅；黃佔有傾斜但缺驅動、以及 5:5 的日子。
    expect(pct('pos'), `pos=${pct('pos').toFixed(3)}`).toBeGreaterThanOrEqual(0.28);
    expect(pct('pos')).toBeLessThanOrEqual(0.62);
    expect(pct('neg'), `neg=${pct('neg').toFixed(3)}`).toBeGreaterThanOrEqual(0.04);
    expect(pct('neg')).toBeLessThanOrEqual(0.25);
    expect(pct('mix'), `mix=${pct('mix').toFixed(3)}`).toBeGreaterThanOrEqual(0.25);
    expect(pct('mix')).toBeLessThanOrEqual(0.58);
    expect(disagree / n).toBeLessThan(0.12);
  }, 20000);

  it('Sam 12.14–12.20 只看八字：平與無驅動的傾斜為黃，低於 5:5 且有忌為青', () => {
    const { zw, bz } = chart(1983, 7, 23, 8, 30, '男');
    const days = weekDays('2026-12-14');
    expect(days[0].md).toBe('12.14');
    const rows = days.map((d) => viewCat(fortune(zw, bz, 'day', { date: d.date }, ['總運']).cats[0], '八字'));
    const labs = rows.map((c, i) => `${days[i].wd}:${c.label}:${c.tone}:${energyRatio(c.pos, c.neg)}`);
    // 一二三：高於 5:5 且流日喜用 → 紅。週四偏多但流日本氣是忌、沒有確定喜用 → 黃。
    expect(rows.slice(0, 3).every((c) => c.tone === 'pos')).toBe(true);
    expect(rows[3].tone).toBe('mix');
    expect(rows[3].label).toMatch(/^\d:\d$/);
    // 五六日：吉凶比偏負或持平；週日流日忌神且低於 5:5 → 青。
    expect(rows.slice(4).every((c) => c.tone === 'neg' || c.tone === 'mix')).toBe(true);
    expect(rows[6].tone).toBe('neg');
    expect(rows.every((c) => c.label !== '平')).toBe(true);
    expect(rows.filter((c) => c.tone === 'neg').every((c) => c.energyWhy?.includes('負能量'))).toBe(true);
    expect(labs.join(' | ')).toBeTruthy();
  });
});
