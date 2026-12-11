/**
 * 八字合婚（純八字，不使用任何紫微資料）。
 * 全部沿用本站八字引擎：四柱、十神、喜忌（deriveChart）、流年評分（evaluateYear）。
 * 本檔只「讀」既有八字模組，不改動任何八字／紫微評分公式。
 *
 * 分數 = 基準 64 ＋ 各因子加減分，夾在 20–98。每個因子都帶「干支依據」與白話說明。
 */
import type { BaZi } from './bazi';
import { tenGod, groupOfElement, elementOfGroup, relationsBetween, liunianList, yinyang, HIDDEN } from './bazi';
import { STEM_ELEMENT, BRANCH_ELEMENT } from './consts';
import { deriveChart, elementsPresent, ELS, type DerivedChart } from './bazi-analysis/chart';
import { evaluateYear, type Element } from './bazi-analysis/score';
import { runForYear } from './bazi-analysis/report';
import { buildSexReport, type SexReport } from './baziSynastrySex';
export type { SexReport, SexPerson } from './baziSynastrySex';

export const SYN_BASE = 64;
export const SYN_MIN = 20;
export const SYN_MAX = 98;

export type Dim = '默契' | '親密' | '互助' | '穩定';
export const DIMS: Dim[] = ['默契', '親密', '互助', '穩定'];

export interface SynFactor { id: string; group: string; label: string; delta: number; basis: string; text: string; dims: Dim[] }
export interface HelpArea { area: string; level: '助力' | '平' | '注意'; text: string }
export interface HelpReport {
  from: string; to: string; score: number; level: '大有助益' | '有助益' | '互不相干' | '略有消耗' | '消耗較大';
  roleGod: string; headline: string; areas: HelpArea[]; stars: string[]; costs: string[];
}
export interface Quarrel { title: string; why: string; scene: string; fix: string; weight: number }
export interface Para { h: string; t: string }
export interface YearPair { year: number; gzA: string; gzB: string; a: number; b: number; tag: '雙高' | '雙低' | '一高一低' | '同行' }
export interface Pillar4 { label: string; gz: string; gan: string; zhi: string; god: string }
export interface Side { name: string; gender: string; dayMaster: string; dmElement: string; verdict: string; pillars: Pillar4[]; favorable: string[]; unfavorable: string[]; yongText: string; climate: string }
export interface SynResult {
  score: number; grade: string; gradeNote: string; headline: string;
  dims: Record<Dim, number>; factors: SynFactor[]; plus: SynFactor[]; minus: SynFactor[];
  aSeesB: string; bSeesA: string;
  modes: Para[]; intimacy: Para[]; quarrels: Quarrel[];
  helpAB: HelpReport; helpBA: HelpReport; helpSummary: string;
  years: YearPair[]; yearsText: string;
  a: Side; b: Side; share: string; samePerson: boolean;
  sex: SexReport;
}

// ───────────── 基礎表 ─────────────
const GAN_HE: [string, string, string, string][] = [
  ['甲', '己', '土', '中正之合'], ['乙', '庚', '金', '仁義之合'], ['丙', '辛', '水', '威制之合'], ['丁', '壬', '木', '感情之合（古稱淫匿之合）'], ['戊', '癸', '火', '無情之合（合得理性，情意要靠相處養出來）'],
];
const GAN_CHONG: [string, string][] = [['甲', '庚'], ['乙', '辛'], ['丙', '壬'], ['丁', '癸']];
const AN_HE: [string, string, string][] = [['寅', '丑', '甲己合土'], ['午', '亥', '丁壬合木'], ['卯', '申', '乙庚合金']];
const SANHE_G = [['申', '子', '辰'], ['亥', '卯', '未'], ['寅', '午', '戌'], ['巳', '酉', '丑']];
const TIANYI: Record<string, string> = { 甲: '丑未', 戊: '丑未', 庚: '丑未', 乙: '子申', 己: '子申', 丙: '亥酉', 丁: '亥酉', 壬: '巳卯', 癸: '巳卯', 辛: '寅午' };
const HONGLUAN: Record<string, string> = { 子: '卯', 丑: '寅', 寅: '丑', 卯: '子', 辰: '亥', 巳: '戌', 午: '酉', 未: '申', 申: '未', 酉: '午', 戌: '巳', 亥: '辰' };
const TIANXI: Record<string, string> = { 子: '酉', 丑: '申', 寅: '未', 卯: '午', 辰: '巳', 巳: '辰', 午: '卯', 未: '寅', 申: '丑', 酉: '子', 戌: '亥', 亥: '戌' };
const TAOHUA: Record<string, string> = { 申: '酉', 子: '酉', 辰: '酉', 寅: '卯', 午: '卯', 戌: '卯', 巳: '午', 酉: '午', 丑: '午', 亥: '子', 卯: '子', 未: '子' };
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const GUCHEN: Record<string, [string, string]> = { 亥: ['寅', '戌'], 子: ['寅', '戌'], 丑: ['寅', '戌'], 寅: ['巳', '丑'], 卯: ['巳', '丑'], 辰: ['巳', '丑'], 巳: ['申', '辰'], 午: ['申', '辰'], 未: ['申', '辰'], 申: ['亥', '未'], 酉: ['亥', '未'], 戌: ['亥', '未'] };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

const STEM_STYLE: Record<string, { img: string; trait: string; flaw: string; talk: string }> = {
  甲: { img: '參天大樹', trait: '正直有擔當、有原則', flaw: '固執、不肯先低頭', talk: '直來直往、講道理，不太會繞彎' },
  乙: { img: '花草藤蔓', trait: '柔韌體貼、懂得變通', flaw: '心裡有話不直說、容易依附', talk: '婉轉含蓄，常用暗示代替直說' },
  丙: { img: '太陽', trait: '熱情大方、光明磊落', flaw: '脾氣來得快、愛主導、忽略細節', talk: '大聲、外放、情緒寫在臉上' },
  丁: { img: '燭火', trait: '細膩溫柔、重情', flaw: '心事藏著、愛鑽牛角尖、容易吃味', talk: '輕聲細語，但很在意話裡的弦外之音' },
  戊: { img: '高山', trait: '穩重可靠、包容', flaw: '悶、固執、慢熱不善表達', talk: '話少、一句一句慢慢說，需要時間消化' },
  己: { img: '田園之土', trait: '溫和務實、擅長照顧人', flaw: '愛計較、猶豫、把情緒悶在心裡', talk: '細碎叮嚀多，委屈常不直接說' },
  庚: { img: '刀劍', trait: '果斷講義氣、行動力強', flaw: '說話直接帶刺、不愛示弱', talk: '乾脆俐落，結論先講，不太顧慮語氣' },
  辛: { img: '珠玉', trait: '精緻有品味、重自尊', flaw: '挑剔、敏感、愛面子較勁', talk: '措辭講究，對被否定的語氣特別敏感' },
  壬: { img: '江河', trait: '聰明靈活、胸襟開闊、浪漫', flaw: '善變、不好捉摸、自由慣了', talk: '想法跳躍、話題多變，說完就流走' },
  癸: { img: '雨露', trait: '體貼細心、直覺敏銳', flaw: '想太多、容易受傷、情緒起伏', talk: '感受先於道理，講話常帶情緒底色' },
};
const ELEM_ISSUE: Record<string, { trait: string; scene: string; fix: string }> = {
  木: { trait: '固執、愛說教、各持己見', scene: '對方一提意見就變成「你是不是在否定我」，各自堅持自己的做法，誰也不讓', fix: '先說「我聽到了」再說自己的看法；重大決定寫下兩個方案，各退一步取中間值' },
  火: { trait: '脾氣急、衝動、話說得重', scene: '事情一不順就爆氣，氣話出口才後悔，對方被嚇到反而更沉默', fix: '約好「冷靜 20 分鐘」暗號，情緒退了再談；吵完 24 小時內一定要有一句主動的修復' },
  土: { trait: '悶、冷處理、拖著不談', scene: '有不滿不說，用沉默和拖延表達，累積到某一天一次爆發', fix: '每週固定一個 15 分鐘的「小檢討」，把小事當場說完，不留到下週' },
  金: { trait: '批評、苛求、說話冷', scene: '指出對方做不好的地方時語氣像在評分，對方聽到的是「你不夠好」', fix: '批評前先說一句具體的肯定；提出要求時用「我希望」而不是「你應該」' },
  水: { trait: '猜疑、心思深、忽冷忽熱', scene: '心裡想了十種可能卻不開口，對方只看到你突然變冷或情緒起落', fix: '把「我在想什麼」直接講出來，哪怕只說「我現在有點不安」；重要的事不靠猜' },
};
const ROLE_TEXT: Record<string, string> = {
  比肩: '當成平起平坐的同伴，像另一個自己，彼此尊重、愛自己做主，容易變成各管各的',
  劫財: '當成會互相較勁的手足，既親近又愛比較，在金錢、面子與主導權上容易互不相讓',
  食神: '當成想照顧、想寵的人，說話溫和、願意付出，對方在身邊會讓人放鬆',
  傷官: '忍不住想指正、想表達，嘴巴比心快，愛之深責之切；也最能激發對方的才華與潛力',
  偏財: '當成充滿魅力、想去追、想掌握的對象，感情來得快，也要小心佔有慾與患得患失',
  正財: '當成可以踏實經營的另一半，願意負責、細水長流，珍惜眼前人',
  七殺: '又敬又怕：對方有魄力與壓迫感，被推著成長，但相處時容易緊繃、有「被盯著」的感覺',
  正官: '覺得對方可靠、有規矩，會不自覺地想表現得更好、更得體，但有時會覺得被拘束',
  偏印: '被對方獨特的想法吸引，既想依賴又想保留自己的空間，對方偶爾讓人覺得捉摸不定',
  正印: '像被照顧、被疼惜，對方是後盾與依靠，相處起來安心，但久了容易習慣依賴',
};
const GOD_GENERIC: Record<string, number> = { 正官: 1, 七殺: -2, 正財: 1, 偏財: 0, 正印: 2, 偏印: 0, 食神: 1, 傷官: -2, 比肩: 0, 劫財: -2 };
const ROLE_HELP: Record<string, string> = {
  正印: '對方是你的「正印」：生你、護你，是穩定的後盾與貴人，給安全感、支持與學習成長的空間',
  偏印: '對方是你的「偏印」：生你，但方式偏特別，能給你獨到的見解與靈感，偶爾保護過頭或想太多',
  比肩: '對方是你的「比肩」：同類夥伴，能分擔、互相打氣，資源上各算各的',
  劫財: '對方是你的「劫財」：同類，但會分走你的資源與主導權，要先講好錢與分工',
  正官: '對方是你的「正官」：端正、約束你，推你守規矩、上軌道，事業與名聲面有幫助，但會感到拘束',
  七殺: '對方是你的「七殺」：強力鞭策你，逼你突破，能激發潛能，但壓力也大',
  正財: '對方是你的「正財」：你要努力經營的對象與資源，對方能帶來實際的財務與生活安定，你需要付出心力維繫',
  偏財: '對方是你的「偏財」：活力與機會的來源，帶來靈活的人脈與意外之喜，變動也大',
  食神: '對方是你的「食神」：你向對方付出、疼愛對方，對方帶給你快樂與成就感，但你的消耗比較多',
  傷官: '對方是你的「傷官」：你在對方面前特別有表達欲，會被激發才華，但也容易耗神、爭執',
};
const AREAS: { area: string; group: string; word: string }[] = [
  { area: '事業', group: '官殺', word: '官殺（事業與責任）' },
  { area: '財運', group: '財', word: '財星（財與資源）' },
  { area: '情緒穩定', group: '印', word: '印星（安全感與支持）' },
  { area: '決策與自信', group: '比劫', word: '比劫（自我與魄力）' },
];

