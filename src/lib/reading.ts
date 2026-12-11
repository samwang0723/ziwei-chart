/**
 * 姻緣／財運／事業（學業）／健康 四份報告共用的「白話解讀」產生器。
 * 結構：核心總覽（3–4 句＋關鍵字標籤）→ 一、先天體質 → 二、盲點與助力 → 三、實用建議 → 四、今年與明年。
 * 全部依這張盤的主星、亮度、輔佐煞曜、生年四化、宮干飛化、三方四正與流年層組成句子；
 * 年度分數直接取用既有的 fortune() 類別分數，不改任何評分或計算。
 */
import type { ZChart } from './ziwei';
import { horoscope, starLocator, palaceIndexFrom, sanfang, opposite } from './ziwei';
import type { BaZi } from './bazi';
import { SIHUA, HUA } from './consts';
import { STARS } from '../kb/stars';
import { FLY_MEANING } from '../kb/palaces';
import { ITEM_KB } from './itemExplain';
import { fortune, type CatKey } from './fortune';
import { isYouthAge, youthLife, type LifeContext } from './life';
import { MAIN_TIPS, STUDY_MEANING, HUA_TIPS, YEAR_STAR, HUA_SELF, type TopicKey } from '../kb/topicTips';
import { STAR_READ, LOVE_HUA_TIPS, LOVE_YEAR_STAR, RATING_TONE, TOPIC_NOUN, YEAR_HUA_TIP, YOUTH_DOMAIN, STUDY_STAR, STUDY_HUA, type ReadTopic } from '../kb/readingText';

export type ReadingKind = 'marriage' | 'money' | 'career' | 'health';
export interface ReadingItem { text: string; lead?: string }
export interface ReadingGroup { title: string; tone: 'good' | 'bad' | 'info'; items: ReadingItem[] }
export interface ReadingSection { title: string; paras: string[]; groups?: ReadingGroup[]; tips?: ReadingItem[]; note?: string }
export interface ReadingYear {
  year: number; tag: '今年' | '明年'; age: number; label: string;
  score: { label: string; score: number; rating: string };
  /** 引擎給的分數依據（含術語，只放進底部「命理依據」） */
  basis: string;
  lead: string; points: ReadingItem[]; tips: string[];
}
export interface ReadingExtra { title: string; note: string; items: ReadingItem[] }
export interface Reading {
  kind: ReadingKind; label: string; palace: string; palaceSub: string; star: string;
  chips: string[]; overview: string[];
  sections: ReadingSection[];
  years: ReadingYear[]; yearsTitle: string;
  extra?: ReadingExtra[]; disclaimer?: string;
}

const K = ITEM_KB;
const isGood = (b?: string) => b === '廟' || b === '旺';
const isBad = (b?: string) => b === '陷' || b === '不';
const end = (s: string) => s.replace(/[。；;，、]+$/, '');
const dot = (s: string) => (/[。！？]$/.test(s) ? s : `${end(s)}。`);
const pal = (n: string) => (n === '命宮' ? '命宮' : `${n}宮`);
const SHA = ['擎羊', '陀羅', '火星', '鈴星', '地空', '地劫'];
const SHA_FLAVOR: Record<string, string> = { 擎羊: '稜角', 陀羅: '拖延', 火星: '火氣', 鈴星: '悶氣', 地空: '落空感', 地劫: '破耗' };
const LUCKY = ['左輔', '右弼', '文昌', '文曲', '天魁', '天鉞'];

interface Lens { topic: ReadTopic; palace: string; cat: 'love' | 'money' | 'work' | 'health'; fKey: CatKey; tipKey: TopicKey | 'love'; noun: string }
function lensOf(kind: ReadingKind, youth: boolean): Lens {
  if (kind === 'marriage') return { topic: 'love', palace: '夫妻', cat: 'love', fKey: '愛情', tipKey: 'love', noun: '感情' };
  if (kind === 'money') return { topic: 'money', palace: '財帛', cat: 'money', fKey: '財運', tipKey: 'money', noun: '財運' };
  if (kind === 'health') return { topic: 'health', palace: '疾厄', cat: 'health', fKey: '健康', tipKey: 'health', noun: '健康' };
  return { topic: youth ? 'study' : 'work', palace: '官祿', cat: 'work', fKey: '工作', tipKey: youth ? 'study' : 'work', noun: youth ? '學業' : '事業' };
}
export const readingLabel = (kind: ReadingKind, youth: boolean) => lensOf(kind, youth).noun;
export function readingSub(kind: ReadingKind) { return kind === 'marriage' ? '夫妻宮分析' : kind === 'money' ? '財帛宮分析' : kind === 'health' ? '疾厄宮分析' : '官祿宮分析'; }

