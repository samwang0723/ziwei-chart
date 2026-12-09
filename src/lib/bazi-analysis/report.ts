/**
 * 八字命書：以規則模板組出各段文字（不呼叫任何模型）。
 * 段落結構照使用者給的範本：免責聲明 → 空亡解讀 → 1 命盤技法 → 2 分項 → 3 前後五年表 → 4 核心建議 → 5 可追問。
 */
import type { BaZi, DaYun } from '../bazi';
import { tenGod, tenGodOfBranch, GOD_GROUP, elementOfGroup, changsheng, HIDDEN, liunianList } from '../bazi';
import { STEM_ELEMENT, BRANCH_ELEMENT } from '../consts';
import { isYouthAge, jobGroupOf, type LifeContext } from '../life';
import { deriveChart, elementsVisible, KE, SHENG, type DerivedChart } from './chart';
import { evaluateYear, scoreLabel, LIUHE_MAP, CHONG_MAP, HAI_MAP, type YearEval, type Element } from './score';
import { buildDayunStructures, yearExtra, type DayunStructure } from './dayun';


/** 吉凶分對應的畫面標籤。平分又有沖或害（變動值 ≥ 15）時寫「平中帶動」，對應範例 2023 的用語。 */
export function strengthLabel(score: number, volatility = 0): string {
  const lab = scoreLabel(score);
  return lab === '平' && volatility >= 15 ? '平中帶動' : lab;
}

export const DISCLAIMER = '本分析為文化娛樂參考，非專業決策依據，具體發展需結合個人努力與客觀環境。內容僅供傳統文化學術參考與娛樂使用，不能替代專業人士判斷。';
const PILLAR = ['年柱', '月柱', '日柱', '時柱'];
const PILLAR_SHORT = ['年', '月', '日', '時'];
const PILLAR_AREA = ['長輩、根基', '職場環境、父母', '感情、身體', '子女、專案、居所'];
const YOUTH_PILLAR_AREA = ['家庭根基', '師長與學習環境', '情緒、作息', '才藝、興趣與目標'];
const GOD_CH: Record<string, string> = { 比肩: '比', 劫財: '劫', 食神: '食', 傷官: '傷', 偏財: '才', 正財: '財', 七殺: '殺', 正官: '官', 偏印: '梟', 正印: '印' };
const SEASON: Record<string, string> = { 寅: '初春木旺', 卯: '仲春木旺', 辰: '暮春土旺木餘', 巳: '初夏火旺', 午: '仲夏火旺', 未: '土旺火餘', 申: '初秋金旺', 酉: '仲秋金旺', 戌: '土燥金餘', 亥: '初冬水旺', 子: '隆冬水旺', 丑: '寒土凍水' };
const ORGAN: Record<string, string> = { 木: '肝膽、筋骨', 火: '心血管、睡眠與神經緊繃', 土: '脾胃', 金: '肺與呼吸、皮膚', 水: '泌尿腎臟' };
const KU: Record<string, string> = { 辰: '水庫', 戌: '火庫', 丑: '金庫', 未: '木庫' };
const GROUP_NEED: Record<string, string> = { 印: '資源轉化', 財: '變現', 官殺: '規範與職位', 食傷: '表達產出', 比劫: '同儕助力' };
const GROUP_RELY: Record<string, string> = { 比劫: '自身硬實力與團隊（比劫）', 印: '學養與貴人（印）', 食傷: '才華與輸出（食傷）', 財: '資源與經營（財）', 官殺: '紀律與體制（官殺）' };
const KIN: Record<string, string> = { 比劫: '同輩朋友夥伴', 印: '長輩庇蔭、家學', 官殺: '長輩期望、傳統框架', 財: '家境資源、父緣', 食傷: '自由寬鬆的家風' };
const CHILD_TRAIT: Record<string, string> = { 食神: '聰明，表達與創意好', 傷官: '才華外露、反應快', 正印: '溫和好學', 偏印: '獨立思考、興趣專一', 比肩: '獨立自主', 劫財: '好勝心強', 正財: '務實穩重', 偏財: '靈活大方', 正官: '守規矩、有分寸', 七殺: '有魄力、敢衝' };
const SPOUSE_TONE: Record<string, string> = { 比劫: '主見強', 官殺: '伴侶有主導性', 印: '重照顧與安全感', 財: '重實際生活', 食傷: '重感受與表達' };
const KONG_HARM: Record<string, string> = { 食傷: '食傷洩身、傷官見官的折損是非', 財: '財多身弱的消耗', 官殺: '官殺攻身的壓力', 印: '印旺的拖延依賴', 比劫: '比劫爭財的耗損' };
const NEXT_RUN: Record<string, string> = { 食傷: '從實戰執行轉向輸出與創新', 印: '從實戰執行轉向資源整合與傳承', 財: '把專業累積轉成資產', 官殺: '承接更大的權責', 比劫: '經營團隊與合作關係' };
const YOUTH_NEXT_RUN: Record<string, string> = { 食傷: '把好奇心與想法轉化成專長作品與表達力', 印: '打好學科基礎、培養長期閱讀與思考習慣', 財: '建立時間管理、自律與務實執行的好習慣', 官殺: '在升學與規範要求下穩住心態、提升抗壓力', 比劫: '在同儕合作與良性競爭中找到自己的定位' };

const fmt = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const uniq = <T,>(a: T[]) => [...new Set(a)];
const join = (a: string[], sep = '、') => a.filter(Boolean).join(sep);

export interface Para { h: string; t: string }
export interface FocusDetail { label: string; gz: string; text: string; tone: 'pos' | 'mix' | 'neg' }
export interface BaziReportOpts {
  life?: LifeContext;
  /** 真實的「今年」（用於標記 isNow / 今）；預設等於 focusYear */
  realNowYear?: number;
  /** 上方細盤／概覽所選的流月干支 */
  focusMonthGz?: string;
  /** 上方細盤所選的流日干支 */
  focusDayGz?: string;
}
export interface YearRow {
  year: number; age: number; gz: string; dayun: string; dayunLabel: '大運' | '小運' | '月柱';
  gods: string; godText: string; areas: string; label: string; trend: string;
  score: number; vol: number; tags: string[]; isNow: boolean; ev: YearEval;
  /** 補充標籤（不屬於原式的關鍵標籤）：忌神／喜神逢空、交脫期、轉折窗應期 */
  extraTags: string[];
  /** 逢空算式細節、交脫期與轉折窗提醒 */
  kongLines: string[];
  notes: string[];
  overlay: { scene: string; text: string; key: string };
}
export interface BaziReport {
  disclaimer: string;
  focusYear: number;
  realNowYear: number;
  focusDetails: FocusDetail[];
  kong: { question: string; runs: { gz: string; startYear: number; hitDay: boolean; hitYear: boolean }[]; conclusion: string; points: Para[]; ending: string };
  natal: Para[];
  topics: Para[];
  years: { intro: string; rows: YearRow[] };
  dayunStructures: DayunStructure[];
  advice: Para[];
  questions: string[];
  chart: DerivedChart;
}

function isXi(ch: DerivedChart, el: string) { return ch.wuxingScore[el as Element] > 0; }
function xiWord(ch: DerivedChart, el: string) { const s = ch.wuxingScore[el as Element]; return s > 0 ? '喜' : s < 0 ? '忌' : '閒'; }

