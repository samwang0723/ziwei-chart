import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// 防止捏造引文：程式碼中所有標示為古籍原文的字串，都必須逐字出現在 sources/corpus 的公版文本中。
// 只統一異體字（爲/為、衆/眾、裏/裡/里、衝/沖…），不改變文字內容
const VAR: Record<string, string> = { 爲: '為', 衆: '眾', 裏: '裡', 里: '裡', 衝: '沖', 剋: '克', 臺: '台', 於: '于', 溼: '濕', 癡: '痴', 着: '著', 麪: '面', 迴: '回' };
const norm = (s: string) => s.replace(/[\s，。、；：？！「」『』（）“”‘’,.;:?!()\-—…·]/g, '').replace(/./gu, (c) => VAR[c] ?? c);
const corpus = norm(fs.readdirSync('sources/corpus').map((f) => fs.readFileSync(path.join('sources/corpus', f), 'utf8')).join(''));
const files = ['src/kb', 'src/lib/analysis'].flatMap((d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.ts') && !['plainText.ts', 'translate.ts'].includes(f)).map((f) => path.join(d, f)) : []));
const quotes: { file: string; text: string }[] = [];
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/\bQ[A-Z]?\([^,()]+,\s*'([^']+)'/g)) quotes.push({ file: f, text: m[1] });
  for (const m of src.matchAll(/「([^「」]{6,})」/g)) if (!/[A-Za-z$<{]/.test(m[1])) quotes.push({ file: f, text: m[1] });
}
describe('古籍引文逐字可查', () => {
  it('found quotes to check', () => expect(quotes.length).toBeGreaterThan(40));
  for (const q of quotes) it(`${path.basename(q.file)}: ${q.text.slice(0, 24)}`, () => expect(corpus.includes(norm(q.text)), q.text).toBe(true));
});