// ───────────── 工具 ─────────────
const elOf = (ch: string) => (STEM_ELEMENT[ch] ?? BRANCH_ELEMENT[ch]) as Element;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const sgn = (n: number) => (n > 0 ? `+${n}` : `${n}`);
const pct = (x: number) => `${Math.round(x * 100)}%`;
const gradeOf = (c: DerivedChart, el: string) => c.derivation.find((d) => d.el === el)!.grade;
const scoreOf = (c: DerivedChart, el: string) => c.wuxingScore[el as Element];
const pair = <T,>(a: T, b: T, x: T, y: T) => (a === x && b === y) || (a === y && b === x);

interface Ctx { bz: BaZi; ch: DerivedChart; name: string; profile: Record<string, number>; share: Record<string, number>; groupShare: Record<string, number>; climate: { t: number; m: number } }

function energy(bz: BaZi) {
  const share: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  let tot = 0;
  for (const d of bz.strength.detail) { share[d.el] += d.weight; tot += d.weight; }
  for (const e of ELS) share[e] = tot ? share[e] / tot : 0.2;
  const profile: Record<string, number> = {};
  for (const e of ELS) profile[e] = 0.6 * share[e] + (e === bz.dmElement ? 0.4 : 0);
  const groupShare: Record<string, number> = { 比劫: 0, 印: 0, 食傷: 0, 財: 0, 官殺: 0 };
  for (const e of ELS) groupShare[groupOfElement(bz.dayMaster, e)] += share[e];
  return { share, profile, groupShare };
}
const T_EL: Record<string, number> = { 火: 1, 木: 0.3, 土: 0, 金: -0.3, 水: -1 };
const M_EL: Record<string, number> = { 水: 1, 木: 0.2, 金: 0.2, 土: 0, 火: -1 };
const EARTH_TM: Record<string, [number, number]> = { 辰: [-0.1, 0.6], 丑: [-0.5, 0.6], 戌: [0.3, -0.6], 未: [0.5, -0.6] };
export function climateOf(bz: BaZi): { t: number; m: number } {
  let t = 0, m = 0, w = 0;
  bz.pillars.forEach((p, i) => {
    t += T_EL[STEM_ELEMENT[p.gan]]; m += M_EL[STEM_ELEMENT[p.gan]]; w += 1;
    const bw = i === 1 ? 2.4 : 1.2;
    const e = EARTH_TM[p.zhi];
    if (e) { t += e[0] * bw; m += e[1] * bw; } else { t += T_EL[BRANCH_ELEMENT[p.zhi]] * bw; m += M_EL[BRANCH_ELEMENT[p.zhi]] * bw; }
    w += bw;
  });
  return { t: t / w, m: m / w };
}
const climateWord = (c: { t: number; m: number }) => {
  const parts: string[] = [];
  if (c.t <= -0.18) parts.push('偏寒'); else if (c.t >= 0.18) parts.push('偏暖');
  if (c.m >= 0.18) parts.push('偏濕'); else if (c.m <= -0.18) parts.push('偏燥');
  return parts.length ? parts.join('・') : '寒暖燥濕大致平衡';
};

function ctxOf(bz: BaZi, name: string): Ctx {
  const ch = deriveChart(bz);
  return { bz, ch, name, ...energy(bz), climate: climateOf(bz) };
}

const dm = (c: Ctx) => c.bz.dayMaster;
const dz = (c: Ctx) => c.bz.pillars[2].zhi;
const spouseStar = (x: Ctx, y: Ctx, god: string) => x.bz.gender === y.bz.gender ? 0 : (x.bz.gender === '男' ? (god === '正財' ? 3 : god === '偏財' ? 1 : 0) : god === '正官' ? 3 : god === '七殺' ? 1 : 0);

function cross(a: string, b: string, ka: string, kb: string) {
  return relationsBetween([], [{ k: ka, v: a }, { k: kb, v: b }]);
}

function zhiRelations(a: string, b: string, ka = '甲', kb = '乙') {
  const rels = cross(a, b, ka, kb);
  const has = (t: string) => rels.find((r) => r.type === t);
  return { he: has('六合'), chong: has('六沖'), xing: has('相刑') ?? has('自刑'), hai: has('相害'), po: has('相破'), ban: has('半合'), gong: has('拱合'), rels };
}

