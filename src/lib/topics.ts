/**
 * 報告分頁的三個主題區塊：財運／學業或事業／健康。
 * 每個區塊各有「先天、今年、明年」三個部分，全部條列；
 * 只組合文字（星曜意義沿用 kb/stars.ts、輔煞星沿用 kb/itemMeaning.json、提醒在 kb/topicTips.ts），
 * 年度分數直接取用既有的 fortune() 類別分數，不改任何評分或計算。
 */
import type { ZChart } from './ziwei';
import { horoscope, starLocator, palaceIndexFrom, sanfang, opposite } from './ziwei';
import { elGradeOf, ganzhiOf, type BaZi } from './bazi';
import { SIHUA, HUA, elementOfChar } from './consts';
import { STARS, MINOR } from '../kb/stars';
import { FLY_MEANING } from '../kb/palaces';
import { ITEM_KB } from './itemExplain';
import { fortune, type CatKey } from './fortune';
import { isYouthAge, youthLife, catDisplayLabel, type LifeContext } from './life';
import { MAIN_TIPS, STUDY_MEANING, HUA_TIPS, HUA_SELF, YEAR_STAR, type TopicKey } from '../kb/topicTips';
import type { Report } from './reports';
import type { Section, Para } from './analysis/types';
import { analyzePalace } from './analysis/ziwei';
import { palaceStarLines } from './analysis/classics';
import { plainFromPalace } from './plain';
import { analyzePalaceSchools } from './schools/ziwei';
import type { SchoolBundle } from './schools/types';

export type TopicId = 'money' | 'career' | 'health';
export const TOPIC_IDS: TopicId[] = ['money', 'career', 'health'];
export const isTopicId = (x: string | null): x is TopicId => x === 'money' || x === 'career' || x === 'health';

export interface TopicBullet { label: string; tone: 'good' | 'bad' | 'info'; meaning: string; show?: string; tip: string }
export interface TopicGroup { title: string; note?: string; bullets: TopicBullet[]; fold?: boolean }
export interface TopicScore { label: string; score: number; rating: string; summary: string }
export interface TopicPart { id: 'natal' | 'thisyear' | 'nextyear'; title: string; year: number; age: number; label: string; intro: string; score?: TopicScore; groups: TopicGroup[] }
export interface TopicReportData { topic: TopicId; label: string; parts: TopicPart[]; disclaimer?: string }

const K = ITEM_KB;
export const HEALTH_NOTE = '以上是一般的生活保養傾向，不是醫療建議或診斷；身體不舒服請諮詢醫師。';
const isGood = (b?: string) => b === '廟' || b === '旺';
const isBad = (b?: string) => b === '陷' || b === '不';
const soften = (s: string) => s.replace(/^注意/, '體質上比較需要留意').replace(/壓力型疾病/g, '壓力累積').replace(/慢性病/g, '需要長期保養的小狀況').replace(/、開刀/g, '').replace(/疾病/g, '身體狀況').replace(/，但多能化解/, '，多半也能調整回來').replace(/。$/, '');
const dot = (s: string) => (!s || /[。！？]$/.test(s) ? s : s + '。');
const plainEnd = (s: string) => s.replace(/。$/, '');
const pal = (n: string) => (n === '命宮' ? '命宮' : `${n}宮`);

/** 區塊標題：事業／學業依「該年」年齡切換（與網站既有 isYouthAge 規則一致：該年西曆年 − 出生年 < 16 → 學業） */
export function topicLabel(topic: TopicId, youth: boolean): string {
  return topic === 'money' ? '財運' : topic === 'health' ? '健康' : youth ? '學業' : '事業';
}
export function cardTitle(topic: TopicId, birthYear: number, now = new Date().getFullYear()): string {
  return topicLabel(topic, isYouthAge(birthYear, now));
}

