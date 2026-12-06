import L from 'lunar-javascript';
const { Solar, Lunar } = L as any;

export type Gender = '男' | '女';
export type EventCategory = '婚姻' | '戀愛' | '離婚' | '生子' | '搬家' | '購屋' | '升遷' | '創業' | '離職' | '考試' | '生病' | '手術' | '親人過世' | '意外' | '官司' | '財務進帳' | '財務破耗' | '出國' | '換工作' | '公司倒閉' | '流產／墮胎' | '其他';
export interface LifeEvent {
  id: string; date: string; category: EventCategory; note?: string;
  /** 日期精度：只知年份或月份時，只用到那一層運限 */
  precision?: 'day' | 'month' | 'year';
  /** 好事／壞事；未填則依類別（婚姻好、生病壞、搬家等為變動） */
  polarity?: 'good' | 'bad' | 'change';
  /** 評分類別（總運、工作、財運、愛情、健康）；未填則依事件類別對應 */
  cat?: '總運' | '工作' | '財運' | '愛情' | '健康' | '家庭';
}
export interface Profile {
  id: string;
  name: string;
  gender: Gender;
  calendar: 'solar' | 'lunar';
  year: number; month: number; day: number;
  isLeap?: boolean;
  hour: number; minute: number;
  /** 子時換日：'zi23' 23:00 換日（日柱以次日論）；'zi00' 早晚子時（晚子時日柱不換） */
  ziRule?: 'zi23' | 'zi00';
  /** 指定時辰序號（0 早子 … 12 晚子）；未指定則由鐘點推算 */
  timeIndexOverride?: number | null;
  events: LifeEvent[];
  /** 選填，只影響白話，不改評分 */
  job?: string;
  marriage?: string;
  children?: string;
  createdAt?: number;
}
export interface NormalizedBirth { y: number; m: number; d: number; h: number; mi: number; timeIndex: number; solarStr: string; lunarText: string; }

export function hourToTimeIndex(h: number): number {
  if (h === 23) return 12;
  if (h === 0) return 0;
  return Math.floor((h + 1) / 2);
}
/** 時辰序號 → 代表鐘點（取中間） */
export function timeIndexToClock(t: number): [number, number] {
  if (t === 0) return [0, 30];
  if (t === 12) return [23, 30];
  return [t * 2, 0];
}

export function normalizeBirth(p: Pick<Profile, 'calendar' | 'year' | 'month' | 'day' | 'isLeap' | 'hour' | 'minute' | 'timeIndexOverride'>): NormalizedBirth {
  let y = p.year, m = p.month, d = p.day;
  if (p.calendar === 'lunar') {
    const lu = Lunar.fromYmdHms(p.year, p.isLeap ? -p.month : p.month, p.day, p.hour, p.minute, 0);
    const s = lu.getSolar();
    y = s.getYear(); m = s.getMonth(); d = s.getDay();
  }
  const dt = new Date(y, m - 1, d);
  if (!(y >= 1800 && y <= 2100) || dt.getMonth() !== m - 1 || dt.getDate() !== d) throw new Error('invalid date');
  if (p.calendar === 'lunar') {
    const back = Solar.fromYmd(y, m, d).getLunar();
    if (back.getDay() !== p.day || Math.abs(back.getMonth()) !== p.month) throw new Error('invalid lunar date');
  }
  let h = p.hour, mi = p.minute;
  let timeIndex = hourToTimeIndex(h);
  if (p.timeIndexOverride != null && p.timeIndexOverride !== timeIndex) {
    timeIndex = p.timeIndexOverride;
    [h, mi] = timeIndexToClock(timeIndex);
  }
  const lunar = Solar.fromYmdHms(y, m, d, h, mi, 0).getLunar();
  const lunarText = `${lunar.getYearInGanZhi()}年 ${lunar.getMonth() < 0 ? '閏' : ''}${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`;
  return { y, m, d, h, mi, timeIndex, solarStr: `${y}-${m}-${d}`, lunarText };
}

export function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