// ───────────── 因子計算 ─────────────
function calcFactors(A: Ctx, B: Ctx, nowYear: number): { factors: SynFactor[]; years: YearPair[]; yearsText: string; hA: number; hB: number } {
  const F: SynFactor[] = [];
  const add = (f: SynFactor) => { if (f.delta !== 0) F.push(f); };
  const a = A.name, b = B.name;
  const dA = A.bz.pillars[2], dB = B.bz.pillars[2];

  // a. 日干
  const he = GAN_HE.find(([x, y]) => pair(dA.gan, dB.gan, x, y));
  if (he) {
    add({ id: 'ganhe', group: '日柱', label: `日干五合（${dA.gan}${dB.gan}合${he[2]}）`, delta: 8, dims: ['默契', '親密'],
      basis: `日干 ${dA.gan}（${a}）× ${dB.gan}（${b}）→ ${he[3]}`,
      text: `兩人日主${dA.gan}${dB.gan}相合，屬「${he[3]}」。日主是命主本人，日干相合代表天生互相吸引、容易被對方牽動，願意為對方調整自己；合而不一定化${he[2]}，但「合」本身就是強大的緣分線。` });
  } else {
    const ea = STEM_ELEMENT[dA.gan], eb = STEM_ELEMENT[dB.gan];
    const samePol = yinyang(dA.gan) === yinyang(dB.gan);
    if (ea === eb) {
      add({ id: 'gansame', group: '日柱', label: samePol ? '日干比肩同類' : '日干同五行（一陰一陽）', delta: samePol ? 1 : 0, dims: ['默契'],
        basis: `日干 ${dA.gan} × ${dB.gan}，同為${ea}`, text: `兩人日主同為${ea}，想法與節奏相近，容易理解彼此，但優缺點也一樣，需要刻意分工。` });
    } else if (SHENG[ea] === eb || SHENG[eb] === ea) {
      const [from, to, fe, te] = SHENG[ea] === eb ? [a, b, ea, eb] : [b, a, eb, ea];
      add({ id: 'gansheng', group: '日柱', label: `日干相生（${fe}生${te}）`, delta: 3, dims: ['默契', '互助'],
        basis: `日干 ${SHENG[ea] === eb ? dA.gan : dB.gan}${fe} 生 ${SHENG[ea] === eb ? dB.gan : dA.gan}${te}`,
        text: `${from}的日主${fe}生${to}的日主${te}，${from}天生自然地滋養、成就${to}；${to}在${from}身邊容易放鬆、被接住。` });
    } else {
      const killer = KE[ea] === eb ? [a, dA.gan, ea, b, dB.gan, eb] : [b, dB.gan, eb, a, dA.gan, ea];
      const chong = GAN_CHONG.some(([x, y]) => pair(dA.gan, dB.gan, x, y));
      add({ id: 'gankei', group: '日柱', label: chong ? `日干相沖（${dA.gan}${dB.gan}沖）` : samePol ? `日干同性相剋（${killer[2]}剋${killer[5]}）` : `日干異性相剋（${killer[2]}剋${killer[5]}）`,
        delta: chong ? -5 : samePol ? -4 : -2, dims: ['默契', '穩定'],
        basis: `日干 ${killer[1]}${killer[2]} 剋 ${killer[4]}${killer[5]}`,
        text: `${killer[0]}的日主${killer[1]}${killer[2]}剋${killer[3]}的日主${killer[4]}${killer[5]}${chong ? '（天干相沖）' : samePol ? '（同性相剋，力道直接）' : '（異性相剋，剋中帶情）'}，${killer[0]}比較容易下指導棋、${killer[3]}比較容易感到被管，溝通需要刻意放軟。` });
    }
  }

  // 日支（夫妻宮）
  const zr = zhiRelations(dA.zhi, dB.zhi, '日支甲', '日支乙');
  const dzBasis = `日支 ${dA.zhi}（${a}）× ${dB.zhi}（${b}）`;
  if (dA.zhi === dB.zhi) {
    const self = ['辰', '午', '酉', '亥'].includes(dA.zhi);
    add({ id: 'zhisame', group: '日柱', label: self ? `夫妻宮同為${dA.zhi}（自刑）` : `夫妻宮同為${dA.zhi}（伏吟）`, delta: self ? -3 : 1, dims: ['親密', '穩定'], basis: dzBasis,
      text: self ? `兩人夫妻宮同為${dA.zhi}，屬自刑：很懂彼此，卻也容易一起卡在同一種情緒盲點，彼此照鏡子時最痛。` : `兩人夫妻宮同為${dA.zhi}（伏吟）：對親密與家的想像相近，容易有「懂我」的感覺，但也容易同時失衡。` });
  }
  if (zr.he) add({ id: 'zhihe', group: '日柱', label: `夫妻宮六合（${zr.he.desc}）`, delta: 8, dims: ['親密', '穩定'], basis: dzBasis, text: `日支${dA.zhi}${dB.zhi}六合：夫妻宮相合，是八字合婚裡最看重的一環，代表相處中自然有黏性，生活習慣與情感需求容易對上，吵完也容易和好。` });
  if (zr.ban) add({ id: 'zhiban', group: '日柱', label: `夫妻宮半合（${zr.ban.desc}）`, delta: 5, dims: ['親密', '穩定'], basis: dzBasis, text: `日支${dA.zhi}${dB.zhi}同屬一個三合局，雖未成局但氣是通的，有共同方向、能一起做事，感情上有「同一國」的感覺。` });
  if (zr.gong) add({ id: 'zhigong', group: '日柱', label: `夫妻宮拱合（${zr.gong.desc}）`, delta: 3, dims: ['親密'], basis: dzBasis, text: `日支${dA.zhi}${dB.zhi}拱合（缺中間那一支），緣分帶著期待，遇到流年補上缺位時感情會特別有進展。` });
  const an = AN_HE.find(([x, y]) => pair(dA.zhi, dB.zhi, x, y));
  if (an) add({ id: 'zhianhe', group: '日柱', label: `夫妻宮暗合（${dA.zhi}${dB.zhi}・${an[2]}）`, delta: 4, dims: ['親密'], basis: dzBasis, text: `日支${dA.zhi}${dB.zhi}藏干暗合（${an[2]}）：不是一眼看得見的緣分，但相處越久越有默契，私下的情感連結強，帶一點「說不清的吸引」。` });
  if (zr.chong) add({ id: 'zhichong', group: '日柱', label: `夫妻宮六沖（${zr.chong.desc}）`, delta: -10, dims: ['親密', '穩定'], basis: dzBasis, text: `日支${dA.zhi}${dB.zhi}相沖：夫妻宮相沖是合婚大忌，相處中常有拉扯，情緒與生活節奏容易同時被牽動；吸引力有時很強、但也容易衝突與分合反覆。` });
  if (zr.xing) add({ id: 'zhixing', group: '日柱', label: `夫妻宮相刑（${zr.xing.desc}）`, delta: -6, dims: ['親密', '穩定'], basis: dzBasis, text: `日支${dA.zhi}${dB.zhi}${zr.xing.desc.includes('自刑') ? '自刑' : '相刑'}：親密相處中的「分寸」較難拿捏，不經意的話或行為容易刺傷對方，傷在細節。` });
  if (zr.hai) add({ id: 'zhihai', group: '日柱', label: `夫妻宮相害（${zr.hai.desc}）`, delta: -6, dims: ['親密', '穩定'], basis: dzBasis, text: `日支${dA.zhi}${dB.zhi}相害：屬暗地裡的不順，表面和氣但有委屈悶著，容易在小事上積怨，兩人需要把話講開。` });
  if (zr.po) add({ id: 'zhipo', group: '日柱', label: `夫妻宮相破（${zr.po.desc}）`, delta: -3, dims: ['穩定'], basis: dzBasis, text: `日支${dA.zhi}${dB.zhi}相破：力道輕，主要是計畫容易被打亂、好事多磨。` });

  // 夫妻宮遇對方其他柱
  let crossD = 0; const crossT: string[] = [];
  for (const [me, other, nm, onm] of [[dA, B.bz.pillars, a, b], [dB, A.bz.pillars, b, a]] as const) {
    other.forEach((p, i) => {
      if (i === 2) return;
      const r = zhiRelations(me.zhi, p.zhi);
      if (r.he) { crossD += 2; crossT.push(`${nm}日支${me.zhi}合${onm}${p.label}${p.zhi}`); }
      if (r.chong) { crossD -= 3; crossT.push(`${nm}日支${me.zhi}沖${onm}${p.label}${p.zhi}`); }
    });
  }
  crossD = clamp(crossD, -5, 5);
  add({ id: 'zhicross', group: '日柱', label: '夫妻宮遇對方其他柱', delta: crossD, dims: ['親密', '穩定'], basis: crossT.join('；'), text: crossD > 0 ? `夫妻宮與對方命局其他柱有合（${crossT.join('、')}），代表對方的家庭、事業或晚輩運也跟你有連動，關係會逐步織進彼此生活。` : `夫妻宮與對方其他柱有沖（${crossT.join('、')}），相處中會被對方的家庭、工作或價值觀牽動，要留意外圍因素帶來的摩擦。` });

  // b. 喜用互補（雙向）
  const hOf = (x: Ctx, y: Ctx) => ELS.reduce((s, e) => s + x.profile[e] * scoreOf(y.ch, e), 0);
  const hA = hOf(A, B), hB = hOf(B, A);
  const topEl = (x: Ctx) => [...ELS].sort((p, q) => x.profile[q] - x.profile[p]);
  for (const [X, Y, h] of [[A, B, hA], [B, A, hB]] as const) {
    const t0 = topEl(X)[0], t1 = topEl(X)[1];
    const dmEl = X.bz.dmElement;
    add({ id: `xiyong-${X === A ? 'ab' : 'ba'}`, group: '喜用', label: `${X.name}的五行${h >= 0 ? '補' : '剋'}到${Y.name}（${h >= 0 ? '喜用互補' : '觸及忌神'}）`, delta: clamp(Math.round(h * 0.7 + 1), -9, 9), dims: ['互助'],
      basis: `${X.name}日主${dmEl}・旺${t0}${t1}；${Y.name}${t0}${gradeOf(Y.ch, t0)}（${sgn(scoreOf(Y.ch, t0))}）、${dmEl}${gradeOf(Y.ch, dmEl)}（${sgn(scoreOf(Y.ch, dmEl))}）`,
      text: h >= 0 ? `${X.name}的日主${dmEl}、偏旺的${t0}${t1}，對${Y.name}來說：${t0}為${gradeOf(Y.ch, t0)}、${dmEl}為${gradeOf(Y.ch, dmEl)}。${X.name}在身邊，等於替${Y.name}補上命局需要的能量，${Y.name}的運勢容易被帶旺。` : `${X.name}的日主${dmEl}、偏旺的${t0}${t1}，對${Y.name}來說：${t0}為${gradeOf(Y.ch, t0)}、${dmEl}為${gradeOf(Y.ch, dmEl)}。${X.name}的氣場正好落在${Y.name}不需要、甚至怕的五行上，相處久了${Y.name}容易覺得被消耗或壓著。` });
  }
  if (hA >= 3 && hB >= 3) add({ id: 'mutual-xi', group: '喜用', label: '互為喜用（互旺）', delta: 4, dims: ['互助', '穩定'], basis: `${a}→${b} ${sgn(Math.round(hA))}、${b}→${a} ${sgn(Math.round(hB))}`, text: '雙方的五行都落在對方的喜用神上，彼此能互相旺運，屬於合婚中最理想的「互補互旺」。' });
  if (hA <= -3 && hB <= -3) add({ id: 'mutual-ji', group: '喜用', label: '互為忌神（互耗）', delta: -4, dims: ['互助', '穩定'], basis: `${a}→${b} ${sgn(Math.round(hA))}、${b}→${a} ${sgn(Math.round(hB))}`, text: '雙方的氣場都落在對方的忌神上，彼此容易互相消耗，要靠後天的相處智慧與環境（居住、作息、事業方向）去緩衝。' });

  // 五行缺漏互補
  for (const [X, Y] of [[A, B], [B, A]] as const) {
    const present = elementsPresent(X.bz);
    const lack = ELS.filter((e) => !present.has(e));
    const filled = lack.filter((e) => Y.share[e] >= 0.18);
    const both = lack.filter((e) => !elementsPresent(Y.bz).has(e));
    if (filled.length) add({ id: `lack-${X === A ? 'ab' : 'ba'}`, group: '五行', label: `${Y.name}補上${X.name}缺的${filled.join('')}`, delta: Math.min(3, filled.length * 2), dims: ['互助'], basis: `${X.name}四干藏干缺${lack.join('')}；${Y.name}${filled.map((e) => `${e}占${pct(Y.share[e])}`).join('、')}`, text: `${X.name}的命局缺${lack.join('、')}，而${Y.name}正好有明顯的${filled.join('、')}，在性格或能力上替${X.name}補位。` });
    if (both.length && X === A) add({ id: 'lack-both', group: '五行', label: `雙方同缺${both.join('')}`, delta: -2, dims: ['互助'], basis: `兩人命局皆缺${both.join('、')}`, text: `兩人命局都缺${both.join('、')}，這塊能力或能量在關係中是共同的空白，遇事時沒有人可以補位，要借助外部的朋友、環境或後天學習。` });
  }

  // c. 寒暖燥濕 + 調候供給
  {
    const tA = A.climate.t, tB = B.climate.t, mA = A.climate.m, mB = B.climate.m;
    let d = 0; const parts: string[] = []; const txt: string[] = [];
    const rule = (v1: number, v2: number, lo: string, hi: string, wTh: number, strong: number, weak: number, label: string) => {
      const [low, high] = v1 < v2 ? [[a, v1], [b, v2]] as const : [[b, v2], [a, v1]] as const;
      if ((low[1] <= -wTh && high[1] >= 0.05) ) { d += strong; parts.push(`${label}互補`); txt.push(`${low[0]}${lo}、${high[0]}${hi}，一冷一熱剛好互相調和`); }
      else if (v1 <= -wTh && v2 <= -wTh) { d -= weak; parts.push(`同${lo}`); txt.push(`兩人都${lo}，缺少人帶動溫度，關係容易冷冷淡淡`); }
      else if (v1 >= wTh && v2 >= wTh) { d -= weak - 1; parts.push(`同${hi}`); txt.push(`兩人都${hi}，一碰就著、能量過剩，容易一起上火`); }
    };
    rule(tA, tB, '偏寒', '偏暖', 0.18, 4, 4, '寒暖');
    // 濕燥：以濕為低端
    {
      const [wet, dry] = mA > mB ? [[a, mA], [b, mB]] as const : [[b, mB], [a, mA]] as const;
      if (wet[1] >= 0.18 && dry[1] <= 0.05) { d += 4; parts.push('燥濕互補'); txt.push(`${wet[0]}命局偏濕、${dry[0]}偏燥，水火互潤`); }
      else if (mA >= 0.18 && mB >= 0.18) { d -= 3; parts.push('同偏濕'); txt.push('兩人都偏濕（水氣重），情緒容易一起低落、拖泥帶水'); }
      else if (mA <= -0.18 && mB <= -0.18) { d -= 3; parts.push('同偏燥'); txt.push('兩人都偏燥（火土重），脾氣容易互相點燃、缺少緩衝'); }
    }
    d = clamp(d, -7, 8);
    add({ id: 'climate', group: '調候', label: `寒暖燥濕：${parts.join('、') || '平'}`, delta: d, dims: ['親密', '穩定'],
      basis: `${a}${climateWord(A.climate)}（寒暖${A.climate.t.toFixed(2)}・燥濕${A.climate.m.toFixed(2)}）；${b}${climateWord(B.climate)}（${B.climate.t.toFixed(2)}・${B.climate.m.toFixed(2)}）`, text: txt.join('；') + '。' });
    for (const [X, Y] of [[A, B], [B, A]] as const) {
      const needs = X.ch.tiaohouGan.map((g) => STEM_ELEMENT[g]);
      const dEl = Y.bz.dmElement, zEl = BRANCH_ELEMENT[Y.bz.pillars[2].zhi];
      let d = 0; const supply: string[] = []; let viaDm = false, viaZhi = false;
      needs.forEach((e, i) => { const w = i === 0 ? 1.5 : 0.5; if (dEl === e) { d += w; supply.push(e); viaDm = true; } if (zEl === e) { d += w; supply.push(e); viaZhi = true; } });
      d = Math.min(Math.round(d), 3);
      if (d > 0) add({ id: `tiao-${X === A ? 'ab' : 'ba'}`, group: '調候', label: `${Y.name}補${X.name}的調候（${[...new Set(supply)].join('')}）`, delta: d, dims: ['互助', '親密'], basis: `${X.name}調候用神 ${X.ch.tiaohouGan.join('')}（${[...new Set(needs)].join('')}）；${Y.name}日主${Y.bz.dayMaster}${dEl}、日支${Y.bz.pillars[2].zhi}${zEl}`, text: `《窮通寶鑑》看${X.name}${X.bz.dayMaster}日生於${X.bz.monthBranch}月，最需要${X.ch.tiaohouGan.join('、')}（${[...new Set(needs)].join('')}）來調節；${Y.name}的${viaDm && viaZhi ? '日主與日支都' : viaDm ? '日主' : '日支'}帶${[...new Set(supply)].join('、')}，在身邊就像替${X.name}把命局調到舒服的溫度。` });
    }
  }

  // d. 年柱／月柱
  {
    const yA = A.bz.pillars[0], yB = B.bz.pillars[0];
    const r = zhiRelations(yA.zhi, yB.zhi);
    const sc = r.he ? 3 : r.ban ? 2 : r.gong ? 1 : 0;
    const neg = (r.chong ? -4 : 0) + (r.xing ? -3 : 0) + (r.hai ? -3 : 0) + (r.po ? -1 : 0);
    const d = sc + neg;
    const kinds = [r.he && '六合', r.ban && '半合', r.gong && '拱合', r.chong && '六沖', r.xing && '刑', r.hai && '害', r.po && '破'].filter(Boolean).join('、');
    const nyA = yA.nayin.slice(-1), nyB = yB.nayin.slice(-1);
    let ny = 0, nyT = '';
    if (SHENG[nyA] === nyB || SHENG[nyB] === nyA) { ny = 1; nyT = `；年柱納音${yA.nayin}與${yB.nayin}相生`; }
    else if (KE[nyA] === nyB || KE[nyB] === nyA) { ny = -1; nyT = `；年柱納音${yA.nayin}與${yB.nayin}相剋`; }
    add({ id: 'year', group: '年月', label: `年柱（家庭背景）${kinds ? '：' + kinds : ny ? (ny > 0 ? '納音相生' : '納音相剋') : ''}`, delta: d + ny, dims: ['穩定'], basis: `年柱 ${yA.gz}（${yA.nayin}）× ${yB.gz}（${yB.nayin}）${kinds ? '；年支' + yA.zhi + yB.zhi + kinds : ''}`,
      text: `年柱代表家庭背景與成長環境。${kinds ? `年支${yA.zhi}${yB.zhi}${kinds}，${d > 0 ? '兩家的氣質與觀念比較接得上，家人相處也容易融洽' : '兩人成長環境與家庭觀念差異大，過年過節、雙方家人的相處要多費心'}` : '年支沒有明顯的合沖，家庭背景互不干擾'}${nyT}。` });
    const mA = A.bz.pillars[1], mB = B.bz.pillars[1];
    const rm = zhiRelations(mA.zhi, mB.zhi);
    const msc = (rm.he ? 4 : 0) + (rm.ban ? 3 : 0) + (rm.gong ? 1 : 0) + (rm.chong ? -6 : 0) + (rm.xing ? -3 : 0) + (rm.hai ? -3 : 0) + (rm.po ? -1 : 0);
    const mgh = GAN_HE.find(([x, y]) => pair(mA.gan, mB.gan, x, y));
    const mk = [rm.he && '六合', rm.ban && '半合', rm.gong && '拱合', rm.chong && '六沖', rm.xing && '刑', rm.hai && '害', rm.po && '破'].filter(Boolean).join('、');
    add({ id: 'month', group: '年月', label: `月柱（價值觀與事業）${mk ? '：' + mk : ''}${mgh ? '・月干合' : ''}`, delta: msc + (mgh ? 2 : 0), dims: ['默契', '穩定'], basis: `月柱 ${mA.gz} × ${mB.gz}${mk ? '；月支' + mA.zhi + mB.zhi + mk : ''}${mgh ? '；月干' + mA.gan + mB.gan + '合' : ''}`,
      text: `月柱是命局提綱，代表價值觀、工作與生活節奏。${mk ? `月支${mA.zhi}${mB.zhi}${mk}，${msc > 0 ? '價值觀與人生步調容易同頻' : '對事業、金錢與生活節奏的看法容易擦撞'}` : '月支沒有明顯的合沖'}${mgh ? `；月干${mA.gan}${mB.gan}相合，興趣與做事風格有交集` : ''}。` });
  }

  // e. 十神互動
  const gAB = tenGod(A.bz.dayMaster, B.bz.dayMaster), gBA = tenGod(B.bz.dayMaster, A.bz.dayMaster);
  for (const [X, Y, g] of [[A, B, gAB], [B, A, gBA]] as const) {
    const sp = spouseStar(X, Y, g);
    const d = clamp(GOD_GENERIC[g] + sp, -4, 6);
    add({ id: `god-${X === A ? 'ab' : 'ba'}`, group: '十神', label: `${X.name}眼中的${Y.name}是「${g}」${sp ? (X.bz.gender === '男' ? '（妻星）' : '（夫星）') : ''}`, delta: d, dims: sp ? ['默契', '親密'] : ['默契'],
      basis: `${X.name}日主${X.bz.dayMaster}看${Y.bz.dayMaster}為${g}`, text: `${Y.name}的日主${Y.bz.dayMaster}對${X.name}（${X.bz.dayMaster}）來說是「${g}」：${X.name}會${ROLE_TEXT[g]}。${sp ? (X.bz.gender === '男' ? `傳統上男命以財為妻星，${g}落在對方身上是很好的配偶緣分。` : `傳統上女命以官殺為夫星，${g}落在對方身上是很好的配偶緣分。`) : ''}` });
  }

  // f. 神煞
  const hasZ = (zhis: string, list: string[]) => list.filter((z) => zhis.includes(z));
  for (const [X, Y] of [[A, B], [B, A]] as const) {
    const ys = [Y.bz.pillars[2].zhi, Y.bz.pillars[0].zhi];
    const tianyi = TIANYI[X.bz.dayMaster];
    const hitDay = tianyi.includes(Y.bz.pillars[2].zhi), hitYear = !hitDay && tianyi.includes(Y.bz.pillars[0].zhi);
    if (hitDay || hitYear) add({ id: `guiren-${X === A ? 'ab' : 'ba'}`, group: '神煞', label: `${Y.name}是${X.name}的天乙貴人`, delta: hitDay ? 2 : 1, dims: ['互助'], basis: `${X.name}日干${X.bz.dayMaster}天乙貴人在${tianyi}；${Y.name}${hitDay ? '日支' + Y.bz.pillars[2].zhi : '年支' + Y.bz.pillars[0].zhi}`, text: `${Y.name}的${hitDay ? '日支（夫妻宮）' : '年支'}${hitDay ? Y.bz.pillars[2].zhi : Y.bz.pillars[0].zhi}正是${X.name}的天乙貴人：${X.name}遇到難題時，${Y.name}容易成為伸出援手、關鍵時刻幫得上忙的人。` });
    const hl = HONGLUAN[X.bz.pillars[0].zhi], tx = TIANXI[X.bz.pillars[0].zhi];
    if (Y.bz.pillars[2].zhi === hl || Y.bz.pillars[2].zhi === tx) add({ id: `hong-${X === A ? 'ab' : 'ba'}`, group: '神煞', label: `${Y.name}觸動${X.name}的${Y.bz.pillars[2].zhi === hl ? '紅鸞' : '天喜'}`, delta: 2, dims: ['親密'], basis: `${X.name}年支${X.bz.pillars[0].zhi}→紅鸞${hl}、天喜${tx}；${Y.name}日支${Y.bz.pillars[2].zhi}／年支${Y.bz.pillars[0].zhi}`, text: `${Y.name}夫妻宮的${Y.bz.pillars[2].zhi}正是${X.name}的${Y.bz.pillars[2].zhi === hl ? '紅鸞' : '天喜'}星，主姻緣、喜事，${X.name}遇到${Y.name}時容易動心、談婚論嫁的氣氛比較自然。` });
    const th = TAOHUA[X.bz.pillars[0].zhi] === Y.bz.pillars[2].zhi || TAOHUA[X.bz.pillars[2].zhi] === Y.bz.pillars[2].zhi;
    if (th) add({ id: `taohua-${X === A ? 'ab' : 'ba'}`, group: '神煞', label: `${Y.name}坐${X.name}的桃花位`, delta: 2, dims: ['親密'], basis: `${X.name}桃花在${TAOHUA[X.bz.pillars[2].zhi]}／${TAOHUA[X.bz.pillars[0].zhi]}；${Y.name}日支${Y.bz.pillars[2].zhi}`, text: `${Y.name}的日支${Y.bz.pillars[2].zhi}正落在${X.name}的桃花位，${Y.name}對${X.name}有天然的異性（或情感）吸引力，眼神與氣場都容易讓${X.name}留意。` });
    const [gu, gua] = GUCHEN[X.bz.pillars[0].zhi];
    if (Y.bz.pillars[2].zhi === gu || Y.bz.pillars[2].zhi === gua) add({ id: `gu-${X === A ? 'ab' : 'ba'}`, group: '神煞', label: `${Y.name}的夫妻宮坐${X.name}的${Y.bz.pillars[2].zhi === gu ? '孤辰' : '寡宿'}`, delta: -2, dims: ['親密', '穩定'], basis: `${X.name}年支${X.bz.pillars[0].zhi}→孤辰${gu}、寡宿${gua}；${Y.name}日支${Y.bz.pillars[2].zhi}`, text: `${Y.name}的夫妻宮落在${X.name}的${Y.bz.pillars[2].zhi === gu ? '孤辰' : '寡宿'}上，感情裡容易出現「明明在一起卻覺得孤單」的時刻，需要刻意經營陪伴感。` });
    void hasZ; void LU;
  }

  // g. 近十年運勢同步
  const years: YearPair[] = [];
  const evalRow = (X: Ctx, y: number) => {
    const run = runForYear(X.bz, y);
    const gz = liunianList(y, 1, X.bz.birthYear)[0].gz;
    return { gz, score: evaluateYear(run.gz[0], run.gz[1], gz[0], gz[1], X.ch).吉凶分 };
  };
  for (let y = nowYear; y < nowYear + 10; y++) {
    const ea = evalRow(A, y), eb = evalRow(B, y);
    const tag: YearPair['tag'] = ea.score >= 60 && eb.score >= 60 ? '雙高' : ea.score < 50 && eb.score < 50 ? '雙低' : Math.abs(ea.score - eb.score) >= 15 ? '一高一低' : '同行';
    years.push({ year: y, gzA: ea.gz, gzB: eb.gz, a: ea.score, b: eb.score, tag });
  }
  const nHi = years.filter((y) => y.tag === '雙高').length, nLo = years.filter((y) => y.tag === '雙低').length, nMix = years.filter((y) => y.tag === '一高一低').length;
  const avgA = years.reduce((s, y) => s + y.a, 0) / years.length, avgB = years.reduce((s, y) => s + y.b, 0) / years.length;
  let yd = 0;
  if (nHi >= 3) yd += 2;
  if (nLo >= 3) yd -= 4; else if (nLo === 2) yd -= 1;
    yd = clamp(yd, -5, 5);
  const best = years.filter((y) => y.tag === '雙高').map((y) => y.year), worst = years.filter((y) => y.tag === '雙低').map((y) => y.year);
  const yearsText = `未來十年（${nowYear}–${nowYear + 9}）：${a}平均 ${avgA.toFixed(1)} 分、${b}平均 ${avgB.toFixed(1)} 分；雙方同時順遂的年份${best.length ? '有 ' + best.join('、') : '沒有'}，同時低潮的年份${worst.length ? '有 ' + worst.join('、') : '沒有'}，一高一低（可互相扶持）的年份有 ${nMix} 年。${nLo >= 3 ? '雙低年偏多，低潮期彼此都自顧不暇，更需要事先準備緩衝金與情緒出口。' : nMix >= 4 ? '高低錯開的年份多，其中一人起伏時另一人通常有餘力撐住，是互補型的運勢節奏。' : nHi >= 3 ? '同時走旺的年份不少，適合把結婚、買房、創業等大事放在這些年份。' : '運勢起伏大致錯開，沒有特別集中的好壞年。'}`;
  add({ id: 'years', group: '運勢', label: `近十年運勢同步度${nLo >= 3 ? '（雙低年偏多）' : nHi >= 3 ? '（共振旺年多）' : nMix >= 4 ? '（高低互補）' : ''}`, delta: yd, dims: ['穩定', '互助'], basis: `雙高 ${nHi} 年・雙低 ${nLo} 年・一高一低 ${nMix} 年（流年評分沿用八字報告同一套公式）`, text: yearsText });
  return { factors: F, years, yearsText, hA, hB };
}