interface Lens { key: TopicKey; palace: string; cat: 'money' | 'work' | 'health'; fortuneKey: CatKey }
function lensOf(topic: TopicId, youth: boolean): Lens {
  if (topic === 'money') return { key: 'money', palace: '財帛', cat: 'money', fortuneKey: '財運' };
  if (topic === 'health') return { key: 'health', palace: '疾厄', cat: 'health', fortuneKey: '健康' };
  return { key: youth ? 'study' : 'work', palace: '官祿', cat: 'work', fortuneKey: '工作' };
}

function brightShow(star: string, b: string): string {
  const m = K.main[star];
  if (isGood(b)) return `亮度「${b}」：${m?.rise ?? '特質比較容易發揮'}。`;
  if (isBad(b)) return `亮度「${b}」：${m?.fall ?? '特質比較不容易發揮'}；需要多靠後天的經營與準備來補強。`;
  if (b) return `亮度「${b}」：力量中等，優缺點都不會太極端，後天怎麼經營差別會很明顯。`;
  return '';
}

function mainStarBullet(star: { name: string; brightness: string }, lens: Lens, palaceLabel: string, extra = ''): TopicBullet {
  const name = star.name; const b = star.brightness;
  const meaning = lens.key === 'study' ? `${STUDY_MEANING[name] ?? ''}` : soften(STARS[name]?.palaces[lens.palace] ?? `${name}在${pal(lens.palace)}的影響依整張盤的配置而定`);
  return {
    label: `${palaceLabel}・${name}${b ? `（${b}）` : ''}${extra}`,
    tone: isGood(b) ? 'good' : isBad(b) ? 'bad' : 'info',
    meaning: plainEnd(meaning) + '。',
    show: brightShow(name, b) || undefined,
    tip: MAIN_TIPS[name]?.[lens.key] ?? K.palaces[lens.palace]?.act ?? '',
  };
}

const MINOR_KB = (n: string) => K.stars[n];
const EXTRA_MINOR = ['祿存', '天馬'];
function locOf(i: number, from: number, c: ZChart): string {
  if (i === from) return '本宮';
  const p = c.palaces[i];
  return i === opposite(from) ? `對宮${pal(p.name)}` : `三合${pal(p.name)}`;
}

/** 本宮與三方四正的輔星／煞星（六吉六煞＋祿存天馬），一顆一條 */
function minorBullets(c: ZChart, i: number, lens: Lens, onlyNames?: string[]): TopicBullet[] {
  const out: TopicBullet[] = [];
  for (const idx of sanfang(i)) {
    for (const s of c.palaces[idx].minor) {
      if (onlyNames && !onlyNames.includes(s.name)) continue;
      const kb = MINOR_KB(s.name);
      const where = locOf(idx, i, c);
      if (kb) {
        const sha = ['擎羊', '陀羅', '火星', '鈴星', '地空', '地劫'].includes(s.name);
        const by = lens.key === 'study' && !sha ? (kb.by.work ?? kb.core) : (kb.by[lens.cat] ?? kb.core);
        out.push({
          label: `${where}見${s.name}${s.brightness ? `（${s.brightness}）` : ''}`,
          tone: sha ? 'bad' : 'good',
          meaning: `${s.name}${kb.core.replace(/^主/, '主')}。落在${where === '本宮' ? `${pal(lens.palace)}` : where}時，${plainEnd(by)}。`,
          show: sha ? (isGood(s.brightness) ? `亮度「${s.brightness}」，煞氣比較能轉成衝勁，影響相對溫和。` : s.brightness === '陷' ? '亮度落陷，這股力道比較不受控，更需要提早留心。' : undefined) : (isGood(s.brightness) ? `亮度「${s.brightness}」，這份助力相當有力。` : undefined),
          tip: plainEnd(kb.tip) + '。',
        });
      } else if (EXTRA_MINOR.includes(s.name) && MINOR[s.name]) {
        out.push({
          label: `${where}見${s.name}`, tone: 'info',
          meaning: plainEnd(MINOR[s.name].text.split('。')[0]) + '。',
          tip: s.name === '祿存' ? '穩定守成是它的長處，也別因為保守錯過合理的機會。' : '變動與奔波較多的時期，行程與花費留一點彈性。',
        });
      }
    }
  }
  return out;
}

