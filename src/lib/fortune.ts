/**
 * 運勢評分模型（透明、可追溯）
 * ------------------------------------------------------------
 * 每個類別（總運、工作、財運…）都對應「運限盤」中的若干宮位，例如工作 → 官祿宮。
 * 對每個宮位累加下列因子（每個因子都記錄來源，畫面上可點開查看）：
 *  A. 本期四化（流日／流月／流年／大限天干）落入該宮：祿 +3、權 +2、科 +1.5、忌 −3.5；
 *     落入對宮：忌 −2（沖）、祿 +1（照）；落入三合宮：上述 ×0.4。
 *  B. 上一層運限四化（日→月、月→年、年→大限、大限→生年）以 ×0.5 計入。
 *  C. 本期流曜入宮：流羊／流陀 −1.5、流祿 +1.5、流魁／流鉞 +1、流昌／流曲 +0.6、流馬 +0.3（出行 +1）、流鸞／流喜 +1（愛情）。
 *  D. 原局底盤：主星廟旺 +0.6、落陷 −0.6；六吉每顆 +0.3；六煞每顆 −0.5；生年忌 −0.8、生年祿 +0.8。
 *  E. 八字：本期干支五行屬喜用 +1.2（干、支各算），屬忌 −1.2；
 *     類別十神：工作看官殺／印、財運看財／比劫、愛情看配偶星（男財女官）與桃花、健康看沖日支…
 *     本期地支沖日支 −1.5（健康、愛情加重）、合日支 +0.8。
 * 正能量 = 正分合計，負能量 = 負分絕對值合計；
 * 分數 = 50 + 50·tanh((正 − 負)/6)。
 * 標籤：正比例 ≥ 80% → 次強／強／暴強（正分 <5／≥5／≥8）；負比例 ≥ 80% → 次弱／弱／暴弱；其餘顯示「正:負」比例（例如 2:8、5:5）。
 */
import type { ZChart } from './ziwei';
import { horoscope, starLocator, opposite, sanfang, palaceIndexFrom } from './ziwei';
import { SIHUA, HUA, LUCKY, SHA, STEM_ELEMENT, BRANCH_ELEMENT, BRANCHES } from './consts';
import type { BaZi } from './bazi';
import { tenGod, tenGodOfBranch, GOD_GROUP, ganzhiOf } from './bazi';
import { STARS } from '../kb/stars';
import { HUA_CITE } from '../kb/sihua';
import type { Cite } from './analysis/types';
import { plainFromFactors, type PlainTalk } from './plain';
import L from 'lunar-javascript';
const { Solar, Lunar } = L as any;

export type CatKey = '總運' | '工作' | '財運' | '愛情' | '健康' | '人際' | '出行' | '父母' | '子女';
export const CAT_PALACES: Record<CatKey, [string, number][]> = {
  總運: [['命宮', 1], ['遷移', 0.5], ['福德', 0.5]], 工作: [['官祿', 1], ['命宮', 0.3]], 財運: [['財帛', 1], ['田宅', 0.4]],
  愛情: [['夫妻', 1], ['福德', 0.3]], 健康: [['疾厄', 1], ['命宮', 0.3]], 人際: [['僕役', 1], ['兄弟', 0.5]],
  出行: [['遷移', 1]], 父母: [['父母', 1]], 子女: [['子女', 1]],
};
export type ScopeKind = 'day' | 'month' | 'year' | 'decade';
export interface Factor { label: string; value: number; why: string; cites?: Cite[]; }
export interface CatResult { key: CatKey; score: number; pos: number; neg: number; label: string; tone: 'pos' | 'neg' | 'mix'; rating: string; factors: Factor[]; summary: string; plain: PlainTalk; }
export interface FortuneResult { kind: ScopeKind; title: string; range: string; mingIndex: number; stem: string; branch: string; gz: string; dominant: string[]; cats: CatResult[]; horoDate: string; }

const HUA_W: Record<string, number> = { 祿: 3, 權: 2, 科: 1.5, 忌: -3.5 };
const SCOPE_NAME: Record<ScopeKind, string> = { day: '流日', month: '流月', year: '流年', decade: '大限' };
const FLOW_PREFIX: Record<ScopeKind, string> = { day: '日', month: '月', year: '流', decade: '運' };