// ───────────── 文字區塊 ─────────────
const grade = (s: number): { g: string; note: string } =>
  s >= 86 ? { g: '天作之合', note: '緣分與互補度都很高，只要日常好好經營，是八字合婚中少見的好組合。' }
    : s >= 76 ? { g: '佳偶良緣', note: '整體契合，有明顯的加分結構，小地方磨合即可。' }
      : s >= 66 ? { g: '互補相伴', note: '有互補也有差異，合得來的地方足以撐起關係，缺點可以靠溝通補強。' }
        : s >= 56 ? { g: '磨合成長', note: '加分與扣分各半，感情需要時間磨合，彼此願意調整就能走得穩。' }
          : s >= 46 ? { g: '需要經營', note: '先天結構阻力較多，需要刻意的溝通、分工與界線才走得長久。' }
            : { g: '挑戰較大', note: '命局上的衝突點偏多，建議充分了解彼此差異，用理性與耐心處理，不必被分數框住。' };

function dimsOf(factors: SynFactor[]): Record<Dim, number> {
  const out = {} as Record<Dim, number>;
  for (const d of DIMS) out[d] = clamp(Math.round(64 + 2 * factors.filter((f) => f.dims.includes(d)).reduce((s, f) => s + f.delta, 0)), 25, 98);
  return out;
}

