import L from 'lunar-javascript';
import { STEMS, BRANCHES, STEM_ELEMENT, BRANCH_ELEMENT, LUNAR_MONTH_CN } from './consts';
import { toTw } from './zhTw';
import { tiaohouOf } from './analysis/classics';
import type { Gender } from './input';
const { Solar } = L as any;

export const t2 = toTw;

export const HIDDEN: Record<string, string[]> = {
  子: ['癸'], 丑: ['己', '癸', '辛'], 寅: ['甲', '丙', '戊'], 卯: ['乙'], 辰: ['戊', '乙', '癸'], 巳: ['丙', '庚', '戊'],
  午: ['丁', '己'], 未: ['己', '丁', '乙'], 申: ['庚', '壬', '戊'], 酉: ['辛'], 戌: ['戊', '辛', '丁'], 亥: ['壬', '甲'],
};
const GEN: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const CTRL: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
export const yinyang = (stem: string) => STEMS.indexOf(stem as any) % 2 === 0 ? '陽' : '陰';
/** 十神：以日干 dm 看 other 天干 */
export function tenGod(dm: string, other: string): string {
  const a = STEM_ELEMENT[dm], b = STEM_ELEMENT[other];
  const same = yinyang(dm) === yinyang(other);
  if (a === b) return same ? '比肩' : '劫財';
  if (GEN[a] === b) return same ? '食神' : '傷官';
  if (CTRL[a] === b) return same ? '偏財' : '正財';
  if (CTRL[b] === a) return same ? '七殺' : '正官';
  return same ? '偏印' : '正印';
}
export const branchMainStem = (b: string) => HIDDEN[b][0];
export const tenGodOfBranch = (dm: string, b: string) => tenGod(dm, branchMainStem(b));
export const GOD_GROUP: Record<string, string> = { 比肩: '比劫', 劫財: '比劫', 食神: '食傷', 傷官: '食傷', 偏財: '財', 正財: '財', 七殺: '官殺', 正官: '官殺', 偏印: '印', 正印: '印' };
/** 五行 → 相對日主的十神類別 */
export function groupOfElement(dm: string, el: string) {
  const a = STEM_ELEMENT[dm];
  if (el === a) return '比劫'; if (GEN[a] === el) return '食傷'; if (CTRL[a] === el) return '財'; if (CTRL[el] === a) return '官殺'; return '印';
}
export function elementOfGroup(dm: string, g: string) {
  const a = STEM_ELEMENT[dm];
  return { 比劫: a, 食傷: GEN[a], 財: CTRL[a], 官殺: Object.keys(CTRL).find((k) => CTRL[k] === a)!, 印: Object.keys(GEN).find((k) => GEN[k] === a)! }[g]!;
}

export interface Pillar { label: string; gan: string; zhi: string; gz: string; ganGod: string; zhiGods: string[]; hidden: string[]; nayin: string; dishi: string; xunkong: string; }
export interface DaYun { index: number; gz: string; startYear: number; endYear: number; startAge: number; endAge: number; }
export interface Relation { type: string; desc: string; members: string[]; }
export interface ShenSha { name: string; pillars: string[]; basis: string; }
export type YongGrade = '喜用' | '次喜' | '閒' | '輕忌' | '忌';
export interface ElGrade { el: string; grade: YongGrade; note?: string }
export const YONG_ELS = ['木', '火', '土', '金', '水'] as const;
export const GRADE_STEM_W: Record<YongGrade, number> = { 喜用: 1.2, 次喜: 0.6, 閒: 0, 輕忌: -0.4, 忌: -1.2 };
export const GRADE_HIDE_W: Record<YongGrade, number> = { 喜用: 1, 次喜: 0.5, 閒: 0, 輕忌: -0.35, 忌: -1 };
export function formatYongshenGrades(grades: ElGrade[]): string {
  return grades.map((g) => (g.note ? `${g.el}：${g.grade}（${g.note}）` : `${g.el}：${g.grade}`)).join('・');
}
export function elGradeOf(ys: { favorable: string[]; unfavorable: string[]; grades?: ElGrade[] }, el: string): ElGrade {
  return ys.grades?.find((g) => g.el === el) ?? { el, grade: ys.favorable.includes(el) ? '喜用' : ys.unfavorable.includes(el) ? '忌' : '閒' };
}

export interface Strength { score: number; ratio: number; verdict: '身強' | '身弱' | '中和偏強' | '中和偏弱'; deLing: boolean; detail: { el: string; weight: number; group: string }[]; reasons: string[]; }
export interface BaZi {
  pillars: Pillar[]; dayMaster: string; dmElement: string; gender: Gender;
  mingGong: string; mingGongJie: string; mingGongZhongQi: string; shenGong: string; taiYuan: string; taiXi: string; mingGua: string; guaGroup: string; renyuan: string;
  forward: boolean; startText: string; startSolar: string; startSolarHms: string; jiaoyunText: string; startYMDH: [number, number, number, number];
  dayun: DaYun[]; xiaoyun: { year: number; age: number; gz: string }[]; strength: Strength; relations: Relation[]; shensha: ShenSha[];
  geju: { name: string; basis: string; chapter: string };
  yongshen: { favorable: string[]; unfavorable: string[]; useGroup: string; reasons: string[]; grades: ElGrade[]; tiaohou: string[] };
  birthYear: number; lunarMonth: number; monthBranch: string; solar: { y: number; m: number; d: number; h: number; mi: number };
}


/**
 * 八字命宮地支：月數＋時數皆從寅起（寅 1…丑 12），和 < 14 用 14 減、否則用 26 減；天干五虎遁。
 * 《三命通會》「論坐命宮」：「先將所生之月從子上起正月……逆行十二位，次將所生之時加於所生之月，順行十二位，逢卯即安命宮。」
 * （是「順行逢卯」，不是逆數生時；後者是紫微安命法。）
 * 《五行精紀》「起命宮例」：「凡起命宮，看當生太陽在何宮，以本生時加太陽順數見卯為命宮。……約法正月太陽在子，二月在亥。」
 *
 * 兩種「所生之月」：
 *  - 節氣月（預設，與月柱相同，多數軟體）：立春寅、驚蟄卯……小暑未、立秋申。
 *  - 中氣／太陽過宮：《命理探源》「交過中氣，即作次月推」；與「正月太陽在子」一致：
 *    大寒後作正月（寅）、雨水後二月（卯）……夏至後六月（未）、大暑後七月（申）。
 *    例：1983-07-23 08:30 尚未交大暑，中氣月仍是夏至後的六月未，命宮戊午（與節氣月相同）；
 *    當日 18:04 交大暑之後，中氣月改為七月申，命宮丁巳，而節氣月要到立秋才換申，此時仍是戊午。
 */
