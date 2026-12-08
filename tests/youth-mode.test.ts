import { describe, it, expect } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, MAIN_CATS } from '../src/lib/fortune';
import { yearReport, decadeReport } from '../src/lib/reports';
import { focusDetail } from '../src/lib/focusPicks';
import { isYouthAge, youthLife, catDisplayLabel, filterYouthKeys, filterYouthCats } from '../src/lib/life';

const nb = normalizeBirth({ calendar: 'solar', year: 2015, month: 5, day: 18, hour: 10, minute: 0 });
const zw = buildZiwei(nb.solarStr, nb.timeIndex, '女');
const bz = buildBazi(2015, 5, 18, 10, 0, '女');

describe('未滿 16 歲紫微學業模式', () => {
  it('年齡邊界與標籤轉換：15 歲啟用、16 歲恢復成人類別', () => {
    expect(isYouthAge(2015, 2030)).toBe(true);  // 15 歲
    expect(isYouthAge(2015, 2031)).toBe(false); // 16 歲
    expect(catDisplayLabel('工作', true)).toBe('學業');
    expect(catDisplayLabel('工作', false)).toBe('工作');
    expect(filterYouthKeys(MAIN_CATS, true)).toEqual(['總運', '工作', '財運', '健康', '家庭']);
    expect(filterYouthKeys(['總運', '工作', '愛情', '子女'], true)).toEqual(['總運', '工作']);
    expect(youthLife({ job: '上班族', marriage: '已婚', children: '有' }, true)).toEqual({
      job: '學生', marriage: '未填', children: '未填',
    });
    expect(youthLife({ job: '上班族' }, false)).toEqual({ job: '上班族' });
  });

  it('流年報告（11 歲）：以學業取代工作、隱藏愛情與子女，且走勢與建議切合學生階段', () => {
    const rep = yearReport(zw, bz, 2026, 'thisyear', '今年報告（2026）');
    const titles = rep.sections.map((s) => s.title);
    expect(titles.some((t) => t.startsWith('學業：'))).toBe(true);
    expect(titles.some((t) => t.startsWith('工作：'))).toBe(false);
    expect(titles.some((t) => t.startsWith('愛情：'))).toBe(false);
    expect(titles.some((t) => t.startsWith('子女：'))).toBe(false);

    // 走勢圖：5 項（不含愛情），工作改為學業進修／學業
    expect(rep.trends).toHaveLength(5);
    expect(rep.trends!.some((t) => t.key === '愛情')).toBe(false);
    const study = rep.trends!.find((t) => t.key === '工作')!;
    expect(study.label).toBe('學業進修');
    expect(study.short).toBe('學業');
    expect(study.title).toContain('學業運勢');
    expect(study.summary.doGood + study.summary.avoid).not.toMatch(/升遷|加薪|離職|主管/);

    const fam = rep.trends!.find((t) => t.key === '家庭')!;
    expect(fam.summary.doGood + fam.summary.avoid).not.toMatch(/添丁|懷孕|生產|育兒/);

    // 逐月展望以「學業」呈現且不出現「愛情」
    const monthly = rep.sections.find((s) => s.title === '逐月展望（農曆）')!;
    expect(monthly.paras).toHaveLength(12);
    for (const p of monthly.paras) {
      expect(p.text).toContain('學業 ');
      expect(p.text).not.toContain('工作 ');
      expect(p.text).not.toContain('愛情 ');
    }

    // 重點提醒不出現工作／愛情／子女字樣
    for (const r of rep.reminders ?? []) {
      expect(r).not.toMatch(/^(愛情|子女)：/);
    }
  });

  it('流年報告（滿 16 歲）：自動恢復工作、愛情與子女類別', () => {
    const rep = yearReport(zw, bz, 2031, 'future', '2031 報告');
    const titles = rep.sections.map((s) => s.title);
    expect(titles.some((t) => t.startsWith('工作：'))).toBe(true);
    expect(titles.some((t) => t.startsWith('愛情：'))).toBe(true);
    expect(titles.some((t) => t.startsWith('子女：'))).toBe(true);
    expect(titles.some((t) => t.startsWith('學業：'))).toBe(false);
    expect(rep.trends).toHaveLength(6);
    expect(rep.trends!.find((t) => t.key === '工作')!.label).toBe('工作事業');
    expect(rep.trends!.some((t) => t.key === '愛情')).toBe(true);
  });

  it('大限報告（第一大限，未滿 16 歲）：概要、各類與逐年重點皆為學業模式', () => {
    const firstDec = zw.palaces.find((p) => p.decadal[0] <= 10)!.index;
    const rep = decadeReport(zw, bz, firstDec);
    const titles = rep.sections.map((s) => s.title);
    expect(titles.some((t) => t.startsWith('學業：'))).toBe(true);
    expect(titles.some((t) => t.startsWith('工作：'))).toBe(false);
    expect(titles.some((t) => t.startsWith('愛情：'))).toBe(false);
    const yrs = rep.sections.find((s) => s.title === '逐年重點')!;
    expect(yrs.paras.length).toBeGreaterThan(0);
    for (const p of yrs.paras) {
      expect(p.text).toContain('學業 ');
      expect(p.text).not.toContain('愛情 ');
    }
  });

  it('focusDetail 與 filterYouthCats 正確過濾愛情與子女', () => {
    const fr = fortune(zw, bz, 'year', { year: 2026, life: youthLife(undefined, true) }, MAIN_CATS);
    const allowed = filterYouthKeys(MAIN_CATS, true);
    expect(filterYouthCats(fr.cats, true).map((c) => c.key)).toEqual(allowed);
    const detail = focusDetail(fr, '總運', allowed);
    expect(detail.cats.some((c) => c.key === '愛情' || c.key === '子女')).toBe(false);
  });
});
