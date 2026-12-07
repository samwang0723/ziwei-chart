import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { weekDays } from '../src/lib/fortune';
import { jieqiMonthOf } from '../src/lib/trend';
import { buildBazi } from '../src/lib/bazi';
import { buildZiwei } from '../src/lib/ziwei';
import { normalizeBirth } from '../src/lib/input';
import { simplifiedChars, toTw, festivalName } from '../src/lib/zhTw';
import translations from '../src/kb/translations.json';

function day(y: number, m: number, d: number) {
  return weekDays(`${y}-${m}-${d}`).find((x) => x.md === `${m}.${d}`)!;
}

describe('節日與庫字轉台灣繁體', () => {
  it('2026-12-25 顯示聖誕節，不是圣诞节', () => {
    const d = day(2026, 12, 25);
    expect(d.fest).toBe('聖誕節');
    expect(d.fest).not.toContain('圣诞');
  });

  it('2026-12-24 顯示平安夜', () => {
    expect(day(2026, 12, 24).fest).toBe('平安夜');
  });

  it('改用台灣節日，隱去大陸政治節日', () => {
    expect(day(2026, 2, 28).fest).toBe('和平紀念日');
    expect(day(2026, 4, 4).fest).toBe('兒童節');
    expect(day(2026, 8, 8).fest).toBe('父親節');
    expect(day(2026, 9, 28).fest).toBe('教師節');
    expect(day(2026, 10, 10).fest).toBe('雙十國慶');
    expect(day(2026, 10, 1).fest).not.toMatch(/國慶|国庆/);
    expect(day(2026, 5, 4).fest).not.toMatch(/青年/);
    expect(day(2026, 7, 1).fest).not.toMatch(/建黨|建党/);
    expect(day(2026, 8, 1).fest).not.toMatch(/建軍|建军/);
    expect(day(2026, 6, 1).fest).not.toBe('兒童節');
    expect(day(2026, 9, 10).fest).not.toBe('教師節');
    expect(day(2026, 6, 21).fest).toBe('夏至');
  });

  it('toTw 保住斗數、天干，並把節氣轉繁', () => {
    expect(toTw('紫微斗數')).toBe('紫微斗數');
    expect(toTw('斗數')).toBe('斗數');
    expect(toTw('天干地支')).toBe('天干地支');
    expect(toTw('惊蛰')).toBe('驚蟄');
    expect(toTw('芒种')).toBe('芒種');
    expect(toTw('谷雨')).toBe('穀雨');
    expect(toTw('处暑')).toBe('處暑');
    expect(festivalName('圣诞节')).toBe('聖誕節');
    expect(festivalName('建党节')).toBeNull();
    expect(festivalName('国庆节')).toBeNull();
  });

  it('一整年日曆、節氣、命盤與知識庫沒有簡體專用字', () => {
    const blobs: { src: string; text: string }[] = [];
    for (let m = 1; m <= 12; m++) {
      const dim = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m];
      for (let d = 1; d <= dim; d++) {
        const row = day(2026, m, d);
        blobs.push({ src: `cal ${m}/${d}`, text: `${row.fest} ${row.lunar} ${row.md} ${row.wd}` });
      }
      const jq = jieqiMonthOf(2026, m);
      blobs.push({ src: `jieqi ${m}`, text: `${jq.gz} ${jq.from.name} ${jq.to.name} ${jq.text}` });
    }
    const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30 });
    const zw = buildZiwei(nb.solarStr, nb.timeIndex, '男');
    for (const p of zw.palaces) {
      blobs.push({ src: `palace ${p.name}`, text: [p.name, p.stem, p.branch, ...p.major.map((s: any) => `${s.name}${s.brightness ?? ''}`), ...(p.minor || []).map((s: any) => s.name)].join(' ') });
    }
    const bz = buildBazi(1983, 7, 23, 8, 30, '男');
    blobs.push({ src: 'bazi', text: `${bz.pillars.map((p) => `${p.nayin}${p.dishi}${p.ganGod}${p.zhiGods.join('')}`).join(' ')} ${bz.jiaoyunText} ${bz.startText} ${bz.mingGong}` });

    const walk = (v: unknown, src: string) => {
      if (typeof v === 'string') blobs.push({ src, text: v });
      else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${src}[${i}]`));
      else if (v && typeof v === 'object') Object.entries(v).forEach(([k, val]) => walk(val, `${src}.${k}`));
    };
    walk(translations, 'translations');

    const hits = blobs.flatMap((b) => {
      const chars = simplifiedChars(b.text);
      return chars.length ? [`${b.src}: ${[...new Set(chars)].join('')} in ${b.text.slice(0, 80)}`] : [];
    });
    expect(hits, hits.slice(0, 20).join('\n')).toEqual([]);
  });

  it('src 裡除對照表外不含簡體專用字', () => {
    const root = join(process.cwd(), 'src');
    const files: string[] = [];
    const walkDir = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walkDir(p);
        else if (/\.(ts|tsx|json|css|md)$/.test(name)) files.push(p);
      }
    };
    walkDir(root);
    const hits: string[] = [];
    for (const file of files) {
      const rel = relative(root, file).replace(/\\/g, '/');
      if (rel === 'lib/zhTw.ts') continue; // 對照表本身含簡體鍵
      let text = readFileSync(file, 'utf8');
      text = text.replace(/惊蛰|芒种|谷雨|处暑|小满/g, '');
      const chars = [...new Set(simplifiedChars(text))];
      if (chars.length) hits.push(`${rel}: ${chars.join('')}`);
    }
    expect(hits, hits.slice(0, 30).join('\n')).toEqual([]);
  });
});