type MStar = { name: string; brightness: string };
const nameB = (s: MStar) => `${s.name}${s.brightness ? `（${s.brightness}）` : ''}`;
const clauses = (x: string, n = 2) => end(x.split('，').slice(0, n).join('，'));
const LOW_TONE: Record<string, string> = {
  love: '整體比較有壓力，感情上多溝通、少賭氣，別在情緒上做重大的決定',
  health: '整體比較容易疲累，作息與保養要更用心、別硬撐，有不舒服及早請教專業',
  study: '整體比較吃力，重點放在把基礎補扎實、別給自己太大的壓力',
  work: '整體比較有壓力，重點放在守住基本盤、避免做大的冒險決定',
  money: '整體比較有壓力，重點放在守住基本盤、避免做大的冒險決定',
};
const toneOf = (rating: string, topic: ReadTopic) => (rating === '低迷' ? LOW_TONE[topic] : RATING_TONE[rating]) ?? '';
const joinZh = (a: string[]) => (a.length <= 1 ? a.join('') : a.length === 2 ? `${a[0]}與${a[1]}` : `${a.slice(0, -1).join('、')}與${a[a.length - 1]}`);

function whereOf(c: ZChart, idx: number, from: number): string {
  if (idx === from) return `${pal(c.palaces[from].name)}本宮`;
  return idx === opposite(from) ? `對宮（${pal(c.palaces[idx].name)}）` : `三合的${pal(c.palaces[idx].name)}`;
}
const tipOf = (star: string, lens: Lens): string => {
  if (lens.tipKey === 'love') return STAR_READ[star]?.love[4] ?? '';
  return MAIN_TIPS[star]?.[lens.tipKey] ?? '';
};
function tipOfHua(hua: string, lens: Lens): string {
  return lens.tipKey === 'love' ? LOVE_HUA_TIPS[hua] : HUA_TIPS[hua][lens.tipKey];
}

function brightLine(s: MStar, topic?: ReadTopic): string {
  const m = K.main[s.name]; const b = s.brightness;
  if (topic === 'health') {
    if (isGood(b)) return `${s.name}的亮度是「${b}」，代表體質的底子比較穩，恢復力通常也不錯。`;
    if (isBad(b)) return `${s.name}的亮度是「${b}」，底子相對需要多靠後天保養，作息與飲食更要規律。`;
    return b ? `${s.name}的亮度是「${b}」，體質屬於中等，保養得越規律，狀態越穩。` : '';
  }
  if (isGood(b)) return `${s.name}的亮度是「${b}」，這份特質發揮得比較穩、比較有力：${end(m?.rise ?? '特質比較容易發揮')}。`;
  if (isBad(b)) return `${s.name}的亮度是「${b}」，力量比較弱：${end(m?.fall ?? '特質比較不容易發揮')}；需要多靠後天的經營與準備來補強。`;
  if (b) return `${s.name}的亮度是「${b}」，力量中等，優缺點都不會太極端，後天怎麼經營差別會很明顯。`;
  return '';
}

interface Facts {
  c: ZChart; i: number; lens: Lens; youth: boolean; borrow: boolean; mains: MStar[];
  sha: { name: string; brightness: string; idx: number }[];
  lucky: { name: string; brightness: string; idx: number }[];
  birthHua: { star: string; hua: string; idx: number }[];
  selfHua: { star: string; hua: string }[];
  flyHua: { star: string; hua: string; idx: number }[];
  sfMains: { idx: number; stars: MStar[] }[];
}

