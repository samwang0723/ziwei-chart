import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildBazi, ganzhiOf, tenGod } from '../src/lib/bazi';
import { analyzeSynastry, SYN_MIN, SYN_MAX, DIMS } from '../src/lib/baziSynastry';
import type { Gender } from '../src/lib/input';

/** 找一個日柱為指定干支的日期（正午出生，日柱不會被子時換日影響） */
function dateOfDay(gz: string, from = 1990): [number, number, number] {
  for (let t = Date.UTC(from, 0, 1); t < Date.UTC(from + 4, 0, 1); t += 86400000) {
    const d = new Date(t);
    const y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, dd = d.getUTCDate();
    if (ganzhiOf(y, m, dd).day === gz) return [y, m, dd];
  }
  throw new Error('no date for ' + gz);
}
const chartOfDay = (gz: string, gender: Gender, from = 1990) => { const [y, m, d] = dateOfDay(gz, from); return buildBazi(y, m, d, 12, 0, gender); };
const NOW = 2026;
const run = (a: ReturnType<typeof buildBazi>, b: ReturnType<typeof buildBazi>) => analyzeSynastry(a, b, { nowYear: NOW, nameA: '甲方', nameB: '乙方' });
const has = (r: ReturnType<typeof run>, id: string) => r.factors.find((f) => f.id === id);

describe('八字合婚：核心日柱關係', () => {
  it('日干五合 + 日支六合（甲子 × 己丑）同時加分', () => {
    const r = run(chartOfDay('甲子', '男'), chartOfDay('己丑', '女'));
    expect(chartOfDay('甲子', '男').pillars[2].gz).toBe('甲子');
    expect(has(r, 'ganhe')?.delta).toBe(8);
    expect(has(r, 'zhihe')?.delta).toBe(8);
    expect(has(r, 'ganhe')?.label).toContain('甲己合土');
    expect(has(r, 'zhihe')?.label).toContain('子丑合土');
    expect(r.aSeesB).toBe('正財');
    expect(r.bSeesA).toBe('正官');
  });
  it('日干相沖 + 日支六沖（甲子 × 庚午）明顯扣分，且分數低於五合六合組', () => {
    const good = run(chartOfDay('甲子', '男'), chartOfDay('己丑', '女'));
    const bad = run(chartOfDay('甲子', '男'), chartOfDay('庚午', '女'));
    expect(has(bad, 'zhichong')?.delta).toBe(-10);
    expect(has(bad, 'gankei')?.delta).toBe(-5);
    expect(has(bad, 'zhichong')?.label).toContain('子午沖');
    expect(bad.score).toBeLessThan(good.score - 15);
    expect(bad.minus.some((f) => f.id === 'zhichong')).toBe(true);
    expect(good.plus.some((f) => f.id === 'ganhe')).toBe(true);
  });
  it('日支相刑／相害／半合／暗合各自有對應因子', () => {
    expect(has(run(chartOfDay('甲子', '男'), chartOfDay('乙卯', '女')), 'zhixing')?.delta).toBe(-6); // 子卯刑
    expect(has(run(chartOfDay('甲子', '男'), chartOfDay('乙未', '女')), 'zhihai')?.delta).toBe(-6); // 子未害
    expect(has(run(chartOfDay('甲子', '男'), chartOfDay('丙辰', '女')), 'zhiban')?.delta).toBe(5); // 子辰半合
    expect(has(run(chartOfDay('甲寅', '男'), chartOfDay('乙丑', '女')), 'zhianhe')?.delta).toBe(4); // 寅丑暗合
  });
  it('日支相同：一般為伏吟加 1，自刑（午午）為 -3', () => {
    expect(has(run(chartOfDay('甲子', '男'), chartOfDay('丙子', '女')), 'zhisame')?.delta).toBe(1);
    expect(has(run(chartOfDay('甲午', '男'), chartOfDay('丙午', '女')), 'zhisame')?.delta).toBe(-3);
  });
  it('男命以財為妻星、女命以官殺為夫星：異性才加夫妻星，同性不加', () => {
    const mf = run(chartOfDay('甲子', '男'), chartOfDay('己丑', '女'));
    expect(has(mf, 'god-ab')?.label).toContain('妻星');
    expect(has(mf, 'god-ba')?.label).toContain('夫星');
    const mm = run(chartOfDay('甲子', '男'), chartOfDay('己丑', '男'));
    expect(has(mm, 'god-ab')?.label).not.toContain('妻星');
    expect(has(mm, 'god-ab')!.delta).toBeLessThan(has(mf, 'god-ab')!.delta);
  });
});

