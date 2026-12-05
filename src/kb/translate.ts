/**
 * 古籍引文的白話翻譯（資料層，不寫死在畫面裡）。
 * 翻譯以「一句」為單位，鍵為正規化後的雜湊；translations.json 由 translations-src/*.tsv 經 scripts/build-translations.mjs 產生。
 * 一段引文的白話 = 各句白話依序相接；只要有一句沒有翻譯，整段視為「尚無白話」。
 */
import T from './translations.json';
import { tkey, splitSentences } from './tkey';

export { tkey, normQuote, splitSentences } from './tkey';
const TABLE = T as Record<string, string>;
export const sentenceBai = (s: string): string | undefined => TABLE[tkey(s)];
export function bai(text: string): string | undefined {
  const ss = splitSentences(text);
  if (!ss.length) return undefined;
  const out: string[] = [];
  for (const s of ss) { const b = sentenceBai(s); if (!b) return undefined; out.push(b); }
  return out.join('');
}
export const translationCount = () => Object.keys(TABLE).length;
/** 段落中夾帶的「古語」（6 字以上、且有白話翻譯者） */
export function inlineQuotes(text: string): { q: string; bai: string }[] {
  const out: { q: string; bai: string }[] = [];
  for (const m of text.matchAll(/「([^「」]{6,})」/g)) { const b = bai(m[1]); if (b && !out.some((o) => o.q === m[1])) out.push({ q: m[1], bai: b }); }
  return out;
}
