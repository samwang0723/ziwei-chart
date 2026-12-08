/** 個人資料中的職業、婚姻、子女：只影響白話解釋，不改評分。未填則維持中性措辭。 */
export const HEALTH_DISCLAIMER = '僅供參考，不能取代醫療建議。這裡談的是作息與保養的傾向，不是診斷或預測疾病。';
import type { CatKey } from './fortune';

export const JOBS = ['未填', '上班族', '主管管理', '創業/老闆', '自由業/接案', '公教軍警', '醫療照護', '業務銷售', '技術工程', '藝術創作/媒體', '投資金融', '學生', '家管', '退休', '其他'] as const;
export const MARRIAGES = ['未填', '單身', '交往中', '已婚', '離婚/喪偶'] as const;
export const CHILDREN = ['未填', '無', '有'] as const;

export type Job = (typeof JOBS)[number];
export type Marriage = (typeof MARRIAGES)[number];
export type ChildrenStatus = (typeof CHILDREN)[number];

export interface LifeContext {
  job?: string;
  marriage?: string;
  children?: string;
}

export type JobGroup = 'emp' | 'mgr' | 'owner' | 'free' | 'sales' | 'create' | 'finance' | 'student' | 'home' | 'retire' | 'other';

export const JOB_GROUP: Record<string, JobGroup> = {
  上班族: 'emp', 公教軍警: 'emp', 醫療照護: 'emp', 技術工程: 'emp',
  主管管理: 'mgr',
  '創業/老闆': 'owner',
  '自由業/接案': 'free',
  業務銷售: 'sales',
  '藝術創作/媒體': 'create',
  投資金融: 'finance',
  學生: 'student', 家管: 'home', 退休: 'retire',
  其他: 'other', 未填: 'other',
};

const filled = (v?: string) => !!v && v !== '未填';

export function lifeOf(p?: LifeContext | null): LifeContext {
  return { job: p?.job || '未填', marriage: p?.marriage || '未填', children: p?.children || '未填' };
}

export function isBlankLife(life?: LifeContext | null): boolean {
  if (!life) return true;
  return !filled(life.job) && !filled(life.marriage) && !filled(life.children);
}

export function jobGroupOf(job?: string): JobGroup {
  return JOB_GROUP[job || ''] || 'other';
}

/** 實歲未滿 16 歲時，紫微運勢與報告以「學業」取代「工作」，並隱藏「愛情」「子女」。 */
export function isYouthAge(birthYear: number, targetYear: number): boolean {
  return targetYear - birthYear < 16;
}
export function youthLife(life: LifeContext | undefined, youth: boolean): LifeContext | undefined {
  if (!youth) return life;
  return { job: '學生', marriage: '未填', children: '未填' };
}
export function catDisplayLabel(cat: CatKey, youth: boolean): string {
  if (!youth) return cat;
  if (cat === '工作') return '學業';
  return cat;
}
export function filterYouthCats<T extends { key: CatKey }>(list: T[], youth: boolean): T[] {
  if (!youth) return list;
  return list.filter((x) => x.key !== '愛情' && x.key !== '子女');
}
export function filterYouthKeys(keys: CatKey[], youth: boolean): CatKey[] {
  if (!youth) return keys;
  return keys.filter((k) => k !== '愛情' && k !== '子女');
}

/** 類別在白話標題裡的稱呼，隨職業／婚姻／子女調整。 */
export function domainOf(cat: CatKey, life?: LifeContext): string {
  const g = jobGroupOf(life?.job);
  if (cat === '工作') {
    if (g === 'student') return '課業與升學';
    if (g === 'retire') return '日常做事的步調';
    if (g === 'owner') return '事業經營';
    if (g === 'free') return '接案與客戶往來';
    if (g === 'home') return '家務與家庭節奏';
    if (g === 'mgr') return '管理工作與帶人';
    if (g === 'sales') return '業績與客戶開發';
  }
  if (cat === '財運') {
    if (g === 'owner' || g === 'free' || g === 'sales') return '營收與現金流';
    if (g === 'finance') return '投資與資金調度';
    if (g === 'emp' || g === 'mgr') return '薪資、津貼與開支';
    if (g === 'retire') return '退休金與開支';
    if (g === 'home') return '家用與開支';
    if (g === 'student') return '生活費與花費';
    if (g === 'create') return '稿費、案件收入與開支';
  }
  if (cat === '愛情') {
    const m = life?.marriage;
    if (m === '已婚') return '與配偶的相處';
    if (m === '交往中') return '與交往對象的相處';
    if (m === '單身') return '感情與認識新對象';
    if (m === '離婚/喪偶') return '感情與自我整理';
  }
  if (cat === '子女') {
    if (life?.children === '有') return '孩子的生活與相處';
    if (life?.children === '無') return '晚輩、學生或你帶領的人';
  }
  return ({
    總運: '整體步調與心情', 工作: '工作與職涯', 財運: '金錢往來與花費', 愛情: '感情與親密關係',
    健康: '身體與作息', 家庭: '父母、子女與手足', 人際: '朋友、同事與合作', 出行: '外出、奔波與搬家移動',
    父母: '與長輩、上司的互動', 子女: '孩子、晚輩或帶人的責任',
  } as Record<CatKey, string>)[cat];
}

