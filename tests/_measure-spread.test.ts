import { it } from "vitest";
import { writeFileSync } from 'node:fs';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, fortuneSpan, ziweiDecades, type CatKey } from '../src/lib/fortune';

const CATS: CatKey[] = ['總運', '工作', '財運', '愛情', '健康'];
type Rec = { kind: string; cat: string; side: string; net: number; score: number; who: string };

function pct(xs: number[], p: number) {
  if (!xs.length) return NaN;
  const a = [...xs].sort((x, y) => x - y);
  const i = (a.length - 1) * p;
  const lo = Math.floor(i), hi = Math.ceil(i);
  return lo === hi ? a[lo] : a[lo] * (hi - i) + a[hi] * (i - lo);
}
function sum(xs: number[]) { return xs.reduce((a, b) => a + b, 0); }
function mean(xs: number[]) { return xs.length ? sum(xs) / xs.length : NaN; }
function std(xs: number[]) {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(sum(xs.map((x) => (x - m) ** 2)) / (xs.length - 1));
}
function stats(xs: number[]) {
  if (!xs.length) return { n: 0 };
  return {
    n: xs.length, min: Math.min(...xs), p10: +pct(xs, 0.1).toFixed(2), p25: +pct(xs, 0.25).toFixed(2),
    p50: +pct(xs, 0.5).toFixed(2), p75: +pct(xs, 0.75).toFixed(2), p90: +pct(xs, 0.9).toFixed(2),
    max: Math.max(...xs), mean: +mean(xs).toFixed(2), std: +std(xs).toFixed(2),
  };
}

type Chart = { name: string; zw: ReturnType<typeof buildZiwei>; bz: ReturnType<typeof buildBazi> };
function chart(name: string, y: number, m: number, d: number, h: number, mi: number, g: '男' | '女'): Chart {
  const nb = normalizeBirth({ calendar: 'solar', year: y, month: m, day: d, hour: h, minute: mi });
  return { name, zw: buildZiwei(nb.solarStr, nb.timeIndex, g), bz: buildBazi(y, m, d, h, mi, g) };
}

const people: Chart[] = [
  chart('sam', 1983, 7, 23, 8, 30, '男'),
  chart('a', 1950, 1, 15, 0, 0, '男'),
  chart('b', 1955, 3, 8, 6, 15, '女'),
  chart('c', 1960, 5, 20, 12, 0, '男'),
  chart('d', 1964, 8, 4, 18, 45, '女'),
  chart('e', 1968, 2, 29, 4, 30, '男'), // leap
  chart('f', 1971, 11, 11, 22, 0, '女'),
  chart('g', 1975, 4, 1, 9, 0, '男'),
  chart('h', 1978, 9, 23, 15, 30, '女'),
  chart('i', 1980, 12, 31, 23, 30, '男'),
  chart('j', 1985, 6, 6, 7, 0, '女'),
  chart('k', 1988, 1, 8, 11, 11, '男'),
  chart('l', 1990, 10, 10, 3, 0, '女'),
  chart('m', 1992, 2, 14, 20, 20, '男'),
  chart('n', 1995, 7, 1, 13, 45, '女'),
  chart('o', 1997, 3, 18, 5, 5, '男'),
  chart('p', 1999, 8, 8, 8, 8, '女'),
  chart('q', 2001, 5, 5, 16, 0, '男'),
  chart('r', 2003, 12, 12, 0, 30, '女'),
  chart('s', 2005, 4, 22, 19, 15, '男'),
  chart('t', 2007, 9, 9, 9, 9, '女'),
  chart('u', 2009, 1, 23, 14, 0, '男'),
  chart('v', 2011, 11, 30, 2, 45, '女'),
  chart('w', 2012, 6, 15, 17, 30, '男'),
  chart('x', 2014, 2, 2, 10, 10, '女'),
  chart('y', 2016, 8, 16, 21, 0, '男'),
  chart('z', 2018, 3, 3, 6, 30, '女'),
  chart('aa', 1948, 10, 1, 8, 0, '男'),
  chart('ab', 1973, 7, 15, 12, 30, '女'),
  chart('ac', 1986, 5, 12, 1, 0, '男'),
  chart('ad', 2000, 1, 1, 0, 0, '女'),
];

const recs: Rec[] = [];
function pushCat(kind: string, who: string, cats: { key: string; score: number; ziwei: { score: number; pos: number; neg: number }; bazi: { score: number; pos: number; neg: number } }[]) {
  for (const c of cats) {
    recs.push({ kind, cat: c.key, side: '合', net: c.ziwei.pos - c.ziwei.neg + c.bazi.pos - c.bazi.neg, score: c.score, who });
    recs.push({ kind, cat: c.key, side: '紫', net: (c.ziwei as any).net ?? (c.ziwei.pos - c.ziwei.neg), score: c.ziwei.score, who });
    recs.push({ kind, cat: c.key, side: '八', net: (c.bazi as any).net ?? (c.bazi.pos - c.bazi.neg), score: c.bazi.score, who });
  }
}