/** 三方四正其他宮位（對宮、兩個三合）的主星，一宮一條，列出每顆星的亮度影響 */
function sanfangBullets(c: ZChart, i: number, lens: Lens): TopicBullet[] {
  const out: TopicBullet[] = [];
  for (const idx of sanfang(i).slice(1)) {
    const p = c.palaces[idx];
    if (!p.major.length) continue;
    const role = idx === opposite(i) ? '對宮' : '三合宮';
    const parts = p.major.map((s) => `${s.name}${s.brightness ? `（${s.brightness}）` : ''}：${isGood(s.brightness) ? (K.main[s.name]?.rise ?? '') : isBad(s.brightness) ? (K.main[s.name]?.fall ?? '') : STARS[s.name]?.keywords.slice(0, 3).join('、') ?? ''}`);
    const good = p.major.filter((s) => isGood(s.brightness)).length; const bad = p.major.filter((s) => isBad(s.brightness)).length;
    out.push({
      label: `${role}・${pal(p.name)}（${p.stem}${p.branch}）`,
      tone: good > bad ? 'good' : bad > good ? 'bad' : 'info',
      meaning: `${pal(p.name)}在你的${pal(lens.palace)}三方四正，會從旁支援或牽動這塊。${parts.join('；')}。`,
      tip: good >= bad ? (K.palaces[p.name]?.use ?? '把這份助力用在最在意的目標上。') : (K.palaces[p.name]?.act ?? '先做好備案再行動。'),
    });
  }
  return out;
}

function hereLabel(c: ZChart, idx: number, from: number): string { return idx === from ? `本宮` : locOf(idx, from, c); }

function birthHuaBullets(c: ZChart, i: number, lens: Lens, extraIdx: number[] = []): TopicBullet[] {
  const loc = starLocator(c); const set = new Set([...sanfang(i), ...extraIdx]);
  const out: TopicBullet[] = [];
  SIHUA[c.yearStem].forEach((star, k) => {
    const idx = loc[star]; if (idx === undefined || !set.has(idx)) return;
    const hua = HUA[k]; const p = c.palaces[idx];
    const where = sanfang(i).includes(idx) ? hereLabel(c, idx, i) : `${pal(p.name)}`;
    out.push({
      label: `生年${star}化${hua}・${where === '本宮' ? pal(p.name) : where}`,
      tone: hua === '忌' ? 'bad' : 'good',
      meaning: `${K.hua[hua]}。落在${pal(p.name)}：${plainEnd(FLY_MEANING[hua]?.[p.name] ?? '')}。${sanfang(i).includes(idx) ? `它在你的${pal(lens.palace)}三方四正，所以也會牽動${lens.key === 'study' ? '學習' : ''}這一塊。` : '這是學習環境的底色。'}`,
      tip: HUA_TIPS[hua][lens.key],
    });
  });
  return out;
}

function selfHuaBullets(c: ZChart, i: number, lens: Lens): TopicBullet[] {
  const out: TopicBullet[] = [];
  for (const s of c.palaces[i].major) for (const h of s.selfHua) out.push({ label: `${pal(lens.palace)}・${s.name}自化${h}`, tone: h === '忌' ? 'bad' : 'info', meaning: HUA_SELF[h], tip: HUA_TIPS[h][lens.key] });
  return out;
}

function mainBullets(c: ZChart, i: number, lens: Lens, label: string): TopicBullet[] {
  const p = c.palaces[i];
  const borrow = p.major.length === 0;
  const stars = borrow ? c.palaces[opposite(i)].major : p.major;
  const out = stars.map((s) => mainStarBullet(s, lens, `${label}${borrow ? '（借對宮）' : ''}`));
  if (borrow && out.length) out[0].show = `${pal(p.name)}沒有主星，借對宮${pal(c.palaces[opposite(i)].name)}的星曜來看。` + (out[0].show ?? '');
  return out;
}

