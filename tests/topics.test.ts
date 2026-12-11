import { describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune } from '../src/lib/fortune';
import { yearReport, natalReport } from '../src/lib/reports';
import { marriageReport } from '../src/lib/reports';
import { topicData, topicReport, cardTitle, TOPIC_IDS, HEALTH_NOTE, type TopicId } from '../src/lib/topics';
import { readingText, type Reading } from '../src/lib/reading';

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
    expect(JSON.stringify(topicReport(t.zw, t.bz, 'career', undefined, 2025).reading)).toContain('學業');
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
      const all = readingText(topicReport(s.zw, s.bz, 'health', undefined, 2026).reading!);
      expect(all).not.toMatch(/癌|絕症|死亡|必死|重病|診斷出|開刀|手術/);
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

describe('四份報告（姻緣／財運／事業學業／健康）共用的白話解讀結構', () => {
  const KINDS = [['marriage', '夫妻宮分析'], ['money', '財帛宮分析'], ['career', '官祿宮分析'], ['health', '疾厄宮分析']] as const;
  const reading = (s: (typeof SAMPLES)[keyof typeof SAMPLES], k: string, year = 2026): Reading =>
    (k === 'marriage' ? marriageReport(s.zw, s.bz) : topicReport(s.zw, s.bz, k as TopicId, undefined, year)).reading!;
  const flat = (r: Reading) => readingText(r);

  for (const [name, s] of Object.entries(SAMPLES)) {
    it(`${name}：核心總覽 3–4 句完整白話、關鍵字標籤、四個章節、無 undefined／NaN`, () => {
      for (const [k] of KINDS) {
        const r = k === 'marriage' ? reading(s, k) : reading(s, k, 2026);
        expect(r.overview.length, `${name} ${k}`).toBeGreaterThanOrEqual(3);
        expect(r.overview.length).toBeLessThanOrEqual(4);
        for (const o of r.overview) { expect(o.length).toBeGreaterThan(15); expect(o).toMatch(/[。]$/); }
        expect(r.overview.join('')).toMatch(/今年/);
        expect(r.overview.join('')).toMatch(/明年/);
        expect(r.chips.length).toBeGreaterThanOrEqual(3);
        expect(r.chips.length).toBeLessThanOrEqual(5);
        expect(r.sections).toHaveLength(3);
        for (const sec of r.sections) {
          expect(sec.title.length).toBeGreaterThan(3);
          expect(sec.paras.length + (sec.groups?.length ?? 0) + (sec.tips?.length ?? 0)).toBeGreaterThan(0);
        }
        expect(r.sections[2].tips!.length).toBeGreaterThanOrEqual(3);
        expect(r.sections[2].tips!.length).toBeLessThanOrEqual(4);
        expect(r.years.map((y) => y.year)).toEqual([2026, 2027].map((y) => (k === 'marriage' ? new Date().getFullYear() + (y - 2026) : y)));
        expect(flat(r)).not.toMatch(/undefined|NaN|\[object/);
        // 不得倒出一整串沒有解釋的術語標籤
        expect(r.overview.join('')).not.toMatch(/（底盤）|×0\.5/);
      }
    });
  }

  it('章節標題：姻緣／財運／事業／健康各自對應的四個主題', () => {
    const s = SAMPLES.adult辰;
    expect(reading(s, 'marriage').sections.map((x) => x.title)).toEqual(['先天感情體質與吸引的對象', '相處模式與容易卡關的盲點', '經營感情的實用建議']);
    expect(reading(s, 'money').sections.map((x) => x.title)).toEqual(['先天賺錢模式與財富體質', '聚財能力與漏財盲點', '適合你的理財與增財策略']);
    expect(reading(s, 'career').sections.map((x) => x.title)).toEqual(['先天職場定位與適合的舞台', '事業助力與容易卡關的盲點', '職場發展與突圍建議']);
    expect(reading(s, 'health').sections.map((x) => x.title)).toEqual(['先天體質與精力節奏', '容易消耗與需要留意的重點', '日常保養與作息建議']);
    for (const [k, sub] of KINDS) {
      const r = k === 'marriage' ? marriageReport(s.zw, s.bz) : topicReport(s.zw, s.bz, k, undefined, 2026);
      expect(r.reading!.palaceSub).toBe(sub);
      expect(r.reading!.yearsTitle).toMatch(/今年與明年.*走勢/);
    }
  });

  it('學業版（2015 生、2026 年 11 歲）：學習特質、學習環境（父母宮）、容易分心與學習建議、學業走勢', () => {
    const r = reading(SAMPLES.child, 'career');
    expect(r.label).toBe('學業');
    expect(r.sections.map((x) => x.title)).toEqual(['學習特質與天賦方向', '學習環境與師長互動', '容易分心的盲點與學習建議']);
    expect(r.yearsTitle).toContain('學業');
    expect(r.years.every((y) => y.score.label === '學業指數')).toBe(true);
    expect(r.sections[1].paras.join('')).toMatch(/父母宮/);
    expect(flat(r)).not.toMatch(/undefined|NaN/);
  });

  it('年度分數沿用既有 fortune() 的類別分數，不另算（姻緣＝愛情）', () => {
    const { zw, bz } = SAMPLES.adult辰;
    const now = new Date().getFullYear();
    for (const [k, cat] of [['marriage', '愛情'], ['money', '財運'], ['career', '工作'], ['health', '健康']] as const) {
      const r = k === 'marriage' ? marriageReport(zw, bz).reading! : topicReport(zw, bz, k, undefined, 2026).reading!;
      const base = k === 'marriage' ? now : 2026;
      r.years.forEach((y, n) => {
        const x = fortune(zw, bz, 'year', { year: base + n }, [cat]).cats.find((q) => q.key === cat)!;
        expect(y.score.score).toBe(x.score);
        expect(y.score.rating).toBe(x.rating);
        expect(readingText(r)).toContain(`${x.score} 分（${x.rating}）`);
      });
    }
  });

  it('底部「命理依據」保留技術明細與分派對讀；主報告不再有舊的一句話總結與零散技術區塊', () => {
    const { zw, bz } = SAMPLES.adult辰;
    for (const [k] of KINDS) {
      const r = k === 'marriage' ? marriageReport(zw, bz) : topicReport(zw, bz, k as TopicId, undefined, 2026);
      expect(r.headline).toBeUndefined();
      expect(r.reminders).toBeUndefined();
      expect(r.schools!.length).toBe(1);
      const titles = r.sections.map((x) => x.title).join('｜');
      expect(titles).toMatch(/輔佐煞曜與雜曜/);
      expect(titles).toMatch(/四化與飛化/);
      expect(titles).toMatch(/三方四正/);
      expect(titles).toMatch(/格局/);
      expect(r.sections.some((x) => x.title === '白話重點')).toBe(false);
      // 分數依據（含術語）只放在底部，不進主報告文字
      for (const y of r.reading!.years) expect(readingText(r.reading!)).not.toContain(y.basis);
    }
  });

  it('健康：八字五行補充是流年之後的獨立小卡，與紫微各自獨立；附醫療免責', () => {
    for (const s of Object.values(SAMPLES)) {
      const r = reading(s, 'health');
      expect(r.extra).toHaveLength(1);
      expect(r.extra![0].title).toMatch(/八字五行.*各自獨立/);
      expect(r.extra![0].items.length).toBeGreaterThan(2);
      expect(r.disclaimer).toMatch(/不是醫療建議/);
      expect(readingText(r)).toMatch(/不是醫療建議/);
      expect(readingText(r)).not.toMatch(/undefined|NaN/);
    }
    for (const k of ['marriage', 'money', 'career']) expect(reading(SAMPLES.adult辰, k).extra).toBeUndefined();
  });

  it('寫作品質：沒有同一句話在同一份報告裡重複三次以上', () => {
    for (const s of Object.values(SAMPLES)) for (const [k] of KINDS) {
      const r = reading(s, k);
      const sents = readingText(r).split(/[。\n]/).map((x) => x.trim()).filter((x) => x.length > 12);
      const cnt = new Map<string, number>();
      for (const x of sents) cnt.set(x, (cnt.get(x) ?? 0) + 1);
      for (const [x, n] of cnt) expect(n, `${k}：「${x}」`).toBeLessThan(3);
    }
  });

  it('依這張盤的真實星曜寫：兩張不同的盤，總覽與盲點不會一模一樣', () => {
    for (const [k] of KINDS) {
      const a = reading(SAMPLES.adult辰, k).overview.slice(0, 2).join('');
      const b = reading(SAMPLES.adultF, k).overview.slice(0, 2).join('');
      const c = reading(SAMPLES.teen, k).overview.slice(0, 2).join('');
      expect(new Set([a, b, c]).size, k).toBeGreaterThan(1);
    }
  });
});