function sideOf(X: Ctx): Side {
  const bz = X.bz;
  return { name: X.name, gender: bz.gender, dayMaster: bz.dayMaster, dmElement: bz.dmElement, verdict: bz.strength.verdict,
    pillars: bz.pillars.map((p, i) => ({ label: p.label, gz: p.gz, gan: p.gan, zhi: p.zhi, god: i === 2 ? '日主' : p.ganGod })),
    favorable: bz.yongshen.favorable, unfavorable: bz.yongshen.unfavorable,
    yongText: X.ch.derivation.map((d) => `${d.el}${d.grade}`).join('・'), climate: climateWord(X.climate) };
}

function helpReport(X: Ctx, Y: Ctx, h: number): HelpReport {
  const roleGod = tenGod(Y.bz.dayMaster, X.bz.dayMaster);
  const areas: HelpArea[] = AREAS.map(({ area, group, word }) => {
    const el = elementOfGroup(Y.bz.dayMaster, group);
    const v = X.profile[el] * scoreOf(Y.ch, el);
    const gr = gradeOf(Y.ch, el);
    const level: HelpArea['level'] = v >= 2.5 ? '助力' : v <= -2.5 ? '注意' : '平';
    const base = `${Y.name}的${area}看${word}＝${el}（${gr}）；${X.name}的能量有 ${pct(X.share[el])} 是${el}${X.bz.dmElement === el ? '，日主本身就是' + el : ''}`;
    const tail = level === '助力' ? `→ ${X.name}能在${area}上實質幫到${Y.name}。` : level === '注意' ? `→ 在${area}上，${X.name}的氣場偏向${Y.name}不需要的方向，${X.name}給的建議或安排未必適合${Y.name}。` : `→ 這一塊影響不大，各自發揮即可。`;
    return { area, level, text: `${base}${tail}` };
  });
  const stars: string[] = [];
  const tianyi = TIANYI[Y.bz.dayMaster];
  if (tianyi.includes(X.bz.pillars[2].zhi)) stars.push(`${X.name}的日支${X.bz.pillars[2].zhi}是${Y.name}的天乙貴人，遇事時是能出手相助的人。`);
  else if (tianyi.includes(X.bz.pillars[0].zhi)) stars.push(`${X.name}的年支${X.bz.pillars[0].zhi}是${Y.name}的天乙貴人，在人脈與長輩緣上能帶來助力。`);
  if (LU[Y.bz.dayMaster] === X.bz.pillars[2].zhi) stars.push(`${X.name}的日支${X.bz.pillars[2].zhi}是${Y.name}日干${Y.bz.dayMaster}的祿神，對${Y.name}的生計與身體根基有支撐。`);
  const costs: string[] = [];
  if (roleGod === '食神' || roleGod === '傷官') costs.push(`${X.name}是${Y.name}的${roleGod}，也就是${Y.name}在關係中付出較多，容易覺得「我給得比較多」，需要${X.name}主動回饋。`);
  if (roleGod === '七殺' || roleGod === '正官') costs.push(`${X.name}是${Y.name}的${roleGod}，${Y.name}會感到被管、被要求，壓力大時要有自己的喘息空間。`);
  if (roleGod === '劫財') costs.push(`${X.name}是${Y.name}的劫財，金錢與資源要事先分清楚，避免互相分走。`);
  const top = [...ELS].sort((p, q) => X.profile[q] - X.profile[p])[0];
  if (scoreOf(Y.ch, top) <= -10) costs.push(`${X.name}最旺的${top}是${Y.name}的${gradeOf(Y.ch, top)}，${X.name}情緒或強勢時，${Y.name}會特別吃力。`);
  if (!costs.length) costs.push(h < 0 ? `${X.name}的整體氣場對${Y.name}偏消耗，相處要留足獨處與休息時間。` : `${X.name}對${Y.name}沒有明顯的消耗點，仍要避免用「為你好」去替對方做決定。`);
  const level: HelpReport['level'] = h >= 6 ? '大有助益' : h >= 2.5 ? '有助益' : h > -2.5 ? '互不相干' : h > -6 ? '略有消耗' : '消耗較大';
  return { from: X.name, to: Y.name, score: Math.round(h * 10) / 10, level, roleGod,
    headline: `${ROLE_HELP[roleGod].split('對方').join(X.name).split('你的').join(Y.name + '的').split('你').join(Y.name)}。整體對${Y.name}的喜忌加權為 ${sgn(Math.round(h * 10) / 10)}（${level}）。`,
    areas, stars, costs };
}