/** 先天底盤（一個主題的紫微條列） */
function natalGroups(c: ZChart, lens: Lens): TopicGroup[] {
  const i = palaceIndexFrom(c.soulIndex, lens.palace);
  const base: TopicBullet[] = [
    ...mainBullets(c, i, lens, `${pal(lens.palace)}`),
    ...selfHuaBullets(c, i, lens),
    ...sanfangBullets(c, i, lens),
    ...minorBullets(c, i, lens),
  ];
  const parentIdx = palaceIndexFrom(c.soulIndex, '父母');
  const hua = birthHuaBullets(c, i, lens, lens.key === 'study' ? [parentIdx] : []);
  const g: TopicGroup[] = [{ title: `紫微・${pal(lens.palace)}與三方四正（${c.palaces[i].stem}${c.palaces[i].branch}）`, bullets: [...base, ...hua] }];
  if (lens.key === 'study') {
    const pi = parentIdx; const pp = c.palaces[pi];
    const envBullets: TopicBullet[] = (pp.major.length ? pp.major : c.palaces[opposite(pi)].major).map((s) => ({
      label: `父母宮${pp.major.length ? '' : '（借對宮）'}・${s.name}${s.brightness ? `（${s.brightness}）` : ''}`,
      tone: isGood(s.brightness) ? 'good' as const : isBad(s.brightness) ? 'bad' as const : 'info' as const,
      meaning: plainEnd(soften(STARS[s.name]?.palaces['父母'] ?? '')) + '。',
      show: brightShow(s.name, s.brightness) || undefined,
      tip: `${K.palaces['父母'].act}。`,
    }));
    const envMinor = pp.minor.filter((s) => ['文昌', '文曲', '天魁', '天鉞', '左輔', '右弼'].includes(s.name)).map((s) => ({
      label: `父母宮見${s.name}`, tone: 'good' as const,
      meaning: `${s.name}${MINOR_KB(s.name).core}。在父母宮代表學習環境裡${plainEnd(MINOR_KB(s.name).by.kin)}。`, tip: plainEnd(MINOR_KB(s.name).tip) + '。',
    }));
    g.push({ title: `紫微・父母宮（學習環境與師長）`, note: '父母宮看的是父母、師長與文書考試，是孩子學習的「環境」。', bullets: [...envBullets, ...envMinor] });
  }
  return g;
}

const ELEM_BODY: Record<string, { sys: string; tip: string }> = {
  木: { sys: '肝膽、筋骨、眼睛與情緒的疏通', tip: '多做伸展，晚上十一點前入睡，心裡的事說出來別悶著' },
  火: { sys: '心血管、血壓、睡眠與精神的亢奮程度', tip: '少咖啡因與熬夜，安排規律的有氧運動，情緒上來時先深呼吸' },
  土: { sys: '脾胃、消化與肌肉', tip: '三餐定時定量，少甜膩，飯後走一走' },
  金: { sys: '肺、呼吸道、皮膚與大腸', tip: '換季保暖，空氣好的地方多散步，多攝取蔬果纖維' },
  水: { sys: '腎、泌尿、耳朵與骨骼、腰膝', tip: '多喝水、不憋尿，腰膝保暖，睡眠要充足' },
};
const ELS = ['木', '火', '土', '金', '水'];