/** 原局地支組合：三合、半合（含中神）、半會。 */
export function natalCombos(zhis: string[]): { text: string; el: string }[] {
  const has = (z: string) => zhis.includes(z);
  const out: { text: string; el: string }[] = [];
  for (const [a, b, c, el] of [['申', '子', '辰', '水'], ['亥', '卯', '未', '木'], ['寅', '午', '戌', '火'], ['巳', '酉', '丑', '金']]) {
    const got = [a, b, c].filter(has);
    if (got.length === 3) out.push({ text: `${a}${b}${c}三合${el}局`, el });
    else if (got.length === 2 && got.includes(b)) out.push({ text: `${got.join('')}半合`, el });
  }
  for (const [a, b, el] of [['亥', '子', '水'], ['寅', '卯', '木'], ['巳', '午', '火'], ['申', '酉', '金']]) if (has(a) && has(b)) out.push({ text: `${a}${b}半會`, el });
  return out;
}

export function runForYear(bz: BaZi, year: number): { gz: string; label: YearRow['dayunLabel']; dy?: DaYun } {
  const dy = bz.dayun.find((d) => year >= d.startYear && year <= d.endYear);
  if (dy) return { gz: dy.gz, label: '大運', dy };
  const x = bz.xiaoyun.find((v) => v.year === year);
  if (x) return { gz: x.gz, label: '小運' };
  return { gz: bz.pillars[1].gz, label: '月柱' };
}

function yearGodText(bz: BaZi, ch: DerivedChart, gz: string) {
  const dm = bz.dayMaster;
  const g1 = tenGod(dm, gz[0]), g2 = tenGodOfBranch(dm, gz[1]);
  const e1 = STEM_ELEMENT[gz[0]], e2 = BRANCH_ELEMENT[gz[1]];
  const x1 = xiWord(ch, e1), x2 = xiWord(ch, e2);
  let el: string;
  if (e1 === e2) el = `${e1}${x1 === '喜' ? '喜用' : x1 === '忌' ? '忌神' : '閒神'}`;
  else if (x1 === x2) el = `${e1}${e2}皆${x1}`;
  else el = `${e1}${x1}${e2}${x2}`;
  return { gods: `${g1}/${g2}`, text: `${g1}/${g2}（${el}）`, g1, g2 };
}

function areasFor(bz: BaZi, gz: string, ev: YearEval, youth = false): string[] {
  const dm = bz.dayMaster; const male = bz.gender === '男';
  const map = (grp: string): string[] => {
    if (youth) {
      switch (grp) {
        case '比劫': return ['同儕', '合作'];
        case '印': return ['學業', '考試', '師長'];
        case '食傷': return ['才藝', '表達', '學習'];
        case '財': return ['自律', '專注'];
        default: return ['學業要求', '考評'];
      }
    }
    switch (grp) {
      case '比劫': return ['人脈', '合作'];
      case '印': return ['學業', '資產', '貴人'];
      case '食傷': return male ? ['表達', '創作'] : ['表達', '子女'];
      case '財': return male ? ['財運', '感情'] : ['財運'];
      default: return male ? ['事業', '壓力'] : ['事業', '感情'];
    }
  };
  const ga = map(GOD_GROUP[tenGod(dm, gz[0])]); const za = map(GOD_GROUP[tenGodOfBranch(dm, gz[1])]);
  const pillarAreas = youth ? YOUTH_PILLAR_AREA : PILLAR_AREA;
  const hitAreas: string[] = [];
  for (const h of ev.hits) {
    if (h.kind === '沖') hitAreas.push(...(h.dayZhi ? (youth ? ['情緒', '作息變動'] : ['感情', '變動']) : [pillarAreas[bz.pillars.findIndex((p) => p.zhi === h.with)].split('、')[0], '變動']));
    if (h.kind === '害') hitAreas.push('健康');
    if (h.kind === '三合' && h.xi) hitAreas.push(youth ? '學習順勢' : '佈局');
    if (h.kind === '六合' && h.xi) hitAreas.push(youth ? '同儕與師長助力' : '貴人與合作');
  }
  return uniq([ga[0], za[0], ...hitAreas, ...ga, ...za]).slice(0, 3);
}

const GROUP_PHRASE: Record<string, [string, string]> = {
  比劫: ['比劫幫身扛事，團隊與同儕助力明顯', '比劫爭財，競爭加劇、開銷變多'],
  印: ['印星生身，利貴人相助、進修或資產配置', '印星過旺，思慮多、行動慢，防依賴'],
  食傷: ['食傷洩秀，利創意、作品與表達', '想法與變動增加，表達易犀利，靠專業輸出站穩'],
  財: ['財星得用，利進財、投資與談判', '財運機會多但消耗大，開支與情緒起伏需控'],
  官殺: ['官殺得用，利升遷、權責提升與名聲', '責任與難度升級，壓力偏大'],
};
const YOUTH_GROUP_PHRASE: Record<string, [string, string]> = {
  比劫: ['比劫幫身，同儕互動熱絡、一起切磋學習有助力', '比劫偏重，容易和同學比較或分心貪玩，專注度需顧'],
  印: ['印星生身，利讀書吸收、考運與師長貴人提點', '印星過旺，容易想太多或拖延，讀書宜配合練習與輸出'],
  食傷: ['食傷洩秀，思維靈活、利才藝創作與解題表達', '想法活躍但容易坐不住，學業上宜定下固定複習節奏'],
  財: ['財星得用，做事條理分明，能把讀書計畫落實執行', '外務與分心事較多，讀書專注力與日常花費需控管'],
  官殺: ['官殺得用，自律度提升、利考試評比與學業表現', '課業要求與考試壓力偏重，宜分段消化、避免硬扛'],
};
const PAIR_PHRASE: Record<string, string> = {
  '官殺+印': '官印相生，專業認可與職位穩升', '印+官殺': '印星化官殺生身，利權責提升、貴人相助',
  '食傷+財': '食傷生財，利專業變現', '財+官殺': '財生官殺，事業擴張伴隨壓力', '官殺+財': '財官並見，責任與報酬同步放大',
};
const YOUTH_PAIR_PHRASE: Record<string, string> = {
  '官殺+印': '官印相生，學業評比與讀書吸收同步提升，師長認可', '印+官殺': '印星化壓力為學習動力，利考試表現與師長提點',
  '食傷+財': '思考與執行銜接順暢，利把想法轉成具體學習成果', '財+官殺': '自律與學業目標並進，但課業負擔也較明顯', '官殺+財': '課業要求與日常安排同步加重，須顧好時間管理',
};
const LABEL_END: Record<string, string> = { 大吉: '近十年最具收穫感的年份之一', 吉: '宜主動佈局', 中吉: '穩中有進', 中平: '動中求穩', 平: '宜守成整頓', 平中帶動: '想法與變動增加，靠專業輸出站穩', 凶: '忌衝動與過勞，重大決定多做沙盤推演' };
const YOUTH_LABEL_END: Record<string, string> = { 大吉: '學習吸收與表現最亮眼的年份之一', 吉: '適合主動把握學習與才藝機會', 中吉: '學業穩中有進', 中平: '在變動中穩住讀書節奏', 平: '宜先顧好基本功與作息', 平中帶動: '想法與變動增加，靠固定複習節奏站穩', 凶: '忌熬夜硬撐，先把基礎課業與身心節奏顧穩' };