const monthlySpans: { who: string; year: number; cat: string; span: number; std: number; scores: number[] }[] = [];
const lifeDecades: { who: string; scores: number[]; span: number }[] = [];

for (const p of people) {
  // 30 days from 2026-11-22
  let d0 = new Date(2026, 10, 22);
  for (let i = 0; i < 30; i++) {
    const d = new Date(d0); d.setDate(d0.getDate() + i);
    const date = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    const r = fortune(p.zw, p.bz, 'day', { date }, CATS);
    pushCat('day', p.name, r.cats);
  }
  for (const year of [2026, 2027]) {
    const scoresByCat: Record<string, number[]> = {};
    for (let m = 1; m <= 12; m++) {
      const r = fortune(p.zw, p.bz, 'month', { year, lunarMonth: m }, CATS);
      pushCat('month', p.name, r.cats);
      for (const c of r.cats) (scoresByCat[c.key] ??= []).push(c.score);
    }
    for (const [cat, xs] of Object.entries(scoresByCat)) {
      monthlySpans.push({ who: p.name, year, cat, span: Math.max(...xs) - Math.min(...xs), std: std(xs), scores: xs });
    }
  }
  for (let y = 2020; y <= 2045; y++) {
    const r = fortune(p.zw, p.bz, 'year', { year: y }, CATS);
    pushCat('year', p.name, r.cats);
  }
  const decs = ziweiDecades(p.zw).filter((d) => d.startYear >= 1960 && d.startYear <= 2080);
  const life: number[] = [];
  for (const d of decs) {
    const r = fortuneSpan(p.zw, p.bz, d.startYear, d.endYear, CATS, 0.5, false);
    pushCat('decade', p.name, r.cats);
    const t = r.cats.find((c) => c.key === '總運');
    if (t) life.push(t.score);
  }
  if (life.length >= 4) lifeDecades.push({ who: p.name, scores: life, span: Math.max(...life) - Math.min(...life) });
}

const lines: string[] = [];
function add(title: string, xs: number[]) { lines.push(title + ' ' + JSON.stringify(stats(xs))); }

for (const kind of ['day', 'month', 'year', 'decade']) {
  for (const side of ['合', '紫', '八']) {
    for (const cat of CATS) {
      const xs = recs.filter((r) => r.kind === kind && r.side === side && r.cat === cat);
      add(`${kind}/${cat}/${side} SCORE`, xs.map((r) => r.score));
      add(`${kind}/${cat}/${side} NET  `, xs.map((r) => r.net));
    }
  }
}

lines.push('\n=== monthly span (12 months, combined score) ===');
for (const cat of CATS) {
  const sp = monthlySpans.filter((s) => s.cat === cat);
  add(`month-span ${cat}`, sp.map((s) => s.span));
  add(`month-std  ${cat}`, sp.map((s) => s.std));
}
const samM = monthlySpans.filter((s) => s.who === 'sam' && s.year === 2026);
lines.push('SAM 2026 monthly: ' + samM.map((s) => `${s.cat} ${s.scores.join(',')} span=${s.span} std=${s.std.toFixed(1)}`).join(' | '));

lines.push('\n=== life decade span (總運 combined) ===');
add('life-decade-span', lifeDecades.map((d) => d.span));
const samD = lifeDecades.find((d) => d.who === 'sam');
lines.push('SAM decades: ' + JSON.stringify(samD));

const sam = people[0];
const d34 = fortuneSpan(sam.zw, sam.bz, 2034, 2043, CATS, 0.5, true);
const s37 = d34.segments?.find((s) => s.span.startYear === 2034);
const s38 = d34.segments?.find((s) => s.span.startYear === 2038);
lines.push('\nSAM 2034-2043 ' + d34.cats.map((c) => `${c.key} C${c.score}/Z${c.ziwei.score}/B${c.bazi.score}`).join(' | '));
lines.push('SAM 2034-37 ' + s37?.cats.map((c) => `${c.key} C${c.score}/Z${c.ziwei.score}/B${c.bazi.score}`).join(' | '));
lines.push('SAM 2038-43 ' + s38?.cats.map((c) => `${c.key} C${c.score}/Z${c.ziwei.score}/B${c.bazi.score}`).join(' | '));

it("measure", () => {
writeFileSync(''+(process.env.SPREAD_OUT||'/tmp/spread-x.txt')+'', lines.join('\n'));
console.log('wrote '+(process.env.SPREAD_OUT||'/tmp/spread-x.txt')+'', 'people', people.length, 'recs', recs.length);
});