function baziNatalGroup(b: BaZi): TopicGroup {
  const chars = b.pillars.flatMap((p) => [p.gan, p.zhi]);
  const cnt: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  for (const ch of chars) { const e = elementOfChar(ch); if (e) cnt[e]++; }
  const bullets: TopicBullet[] = [{
    label: `八字五行分布（日主${b.dayMaster}・${b.dmElement}）`, tone: 'info',
    meaning: `四柱八個字的五行：${ELS.map((e) => `${e}${cnt[e]}`).join('、')}。這是依你的出生年月日時看出的體質傾向，和紫微命盤是兩套獨立的系統。`,
    tip: '把它當成日常保養的參考方向就好，不必逐項對號入座。',
  }];
  for (const e of ELS) {
    const n = cnt[e]; const bd = ELEM_BODY[e];
    if (n === 0) bullets.push({ label: `${e}偏少（${n}）`, tone: 'info', meaning: `${e}對應${bd.sys}。八字裡沒有${e}，這些方面比較需要靠生活習慣主動照顧。`, tip: `${bd.tip}。` });
    else if (n >= 3) bullets.push({ label: `${e}偏多（${n}）`, tone: 'info', meaning: `${e}對應${bd.sys}。${e}的力量比較集中，這些方面平常「用得多」，要避免過頭。`, tip: `${bd.tip}。` });
  }
  if (bullets.length === 1) bullets.push({ label: '五行相對均衡', tone: 'good', meaning: '八個字的五行分布沒有特別缺或特別偏，體質傾向相對均衡。', tip: '維持規律作息與運動，就是最好的保養。' });
  const gr = elGradeOf(b.yongshen, b.dmElement);
  bullets.push({ label: `日主${b.dmElement}的保養重點`, tone: 'info', meaning: `日主五行${b.dmElement}對應${ELEM_BODY[b.dmElement].sys}，是你比較需要長期關照的方向（日主的喜忌分級：${gr.grade}）。`, tip: `${ELEM_BODY[b.dmElement].tip}。` });
  return { title: '八字・五行體質傾向（與紫微分開看）', note: '以下依八字五行，和上方紫微疾厄宮是兩套獨立的參考，不互相混算。', bullets };
}

function baziYearGroup(b: BaZi, year: number): TopicGroup {
  const gz = ganzhiOf(year, 7, 1).year; const g = gz[0]; const z = gz[1];
  const bullets: TopicBullet[] = [];
  for (const [ch, kind] of [[g, '天干'], [z, '地支']] as const) {
    const e = elementOfChar(ch); if (!e) continue;
    const gr = elGradeOf(b.yongshen, e).grade; const bd = ELEM_BODY[e];
    const support = gr === '喜用' || gr === '次喜';
    const heavy = gr === '忌' || gr === '輕忌';
    bullets.push({
      label: `${year}年${gz}・${kind}${ch}（${e}）`, tone: support ? 'good' : heavy ? 'bad' : 'info',
      meaning: `流年${kind}${ch}屬${e}，對你八字的喜忌分級是「${gr}」（${support ? '對你有利的五行' : heavy ? '對你比較不利的五行' : '影響中性的五行'}）。${e}對應${bd.sys}。${support ? '這一年對這些方面是偏支持的，身體比較容易調整回來。' : heavy ? `這一年${e}的力量比較容易過頭，這些方面多留一點心。` : '這一年對這些方面影響不大。'}`,
      tip: `${bd.tip}。`,
    });
  }
  return { title: `八字・${year}年（${gz}）五行（與紫微分開看）`, note: '流年干支五行與你八字喜忌的關係，只作為保養方向的參考。', bullets };
}