describe('八字合婚：對稱與不對稱', () => {
  it('總分、加扣分對調甲乙後不變；「幫助」報告則互換', () => {
    for (const [x, y] of [['甲子', '己丑'], ['壬子', '癸丑'], ['丙寅', '辛酉'], ['戊辰', '丁亥']] as const) {
      const a = chartOfDay(x, '男'), b = chartOfDay(y, '女');
      const r1 = analyzeSynastry(a, b, { nowYear: NOW, nameA: '甲', nameB: '乙' });
      const r2 = analyzeSynastry(b, a, { nowYear: NOW, nameA: '乙', nameB: '甲' });
      expect(r2.score).toBe(r1.score);
      expect(r2.helpAB.score).toBe(r1.helpBA.score);
      expect(r2.helpBA.score).toBe(r1.helpAB.score);
      expect(r2.aSeesB).toBe(r1.bSeesA);
    }
  });
  it('A→B 與 B→A 的幫助不一定相同（雙向獨立計算）', () => {
    let asym = 0;
    for (const [x, y] of [['壬子', '癸丑'], ['丙寅', '辛酉'], ['戊辰', '丁亥'], ['甲午', '己卯'], ['庚申', '乙巳']] as const) {
      const r = run(chartOfDay(x, '男'), chartOfDay(y, '女'));
      if (Math.abs(r.helpAB.score - r.helpBA.score) > 0.5) asym++;
    }
    expect(asym).toBeGreaterThanOrEqual(3);
  });
  it('十神互看互為對應：正財↔正官、食神↔偏印、傷官↔正印、比肩↔比肩', () => {
    const pairs: [string, string][] = [['正財', '正官'], ['偏財', '七殺'], ['食神', '偏印'], ['傷官', '正印'], ['比肩', '比肩'], ['劫財', '劫財']];
    const stems = '甲乙丙丁戊己庚辛壬癸';
    for (const a of stems) for (const b of stems) {
      const g = tenGod(a, b), h = tenGod(b, a);
      const p = pairs.find(([x]) => x === g) ?? pairs.find(([, y]) => y === g);
      if (p) expect([p[0], p[1]]).toContain(h);
    }
  });
});

describe('八字合婚：喜用互補與調候', () => {
  it('互為喜用時雙向加分，互為忌神時雙向扣分', () => {
    let seenXi = 0, seenJi = 0;
    let seed = 11; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const mk = (): ReturnType<typeof buildBazi> => buildBazi(1955 + Math.floor(rnd() * 55), 1 + Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28), Math.floor(rnd() * 24), 0, rnd() < 0.5 ? '男' : '女');
    for (let i = 0; i < 300; i++) {
      const r = run(mk(), mk());
      const ab = has(r, 'xiyong-ab')?.delta ?? 0, ba = has(r, 'xiyong-ba')?.delta ?? 0;
      if (has(r, 'mutual-xi')) { seenXi++; expect(ab).toBeGreaterThan(0); expect(ba).toBeGreaterThan(0); }
      if (has(r, 'mutual-ji')) { seenJi++; expect(ab).toBeLessThan(0); expect(ba).toBeLessThan(0); }
    }
    expect(seenXi).toBeGreaterThan(5); expect(seenJi).toBeGreaterThan(5);
  });
  it('Sam（1983-07-23 08:30 男）與同為水日主的對象：水旺互補寫進依據', () => {
    const sam = buildBazi(1983, 7, 23, 8, 30, '男');
    const r = run(sam, chartOfDay('癸丑', '女'));
    const f = has(r, 'xiyong-ab')!;
    expect(f.basis).toContain('日主水');
    expect(f.text).toContain('喜用');
    expect(r.a.pillars.map((p) => p.gz).join(' ')).toBe('癸亥 己未 壬子 甲辰');
  });
  it('一冷一熱的調候互補（冬生水旺 × 夏生火旺）比同寒組合得分高', () => {
    const cold = buildBazi(1984, 12, 20, 23, 30, '男'); // 冬生
    const hot = buildBazi(1990, 6, 28, 12, 0, '女'); // 夏生
    const cold2 = buildBazi(1993, 12, 25, 23, 30, '女');
    const rHot = run(cold, hot), rCold = run(cold, cold2);
    const c1 = has(rHot, 'climate')?.delta ?? 0, c2 = has(rCold, 'climate')?.delta ?? 0;
    expect(c1).toBeGreaterThan(c2);
  });
});