function trendFor(bz: BaZi, ch: DerivedChart, year: number, gz: string, ev: YearEval, label: string, youth = false): string {
  const dm = bz.dayMaster;
  const s: string[] = [];
  const next = bz.dayun.find((d) => d.startYear === year);
  const cur = bz.dayun.find((d) => year >= d.startYear && year <= d.endYear);
  if (next) s.push(`入${next.gz}大運`);
  else if (cur && cur.endYear === year && bz.dayun.some((d) => d.startYear === year + 1)) s.push('大運交脫前一年');
  const pillarAreas = youth ? YOUTH_PILLAR_AREA : PILLAR_AREA;
  for (const h of ev.hits) {
    const pi = bz.pillars.findIndex((p) => p.zhi === h.with);
    if (h.kind === '沖') s.push(h.dayZhi ? (youth ? `${gz[1]}${h.with}沖日支，情緒、作息或學習環境較有變動` : `${gz[1]}${h.with}沖夫妻宮與日支根基`) : `${gz[1]}${h.with}沖引動${PILLAR[pi]}（${pillarAreas[pi]}）`);
    if (h.kind === '害') s.push(`引動${gz[1]}${h.with}相害${h.dayZhi ? '（日支）' : ''}`);
    if (h.kind === '三合') s.push(`${h.with}三合${h.element}局（${h.xi ? '喜用' : (h.jiName ? h.jiName + '成局' : '忌神成局')}）`);
    if (h.kind === '六合' && h.xi) s.push(`${gz[1]}${h.with}六合${h.penalty && h.penalty >= 6 && h.element ? `化${h.element}喜用` : '助力'}`);
  }
  const fu = [1, 2].find((i) => bz.pillars[i].zhi === gz[1]);
  if (fu !== undefined) s.push(`伏吟${fu === 1 ? '月令' : '日支'}${gz[1]}${BRANCH_ELEMENT[gz[1]]}`);
  const g1 = GOD_GROUP[tenGod(dm, gz[0])], g2 = GOD_GROUP[tenGodOfBranch(dm, gz[1])];
  const x1 = isXi(ch, STEM_ELEMENT[gz[0]]), x2 = isXi(ch, BRANCH_ELEMENT[gz[1]]);
  const pairTbl = youth ? YOUTH_PAIR_PHRASE : PAIR_PHRASE;
  const grpTbl = youth ? YOUTH_GROUP_PHRASE : GROUP_PHRASE;
  const pair = pairTbl[`${g1}+${g2}`];
  if (pair && x1 !== x2) s.push(pair);
  else {
    s.push(grpTbl[g1][x1 ? 0 : 1]);
    if (x1 && !x2) s.push(`但地支${gz[1]}為忌，後勁需顧`);
    else if (!x1 && x2) s.push(`地支${gz[1]}為喜用，根基尚穩`);
  }
  const ky = ev.kong.find((k) => k.who === '流年');
  if (ky) {
    const ganNote = ky.ganXi ? `，同柱喜干${ky.ganXi.gan}坐空打五折（${ky.ganXi.before}→${ky.ganXi.after}）` : '';
    const sign = ky.effect >= 0 ? '+' : '−';
    if (ky.cleared) s.push(`地支${gz[1]}本是日柱空亡，今年有沖合害相見，空被引動，不打空亡折扣，勢微而非絕`);
    else if (ky.ji) s.push(`地支${gz[1]}落日柱空亡且為忌神：${ky.before}→${ky.after}${ganNote}，今年吉凶分淨影響 ${sign}${Math.abs(ky.effect).toFixed(1)}；勢微而非絕、不是全無（民俗有「填實」之說，本站不改分數）`);
    else s.push(`地支${gz[1]}落日柱空亡且為喜用：${ky.before}→${ky.after}${ganNote}，助力大幅虛浮（吉凶分 ${sign}${Math.abs(ky.effect).toFixed(1)}）；勢微而非絕，要靠實務補強（民俗有「填實」之說，本站不改分數）`);
  }
  if (ch.tiaohouGan.includes(gz[0])) s.push(`調候用神${gz[0]}${STEM_ELEMENT[gz[0]]}透出`);
  const end = (youth ? YOUTH_LABEL_END : LABEL_END)[label];
  if (end && !s.some((t) => t.includes(end) || (label === '平中帶動' && (t.includes('靠專業輸出站穩') || t.includes('靠固定複習節奏站穩'))))) s.push(end);
  return join(s, '；').replace(/；([^；]*)$/, '，$1');
}

function strengthWord(bz: BaZi): string {
  const v = bz.strength.verdict;
  if (v === '身強') return '偏強';
  if (v === '身弱') return bz.strength.ratio >= 0.25 ? '中弱' : '偏弱';
  return v;
}

function buildFocusDetail(label: string, gz: string, bz: BaZi, ch: DerivedChart, yearGz?: string): FocusDetail {
  const dm = bz.dayMaster;
  const g = tenGod(dm, gz[0]), z = tenGodOfBranch(dm, gz[1]);
  const e1 = STEM_ELEMENT[gz[0]], e2 = BRANCH_ELEMENT[gz[1]];
  const x1 = isXi(ch, e1), x2 = isXi(ch, e2);
  const bits: string[] = [`天干${gz[0]}${e1}（${g}，${x1 ? '喜用' : '忌'}）、地支${gz[1]}${e2}（${z}，${x2 ? '喜用' : '忌'}）`];
  const chong = CHONG_MAP[gz[1]];
  const hai = HAI_MAP[gz[1]];
  const he = LIUHE_MAP[gz[1]];
  if (chong && ch.natalZhi.includes(chong)) {
    bits.push(chong === ch.dayZhi ? `${gz[1]}${chong}沖日支，節奏與關係互動較有波動` : `${gz[1]}${chong}沖原局地支，外在變動較顯`);
  }
  if (hai && ch.natalZhi.includes(hai)) bits.push(`${gz[1]}${hai}相害，留意溝通與作息細節`);
  if (he && ch.natalZhi.includes(he)) bits.push(`${gz[1]}${he}六合，較有合作或牽絆`);
  if (yearGz && CHONG_MAP[gz[1]] === yearGz[1]) bits.push(`與流年${yearGz}相沖，當期變化感放大`);
  if (ch.tiaohouGan.includes(gz[0])) bits.push(`透出調候用神${gz[0]}${e1}`);
  if (ch.kongWang.includes(gz[1])) bits.push(`地支${gz[1]}落日柱空亡（${x2 ? '助力偏虛' : '忌神力道減輕'}）`);
  const tone: FocusDetail['tone'] = x1 && x2 ? 'pos' : !x1 && !x2 ? 'neg' : 'mix';
  return { label, gz, text: bits.join('；') + '。', tone };
}

function ageStageName(midAge: number): string {
  if (midAge <= 18) return '求學階段';
  if (midAge <= 35) return '青年階段';
  if (midAge <= 55) return '中年階段';
  return '熟齡階段';
}

