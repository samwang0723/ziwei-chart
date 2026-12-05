import data from '../../kb/classics.json';
import type { Cite } from './types';
const K: any = data;
const QS = '紫微斗數全書';
export const classics = K;
/** 《諸星問答論》某星的前 n 段 */
export function starQA(star: string, n = 1): Cite[] {
  const secs = K.starQA[star] || [];
  const mine = star.startsWith('化') ? `這一段在說明「${star}」這個標記的意義；你盤中凡是出現${star}的地方，都可以用這個角度理解。` : `你的盤中有${star}。這一段是在介紹${star}這顆星本身的性格與作用，是理解你這顆星的背景。`;
  return secs.slice(0, 1).flatMap((s: any) => s.lines.filter((l: string) => !/^歌曰|^又曰/.test(l)).slice(0, n).map((t: string) => ({ book: QS, chapter: s.chapter, text: t, mine })));
}
/** 卷二命宮：某星坐某支的條文 */
export function mingBranch(star: string, branch: string): Cite[] {
  const o = K.mingStar[star]; if (!o) return [];
  return o.branch.filter((b: any) => b.branches.includes(branch)).map((b: any) => ({ book: QS, chapter: '卷二·一 命宮', text: b.text, mine: `你的命宮（或借用的對宮）在${branch}宮，主星是${star}，正好是這一條所對應的組合。` }));
}
export function mingGeneral(star: string, n = 2): Cite[] { const o = K.mingStar[star]; return o ? o.general.slice(0, n).map((t: string) => ({ book: QS, chapter: '卷二·一 命宮', text: t, mine: `你的命宮主星是${star}，這是古人對${star}坐命的總評；實際表現還要看廟旺與其他星曜。` })) : []; }
export function mingVerse(star: string, kind: 'male' | 'female' | 'limit', n = 2): Cite[] {
  const o = K.mingStar[star]; if (!o) return [];
  const ch = { male: '入男命吉凶訣', female: '入女命吉凶訣', limit: '入限吉凶訣' }[kind];
  const mine = { male: `這是針對男命${star}坐命的歌訣；若你是男命，可以直接對照。`, female: `這是針對女命${star}坐命的歌訣；若你是女命，可以直接對照。`, limit: `大限走到${star}所在的宮位時，可以拿這句當作那十年的參考。` }[kind];
  return o[kind].slice(0, n).map((t: string) => ({ book: QS, chapter: `卷二·一 命宮·${star}${ch}`, text: t, mine }));
}
export function palaceStarLines(palace: string, star: string): Cite[] {
  const o = K.palaceStar[palace]; if (!o) return [];
  return (o.stars[star] || []).map((t: string) => ({ book: QS, chapter: '卷二·' + o.chapter.replace('卷二·', ''), text: t, mine: `你的${palace}宮有${star}，這句就是在說${star}在${palace}宮的表現。` }));
}
export function ditian(stem: string): Cite[] { const d = K.ditian[stem]; return [{ book: '滴天髓闡微', chapter: '通神論·天干', text: d.verse, mine: `你的日主是${stem}，這段是《滴天髓》對${stem}性情與喜忌的描述。` }]; }
export function ditianNote(stem: string): string { return K.ditian[stem].note; }
export function ditianMisc(key: string, chapter = '六親論／通神論'): Cite[] { const t = K.ditianMisc[key]; return t ? [{ book: '滴天髓闡微', chapter, text: t, mine: `這是《滴天髓》談「${key}」的重點，用來理解你八字中相關的部分。` }] : []; }
export function qiongtong(stem: string, month: number, n = 1): Cite[] {
  const p = K.qiongtong[stem]?.[month]; if (!p) return [];
  const el = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' }[stem];
  return p.slice(0, n).map((t: string) => ({ book: '窮通寶鑑', chapter: `論${stem}${el}`, text: t, mine: `你是${stem}日主、生在農曆${month}月，這一段正是《窮通寶鑑》為這個日主配這個月份寫的調候建議。` }));
}
export function ziping(chapterPrefix: string, n = 1): Cite[] {
  const key = Object.keys(K.ziping).find((k) => k.replace(/\s/g, '').includes(chapterPrefix.replace(/\s/g, '')));
  if (!key) return [];
  return K.ziping[key].slice(0, n).map((t: string) => ({ book: '子平真詮', chapter: key, text: t, mine: `這一段出自《子平真詮》「${key.replace(/^[一二三四五六七八九十]+[．、]\s*/, '')}」，是子平派判斷你八字格局與用神的基本原則。` }));
}
export function sanming(section: string, n = 2, start = 0): Cite[] {
  const s = K.sanming[section]; if (!s) return [];
  return [{ book: '三命通會', chapter: section, text: s.slice(start, start + n).join(''), mine: `這一段談「${section.replace(/^論/, '')}」，用來輔助理解你八字中相關的部分，只當參考，不蓋過格局與用神。` }];
}
/** 在賦文中找含關鍵字的句子 */
export function fuSentence(fu: string, keyword: string): Cite[] {
  const t: string = K.fu[fu] || '';
  const sents = t.split(/(?<=[。])/);
  const hit = sents.find((s) => s.includes(keyword));
  return hit ? [{ book: '紫微斗數全書', chapter: fu, text: hit.trim(), mine: `這句出自〈${fu}〉，和你盤中的「${keyword}」相關。` }] : [];
}

export function yuanhai(chapter: string, n = 1): Cite[] {
  const key = Object.keys(K.yuanhai || {}).find((k) => k.replace(/\s/g, '').includes(chapter.replace(/\s/g, '')));
  if (!key) return [];
  return K.yuanhai[key].slice(0, n).map((text: string) => ({ book: '淵海子平', chapter: key, text, mine: `這一段出自《淵海子平》「${key}」，是子平派判斷你八字相關面向的傳統說法。` }));
}
export function shenfeng(chapter: string, n = 1): Cite[] {
  const key = Object.keys(K.shenfeng || {}).find((k) => k.replace(/\s/g, '').includes(chapter.replace(/\s/g, '')));
  if (!key) return [];
  return K.shenfeng[key].slice(0, n).map((text: string) => ({ book: '神峰通考', chapter: key, text, mine: `這一段出自《神峰通考》「${key}」，與你八字取用神、看病藥的思路相關。` }));
}
export function ditianRen(key: string): Cite[] {
  const o = K.ditianRen?.[key]; if (!o) return [];
  const out: Cite[] = [];
  const mine = `這是在談「${key}」的原則，用來判斷你八字的強弱與取用方向。`;
  if (o.verse) out.push({ book: '滴天髓闡微', chapter: key, text: o.verse, mine });
  if (o.ren) out.push({ book: '滴天髓闡微', chapter: `${key}・任鐵樵注`, text: o.ren, mine });
  return out;
}
export function tiaohouOf(stem: string, month: number): { yong: string[]; text: string } | undefined {
  return K.tiaohou?.[stem]?.[month];
}
export function lizhong(keyword: string): Cite[] {
  const hit = (K.lizhong || []).find((t: string) => t.includes(keyword));
  return hit ? [{ book: '李虛中命書', chapter: '四庫全書本', text: hit.slice(0, 180), mine: '這是早期命理的說法，作為歷史參考，和你的盤只有概念上的呼應。' }] : [];
}
export function yuzhao(keyword: string): Cite[] {
  const hit = (K.yuzhao || []).find((t: string) => t.includes(keyword));
  return hit ? [{ book: '玉照定真經', chapter: '四庫全書本', text: hit.slice(0, 180), mine: '這是古籍對神煞與德合的說法，和你盤中的相關標記互相參照即可。' }] : [];
}
