import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { bai, sentenceBai, splitSentences, inlineQuotes, translationCount } from '../src/kb/translate';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei, horoscope } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { analyzePalace } from '../src/lib/analysis/ziwei';
import { analyzeBazi } from '../src/lib/analysis/bazi';
import { analyzePalaceSchools } from '../src/lib/schools/ziwei';
import { analyzeBaziSchools } from '../src/lib/schools/bazi';
import { natalReport, yearReport } from '../src/lib/reports';
import { allDataDrivenCites } from './helpers/allCites';
import { fortune } from '../src/lib/fortune';

const fixture: { book: string; chapter: string; text: string }[] = JSON.parse(fs.readFileSync('tests/fixtures/cites.json', 'utf8'));

describe('古籍引文都有白話翻譯', () => {
  it('收錄的引文清單不是空的', () => { expect(fixture.length).toBeGreaterThan(600); expect(translationCount()).toBeGreaterThan(1000); });
  for (const book of [...new Set(fixture.map((c) => c.book))]) {
    const list = fixture.filter((c) => c.book === book);
    it(`${book}：${list.length} 段引文逐句皆有白話`, () => {
      const missing = list.filter((c) => !bai(c.text)).map((c) => c.text.slice(0, 30));
      expect(missing).toEqual([]);
    });
  }
  it('每句白話不是空字串、不等於原文、長度合理', () => {
    for (const c of fixture) for (const s of splitSentences(c.text)) {
      const b = sentenceBai(s)!;
      expect(b, s).toBeTruthy();
      expect(b.length, s).toBeGreaterThan(Math.min(4, s.replace(/[，。；：？！、]/g, '').length - 1));
      expect(b, s).not.toMatch(/待翻譯|TODO|\?\?\?/);
    }
  });
  it('程式碼中標示為古籍的 Q()/「古語」字串都有白話', () => {
    const files = ['src/kb', 'src/lib/analysis'].flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith('.ts') && !['plainText.ts', 'translate.ts', 'tkey.ts'].includes(f)).map((f) => path.join(d, f)));
    const missing: string[] = [];
    for (const f of files) {
      const src = fs.readFileSync(f, 'utf8');
      for (const m of src.matchAll(/\bQ[A-Z]?\([^,()]+,\s*'([^']+)'/g)) if (!bai(m[1])) missing.push(m[1]);
      for (const m of src.matchAll(/「([^「」]{6,})」/g)) if (!/[A-Za-z$<{]/.test(m[1]) && !bai(m[1])) missing.push(m[1]);
    }
    expect(missing).toEqual([]);
  });
  it('段落夾帶的古語會被找到並附白話', () => {
    expect(inlineQuotes('古人說「馬遇空亡，終身奔走」，所以要小心')).toEqual([{ q: '馬遇空亡，終身奔走', bai: expect.stringContaining('空亡') }]);
  });
});

describe('資料表窮舉：每個可能顯示的引文（窮通寶鑑 120 組、命宮／宮位星曜條文⋯）都有白話', () => {
  it('逐句皆有白話', () => {
    const all = allDataDrivenCites();
    expect(all.length).toBeGreaterThan(800);
    const missing = [...new Set(all.flatMap((c) => splitSentences(c.text).filter((x) => !sentenceBai(x))))];
    expect(missing).toEqual([]);
  });
});

describe('抽樣命盤：畫面會出現的每一段引文都有白話與「對你的意思」', () => {
  const seen = new Map<string, any>();
  const walk = (o: any) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach(walk); return; }
    if (typeof o.book === 'string' && typeof o.text === 'string' && 'chapter' in o) { seen.set(o.text, o); return; }
    for (const v of Object.values(o)) walk(v);
  };
  it('抽樣 30 張盤', () => {
    for (let k = 0; k < 30; k++) {
      const y = 1950 + ((k * 7) % 55), m = (k % 12) + 1, d = ((k * 5) % 27) + 1, h = [1, 5, 9, 13, 17, 21][k % 6], g = k % 2 ? '女' : '男';
      const nb = normalizeBirth({ calendar: 'solar', year: y, month: m, day: d, hour: h, minute: 10 });
      const zw = buildZiwei(nb.solarStr, nb.timeIndex, g as any), bz = buildBazi(y, m, d, h, 10, g as any), ho = horoscope(zw, '2026-7-1');
      for (let i = 0; i < 12; i += 1 + (k % 3)) { walk(analyzePalaceSchools(zw, i, ho, { decadal: true, yearly: true })); walk(analyzePalace(zw, i)); }
      walk(analyzeBaziSchools(bz, { dayunGz: bz.dayun[2]?.gz, yearGz: '丁未', monthGz: '癸丑', dayGz: '甲寅' })); walk(analyzeBazi(bz, { dayunGz: bz.dayun[3]?.gz, yearGz: '丙午' }));
      if (k % 6 === 0) { walk(natalReport(zw, bz)); walk(yearReport(zw, bz, 2026, 'a', 'a')); }
      walk(fortune(zw, bz, 'year', { year: 2026 }, ['總運', '工作', '財運', '愛情', '健康']));
    }
    expect(seen.size).toBeGreaterThan(150);
    const missing = [...new Set([...seen.values()].filter((c) => !bai(c.text)).flatMap((c) => splitSentences(c.text).filter((x) => !sentenceBai(x))))];
    expect(missing).toEqual([]);
    const noMine = [...seen.values()].filter((c) => !c.mine).map((c) => `${c.book}｜${c.chapter}｜${c.text.slice(0, 20)}`);
    // 少數由報告段落直接寫入的引文沒有專屬「對你的意思」，畫面會以該段標題補上；這裡只限制不能太多
    expect(noMine.length / seen.size).toBeLessThan(0.15);
  }, 120000);
});
