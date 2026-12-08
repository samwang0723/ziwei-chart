import { describe, it, expect } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { buildBaziReport } from '../src/lib/bazi-analysis';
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

describe('未滿 16 歲八字學業模式', () => {
  it('未滿 16 歲（11 歲）：分項解讀以學業／學習方式／才藝為先，不出現事業、婚戀、妻夫星或進財', () => {
    const rep = buildBaziReport(bz, 2026);
    expect(rep.topics).toHaveLength(7);
    expect(rep.topics[0].h).toBe('① 學業與課業表現');
    expect(rep.topics[1].h).toBe('② 學習方式與進修節奏');
    expect(rep.topics[2].h).toContain('潛力與才藝');
    expect(rep.topics[4].h).toBe('⑤ 同儕互動與情緒表達');
    expect(rep.topics[6].h).toBe('⑦ 零用錢與自律習慣');

    const topicsText = rep.topics.map((p) => `${p.h}${p.t}`).join('\n');
    expect(topicsText).not.toMatch(/婚戀|妻星|夫星|利進財|以專業換財|① 事業/);

    // 流年表中未滿 16 歲的年份皆轉為學業與作息語境
    const youthRows = rep.years.rows.filter((r) => isYouthAge(bz.birthYear, r.year));
    expect(youthRows.length).toBeGreaterThan(0);
    for (const r of youthRows) {
      expect(r.areas).not.toMatch(/事業|感情|子女/);
      expect(r.trend).not.toMatch(/沖夫妻宮|升遷|職位|專業變現|事業擴張|比劫爭財/);
      expect(r.tags.join('')).not.toContain('沖夫妻宮');
    }

    // 童年大運結構不出現成人職場／婚姻／房產用語
    for (const d of rep.dayunStructures) {
      if (isYouthAge(bz.birthYear, Math.floor((d.startYear + d.endYear) / 2))) {
        const dTxt = `${d.基調}${d.節奏參考}${d.十神讀法}${d.交脫期}`;
        expect(dTxt).not.toMatch(/婚姻、房產|穩定加薪|業績獎金|副業|離職創業|結婚/);
      }
    }

    expect(rep.advice[0].h).toContain('學業與節奏策略');
    expect(rep.advice[1].h).toBe('專注與零用錢管理');
    expect(rep.questions[2]).toContain('學業');
  });

  it('滿 16 歲（2031 年）：自動恢復八字成人分項與語境', () => {
    const rep = buildBaziReport(bz, 2031);
    expect(rep.topics[0].h).toBe('① 事業');
    expect(rep.topics[1].h).toBe('② 財運');
    expect(rep.topics[3].h).toBe('④ 婚戀');
    expect(rep.topics[6].h).toBe('⑦ 學業進修');
  });
});
