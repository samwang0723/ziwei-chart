import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei, type ZChart, type ZPalace, type ZStar } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, fortuneSpan, finalizePair } from '../src/lib/fortune';
import { jiFactors as jiPts, starNuance, jiLayerWeight } from '../src/lib/engine';
/** 引擎回傳點數；這裡的斷言沿用舊的規則單位（點數 ÷ JI_TO_POINTS） */
const jiFactors = (...a: Parameters<typeof jiPts>) => jiPts(...a).map((f) => ({ ...f, value: f.value / 12.5 }));
type JiLayer = { stem: string; weight: number; name: string };
import { JI_PALACE, JI_STRENGTH, JI_CITES, JI_LAYER } from '../src/kb/sihuaJi';
import { SIHUA } from '../src/lib/consts';
import { normQuote, bai } from '../src/kb/translate';

const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30 });
const zw = buildZiwei(nb.solarStr, nb.timeIndex, '男');
const bz = buildBazi(1983, 7, 23, 8, 30, '男');
const STEMS = '甲乙丙丁戊己庚辛壬癸'.split('');
const L = (stem: string, name = '流年', weight = 1): JiLayer => ({ stem, name, weight });
const loc = (c: ZChart, star: string) => c.palaces.find((p) => [...p.major, ...p.minor, ...p.adj].some((s) => s.name === star))!.index;
const clone = (c: ZChart): ZChart => ({ ...c, palaces: c.palaces.map((p) => ({ ...p, major: p.major.map((s) => ({ ...s })), minor: p.minor.map((s) => ({ ...s })), adj: p.adj.map((s) => ({ ...s })) })) });
const setBright = (c: ZChart, star: string, b: string) => { for (const p of c.palaces) for (const s of [...p.major, ...p.minor]) if (s.name === star) s.brightness = b; };
const fake = (branch: string, minor: string[] = [], major: [string, string][] = [], jiangqian = ''): ZPalace => {
  const st = (name: string, brightness = ''): ZStar => ({ name, type: '', brightness, birthHua: '', selfHua: [] });
  return { index: 0, branch, stem: '甲', name: '官祿', isBody: false, isSoul: false, major: major.map(([n, b]) => st(n, b)), minor: minor.map((n) => st(n)), adj: [], changsheng: '', boshi: '', jiangqian, suiqian: '', decadal: [0, 0], ages: [] };
};

describe('化忌依情況評分：入與沖', () => {
  it('每個宮位：忌入（含投入加成）比忌沖輕，沖才是主要罰分', () => {
    for (const [pn, r] of Object.entries(JI_PALACE)) {
      expect(r.in + r.eff, pn).toBeGreaterThan(r.chong);
      expect(r.chong, pn).toBeLessThan(-1);
      expect(Math.abs(r.in), pn).toBeLessThan(Math.abs(r.chong) + 1e-9);
    }
  });
  it('實際演算：官祿的忌入平均遠輕於忌沖，且入宮可以是中性偏正', () => {
    const ins: number[] = [], chongs: number[] = [];
    for (const stem of STEMS) for (let i = 0; i < 12; i++) {
      for (const f of jiFactors(zw, i, '官祿', '流官祿', [L(stem)])) {
        if (!f.label.startsWith('流年')) continue;
        if (/化忌入/.test(f.label)) ins.push(f.value); else if (/化忌沖/.test(f.label)) chongs.push(f.value);
      }
    }
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(ins.length).toBeGreaterThanOrEqual(8); expect(chongs.length).toBeGreaterThanOrEqual(8);
    expect(mean(ins)).toBeGreaterThan(mean(chongs) + 0.8);
    expect(Math.max(...ins), '官祿忌入遇廟旺可以不扣分甚至加分').toBeGreaterThan(-0.1);
    expect(Math.min(...chongs)).toBeLessThan(-1.2);
    expect(Math.min(...ins), '單一忌入官祿遠不到舊版的 -3.5').toBeGreaterThan(-2.2);
  });
  it('入財帛、田宅偏收藏，入命、疾厄偏壓力', () => {
    expect(JI_PALACE.財帛.tone).toBe('save'); expect(JI_PALACE.田宅.tone).toBe('save');
    expect(JI_PALACE.疾厄.tone).toBe('pressure'); expect(JI_PALACE.命宮.tone).toBe('pressure');
    expect(Math.abs(JI_PALACE.疾厄.in)).toBeGreaterThan(Math.abs(JI_PALACE.財帛.in));
    expect(Math.abs(JI_PALACE.命宮.in)).toBeGreaterThan(Math.abs(JI_PALACE.官祿.in));
  });
});