describe('八字合婚：邊界與品質', () => {
  it('同一個人：不丟錯、分數在範圍內、標示 samePerson', () => {
    const sam = buildBazi(1983, 7, 23, 8, 30, '男');
    const r = analyzeSynastry(sam, sam, { nowYear: NOW, nameA: '範例', nameB: '範例' });
    expect(r.samePerson).toBe(true);
    expect(r.score).toBeGreaterThanOrEqual(SYN_MIN); expect(r.score).toBeLessThanOrEqual(SYN_MAX);
    expect(r.a.name).not.toBe(r.b.name); // 同名會自動加（甲）（乙）
    expect(has(r, 'zhisame')).toBeTruthy();
  });
  it('極端出生資料（子時、1900 年代、2000 年代、閏月前後）不出錯、沒有 undefined/NaN', () => {
    const cs = [buildBazi(1901, 2, 4, 0, 0, '男'), buildBazi(2024, 2, 4, 16, 30, '女'), buildBazi(1999, 12, 31, 23, 59, '男'), buildBazi(2004, 2, 29, 0, 30, '女'), buildBazi(2087, 8, 8, 8, 8, '女')];
    for (const a of cs) for (const b of cs) {
      const r = analyzeSynastry(a, b, { nowYear: NOW });
      const s = JSON.stringify(r);
      expect(s).not.toContain('undefined'); expect(s).not.toContain('NaN'); expect(s).not.toContain('null');
      expect(r.years).toHaveLength(10);
    }
  });
  it('隨機 300 組：分數 20–98、平均落在 60–75、四個維度 25–98、爭執點 3–5 條、每段文字非空', () => {
    let seed = 5; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const mk = () => buildBazi(1950 + Math.floor(rnd() * 60), 1 + Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28), Math.floor(rnd() * 24), 0, rnd() < 0.5 ? '男' : '女');
    let sum = 0; const N = 300;
    for (let i = 0; i < N; i++) {
      const r = run(mk(), mk());
      expect(r.score).toBeGreaterThanOrEqual(SYN_MIN); expect(r.score).toBeLessThanOrEqual(SYN_MAX);
      for (const d of DIMS) { expect(r.dims[d]).toBeGreaterThanOrEqual(25); expect(r.dims[d]).toBeLessThanOrEqual(98); }
      expect(r.quarrels.length).toBeGreaterThanOrEqual(3); expect(r.quarrels.length).toBeLessThanOrEqual(5);
      for (const q of r.quarrels) { expect(q.title && q.why && q.scene && q.fix).toBeTruthy(); }
      expect(r.modes.length).toBeGreaterThanOrEqual(5); expect(r.intimacy.length).toBeGreaterThanOrEqual(6);
      for (const p of [...r.modes, ...r.intimacy]) expect(p.t.length).toBeGreaterThan(10);
      for (const f of r.factors) { expect(f.basis).toBeTruthy(); expect(f.text.length).toBeGreaterThan(8); expect(f.delta).not.toBe(0); }
      expect(r.helpAB.areas).toHaveLength(4); expect(r.helpBA.costs.length).toBeGreaterThan(0);
      sum += r.score;
    }
    const mean = sum / N;
    expect(mean).toBeGreaterThan(60); expect(mean).toBeLessThan(75);
  });
  it('總分 = 基準 64 + 各因子加減（夾 20–98）', () => {
    const r = run(chartOfDay('甲子', '男'), chartOfDay('己丑', '女'));
    const sum = r.factors.reduce((s, f) => s + f.delta, 0);
    expect(r.score).toBe(Math.max(20, Math.min(98, Math.round(64 + sum))));
    expect(r.plus.every((f) => f.delta > 0)).toBe(true); expect(r.minus.every((f) => f.delta < 0)).toBe(true);
    expect(r.share).toContain(String(r.score));
  });
  it('未來十年表從 nowYear 起連續 10 年，標籤只有四種', () => {
    const r = run(chartOfDay('甲子', '男'), chartOfDay('己丑', '女'));
    expect(r.years.map((y) => y.year)).toEqual(Array.from({ length: 10 }, (_, i) => NOW + i));
    for (const y of r.years) expect(['雙高', '雙低', '一高一低', '同行']).toContain(y.tag);
  });
  it('純八字：合婚引擎不引用紫微（iztro／ziwei）模組', () => {
    const src = readFileSync(new URL('../src/lib/baziSynastry.ts', import.meta.url), 'utf8');
    const imports = src.split('\n').filter((l) => l.startsWith('import'));
    expect(imports.join('\n')).not.toMatch(/iztro|ziwei|engine\/|windada/i);
  });
});