function collect(c: ZChart, lens: Lens, i: number, youth: boolean): Facts {
  const p = c.palaces[i]; const borrow = p.major.length === 0;
  const mains = (borrow ? c.palaces[opposite(i)].major : p.major).map((s) => ({ name: s.name, brightness: s.brightness }));
  const sha: Facts['sha'] = []; const lucky: Facts['lucky'] = [];
  const order = [i, opposite(i), (i + 4) % 12, (i + 8) % 12];
  for (const idx of order) for (const s of c.palaces[idx].minor) {
    if (SHA.includes(s.name)) sha.push({ name: s.name, brightness: s.brightness, idx });
    else if (LUCKY.includes(s.name)) lucky.push({ name: s.name, brightness: s.brightness, idx });
  }
  const loc = starLocator(c); const sf = new Set(sanfang(i));
  const birthHua: Facts['birthHua'] = [];
  SIHUA[c.yearStem].forEach((star, k) => { const idx = loc[star]; if (idx !== undefined && sf.has(idx)) birthHua.push({ star, hua: HUA[k], idx }); });
  const selfHua: Facts['selfHua'] = [];
  for (const s of p.major) for (const h of s.selfHua) selfHua.push({ star: s.name, hua: h });
  const flyHua: Facts['flyHua'] = [];
  SIHUA[p.stem].forEach((star, k) => { const idx = loc[star]; if (idx !== undefined && idx >= 0 && idx !== i) flyHua.push({ star, hua: HUA[k], idx }); });
  const sfMains = [opposite(i), (i + 4) % 12, (i + 8) % 12].map((idx) => ({ idx, stars: c.palaces[idx].major.map((s) => ({ name: s.name, brightness: s.brightness })) })).filter((x) => x.stars.length);
  return { c, i, lens, youth, borrow, mains, sha, lucky, birthHua, selfHua, flyHua, sfMains };
}

/** 「甲、乙」兩顆主星的描述；第一顆為主，其餘用「再加上」接 */
function traitSentences(f: Facts): string[] {
  const { lens, mains } = f; const t = lens.topic;
  const out: string[] = [];
  mains.slice(0, 2).forEach((s, k) => {
    const r = STAR_READ[s.name]; if (!r) return;
    const a = t === 'study' ? (STUDY_MEANING[s.name] ?? '') : r[t][0];
    if (!a) return;
    out.push(k === 0 ? dot(a) : `再加上${s.name}的影響：${dot(a)}`);
  });
  return out;
}
function blindSentence(f: Facts): string {
  const { lens, mains } = f; const t = lens.topic;
  const parts = mains.slice(0, 2).map((s) => { const r = STAR_READ[s.name]; return r ? (t === 'study' ? r.study[0] : r[t][1]) : ''; }).filter(Boolean);
  return parts.map(end).join('；另外，') ;
}

function shaItem(f: Facts, s: Facts['sha'][number]): ReadingItem {
  const kb = K.stars[s.name]; const { lens } = f;
  if (lens.topic === 'study') return { lead: `${whereOf(f.c, s.idx, f.i)}見${s.name}`, text: STUDY_STAR[s.name].text };
  const by = (kb.by[lens.cat] ?? kb.core).replace(/外傷、手術、發炎/, '外傷、發炎').replace(/手術/g, '');
  const mod = isGood(s.brightness) ? '（亮度不錯，煞氣比較能轉成衝勁，影響相對溫和）' : s.brightness === '陷' ? '（亮度落陷，這股力道比較不受控，更需要提早留心）' : '';
  return { lead: `${whereOf(f.c, s.idx, f.i)}見${s.name}`, text: `${dot(end(by))}${mod}` };
}
function luckyItem(f: Facts, s: Facts['lucky'][number]): ReadingItem {
  const kb = K.stars[s.name]; const { lens } = f;
  if (lens.topic === 'study') return { lead: `${whereOf(f.c, s.idx, f.i)}見${s.name}`, text: STUDY_STAR[s.name].text };
  const by = kb.by[lens.cat] ?? kb.core;
  return { lead: `${whereOf(f.c, s.idx, f.i)}見${s.name}`, text: dot(end(by)) };
}
const domainOf = (n: string, youth: boolean) => (youth ? YOUTH_DOMAIN[n] : K.palaces[n]?.domain) ?? '';
const huaPlain = (hua: string, palName: string) => end(FLY_MEANING[hua]?.[palName] ?? '');
function birthHuaItem(f: Facts, h: Facts['birthHua'][number]): ReadingItem {
  const pn = f.c.palaces[h.idx].name;
  const lead = `生年${h.star}化${h.hua}（${whereOf(f.c, h.idx, f.i)}）`;
  const frag = huaPlain(h.hua, pn);
  if (f.lens.topic === 'study') return { lead, text: STUDY_HUA[h.hua] };
  if (f.youth) return { lead, text: `${K.hua[h.hua]}。這股力量落在跟「${domainOf(pn, true)}」有關的方面。` };
  if (h.hua === '忌') return { lead, text: `${frag}。這是天生會反覆放在心上的功課，不是壞事臨頭，而是需要你多留意的地方。` };
  if (h.hua === '祿') return { lead, text: `${frag}。這是先天帶來的機會與順手的地方。` };
  if (h.hua === '權') return { lead, text: `${frag}。在這個方向你比較有主導力與行動力。` };
  return { lead, text: `${frag}。這是一份貴人與緩衝化解的助力。` };
}
function selfHuaItem(f: Facts, h: Facts['selfHua'][number]): ReadingItem {
  return { lead: `${pal(f.c.palaces[f.i].name)}的${h.star}自化${h.hua}`, text: HUA_SELF[h.hua].replace(/^自化.，/, '') };
}
function flyItem(f: Facts, h: Facts['flyHua'][number]): ReadingItem {
  const pn = f.c.palaces[h.idx].name; const own = pal(f.c.palaces[f.i].name);
  return h.hua === '忌'
    ? { lead: `${own}的在意點飛向${pal(pn)}`, text: `${f.lens.noun}上你放不下的心思，容易和「${huaPlain('忌', pn)}」這類狀況連動。` }
    : { lead: `${own}的資源流向${pal(pn)}`, text: `好處與機會容易從這個方向進來：${huaPlain('祿', pn)}。` };
}