describe('化忌依情況評分：星曜廟旺陷', () => {
  it('同一個武曲化忌入官祿：落陷比廟旺扣得更多', () => {
    const at = loc(zw, '武曲');
    const val = (b: string) => { const c = clone(zw); setBright(c, '武曲', b); return jiFactors(c, at, '官祿', '流官祿', [L('壬')]).find((f) => f.label === '流年武曲化忌入流官祿')!.value; };
    const temple = val('廟'), plain = val('平'), fallen = val('陷');
    expect(JI_STRENGTH.廟).toBeLessThan(JI_STRENGTH.旺); expect(JI_STRENGTH.陷).toBeGreaterThan(JI_STRENGTH.平);
    expect(temple).toBeGreaterThan(plain); expect(plain).toBeGreaterThan(fallen);
    expect(temple - fallen).toBeGreaterThan(0.35);
  });
  it('忌沖也隨強度變化：陷時罰得比廟時重', () => {
    const at = loc(zw, '武曲'); const opp = (at + 6) % 12;
    const val = (b: string) => { const c = clone(zw); setBright(c, '武曲', b); return jiFactors(c, opp, '官祿', '流官祿', [L('壬')]).find((f) => f.label === '流年武曲化忌沖流官祿')!.value; };
    expect(val('陷')).toBeLessThan(val('廟') - 0.5);
  });
  it('星曜特例：太陰得垣緩和、陷地加重；武曲遇擎羊加重；貪狼四墓緩和、陷加重', () => {
    expect(starNuance(zw, '太陰', fake('亥'), '廟', '官祿').mult).toBeLessThan(starNuance(zw, '太陰', fake('未'), '陷', '官祿').mult);
    expect(starNuance(zw, '太陰', fake('亥'), '廟', '官祿').cites.map((c) => c.text)).toContain(JI_CITES.日月.text);
    expect(starNuance(zw, '太陰', fake('未'), '陷', '官祿').cites.map((c) => c.text)).toContain(JI_CITES.日月陷.text);
    const plain = starNuance(zw, '武曲', fake('子', [], [], ''), '旺', '財帛');
    const sheep = starNuance(zw, '武曲', fake('子', ['擎羊']), '旺', '財帛');
    const knife = starNuance(zw, '武曲', fake('子', ['擎羊'], [], '劫煞'), '旺', '財帛');
    expect(sheep.mult).toBeGreaterThan(plain.mult); expect(knife.mult).toBeGreaterThan(sheep.mult);
    expect(knife.cites.map((c) => c.text)).toContain(JI_CITES.武刀.text);
    expect(starNuance(zw, '武曲', fake('子'), '旺', '官祿').notes.join('')).toMatch(/事業|自我要求/);
    expect(starNuance(zw, '貪狼', fake('辰'), '廟', '官祿').mult).toBeLessThan(starNuance(zw, '貪狼', fake('巳'), '陷', '官祿').mult);
    expect(starNuance(zw, '巨門', fake('寅', [], [['太陽', '旺']]), '旺', '官祿').mult).toBeLessThan(starNuance(zw, '巨門', fake('寅'), '旺', '官祿').mult);
    expect(starNuance(zw, '廉貞', fake('亥'), '平', '官祿').mult).toBeLessThan(1);
  });
});

