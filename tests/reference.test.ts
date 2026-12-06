import { describe, it, expect } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei, horoscope } from '../src/lib/ziwei';
import { buildBazi, mingGongOf, calcMingGua, xingyunOf, zizuoOf, xunkongOf, nayinOf, jieqiMonths, liunianList, liuriList } from '../src/lib/bazi';
import { tiaohouYongshen, analyzeBaziSchools } from '../src/lib/schools/bazi';

// 驗證基準：站主本人命盤（萬象有序 App 截圖轉錄）1983-07-23 08:30 辰時 男
const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30 });
const zw = buildZiwei(nb.solarStr, nb.timeIndex, '男');
const bz = buildBazi(nb.y, nb.m, nb.d, nb.h, nb.mi, '男');
const at = (branch: string) => zw.palaces.find((p) => p.branch === branch)!;
const majors = (b: string) => at(b).major.map((s) => s.name).sort();

describe('input normalisation', () => {
  it('辰時 and lunar date', () => {
    expect(nb.timeIndex).toBe(4);
    expect(zw.lunarDate).toBe('一九八三年六月十四');
    expect(zw.chineseDate).toBe('癸亥 己未 壬子 甲辰');
  });
  it('lunar input gives same solar date', () => {
    const l = normalizeBirth({ calendar: 'lunar', year: 1983, month: 6, day: 14, hour: 8, minute: 30 });
    expect(l.solarStr).toBe('1983-7-23');
  });
});

describe('紫微命盤 (iztro) matches reference', () => {
  it('命宮乙卯 天同(平)+地劫, 水二局', () => {
    const ming = zw.palaces[zw.soulIndex];
    expect(ming.stem + ming.branch).toBe('乙卯');
    expect(majors('卯')).toEqual(['天同']);
    expect(ming.major[0].brightness).toBe('平');
    expect(ming.minor.map((s) => s.name)).toContain('地劫');
    expect(zw.fiveElements).toBe('水二局');
  });
  const cases: [string, string[], Record<string, string>, Record<string, string>, string[]][] = [
    // branch, main stars, brightness, 生年四化, minor stars to contain
    ['巳', ['太陽'], { 太陽: '旺' }, {}, []],
    ['午', ['破軍'], { 破軍: '廟' }, { 破軍: '祿' }, ['文昌']],
    ['未', ['天機'], {}, {}, []],
    ['申', ['天府', '紫微'], {}, {}, ['文曲']],
    ['酉', ['太陰'], { 太陰: '旺' }, { 太陰: '科' }, []],
    ['戌', ['貪狼'], { 貪狼: '廟' }, { 貪狼: '忌' }, []],
    ['亥', ['巨門'], { 巨門: '旺' }, { 巨門: '權' }, ['陀羅']],
    ['子', ['天相', '廉貞'], {}, {}, ['祿存']],
    ['丑', ['天梁'], { 天梁: '旺' }, {}, ['擎羊', '火星']],
    ['寅', ['七殺'], { 七殺: '廟' }, {}, ['鈴星']],
    ['辰', ['武曲'], { 武曲: '廟' }, {}, []],
  ];
  for (const [b, ms, bright, hua, minors] of cases) {
    it(`${b}宮 ${ms.join('+')}`, () => {
      expect(majors(b)).toEqual([...ms].sort());
      for (const [s, v] of Object.entries(bright)) expect(at(b).major.find((x) => x.name === s)!.brightness).toBe(v);
      for (const [s, v] of Object.entries(hua)) expect(at(b).major.find((x) => x.name === s)!.birthHua).toBe(v);
      const mn = at(b).minor.map((x) => x.name);
      for (const m of minors) expect(mn).toContain(m);
    });
  }
  it('大限逆行（陰男）：命宮 2-11、兄弟 12-21', () => {
    expect(at('卯').decadal).toEqual([2, 11]);
    expect(at('寅').decadal).toEqual([12, 21]);
  });
  it('2026 流年丙午、虛歲44', () => {
    const h = horoscope(zw, '2026-7-1');
    expect(h.yearly.stem + h.yearly.branch).toBe('丙午');
    expect(h.age.nominalAge).toBe(44);
    expect(h.decadal.stem + h.decadal.branch).toBe('癸亥');
  });
});

