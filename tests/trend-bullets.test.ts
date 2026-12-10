import { describe, it, expect } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { yearReport } from '../src/lib/reports';
import { toTrendBullets } from '../src/lib/trendBullets';

const flat = (s: string) => s.replace(/\s+/g, '');

describe('今年／明年報告：強弱時期說明與運勢摘要條列化', () => {
  for (const ti of [4, 5]) for (const y of [2026, 2027]) {
    it(`${ti === 4 ? '辰時' : '巳時'} ${y}：每一行原文都出現在條列中，且同一依據只列一條`, () => {
      const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30, timeIndexOverride: ti });
      const zw = buildZiwei(nb.solarStr, nb.timeIndex, '男');
      const bz = buildBazi(1983, 7, 23, ti === 5 ? 10 : 8, 30, '男');
      const rep = yearReport(zw, bz, y, 'thisyear', 'x');
      for (const t of rep.trends!) {
        const cases: [string, boolean][] = [
          ...t.best.map((b) => [b.text, false] as [string, boolean]),
          ...t.worst.map((b) => [b.text, false] as [string, boolean]),
          [t.summary.fortune, false], [t.summary.trouble, false],
          [t.summary.doGood, true], [t.summary.avoid, true],
        ];
        for (const [orig, semi] of cases) {
          const items = toTrendBullets(orig, { splitSemicolon: semi });
          const joined = flat(items.map((b) => (b.label ? b.label + '：' : '') + b.text + b.tips.join('')).join('\n'));
          for (const line of orig.split('\n').map((l) => l.trim()).filter(Boolean)) {
            if (/^（相對於全年/.test(line)) continue;
            for (const seg of (semi ? line.split('；') : [line]).map(flat).map((s) => s.replace(/。$/, '')).filter(Boolean)) {
              // 時期提示會拆成「比較順／要放慢」兩條，月份仍保留
              const months = seg.match(/農曆(?:正月|二月|三月|四月|五月|六月|七月|八月|九月|十月|冬月|臘月)/g) ?? [];
              if (/是比較順的時期/.test(seg)) { for (const mo of months) expect(joined).toContain(mo); continue; }
              if (joined.includes(seg)) continue;
              const i = seg.indexOf('：');
              const body = i > 0 ? seg.slice(i + 1) : seg;
              expect(joined, `缺少：${seg}`).toContain(body);
            }
          }
          const labels = items.map((b) => b.label).filter(Boolean);
          expect(new Set(labels).size).toBe(labels.length);
        }
      }
    });
  }

  it('同一個依據的說明與建議合成一條', () => {
    const b = toTrendBullets('日月並明：太陽與太陰都亮。\n日月並明：適合把實力大方展現出來。');
    expect(b).toHaveLength(1);
    expect(b[0].label).toBe('日月並明');
    expect(b[0].tips).toEqual(['適合把實力大方展現出來。']);
  });

  it('最適合做：以「；」串起的行動各成一條', () => {
    const b = toTrendBullets('甲。；乙；丙。想推進重要的事，優先排在農曆五月、農曆九月。'.replace('。；', '；'), { splitSemicolon: true });
    expect(b.map((x) => x.text)).toEqual(['甲。', '乙。', '丙。', '想推進重要的事，優先排在農曆五月、農曆九月。']);
  });
});
