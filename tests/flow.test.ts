import { describe, it, expect } from 'vitest';
import L from 'lunar-javascript';
import { buildZiwei, horoscope, type Horo, type ZChart } from '../src/lib/ziwei';
import { flowStarsByPalace, expectedFlow, flowLabel, type FlowLayer } from '../src/lib/flow';
import { normalizeBirth } from '../src/lib/input';
const { Lunar } = L as any;

const nb = normalizeBirth({ calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30 });
const zw: ZChart = buildZiwei(nb.solarStr, nb.timeIndex, '男');
const solarOfLunar = (y: number, m: number, d: number) => { const s = Lunar.fromYmd(y, m, d).getSolar(); return `${s.getYear()}-${s.getMonth()}-${s.getDay()}`; };
const KEYS = ['祿', '羊', '陀', '昌', '曲', '魁', '鉞', '馬', '鸞', '喜'];
/** 某層的流曜 → 所在地支 */
function placed(h: Horo, layer: FlowLayer) {
  const sc = { d: h.decadal, y: h.yearly, m: h.monthly, r: h.daily }[layer];
  const by: Record<string, string> = {};
  const all = flowStarsByPalace(h, { decadal: layer === 'd', yearly: layer === 'y', monthly: layer === 'm', daily: layer === 'r' });
  for (const [idx, list] of Object.entries(all)) for (const s of list) by[s.name] = zw.palaces[+idx].branch;
  return { sc, by };
}
const PFX = { d: '大', y: '年', m: '月', r: '日' } as const;

describe('山姆的盤：流年 2026 丙午、流月 十月 己亥', () => {
  const h = horoscope(zw, solarOfLunar(2026, 10, 15));
  const show = (m: boolean, r = false) => flowStarsByPalace(h, { decadal: true, yearly: true, monthly: m, daily: r });
  const 午 = zw.palaces.find((p) => p.branch === '午')!;
  const names = (idx: number, m = true, r = false) => (show(m, r)[idx] || []).map((s) => s.name);
  it('運限天干地支正確：大限癸亥、流年丙午、流月己亥', () => {
    expect(h.decadal.stem + h.decadal.branch).toBe('癸亥');
    expect(h.yearly.stem + h.yearly.branch).toBe('丙午');
    expect(h.monthly.stem + h.monthly.branch).toBe('己亥');
    expect(午.name).toBe('田宅');
  });
  it('戊午宮：年羊（丙→祿巳、羊午）、年曲（丙→曲午）、月祿（己→祿存午）', () => {
    const n = names(午.index);
    expect(n).toContain('年羊');
    expect(n).toContain('年曲');
    expect(n).toContain('月祿');
  });
  it('流月文曲依己干落在巳（口訣：己→昌酉、曲巳），不在午', () => {
    expect(placed(h, 'm').by['月曲']).toBe('巳');
    expect(names(午.index)).not.toContain('月曲');
  });
  it('其他月層曜：月羊未、月陀巳、月昌酉、月魁子、月鉞申、月馬巳', () => {
    const by = placed(h, 'm').by;
    expect(by).toMatchObject({ 月祿: '午', 月羊: '未', 月陀: '巳', 月昌: '酉', 月魁: '子', 月鉞: '申', 月馬: '巳', 月鸞: '辰', 月喜: '戌' });
  });
  it('流年層：年祿巳、年陀辰、年昌申、年魁亥、年鉞酉、年馬申、年鸞酉、年喜卯', () => {
    expect(placed(h, 'y').by).toMatchObject({ 年祿: '巳', 年羊: '午', 年陀: '辰', 年昌: '申', 年曲: '午', 年魁: '亥', 年鉞: '酉', 年馬: '申', 年鸞: '酉', 年喜: '卯' });
  });
  it('大限層（癸亥）：大祿子、大羊丑、大陀亥、大昌卯、大曲亥、大魁卯、大鉞巳、大馬巳', () => {
    expect(placed(h, 'd').by).toMatchObject({ 大祿: '子', 大羊: '丑', 大陀: '亥', 大昌: '卯', 大曲: '亥', 大魁: '卯', 大鉞: '巳', 大馬: '巳' });
  });
  it('沒選流月時不出現任何「月X」曜；沒選流日時不出現「日X」', () => {
    for (const list of Object.values(show(false))) for (const s of list) expect(s.name.startsWith('月') || s.name.startsWith('日')).toBe(false);
    for (const list of Object.values(show(true, false))) for (const s of list) expect(s.name.startsWith('日')).toBe(false);
    const withDay = Object.values(show(true, true)).flat().filter((s) => s.layer === 'r');
    expect(withDay.length).toBeGreaterThanOrEqual(9);
  });
  it('命名統一：舊的「運／流」前綴不再出現，羊陀標為凶', () => {
    const all = Object.values(show(true, true)).flat();
    for (const s of all) expect(/^(運|流)/.test(s.name)).toBe(false);
    expect(all.filter((s) => /羊|陀/.test(s.name)).every((s) => s.bad)).toBe(true);
    expect(flowLabel('運祿', 'd')).toBe('大祿');
    expect(flowLabel('流羊', 'y')).toBe('年羊');
    expect(flowLabel('月曲', 'm')).toBe('月曲');
  });
});

describe('逐層對照通行口訣（與 iztro 輸出獨立比對）', () => {
  it('大限：十二個大限的祿存、羊陀、昌曲、魁鉞、馬、鸞喜', () => {
    for (const p of zw.palaces) {
      const h = horoscope(zw, `${1983 + p.decadal[0] + 2}-7-1`);
      expect(h.decadal.index).toBe(p.index);
      const exp = expectedFlow(h.decadal.stem, h.decadal.branch);
      const { by } = placed(h, 'd');
      for (const k of KEYS) expect(by[PFX.d + k], `大限${p.decadal} ${h.decadal.stem}${h.decadal.branch} ${k}`).toBe(exp[k]);
    }
  });
  it('流年：2000–2060 每年', () => {
    for (let y = 2000; y <= 2060; y++) {
      const h = horoscope(zw, `${y}-7-1`);
      const exp = expectedFlow(h.yearly.stem, h.yearly.branch);
      const { by } = placed(h, 'y');
      for (const k of KEYS) expect(by[PFX.y + k], `${y} ${h.yearly.stem}${h.yearly.branch} ${k}`).toBe(exp[k]);
    }
  });
  it('流月：2025–2028 每個農曆月', () => {
    for (let y = 2025; y <= 2028; y++) for (let m = 1; m <= 12; m++) {
      const h = horoscope(zw, solarOfLunar(y, m, 15));
      const exp = expectedFlow(h.monthly.stem, h.monthly.branch);
      const { by } = placed(h, 'm');
      for (const k of KEYS) expect(by[PFX.m + k], `${y}/${m} ${h.monthly.stem}${h.monthly.branch} ${k}`).toBe(exp[k]);
    }
  });
  it('流日：2026 農曆十月每一天', () => {
    for (let d = 1; d <= 29; d++) {
      const h = horoscope(zw, solarOfLunar(2026, 10, d));
      const exp = expectedFlow(h.daily.stem, h.daily.branch);
      const { by } = placed(h, 'r');
      for (const k of KEYS) expect(by[PFX.r + k], `十月${d} ${h.daily.stem}${h.daily.branch} ${k}`).toBe(exp[k]);
    }
  });
});