/* ───────────── 年度 ───────────── */
interface YearBuilt { points: ReadingItem[]; tips: string[]; keyClause: string; kind: '' | 'ji' | 'lu' }
function yearFacts(c: ZChart, f: Facts, year: number, lens: Lens, tag: string, youth: boolean): YearBuilt {
  const h = horoscope(c, `${year}-7-1`); const y = h.yearly; const loc = starLocator(c);
  const i = f.i; const j = y.palaceNames.indexOf(lens.palace);
  const dom = (n: string) => domainOf(n, youth);
  const points: ReadingItem[] = []; const tips: string[] = []; let keyClause = ''; let kind: YearBuilt['kind'] = '';
  const ynAtI = y.palaceNames[i];
  points.push({ lead: `${tag}的重心`, text: ynAtI === lens.palace
    ? `你原本的${pal(lens.palace)}${tag}和流年的${pal(lens.palace)}重疊，${lens.noun}是這一年的焦點。`
    : `你原本的${pal(lens.palace)}${tag}剛好是流年的${pal(ynAtI)}，所以${lens.noun}會和「${dom(ynAtI)}」這些事連在一起。` });
  if (j >= 0 && j !== i) points.push({ lead: `流年${pal(lens.palace)}的位置`, text: `${tag}流年的${pal(lens.palace)}走到你原局的${pal(c.palaces[j].name)}，${lens.noun}也會多和「${dom(c.palaces[j].name)}」有關。` });
  const union = new Set([...sanfang(i), ...(j >= 0 ? sanfang(j) : [])]);
  const order: Record<string, number> = { 忌: 0, 祿: 1, 權: 2, 科: 3 };
  const huaHits: { star: string; hua: string; text: string }[] = [];
  SIHUA[y.stem].forEach((star, k) => {
    const idx = loc[star]; if (idx === undefined || !union.has(idx)) return;
    const hua = HUA[k]; const yn = y.palaceNames[idx];
    huaHits.push({ star, hua, text: youth ? `${K.hua[hua]}。${tag}落在你原局的${pal(c.palaces[idx].name)}，也就是跟「${dom(c.palaces[idx].name)}」有關的事情上。` : `${K.hua[hua]}。${tag}落在你原局的${pal(c.palaces[idx].name)}（也是流年的${pal(yn)}）：${huaPlain(hua, yn)}。` });
  });
  huaHits.sort((a, b) => order[a.hua] - order[b.hua]);
  for (const x of huaHits.slice(0, 3)) {
    points.push({ lead: `流年${x.star}化${x.hua}`, text: x.text });
    tips.push(YEAR_HUA_TIP[lens.topic][x.hua]);
  }
  const ji = huaHits.find((x) => x.hua === '忌'); const lu = huaHits.find((x) => x.hua === '祿');
  if (ji) { keyClause = `不過流年${ji.star}化忌牽動${lens.noun}，要特別留意放不下與卡關的地方`; kind = 'ji'; }
  else if (lu) { keyClause = `其中流年${lu.star}化祿帶來${lens.topic === 'money' ? '機會與進帳' : '機會與順手'}的助力`; kind = 'lu'; }
  const starPts: { st: string; idx: number }[] = [];
  for (const idx of union) for (const st of (y.stars?.[idx] ?? [])) if (YEAR_STAR[st.name]) starPts.push({ st: st.name, idx });
  starPts.sort((a, b) => (['流羊', '流陀'].includes(a.st) ? 0 : 1) - (['流羊', '流陀'].includes(b.st) ? 0 : 1));
  const seen = new Set<string>();
  for (const x of starPts) {
    if (seen.has(x.st) || seen.size >= 3) continue; seen.add(x.st);
    points.push({ lead: `${x.st}（原局${pal(c.palaces[x.idx].name)}）`, text: YEAR_STAR[x.st].text });
    tips.push(lens.tipKey === 'love' ? LOVE_YEAR_STAR[x.st] : YEAR_STAR[x.st].tip[lens.tipKey]);
  }
  return { points, tips: [...new Set(tips.filter(Boolean))].slice(0, 3), keyClause, kind };
}