describe('化忌依情況評分：祿忌、雙忌', () => {
  // 找一個「流年忌入某宮、大限祿也在同宮、該宮沒有煞星」的組合
  function findLuJi() {
    for (const jiStem of STEMS) for (const luStem of STEMS) {
      const jiStar = SIHUA[jiStem][3], luStar = SIHUA[luStem][0];
      const at = loc(zw, jiStar);
      if (loc(zw, luStar) !== at) continue;
      const p = zw.palaces[at];
      if (p.minor.some((s) => ['擎羊', '陀羅', '火星', '鈴星', '地空', '地劫', '左輔', '右弼', '文昌', '文曲', '天魁', '天鉞', '祿存'].includes(s.name))) continue;
      if (SIHUA[zw.yearStem][3] === jiStar || SIHUA[zw.yearStem][0] === luStar || SIHUA[zw.yearStem].slice(0, 3).some((s) => loc(zw, s) === at)) continue;
      return { jiStem, luStem, at };
    }
    return null;
  }
  it('祿忌同宮：負面部分約減 35%', () => {
    const f = findLuJi();
    expect(f, '樣本盤應能找到祿忌同宮組合').toBeTruthy();
    const { jiStem, luStem, at } = f!;
    // 把本宮主星改為「平」，只測同宮化祿減 35%，不走祿忌同見（那條要主星廟旺）
    const c = clone(zw);
    const mains = c.palaces[at].major.length ? c.palaces[at].major : c.palaces[(at + 6) % 12].major;
    for (const s of mains) s.brightness = '平';
    const solo = jiFactors(c, at, '疾厄', '流疾厄', [L(jiStem)]).find((x) => x.label.startsWith('流年') && /化忌入/.test(x.label))!;
    const both = jiFactors(c, at, '疾厄', '流疾厄', [L(jiStem), L(luStem, '大限', 0.5)]).find((x) => x.label.startsWith('流年') && /化忌入/.test(x.label))!;
    expect(both.value).toBeGreaterThan(solo.value);
    expect(solo.value).toBeLessThan(0);
    // 疾厄 eff = 0.1，負面部分 × 0.65，容許投入加成的誤差
    expect(Math.abs(both.value) / Math.abs(solo.value)).toBeGreaterThan(0.5);
    expect(Math.abs(both.value) / Math.abs(solo.value)).toBeLessThan(0.78);
    expect(both.why).toMatch(/祿忌同宮/);
  });
  it('祿權與忌同宮又見煞星：不給減免（古書：橫發橫破）', () => {
    const f = findLuJi()!;
    const c = clone(zw);
    c.palaces[f.at].minor.push({ name: '擎羊', type: 'tough', brightness: '', birthHua: '', selfHua: [] });
    const solo = jiFactors(c, f.at, '疾厄', '流疾厄', [L(f.jiStem)]).find((x) => x.label.startsWith('流年') && /化忌入/.test(x.label))!;
    const both = jiFactors(c, f.at, '疾厄', '流疾厄', [L(f.jiStem), L(f.luStem, '大限', 0.5)]).find((x) => x.label.startsWith('流年') && /化忌入/.test(x.label))!;
    expect(both.value).toBeCloseTo(solo.value, 5);
    expect(both.why).toMatch(/有得有失/);
    expect(both.cites?.map((x) => x.text)).toContain(JI_CITES.祿權忌.text);
  });
  it('雙忌：生年忌與流年忌落同一宮，份量加重', () => {
    // Sam 生年癸 = 貪狼化忌；流年癸也使貪狼化忌，兩個忌疊在同一宮
    const at = loc(zw, '貪狼');
    const doubled = jiFactors(zw, at, '疾厄', '流疾厄', [L('癸')]).find((x) => x.label === '流年貪狼化忌入流疾厄')!;
    const single = jiFactors({ ...zw, yearStem: '甲' }, at, '疾厄', '流疾厄', [L('癸')]).find((x) => x.label === '流年貪狼化忌入流疾厄')!;
    expect(doubled.value).toBeLessThan(single.value);
    expect(doubled.value / single.value).toBeGreaterThan(1.1);
    expect(doubled.why).toMatch(/雙忌/);
  });
  it('三合派評分：自化忌（飛星技法）不計分', () => {
    for (const hit of zw.palaces) {
      const f = jiFactors(zw, hit.index, hit.name, '流' + hit.name, [L('癸')]).filter((x) => /自化/.test(x.label));
      expect(f).toEqual([]);
    }
  });
});

describe('化忌依情況評分：層級權重', () => {
  it('流年最強、大限中等、生年是背景，流月較小', () => {
    expect(JI_LAYER.流年主).toBeGreaterThan(JI_LAYER.大限);
    expect(JI_LAYER.大限).toBeGreaterThan(JI_LAYER.生年);
    expect(JI_LAYER.流月主).toBeLessThan(JI_LAYER.流年主);
    expect(jiLayerWeight('流年', 1)).toBeGreaterThan(jiLayerWeight('大限', 0.5));
    expect(jiLayerWeight('流年', 0.5)).toBeLessThan(jiLayerWeight('流年', 1));
    const at = loc(zw, '武曲');
    const abs = (name: string, w: number) => Math.abs(jiFactors({ ...zw, yearStem: '甲' }, at, '疾厄', '流疾厄', [L('壬', name, w)]).find((x) => x.label === `${name}武曲化忌入流疾厄`)!.value);
    // 生年改為固定 3～5 點（規則單位／12.5），一定比流年、大限輕
    expect(abs('生年', 0.5)).toBeLessThan(abs('流年', 1));
    expect(abs('生年', 0.5)).toBeLessThan(abs('大限', 0.5));
    expect(abs('流年', 1) / abs('大限', 0.5)).toBeGreaterThan(0.7); // 允許流年因祿忌同見多打一折
  });
});