describe('八字 (lunar-javascript) matches reference', () => {
  it('四柱', () => expect(bz.pillars.map((p) => p.gz)).toEqual(['癸亥', '己未', '壬子', '甲辰']));
  it('十神 癸劫 己官 甲食', () => expect([bz.pillars[0].ganGod, bz.pillars[1].ganGod, bz.pillars[3].ganGod]).toEqual(['劫財', '正官', '食神']));
  it('納音', () => expect(bz.pillars.map((p) => p.nayin)).toEqual(['大海水', '天上火', '桑柘木', '覆燈火']));
  it('地勢', () => expect(bz.pillars.map((p) => p.dishi)).toEqual(['臨官', '養', '帝旺', '墓']));
  it('空亡', () => expect(bz.pillars.map((p) => p.xunkong)).toEqual(['子丑', '子丑', '寅卯', '寅卯']));
  it('日主壬水 未月失令為身弱', () => { expect(bz.dayMaster).toBe('壬'); expect(bz.strength.verdict).toBe('身弱'); expect(bz.strength.deLing).toBe(false); });
  it('大運逆行 5年1個月8天起運', () => { expect(bz.forward).toBe(false); expect(bz.startYMDH.slice(0, 3)).toEqual([5, 1, 8]); });
  it('大運序列與歲數', () => {
    expect(bz.dayun.map((d) => d.gz)).toEqual(['戊午', '丁巳', '丙辰', '乙卯', '甲寅', '癸丑', '壬子', '辛亥', '庚戌', '己酉']);
    expect([bz.dayun[0].startAge, bz.dayun[0].endAge, bz.dayun[1].startAge, bz.dayun[1].endAge]).toEqual([6, 15, 16, 25]);
  });
  it('身宮甲子 胎元庚戌 胎息丁丑', () => { expect(bz.shenGong).toBe('甲子'); expect(bz.taiYuan).toBe('庚戌'); expect(bz.taiXi).toBe('丁丑'); });
  it('八字命宮預設節氣月為戊午', () => { expect(bz.mingGong).toBe('戊午'); expect(bz.mingGongJie).toBe('戊午'); expect(mingGongOf(bz, 'jie')).toBe('戊午'); });
  it('同盤 08:30 尚未交大暑，中氣命宮同為戊午', () => expect(bz.mingGongZhongQi).toBe('戊午'));
  it('命卦艮卦西四命、司令己土', () => {
    expect(bz.mingGua).toBe('艮卦'); expect(bz.guaGroup).toBe('西四命');
    expect(bz.renyuan).toMatch(/^己土用事/);
    expect(calcMingGua(1983, 7, 23, 8, 30, '男')).toEqual(expect.objectContaining({ name: '艮卦', group: '西四命' }));
  });
  it('起運 5年1月8日22時，交運逢戊、癸年立秋後24天', () => {
    expect(bz.startYMDH).toEqual([5, 1, 8, 22]);
    expect(bz.jiaoyunText).toMatch(/逢戊、癸年/);
    expect(bz.jiaoyunText).toMatch(/立秋後24天/);
    expect(bz.startSolarHms.startsWith('1988-09-01 06:30')).toBe(true);
  });
  it('原局自坐 帝旺／冠帶／帝旺／衰（與地勢不同）', () => {
    expect(bz.pillars.map((p) => zizuoOf(p.gan, p.zhi))).toEqual(['帝旺', '冠帶', '帝旺', '衰']);
    expect(bz.pillars.map((p) => p.dishi)).toEqual(['臨官', '養', '帝旺', '墓']);
  });
  it('細盤參考：2018乙卯、2027丁未、小寒癸丑', () => {
    const yun = '乙卯';
    expect(xingyunOf('壬', '卯')).toBe('死');
    expect(zizuoOf('乙', '卯')).toBe('臨官');
    expect(xunkongOf('乙卯')).toBe('子丑');
    expect(nayinOf('乙卯')).toBe('大溪水');
    expect(xingyunOf('壬', '未')).toBe('養');
    expect(zizuoOf('丁', '未')).toBe('冠帶');
    expect(xunkongOf('丁未')).toBe('寅卯');
    expect(nayinOf('丁未')).toBe('天河水');
    const months = jieqiMonths(2027);
    const xh = months.find((m) => m.jie === '小寒');
    expect(xh?.gz).toBe('癸丑');
    expect(xh?.dateLabel).toBe('1.6');
    expect(xingyunOf('壬', '丑')).toBe('衰');
    expect(zizuoOf('癸', '丑')).toBe('冠帶');
    expect(xunkongOf('癸丑')).toBe('寅卯');
    expect(nayinOf('癸丑')).toBe('桑柘木');
  });
  it('調候用神與扶抑用神可不同（六月壬水）', () => {
    const th = tiaohouYongshen(bz)!;
    expect(th.yong).toEqual(['辛', '甲', '癸']);
    expect(bz.yongshen.favorable).toContain('金');
    expect(bz.yongshen.favorable).toContain('水');
    expect(bz.yongshen.unfavorable).toContain('木'); // 扶抑仍列木為忌，層級則是輕忌（調候用甲）
    expect(bz.yongshen.grades.find((g) => g.el === '木')?.grade).toBe('輕忌');
    const bun = analyzeBaziSchools(bz, { dayunGz: '乙卯', yearGz: '丁未' });
    expect(bun.schools.map((s) => s.id)).toEqual(['ziping', 'fuyi', 'tiao', 'mang', 'sanming']);
    expect(bun.compare.title).toBe('各派異同');
    const all = JSON.stringify(bun);
    expect(all).toMatch(/調候/);
    expect(all).toMatch(/扶抑/);
    expect(bun.compare.paras.some((p) => (p.text || '').includes('並不一致') || (p.text || '').includes('不同') || (p.text || '').includes('分歧'))).toBe(true);
  });

  it('合沖：五合甲己、子未害、子辰半合水、亥未拱木', () => {
    const d = bz.relations.map((r) => r.desc);
    expect(d).toContain('甲己合（化土）');
    expect(d).toContain('子未害');
    expect(d.some((x) => x.startsWith('子辰半合水') || x.startsWith('辰子半合水'))).toBe(true);
    expect(d.some((x) => x.includes('拱木局'))).toBe(true);
  });
  it('流年 2026 丙午 44歲、2027 丁未', () => {
    const l = liunianList(2026, 2, 1983);
    expect(l[0]).toEqual({ year: 2026, gz: '丙午', age: 44 });
    expect(l[1].gz).toBe('丁未');
  });
  it('格局：月令未土己透 → 正官格', () => expect(bz.geju.name).toBe('正官格'));
});

describe('運程列標示', () => {
  it('流日遇到農曆初一改寫月名，其餘用中文日期', () => {
    const days = liuriList('2026-11-07', '2026-12-06');
    const first = days.find((d) => d.lunarDay === 1);
    expect(first).toBeTruthy();
    expect(first!.lunarText).toMatch(/月$/);
    expect(days.find((d) => d.date === '2026-11-07')!.lunarText).toBe('廿九');
    expect(days.find((d) => d.date === '2026-12-06')!.lunarText).toBe('廿八');
  });
});