function yearBlock(c: ZChart, b: BaZi, f: Facts, kind: ReadingKind, year: number, tag: '今年' | '明年', life?: LifeContext): ReadingYear {
  const birthY = Number(c.solarDate.split('-')[0]);
  const youth = isYouthAge(birthY, year);
  const lens = lensOf(kind, youth);
  const fl = { ...f, lens, youth: youth && kind !== 'marriage' };
  const r = fortune(c, b, 'year', { year, life: youthLife(life, youth) }, [lens.fKey]);
  const x = r.cats.find((q) => q.key === lens.fKey)!;
  const yf = yearFacts(c, fl, year, lens, tag, youth && kind !== 'marriage');
  const tone = toneOf(x.rating, lens.topic);
  const lead = `${tone}。${yf.keyClause ? `${yf.keyClause}。` : ''}`;
  const tips = yf.tips.length ? yf.tips : [x.score < 52 ? '大的決定放慢一點，先做好備案。' : '照自己的節奏穩穩做，別因為順利就過度擴張。'];
  return { year, tag, age: year - birthY, label: lens.noun, score: { label: `${lens.noun}指數`, score: x.score, rating: x.rating }, basis: x.summary, lead, points: yf.points, tips };
}

/* ───────────── 組裝 ───────────── */
function sfLine(f: Facts): string {
  if (!f.sfMains.length) return '';
  const parts = f.sfMains.map((x) => `${x.idx === opposite(f.i) ? '對宮' : '三合'}${pal(f.c.palaces[x.idx].name)}的${x.stars.map(nameB).join('、')}`);
  const good = f.sfMains.flatMap((x) => x.stars).filter((s) => isGood(s.brightness)).length;
  const bad = f.sfMains.flatMap((x) => x.stars).filter((s) => isBad(s.brightness)).length;
  const tone = good > bad ? '整體底氣偏足，從旁給你不少支援' : bad > good ? '有幾顆星亮度偏弱，從旁的支援比較有限，更需要靠自己經營' : '強弱互見，助力與牽制各佔一些';
  return `再看三方四正（對宮與兩個三合宮）：${parts.join('、')}，${tone}。`;
}

function studyEnv(c: ZChart, f: Facts): { paras: string[]; items: ReadingItem[] } {
  const pi = palaceIndexFrom(c.soulIndex, '父母'); const pp = c.palaces[pi];
  const borrow = pp.major.length === 0;
  const stars = (borrow ? c.palaces[opposite(pi)].major : pp.major);
  const paras: string[] = [];
  const items: ReadingItem[] = [];
  const soft = (s: string) => end(s.replace(/壓力型疾病/g, '壓力累積').replace(/慢性病/g, '長期保養的小狀況'));
  if (stars.length) {
    const txt = stars.slice(0, 2).map((s) => `${nameB(s)}：${soft(STARS[s.name]?.palaces['父母'] ?? '')}`).join('；');
    paras.push(`父母宮看的是父母、師長與考試文書，也就是孩子學習的「環境」。${borrow ? '父母宮沒有主星，借對宮來看：' : '父母宮坐'}${txt}。`);
  }
  for (const s of pp.minor.filter((m) => ['文昌', '文曲', '天魁', '天鉞', '左輔', '右弼'].includes(m.name))) {
    const kb = K.stars[s.name];
    items.push({ lead: `父母宮見${s.name}`, text: `${s.name}${kb.core.replace(/^主/, '主')}；在學習環境裡${dot(end(kb.by.kin))}` });
  }
  void f;
  return { paras, items };
}

