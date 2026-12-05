// 讀 translations-src/*.tsv（每行：古文一句 \t 白話），產生 src/kb/translations.json（鍵為句子雜湊）
import fs from 'node:fs';
import path from 'node:path';
import { tkey } from '../src/kb/tkey.ts';
const dir = 'translations-src';
const out = {};
let n = 0;
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.tsv')).sort()) {
  for (const line of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const [src, bai] = line.split('\t');
    if (!src || !bai) { console.error('壞行', f, line.slice(0, 40)); process.exitCode = 1; continue; }
    const k = tkey(src);
    if (out[k] && out[k] !== bai.trim()) console.error('重複但不同', src);
    out[k] = bai.trim(); n++;
  }
}
const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync('src/kb/translations.json', JSON.stringify(sorted, null, 0) + '\n');
console.log('translations:', Object.keys(sorted).length, 'lines read:', n);
