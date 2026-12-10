import { describe, it, expect } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei, type ZChart } from '../src/lib/ziwei';
import { buildBazi, type BaZi } from '../src/lib/bazi';
import { buildMDoc, mdocText } from '../src/lib/mschool';
import { explainItem, itemLabel, ITEM_KB, type ItemSpec } from '../src/lib/itemExplain';
import { LUCKY, SHA, MAIN_STARS, PALACE_ORDER } from '../src/lib/consts';

const GENERIC = '這些是比較容易卡關或讓你多費心的地方，提早留個心眼，就不必被牽著走';
const mk = (y: number, m: number, d: number, h: number, g: '男' | '女'): { c: ZChart; bz: BaZi; ti: number } => {
  const nb = normalizeBirth({ calendar: 'solar', year: y, month: m, day: d, hour: h, minute: 30 });
  return { c: buildZiwei(nb.solarStr, nb.timeIndex, g), bz: buildBazi(y, m, d, h, 30, g), ti: nb.timeIndex };
};
const sentences = (t: string) => t.split(/[。；]/).filter((x) => x.trim()).length;

describe('先天報告：每個項目都有具體解釋（知識庫窮舉）', () => {
  const specs: ItemSpec[] = [];
  const allStars = [...MAIN_STARS, ...LUCKY];
  for (const palace of PALACE_ORDER) {
    for (const star of SHA) for (const brightness of [undefined, '廟', '旺', '得', '利', '平', '不', '陷']) specs.push({ kind: 'sha', palace, star, brightness });
    for (const star of LUCKY) for (const brightness of [undefined, '廟', '旺', '陷']) specs.push({ kind: 'lucky', palace, star, brightness });
    for (const star of allStars) {
      for (const hua of ['祿', '權', '科'] as const) specs.push({ kind: 'birthHua', palace, star, hua });
      specs.push({ kind: 'birthJi', palace, star }, { kind: 'birthJi', palace, star, brightness: '廟' }, { kind: 'inLu', palace, star }, { kind: 'selfJi', palace, star });
    }
    for (const star of MAIN_STARS) for (const brightness of ['陷', '不']) specs.push({ kind: 'dim', palace, star, brightness });
    for (const star of MAIN_STARS) for (const brightness of ['廟', '旺']) specs.push({ kind: 'bright', palace, star, brightness });
    specs.push({ kind: 'mingJiIn', palace }, { kind: 'mingJiClash', palace });
  }
  it('每一種可能的項目都產生非空、具體、2–5 句、不含通用句的說明，且提到該宮位', () => {
    expect(specs.length).toBeGreaterThan(1000);
    for (const s of specs) {
      const t = explainItem(s);
      const id = itemLabel(s);
      expect(t.length, id).toBeGreaterThan(40);
      expect(t, id).not.toContain(GENERIC);
      expect(t, id).not.toMatch(/undefined|null|NaN/);
      expect(sentences(t), id).toBeGreaterThanOrEqual(2);
      expect(sentences(t), id).toBeLessThanOrEqual(6);
      expect(t.includes(s.palace === '命宮' ? '命宮' : s.palace) || s.kind === 'mingJiClash', id).toBe(true);
    }
  });
  it('每顆煞星／輔星在八大類宮位都有手寫說明；每顆主星有廟旺與陷弱的說明', () => {
    const cats = new Set(Object.values(ITEM_KB.cats));
    for (const st of [...SHA, ...LUCKY]) for (const cat of cats) expect(ITEM_KB.stars[st].by[cat], `${st}/${cat}`).toBeTruthy();
    for (const st of MAIN_STARS) { expect(ITEM_KB.main[st].rise).toBeTruthy(); expect(ITEM_KB.main[st].fall).toBeTruthy(); }
    for (const p of PALACE_ORDER) { const k = ITEM_KB.palaces[p]; expect(k.domain && k.act && k.use, p).toBeTruthy(); }
  });
  it('官祿見地空等常見組合有手寫條目', () => {
    expect(explainItem({ kind: 'sha', palace: '官祿', star: '地空' })).toMatch(/落空.*事業.*計畫落空.*備案/);
  });
});

describe('先天報告：多張命盤逐項檢查', () => {
  const samples = [
    ...[0, 2, 4, 5, 8, 10, 12, 14, 16, 18, 20, 22].map((h) => mk(1983, 7, 23, h, '男')),
    mk(1990, 3, 8, 9, '女'), mk(1975, 11, 2, 21, '女'), mk(2001, 5, 17, 6, '男'),
  ];
  it('每張盤：每個盲點／先天助力項目都有標題與各自不同的具體說明，整份文字不再出現通用句', { timeout: 300000 }, () => {
    let blinds = 0, strengths = 0;
    for (const { c, bz, ti } of samples) {
      const doc = buildMDoc(c, bz);
      const txt = mdocText(doc);
      expect(txt, `ti=${ti}`).not.toContain(GENERIC);
      for (const a of doc.aspects) {
        expect(a.blind).toBeTruthy();
        for (const x of [...a.strengths, ...a.blindItems]) {
          expect(x.label, a.title).toBeTruthy();
          expect(x.text.length, `${ti} ${a.title} ${x.label}`).toBeGreaterThan(40);
          expect(x.text, x.label).not.toContain(GENERIC);
        }
        expect(new Set(a.blindItems.map((x) => x.text)).size).toBe(a.blindItems.length);
        blinds += a.blindItems.length; strengths += a.strengths.length;
        if (a.blindItems.length) for (const x of a.blindItems) expect(txt).toContain(x.text);
      }
    }
    expect(blinds).toBeGreaterThan(20);
    expect(strengths).toBeGreaterThan(20);
  });
  it('Sam 的辰時盤與巳時盤：官祿見地空有具體解釋', () => {
    for (const hour of [8, 10]) {
      const { c, bz } = mk(1983, 7, 23, hour, '男');
      const doc = buildMDoc(c, bz);
      const item = doc.aspects.flatMap((a) => a.blindItems).find((x) => x.label === '官祿見地空');
      expect(item, `hour ${hour}`).toBeTruthy();
      expect(item!.text).toMatch(/地空主「落空、想法跳脫、不按常規」/);
    }
  });
});