function modesOf(A: Ctx, B: Ctx, gAB: string, gBA: string, f: SynFactor[]): Para[] {
  const a = A.name, b = B.name, sa = STEM_STYLE[A.bz.dayMaster], sb = STEM_STYLE[B.bz.dayMaster];
  const out: Para[] = [];
  out.push({ h: '彼此眼中的角色', t: `${a}看${b}：${b}是${a}的「${gAB}」——${a}會${ROLE_TEXT[gAB]}。\n${b}看${a}：${a}是${b}的「${gBA}」——${b}會${ROLE_TEXT[gBA]}。` });
  const lead = (gAB: string) => (['正財', '偏財'].includes(gAB) ? 'A' : ['正官', '七殺'].includes(gAB) ? 'B' : gAB === '劫財' || gAB === '比肩' ? '=' : ['食神', '傷官'].includes(gAB) ? 'A給' : 'B給');
  const l = lead(gAB);
  const strA = A.bz.strength.ratio, strB = B.bz.strength.ratio;
  let who = '';
  if (l === 'A') who = `${a}日主${A.bz.dayMaster}剋${b}日主${B.bz.dayMaster}（${a}是「財」的位置），${a}在互動中比較容易掌握節奏、拿主意，${b}偏向配合；`;
  else if (l === 'B') who = `${b}日主${B.bz.dayMaster}剋${a}日主${A.bz.dayMaster}（${b}在${a}眼中是「官殺」），${b}在互動中比較有主導力，${a}較常調整自己；`;
  else if (l === 'A給') who = `${a}日主${A.bz.dayMaster}生${b}日主${B.bz.dayMaster}，${a}是付出、照顧的一方，${b}是被接住的一方；`;
  else if (l === 'B給') who = `${b}日主${B.bz.dayMaster}生${a}日主${A.bz.dayMaster}，${b}是付出、照顧的一方，${a}是被接住的一方；`;
  else who = `兩人日主${A.bz.dayMaster}${B.bz.dayMaster}同屬${A.bz.dmElement}，地位對等，誰主導要看事情的性質；`;
  const strongWho = strA - strB >= 0.08 ? `另外${a}（${A.bz.strength.verdict}）比${b}（${B.bz.strength.verdict}）更有主見、更不容易被說服` : strB - strA >= 0.08 ? `另外${b}（${B.bz.strength.verdict}）比${a}（${A.bz.strength.verdict}）更有主見、更不容易被說服` : `兩人強弱接近（${a}${A.bz.strength.verdict}、${b}${B.bz.strength.verdict}），不會有一方明顯壓過另一方`;
  out.push({ h: '誰主導、誰包容', t: `${who}${strongWho}。` });
  const he = f.find((x) => x.id === 'ganhe');
  out.push({ h: '溝通節奏', t: `${a}的日主${A.bz.dayMaster}像${sa.img}，${sa.trait}，說話${sa.talk}；${b}的日主${B.bz.dayMaster}像${sb.img}，${sb.trait}，說話${sb.talk}。${he ? `你們日干相合，所以即使風格不同，對方一個眼神就能懂，吵架也不容易隔夜。` : `兩人的溝通風格${A.bz.dmElement === B.bz.dmElement ? '很像，容易共鳴也容易互相放大缺點' : '不同，需要先翻譯對方的語氣：同一句話，在對方耳中的重量可能不一樣'}。`}` });
  const ganF = f.find((x) => x.id.startsWith('gan'));
  out.push({ h: '日干關係（人與人的化學反應）', t: ganF ? ganF.text : `${a}日主${A.bz.dayMaster}、${b}日主${B.bz.dayMaster}同屬${A.bz.dmElement}，只是陰陽不同：想法與節奏相近，彼此像鏡子，優點會互相映照，缺點也會被放大，需要刻意分工。` });
  const month = f.find((x) => x.id === 'month');
  out.push({ h: '價值觀與生活步調（月柱）', t: `${a}月柱${A.bz.pillars[1].gz}、${b}月柱${B.bz.pillars[1].gz}。${month ? month.text : ''}` });
  const roleOf = (X: Ctx) => {
    const g = X.groupShare;
    const out_ = g['食傷'] + g['財'], in_ = g['印'], ctrl = g['官殺'] + g['比劫'];
    return out_ >= in_ && out_ >= ctrl ? '對外行動型（食傷、財偏重，擅長交際、賺取與執行）' : in_ >= ctrl ? '後勤規劃型（印星偏重，擅長思考、照顧情緒與家務節奏）' : '責任主見型（官殺、比劫偏重，擅長扛責任、做決定與守原則）';
  };
  const rA = roleOf(A), rB = roleOf(B);
  out.push({ h: '日常分工', t: `${a}的命局是${rA}；${b}是${rB}。${rA.slice(0, 4) === rB.slice(0, 4) ? '兩人類型相同，容易搶同一個位置或同時缺同一塊，建議用「輪流負責、事先分配」的方式，避免每件事都要談判。' : '兩人類型不同，天然就能分工：一個擅長衝前面、一個擅長顧後面，只要把「誰負責什麼」講清楚，就會很順。'}` });
  const tips = [`${a}要記得：${b}${sb.flaw.split('、')[0]}時不是針對你，給對方一點時間。`, `${b}要記得：${a}${sa.flaw.split('、')[0]}時不是故意的，直接說出需求比暗示更有效。`];
  out.push({ h: '相處建議', t: tips.join('\n') });
  return out;
}