/** 流年層：流年疊宮、流年四化、流年星曜 */
function yearLayerGroup(c: ZChart, lens: Lens, label: string, year: number): TopicGroup {
  const h = horoscope(c, `${year}-7-1`); const y = h.yearly; const loc = starLocator(c);
  const i = palaceIndexFrom(c.soulIndex, lens.palace);
  const j = y.palaceNames.indexOf(lens.palace);
  const bullets: TopicBullet[] = [];
  const ynAtI = y.palaceNames[i];
  const dom = (n: string) => K.palaces[n]?.domain ?? '';
  bullets.push({
    label: `原局${pal(lens.palace)}今年疊在流年${pal(ynAtI)}`, tone: 'info',
    meaning: ynAtI === lens.palace ? `今年原局${pal(lens.palace)}和流年${pal(lens.palace)}重疊，${label}是這一年的焦點。` : `今年原局${pal(lens.palace)}同時是流年${pal(ynAtI)}，${label}會和「${dom(ynAtI)}」這些事連在一起。`,
    tip: `${K.palaces[ynAtI]?.act ?? '把今年的重點先排出優先順序'}。`,
  });
  if (j >= 0 && j !== i) {
    const pj = c.palaces[j];
    bullets.push({
      label: `流年${pal(lens.palace)}走到原局${pal(pj.name)}（${pj.stem}${pj.branch}）`, tone: 'info',
      meaning: `今年流年的${pal(lens.palace)}落在原局${pal(pj.name)}，${label}今年會多和「${dom(pj.name)}」有關。`,
      tip: `${K.palaces[pj.name]?.act ?? ''}。`,
    });
    bullets.push(...mainBullets(c, j, lens, `流年${pal(lens.palace)}`));
  }
  const union = new Set([...sanfang(i), ...(j >= 0 ? sanfang(j) : [])]);
  SIHUA[y.stem].forEach((star, k) => {
    const idx = loc[star]; if (idx === undefined || !union.has(idx)) return;
    const hua = HUA[k]; const yn = y.palaceNames[idx]; const rel = idx === i ? `直接落在原局${pal(lens.palace)}` : idx === j ? `落在流年${pal(lens.palace)}` : `落在${pal(c.palaces[idx].name)}，在${label}的三方四正`;
    bullets.push({
      label: `流年${star}化${hua}・${pal(c.palaces[idx].name)}（流年${pal(yn)}）`, tone: hua === '忌' ? 'bad' : 'good',
      meaning: `${K.hua[hua]}。今年${rel}：${plainEnd(FLY_MEANING[hua]?.[yn] ?? '')}。`,
      tip: HUA_TIPS[hua][lens.key],
    });
  });
  for (const idx of union) for (const st of (y.stars?.[idx] ?? [])) {
    const info = YEAR_STAR[st.name]; if (!info) continue;
    bullets.push({ label: `${st.name}・${pal(c.palaces[idx].name)}（流年${pal(y.palaceNames[idx])}）`, tone: ['流羊', '流陀'].includes(st.name) ? 'bad' : 'good', meaning: info.text, tip: info.tip[lens.key] });
  }
  return { title: `紫微・${year}年流年層（流年${y.stem}${y.branch}）`, note: `流年命宮走到原局${pal(c.palaces[y.index].name)}。`, bullets };
}

function partOf(c: ZChart, b: BaZi, topic: TopicId, id: TopicPart['id'], year: number, life?: LifeContext): TopicPart {
  const birthY = Number(c.solarDate.split('-')[0]);
  const youth = isYouthAge(birthY, year);
  const lens = lensOf(topic, youth);
  const label = topicLabel(topic, youth);
  const age = year - birthY;
  const natal = natalGroups(c, lens);
  const groups: TopicGroup[] = [];
  let score: TopicScore | undefined;
  let intro: string;
  const where = `${pal(lens.palace)}${lens.key === 'study' ? '與父母宮' : ''}`;
  if (id === 'natal') {
    intro = `先天${label}看的是命盤出生就帶來的傾向：看${where}與它的三方四正（對宮、兩個三合宮）的星曜、亮度與四化。今年約 ${age} 歲。`;
    groups.push(...natal);
    if (topic === 'health') groups.push(baziNatalGroup(b));
  } else {
    const r = fortune(c, b, 'year', { year, life: youthLife(life, youth) }, [lens.fortuneKey]);
    const x = r.cats.find((q) => q.key === lens.fortuneKey)!;
    score = { label: `${catDisplayLabel(lens.fortuneKey, youth)}指數`, score: x.score, rating: x.rating, summary: x.summary };
    intro = `${year}年（約 ${age} 歲）的${label}：先看這一年的流年層，再對照原局底盤。`;
    groups.push(yearLayerGroup(c, lens, label, year));
    if (topic === 'health') groups.push(baziYearGroup(b, year));
    groups.push(...natal.map((g) => ({ ...g, title: `原局底盤・${g.title}`, fold: true })));
  }
  for (const g of groups) for (const x of g.bullets) { x.meaning = dot(x.meaning); x.tip = dot(x.tip); }
  return { id, title: id === 'natal' ? '先天' : id === 'thisyear' ? '今年' : '明年', year, age, label, intro, score, groups };
}