describe('十年運：不重複疊加各年的流年忌', () => {
  const r = fortuneSpan(zw, bz, 2024, 2033, ['總運', '工作', '財運', '愛情'], 0.5, true);
  const work = r.cats.find((c) => c.key === '工作')!;
  const yearly = Array.from({ length: 10 }, (_, i) => fortune(zw, bz, 'year', { year: 2024 + i }, ['總運', '工作', '財運', '愛情']).cats.find((c) => c.key === '工作')!);
  it('十年工作分數以各年平均與結構分合成，沒有把三個流年忌相加', () => {
    expect(yearly).toHaveLength(10);
    expect(Math.abs(work.score - finalizePair(work.ziwei.score, work.score, 0.5).score)).toBeLessThanOrEqual(1);
    // 舊版：三個 -3.5 流年忌 + 大限忌疊在一起，這十年工作只有 26 分
    expect(work.score).toBeGreaterThan(33);
  });
  it('三個流年忌入流官祿各只列一次，並標上年份', () => {
    const ji = work.factors.filter((f) => /^流年.+化忌入流官祿/.test(f.label));
    const stars = ji.map((f) => f.label.replace(/^流年|化忌入流官祿.*$/g, '')).sort();
    expect(stars).toEqual(['太陰', '巨門', '武曲'].sort());
    for (const f of ji) { expect(f.years).toHaveLength(1); expect(f.label).toMatch(/（20\d\d年）$/); }
    expect(ji.find((f) => f.label.includes('太陰'))!.years).toEqual([2025]);
    expect(ji.find((f) => f.label.includes('巨門'))!.years).toEqual([2027]);
    expect(ji.find((f) => f.label.includes('武曲'))!.years).toEqual([2032]);
    // 同一條因子不會因為十年重複出現
    const labels = work.factors.map((f) => f.label);
    expect(new Set(labels).size).toBe(labels.length);
    // 大限忌也只出現一次（以出現的年份標註），不是每年一條
    expect(work.factors.filter((f) => /^大限貪狼化忌沖流官祿/.test(f.label))).toHaveLength(1);
  });
  it('十年清單裡每個化忌因子都有白話，年份用該年說明', () => {
    const ji = work.factors.filter((f) => /化忌/.test(f.label) && f.side === '紫微');
    expect(ji.length).toBeGreaterThan(3);
    for (const f of ji) expect(f.plain, f.label).toMatch(/^〔.+〕.+。$/);
    const wu = work.factors.find((f) => /^流年武曲化忌入流官祿/.test(f.label))!;
    expect(wu.plain).toMatch(/2032年/);
    expect(wu.plain).toMatch(/放不下|做出成績/);
  });
});

describe('化忌白話與依據', () => {
  it('流年武曲化忌入流官祿：投入與自我要求，不一定是壞事', () => {
    const y = fortune(zw, bz, 'year', { year: 2032 }, ['工作']).cats[0];
    const f = y.factors.find((x) => x.label === '流年武曲化忌入流官祿')!;
    expect(f).toBeTruthy();
    expect(f.plain).toMatch(/^〔(偏(投入|壓力|收藏)|高波動／勞而有獲)〕今年對工作特別放不下、想做出成績，壓力來自自我要求，不一定是壞事/);
    expect(f.plain).toMatch(/武曲化忌/);
    expect(f.value).toBeGreaterThan(-15);
  });
  it('每年每個化忌因子都有白話一行（抽 2020–2045 的工作／財運／愛情）', () => {
    let n = 0;
    for (let y = 2020; y <= 2045; y++) for (const r of fortune(zw, bz, 'year', { year: y }, ['工作', '財運', '愛情']).cats) {
      for (const f of r.factors.filter((x) => /化忌/.test(x.label) && x.side === '紫微')) { n++; expect(f.plain, `${y} ${f.label}`).toBeTruthy(); expect(f.why).toMatch(/算法：|自化/); }
    }
    expect(n).toBeGreaterThan(30);
  });
  it('依據引文逐字見於公版《紫微斗數全書》，且有白話翻譯', () => {
    const corpus = normQuote(fs.readdirSync('sources/corpus').map((f) => fs.readFileSync(path.join('sources/corpus', f), 'utf8')).join(''));
    for (const [k, c] of Object.entries(JI_CITES)) {
      expect(corpus.includes(normQuote(c.text)), `${k}: ${c.text}`).toBe(true);
      expect(bai(c.text), `${k} 白話`).toBeTruthy();
    }
  });
  it('一顆流年化忌不再把工作壓成個位數：2032 年工作不低於 20', () => {
    const y = fortune(zw, bz, 'year', { year: 2032 }, ['工作']).cats[0];
    expect(y.score).toBeGreaterThan(20);
  });
});
