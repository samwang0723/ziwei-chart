/**
 * 評分審核：合成命盤（固定亂數種子），輸出每個層級 × 類別 × 紫微／八字／綜合的原始分數與淨分。
 * 只用合成資料。用法：OUT=/path/out.json N=60 npx tsx scripts/audit-scoring.mts
 */
import { writeFileSync } from 'node:fs';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, fortuneSpan, ziweiDecades } from '../src/lib/fortune';

import { syntheticBirths, ALL_CATS } from './audit-scoring-lib';
type Row = { id: string; lv: string; p: string; cat: string; s: number; z: number; b: number; zn?: number; bn?: number; tone: string };

const N = Number(process.env.N || 60);
const LEVELS = (process.env.LEVELS || 'day,month,year,decade').split(',');
const births = process.env.BIRTHS ? JSON.parse(process.env.BIRTHS) : syntheticBirths(N);
const rows: Row[] = [];
const t0 = Date.now();
for (const B of births) {
  const nb = normalizeBirth({ calendar: 'solar', year: B.y, month: B.m, day: B.d, hour: B.h, minute: B.mi });
  const zw = buildZiwei(nb.solarStr, nb.timeIndex, B.g); const bz = buildBazi(B.y, B.m, B.d, B.h, B.mi, B.g);
  const push = (lv: string, p: string, r: any) => { for (const c of r.cats) rows.push({ id: B.id, lv, p, cat: c.key, s: c.score, z: c.ziwei.score, b: c.bazi.score, zn: c.ziwei.net, bn: c.bazi.net, tone: c.tone }); };
  if (LEVELS.includes('day')) { const d0 = new Date(2026, 10, 1); for (let i = 0; i < 42; i++) { const d = new Date(d0); d.setDate(d0.getDate() + i); const k = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; push('day', k, fortune(zw, bz, 'day', { date: k }, ALL_CATS)); } }
  if (LEVELS.includes('month')) for (const year of [2026, 2027]) for (let m = 1; m <= 12; m++) push('month', `${year}-${m}`, fortune(zw, bz, 'month', { year, lunarMonth: m }, ALL_CATS));
  if (LEVELS.includes('year')) for (let y = B.y + 5; y <= B.y + 85; y++) push('year', String(y), fortune(zw, bz, 'year', { year: y }, ALL_CATS));
  if (LEVELS.includes('decade')) for (const d of ziweiDecades(zw)) { if (d.startYear > B.y + 90) continue; push('decade', `${d.startYear}-${d.endYear}`, fortuneSpan(zw, bz, d.startYear, d.endYear, ALL_CATS, undefined, false)); }
  console.error(B.id, ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
writeFileSync(process.env.OUT || '/tmp/audit.json', JSON.stringify(rows));
console.error('rows', rows.length);