export function topicData(c: ZChart, b: BaZi, topic: TopicId, life?: LifeContext, now = new Date().getFullYear()): TopicReportData {
  const parts = [partOf(c, b, topic, 'natal', now, life), partOf(c, b, topic, 'thisyear', now, life), partOf(c, b, topic, 'nextyear', now + 1, life)];
  const labels = [...new Set(parts.map((p) => p.label))];
  return { topic, label: labels.join('／'), parts, disclaimer: topic === 'health' ? HEALTH_NOTE : undefined };
}

const GRAD: Record<TopicId, string> = {
  money: 'radial-gradient(85% 70% at 100% 100%, rgba(255,255,255,.30) 0%, rgba(255,255,255,0) 60%), linear-gradient(150deg, #7A5A0C 0%, #9A7414 55%, #BC9222 100%)',
  career: 'radial-gradient(85% 70% at 100% 100%, rgba(255,255,255,.30) 0%, rgba(255,255,255,0) 60%), linear-gradient(150deg, #1A459E 0%, #2461C4 55%, #3B82E0 100%)',
  health: 'radial-gradient(85% 70% at 100% 100%, rgba(255,255,255,.30) 0%, rgba(255,255,255,0) 60%), linear-gradient(150deg, #166A2E 0%, #228A40 55%, #34A856 100%)',
};
/** 宮位分析副標（與「姻緣・夫妻宮分析」同樣以宮位為準；學業／事業都看官祿宮） */
export function topicPalaceSubtitle(topic: TopicId): string {
  return topic === 'money' ? '財帛宮分析' : topic === 'health' ? '疾厄宮分析' : '官祿宮分析';
}
export function topicGradient(t: TopicId) { return GRAD[t]; }

export function topicReport(c: ZChart, b: BaZi, topic: TopicId, life?: LifeContext, now = new Date().getFullYear()): Report & { topic: TopicReportData } {
  const data = topicData(c, b, topic, life, now);
  const built = buildTopicSections(c, b, topic, data, life);
  return { id: topic, title: `${data.label}報告`, subtitle: topicPalaceSubtitle(topic), star: built.star, gradient: GRAD[topic], sections: built.sections, schools: built.schools, headline: built.headline, reminders: built.reminders, remindTitle: `${data.parts[0].label}重點提醒`, topic: data };
}

const softAll = (s: string) => soften(s);
const bulletPara = (x: TopicBullet, health: boolean): Para => {
  const body = `${x.meaning}${x.show ? ` ${x.show}` : ''}\n小提醒：${x.tip}`;
  return { label: x.label, tone: x.tone, text: health ? softAll(body) : body };
};
const scorePara = (sc: TopicScore): Para => ({ label: `${sc.label}：${sc.rating}（${sc.score}分）`, tone: 'info', text: sc.summary });

/**
 * 與「姻緣」（夫妻宮分析）同一套結構：
 * 一句話總結 → 重點提醒 → 白話重點 → 〔主題〕特質（主星） → 宮位・輔佐煞曜與雜曜／四化與飛化／三方四正／格局
 * → 今年流年、明年流年 → 分派對讀（schools）。
 * 宮位分析主體直接沿用姻緣使用的 analyzePalace／plainFromPalace／analyzePalaceSchools；流年段落沿用主題區塊既有的流年層條列與既有分數。
 */
