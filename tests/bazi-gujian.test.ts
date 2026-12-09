import { describe, it, expect } from 'vitest';
import { buildBazi } from '../src/lib/bazi';
import { deriveChart, buildBaziReport, evaluateYear } from '../src/lib/bazi-analysis';
import { kongQuotes, gejuQuotes, dayunQuotes, yearQuotes, rishiQuotes, type RishiTable } from '../src/lib/bazi-analysis/gujian';
import RISHI from '../src/kb/sanmingRishi.json';
import TOPICS from '../src/kb/sanmingTonghui.json';

const sam = () => buildBazi(1983, 7, 23, 8, 30, '男');
const table = RISHI as unknown as RishiTable;
const STEMS = [...'甲乙丙丁戊己庚辛壬癸'], BR = [...'子丑寅卯辰巳午未申酉戌亥'];
// 轉換錯字與太嚇人的字眼：kb 內任何引文都不該出現
const ARTIFACTS = [...'雲鬚幹髮麵製係彙裏隻衹鬥臺徵曆瞭夸'];
const SCARY = [...'死夭孤孝殘疾貧賤凶災禍惡敗病淫娼離損憂窮苦難牢獄亡癆瞽訟障薄懼怕妨絞賊暴虧寡困悲哭淚嫌辱兇'].concat(['血光', '不利', '傷妻', '妻子', '刑傷', '刑妻', '刑獄', '徒流', '破祖', '破財', '目疾', '傷剋', '壽夭']);
// 條件句裡本來就有的字（逐則人工審過，附理由）：只限主題引文，日時斷一律不准
const REVIEWED_SCARY: Record<string, string> = {
  'kong-ji': '原文條件句「惡神、惡煞禍聚之地，全要空亡解之」：講空亡解忌，不是預告。',
  'chong-ji': '原文條件句「禍聚之地有他位來沖，謂之破禍成福」。',
  'chong-xi': '原文條件句「福聚之地他位來沖，則破福成禍」。',
  'sanhe-1': '原文「合吉神則吉，合凶神則凶」，講條件。',
  'geju-偏印格': '原文「切不可一見倒食，便以凶論」——反過來勸人別怕。',
  'kong-xi': '原文「全怕空亡散之」：喜用逢空的條件句，講助力被散。',
  'chong-1': '原文「有吉有凶，不可概論」——勸人不要一概當壞事。',
  'geju-七殺格': '原文「煞不離印」——「離」是分開的意思，句子是在說煞印相生。',
  'kong-1': '原文「未可便為凶論」——勸人不要直接當成凶。',
};