export function buildBaziReport(bz: BaZi, nowYear: number, opts?: BaziReportOpts): BaziReport {
  const dm = bz.dayMaster; const dmEl = STEM_ELEMENT[dm];
  const ch = deriveChart(bz);
  const P = bz.pillars;
  const vis = elementsVisible(bz);
  const life = opts?.life;
  const realNowYear = opts?.realNowYear ?? nowYear;
  const focusYear = Math.max(bz.birthYear, nowYear);
  const curAge = Math.max(1, focusYear - bz.birthYear + 1);
  const isChild = isYouthAge(bz.birthYear, focusYear);
  const jg = jobGroupOf(life?.job);
  const favEls = [...bz.yongshen.favorable].sort((a, b) => ch.wuxingScore[b as Element] - ch.wuxingScore[a as Element]);
  const jiEls = (['木', '火', '土', '金', '水'] as string[]).filter((e) => !favEls.includes(e));
  const grp = (el: string) => GOD_GROUP[tenGod(dm, ([...'甲丙戊庚壬'] as string[]).find((s) => STEM_ELEMENT[s] === el)!)];
  const combos = natalCombos(P.map((p) => p.zhi));
  const male = bz.gender === '男';

  // ---------- 年表（夾住出生年，避免幼童出現負歲數與出生前年份） ----------
  const startYear = Math.max(bz.birthYear, focusYear - 5);
  const rows: YearRow[] = liunianList(startYear, 11, bz.birthYear).map(({ year, gz, age }) => {
    const run = runForYear(bz, year);
    const ev = evaluateYear(run.gz[0], run.gz[1], gz[0], gz[1], ch);
    const label = strengthLabel(ev.吉凶分, ev.變動值);
    const gt = yearGodText(bz, ch, gz);
    const ex = yearExtra(bz, ch, year, gz, ev);
    const rowYouth = isYouthAge(bz.birthYear, year);
    const rowTags = rowYouth ? ev.關鍵標籤.map((t) => (t === '沖夫妻宮/根基動盪' ? '沖日支／環境變動' : t)) : ev.關鍵標籤;
    const kongLines = ev.kong.map((k) => {
      if (k.cleared) return `${k.who}${k.zhi}（${k.element}，${k.ji ? '忌' : '喜'}${k.before > 0 ? '+' : ''}${k.before}）落日柱空亡：遇沖合害解空，不打折`;
      const bits: string[] = [`${k.before} → ${k.after}（×${k.k}）`];
      if (k.ganXi) bits.push(`喜干${k.ganXi.gan}坐空 ${k.ganXi.before} → ${k.ganXi.after}（×${k.ganXi.k}）`);
      if (k.dayunPenalty) bits.push(`喜神大運踩空 ${k.dayunPenalty}`);
      return `${k.who}${k.zhi}（${k.element}，${k.ji ? '忌' : '喜'}${k.before > 0 ? '+' : ''}${k.before}）落日柱空亡：${bits.join('、')}，吉凶分${k.effect >= 0 ? ' +' : ' −'}${Math.abs(k.effect).toFixed(1)}（相對不計空亡）`;
    });
    return {
      year, age, gz, dayun: run.gz, dayunLabel: run.label, gods: gt.gods, godText: gt.text,
      areas: `${join(areasFor(bz, gz, ev, rowYouth))}（${label}）`, label,
      trend: trendFor(bz, ch, year, gz, ev, label, rowYouth), score: ev.吉凶分, vol: ev.變動值, tags: rowTags, isNow: year === realNowYear, ev,
      extraTags: [...ev.kong.map((k) => k.tag), ...ex.tags], kongLines, notes: ex.notes, overlay: ex.overlay,
    };
  });
  const best = rows.reduce((a, r) => (r.score > a.score ? r : a), rows[0]);
  const curDy = bz.dayun.find((d) => focusYear >= d.startYear && focusYear <= d.endYear);
  const nextDy = bz.dayun.find((d) => d.startYear > focusYear && d.startYear <= focusYear + 5);
  const dyDesc = (d: DaYun) => {
    const g = tenGod(dm, d.gz[0]); const el = STEM_ELEMENT[d.gz[0]];
    const kong = ch.kongWang.includes(d.gz[1]) ? (isXi(ch, BRANCH_ELEMENT[d.gz[1]]) ? '，地支喜神逢空，勢微而非絕，助力大幅虛浮且大運另扣踩空分、需靠實務補強' : isXi(ch, el) ? '，忌支逢空但喜干坐空無根，大運另扣踩空分，表面有機會、落地易虛浮' : '，地支忌神逢空，勢微而非絕，忌神被明顯架空') : '';
    const tiao = ch.tiaohouGan.includes(d.gz[0]) && !isXi(ch, el) ? `，但${d.gz[0]}${el}有調候之用` : '';
    return `${d.gz}大運（${g}，${el}${isXi(ch, el) ? '喜用' : '忌神'}${kong}${tiao}）`;
  };
  const focusPrefix = focusYear === realNowYear ? '目前' : `${focusYear}年`;
  const lastDy = bz.dayun[bz.dayun.length - 1];
  const intro = curDy
    ? `${focusPrefix}處於${curDy.startYear}–${curDy.endYear}${dyDesc(curDy)}${nextDy ? `，${nextDy.startYear}交入${dyDesc(nextDy)}` : ''}。`
    : lastDy && focusYear > lastDy.endYear
      ? `${focusPrefix}已超過系統所列最後一步大運（${lastDy.gz}，止於 ${lastDy.endYear} 年），以下以原局月柱與流年干支作參考。`
      : bz.dayun[0] ? `${focusPrefix}尚未起大運，以小運論；${bz.dayun[0].startYear}起${dyDesc(bz.dayun[0])}。` : '';

  const focusRow = rows.find((r) => r.year === focusYear);
  const focusDetails: FocusDetail[] = [];
  if (opts?.focusMonthGz) focusDetails.push(buildFocusDetail('所選流月', opts.focusMonthGz, bz, ch, focusRow?.gz));
  if (opts?.focusDayGz) focusDetails.push(buildFocusDetail('所選流日', opts.focusDayGz, bz, ch, focusRow?.gz));

  // ---------- 空亡（不再於高齡過運時倒回童年大運；依實際地支五行分組） ----------
  const foundCi = bz.dayun.findIndex((d) => d.endYear >= focusYear);
  const runs = foundCi >= 0
    ? bz.dayun.slice(foundCi, foundCi + 4).map((d) => ({ gz: d.gz, startYear: d.startYear, hitDay: ch.kongWang.includes(d.gz[1]), hitYear: ch.yearKong.includes(d.gz[1]) }))
    : [];
  const dayHits = runs.filter((r) => r.hitDay);
  const yearOnly = runs.filter((r) => r.hitYear && !r.hitDay);
  const kongPoints: Para[] = [
    { h: '虛而不實、勢微非絕', t: '空是力量虛而不實，不是歸零。「落空者，勢微而非絕」——仍有宮位意涵，只是較難穩固落地，像風口燭火，搖曳並非熄滅。' },
  ];
  const xiHits = dayHits.filter((r) => isXi(ch, BRANCH_ELEMENT[r.gz[1]]));
  const jiHits = dayHits.filter((r) => !isXi(ch, BRANCH_ELEMENT[r.gz[1]]));
  const groupByBranchEl = (list: typeof runs) => {
    const m = new Map<string, string[]>();
    for (const r of list) {
      const el = BRANCH_ELEMENT[r.gz[1]];
      m.set(el, [...(m.get(el) ?? []), r.gz]);
    }
    return [...m.entries()];
  };
  let xiJi = `原則是「逢空看忌喜」：喜用${favEls.join('')}、忌${jiEls.join('')}。落空的是忌神，反有把壞的架空之意；落空的是喜用，才需要在現實裡多補強。`;
  if (jiHits.length) {
    const segs = groupByBranchEl(jiHits).map(([el, gzs]) => {
      const g = grp(el);
      return `${gzs.join('／')}${el}運（忌神${g}）落日柱空亡，空掉部分${KONG_HARM[g]}`;
    });
    xiJi += `${segs.join('；')}，這是好事：計分上忌神逢空只剩兩成半力道（係數 0.25）；但力量只是較虛，不是完全沒有。`;
  }
  if (xiHits.length) {
    const segs = groupByBranchEl(xiHits).map(([el, gzs]) => {
      const g = grp(el);
      return `${gzs.join('／')}${el}運（喜用${g}）落日柱空亡`;
    });
    xiJi += `${segs.join('；')}，喜神逢空容易「看得到吃不到」（計分上地支只剩兩成半力道、係數 0.25，同柱喜干坐空打五折，且大運另扣 6 分踩空落差），要靠實務一步步做實，不能當成自動兌現。`;
  }
  if (yearOnly.length) {
    const segs = groupByBranchEl(yearOnly).map(([el, gzs]) => {
      const elCombos = combos.filter((c) => c.el === el).map((c) => c.text);
      const strong = vis[el] >= 3 || elCombos.length > 0;
      return `${gzs.join('／')}只是年柱空亡，對日主本人影響更輕${strong ? `；原局${el}旺${elCombos.length ? `（${join(elCombos)}）` : ''}，勢本來就不弱` : ''}`;
    });
    xiJi += `${segs.join('；')}。`;
  }
  kongPoints.push({ h: '逢空看忌喜', t: xiJi });
  kongPoints.push({ h: '沖空、合空、填實（民俗說法）', t: '傳統還有「沖空、合空、填實」三種變化：大運或流年帶來與空亡地支相沖或相合的干支時，空亡的力量可能在特定時間被激活或改變作用；同一空亡在不同歲運的感受可以完全不同。這是民俗文化說法，用來觀察變化，不是保證。另：地支落日柱空亡且沒有沖害合時，本站計分將地支分打兩成半（忌神與喜神皆 ×0.25），同柱天干若為喜神也因坐空無根打五折（×0.5），且大運若帶喜神卻逢空另扣 6 分；即使民俗稱該年「填實」，也不改分數，只在文字標明勢微而非絕。' });
  const anyHit = runs.some((r) => r.hitDay || r.hitYear);
  const kong = {
    question: '空亡是不是等於「一場空」、什麼都沒有？',
    runs,
    conclusion: !runs.length
      ? `日柱${P[2].gz}空亡（${ch.kongWang.join('')}）、年柱${P[0].gz}空亡（${ch.yearKong.join('')}）。${focusYear}年已過系統列出的主要大運區間；空亡仍是「虛而不實、勢微非絕」，下面是一般看法：`
      : anyHit
        ? `日柱${P[2].gz}空亡（${ch.kongWang.join('')}）、年柱${P[0].gz}空亡（${ch.yearKong.join('')}）。接下來大運${runs.map((r) => `${r.gz}（${r.startYear}）`).join('、')}中，${runs.filter((r) => r.hitDay || r.hitYear).map((r) => `${r.gz}落${r.hitDay ? '日柱' : '年柱'}空亡`).join('、')}。空亡是「虛而不實、勢微非絕」，不是歸零，更不是接下來${runs.length * 10}年什麼都沒有：`
        : `日柱${P[2].gz}空亡（${ch.kongWang.join('')}）、年柱${P[0].gz}空亡（${ch.yearKong.join('')}）。接下來${runs.length}步大運都不落空亡；空亡仍是「虛而不實、勢微非絕」，下面是一般看法：`,
    points: kongPoints,
    ending: '空亡是提示，不是定局。它告訴你哪個方向需要多花心思、踏實經營，不是把路關死。',
  };

  // ---------- 1 命盤技法 ----------
  const pillarGod = (i: number) => (i === 2 ? '元' : GOD_CH[P[i].ganGod] ?? '') + (GOD_CH[tenGodOfBranch(dm, P[i].zhi)] ?? '');
  const struct = P.map((p, i) => `${p.gz}${PILLAR_SHORT[i]}（${pillarGod(i)}）`).join('、');
  const mz = P[1].zhi; const mEl = BRANCH_ELEMENT[mz];
  const tou = HIDDEN[mz].find((s) => [P[0].gan, P[1].gan, P[3].gan].includes(s));
  const mRel = mEl === dmEl ? '月令幫身' : SHENG[mEl] === dmEl ? '月令生身' : KE[mEl] === dmEl ? `月令${mEl}${mz === '未' || mz === '戌' ? '燥' : ''}剋${dmEl}` : SHENG[dmEl] === mEl ? '月令洩身' : '月令耗身';
  const sameChars = [dm, ...[P[0].gan, P[1].gan, P[3].gan].filter((g) => STEM_ELEMENT[g] === dmEl), ...P.map((p) => p.zhi).filter((z) => BRANCH_ELEMENT[z] === dmEl)];
  const ganHe = bz.relations.filter((r) => r.type === '天干五合').map((r) => {
    const m = r.desc.match(/^(..)合（化(.)）/); if (!m) return r.desc;
    return `${m[1]}合化${m[2]}${!isXi(ch, m[2]) ? `加重${m[2]}氣` : `助${m[2]}`}`;
  });
  const dmCombos = combos.filter((c) => c.el === dmEl).map((c) => c.text);
  const favReason = (el: string) => {
    const g = grp(el);
    if (g === '印') return `${el}化${ch.weak ? '官殺' : '洩'}發${dmEl}源`;
    if (g === '比劫') return `${el}幫身扛壓`;
    if (g === '食傷') return `${el}洩秀`;
    if (g === '財') return `${el}耗強身`;
    return `${el}制身之旺`;
  };
  const jiReason = (el: string) => {
    const g = grp(el);
    if (g === '官殺') return `${el}重壓力大`;
    if (g === '財') return `${el}${grp(SHENG[el]) === '官殺' ? `生${SHENG[el]}` : ''}耗${dmEl}`;
    if (g === '食傷') return `${el}洩${dmEl}`;
    if (g === '印') return `${el}生身過旺`;
    return `${el}助身過旺`;
  };
  const tiaoNotes = ch.tiaohouGan.filter((g) => !isXi(ch, STEM_ELEMENT[g])).map((g) => {
    const el = STEM_ELEMENT[g]; const tgt = KE[el];
    const verb = el === '木' ? '疏' : '制';
    return `${g}${el}適度${!isXi(ch, tgt) ? `${verb}${tgt}` : '調節寒暖燥濕'}，小用為佳過旺為忌`;
  });
  const missing = (['木', '火', '土', '金', '水'] as string[]).filter((e) => vis[e] === 0);
  const presentGroups = (['比劫', '印', '食傷', '財', '官殺']).filter((g) => !missing.includes(elementOfGroup(dm, g)));
  const relyGroup = presentGroups.sort((a, b) => vis[elementOfGroup(dm, b)] - vis[elementOfGroup(dm, a)])[0];
  const natal: Para[] = [
    { h: '四柱結構', t: `${struct}。` },
    { h: '格局與旺衰', t: `${dm}${dmEl}生${mz}月（${SEASON[mz]}），月令${mz}${mEl}${tenGodOfBranch(dm, mz)}當令${tou ? `且透${tou}${STEM_ELEMENT[tou]}` : ''}→${bz.geju.name}。明面${sameChars.length}${dmEl}（${uniq(sameChars).join('、')}）${dmCombos.length ? `＋${dmCombos.join('＋')}` : ''}，${join([mRel, ...ganHe])}→整體${strengthWord(bz)}（生扶 ${Math.round(bz.strength.ratio * 100)}%）。` },
    { h: '喜忌與調候', t: `喜用${favEls.join('')}（${favEls.map(favReason).join('、')}）；忌${jiEls.join('')}（${jiEls.map(jiReason).join('、')}${tiaoNotes.length ? `；調候取${ch.tiaohouGan.join('')}，${tiaoNotes.join('；')}` : ch.tiaohouGan.length ? `；調候取${ch.tiaohouGan.join('')}，與喜用同向` : ''}）。換算五行分：${(['水', '金', '木', '土', '火'] as Element[]).slice().sort((a, b) => ch.wuxingScore[b] - ch.wuxingScore[a]).map((e) => `${e}${fmt(ch.wuxingScore[e])}`).join('、')}。` },
    { h: '原局特殊點', t: missing.length
      ? `明面缺${missing.map((e) => `${e}（${grp(e) === '官殺' ? '官殺' : grp(e)}）`).join('與')}→仰賴${GROUP_RELY[relyGroup]}，${missing.map((e) => GROUP_NEED[grp(e)]).join('與')}靠大運流年引動與後天系統化補足。`
      : `明面五行俱全，結構完整，重點在喜忌強弱隨大運流年的流轉；最旺的是${relyGroup}（${elementOfGroup(dm, relyGroup)}），仰賴${GROUP_RELY[relyGroup]}。` },
  ];

  // ---------- 2 分項（依年齡與 LifeContext 動態調整語境） ----------
  const allGods = P.flatMap((p, i) => [...(i === 2 ? [] : [{ g: p.ganGod, w: `${p.gz}${PILLAR_SHORT[i]}`, hid: false }]), ...p.hidden.map((h) => ({ g: tenGod(dm, h), w: `${p.zhi}中`, hid: true }))]);
  const zhengguan = allGods.find((x) => x.g === '正官'); const qisha = allGods.find((x) => x.g === '七殺');
  const lacks = (g: string) => missing.includes(elementOfGroup(dm, g));
  const futureRows = rows.filter((r) => r.year >= focusYear);
  const hourGod = P[3].ganGod;
  const dmStrongByCombo = dmCombos.length > 0 || vis[dmEl] >= 4;
  const bodyFit = dmStrongByCombo
    ? `與旺${dmEl}局，承壓能力強`
    : ch.neutral
      ? (ch.weak ? '，中和偏弱，宜善用團隊與制度借力' : '，中和偏強，能承擔重任也懂拿捏分寸')
      : ch.weak ? '，身弱任重，宜借力團隊與制度' : '，身強能任，敢扛大局';
  const career: string[] = [`${bz.geju.name}配時柱${P[3].gan}${STEM_ELEMENT[P[3].gan]}${hourGod}${bodyFit}`];
  if (isChild || jg === 'student') {
    if (zhengguan && qisha) career.push(`官殺混雜（${zhengguan.w}正官、${qisha.w}七殺）→自我要求高、對規則與表現敏感`);
    career.push(lacks('印') ? '缺印→學習與未來發展靠實作、興趣探索與邏輯推演' : isXi(ch, elementOfGroup(dm, '印')) ? '印星得用，適合循序漸進打好學科與考證底子' : '宜把目標拆小，從有成就感的實作建立自信');
  } else if (jg === 'retire' || curAge >= 68) {
    career.push('現階段重心在生活節奏、經驗傳承與自在安排，不必再用職場衝刺的標準要求自己');
  } else {
    if (zhengguan && qisha) career.push(`官殺混雜（${zhengguan.w}正官、${qisha.w}七殺）${ganHe.length ? `＋${ganHe[0].replace(/加重.*|助.*/, '')}` : ''}→高標準、重責任、複雜管理架構`);
    if (jg === 'owner') career.push(lacks('印') ? '缺印→經營事業靠產品硬實力、實戰與帶團隊拼出來' : '經營上兼顧制度建立與風險控管，穩健擴張');
    else if (jg === 'free') career.push(lacks('印') ? '缺印→接案靠專業口碑與作品累積，建立穩定客源' : '適合用專業定位與長期合作關係拉高單價');
    else if (jg === 'home') career.push('把家庭節奏與分工理順，也替自己保留獨立成長的空間');
    else if (lacks('印')) career.push('缺印→靠專業深度、實戰與帶團隊拼出來');
    else if (lacks('官殺')) career.push('缺官殺→適合自主、專業自由度高的角色');
    else if (isXi(ch, elementOfGroup(dm, '印'))) career.push('印星得用，利體制內晉升與證照背書');
  }
  const cai = elementOfGroup(dm, '財'); const caiXi = isXi(ch, cai);
  const caiYears = futureRows.filter((r) => STEM_ELEMENT[r.gz[0]] === cai || BRANCH_ELEMENT[r.gz[1]] === cai).map((r) => r.year);
  const wealth: string[] = isChild
    ? [
        vis[cai] === 0 ? `明面無財星（${cai}）→較重視興趣與成就感，對物質計較少` : `財星${cai}${caiXi ? '為喜' : '為忌'}，明面見${vis[cai]}處`,
        '現階段重在培養時間管理、讀書自律與分辨「需要與想要」的零用錢習慣',
        caiXi ? `${cai}旺流年${caiYears.length ? `（${caiYears.slice(0, 3).join('、')}）` : ''}執行力與自律度較穩` : `${cai}旺流年容易被外務或玩樂分心，學習專注度與日常開支宜多留心`,
      ]
    : [
        vis[cai] === 0 ? `明面無財星（${cai}）→${zhengguan || qisha ? '以官護財、' : ''}以專業換財` : `財星${cai}${caiXi ? '為喜' : '為忌'}，明面見${vis[cai]}處`,
      ];
  if (!isChild) {
    if (jg === 'student') {
      wealth.push('現階段重在培養記帳、預算與分辨「需要與想要」的理財習慣');
    } else if (jg === 'retire' || curAge >= 68) {
      wealth.push('資產配置以穩健保本、高流動與守住現金流為主，避開高風險投機');
    } else if (!caiXi || ch.weak) {
      const src = jg === 'owner' ? '營收、產品壁壘與長期現金流配置' : jg === 'free' ? '專業定價、穩定客源與長期配置' : jg === 'home' ? '家用預算規劃與穩健長期配置' : '晉升、專業溢價、長期配置';
      wealth.push(`財富來自${src}，非短線投機`);
    }
    wealth.push(caiXi ? `${cai}旺流年${caiYears.length ? `（${caiYears.slice(0, 3).join('、')}）` : ''}利進財` : `${cai}旺流年機會多但${cai}為忌，伴隨勞累或開支放大`);
  }

  const heavy = (['木', '火', '土', '金', '水'] as string[]).filter((e) => vis[e] >= 3).sort((a, b) => vis[b] - vis[a]).slice(0, 2);
  const harmRels = bz.relations.filter((r) => r.type === '相害' || r.type === '六沖');
  const natalHarm = harmRels.map((r) => r.desc.replace('害', '相害'));
  const harmEls = uniq(harmRels.flatMap((r) => r.members.map((m) => { const pi = PILLAR.indexOf(m); return pi >= 0 ? BRANCH_ELEMENT[P[pi].zhi] : ''; }).filter(Boolean)));
  const tiredYears = futureRows.filter((r) => !isXi(ch, STEM_ELEMENT[r.gz[0]]) && !isXi(ch, BRANCH_ELEMENT[r.gz[1]]) && r.score < 52).slice(0, 2);
  const tiredEls = uniq(tiredYears.flatMap((r) => [STEM_ELEMENT[r.gz[0]], BRANCH_ELEMENT[r.gz[1]]]));
  const healthLead = heavy.length || natalHarm.length
    ? `${heavy.map((e, i) => `${e}${i === 0 ? '旺' : '重'}`).join('')}${natalHarm.length ? `${heavy.length ? '＋' : ''}${natalHarm.join('、')}` : ''}→${uniq([...heavy, ...harmEls].map((e) => ORGAN[e])).join('、')}`
    : '原局明面五行分布相對均衡，沒有單一五行過重或明顯沖害→著重日常均衡保養';
  const health = `${healthLead}${missing.length ? `；缺${missing.join('')}` : ''}${tiredYears.length ? `，${tiredEls.join('')}極旺年（${tiredYears.map((r) => r.year).join('、')}）避免透支` : '，作息規律即可'}`;

  const dz = P[2].zhi; const dzGod = tenGodOfBranch(dm, dz);
  const dzRel = bz.relations.filter((r) => r.members.includes('日柱') && /害|沖|刑|六合/.test(r.type)).map((r) => {
    const other = r.members.find((m) => m !== '日柱')!; const oi = PILLAR.indexOf(other);
    return `與${oi === 1 ? '月令' : PILLAR[oi]}${P[oi]?.zhi ?? ''}${BRANCH_ELEMENT[P[oi]?.zhi ?? ''] ?? ''}${r.desc.replace(/^(..)(害)$/, '$1相害')}`;
  });
  const starEl = elementOfGroup(dm, male ? '財' : '官殺'); const starName = male ? '妻星' : '夫星';
  const clash = dzRel.some((t) => /害|沖|刑/.test(t));
  let love: string;
  if (isChild) {
    const peerTone = ({ 比劫: '主見較強、重義氣', 官殺: '在意規則與評價', 印: '慢熟、重安全感與信任', 財: '務實、重公平與承諾', 食傷: '表達直率、重相處感受' } as Record<string, string>)[GOD_GROUP[dzGod]] ?? '個性鮮明';
    love = `日支${dz}${BRANCH_ELEMENT[dz]}${changsheng(dm, dz)}${dzGod}${dzRel.length ? `，${dzRel.join('，')}` : ''}→與同學和親近的人相處偏向${peerTone}${clash ? '，情緒上來時容易起小摩擦' : '，互動整體偏穩定'}；現階段重在練習尊重彼此界線、傾聽與好好表達情緒`;
  } else {
    let loveTip: string;
    if (life?.marriage === '單身' || life?.marriage === '離婚/喪偶') {
      loveTip = clash ? '未來互動或認識新對象時，放慢磨合步調、給彼此空間，不必把工作控制節奏帶進關係' : '按自己的步調認識對象，互動以真誠溝通與穩定相處為主';
    } else if (life?.marriage === '交往中') {
      loveTip = clash ? '與交往對象相處時多留緩衝空間，少把工作或外部壓力帶進感情' : '與交往對象多溝通、重陪伴，把期待說清楚';
    } else if (life?.marriage === '已婚') {
      loveTip = clash ? '婚姻裡給配偶留空間，分工與期待講明白，別把職場節奏帶回家' : '與配偶維持日常溝通與陪伴，細水長流';
    } else {
      loveTip = ['比劫', '官殺'].includes(GOD_GROUP[dzGod]) || clash ? '給彼此留空間，別把職場控制節奏帶入感情' : '多溝通、重陪伴';
    }
    love = `日支${dz}${BRANCH_ELEMENT[dz]}${changsheng(dm, dz)}${dzGod}${dzRel.length ? `，${dzRel.join('，')}` : ''}，明面${vis[starEl] ? `見${starName}（${starEl}）` : `無${starName}（${starEl}）`}→${clash ? `容易因壓力或${SPOUSE_TONE[GOD_GROUP[dzGod]]}產生摩擦疏離` : `${SPOUSE_TONE[GOD_GROUP[dzGod]]}，感情以穩定經營為主`}；${loveTip}`;
  }

  const hz = P[3].zhi; const hzGod = tenGodOfBranch(dm, hz);
  let kids: string;
  if (isChild) {
    kids = `時柱${hourGod}坐${hzGod}，${hourGod}${CHILD_TRAIT[hourGod] ?? ''}${KU[hz] ? `，${hz}為${KU[hz]}` : ''}；在求學與成長階段主要反映才華輸出、興趣目標與內在潛力，適合靠興趣引導而非高壓逼迫`;
  } else if (life?.children === '無') {
    kids = `時柱${hourGod}坐${hzGod}，${hourGod}${CHILD_TRAIT[hourGod] ?? ''}${KU[hz] ? `，${hz}為${KU[hz]}` : ''}；無子女者重點看專案作品、部屬／學生緣分與晚年根基，緣分${isXi(ch, BRANCH_ELEMENT[hz]) || isXi(ch, STEM_ELEMENT[P[3].gan]) ? '深且順' : '需多花心思經營'}，帶人或做作品重在激發潛力、避免高壓`;
  } else {
    kids = `${hourGod}坐${hzGod}，${hourGod}${CHILD_TRAIT[hourGod] ?? ''}${KU[hz] ? `，${hz}為${KU[hz]}` : ''}；緣分${isXi(ch, BRANCH_ELEMENT[hz]) || isXi(ch, STEM_ELEMENT[P[3].gan]) ? '深' : '深但需多花心力'}，孩子${GOD_GROUP[hourGod] === '食傷' ? '有主見、思維活躍、帶點固執' : CHILD_TRAIT[hzGod] ?? '個性鮮明'}；引導激發興趣，避免高壓`;
  }
  const kin = (i: number) => {
    const g = GOD_GROUP[P[i].ganGod]; const xi = isXi(ch, STEM_ELEMENT[P[i].gan]);
    return `${PILLAR[i]}${P[i].gz}${xi ? '喜用' : '忌神'}${i === 0 ? g : P[i].ganGod}→${KIN[g]}${i === 0 ? (xi ? '早年根基有助' : '早年根基壓力較大') : (xi ? '帶來支持' : '壓力')}`;
  };
  const yin = elementOfGroup(dm, '印');
  const shiStem = [P[3].gan, P[0].gan, P[1].gan].find((g) => GOD_GROUP[tenGod(dm, g)] === '食傷');
  const studyRuns = foundCi >= 0 ? bz.dayun.slice(foundCi, foundCi + 3).filter((d) => ['食傷', '印'].includes(GOD_GROUP[tenGod(dm, d.gz[0])])) : [];
  const studyStage = studyRuns.length ? ageStageName((studyRuns[0].startAge + studyRuns[0].endAge) / 2) : '';
  const studyFocus = studyRuns.length && (studyRuns[0].startAge + studyRuns[0].endAge) / 2 > 55
    ? '興趣進修、經驗整理與傳承'
    : isChild ? '學科深化、升學準備與專長培養' : '跨領域學習、技術深造';
  const study = [
    lacks('印') ? `缺印→不適合死記硬背，靠實作、解題、輸出${shiStem ? `（${shiStem}${STEM_ELEMENT[shiStem]}${tenGod(dm, shiStem)}）` : ''}反向吸收` : isXi(ch, yin) ? (isChild ? '印星得用，系統化整理筆記與學科吸收有利' : '印星得用，系統化學習、考證有利') : '印星為忌，學習易流於空想，宜目標導向、配合練習與輸出',
    studyRuns.length ? `${studyStage}${STEM_ELEMENT[studyRuns[0].gz[0]]}運（${studyRuns.map((d) => d.gz).join('、')}）利${studyFocus}` : '',
  ];
  const topics: Para[] = isChild
    ? [
        { h: '① 學業與課業表現', t: join(career, '；') + '。' },
        { h: '② 學習方式與進修節奏', t: join(study, '；') + '。' },
        { h: `③ 潛力與才藝（時柱${P[3].gz}）`, t: kids + '。' },
        { h: '④ 健康與作息', t: health + '。' },
        { h: '⑤ 同儕互動與情緒表達', t: love + '。' },
        { h: '⑥ 家庭與師長六親', t: `${kin(0)}；${kin(1)}。` },
        { h: '⑦ 零用錢與自律習慣', t: join(wealth, '；') + '。' },
      ]
    : [
        { h: jg === 'student' ? '① 課業與發展' : jg === 'retire' ? '① 生活與重心' : '① 事業', t: join(career, '；') + '。' },
        { h: '② 財運', t: join(wealth, '；') + '。' },
        { h: '③ 健康', t: health + '。' },
        { h: '④ 婚戀', t: love + '。' },
        { h: life?.children === '無' ? `⑤ 作品、晚輩與時柱（${P[3].gz}）` : `⑤ 子女（時柱${P[3].gz}）`, t: kids + '。' },
        { h: '⑥ 六親', t: `${kin(0)}；${kin(1)}。` },
        { h: '⑦ 學業進修', t: join(study, '；') + '。' },
      ];

  // ---------- 4 核心建議 ----------
  const weakYrs = futureRows.filter((r) => r.score < 52);
  const goodYrs = futureRows.filter((r) => r.score >= 60);
  const span = (a: YearRow[]) => (a.length ? (a.length === 1 ? `${a[0].year}` : `${a[0].year}–${a[a.length - 1].year}`) : '');
  const weakBlock: YearRow[] = [];
  for (const r of futureRows) { if (r.score < 52) weakBlock.push(r); else if (weakBlock.length) break; }
  const elsOf = (a: YearRow[]) => uniq(a.flatMap((r) => [STEM_ELEMENT[r.gz[0]], BRANCH_ELEMENT[r.gz[1]]]));
  const transitionIn = weakBlock.some((r) => bz.dayun.some((d) => d.endYear === r.year));
  const goodEls = elsOf(goodYrs).filter((e) => isXi(ch, e));
  const advice: Para[] = [];
  const stratTitle = isChild || jg === 'student' ? '學業與節奏策略' : jg === 'retire' ? '生活與節奏策略' : '事業策略';
  const stratRisk = isChild ? '課業與升學選擇多聽師長家人意見、穩紮穩打打好基本功' : jg === 'student' ? '重大升學或轉折選擇多聽意見、穩紮穩打' : jg === 'retire' ? '大額決策或生活大改動宜放慢、多做評估' : '重大轉換或高風險擴張多做沙盤推演';
  advice.push(weakBlock.length
    ? { h: `${stratTitle}（${span(weakBlock)}穩健過渡）`, t: `${elsOf(weakBlock).filter((e) => !isXi(ch, e)).join('')}忌神旺年${transitionIn ? '又逢大運交脫' : ''}，${stratRisk}${goodYrs.length ? `；${isChild ? '學習吸收與衝刺期' : '加速期'}在${span(goodYrs)}${goodEls.length ? `（${goodEls.join('')}喜用）` : ''}` : ''}。` }
    : { h: stratTitle, t: `未來五年沒有明顯低谷${goodYrs.length ? `，${span(goodYrs)}${goodEls.length ? `（${goodEls.join('')}喜用）` : ''}是${isChild ? '培養學科優勢與才藝' : '主動佈局'}的窗口` : '，穩步累積即可'}。` });
  const caiRisk = futureRows.filter((r) => (GOD_GROUP[tenGod(dm, r.gz[0])] === '財' || GOD_GROUP[tenGodOfBranch(dm, r.gz[1])] === '財') && r.score < 60);
  const fin = caiRisk.length ? caiRisk : weakBlock;
  advice.push({ h: isChild ? '專注與零用錢管理' : '財務控管', t: isChild
    ? '先排好讀書與休息時間再娛樂，養成記帳與區分「需要與想要」的習慣，不跟風衝動花費。'
    : jg === 'student'
      ? '養成記帳與先預算再消費的習慣，不跟風衝動花費。'
      : `${fin.length ? `${span(fin)}${caiRisk.length ? (caiXi ? '財星雖喜但整體偏弱' : '忌神財星過旺') : '整體偏弱'}，大額支出或投資波動，` : ''}保留現金流、避免高槓桿；以客觀數據與專業理財意見為準。` });
  const dayHitsF = futureRows.flatMap((r) => r.ev.hits.filter((h) => h.dayZhi && h.kind !== '三合' && h.kind !== '六合').map((h) => `${r.year}${h.kind}日支`));
  const jiHeavy = jiEls.find((e) => KE[e] === dmEl);
  advice.push({ h: isChild ? '健康與作息' : '健康與節奏', t: isChild
    ? `${jiHeavy ? `${dmEl}${jiHeavy}交戰，` : ''}${dayHitsF.length ? `${dayHitsF.slice(0, 3).join('、')}，` : ''}規律作息與充足睡眠，少熬夜滑手機，身體不適及早告訴家人並就醫。`
    : `${jiHeavy ? `${dmEl}${jiHeavy}交戰，` : ''}${dayHitsF.length ? `${dayHitsF.slice(0, 3).join('、')}，` : ''}規律作息定期健檢，不適就醫。` });
  const curRunGroup = curDy ? GOD_GROUP[tenGod(dm, curDy.gz[0])] : '';
  const nextRunGroup = nextDy ? GOD_GROUP[tenGod(dm, nextDy.gz[0])] : '';
  const shiHeavy = [curRunGroup, nextRunGroup].includes('食傷');
  const audience = isChild
    ? '師長、家人或同學'
    : jg === 'student'
      ? '師長或同儕'
      : jg === 'owner'
        ? (life?.marriage === '單身' || life?.marriage === '離婚/喪偶' ? '合夥人或重要客戶' : '合夥人、客戶或伴侶')
        : jg === 'retire'
          ? '家人或老友'
          : (life?.marriage === '單身' || life?.marriage === '離婚/喪偶' ? '主管、同事或親友' : '高層或伴侶');
  advice.push({ h: isChild ? '同儕與師長溝通' : '人際與溝通', t: lacks('印') && shiHeavy ? `缺印、食傷運重，表達直接犀利；面對${audience}放慢語速、留緩衝。`
    : shiHeavy ? `食傷運重，想法多、說話快；面對${audience}先寫下重點、留緩衝。`
    : relyGroup === '比劫' ? (isChild ? '自主性強，分組學習或團隊活動時先分工並傾聽同學想法。' : '自主性強，合作時先對齊目標與分工，避免各做各的。')
    : relyGroup === '官殺' ? (isChild ? '自我要求高，遇到課業或考試壓力時主動向師長或家人求助，別一個人悶著扛。' : '責任心重，學會授權與說不，別一個人扛。')
    : '多傾聽、少預設立場，重要決定前先聽兩方意見。' });

  // ---------- 5 追問 ----------
  const worst = futureRows.reduce((a, r) => (r.score < a.score ? r : a), futureRows[0] ?? rows[rows.length - 1]);
  const worstWhy = worst.ev.hits.filter((h) => h.kind !== '六合').map((h) => (h.kind === '三合' ? `${h.with}三合` : `${worst.gz[1]}${h.with}${h.kind}`)).join('、');
  const q1Area = isChild ? '課業節奏、情緒與作息' : jg === 'student' ? '課業、情緒、同儕' : jg === 'retire' ? '健康、財務、家庭' : '職場、財務、人際';
  const q3Choice = isChild
    ? '特定學業與成長選擇評估：升學考試、興趣探索、才藝培養與讀書節奏的重點年份。'
    : jg === 'student'
      ? '特定現實選擇評估：升學、選系、實習與考證的時機點。'
      : jg === 'owner'
        ? '特定現實選擇評估：事業擴張、合夥、置產與資金配置的時機點。'
        : jg === 'retire'
          ? '特定現實選擇評估：資產守成、搬遷、旅遊與健康安排的時機點。'
          : '特定現實選擇評估：換工作、置產、投資、進修的時機點。';
  const nextRunPhrase = nextDy && (isChild || nextDy.startAge < 18) ? YOUTH_NEXT_RUN[nextRunGroup] : NEXT_RUN[nextRunGroup];
  const questions = [
    `${worst.year}${worst.gz}年${worstWhy ? `（${worstWhy}）` : ''}具體應對：哪些月份需留意${q1Area}？`,
    nextDy ? `${nextDy.startYear}交入${nextDy.gz}大運的長期規劃：${nextDy.startAge}–${nextDy.endAge}歲十年如何${nextRunPhrase}？` : curDy ? `${curDy.gz}大運剩下的${Math.max(1, curDy.endYear - focusYear + 1)}年，怎麼把握${best.year}${best.gz}這類高分年？` : '起運前後或現階段的學習與成長重點是什麼？',
    q3Choice,
  ];

  const dayunStructures = buildDayunStructures(bz, ch, rows[0]?.year ?? startYear, rows[rows.length - 1]?.year ?? startYear + 10, focusYear, life);

  return { disclaimer: DISCLAIMER, focusYear, realNowYear, focusDetails, kong, natal, topics, years: { intro, rows }, dayunStructures, advice, questions, chart: ch };
}

export { CHONG_MAP, HAI_MAP, LIUHE_MAP };