function buildTopicSections(c: ZChart, b: BaZi, topic: TopicId, data: TopicReportData, life?: LifeContext): { sections: Section[]; schools: SchoolBundle[]; headline: string; reminders: string[]; star: string } {
  const natal = data.parts.find((p) => p.id === 'natal')!;
  const years = data.parts.filter((p) => p.id !== 'natal');
  const youth = isYouthAge(Number(c.solarDate.split('-')[0]), natal.year);
  const lens = lensOf(topic, youth);
  const i = palaceIndexFrom(c.soulIndex, lens.palace);
  const p = c.palaces[i];
  const borrow = p.major.length === 0;
  const mains = borrow ? c.palaces[opposite(i)].major : p.major;
  const health = topic === 'health';
  const label = natal.label;
  const secs: Section[] = [];
  const plain = plainFromPalace(c, i, undefined, life);
  secs.push({ title: '白話重點', plain, paras: [] });
  const traitText = (name: string) => lens.key === 'study' ? `${STUDY_MEANING[name] ?? ''}。` : soften(STARS[name]?.palaces[lens.palace] ?? `${name}在${pal(lens.palace)}的影響依整張盤的配置而定。`);
  secs.push({ title: `${label}特質`, paras: mains.map((s) => ({
    label: s.name + (s.brightness || ''), tone: 'info',
    text: `${pal(lens.palace)}${borrow ? '無主星、借對宮' : '坐'}${s.name}：${traitText(s.name)}\n${lens.key === 'study' ? '學習風格' : label + '方面'}常見的傾向：${STARS[s.name]?.keywords.join('、') ?? ''}。`,
    cites: palaceStarLines(lens.palace, s.name).slice(0, 1),
  } as Para)) });
  const an = analyzePalace(c, i, undefined, {}, life);
  for (const t of ['輔佐煞曜與雜曜', '四化與飛化', '三方四正', '格局']) {
    for (const s of an.filter((x) => x.title === t)) secs.push(health ? { ...s, title: `${pal(lens.palace)}・${s.title}`, paras: s.paras.map((q) => ({ ...q, text: softAll(q.text) })) } : { ...s, title: `${pal(lens.palace)}・${s.title}` });
  }
  // 學業：父母宮（學習環境與師長）——沿用主題區塊既有條列
  for (const g of natal.groups.filter((g) => g.title.includes('父母宮'))) secs.push({ title: '父母宮（學習環境與師長）', paras: [...(g.note ? [{ tone: 'info', text: g.note } as Para] : []), ...g.bullets.map((x) => bulletPara(x, health))] });
  // 健康：八字五行另外一組，與紫微分開
  for (const g of natal.groups.filter((g) => g.title.startsWith('八字'))) secs.push({ title: g.title, paras: [...(g.note ? [{ tone: 'info', text: g.note } as Para] : []), ...g.bullets.map((x) => bulletPara(x, health))] });
  for (const yp of years) {
    const paras: Para[] = [];
    if (yp.score) paras.push(scorePara(yp.score));
    paras.push({ tone: 'info', text: yp.intro });
    for (const g of yp.groups.filter((g) => !g.fold)) {
      if (yp.groups.filter((q) => !q.fold).length > 1) paras.push({ label: g.title, tone: 'info', text: g.note ?? '' });
      else if (g.note) paras.push({ tone: 'info', text: g.note });
      paras.push(...g.bullets.map((x) => bulletPara(x, health)));
    }
    secs.push({ title: `${yp.year} ${yp.id === 'thisyear' ? '今年' : '明年'}流年・${yp.label}`, paras });
  }
  if (data.disclaimer) secs.push({ title: '健康提醒', paras: [{ tone: 'info', text: data.disclaimer }] });
  const reminders = [plain.good, plain.caution, plain.advice].map((s) => (s.split('。').find((x) => x.trim()) || '') + '。').filter((x) => x !== '。').map((s) => health ? softAll(s) : s);
  return { sections: secs, schools: [analyzePalaceSchools(c, i, undefined, {}, life)], headline: health ? softAll(plain.headline) : plain.headline, reminders, star: mains[0]?.name ?? lens.palace };
}

export function topicText(d: TopicReportData): string {
  return d.parts.map((p) => `【${p.id === 'natal' ? topicPalaceSubtitle(d.topic) : `${p.year} ${p.title}流年・${p.label}`}】\n${p.intro}\n` + (p.score ? `${p.score.label}：${p.score.rating}（${p.score.score}分）${p.score.summary}\n` : '') + p.groups.map((g) => `■ ${g.title}\n` + g.bullets.map((x) => `・${x.label}：${x.meaning}${x.show ? x.show : ''}小提醒：${x.tip}`).join('\n')).join('\n')).join('\n\n') + (d.disclaimer ? `\n\n${d.disclaimer}` : '');
}