describe('古籍參照：kb 資料', () => {
  it('120 節日時斷都在，且每節標了卷、篇名', () => {
    expect(Object.keys(table.items)).toHaveLength(120);
    for (const [k, v] of Object.entries(table.items)) {
      expect(k).toMatch(/^[甲乙丙丁戊己庚辛壬癸]\|[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/);
      expect([8, 9]).toContain(v.j);
      expect(v.t).toMatch(/^六.日.{2}時斷/);
    }
  });
  it('60 日柱 × 12 時辰：絕大多數組合至少有一則可顯示（其餘靠 UI 說明略去）', () => {
    let tot = 0, cov = 0;
    STEMS.forEach((st, si) => BR.forEach((hz, hi) => {
      const hs = STEMS[((si % 5) * 2 + hi) % 10];
      const it = table.items[`${st}|${hs}${hz}`];
      BR.forEach((b, bi) => { if (si % 2 !== bi % 2) return; tot++; if (it?.g || it?.e?.[st + b]) cov++; });
    }));
    expect(tot).toBe(720);
    expect(cov).toBeGreaterThanOrEqual(660);
  });
  it('日時斷引文：沒有轉換錯字、沒有太嚇人的字眼', () => {
    for (const [k, v] of Object.entries(table.items)) {
      for (const t of [v.g ?? '', ...Object.values(v.e ?? {})]) {
        for (const c of ARTIFACTS) expect(t, `${k} 含轉換錯字 ${c}`).not.toContain(c);
        for (const c of SCARY) expect(t, `${k} 含 ${c}`).not.toContain(c);
      }
    }
  });
  it('每則日柱條目都以「日柱日時柱時」開頭，且對得上它所在的節', () => {
    for (const [k, v] of Object.entries(table.items)) {
      const hour = k.split('|')[1];
      for (const [day, t] of Object.entries(v.e ?? {})) expect(t.startsWith(`${day}日${hour}時`)).toBe(true);
      if (v.g) expect(v.g.startsWith(`${k.split('|')[0]}日${hour}時`)).toBe(true);
    }
  });
  it('主題引文：有卷、篇名、維基文庫連結；轉換錯字與嚇人字眼只允許人工審過的那幾則', () => {
    const qs = TOPICS.quotes as Record<string, { text: string; juan: number; title: string; url: string; gloss: string }>;
    expect(Object.keys(qs).length).toBeGreaterThanOrEqual(20);
    for (const [id, v] of Object.entries(qs)) {
      expect(v.url).toMatch(/^https:\/\/zh\.wikisource\.org\/wiki\/三命通會\/卷[一二三四五六七八九]$/);
      expect(v.juan).toBeGreaterThanOrEqual(2);
      expect(v.title.startsWith('論')).toBe(true);
      expect(v.gloss.length).toBeGreaterThan(10);
      for (const c of ARTIFACTS) expect(v.text, `${id} 含轉換錯字 ${c}`).not.toContain(c);
      if (!REVIEWED_SCARY[id]) for (const c of SCARY) expect(v.text.replaceAll('空亡', ''), `${id} 含 ${c}`).not.toContain(c);
    }
  });
});

describe('古籍參照：命主盤', () => {
  it('命主 壬子日甲辰時：收到壬騎龍背總論與壬子日條目，逐字', () => {
    const qs = rishiQuotes(sam(), table);
    expect(qs).toHaveLength(2);
    expect(qs[0].text).toBe('壬日甲辰時，亦為壬騎龍背。壬以甲為食神，辰上壬水合局，甲有生氣，食神旺相，通月氣者富貴福厚。……');
    expect(qs[1].text).toBe('壬子日甲辰時，純子年月，飛天祿馬，無破，六卿。巳酉，大貴。亥，亦貴。');
    expect(qs[0].ref).toBe('卷九・六壬日甲辰時斷');
    expect(qs[0].url).toContain('zh.wikisource.org');
    expect(qs[1].gloss).toContain('年支是亥、月支是未');
    expect(qs[1].gloss).toContain('不是「純子年月」');
    // 「冬月，行卯運，不利」那句不收
    expect(qs.map((x) => x.text).join('')).not.toContain('不利');
  });
  it('命主格局＝正官格 → 論正官；空亡（寅卯木為忌）→ 論空亡總論＋忌神逢空', () => {
    const bz = sam();
    expect(bz.geju.name).toBe('正官格');
    const g = gejuQuotes(bz);
    expect(g).toHaveLength(1);
    expect(g[0].ref).toBe('卷五・論正官');
    expect(g[0].text).toContain('身弱印輕，要補其印，身旺官輕，要補其官');
    const k = kongQuotes(deriveChart(bz));
    expect(k.map((x) => x.text)).toEqual(['然空而有實，亡而有存，所以未可便為凶論。', '如柱中有惡神，惡煞禍聚之地，全要空亡解之']);
    expect(k.every((x) => x.ref === '卷三・論空亡')).toBe(true);
    expect(dayunQuotes().map((x) => x.ref)).toEqual(['卷二・論大運', '卷二・論大運']);
  });
  it('年卡：沖→有吉有凶＋依被沖位置喜忌；三合→合吉凶神；最多兩則；2021–2031 都不崩', () => {
    const bz = sam();
    const rep = buildBaziReport(bz, 2026);
    const by = (y: number) => rep.years.rows.find((r) => r.year === y)!;
    // 2026 午沖日支子（水為喜）→ 破福成禍的條件句
    expect(yearQuotes(by(2026), rep.chart).map((x) => x.text)).toEqual(['可見衝破有吉有凶，不可概論。', '如福聚之地他位來沖，則破福成禍']);
    // 2023 亥卯未三合（還有卯辰害，無沖）
    expect(yearQuotes(by(2023), rep.chart).map((x) => x.text)).toEqual(['大率合吉神則吉，合凶神則凶。', '若三字缺一則化不成局，不可以三合化局論。']);
    // 2022 壬寅：寅亥六合解流年空亡；無沖無三合且流年空亡未解時引忌神逢空
    expect(yearQuotes(by(2022), rep.chart)).toEqual([]);
    const fakeEmpty = { ...by(2022), ev: { ...by(2022).ev, kong: by(2022).ev.kong.map((x) => (x.who === '流年' ? { ...x, cleared: false } : x)) } };
    expect(yearQuotes(fakeEmpty, rep.chart)[0].text).toBe('如柱中有惡神，惡煞禍聚之地，全要空亡解之');
    // 2024 甲辰：沒有任何互動，也沒有空亡 → 不引
    expect(yearQuotes(by(2024), rep.chart)).toEqual([]);
    for (const r of rep.years.rows) expect(yearQuotes(r, rep.chart).length).toBeLessThanOrEqual(2);
  });
  it('古籍參照純顯示：不動任何分數（與前一個測試檔釘住的值一致）', () => {
    const c = deriveChart(sam());
    expect(evaluateYear('乙', '卯', '丙', '午', c).吉凶分).toBe(36.9);
    expect(evaluateYear('乙', '卯', '癸', '卯', c).吉凶分).toBe(50.4);
  });
  it('任意盤都不崩：各種日時組合都能取到字串或空陣列', () => {
    for (const a of [[1990, 1, 1, 0, 0, '女'], [2000, 6, 15, 23, 30, '男'], [1975, 12, 31, 12, 0, '女'], [2012, 2, 29, 4, 15, '男']] as const) {
      const bz = buildBazi(...a);
      const qs = rishiQuotes(bz, table);
      for (const x of qs) { expect(x.text.length).toBeGreaterThan(4); expect(x.text).not.toMatch(/undefined|NaN/); }
    }
  });
});