export function energyLabel(pos: number, neg: number): { label: string; tone: 'pos' | 'neg' | 'mix' } {
  const t = pos + neg; if (t < 0.8) return { label: '平', tone: 'mix' };
  const r = pos / t;
  if (r >= 0.8) return { label: pos >= 8 ? '暴強' : pos >= 5 ? '強' : '次強', tone: 'pos' };
  if (r <= 0.2) return { label: neg >= 8 ? '暴弱' : neg >= 5 ? '弱' : '次弱', tone: 'neg' };
  const p = Math.round(r * 10); return { label: `${p}:${10 - p}`, tone: 'mix' };
}
export const ratingOf = (s: number) => (s >= 80 ? '極佳' : s >= 65 ? '良好' : s >= 55 ? '尚可' : s >= 45 ? '平穩' : s >= 35 ? '欠佳' : '低迷');

interface Layer { stem: string; weight: number; name: string; stars?: any[][]; prefix?: string }

function palaceFactors(c: ZChart, natalIdx: number, palName: string, cat: CatKey, layers: Layer[]): Factor[] {
  const f: Factor[] = []; const loc = starLocator(c); const p = c.palaces[natalIdx];
  for (const L of layers) {
    SIHUA[L.stem].forEach((star, k) => {
      const hua = HUA[k], at = loc[star]; if (at == null) return;
      const base = HUA_W[hua] * L.weight;
      if (at === natalIdx) f.push({ label: `${L.name}${star}化${hua}入${palName}`, value: base, why: `${L.name}天干${L.stem}使${star}化${hua}，正落${palName}（原局${p.name}位）。`, cites: Math.abs(base) >= 1.5 && HUA_CITE[hua] ? [HUA_CITE[hua]] : undefined });
      else if (at === opposite(natalIdx) && (hua === '忌' || hua === '祿')) f.push({ label: `${L.name}${star}化${hua}${hua === '忌' ? '沖' : '照'}${palName}`, value: (hua === '忌' ? -2 : 1) * L.weight, why: `${star}化${hua}落在${palName}的對宮，${hua === '忌' ? '形成「忌沖」，壓力從外而來' : '從對宮照入，有外來助力'}。` });
      else if (sanfang(natalIdx).slice(1, 3).includes(at)) f.push({ label: `${L.name}${star}化${hua}會${palName}`, value: base * 0.4, why: `${star}化${hua}落在${palName}的三合宮，間接影響。` });
    });
    if (L.stars && L.prefix) for (const s of L.stars[natalIdx] || []) {
      const n: string = s.name; const k = n.slice(1);
      let v = 0; let why = '';
      if (/羊|陀/.test(k)) { v = -1.5; why = '流羊／流陀入宮，主阻礙、衝突、拖延。'; }
      else if (k === '祿') { v = 1.5; why = '流祿入宮，主得財、得利。'; }
      else if (/魁|鉞/.test(k)) { v = 1; why = '流魁鉞入宮，主貴人、機會。'; }
      else if (/昌|曲/.test(k)) { v = 0.6; why = '流昌曲入宮，利文書、考試、表達。'; }
      else if (k === '馬') { v = cat === '出行' ? 1 : 0.3; why = '流馬入宮，主變動、出行。'; }
      else if (/鸞|喜/.test(k)) { v = cat === '愛情' ? 1 : 0.3; why = '流鸞／流喜入宮，主喜慶、桃花。'; }
      if (v) f.push({ label: `${n}入${palName}`, value: v * L.weight, why, cites: /羊|陀/.test(k) ? [{ book: '紫微斗數全書', chapter: '太微賦', text: '羊陀憑太歲以引行，病符官符皆作禍' }] : undefined });
    }
  }
  // 原局底盤
  for (const s of p.major) {
    if (['廟', '旺'].includes(s.brightness)) f.push({ label: `${s.name}${s.brightness}（底盤）`, value: 0.6, why: `${palName}所在原局宮位的主星${s.name}${s.brightness}，先天條件較佳。` });
    if (['陷', '不'].includes(s.brightness)) f.push({ label: `${s.name}${s.brightness}（底盤）`, value: -0.6, why: `原局主星${s.name}${s.brightness}，先天力量較弱。` });
    if (s.birthHua === '忌' && !layers.some((l) => l.name === '生年')) f.push({ label: `生年${s.name}化忌（底盤）`, value: -0.8, why: '原局生年化忌在此，屬於一生反覆在意的課題。' });
    if (s.birthHua === '祿' && !layers.some((l) => l.name === '生年')) f.push({ label: `生年${s.name}化祿（底盤）`, value: 0.8, why: '原局生年化祿在此，先天有福。' });
  }
  const g = p.minor.filter((s) => LUCKY.includes(s.name)), b = p.minor.filter((s) => SHA.includes(s.name));
  if (g.length) f.push({ label: `${g.map((s) => s.name).join('')}（底盤）`, value: 0.3 * g.length, why: '原局六吉星在此，有助力。' });
  if (b.length) f.push({ label: `${b.map((s) => s.name).join('')}（底盤）`, value: -0.5 * b.length, why: '原局六煞星在此，帶來壓力或波折。' });
  return f;
}