type Kind = 'good' | 'caution' | 'tip' | 'any';

interface Snip { good?: string; caution?: string; tip?: string }

const JOB_SPECIAL: Partial<Record<JobGroup, { workJi?: Snip; moneyJi?: Snip }>> = {
  emp: {
    workJi: { caution: '對工作自我要求高，也容易感受到主管或考核的壓力，事情放不下', tip: '把交付事項和考核目標拆小，先對齊主管的期待，不要一次全扛' },
    moneyJi: { caution: '薪水、津貼或開支特別讓你操心，帳目或調薪條件容易卡住', tip: '大額開支先列收支，調薪或補助條件寫清楚再答應' },
  },
  mgr: {
    workJi: { caution: '帶人與績效的要求放不下，決策和考核的負擔較重', tip: '先列出本季最重要的兩項指標，其餘可以授權' },
    moneyJi: { caution: '預算、獎金或部門花費特別讓你操心', tip: '先守住預算底線，再談追加或獎勵' },
  },
  owner: {
    workJi: { caution: '事業決策與節奏放不下，拍板的壓力比較明顯', tip: '重大決策先算現金流與人力，再決定要不要擴張' },
    moneyJi: { caution: '營收與現金流特別讓你操心，進出款的節奏容易卡住', tip: '先看帳上可動用的現金，再決定投資或擴張' },
  },
  free: {
    workJi: { caution: '案件與客戶要求放不下，接案節奏容易過滿', tip: '先訂接案上限與交件日，再答應新案' },
    moneyJi: { caution: '案件款與請款節奏特別讓你操心', tip: '報價與收款時程寫進合約，大額先收訂金' },
  },
  sales: {
    workJi: { caution: '業績與客戶壓力放不下，數字一緊就容易自我加壓', tip: '把本週拜訪與成交目標寫清楚，完成再加碼' },
    moneyJi: { caution: '佣金、回款或業績獎金特別讓你操心', tip: '先核對回款條件，再承諾折扣或讓利' },
  },
  create: {
    workJi: { caution: '作品或檔期放不下，自我要求高、也怕錯過曝光', tip: '先完成一個可發表的版本，再打磨細節' },
    moneyJi: { caution: '稿費、案件收入或製作支出特別讓你操心', tip: '先談妥費用與授權範圍，再開始追加工作' },
  },
  finance: {
    workJi: { caution: '部位與風控放不下，市場波動時壓力會放大', tip: '先守住既有風控規則，再考慮加碼' },
    moneyJi: { caution: '部位、報酬或資金調度特別讓你操心', tip: '先檢視風險上限，再決定進出' },
  },
  student: {
    workJi: { caution: '課業或升學目標放不下，考試與作業的壓力較明顯', tip: '把進度拆成每天可完成的小段，先求交再求完美' },
    moneyJi: { caution: '生活費、學費或打工收入特別讓你操心', tip: '先列出固定開支，大額花費跟家人或自己再確認一次' },
  },
  home: {
    workJi: { caution: '家務與家庭責任放不下，容易把自己排得很滿', tip: '先排出必須親自處理的事，其餘可分工就分工' },
    moneyJi: { caution: '家用與開支特別讓你操心', tip: '家用預算先講清楚，大額支出一起決定' },
  },
  retire: {
    workJi: { caution: '做事仍容易用從前的標準要求自己，節奏會偏緊', tip: '把行程留白，不必再用職場衝刺的標準衡量自己' },
    moneyJi: { caution: '退休金、醫療或日常開支特別讓你操心', tip: '固定開支先排好，投資或大額支出隔一夜再決定' },
  },
};