describe('八字合婚：親密與性愛契合（加強版）', () => {
  const sexOf = (a: ReturnType<typeof buildBazi>, b: ReturnType<typeof buildBazi>) => analyzeSynastry(a, b, { nowYear: NOW, nameA: '甲', nameB: '乙' }).sex;
  const ok = (s: string) => typeof s === 'string' && s.length >= 2 && !/undefined|NaN|null/.test(s);
  it('每位都有完整欄位：性慾強度 0–100、等級、依據、頻率、主導、方式、開關與地雷', () => {
    let seed = 3; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const mk = () => buildBazi(1950 + Math.floor(rnd() * 60), 1 + Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28), Math.floor(rnd() * 24), 0, rnd() < 0.5 ? '男' : '女');
    const tones = new Set<string>(), levels = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const s = sexOf(mk(), mk());
      for (const p of [s.a, s.b]) {
        expect(p.libido).toBeGreaterThanOrEqual(0); expect(p.libido).toBeLessThanOrEqual(100); expect(Number.isFinite(p.libido)).toBe(true);
        for (const k of ['level', 'frequency', 'initiative', 'need', 'dominance', 'style', 'tone'] as const) expect(ok(p[k])).toBe(true);
        expect(p.basis.length).toBeGreaterThan(0); p.basis.forEach((x) => expect(ok(x)).toBe(true));
        expect(p.turnOns.length).toBeGreaterThanOrEqual(3); expect(p.turnOffs.length).toBeGreaterThanOrEqual(2);
        [...p.turnOns, ...p.turnOffs].forEach((x) => expect(ok(x)).toBe(true));
        tones.add(p.tone); levels.add(p.level);
      }
      for (const k of ['compare', 'chemistry'] as const) expect(ok(s[k])).toBe(true);
      expect(s.blocks.length).toBeGreaterThan(0); s.blocks.forEach((x) => expect(ok(x)).toBe(true));
      expect(s.tips.length).toBeGreaterThanOrEqual(3); expect(s.tips.length).toBeLessThanOrEqual(4); s.tips.forEach((x) => expect(ok(x)).toBe(true));
      expect(JSON.stringify(s)).not.toMatch(/undefined|NaN/);
    }
    expect(tones.size).toBeGreaterThanOrEqual(3); expect(levels.size).toBeGreaterThanOrEqual(3);
  });
  it('不同命盤會得到不同的性慾強度與內容', () => {
    const s1 = sexOf(chartOfDay('壬子', '男'), chartOfDay('癸丑', '女'));
    const s2 = sexOf(chartOfDay('庚辰', '男'), chartOfDay('己亥', '女'));
    expect(s1.a.libido).not.toBe(s2.a.libido);
    expect(JSON.stringify(s1)).not.toBe(JSON.stringify(s2));
  });
  it('壬子日（自坐帝旺、桃花、紅豔）性慾強度高於一般命盤', () => {
    const s = sexOf(buildBazi(1983, 7, 23, 8, 30, '男'), chartOfDay('癸丑', '女'));
    expect(s.a.basis.join('')).toContain('帝旺');
    expect(s.a.basis.join('')).toContain('紅豔');
    expect(s.a.libido).toBeGreaterThan(75);
  });
  it('邊界：同一個人、女女、男男、極端出生都不出錯；同一人時甲乙強度一致', () => {
    const sam = buildBazi(1983, 7, 23, 8, 30, '男');
    const same = sexOf(sam, sam);
    expect(same.a.libido).toBe(same.b.libido);
    const cs = [buildBazi(1901, 2, 4, 0, 0, '女'), buildBazi(2024, 2, 4, 16, 30, '女'), buildBazi(1999, 12, 31, 23, 59, '男'), buildBazi(2004, 2, 29, 0, 30, '男')];
    for (const a of cs) for (const b of cs) expect(JSON.stringify(sexOf(a, b))).not.toMatch(/undefined|NaN|null/);
  });
  it('性愛加強版不影響合婚總分', () => {
    const r = analyzeSynastry(chartOfDay('甲子', '男'), chartOfDay('己丑', '女'), { nowYear: NOW, nameA: '甲', nameB: '乙' });
    const sum = r.factors.reduce((s, f) => s + f.delta, 0);
    expect(r.score).toBe(Math.max(20, Math.min(98, Math.round(64 + sum))));
  });
});