function baziFactors(bz: BaZi, gzs: { gz: string; name: string; weight: number }[], cat: CatKey): Factor[] {
  const f: Factor[] = []; const dm = bz.dayMaster; const fav = (el: string) => bz.yongshen.favorable.includes(el);
  const dayZhi = bz.pillars[2].zhi;
  const CH: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
  const HE: Record<string, string> = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
  const TAOHUA: Record<string, string> = { 申: '酉', 子: '酉', 辰: '酉', 寅: '卯', 午: '卯', 戌: '卯', 巳: '午', 酉: '午', 丑: '午', 亥: '子', 卯: '子', 未: '子' };
  const YIMA: Record<string, string> = { 申: '寅', 子: '寅', 辰: '寅', 寅: '申', 午: '申', 戌: '申', 巳: '亥', 酉: '亥', 丑: '亥', 亥: '巳', 卯: '巳', 未: '巳' };
  for (const { gz, name, weight: w } of gzs) {
    const [g, z] = gz.split('');
    const gg = GOD_GROUP[tenGod(dm, g)], zg = GOD_GROUP[tenGodOfBranch(dm, z)];
    if (cat === '總運') {
      f.push({ label: `${name}${g}（${tenGod(dm, g)}）`, value: (fav(STEM_ELEMENT[g]) ? 1.2 : -1.2) * w, why: `${name}天干${g}屬${STEM_ELEMENT[g]}，為日主${dm}的${tenGod(dm, g)}，屬${fav(STEM_ELEMENT[g]) ? '喜用' : '忌神'}。` });
      f.push({ label: `${name}${z}（${tenGodOfBranch(dm, z)}）`, value: (fav(BRANCH_ELEMENT[z]) ? 1.2 : -1.2) * w, why: `${name}地支${z}屬${BRANCH_ELEMENT[z]}，本氣為${tenGodOfBranch(dm, z)}，屬${fav(BRANCH_ELEMENT[z]) ? '喜用' : '忌神'}。` });
    }
    const groups = [gg, zg];
    const has = (x: string) => groups.includes(x);
    if (cat === '工作') {
      if (has('官殺')) f.push({ label: `${name}見官殺`, value: (fav(STEM_ELEMENT[g]) || fav(BRANCH_ELEMENT[z]) ? 1 : -0.6) * w, why: `官殺代表職位與壓力；對本命為${bz.yongshen.favorable.includes(elOf(dm, '官殺')) ? '喜，主得職權' : '忌，主壓力、責任加重'}。` });
      if (has('印')) f.push({ label: `${name}見印星`, value: 0.6 * w, why: '印星代表貴人、資格、上司支持。' });
      if (has('食傷') && !has('官殺')) f.push({ label: `${name}見食傷`, value: 0.3 * w, why: '食傷利表現與創意，但食傷剋官，注意與上司意見不合。' });
    }
    if (cat === '財運') {
      if (has('財')) f.push({ label: `${name}見財星`, value: (fav(elOf(dm, '財')) ? 1.5 : 0.5) * w, why: `財星透出／坐支，${fav(elOf(dm, '財')) ? '為喜，主進財' : '有財可見，但對身弱者是「財多身弱」，求財辛苦'}。` });
      if (has('比劫')) f.push({ label: `${name}見比劫`, value: (fav(elOf(dm, '比劫')) ? -0.3 : -1) * w, why: '比劫主競爭與分財，花費、借貸、合夥需留意。' });
      if (has('食傷')) f.push({ label: `${name}見食傷`, value: 0.5 * w, why: '食傷生財，靠技能與創意賺錢。' });
    }
    if (cat === '愛情') {
      const spouse = bz.gender === '男' ? '財' : '官殺';
      if (has(spouse)) f.push({ label: `${name}見配偶星（${spouse}）`, value: 1 * w, why: `${bz.gender === '男' ? '男命以財為妻' : '女命以官殺為夫'}，配偶星出現主感情議題被引動。` });
      if (TAOHUA[bz.pillars[0].zhi] === z || TAOHUA[dayZhi] === z) f.push({ label: `${name}${z}為桃花`, value: 1 * w, why: '咸池桃花支出現，人緣與異性緣增加。' });
    }
    if (cat === '出行' && (YIMA[bz.pillars[0].zhi] === z || YIMA[dayZhi] === z)) f.push({ label: `${name}${z}為驛馬`, value: 1 * w, why: '驛馬支出現，主出行、變動。' });
    if (cat === '父母' && has('印')) f.push({ label: `${name}見印星`, value: 0.8 * w, why: '印星代表母親與長輩。' });
    if (cat === '子女') { const ch = bz.gender === '男' ? '官殺' : '食傷'; if (has(ch)) f.push({ label: `${name}見子女星`, value: 0.8 * w, why: `${bz.gender === '男' ? '男命以官殺為子女' : '女命以食傷為子女'}。` }); }
    if (cat === '人際' && has('比劫')) f.push({ label: `${name}見比劫`, value: (fav(elOf(dm, '比劫')) ? 0.8 : -0.5) * w, why: '比劫代表朋友同儕。' });
    if (CH[dayZhi] === z) f.push({ label: `${name}${z}沖日支${dayZhi}`, value: (['健康', '愛情'].includes(cat) ? -1.5 : -0.7) * w, why: '日支為自身與配偶宮，被沖主身體、情緒或婚姻上的波動。', cites: [{ book: '滴天髓闡微', chapter: '通神論·歲運', text: '休囚繫乎運，尤系乎歲，戰衝視孰降，和好視孰切。' }] });
    if (HE[dayZhi] === z) f.push({ label: `${name}${z}合日支${dayZhi}`, value: (cat === '愛情' ? 1 : 0.4) * w, why: '與日支相合，主和諧、有人相伴。' });
  }
  return f;
}
function elOf(dm: string, g: string) { const order = ['木', '火', '土', '金', '水']; const a = STEM_ELEMENT[dm]; const i = order.indexOf(a); return { 比劫: a, 食傷: order[(i + 1) % 5], 財: order[(i + 2) % 5], 官殺: order[(i + 3) % 5], 印: order[(i + 4) % 5] }[g]!; }