function wordsForJob(g: JobGroup, cat: CatKey): [RegExp, string][] {
  const work: [RegExp, string][] = [];
  const money: [RegExp, string][] = [];
  if (g === 'emp') {
    work.push([/職涯/g, '工作與考核'], [/被託付做決定/g, '被交付專案或在考核裡被看見'], [/前輩/g, '前輩或主管']);
    money.push([/進帳、談錢或資源往來/g, '薪水、津貼或理財往來'], [/金錢往來/g, '薪資與開支'], [/投資或改變賺錢方式/g, '理財方式或工作外的收入']);
  } else if (g === 'mgr') {
    work.push([/職涯/g, '管理工作'], [/團隊裡被看見/g, '帶人與績效上被看見'], [/同事/g, '部屬或同事']);
    money.push([/進帳、談錢或資源往來/g, '預算、獎金與部門資源'], [/金錢往來/g, '預算與開支']);
  } else if (g === 'owner') {
    work.push([/職涯/g, '事業經營'], [/工作與職涯/g, '事業經營'], [/主管、同事/g, '合夥人、員工或主要客戶'], [/升遷/g, '事業擴張'], [/本份/g, '眼前這門生意']);
    money.push([/進帳、談錢或資源往來/g, '營收、收款或資金往來'], [/金錢往來/g, '營收與現金流'], [/薪水或津貼/g, '營收'], [/投資或改變賺錢方式/g, '產品或賺錢方式']);
  } else if (g === 'free') {
    work.push([/職涯/g, '接案與客戶關係'], [/主管、同事/g, '客戶或合作對象'], [/本份/g, '進行中的案子']);
    money.push([/進帳、談錢或資源往來/g, '案件款與請款'], [/金錢往來/g, '案件收入與開支']);
  } else if (g === 'sales') {
    work.push([/職涯/g, '業績與客戶開發'], [/被看見/g, '業績被看見'], [/前輩/g, '主管或資深同行']);
    money.push([/進帳、談錢或資源往來/g, '成交、佣金或回款'], [/金錢往來/g, '業績收入與開支']);
  } else if (g === 'create') {
    work.push([/職涯/g, '創作與發表'], [/專案/g, '作品或檔期']);
    money.push([/進帳、談錢或資源往來/g, '稿費、案件收入或資源往來']);
  } else if (g === 'finance') {
    work.push([/職涯/g, '市場與客戶工作']);
    money.push([/進帳、談錢或資源往來/g, '部位、報酬或資金調度'], [/投資或改變賺錢方式/g, '投資部位或策略']);
  } else if (g === 'student') {
    work.push([/工作與職涯/g, '課業與升學'], [/工作上/g, '課業或實習上'], [/職涯/g, '升學或實習'], [/主管、同事/g, '師長或同學'], [/主管/g, '師長'], [/專案/g, '報告或作業'], [/本份/g, '眼前的課業']);
    money.push([/進帳、談錢或資源往來/g, '生活費、獎學金或打工收入'], [/金錢往來/g, '生活費與花費']);
  } else if (g === 'home') {
    work.push([/工作與職涯/g, '家務與家庭節奏'], [/職涯/g, '家庭節奏'], [/主管、同事/g, '家人'], [/本份/g, '家裡眼前這攤事']);
    money.push([/進帳、談錢或資源往來/g, '家用與開支'], [/金錢往來/g, '家用與開支']);
  } else if (g === 'retire') {
    work.push([/工作與職涯/g, '日常做事的步調'], [/職涯/g, '日常步調'], [/升遷/g, '新的生活安排'], [/本份/g, '每天排好的事']);
    money.push([/進帳、談錢或資源往來/g, '退休金、利息或日常開支'], [/金錢往來/g, '退休金與開支']);
  }
  return cat === '財運' ? money.concat(work) : cat === '工作' ? work.concat(money) : [...work, ...money];
}

function wordsForMarriage(m: string): [RegExp, string][] {
  if (m === '已婚') return [
    [/認識新對象/g, '與配偶的相處'],
    [/認識新朋友的機會較多/g, '夫妻共同活動或話題會變多'],
    [/另一半/g, '配偶'],
    [/二人時間/g, '二人時間'],
    [/邀約與承諾先想清楚再說出口/g, '跟配偶的約定先講清楚，避免用猜測填空'],
    [/多參加聚會、讓朋友介紹/g, '多留一點跟配偶相處的時間'],
    [/不必急著定義關係/g, '把想說的話當天說完'],
    [/開始認識的人/g, '配偶'],
    [/曖昧訊號容易被放大/g, '舊的誤會或情緒容易被放大'],
  ];
  if (m === '交往中') return [
    [/認識新對象/g, '與交往對象的相處'],
    [/另一半/g, '交往中的對方'],
    [/配偶/g, '交往中的對方'],
    [/有結婚、同居等計畫/g, '若有下一步的打算'],
  ];
  if (m === '單身') return [
    [/與配偶的相處/g, '感情裡的互動'],
    [/配偶/g, '正在認識的人'],
    [/另一半會覺得/g, '若正在互動的人會覺得'],
    [/二人時間/g, '約會或留給自己的時間'],
  ];
  if (m === '離婚/喪偶') return [
    [/認識新對象/g, '感情議題會被碰到'],
    [/認識新朋友的機會較多/g, '社交會比較活絡，但不必急著進入新關係'],
    [/另一半/g, '親密關係裡的對方'],
    [/配偶/g, '親密關係裡的對方'],
    [/多參加聚會、讓朋友介紹/g, '先按自己的節奏參與社交'],
    [/不必急著定義關係/g, '先照顧自己的節奏，不必急著開始下一段'],
  ];
  return [];
}