export function buildReading(c: ZChart, b: BaZi, kind: ReadingKind, life: LifeContext | undefined, now = new Date().getFullYear()): Reading {
  const birthY = Number(c.solarDate.split('-')[0]);
  const youthNow = isYouthAge(birthY, now);
  const lens = lensOf(kind, youthNow);
  const i = palaceIndexFrom(c.soulIndex, lens.palace);
  const f = collect(c, lens, i, kind !== 'marriage' && youthNow);
  const pName = pal(lens.palace);
  const mainStar = f.mains[0]?.name ?? lens.palace;
  const years = [yearBlock(c, b, f, kind, now, '今年', life), yearBlock(c, b, f, kind, now + 1, '明年', life)];
  const yT = years[0], yN = years[1];

  /* —— 核心總覽 —— */
  const starsTxt = f.mains.length ? joinZh(f.mains.slice(0, 2).map(nameB)) : '';
  const trait1 = traitSentences(f)[0] ?? '';
  const strengthS = f.mains.length
    ? `你的${pName}${f.borrow ? `沒有主星，借對宮的${starsTxt}來看` : `坐${starsTxt}`}，${clauses(trait1)}。`
    : `你的${pName}沒有明顯的主星，${lens.noun}的樣子主要看後天與流年。`;
  const shaNames = [...new Set(f.sha.map((s) => s.name))];
  const bjIdx = f.birthHua.find((h) => h.hua === '忌');
  const blind = blindSentence(f);
  const blindHead = clauses((blind.split('；')[0] || '').trim());
  let blindS = `要留意的地方是：${blindHead || `${lens.noun}容易因為想太多或太用力而卡關`}`;
  if (shaNames.length) blindS += `；${pName}的三方四正又見${joinZh(shaNames.slice(0, 3))}，容易再多出${shaNames.slice(0, 3).map((n) => SHA_FLAVOR[n]).join('、')}的狀況`;
  else if (bjIdx) blindS += `；加上生年${bjIdx.star}化忌在${whereOf(c, bjIdx.idx, i)}，這是會反覆放在心上的功課`;
  blindS += '。';
  const dlt = yN.score.score - yT.score.score;
  const sentT = `今年（${yT.year}）${lens.noun}指數 ${yT.score.score} 分（${yT.score.rating}），${toneOf(yT.score.rating, lens.topic)}。`;
  const sentN = `明年（${yN.year}）${yN.score.score} 分（${yN.score.rating}），${dlt >= 5 ? '比今年更好一些' : dlt <= -5 ? '會比今年收斂一些，建議提早做準備' : '節奏和今年差不多'}${yN.score.rating === yT.score.rating && Math.abs(dlt) < 5 ? '，延續穩定的狀態' : ''}。`;
  const overview = [strengthS, blindS, sentT, sentN];

  const t = lens.topic;
  const tag = (s: string) => (t === 'study' ? STAR_READ[s]?.study[1] : STAR_READ[s]?.[t][2]) ?? '';
  const chips: string[] = [];
  if (f.mains[0]) chips.push(`${f.borrow ? '借星' : ''}${nameB(f.mains[0])}`.replace('（', '・').replace('）', ''));
  for (const s of f.mains.slice(0, 2)) { const tg = tag(s.name); if (tg && !chips.includes(tg)) chips.push(tg); }
  chips.push(shaNames.length ? `見${shaNames.slice(0, 2).join('')}` : bjIdx ? `生年化忌` : f.lucky.length ? `得${f.lucky[0].name}助力` : '平順底盤');
  chips.push(`今年${yT.score.rating}`);
  const chipsUniq = [...new Set(chips)].slice(0, 5);

  /* —— 一、先天 —— */
  const s1: string[] = [];
  const tr = traitSentences(f);
  const lead1 = f.borrow ? `你的${pName}沒有主星，所以借對宮${pal(c.palaces[opposite(i)].name)}的${starsTxt}來看` : `你的${pName}坐${starsTxt}`;
  s1.push(tr.length ? `${lead1}，${tr.join('')}` : `${lead1}，${lens.noun}的樣子要看整張盤的配置與後天的經營。`);
  const kw = f.mains.slice(0, 2).filter((x) => STARS[x.name]).map((x) => `${x.name}的關鍵字是「${STARS[x.name].keywords.slice(0, 4).join('、')}」`);
  if (kw.length) s1.push(`${kw.join('；')}，放在${pName}，就是上面這些特質的來源。`);
  if (t === 'love' && f.mains[0] && STAR_READ[f.mains[0].name]) s1.push(`在伴侶的選擇上，你比較容易被這樣的人吸引或欣賞：${end(STAR_READ[f.mains[0].name].love[3])}。`);
  const bl = f.mains.slice(0, 2).map((x) => brightLine(x, t)).filter(Boolean); if (bl.length) s1.push(bl.join(''));
  const sl = sfLine(f); if (sl) s1.push(sl);
  const sec1: ReadingSection = { title: t === 'love' ? '先天感情體質與吸引的對象' : t === 'money' ? '先天賺錢模式與財富體質' : t === 'study' ? '學習特質與天賦方向' : t === 'work' ? '先天職場定位與適合的舞台' : '先天體質與精力節奏', paras: s1 };

  /* —— 二、盲點／助力 —— */
  const bad: ReadingItem[] = []; const good: ReadingItem[] = [];
  for (const s of f.sha.slice(0, 4)) bad.push(shaItem(f, s));
  for (const h of f.birthHua.filter((x) => x.hua === '忌')) bad.push(birthHuaItem(f, h));
  for (const h of f.selfHua.filter((x) => x.hua === '忌')) bad.push(selfHuaItem(f, h));
  if (!f.youth) for (const h of f.flyHua.filter((x) => x.hua === '忌')) bad.push(flyItem(f, h));
  for (const s of f.lucky.slice(0, 3)) good.push(luckyItem(f, s));
  for (const h of f.birthHua.filter((x) => x.hua !== '忌')) good.push(birthHuaItem(f, h));
  for (const h of f.selfHua.filter((x) => x.hua !== '忌').slice(0, 1)) good.push(selfHuaItem(f, h));
  if (!f.youth) for (const h of f.flyHua.filter((x) => x.hua === '祿')) good.push(flyItem(f, h));
  const badG: ReadingGroup = { title: '要留意的地方', tone: 'bad', items: bad.slice(0, 6).length ? bad.slice(0, 6) : [{ text: `盤上沒有看到煞星或化忌直接衝擊${pName}，這一塊沒有明顯的先天硬傷，主要看流年的牽動與後天的經營。` }] };
  const goodG: ReadingGroup = { title: t === 'work' || t === 'study' ? '助力與貴人' : '有幫助的地方', tone: 'good', items: good.slice(0, 5).length ? good.slice(0, 5) : [{ text: `${pName}附近沒有明顯的吉星加持，比較需要靠自己的執行力與身邊人的實際支持來補位。` }] };
  const blindPara = blind ? `先從主星的特質看：${dot(blind)}` : `這個宮位沒有特別突出的單一盲點，重點在三方四正帶來的影響。`;
  let sec2: ReadingSection; let studyBlind: ReadingSection | null = null;
  if (t === 'study') {
    const env = studyEnv(c, f);
    const g2: ReadingGroup[] = [goodG]; if (env.items.length) g2.unshift({ title: '學習環境的助力（父母宮）', tone: 'good', items: env.items });
    sec2 = { title: '學習環境與師長互動', paras: env.paras.length ? env.paras : ['父母宮沒有特別突出的星曜，學習環境主要看家人與師長平日的陪伴與互動。'], groups: g2 };
    studyBlind = { title: '容易分心的盲點與學習建議', paras: [blindPara], groups: [badG] };
  } else {
    sec2 = { title: t === 'love' ? '相處模式與容易卡關的盲點' : t === 'money' ? '聚財能力與漏財盲點' : t === 'work' ? '事業助力與容易卡關的盲點' : '容易消耗與需要留意的重點', paras: [blindPara], groups: [badG, goodG] };
  }

  /* —— 三、建議 —— */
  const tipsOut: ReadingItem[] = [];
  const add = (lead: string, text: string) => { const tx = dot(text); if (text && !tipsOut.some((x) => x.text === tx)) tipsOut.push({ lead, text: tx }); };
  for (const s of f.mains.slice(0, 2)) add(`針對${s.name}的特質`, tipOf(s.name, lens));
  const topSha = f.sha[0];
  if (topSha) { if (t === 'study') add(`針對${topSha.name}的狀況`, STUDY_STAR[topSha.name].tip); else add(`針對${topSha.name}的${K.stars[topSha.name].core.match(/「([^」]+)」/)?.[1]?.split('、')[0] ?? '煞氣'}`, K.stars[topSha.name].tip); }
  const ji = f.birthHua.find((h) => h.hua === '忌') ?? null;
  if (ji) add(`針對生年${ji.star}化忌`, tipOfHua('忌', lens)); else if (!f.youth && f.flyHua.find((h) => h.hua === '忌')) add(`針對放不下的點（化忌飛入${pal(c.palaces[f.flyHua.find((h) => h.hua === '忌')!.idx].name)}）`, tipOfHua('忌', lens));
  const lu = f.birthHua.find((h) => h.hua === '祿');
  if (lu) add(`善用生年${lu.star}化祿`, tipOfHua('祿', lens));
  else if (f.lucky[0]) add(`善用${f.lucky[0].name}的助力`, t === 'study' ? STUDY_STAR[f.lucky[0].name].tip : K.stars[f.lucky[0].name].tip);
  add(`${pName}的日常做法`, t === 'study' ? '訂固定的讀書時段與小目標，一次只補一個弱點，進步比較看得見。' : (K.palaces[lens.palace]?.act ?? ''));
  const sec3: ReadingSection = studyBlind ? { ...studyBlind, tips: tipsOut.slice(0, 4) } : { title: t === 'love' ? '經營感情的實用建議' : t === 'money' ? '適合你的理財與增財策略' : t === 'work' ? '職場發展與突圍建議' : '日常保養與作息建議', paras: [], tips: tipsOut.slice(0, 4), note: t === 'health' ? '本內容為命理文化參考，不是醫療建議或診斷；身體不舒服請諮詢醫師。' : undefined };

  const yearsTitle = `今年與明年${lens.noun}走勢（${now}・${now + 1}）`;
  return {
    kind, label: lens.noun, palace: pName, palaceSub: readingSub(kind), star: mainStar,
    chips: chipsUniq, overview, sections: [sec1, sec2, sec3], years, yearsTitle,
    disclaimer: t === 'health' ? '本內容為命理文化參考，不是醫療建議；身體不舒服請諮詢醫師。' : undefined,
  };
}