function intimacyOf(A: Ctx, B: Ctx, f: SynFactor[]): Para[] {
  const a = A.name, b = B.name, out: Para[] = [];
  const dzF = f.filter((x) => x.group === '日柱' && x.id.startsWith('zhi') && x.id !== 'zhicross');
  const dzTxt = dzF.length ? dzF.map((x) => x.text).join('\n') : `日支${A.bz.pillars[2].zhi}與${B.bz.pillars[2].zhi}沒有明顯的合沖刑害，親密關係不靠先天的強烈磁場，而是靠日常相處慢慢加溫——屬於「細水長流」型，好處是穩定，缺點是需要主動創造新鮮感。`;
  out.push({ h: '夫妻宮（日支）：身體吸引力與親密基調', t: dzTxt });
  const climate = f.find((x) => x.id === 'climate');
  const tA = A.climate.t, tB = B.climate.t;
  out.push({ h: '寒暖燥濕：熱度與節奏', t: `${a}${climateWord(A.climate)}、${b}${climateWord(B.climate)}。${climate && climate.delta > 0 ? climate.text + ' 在親密中是「水火既濟」：一方的熱度能暖到另一方，一方的柔軟能安撫另一方，身心都比較容易放鬆。' : climate && climate.delta < 0 ? climate.text + ' 親密時容易出現熱度不足或過猛、節奏同步不起來的情況，需要刻意放慢、多一點前戲式的情感鋪陳。' : '兩人的熱度與濕度大致落在相近的區間，親密節奏不會太偏，可以順著彼此的步調自然進行。'}${Math.abs(tA - tB) >= 0.3 ? ` ${tA > tB ? a : b}明顯比對方熱，常是主動、也容易嫌對方慢；${tA > tB ? b : a}需要更多的暖身時間與安全感。` : ''}` });
  const eA = A.groupShare['食傷'], eB = B.groupShare['食傷'];
  const stA = A.share['火'] + A.share['水'], stB = B.share['火'] + B.share['水'];
  out.push({ h: '食傷、水火能量：表達與投入度', t: `${a}命局食傷占 ${pct(eA)}、水火合計 ${pct(stA)}；${b}食傷占 ${pct(eB)}、水火合計 ${pct(stB)}。食傷是「表達、享受、感官」的能量，水火則是情感與熱情的來源。${eA >= 0.28 ? `${a}的感官與表達欲強，喜歡用肢體與語言傳達感情；` : `${a}偏內斂，更習慣用行動而非言語表達；`}${eB >= 0.28 ? `${b}的感官與表達欲強，願意直接說出想要什麼。` : `${b}偏內斂，需要對方先創造安全的氛圍才會敞開。`}${(eA >= 0.28) !== (eB >= 0.28) ? ' 一個外放、一個內斂，節奏上容易有「一個想靠近、一個想慢慢來」的落差，彼此多問一句「你現在想要什麼」就能解決大半。' : ''}` });
  const yA = yinyang(A.bz.dayMaster), yB = yinyang(B.bz.dayMaster);
  const taoF = f.filter((x) => x.id.startsWith('taohua') || x.id.startsWith('hong'));
  out.push({ h: '日主剛柔與桃花', t: `${a}日主${A.bz.dayMaster}屬${yA}（${yA === '陽' ? '偏主動、剛' : '偏被動、柔'}），${b}日主${B.bz.dayMaster}屬${yB}（${yB === '陽' ? '偏主動、剛' : '偏被動、柔'}）。${yA === yB ? (yA === '陽' ? '兩人都偏主動，誰帶節奏需要默契，否則容易變成較勁。' : '兩人都偏柔和被動，容易互相等對方先開口，氣氛要有人先邁出一步。') : '一剛一柔，自然形成主動與接納的搭配，節奏比較順。'}${taoF.length ? ' ' + taoF.map((x) => x.text).join(' ') : ''}` });
  const needOf = (X: Ctx) => { const g = X.groupShare; const arr: [string, number][] = [['被關心與被理解（印星）', g['印']], ['用行動與言語表達愛（食傷）', g['食傷']], ['務實的照顧與安全感（財星）', g['財']], ['承諾、責任與被認真看待（官殺）', g['官殺']], ['平等與自己的空間（比劫）', g['比劫']]]; arr.sort((p, q) => q[1] - p[1]); return arr[0][0]; };
  out.push({ h: '情感需求差異', t: `${a}最深的情感需求是「${needOf(A)}」；${b}最深的情感需求是「${needOf(B)}」。${needOf(A) === needOf(B) ? '需求相同，彼此給得出對方要的東西，只要避免雙方都在「等對方給」。' : '需求不同，各自以為的「對你好」未必是對方要的，建議直接問：你現在最需要我做什麼？'}` });
  const warm = (climate?.delta ?? 0) > 0;
  const tipsList = [
    `${a}的日主${A.bz.dayMaster}（${STEM_STYLE[A.bz.dayMaster].img}）適合：${tA <= -0.1 ? '多一點暖色調的環境、肢體接觸與熱食，讓身心放鬆' : tA >= 0.1 ? '在親密前先放慢、降溫，用輕柔的互動讓對方跟上' : '保持自然，隨對方的節奏微調'}。`,
    `${b}的日主${B.bz.dayMaster}（${STEM_STYLE[B.bz.dayMaster].img}）適合：${tB <= -0.1 ? '多一點暖色調的環境、肢體接觸與熱食，讓身心放鬆' : tB >= 0.1 ? '在親密前先放慢、降溫，用輕柔的互動讓對方跟上' : '保持自然，隨對方的節奏微調'}。`,
    warm ? '你們的命局本來就有互補的溫度，只要固定留「兩人專屬時間」，關係會越走越緊密。' : '固定每週安排無手機的兩人時間，把關係的溫度放進行事曆，而不是等「有感覺」才靠近。',
  ];
  out.push({ h: '增溫建議', t: tipsList.join('\n') });
  return out;
}

function quarrelsOf(A: Ctx, B: Ctx, f: SynFactor[], hA: number, hB: number, years: YearPair[]): Quarrel[] {
  const Q: Quarrel[] = [];
  const a = A.name, b = B.name;
  const fx = (id: string) => f.find((x) => x.id === id);
  const dA = A.bz.pillars[2], dB = B.bz.pillars[2];
  const zr = zhiRelations(dA.zhi, dB.zhi);
  const rel = zr.chong ? '六沖' : zr.xing ? '相刑' : zr.hai ? '相害' : zr.po ? '相破' : '';
  if (rel) Q.push({ title: `夫妻宮${dA.zhi}${dB.zhi}${rel}：情緒與日常節奏對撞`, weight: rel === '六沖' ? 9 : rel === '相刑' ? 7 : rel === '相害' ? 6 : 3, why: `日支${dA.zhi}（${a}）與${dB.zhi}（${b}）${rel}，夫妻宮被牽動。`, scene: rel === '六沖' ? '平常沒事，一點小火花就突然升級成大吵，吵完又覺得捨不得，來回拉扯' : rel === '相刑' ? '話不投機時，一句不經意的話戳到對方痛處，事後才發現「我不是這個意思」' : '表面平靜，但積壓的委屈在某個小事上一次釋放', fix: '約定吵架規則：不翻舊帳、不說「你每次都…」、超過 30 分鐘就暫停；同住的話保留各自的獨立空間' });
  const mrel = zhiRelations(A.bz.pillars[1].zhi, B.bz.pillars[1].zhi);
  if (mrel.chong) Q.push({ title: `月柱${A.bz.pillars[1].zhi}${B.bz.pillars[1].zhi}相沖：價值觀與金錢、工作節奏`, weight: 7, why: `月支${A.bz.pillars[1].zhi}（${a}）與${B.bz.pillars[1].zhi}（${b}）相沖，月令提綱對沖，生活步調與事業觀不同。`, scene: '談到花錢方式、工作與家庭的比重、週末怎麼過時，兩人各有一套「理所當然」，互相覺得對方不顧大局', fix: '把金錢與時間做成一張共同表格：固定開銷共同分擔、各自保留自由額度；每季對一次目標' });
  const gk = fx('gankei');
  if (gk && gk.delta <= -4) Q.push({ title: '日主相剋：一方想管、一方不想被管', weight: 6, why: gk.basis, scene: '被剋的一方感到「你又在命令我」，剋的一方覺得「我是為你好」，雙方都覺得委屈', fix: '把「要求」改成「請求」，並給對方選擇權；被管的一方有意見時，當場說，不要累積' });
  // 十神戰
  for (const [X, Y] of [[A, B], [B, A]] as const) {
    const g = tenGod(X.bz.dayMaster, Y.bz.dayMaster);
    const gans = X.bz.pillars.filter((_, i) => i !== 2).map((p) => p.ganGod);
    if (gans.includes('傷官') && g === '正官') Q.push({ title: `傷官見官：${X.name}容易挑剔、頂撞${Y.name}`, weight: 8, why: `${X.name}命局天干透傷官，而${Y.name}的日主${Y.bz.dayMaster}正好是${X.name}的正官。`, scene: `${X.name}在${Y.name}面前特別愛反駁、糾正，語氣帶刺，${Y.name}會覺得被否定、被看輕`, fix: `${X.name}提出不同意見前先肯定一句；${Y.name}則把「規矩」說成「我的感受」，少用權威口吻` });
    if (gans.includes('正官') && gans.includes('七殺') && (g === '正官' || g === '七殺')) Q.push({ title: `官殺混雜：${X.name}承受多頭壓力`, weight: 6, why: `${X.name}命局天干正官、七殺並見，${Y.name}又是${X.name}的${g}，再添一層管束。`, scene: `${X.name}同時在工作、家庭與感情上被要求，累積的壓力在${Y.name}面前最容易爆發`, fix: `${Y.name}盡量不要再增加要求，只給情緒上的支持；${X.name}把壓力清單攤開，一起排優先順序` });
    if ((g === '比肩' || g === '劫財') && X.groupShare['財'] >= 0.2) Q.push({ title: `比劫爭奪：${X.name}與${Y.name}在金錢與主導權上較勁`, weight: g === '劫財' ? 6 : 4, why: `${Y.name}是${X.name}的${g}，而${X.name}命局財星佔 ${pct(X.groupShare['財'])}，財被比劫分走。`, scene: '共同開銷、紅包人情、誰出錢誰說了算這類事情，容易變成面子與公平的拉鋸', fix: '早早談好財務制度：共同帳戶＋各自零用金，大額支出需雙方簽可；不要用金錢證明誰更愛誰' });
    if (['正印', '偏印'].includes(g) && X.groupShare['印'] >= 0.3) Q.push({ title: `印星過旺：${X.name}被過度照顧或被管得太細`, weight: 5, why: `${Y.name}是${X.name}的${g}，而${X.name}命局印星佔 ${pct(X.groupShare['印'])}，已經偏旺。`, scene: `${Y.name}的關心對${X.name}來說變成「嘮叨」與「控制」，${X.name}會想反抗又心虛`, fix: `${Y.name}把關心改成問句；${X.name}主動說明「我已經在處理」，用行動回應而不是沉默` });
    if (g === '傷官' && !(gans.includes('傷官') && Y.bz.dayMaster)) Q.push({ title: `${X.name}看${Y.name}是傷官：愛之深責之切`, weight: 4, why: `${Y.name}的日主${Y.bz.dayMaster}是${X.name}的傷官。`, scene: `${X.name}忍不住對${Y.name}的小缺點碎念，${Y.name}則覺得被審判`, fix: `${X.name}把糾正放到「事後單獨談」，不要在公開場合或情緒高點講；每一句批評配一句具體的認可` });
    if (g === '七殺') Q.push({ title: `${Y.name}對${X.name}有壓迫感（七殺）`, weight: 4, why: `${Y.name}的日主${Y.bz.dayMaster}是${X.name}的七殺。`, scene: `${Y.name}一認真或一嚴肅，${X.name}就緊張、沉默，之後悄悄累積不滿`, fix: `${Y.name}先講情緒再講要求；${X.name}把「我感到壓力」說出口，而不是用拖延或迴避應對` });
  }
  // 五行偏頗
  for (const [X, Y, h] of [[A, B, hA], [B, A, hB]] as const) {
    if (h <= -3) {
      const top = [...ELS].sort((p, q) => X.profile[q] - X.profile[p])[0];
      const is = ELEM_ISSUE[top];
      Q.push({ title: `${X.name}偏旺的${top}落在${Y.name}的忌神：${is.trait.split('、')[0]}被放大`, weight: clamp(Math.round(-h * 0.9) + 3, 4, 8), why: `${X.name}最旺${top}，${Y.name}的${top}為${gradeOf(Y.ch, top)}（${sgn(scoreOf(Y.ch, top))}）。`, scene: `${X.name}的${top}氣一發作（${is.trait}），${Y.name}承受的壓力比一般人更重。具體像是：${is.scene}`, fix: is.fix });
    }
  }
  const cl = fx('climate');
  if (cl && cl.delta < 0) Q.push({ title: '寒暖燥濕偏同一端：情緒一起升溫或一起降溫', weight: 4, why: cl.basis, scene: cl.text, fix: '有意識地安排「中和」的活動：偏火的人加入冷靜儀式（散步、泡茶、運動），偏寒的人多曬太陽、聚會、吃熱食；情緒高點時兩人各自先退一步' });
  if (years.filter((y) => y.tag === '雙低').length >= 2) { const ys = years.filter((y) => y.tag === '雙低').map((y) => y.year); Q.push({ title: `${ys.slice(0, 3).join('、')}年兩人同時低潮`, weight: 4, why: `這幾年兩人的流年評分都低於 50（${a} ${years.filter((y) => y.tag === '雙低').map((y) => y.a).join('/')}、${b} ${years.filter((y) => y.tag === '雙低').map((y) => y.b).join('/')}）。`, scene: '外在壓力大時，兩人都自顧不暇，容易把情緒遷怒到對方身上，小事變成大事', fix: '低潮年之前先存緩衝金、減少重大承諾；約好「壓力日」互相不接話，只陪伴不解決' });}
  if (yinyang(A.bz.dayMaster) === '陽' && yinyang(B.bz.dayMaster) === '陽' && A.bz.strength.ratio >= 0.5 && B.bz.strength.ratio >= 0.5) Q.push({ title: '兩個陽干、兩個強主見：爭奪主導權', weight: 5, why: `${a}${A.bz.dayMaster}（${A.bz.strength.verdict}）與${b}${B.bz.dayMaster}（${B.bz.strength.verdict}）都是陽干且主見強。`, scene: '各自都覺得自己的方法比較好，大到搬家小到晚餐吃什麼都要拉鋸', fix: '劃分責任領域：旅遊、理財、家務分別由一人拍板，另一人只提供意見，不重複決策' });
  // fallback：各自的性格盲點交錯
  const sa = STEM_STYLE[A.bz.dayMaster], sb = STEM_STYLE[B.bz.dayMaster];
  Q.push({ title: `${a}的「${sa.flaw.split('、')[0]}」遇上${b}的「${sb.flaw.split('、')[0]}」`, weight: 2, why: `${a}日主${A.bz.dayMaster}（${sa.img}）的弱點是${sa.flaw}；${b}日主${B.bz.dayMaster}（${sb.img}）的弱點是${sb.flaw}。`, scene: `當${a}${sa.flaw.split('、')[0]}時，${b}容易以${sb.flaw.split('、')[0]}回應，兩個盲點互相放大`, fix: `各自寫下「我生氣時的第一個反應」，並告訴對方；下次出現時用一句暗號提醒，而不是指責` });
  const aEl = ELEM_ISSUE[A.bz.dmElement], bEl = ELEM_ISSUE[B.bz.dmElement];
  if (A.bz.dmElement === B.bz.dmElement) Q.push({ title: `兩人日主同為${A.bz.dmElement}：同一種情緒模式一起發作`, weight: 1, why: `${a}日主${A.bz.dayMaster}、${b}日主${B.bz.dayMaster}同屬${A.bz.dmElement}（${aEl.trait}）。`, scene: `${aEl.scene}；而且兩人會同時這樣做，沒有人當緩衝`, fix: `${aEl.fix}；約好輪流當「先開口的人」` });
  else Q.push({ title: `日主${A.bz.dmElement}與${B.bz.dmElement}的處理習慣不同`, weight: 1, why: `${a}日主五行${A.bz.dmElement}（${aEl.trait}）；${b}日主五行${B.bz.dmElement}（${bEl.trait}）。`, scene: `${a}的情況：${aEl.scene}。${b}的情況：${bEl.scene}`, fix: `${a}：${aEl.fix}。${b}：${bEl.fix}` });
  const LIFE: Record<string, string> = { 木: '早起、愛計畫、想改變環境', 火: '晚睡、愛熱鬧、花錢隨興', 土: '重規律、愛待在家、吃飯作息準時', 金: '愛整潔、規則多、重隱私', 水: '作息彈性、愛獨處、做事隨性' };
  const zEl = (c: Ctx) => BRANCH_ELEMENT[c.bz.pillars[2].zhi];
  Q.push({ title: `夫妻宮${dA.zhi}（${zEl(A)}）與${dB.zhi}（${zEl(B)}）：生活習慣的落差`, weight: 1.5, why: `日支是日常相處的「家」，${a}坐${dA.zhi}${zEl(A)}（${LIFE[zEl(A)]}）；${b}坐${dB.zhi}${zEl(B)}（${LIFE[zEl(B)]}）。`, scene: `家務分配、作息時間、花錢與休閒方式上，${a}偏向「${LIFE[zEl(A)].split('、')[0]}」，${b}偏向「${LIFE[zEl(B)].split('、')[0]}」，小事累積成「你怎麼都不照我的方式」`, fix: '把生活規則寫成雙方都同意的「家規」（作息、家務、花費上限），每三個月微調一次，不要靠誰忍耐' });
  Q.sort((p, q) => q.weight - p.weight);
  return Q.slice(0, 5);
}