function wordsForChildren(ch: string): [RegExp, string][] {
  if (ch === '有') return [
    [/孩子、晚輩或帶人的責任/g, '孩子的生活、功課與相處'],
    [/孩子、學生或你帶領的人/g, '孩子'],
    [/與孩子或晚輩的相處/g, '與孩子的相處'],
    [/帶人的責任/g, '照顧孩子的責任'],
    [/晚輩、學生或你帶領的人/g, '孩子'],
  ];
  if (ch === '無') return [
    [/孩子、晚輩或帶人的責任/g, '晚輩、學生或你帶領的人'],
    [/孩子的生活、功課與相處/g, '晚輩、學生或部下的互動'],
    [/與孩子或晚輩的相處/g, '與晚輩、學生或部下的相處'],
    [/你的孩子/g, '你帶領的人'],
    [/孩子功課/g, '晚輩或學生的進度'],
  ];
  return [];
}

function applyWords(s: string, pairs: [RegExp, string][]): string {
  let out = s;
  for (const [re, to] of pairs) out = out.replace(re, to);
  return out;
}

function specialSnip(label: string, cat: CatKey, g: JobGroup, kind: Kind): string | undefined {
  const pack = JOB_SPECIAL[g];
  if (!pack) return undefined;
  const ji = /化忌/.test(label) || /忌/.test(label) && /化/.test(label);
  if (ji && (cat === '工作' || /官祿/.test(label)) && pack.workJi) {
    if (kind === 'caution') return pack.workJi.caution;
    if (kind === 'tip') return pack.workJi.tip;
  }
  if (ji && (cat === '財運' || /財帛|田宅/.test(label)) && pack.moneyJi) {
    if (kind === 'caution') return pack.moneyJi.caution;
    if (kind === 'tip') return pack.moneyJi.tip;
  }
  return undefined;
}

/** 改寫一句白話的「意思」部分（依據標題不要動）。 */
export function adaptText(text: string, cat: CatKey, life?: LifeContext, label?: string): string {
  if (!text || isBlankLife(life)) return text;
  return text.split('\n').map((line) => {
    const i = line.indexOf('：');
    const head = i > 0 ? line.slice(0, i + 1) : '';
    const body = i > 0 ? line.slice(i + 1) : line;
    const lab = label || (i > 0 ? line.slice(0, i) : '');
    return head + tune(body, cat, life!, lab);
  }).join('\n');
}

function tune(s: string, cat: CatKey, life: LifeContext, label: string): string {
  let out = s;
  const g = jobGroupOf(life.job);
  if (filled(life.job) && (cat === '工作' || cat === '財運' || cat === '總運' || cat === '人際' || cat === '出行')) {
    const kind: Kind = /把|先|建議|拆|對齊|寫/.test(s) ? 'tip' : /操心|壓力|放不下|卡住|費勁/.test(s) ? 'caution' : 'any';
    const hit = specialSnip(label, cat, g, kind);
    if (hit && (cat === '工作' || cat === '財運')) out = hit;
    else out = applyWords(out, wordsForJob(g, cat));
  }
  if (filled(life.marriage) && (cat === '愛情' || cat === '總運')) {
    out = applyWords(out, wordsForMarriage(life.marriage!));
  }
  if (filled(life.children) && (cat === '子女' || cat === '總運')) {
    out = applyWords(out, wordsForChildren(life.children!));
    if (cat === '子女' && life.children === '無' && /生育|懷孕/.test(out) === false && kindOfAdvice(out) === 'tip' && /子女|孩子/.test(label)) {
      // leave as is; fertility is mentioned in domain, not every tip
    }
  }
  return out;
}

function kindOfAdvice(s: string): Kind {
  return /把|先|建議|拆/.test(s) ? 'tip' : 'any';
}

export function adaptTalk<T extends { headline?: string; good?: string; caution?: string; advice?: string }>(p: T, cat: CatKey, life?: LifeContext): T {
  if (!p || isBlankLife(life)) return p;
  const a = (s?: string) => (s ? adaptText(s, cat, life) : s);
  return { ...p, headline: a(p.headline) as any, good: a(p.good) as any, caution: a(p.caution) as any, advice: a(p.advice) as any };
}
