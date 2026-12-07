import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { renderBlocks, applyBlocks } from '../scripts/algorithm-docs-lib';

describe('docs/algorithm 與程式一致', () => {
  const B = renderBlocks();
  const files = readdirSync('docs/algorithm').filter((f) => f.endsWith('.md'));
  it('有總覽與每一階段的文件', () => {
    for (const f of ['README.md', 'placements.md', 'palace-base.md', 'hua-effects.md', 'routing.md', 'axes.md', 'compose.md', 'scale.md', 'explain.md', 'validation.md', 'changes-t16.md', 'changes-t17.md', 'changes-t18.md']) expect(files).toContain(f);
  });
  for (const f of files) it(`${f} 的係數表與示範盤算例沒有落差（不一致請跑 npx tsx scripts/gen-algorithm-docs.mts）`, () => {
    const t = readFileSync(`docs/algorithm/${f}`, 'utf8').replace(/\r\n/g, '\n');
    const r = applyBlocks(t, B);
    expect(r.missing).toEqual([]);
    expect(r.text === t, f).toBe(true);
  });
  it('engine.json 每個頂層區段都出現在文件裡', () => {
    const all = files.map((f) => readFileSync(`docs/algorithm/${f}`, 'utf8')).join('\n');
    const used = [...all.matchAll(/<!-- gen:(cfg-[\w-]+) -->/g)].map((m) => m[1]);
    for (const k of Object.keys(B).filter((k) => k.startsWith('cfg-'))) expect(used, k).toContain(k);
  });
});
