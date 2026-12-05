import data from '../../kb/classics.json';
import type { Cite } from './types';
const K: any = data;
const QS = '紫微斗數全書';
export const classics = K;
/** 《諸星問答論》某星的前 n 段 */
export function starQA(star: string, n = 1): Cite[] {
  const secs = K.starQA[star] || [];
  return secs.slice(0, 1).flatMap((s: any) => s.lines.filter((l: string) => !/^歌曰|^又曰/.test(l)).slice(0, n).map((t: string) => ({ book: QS, chapter: s.chapter, text: t })));
}
/** 卷二命宮：某星坐某支的條文 */
export function mingBranch(star: string, branch: string): Cite[] {
  const o = K.mingStar[star]; if (!o) return [];
  return o.branch.filter((b: any) => b.branches.includes(branch)).map((b: any) => ({ book: QS, chapter: '卷二·一 命宮', text: b.text }));
}
export function mingGeneral(star: string, n = 2): Cite[] { const o = K.mingStar[star]; return o ? o.general.slice(0, n).map((t: string) => ({ book: QS, chapter: '卷二·一 命宮', text: t })) : []; }
export function mingVerse(star: string, kind: 'male' | 'female' | 'limit', n = 2): Cite[] {
  const o = K.mingStar[star]; if (!o) return [];
  const ch = { male: '入男命吉凶訣', female: '入女命吉凶訣', limit: '入限吉凶訣' }[kind];
  return o[kind].slice(0, n).map((t: string) => ({ book: QS, chapter: `卷二·一 命宮·${star}${ch}`, text: t }));
}
export function palaceStarLines(palace: string, star: string): Cite[] {
  const o = K.palaceStar[palace]; if (!o) return [];
  return (o.stars[star] || []).map((t: string) => ({ book: QS, chapter: '卷二·' + o.chapter.replace('卷二·', ''), text: t }));
}
export function ditian(stem: string): Cite[] { const d = K.ditian[stem]; return [{ book: '滴天髓闡微', chapter: '通神論·天干', text: d.verse }]; }
export function ditianNote(stem: string): string { return K.ditian[stem].note; }
export function ditianMisc(key: string, chapter = '六親論／通神論'): Cite[] { const t = K.ditianMisc[key]; return t ? [{ book: '滴天髓闡微', chapter, text: t }] : []; }
export function qiongtong(stem: string, month: number, n = 1): Cite[] {
  const p = K.qiongtong[stem]?.[month]; if (!p) return [];
  const el = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' }[stem];
  return p.slice(0, n).map((t: string) => ({ book: '窮通寶鑑', chapter: `論${stem}${el}`, text: t }));
}
export function ziping(chapterPrefix: string, n = 1): Cite[] {
  const key = Object.keys(K.ziping).find((k) => k.replace(/\s/g, '').includes(chapterPrefix.replace(/\s/g, '')));
  if (!key) return [];
  return K.ziping[key].slice(0, n).map((t: string) => ({ book: '子平真詮', chapter: key, text: t }));
}
export function sanming(section: string, n = 2, start = 0): Cite[] {
  const s = K.sanming[section]; if (!s) return [];
  return [{ book: '三命通會', chapter: section, text: s.slice(start, start + n).join('') }];
}
/** 在賦文中找含關鍵字的句子 */
export function fuSentence(fu: string, keyword: string): Cite[] {
  const t: string = K.fu[fu] || '';
  const sents = t.split(/(?<=[。])/);
  const hit = sents.find((s) => s.includes(keyword));
  return hit ? [{ book: '紫微斗數全書', chapter: fu, text: hit.trim() }] : [];
}

export function yuanhai(chapter: string, n = 1): Cite[] {
  const key = Object.keys(K.yuanhai || {}).find((k) => k.replace(/\s/g, '').includes(chapter.replace(/\s/g, '')));
  if (!key) return [];
  return K.yuanhai[key].slice(0, n).map((text: string) => ({ book: '淵海子平', chapter: key, text }));
}
export function shenfeng(chapter: string, n = 1): Cite[] {
  const key = Object.keys(K.shenfeng || {}).find((k) => k.replace(/\s/g, '').includes(chapter.replace(/\s/g, '')));
  if (!key) return [];
  return K.shenfeng[key].slice(0, n).map((text: string) => ({ book: '神峰通考', chapter: key, text }));
}
export function ditianRen(key: string): Cite[] {
  const o = K.ditianRen?.[key]; if (!o) return [];
  const out: Cite[] = [];
  if (o.verse) out.push({ book: '滴天髓闡微', chapter: key, text: o.verse });
  if (o.ren) out.push({ book: '滴天髓闡微', chapter: `${key}・任鐵樵注`, text: o.ren });
  return out;
}
export function tiaohouOf(stem: string, month: number): { yong: string[]; text: string } | undefined {
  return K.tiaohou?.[stem]?.[month];
}
export function lizhong(keyword: string): Cite[] {
  const hit = (K.lizhong || []).find((t: string) => t.includes(keyword));
  return hit ? [{ book: '李虛中命書', chapter: '四庫全書本', text: hit.slice(0, 180) }] : [];
}
export function yuzhao(keyword: string): Cite[] {
  const hit = (K.yuzhao || []).find((t: string) => t.includes(keyword));
  return hit ? [{ book: '玉照定真經', chapter: '四庫全書本', text: hit.slice(0, 180) }] : [];
}