// ───────────── 主函式 ─────────────
export interface SynOpts { nowYear?: number; nameA?: string; nameB?: string }
export function analyzeSynastry(bzA: BaZi, bzB: BaZi, opts: SynOpts = {}): SynResult {
  const nowYear = opts.nowYear ?? new Date().getFullYear();
  let na = opts.nameA ?? '甲方', nb = opts.nameB ?? '乙方';
  const samePerson = bzA.pillars.every((p, i) => p.gz === bzB.pillars[i].gz) && bzA.gender === bzB.gender;
  if (na === nb) { na = na + '（甲）'; nb = nb + '（乙）'; }
  const A = ctxOf(bzA, na), B = ctxOf(bzB, nb);
  const { factors, years, yearsText, hA, hB } = calcFactors(A, B, nowYear);
  const sum = factors.reduce((s, f) => s + f.delta, 0);
  const score = clamp(Math.round(SYN_BASE + sum), SYN_MIN, SYN_MAX);
  const g = grade(score);
  const sorted = [...factors].sort((p, q) => Math.abs(q.delta) - Math.abs(p.delta));
  const plus = sorted.filter((f) => f.delta > 0), minus = sorted.filter((f) => f.delta < 0);
  const gAB = tenGod(bzA.dayMaster, bzB.dayMaster), gBA = tenGod(bzB.dayMaster, bzA.dayMaster);
  const helpAB = helpReport(A, B, hA), helpBA = helpReport(B, A, hB);
  const sumHelp = (h: HelpReport) => `${h.from}對${h.to}：${h.level}（${sgn(h.score)}）`;
  const helpSummary = `${sumHelp(helpAB)}；${sumHelp(helpBA)}。${helpAB.score > helpBA.score + 3 ? `${na}幫${nb}的比較多，${na}要留意別把自己耗盡。` : helpBA.score > helpAB.score + 3 ? `${nb}幫${na}的比較多，${nb}要留意別把自己耗盡。` : '雙向的助益大致對等，是比較公平的互補。'}`;
  const headline = `${na}（${bzA.dayMaster}${bzA.dmElement}）與${nb}（${bzB.dayMaster}${bzB.dmElement}）合婚 ${score} 分・${g.g}：${plus[0] ? `最大加分是「${plus[0].label}」${sgn(plus[0].delta)}` : '沒有明顯加分項'}，${minus[0] ? `最需留意「${minus[0].label}」${sgn(minus[0].delta)}` : '沒有明顯扣分項'}。`;
  const dims = dimsOf(factors);
  const res: SynResult = {
    score, grade: g.g, gradeNote: g.note, headline, dims, factors: sorted, plus, minus, aSeesB: gAB, bSeesA: gBA,
    modes: modesOf(A, B, gAB, gBA, factors), intimacy: intimacyOf(A, B, factors), sex: buildSexReport(A, B), quarrels: quarrelsOf(A, B, factors, hA, hB, years),
    helpAB, helpBA, helpSummary, years, yearsText, a: sideOf(A), b: sideOf(B), share: '', samePerson,
  };
  res.share = shareText(res);
  return res;
}

export function shareText(r: SynResult): string {
  const l = (f: SynFactor) => `${f.label} ${sgn(f.delta)}`;
  return `【八字合婚】${r.a.name} × ${r.b.name}\n契合度 ${r.score} 分（${r.grade}）｜默契 ${r.dims.默契}・親密 ${r.dims.親密}・互助 ${r.dims.互助}・穩定 ${r.dims.穩定}\n${r.headline}\n加分：${r.plus.slice(0, 3).map(l).join('、') || '無'}\n扣分：${r.minus.slice(0, 3).map(l).join('、') || '無'}\n${r.helpSummary}\n（八字合婚為傳統文化娛樂參考，不能取代彼此的了解與溝通）`;
}

export const SYN_DISCLAIMER = '八字合婚為傳統文化與娛樂參考，分數代表「命局結構上的互補與摩擦」，不是感情成敗的判決。真正決定關係品質的，是兩個人願意怎麼溝通、怎麼調整。';
