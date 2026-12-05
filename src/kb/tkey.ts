/** 引文白話翻譯的鍵：以「一句」為單位，正規化後取 53 位元雜湊（cyrb53）。 */
const VAR: Record<string, string> = { 爲: '為', 衆: '眾', 裏: '裡', 里: '裡', 衝: '沖', 剋: '克', 臺: '台', 於: '于', 溼: '濕', 癡: '痴', 着: '著', 麪: '面', 迴: '回' };
export const normQuote = (s: string) => s.replace(/[\s，。、；：？！「」『』（）“”‘’,.;:?!()\-—…·]/g, '').replace(/./gu, (c) => VAR[c] ?? c);
export function tkey(text: string): string {
  const s = normQuote(text);
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const ch = s.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
/** 依句號／驚嘆號／問號切句（保留標點）；沒有句末標點的整段視為一句 */
export const splitSentences = (t: string): string[] => (t.match(/[^。！？]+[。！？]?/g) ?? []).filter((p) => normQuote(p).length > 0);