const ymd = (s: any) => `${s.getYear()}-${s.getMonth()}-${s.getDay()}`;
export function fortune(c: ZChart, bz: BaZi, kind: ScopeKind, opt: { date?: string; year?: number; lunarMonth?: number; decadeIndex?: number }, cats: CatKey[] = ['總運', '工作', '財運', '愛情']): FortuneResult {
  let date: string; let title = ''; let range = '';
  if (kind === 'day') { date = opt.date!; const s = Solar.fromYmd(...date.split('-').map(Number) as [number, number, number]); const l = s.getLunar(); title = `${s.getMonth()}/${s.getDay()}（農曆${l.getMonthInChinese()}月${l.getDayInChinese()}）`; range = date; }
  else if (kind === 'month') { const lm = Lunar.fromYmd(opt.year!, opt.lunarMonth!, 1); const s = lm.getSolar(); const days = (L as any).LunarMonth.fromYm(opt.year!, opt.lunarMonth!).getDayCount(); const e = s.next(days - 1); date = ymd(Lunar.fromYmd(opt.year!, opt.lunarMonth!, 15).getSolar()); title = `農曆${lm.getMonthInChinese()}月`; range = `${s.getMonth()}.${s.getDay()}-${e.getMonth()}.${e.getDay()}`; }
  else if (kind === 'year') { const s = Lunar.fromYmd(opt.year!, 1, 1).getSolar(); const e = Lunar.fromYmd(opt.year! + 1, 1, 1).getSolar().next(-1); date = ymd(Lunar.fromYmd(opt.year!, 6, 1).getSolar()); title = `${opt.year}年`; range = `${s.getYear()}.${s.getMonth()}.${s.getDay()}-${e.getYear()}.${e.getMonth()}.${e.getDay()}`; }
  else { const p = c.palaces[opt.decadeIndex!]; const birthY = Number(c.solarDate.split('-')[0]); const y = birthY + p.decadal[0] - 1 + 1; date = `${y}-7-1`; title = `${p.decadal[0]}–${p.decadal[1]}歲大限`; range = `${birthY + p.decadal[0] - 1}-${birthY + p.decadal[1] - 1}`; }
  const h = horoscope(c, date);
  const sc = { day: h.daily, month: h.monthly, year: h.yearly, decade: h.decadal }[kind];
  const upper = { day: h.monthly, month: h.yearly, year: h.decadal, decade: null }[kind];
  const layers: Layer[] = [{ stem: sc.stem, weight: 1, name: SCOPE_NAME[kind], stars: sc.stars, prefix: FLOW_PREFIX[kind] }];
  if (upper) layers.push({ stem: upper.stem, weight: 0.5, name: { day: '流月', month: '流年', year: '大限' }[kind as 'day'] });
  else layers.push({ stem: c.yearStem, weight: 0.5, name: '生年' });
  const [Y, M, D] = date.split('-').map(Number);
  const gzi = ganzhiOf(Y, M, D);
  const dayun = bz.dayun.find((d) => Y >= d.startYear && Y <= d.endYear);
  const gzs = kind === 'day' ? [{ gz: gzi.day, name: '流日', weight: 1 }, { gz: gzi.month, name: '流月', weight: 0.4 }]
    : kind === 'month' ? [{ gz: gzi.month, name: '流月', weight: 1 }, { gz: gzi.year, name: '流年', weight: 0.4 }]
    : kind === 'year' ? [{ gz: gzi.year, name: '流年', weight: 1 }, ...(dayun ? [{ gz: dayun.gz, name: '大運', weight: 0.5 }] : [])]
    : dayun ? [{ gz: dayun.gz, name: '大運', weight: 1 }] : [];
  const mingIdx = sc.index;
  const out: CatResult[] = cats.map((key) => {
    let factors: Factor[] = [];
    for (const [pn, w] of CAT_PALACES[key]) {
      const ni = palaceIndexFrom(mingIdx, pn);
      const pf = palaceFactors(c, ni, `${SCOPE_NAME[kind][0]}${pn}`, key, layers).map((x) => ({ ...x, value: x.value * w }));
      factors.push(...pf);
    }
    factors.push(...baziFactors(bz, gzs, key));
    factors = factors.filter((x) => Math.abs(x.value) >= 0.05).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
    const pos = factors.filter((x) => x.value > 0).reduce((a, b) => a + b.value, 0), neg = -factors.filter((x) => x.value < 0).reduce((a, b) => a + b.value, 0);
    const score = Math.round(50 + 50 * Math.tanh((pos - neg) / 6));
    const el = energyLabel(pos, neg);
    const ni = palaceIndexFrom(mingIdx, CAT_PALACES[key][0][0]);
    const np = c.palaces[ni];
    const top = factors.slice(0, 3).map((x) => x.label).join('、');
    const summary = `${SCOPE_NAME[kind]}${CAT_PALACES[key][0][0]}落在原局${np.name}（${np.stem}${np.branch}，${np.major.map((s) => s.name).join('、') || '無主星'}）。主要影響：${top || '無明顯引動'}。`;
    const plain = plainFromFactors(factors, key, { rating: ratingOf(score) });
    return { key, score, pos: +pos.toFixed(2), neg: +neg.toFixed(2), label: el.label, tone: el.tone, rating: ratingOf(score), factors, summary, plain };
  });
  const mp = c.palaces[mingIdx];
  return { kind, title, range, mingIndex: mingIdx, stem: sc.stem, branch: sc.branch, gz: sc.stem + sc.branch, dominant: (mp.major.length ? mp.major : c.palaces[opposite(mingIdx)].major).map((s) => s.name), cats: out, horoDate: date };
}
export function dominantText(r: FortuneResult) {
  const d = r.dominant.map((n) => `${n}（${STARS[n]?.keywords.slice(0, 3).join('、')}）`).join('、');
  return `${SCOPE_NAME[r.kind]}命宮在${BRANCHES[(r.mingIndex + 2) % 12]}，由${d || '借對宮星'}主導。`;
}
export function weekDays(date: string) {
  const [y, m, d] = date.split('-').map(Number); const s = Solar.fromYmd(y, m, d); const wd = s.getWeek(); const mon = s.next(-(wd === 0 ? 6 : wd - 1));
  return Array.from({ length: 7 }, (_, i) => { const x = mon.next(i); const l = x.getLunar(); const fest = [...l.getFestivals(), ...x.getFestivals(), l.getJieQi()].filter(Boolean); return { date: ymd(x), md: `${x.getMonth()}.${x.getDay()}`, wd: '一二三四五六日'[i], lunar: l.getDayInChinese() === '初一' ? l.getMonthInChinese() + '月' : l.getDayInChinese(), fest: fest[0] || '' }; });
}
