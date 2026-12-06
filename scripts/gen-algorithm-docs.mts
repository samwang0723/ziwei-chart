// 改寫 docs/algorithm/*.md 裡的產生區塊：npx tsx scripts/gen-algorithm-docs.mts
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { renderBlocks, applyBlocks } from './algorithm-docs-lib';
const DIR = 'docs/algorithm/'; const B = renderBlocks(); let n = 0;
for (const f of readdirSync(DIR).filter((x) => x.endsWith('.md'))) {
  const t = readFileSync(DIR + f, 'utf8'); const r = applyBlocks(t, B);
  if (r.missing.length) throw new Error(`${f}: 未知區塊 ${r.missing.join(', ')}`);
  if (r.text !== t) { writeFileSync(DIR + f, r.text); n++; console.log('updated', f); }
}
console.log('done', n);