/** 分享／複製用的純文字（與畫面同一套結構） */
export function readingText(r: Reading, name?: string): string {
  const L: string[] = [];
  L.push(`${name ? `${name}的` : ''}${r.kind === 'marriage' ? '姻緣' : `${r.label}報告`}（${r.palaceSub}）`);
  L.push(`關鍵字：${r.chips.join('、')}`, '', '【核心總覽】', ...r.overview, '');
  r.sections.forEach((s, k) => {
    L.push(`【${'一二三四'[k]}、${s.title}】`, ...s.paras);
    for (const g of s.groups ?? []) { L.push(`■ ${g.title}`, ...g.items.map((x) => `・${x.lead ? `${x.lead}：` : ''}${x.text}`)); }
    if (s.tips?.length) L.push('■ 建議做法', ...s.tips.map((x) => `・${x.lead ? `${x.lead}：` : ''}${x.text}`));
    if (s.note) L.push(s.note);
    L.push('');
  });
  L.push(`【四、${r.yearsTitle}】`);
  for (const y of r.years) {
    L.push(`■ ${y.year} ${y.tag}：${y.score.label} ${y.score.score} 分（${y.score.rating}）`, y.lead, ...y.points.map((x) => `・${x.lead ? `${x.lead}：` : ''}${x.text}`), ...(y.tips.length ? ['小提醒：', ...y.tips.map((x) => `・${x}`)] : []));
  }
  for (const e of r.extra ?? []) { L.push('', `【${e.title}】`, e.note, ...e.items.map((x) => `・${x.lead ? `${x.lead}：` : ''}${x.text}`)); }
  if (r.disclaimer) L.push('', r.disclaimer);
  return L.join('\n');
}
export { TOPIC_NOUN };