export type MingGongMethod = 'jie' | 'zhongqi';

/** 上一個中氣所對應的「作次月」月支（大寒→寅、夏至→未、大暑→申），精確到時分。 */
const QI_NEXT_MONTH: Record<string, string> = {
  大寒: '寅', 雨水: '卯', 春分: '辰', 穀雨: '巳', 谷雨: '巳', 小滿: '午', 小满: '午',
  夏至: '未', 大暑: '申', 處暑: '酉', 处暑: '酉', 秋分: '戌', 霜降: '亥',
  小雪: '子', 冬至: '丑',
};
const MONTH_NUM = ['', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'];
/** 五虎遁：甲己丙、乙庚戊、丙辛庚、丁壬壬、戊癸甲 */
const YIN_STEM = [2, 4, 6, 8, 0];

export function zhongQiMonthZhi(lunar: any): string {
  const qi = lunar.getPrevQi();
  const z = QI_NEXT_MONTH[qi.getName()];
  if (!z) throw new Error('未知中氣：' + qi.getName());
  return z;
}


const GUA = ['', '坎', '坤', '震', '巽', '坤', '乾', '兌', '艮', '離']; // 5 男寄坤（女見下）
const GUA_GROUP: Record<string, string> = { 坎: '東四命', 離: '東四命', 震: '東四命', 巽: '東四命', 乾: '西四命', 坤: '西四命', 艮: '西四命', 兌: '西四命' };

/** 八宅命卦：立春換年。男 (2000−年) mod 9（0 作 9，5 寄坤），女 (年−2000+6) mod 9（0 作 9，5 寄艮）。 */
export function calcMingGua(y: number, m: number, d: number, h: number, mi: number, gender: Gender): { name: string; num: number; group: string } {
  const solar = Solar.fromYmdHms(y, m, d, h, mi, 0);
  const lichun = solar.getLunar().getJieQiTable()['立春'] || solar.getLunar().getJieQiTable()['LI_CHUN'];
  let year = y;
  if (lichun) {
    const ly = lichun.getYear(), lm = lichun.getMonth(), ld = lichun.getDay(), lh = lichun.getHour(), lmi = lichun.getMinute();
    const before = y < ly || (y === ly && (m < lm || (m === lm && (d < ld || (d === ld && (h < lh || (h === lh && mi < lmi)))))));
    if (before) year = y - 1;
  }
  let n = gender === '男' ? ((2000 - year) % 9 + 9) % 9 : ((year - 2000 + 6) % 9 + 9) % 9;
  if (n === 0) n = 9;
  if (n === 5) n = gender === '男' ? 2 : 8;
  const name = GUA[n] + '卦';
  return { name, num: n, group: GUA_GROUP[GUA[n]] };
}

/** 《子平真詮》十二月令人元司令分野：從該月「節」起算日數。 */
const RENYUAN_TABLE: Record<string, { stem: string; days: number }[]> = {
  寅: [{ stem: '戊', days: 7 }, { stem: '丙', days: 7 }, { stem: '甲', days: 16 }],
  卯: [{ stem: '甲', days: 10 }, { stem: '乙', days: 20 }],
  辰: [{ stem: '乙', days: 9 }, { stem: '癸', days: 3 }, { stem: '戊', days: 18 }],
  巳: [{ stem: '戊', days: 5 }, { stem: '庚', days: 9 }, { stem: '丙', days: 16 }],
  午: [{ stem: '丙', days: 10 }, { stem: '己', days: 9 }, { stem: '丁', days: 11 }],
  未: [{ stem: '丁', days: 9 }, { stem: '乙', days: 3 }, { stem: '己', days: 18 }],
  申: [{ stem: '戊', days: 10 }, { stem: '壬', days: 3 }, { stem: '庚', days: 17 }],
  酉: [{ stem: '庚', days: 10 }, { stem: '辛', days: 20 }],
  戌: [{ stem: '辛', days: 9 }, { stem: '丁', days: 3 }, { stem: '戊', days: 18 }],
  亥: [{ stem: '戊', days: 7 }, { stem: '甲', days: 5 }, { stem: '壬', days: 18 }],
  子: [{ stem: '壬', days: 10 }, { stem: '癸', days: 20 }],
  丑: [{ stem: '癸', days: 9 }, { stem: '辛', days: 3 }, { stem: '己', days: 18 }],
};

export function calcRenyuan(lunar: any): string {
  const jie = lunar.getPrevJie();
  const js = jie.getSolar();
  const now = lunar.getSolar();
  const days = (Date.UTC(now.getYear(), now.getMonth() - 1, now.getDay(), now.getHour(), now.getMinute()) - Date.UTC(js.getYear(), js.getMonth() - 1, js.getDay(), js.getHour(), js.getMinute())) / 86400000;
  const zhi = lunar.getMonthZhiExact ? lunar.getMonthZhiExact() : lunar.getMonthZhi();
  const segs = RENYUAN_TABLE[zhi] || [];
  let acc = 0;
  let hit = segs[segs.length - 1];
  for (const seg of segs) {
    acc += seg.days;
    if (days < acc) { hit = seg; break; }
  }
  const el = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' }[hit.stem];
  const dayN = Math.floor(days) + 1;
  return `${hit.stem}${el}用事（${jie.getName()}後第${dayN}日）`;
}

export function mingGongOf(b: { mingGongJie: string; mingGongZhongQi: string }, method: MingGongMethod = 'jie') {
  return method === 'zhongqi' ? b.mingGongZhongQi : b.mingGongJie;
}

const NAYIN30 = ['海中金', '爐中火', '大林木', '路旁土', '劍鋒金', '山頭火', '澗下水', '城頭土', '白蠟金', '楊柳木', '泉中水', '屋上土', '霹靂火', '松柏木', '長流水', '砂中金', '山下火', '平地木', '壁上土', '金箔金', '覆燈火', '天河水', '大驛土', '釵釧金', '桑柘木', '大溪水', '沙中土', '天上火', '石榴木', '大海水'];
export function nayinOf(gz: string): string {
  for (let i = 0; i < 60; i++) if (STEMS[i % 10] + BRANCHES[i % 12] === gz) return NAYIN30[Math.floor(i / 2)];
  return '';
}

export const CHANG_SHENG = ['長生', '沐浴', '冠帶', '臨官', '帝旺', '衰', '病', '死', '墓', '絕', '胎', '養'] as const;
/** 各天干長生位：陽干順行、陰干逆行。 */
const CS_START: Record<string, string> = { 甲: '亥', 丙: '寅', 戊: '寅', 庚: '巳', 壬: '申', 乙: '午', 丁: '酉', 己: '酉', 辛: '子', 癸: '卯' };
export function changsheng(stem: string, branch: string): string {
  const start = CS_START[stem], si = BRANCHES.indexOf(start as any), bi = BRANCHES.indexOf(branch as any);
  if (si < 0 || bi < 0) return '';
  const yang = STEMS.indexOf(stem as any) % 2 === 0;
  return CHANG_SHENG[yang ? (bi - si + 12) % 12 : (si - bi + 12) % 12];
}
/** 星運：日主對該支的長生狀態。 */
export const xingyunOf = (dm: string, zhi: string) => changsheng(dm, zhi);
/** 自坐：該柱天干對自己地支的長生狀態（陽順陰逆）。 */
export const zizuoOf = (gan: string, zhi: string) => changsheng(gan, zhi);

export function jiaziIndex(gz: string): number {
  for (let i = 0; i < 60; i++) if (STEMS[i % 10] + BRANCHES[i % 12] === gz) return i;
  return -1;
}
const XUN_KONG = ['戌亥', '申酉', '午未', '辰巳', '寅卯', '子丑'];
export function xunkongOf(gz: string): string {
  const i = jiaziIndex(gz);
  return i < 0 ? '' : XUN_KONG[Math.floor(i / 10)];
}

export function formatJiaoyun(startSolar: any): string {
  const l = startSolar.getLunar();
  const jie = l.getPrevJie();
  const js = jie.getSolar();
  const days = (Date.UTC(startSolar.getYear(), startSolar.getMonth() - 1, startSolar.getDay(), startSolar.getHour(), startSolar.getMinute())
    - Date.UTC(js.getYear(), js.getMonth() - 1, js.getDay(), js.getHour(), js.getMinute())) / 86400000;
  const stem = l.getYearInGanZhiExact()[0];
  const pair = STEMS[(STEMS.indexOf(stem as any) + 5) % 10];
  return `逢${stem}、${pair}年 ${t2(jie.getName())}後${Math.floor(days)}天 交大運`;
}

/** 立春起算的十二節氣月（流年所屬節氣年），含節名、起始日期與月柱干支。 */
const JIE_MONTHS: { name: string; keys: string[] }[] = [
  { name: '立春', keys: ['立春', 'LI_CHUN'] },
  { name: '驚蟄', keys: ['驚蟄', '惊蛰', 'JING_ZHE'] },
  { name: '清明', keys: ['清明'] },
  { name: '立夏', keys: ['立夏'] },
  { name: '芒種', keys: ['芒種', '芒种'] },
  { name: '小暑', keys: ['小暑'] },
  { name: '立秋', keys: ['立秋'] },
  { name: '白露', keys: ['白露'] },
  { name: '寒露', keys: ['寒露'] },
  { name: '立冬', keys: ['立冬'] },
  { name: '大雪', keys: ['大雪'] },
  { name: '小寒', keys: ['XIAO_HAN'] },
];
export function jieqiMonths(year: number): { jie: string; gz: string; start: string; end: string; dateLabel: string }[] {
  const table = Solar.fromYmd(year, 6, 1).getLunar().getJieQiTable();
  const pick = (keys: string[]) => { for (const k of keys) if (table[k]) return table[k]; return null; };
  const starts = JIE_MONTHS.map((j) => ({ name: j.name, solar: pick(j.keys) }));
  const nextChun = table['LI_CHUN'];
  const out: { jie: string; gz: string; start: string; end: string; dateLabel: string }[] = [];
  for (let i = 0; i < starts.length; i++) {
    const s = starts[i].solar;
    if (!s) continue;
    const e = (i + 1 < starts.length ? starts[i + 1].solar : nextChun);
    const l = s.getLunar();
    const endDay = e ? e.next(-1) : s;
    out.push({ jie: starts[i].name, gz: l.getMonthInGanZhiExact(), start: s.toYmd(), end: endDay.toYmd(), dateLabel: `${s.getMonth()}.${s.getDay()}` });
  }
  return out;
}

export function liuriList(start: string, end: string): { date: string; gz: string; lunarDay: number; lunarText: string; monthLabel: string; label: string }[] {
  const [sy, sm, sd] = start.split('-').map(Number);
  const [ey, em, ed] = end.split('-').map(Number);
  let s = Solar.fromYmd(sy, sm, sd);
  const last = `${ey}-${String(em).padStart(2, '0')}-${String(ed).padStart(2, '0')}`;
  const out: { date: string; gz: string; lunarDay: number; lunarText: string; monthLabel: string; label: string }[] = [];
  for (let i = 0; i < 40; i++) {
    const ymd = s.toYmd();
    const l = s.getLunar();
    const lm = Math.abs(l.getMonth());
    const monthLabel = `${l.getMonth() < 0 ? '閏' : ''}${LUNAR_MONTH_CN[lm - 1] ?? l.getMonthInChinese() + '月'}`;
    const lunarText = l.getDay() === 1 ? monthLabel : l.getDayInChinese();
    out.push({ date: ymd, gz: l.getDayInGanZhi(), lunarDay: l.getDay(), lunarText, monthLabel, label: `${lunarText} ${s.getMonth()}.${s.getDay()}` });
    if (ymd >= last) break;
    s = s.next(1);
  }
  return out;
}

export function shenshaOn(natal: Pillar[], extra: Pillar): string[] {
  return calcShensha([...natal, extra]).filter((s) => s.pillars.includes(extra.label)).map((s) => s.name);
}

export function calcMingGong(yearGan: string, monthZhi: string, timeZhi: string): string {
  const mi = MONTH_NUM.indexOf(monthZhi), ti = MONTH_NUM.indexOf(timeZhi);
  if (mi < 1 || ti < 1) throw new Error('命宮干支無效');
  let offset = mi + ti;
  offset = (offset >= 14 ? 26 : 14) - offset;
  const yin = YIN_STEM[STEMS.indexOf(yearGan as any) % 5];
  return STEMS[(yin + offset - 1 + 10) % 10] + MONTH_NUM[offset];
}

export function buildBazi(y: number, m: number, d: number, h: number, mi: number, gender: Gender, ziRule: 'zi23' | 'zi00' = 'zi23'): BaZi {
  const solar = Solar.fromYmdHms(y, m, d, h, mi, 0);
  const lunar = solar.getLunar();
  const ec = lunar.getEightChar();
  ec.setSect(ziRule === 'zi23' ? 1 : 2);
  const dm = ec.getDayGan();
  const P = ['Year', 'Month', 'Day', 'Time'], LBL = ['年柱', '月柱', '日柱', '時柱'];
  const pillars: Pillar[] = P.map((k, i) => {
    const gan = ec[`get${k}Gan`](), zhi = ec[`get${k}Zhi`]();
    return { label: LBL[i], gan, zhi, gz: gan + zhi, ganGod: i === 2 ? (gender === '男' ? '元男' : '元女') : tenGod(dm, gan), zhiGods: HIDDEN[zhi].map((s) => tenGod(dm, s)), hidden: HIDDEN[zhi], nayin: t2(ec[`get${k}NaYin`]()), dishi: t2(ec[`get${k}DiShi`]()), xunkong: ec[`get${k}XunKong`]() };
  });
  const yun = ec.getYun(gender === '男' ? 1 : 0, 2);
  const startYMDH: [number, number, number, number] = [yun.getStartYear(), yun.getStartMonth(), yun.getStartDay(), yun.getStartHour()];
  const allYun = yun.getDaYun(11);
  const dayun: DaYun[] = allYun.slice(1, 11).map((x: any) => ({ index: x.getIndex(), gz: x.getGanZhi(), startYear: x.getStartYear(), endYear: x.getEndYear(), startAge: x.getStartAge(), endAge: x.getEndAge() }));
  const xiaoyun = (allYun[0]?.getXiaoYun?.() || []).map((x: any) => ({ year: x.getYear(), age: x.getAge(), gz: x.getGanZhi() }));
  const startSol = yun.getStartSolar();
  const strength = calcStrength(pillars, dm);
  const geju = calcGeju(pillars, dm);
  const lunarMonth = Math.abs(lunar.getMonth());
  const yongshen = calcYongshen(strength, dm, pillars, lunarMonth);
  const gua = calcMingGua(y, m, d, h, mi, gender);
  const [sy, sm, sd, sh] = startYMDH;
  const hms: string = startSol.toYmdHms();
  return {
    pillars, dayMaster: dm, dmElement: STEM_ELEMENT[dm], gender,
    mingGongJie: ec.getMingGong(), mingGongZhongQi: calcMingGong(ec.getYearGan(), zhongQiMonthZhi(lunar), pillars[3].zhi), mingGong: ec.getMingGong(), shenGong: ec.getShenGong(), taiYuan: ec.getTaiYuan(), taiXi: ec.getTaiXi(),
    forward: yun.isForward(), startText: `${sy}年${sm}月${sd}日${sh}時上大運`,
    startSolar: startSol.toYmd(), startSolarHms: hms.length >= 16 ? hms.slice(0, 16) : hms,
    jiaoyunText: formatJiaoyun(startSol), startYMDH, dayun, xiaoyun, strength, relations: calcRelations(pillars), shensha: calcShensha(pillars),
    mingGua: gua.name, guaGroup: gua.group, renyuan: calcRenyuan(lunar), geju, yongshen, birthYear: y, lunarMonth, monthBranch: pillars[1].zhi, solar: { y, m, d, h, mi },
  };
}

/**
 * 日主強弱（明確分項，月令為先）：
 *  得令 L：月支藏干（本氣/中氣/餘氣 0.6/0.3/0.1，兩藏干 0.7/0.3，單藏干 1）中印、比劫所占比例。
 *  得地 D：日支 0.4、年支 0.3、時支 0.3，各支藏干中印、比劫所占比例的加權和（通根）。
 *  得勢 S：年干、月干、時干中印、比劫的比例。
 *  生扶比例 = 0.45·L + 0.30·D + 0.25·S。時柱最多只影響約 0.17，避免差一個時辰就翻盤。
 *  判定：≥ 0.58 身強；0.50–0.58 中和偏強；0.42–0.50 中和偏弱；< 0.42 身弱。中和帶內喜忌只取方向、不滿扣。
 */
export const STRENGTH_W = { ling: 0.45, di: 0.3, shi: 0.25 } as const;
export const STRENGTH_BAND = { strong: 0.58, mid: 0.5, weak: 0.42 } as const;
const hiddenW = (n: number) => (n === 1 ? [1] : n === 2 ? [0.7, 0.3] : [0.6, 0.3, 0.1]);
export function isWeakStrength(s: Pick<Strength, 'ratio'>) { return s.ratio < STRENGTH_BAND.mid; }
export function inNeutralBand(s: Pick<Strength, 'ratio'>) { return s.ratio >= STRENGTH_BAND.weak && s.ratio < STRENGTH_BAND.strong; }
export function calcStrength(pillars: Pillar[], dm: string): Strength {
  const detail: Strength['detail'] = [];
  pillars.forEach((p, i) => { if (i !== 2) detail.push({ el: STEM_ELEMENT[p.gan], weight: 1, group: groupOfElement(dm, STEM_ELEMENT[p.gan]) }); });
  pillars.forEach((p, i) => {
    const ws = hiddenW(p.hidden.length);
    const mult = i === 1 ? 2 : 1;
    p.hidden.forEach((s, k) => detail.push({ el: STEM_ELEMENT[s], weight: ws[k] * mult, group: groupOfElement(dm, STEM_ELEMENT[s]) }));
  });
  const total = detail.reduce((a, b) => a + b.weight, 0);
  const sup = (g: string) => g === '比劫' || g === '印';
  const branchShare = (p: Pillar) => { const ws = hiddenW(p.hidden.length); return p.hidden.reduce((a, s, k) => a + (sup(groupOfElement(dm, STEM_ELEMENT[s])) ? ws[k] : 0), 0); };
  const L = branchShare(pillars[1]);
  const D = 0.4 * branchShare(pillars[2]) + 0.3 * branchShare(pillars[0]) + 0.3 * branchShare(pillars[3]);
  const S = [pillars[0], pillars[1], pillars[3]].filter((p) => sup(groupOfElement(dm, STEM_ELEMENT[p.gan]))).length / 3;
  const ratio = STRENGTH_W.ling * L + STRENGTH_W.di * D + STRENGTH_W.shi * S;
  const support = detail.filter((x) => sup(x.group)).reduce((a, b) => a + b.weight, 0);
  const mg = groupOfElement(dm, BRANCH_ELEMENT[pillars[1].zhi]);
  const deLing = mg === '比劫' || mg === '印';
  const B = STRENGTH_BAND;
  const verdict: Strength['verdict'] = ratio >= B.strong ? '身強' : ratio >= B.mid ? '中和偏強' : ratio >= B.weak ? '中和偏弱' : '身弱';
  const zhis = pillars.map((p) => p.zhi);
  const has = (z: string) => zhis.includes(z);
  const combos: string[] = [];
  for (const [a, b, c, el] of [['申', '子', '辰', '水'], ['亥', '卯', '未', '木'], ['寅', '午', '戌', '火'], ['巳', '酉', '丑', '金']] as [string, string, string, string][]) {
    const n = [a, b, c].filter(has).length;
    if (n >= 2) combos.push(n === 3 ? `${a}${b}${c}三合${el}` : `${[a, b, c].filter(has).join('')}半合${el}`);
  }
  for (const [a, b, el] of [['亥', '子', '水'], ['寅', '卯', '木'], ['巳', '午', '火'], ['申', '酉', '金']] as [string, string, string][]) {
    if (has(a) && has(b)) combos.push(`${a}${b}半會${el}`);
  }
  const reasons = [
    `月令${pillars[1].zhi}屬${BRANCH_ELEMENT[pillars[1].zhi]}，對日主${dm}${STEM_ELEMENT[dm]}而言是「${mg}」，${deLing ? '得令' : '失令'}。`,
    `日支${pillars[2].zhi}為${changsheng(dm, pillars[2].zhi)}，年支${pillars[0].zhi}為${changsheng(dm, pillars[0].zhi)}${combos.length ? `；另見${combos.join('、')}` : ''}。`,
    `得令 ${(L * 100).toFixed(0)}%（月令占 45%）、得地 ${(D * 100).toFixed(0)}%（日支、年支、時支通根，占 30%）、得勢 ${(S * 100).toFixed(0)}%（年月時干，占 25%），生扶比例 ${(ratio * 100).toFixed(0)}%。`,
    `判定界線：58% 以上身強、42% 以下身弱，中間為中和${ratio >= B.weak && ratio < B.strong ? '；落在中和帶內，喜忌只取方向，不按滿分扣加' : ''}。`,
  ];
  return { score: support - (total - support), ratio, verdict, deLing, detail, reasons };
}

export const ZP_CHAPTER: Record<string, string> = { 正官: '三十一、論正官', 七殺: '三十九、論偏官', 正財: '三十三、論財', 偏財: '三十三、論財', 正印: '三十五、論印綬', 偏印: '三十五、論印綬', 食神: '三十七、論食神', 傷官: '四十一、論傷官', 比肩: '四十五、論建祿月劫', 劫財: '四十五、論建祿月劫' };
/** 依《子平真詮》「八字用神，專求月令」取格：月令藏干透出者優先（本氣 > 中氣 > 餘氣），皆不透取本氣。 */
export function calcGeju(pillars: Pillar[], dm: string) {
  const mz = pillars[1].zhi; const hid = HIDDEN[mz];
  const stems = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  let pick = hid.find((s) => stems.includes(s));
  let basis = pick ? `月令${mz}藏${hid.join('')}，其中「${pick}」透出天干` : `月令${mz}藏干皆未透，取本氣「${hid[0]}」`;
  if (!pick) pick = hid[0];
  let god = tenGod(dm, pick);
  let name = god === '比肩' ? '建祿格' : god === '劫財' ? (yinyang(dm) === '陽' ? '陽刃格' : '月劫格') : god === '偏印' ? '偏印格' : god === '正印' ? '正印格' : god === '七殺' ? '七殺格' : god + '格';
  if (god === '劫財' && yinyang(dm) === '陽') basis += '（陽干月令逢劫為刃）';
  return { name, basis: `${basis}，對日主${dm}為${god}，故為${name}。`, chapter: god === '劫財' && yinyang(dm) === '陽' ? '四十三、論陽刃' : ZP_CHAPTER[god] };
}

export function buildYongGrades(dm: string, favorable: string[], unfavorable: string[], lunarMonth?: number): { grades: ElGrade[]; tiaohou: string[] } {
  const tiaohou = lunarMonth ? (tiaohouOf(dm, lunarMonth)?.yong ?? []) : [];
  const grades: ElGrade[] = YONG_ELS.map((el) => {
    const tiaoStems = tiaohou.filter((st) => STEM_ELEMENT[st] === el);
    if (favorable.includes(el)) {
      return { el, grade: '喜用' as const, note: tiaoStems.length ? `兼調候用${tiaoStems.join('')}` : undefined };
    }
    if (unfavorable.includes(el) && tiaoStems.length) {
      return { el, grade: '輕忌' as const, note: `調候用${tiaoStems.join('')}` };
    }
    if (unfavorable.includes(el)) return { el, grade: '忌' as const };
    return { el, grade: '閒' as const, note: tiaoStems.length ? `調候用${tiaoStems.join('')}` : undefined };
  });
  return { grades, tiaohou };
}

export function calcYongshen(s: Strength, dm: string, pillars: Pillar[], lunarMonth?: number) {
  const by: Record<string, number> = { 比劫: 0, 印: 0, 食傷: 0, 財: 0, 官殺: 0 };
  s.detail.forEach((d) => (by[d.group] += d.weight));
  const reasons: string[] = [];
  let useGroup: string; let fav: string[];
  const weak = isWeakStrength(s);
  if (weak) {
    const heavy = ['官殺', '財', '食傷'].sort((a, b) => by[b] - by[a])[0];
    if (heavy === '官殺') { useGroup = '印'; fav = ['印', '比劫']; reasons.push(`日主偏弱，剋身的官殺最重（${by['官殺'].toFixed(1)}），取印星化官殺之力、轉而生身（殺印相生／官印相生），比劫為輔。`); }
    else if (heavy === '財') { useGroup = '比劫'; fav = ['比劫', '印']; reasons.push(`日主偏弱，財星最重（${by['財'].toFixed(1)}），財多身弱，取比劫分財幫身，印星為輔。`); }
    else { useGroup = '印'; fav = ['印', '比劫']; reasons.push(`日主偏弱，食傷洩氣最重（${by['食傷'].toFixed(1)}），取印星制食傷並生身。`); }
  } else {
    const heavy = ['比劫', '印'].sort((a, b) => by[b] - by[a])[0];
    if (heavy === '印') { useGroup = '財'; fav = ['財', '食傷']; reasons.push(`日主偏強，印星最重（${by['印'].toFixed(1)}），取財星制印（財星壞印反成用），食傷為輔。`); }
    else if (by['官殺'] > 0.8) { useGroup = '官殺'; fav = ['官殺', '財']; reasons.push(`日主偏強，比劫重（${by['比劫'].toFixed(1)}），局中有官殺可用，取官殺制比劫、財星生官殺。`); }
    else { useGroup = '食傷'; fav = ['食傷', '財']; reasons.push(`日主偏強，比劫重而官殺不顯，取食傷洩秀、生財。`); }
  }
  const all = ['比劫', '印', '食傷', '財', '官殺'];
  const unfav = all.filter((g) => !fav.includes(g));
  const favorable = fav.map((g) => elementOfGroup(dm, g));
  const unfavorable = unfav.map((g) => elementOfGroup(dm, g));
  const built = buildYongGrades(dm, favorable, unfavorable, lunarMonth);
  const tiaohou = built.tiaohou;
  // 中和帶：強弱只差一點，扶抑方向保留，但喜用降為次喜、忌降為輕忌，避免一個時辰之差讓喜忌整個顛倒
  const neutral = inNeutralBand(s);
  const grades = neutral ? built.grades.map((g) => (g.grade === '喜用' ? { ...g, grade: '次喜' as const, note: [g.note, '中和帶'].filter(Boolean).join('，') } : g.grade === '忌' ? { ...g, grade: '輕忌' as const, note: [g.note, '中和帶'].filter(Boolean).join('，') } : g)) : built.grades;
  if (neutral) reasons.push('日主落在中和帶（生扶比例 42%–58%），扶抑喜忌只取方向：喜用降為次喜、忌降為輕忌。');
  reasons.push(`五行換算：扶抑喜 ${fav.map((g) => `${g}（${elementOfGroup(dm, g)}）`).join('、')}；忌 ${unfav.map((g) => `${g}（${elementOfGroup(dm, g)}）`).join('、')}。`);
  if (tiaohou.length) {
    reasons.push(`調候用神為${tiaohou.join('、')}。喜忌改採層級（喜用／次喜／閒／輕忌／忌）：${formatYongshenGrades(grades)}。調候所取的天干不按純忌滿扣。`);
  } else {
    reasons.push(`喜忌層級：${formatYongshenGrades(grades)}。`);
  }
  reasons.push('此為扶抑法的簡化推算，並以《窮通寶鑑》調候用神修正層級，實際取用仍需參酌格局成敗（見《子平真詮》），請視為參考起點而非定論。');
  return { favorable, unfavorable, useGroup, reasons, grades, tiaohou };
}

// ---------- 合沖刑害 ----------
const GAN_HE: [string, string, string][] = [['甲', '己', '土'], ['乙', '庚', '金'], ['丙', '辛', '水'], ['丁', '壬', '木'], ['戊', '癸', '火']];
const GAN_CHONG: [string, string][] = [['甲', '庚'], ['乙', '辛'], ['丙', '壬'], ['丁', '癸']];
const ZHI_HE: [string, string, string][] = [['子', '丑', '土'], ['寅', '亥', '木'], ['卯', '戌', '火'], ['辰', '酉', '金'], ['巳', '申', '水'], ['午', '未', '土']];
const ZHI_CHONG: [string, string][] = [['子', '午'], ['丑', '未'], ['寅', '申'], ['卯', '酉'], ['辰', '戌'], ['巳', '亥']];
const ZHI_HAI: [string, string][] = [['子', '未'], ['丑', '午'], ['寅', '巳'], ['卯', '辰'], ['申', '亥'], ['酉', '戌']];
const ZHI_PO: [string, string][] = [['子', '酉'], ['卯', '午'], ['辰', '丑'], ['未', '戌'], ['寅', '亥'], ['巳', '申']];
const SANHE: [string, string, string, string][] = [['申', '子', '辰', '水'], ['亥', '卯', '未', '木'], ['寅', '午', '戌', '火'], ['巳', '酉', '丑', '金']];
const SANHUI: [string, string, string, string][] = [['寅', '卯', '辰', '木'], ['巳', '午', '未', '火'], ['申', '酉', '戌', '金'], ['亥', '子', '丑', '水']];
const XING: [string, string, string][] = [['寅', '巳', '無恩之刑'], ['巳', '申', '無恩之刑'], ['申', '寅', '無恩之刑'], ['丑', '戌', '恃勢之刑'], ['戌', '未', '恃勢之刑'], ['未', '丑', '恃勢之刑'], ['子', '卯', '無禮之刑']];
const SELF_XING = ['辰', '午', '酉', '亥'];

export function relationsBetween(gans: { k: string; v: string }[], zhis: { k: string; v: string }[]): Relation[] {
  const out: Relation[] = [];
  const pairs = <T,>(arr: T[]) => arr.flatMap((a, i) => arr.slice(i + 1).map((b) => [a, b] as [T, T]));
  for (const [a, b] of pairs(gans)) {
    for (const [x, y, e] of GAN_HE) if ((a.v === x && b.v === y) || (a.v === y && b.v === x)) out.push({ type: '天干五合', desc: `${x}${y}合（化${e}）`, members: [a.k, b.k] });
    for (const [x, y] of GAN_CHONG) if ((a.v === x && b.v === y) || (a.v === y && b.v === x)) out.push({ type: '天干相沖', desc: `${x}${y}沖`, members: [a.k, b.k] });
    const he = GAN_HE.some(([x, y]) => (a.v === x && b.v === y) || (a.v === y && b.v === x));
    if (!he) {
      const ea = STEM_ELEMENT[a.v], eb = STEM_ELEMENT[b.v];
      if (CTRL[ea] === eb) out.push({ type: '天干相克', desc: `${a.v}${b.v}相克`, members: [a.k, b.k] });
      else if (CTRL[eb] === ea) out.push({ type: '天干相克', desc: `${b.v}${a.v}相克`, members: [a.k, b.k] });
    }
  }
  for (const [a, b] of pairs(zhis)) {
    const has = (x: string, y: string) => (a.v === x && b.v === y) || (a.v === y && b.v === x);
    for (const [x, y, e] of ZHI_HE) if (has(x, y)) out.push({ type: '六合', desc: `${x}${y}合${e}`, members: [a.k, b.k] });
    for (const [x, y] of ZHI_CHONG) if (has(x, y)) out.push({ type: '六沖', desc: `${x}${y}沖`, members: [a.k, b.k] });
    for (const [x, y] of ZHI_HAI) if (has(x, y)) out.push({ type: '相害', desc: `${x}${y}害`, members: [a.k, b.k] });
    for (const [x, y] of ZHI_PO) if (has(x, y)) out.push({ type: '相破', desc: `${x}${y}破`, members: [a.k, b.k] });
    for (const [x, y, n] of XING) if (has(x, y)) out.push({ type: '相刑', desc: `${x}${y}刑（${n}）`, members: [a.k, b.k] });
    if (a.v === b.v && SELF_XING.includes(a.v)) out.push({ type: '自刑', desc: `${a.v}${a.v}自刑`, members: [a.k, b.k] });
    for (const [s, w, m, e] of SANHE) {
      if (has(w, s) || has(w, m)) out.push({ type: '半合', desc: `${a.v}${b.v}半合${e}局`, members: [a.k, b.k] });
      else if (has(s, m)) out.push({ type: '拱合', desc: `${a.v}${b.v}拱${e}局（缺${w}）`, members: [a.k, b.k] });
    }
  }
  const zs = zhis.map((z) => z.v);
  for (const [x, y, z, e] of SANHE) if ([x, y, z].every((q) => zs.includes(q))) out.push({ type: '三合局', desc: `${x}${y}${z}三合${e}局`, members: zhis.filter((q) => [x, y, z].includes(q.v)).map((q) => q.k) });
  for (const [x, y, z, e] of SANHUI) if ([x, y, z].every((q) => zs.includes(q))) out.push({ type: '三會方', desc: `${x}${y}${z}會${e}方`, members: zhis.filter((q) => [x, y, z].includes(q.v)).map((q) => q.k) });
  return out;
}
export function calcRelations(p: Pillar[]) {
  return relationsBetween(p.map((x) => ({ k: x.label, v: x.gan })), p.map((x) => ({ k: x.label, v: x.zhi })));
}

// ---------- 神煞 ----------
const TIANYI: Record<string, string> = { 甲: '丑未', 戊: '丑未', 庚: '丑未', 乙: '子申', 己: '子申', 丙: '亥酉', 丁: '亥酉', 壬: '巳卯', 癸: '巳卯', 辛: '寅午' };
const WENCHANG: Record<string, string> = { 甲: '巳', 乙: '午', 丙: '申', 丁: '酉', 戊: '申', 己: '酉', 庚: '亥', 辛: '子', 壬: '寅', 癸: '卯' };
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const REN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
const JINYU: Record<string, string> = { 甲: '辰', 乙: '巳', 丙: '未', 丁: '申', 戊: '未', 己: '申', 庚: '戌', 辛: '亥', 壬: '丑', 癸: '寅' };
const TAIJI: Record<string, string> = { 甲: '子午', 乙: '子午', 丙: '卯酉', 丁: '卯酉', 戊: '辰戌丑未', 己: '辰戌丑未', 庚: '寅亥', 辛: '寅亥', 壬: '巳申', 癸: '巳申' };
const grp = (b: string) => SANHE.find((g) => g.slice(0, 3).includes(b))!;
const SANHE_SHA: Record<string, (g: string[]) => string> = {
  驛馬: (g) => ({ 申: '寅', 寅: '申', 巳: '亥', 亥: '巳' } as any)[g[0]],
  桃花: (g) => ({ 申: '酉', 寅: '卯', 巳: '午', 亥: '子' } as any)[g[0]],
  華蓋: (g) => g[2], 將星: (g) => g[1],
  劫煞: (g) => ({ 申: '巳', 寅: '亥', 巳: '寅', 亥: '申' } as any)[g[0]],
  亡神: (g) => ({ 申: '亥', 寅: '巳', 巳: '申', 亥: '寅' } as any)[g[0]],
};
const HONGLUAN: Record<string, string> = { 子: '卯', 丑: '寅', 寅: '丑', 卯: '子', 辰: '亥', 巳: '戌', 午: '酉', 未: '申', 申: '未', 酉: '午', 戌: '巳', 亥: '辰' };
const TIANDE: Record<string, string> = { 寅: '丁', 卯: '申', 辰: '壬', 巳: '辛', 午: '亥', 未: '甲', 申: '癸', 酉: '寅', 戌: '丙', 亥: '乙', 子: '巳', 丑: '庚' };
const YUEDE: Record<string, string> = { 寅: '丙', 午: '丙', 戌: '丙', 申: '壬', 子: '壬', 辰: '壬', 亥: '甲', 卯: '甲', 未: '甲', 巳: '庚', 酉: '庚', 丑: '庚' };
const GUCHEN: Record<string, [string, string]> = { 亥: ['寅', '戌'], 子: ['寅', '戌'], 丑: ['寅', '戌'], 寅: ['巳', '丑'], 卯: ['巳', '丑'], 辰: ['巳', '丑'], 巳: ['申', '辰'], 午: ['申', '辰'], 未: ['申', '辰'], 申: ['亥', '未'], 酉: ['亥', '未'], 戌: ['亥', '未'] };

export function calcShensha(p: Pillar[]): ShenSha[] {
  const out: ShenSha[] = [];
  const add = (name: string, targets: string, basis: string, useGan = false) => {
    const hit = p.filter((x) => targets.includes(useGan ? x.gan : x.zhi)).map((x) => x.label);
    if (hit.length) { const e = out.find((o) => o.name === name); if (e) e.pillars = [...new Set([...e.pillars, ...hit])]; else out.push({ name, pillars: hit, basis }); }
  };
  const [Y, M, D] = p;
  add('天乙貴人', TIANYI[D.gan] + TIANYI[Y.gan], `以日干${D.gan}、年干${Y.gan}查`);
  add('文昌貴人', WENCHANG[D.gan], `以日干${D.gan}查`);
  add('太極貴人', TAIJI[D.gan], `以日干${D.gan}查`);
  add('祿神', LU[D.gan], `日干${D.gan}祿在${LU[D.gan]}`);
  if (REN[D.gan]) add('羊刃', REN[D.gan], `日干${D.gan}刃在${REN[D.gan]}`);
  add('金輿', JINYU[D.gan], `以日干${D.gan}查`);
  for (const base of [Y, D]) {
    const g = grp(base.zhi) as any as string[];
    for (const [n, f] of Object.entries(SANHE_SHA)) add(n, f(g), `以${base.label === '年柱' ? '年支' : '日支'}${base.zhi}（${g.slice(0, 3).join('')}）查`);
  }
  add('紅鸞', HONGLUAN[Y.zhi], `以年支${Y.zhi}查`);
  add('天喜', BRANCHES[(BRANCHES.indexOf(HONGLUAN[Y.zhi] as any) + 6) % 12], `紅鸞對宮`);
  const [gc, gs] = GUCHEN[Y.zhi];
  add('孤辰', gc, `以年支${Y.zhi}查`); add('寡宿', gs, `以年支${Y.zhi}查`);
  add('天德貴人', TIANDE[M.zhi], `以月支${M.zhi}查`, STEMS.includes(TIANDE[M.zhi] as any));
  add('月德貴人', YUEDE[M.zhi], `以月支${M.zhi}查`, true);
  if (['庚辰', '庚戌', '壬辰', '戊戌'].includes(D.gz)) out.push({ name: '魁罡', pillars: ['日柱'], basis: '日柱為庚辰、庚戌、壬辰、戊戌' });
  return out;
}

/** 某日期的流年/流月/流日干支 */
export function ganzhiOf(y: number, m: number, d: number) {
  const l = Solar.fromYmdHms(y, m, d, 12, 0, 0).getLunar();
  return { year: l.getYearInGanZhiExact(), month: l.getMonthInGanZhiExact(), day: l.getDayInGanZhi(), lunarMonth: l.getMonth(), lunarDay: l.getDay(), lunarText: `${l.getMonth() < 0 ? '閏' : ''}${l.getMonthInChinese()}月${l.getDayInChinese()}` };
}
export function liunianList(startYear: number, count: number, birthYear: number) {
  return Array.from({ length: count }, (_, i) => { const y = startYear + i; const l = Solar.fromYmd(y, 7, 1).getLunar(); return { year: y, gz: l.getYearInGanZhi(), age: y - birthYear + 1 }; });
}
/** 某農曆年各月的干支與西曆起訖（以節氣月為準） */
export function liuyueList(lunarYear: number) {
  const out: { month: number; gz: string; start: string; end: string }[] = [];
  const LunarY = (L as any).LunarYear.fromYear(lunarYear);
  const months = LunarY.getMonthsInYear().filter((mm: any) => mm.getMonth() > 0);
  for (const mm of months) {
    const first = (L as any).Lunar.fromYmd(lunarYear, mm.getMonth(), 1);
    const s = first.getSolar();
    const days = mm.getDayCount();
    const e = s.next(days - 1);
    out.push({ month: mm.getMonth(), gz: (L as any).Lunar.fromYmd(lunarYear, mm.getMonth(), 15).getMonthInGanZhiExact(), start: s.toYmd(), end: e.toYmd() });
  }
  return out;
}

/** 歲運干支層；大運可只取天干或地支（「前五年看天干、後五年看地支」）。 */
export type GzLayer = { gz: string; name: string; weight: number; part?: '干' | '支' };
/** 取出該層實際作用的天干、地支；不作用的一半為空字串。 */
export function gzParts(e: { gz: string; part?: '干' | '支' }): { g: string; z: string } {
  return { g: e.part === '支' ? '' : e.gz[0], z: e.part === '干' ? '' : e.gz[1] };
}
/** 第 k 步大運的實際交運日（第一步依起運日，之後每十年同月同日）。 */
export function jiaoyunDate(bz: BaZi, k: number): string {
  const [y, m, d] = bz.startSolar.split('-').map(Number);
  return `${y + 10 * k}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
const iso = (s: string) => { const [y, m, d] = s.split('-').map(Number); return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };
/**
 * 依實際交運日找出某日所在的大運，以及該日在這步大運的前五年（看天干）或後五年（看地支）。
 * 子平通行：「大運十年，上五年看天干，下五年看地支」。
 */
export function dayunAt(bz: BaZi, date: string): { dy: DaYun; k: number; part: '干' | '支'; yearsIn: number } | null {
  const D = iso(date);
  for (let k = bz.dayun.length - 1; k >= 0; k--) {
    const s = jiaoyunDate(bz, k);
    if (D >= s) {
      if (k === bz.dayun.length - 1 && D >= jiaoyunDate(bz, k + 1)) return null;
      const [y0, m0, d0] = s.split('-').map(Number), [y1, m1, d1] = D.split('-').map(Number);
      const yearsIn = (y1 - y0) + ((m1 - m0) * 31 + (d1 - d0)) / 372;
      return { dy: bz.dayun[k], k, part: yearsIn < 5 ? '干' : '支', yearsIn };
    }
  }
  return null;
}
