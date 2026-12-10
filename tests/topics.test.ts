import { describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune } from '../src/lib/fortune';
import { yearReport, natalReport } from '../src/lib/reports';
import { marriageReport } from '../src/lib/reports';
import { topicData, topicReport, topicText, cardTitle, TOPIC_IDS, HEALTH_NOTE, type TopicId } from '../src/lib/topics';

function chart(y: number, m: number, d: number, h: number, g: '男' | '女', mi = 30) {
  const nb = normalizeBirth({ calendar: 'solar', year: y, month: m, day: d, hour: h, minute: mi });
  return { zw: buildZiwei(nb.solarStr, nb.timeIndex, g), bz: buildBazi(y, m, d, h, mi, g), birthYear: y };
}
// 合成資料：不含任何真實個人資料（child 為虛構的 2015-05-18 出生）
const SAMPLES = {
  adult辰: chart(1983, 7, 23, 8, '男'),
  adult巳: chart(1983, 7, 23, 10, '男'),
  adultF: chart(1990, 1, 15, 15, '女', 0),
  child: chart(2015, 5, 18, 10, '女', 0),
  teen: chart(2010, 9, 9, 21, '男', 0),
};

describe('財運／學業事業／健康 區塊', () => {
  for (const [name, s] of Object.entries(SAMPLES)) {
    it(`${name}：三個區塊各有先天／今年／明年，條列非空且各有白話意思與小提醒`, () => {
      for (const t of TOPIC_IDS) {
        const d = topicData(s.zw, s.bz, t, undefined, 2026);
        expect(d.parts.map((p) => p.id)).toEqual(['natal', 'thisyear', 'nextyear']);
        expect(d.parts.map((p) => p.year)).toEqual([2026, 2026, 2027]);
        for (const p of d.parts) {
          expect(p.groups.length, `${name} ${t} ${p.id}`).toBeGreaterThan(0);
          expect(p.groups[0].bullets.length, `${name} ${t} ${p.id} 紫微條列`).toBeGreaterThan(0);
          for (const g of p.groups) for (const b of g.bullets) {
            expect(b.label.length).toBeGreaterThan(0);
            expect(b.meaning.length, `${b.label} meaning`).toBeGreaterThan(8);
            expect(b.tip.length, `${b.label} tip`).toBeGreaterThan(4);
            expect(b.meaning + b.tip, b.label).not.toMatch(/undefined|NaN|\[object/);
          }
        }
        // 今年／明年都帶流年層
        expect(d.parts[1].groups.some((g) => g.title.includes('流年層'))).toBe(true);
        expect(d.parts[2].groups.some((g) => g.title.includes('流年層'))).toBe(true);
      }
    });
  }

  it('依年齡切換：未滿 16 歲顯示學業、16 歲以上顯示事業（以該年西曆年 − 出生年計）', () => {
    const c = SAMPLES.child; // 2015 生：2026 → 11 歲
    expect(cardTitle('career', 2015, 2026)).toBe('學業');
    expect(cardTitle('career', 1983, 2026)).toBe('事業');
    const kid = topicData(c.zw, c.bz, 'career', undefined, 2026);
    expect(kid.parts.map((p) => p.label)).toEqual(['學業', '學業', '學業']);
    expect(topicReport(c.zw, c.bz, 'career', undefined, 2026).title).toBe('學業報告');
    const adult = topicData(SAMPLES.adult辰.zw, SAMPLES.adult辰.bz, 'career', undefined, 2026);
    expect(adult.parts.map((p) => p.label)).toEqual(['事業', '事業', '事業']);
    // 學業會看父母宮（學習環境）；事業不會
    expect(kid.parts[0].groups.some((g) => g.title.includes('父母宮'))).toBe(true);
    expect(adult.parts[0].groups.some((g) => g.title.includes('父母宮'))).toBe(false);
  });

  it('16 歲邊界：2010 生，今年（2025）15 歲＝學業、明年（2026）16 歲＝事業，同一區塊內各部分各自切換', () => {
    const t = SAMPLES.teen;
    const d = topicData(t.zw, t.bz, 'career', undefined, 2025);
    expect(d.parts.map((p) => [p.age, p.label])).toEqual([[15, '學業'], [15, '學業'], [16, '事業']]);
    expect(topicReport(t.zw, t.bz, 'career', undefined, 2025).title).toBe('學業／事業報告');
    expect(topicText(d)).toContain('學業');
  });

  it('年度分數沿用既有紫微類別分數（財運／工作（學業）／健康），不另算、不改動', () => {
    const { zw, bz } = SAMPLES.adult辰;
    const yr = yearReport(zw, bz, 2026, 'thisyear', '今年報告（2026）');
    for (const [t, key] of [['money', '財運'], ['career', '工作'], ['health', '健康']] as const) {
      const d = topicData(zw, bz, t, undefined, 2026);
      const x = fortune(zw, bz, 'year', { year: 2026 }, [key]).cats.find((q) => q.key === key)!;
      expect(d.parts[1].score!.score).toBe(x.score);
      expect(d.parts[1].score!.rating).toBe(x.rating);
      // 與今年報告的類別小節標題一致
      expect(yr.sections.some((s) => s.title.startsWith(`${key}：${x.rating}（${x.score}`))).toBe(true);
      expect(d.parts[0].score).toBeUndefined();
    }
    const kid = SAMPLES.child;
    const kd = topicData(kid.zw, kid.bz, 'career', undefined, 2026);
    const ky = yearReport(kid.zw, kid.bz, 2026, 'thisyear', '今年報告（2026）');
    expect(kd.parts[1].score!.label).toBe('學業指數');
    expect(ky.sections.some((s) => s.title.startsWith(`學業：${kd.parts[1].score!.rating}（${kd.parts[1].score!.score}`))).toBe(true);
  });

  it('健康：只有一般保養傾向的聲明；八字五行獨立成另一組，不混進紫微條列', () => {
    for (const s of Object.values(SAMPLES)) {
      const d = topicData(s.zw, s.bz, 'health', undefined, 2026);
      expect(d.disclaimer).toBe(HEALTH_NOTE);
      expect(d.disclaimer).toMatch(/不是醫療建議/);
      for (const p of d.parts) {
        const bz = p.groups.filter((g) => g.title.startsWith('八字'));
        expect(bz.length).toBe(1);
        expect(bz[0].bullets.length).toBeGreaterThan(0);
        for (const g of p.groups.filter((q) => !q.title.startsWith('八字'))) for (const b of g.bullets) expect(b.label + b.meaning).not.toMatch(/五行分布|日主/);
      }
      const all = topicText(d);
      expect(all).not.toMatch(/癌|絕症|死亡|必死|重病|診斷出/);
    }
    // 財運與事業區塊沒有八字組、也沒有醫療聲明
    const m = topicData(SAMPLES.adult辰.zw, SAMPLES.adult辰.bz, 'money', undefined, 2026);
    expect(m.disclaimer).toBeUndefined();
    expect(m.parts.every((p) => p.groups.every((g) => !g.title.startsWith('八字')))).toBe(true);
  });

  it('區塊是獨立的報告卡：不再塞進先天／今年／明年報告', () => {
    const { zw, bz } = SAMPLES.adult辰;
    expect(natalReport(zw, bz).topic).toBeUndefined();
    expect(yearReport(zw, bz, 2026, 'thisyear', 't').topic).toBeUndefined();
    for (const t of TOPIC_IDS as TopicId[]) {
      const r = topicReport(zw, bz, t, undefined, 2026);
      expect(r.sections.length).toBeGreaterThan(0);
      expect(r.topic.parts).toHaveLength(3);
    }
    const names = yearReport(zw, bz, 2026, 'thisyear', 't').sections.map((s) => s.title);
    expect(names.some((n) => /^(財運報告|事業報告|學業報告|健康報告)/.test(n))).toBe(false);
  });
});

describe('主題報告頁與姻緣（夫妻宮）報告同一套結構', () => {
  it('一句話總結 → 重點提醒 → 白話重點 → 特質 → 宮位・輔佐煞曜與雜曜／四化與飛化／三方四正／格局 → 今年／明年流年 → 分派對讀', () => {
    const { zw, bz } = SAMPLES.adult辰;
    const m = marriageReport(zw, bz).sections.map((s) => s.title);
    expect(m.slice(0, 6)).toEqual(['白話重點', '伴侶特質', '夫妻宮・輔佐煞曜與雜曜', '夫妻宮・四化與飛化', '夫妻宮・三方四正', '夫妻宮・格局']);
    for (const [t, pal, label] of [['money', '財帛宮', '財運'], ['career', '官祿宮', '事業'], ['health', '疾厄宮', '健康']] as const) {
      const r = topicReport(zw, bz, t, undefined, 2026);
      expect(r.headline && r.headline.length).toBeGreaterThan(5);
      expect(r.reminders!.length).toBeGreaterThan(0);
      expect(r.remindTitle).toBe(`${label}重點提醒`);
      expect(r.schools!.length).toBe(1);
      const titles = r.sections.map((s) => s.title);
      expect(titles.slice(0, 6)).toEqual(['白話重點', `${label}特質`, `${pal}・輔佐煞曜與雜曜`, `${pal}・四化與飛化`, `${pal}・三方四正`, `${pal}・格局`]);
      const yi = titles.indexOf(`2026 今年流年・${label}`), ni = titles.indexOf(`2027 明年流年・${label}`);
      expect(yi).toBeGreaterThan(5);
      expect(ni).toBe(yi + 1);
      // 流年段落保留既有分數
      const yp = r.topic.parts[1];
      expect(r.sections[yi].paras[0].label).toContain(`（${yp.score!.score}分）`);
    }
  });
});
