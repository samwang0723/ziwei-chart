/**
 * 今年／明年報告「強弱時期說明」「自身運勢摘要」的條列化。
 * 只把已經產生好的文字拆成一條一條（同一個依據的「說明」與「建議」合成一條），不改任何文字內容與分數。
 */
export interface TrendBullet {
  /** 依據標籤，例如「命宮雙祿會照（3個吉格疊加 ×2.2）」；沒有標籤的句子（總評、時期提示）為空 */
  label?: string;
  /** 這個依據的說明 */
  text: string;
  /** 同一個依據附帶的建議（原本接在說明後面的建議條） */
  tips: string[];
}

const REL_NOTE = /^（相對於全年算是比較[^）]*月份）$/;
const LABEL = /^((?:〔[^〕]{1,8}〕)?[^。；：\n]{1,60})：(.+)$/s;
const TREND_MONTHS = /^(農曆[^、。]+(?:、農曆[^、。]+)*)是比較順的時期，(農曆[^、。]+(?:、農曆[^、。]+)*)則要放慢腳步。$/;
const TROUBLE_MONTHS = /^特別是(農曆[^、。]+(?:、農曆[^、。]+)*，容易覺得事情卡卡的。)$/;
const DO_MONTHS = /^(想推進重要的事，優先排在)(農曆[^、。]+(?:、農曆[^、。]+)*)(。)$/;
const AVOID_MONTHS = /^(農曆[^、。]+(?:、農曆[^、。]+)*)(盡量不要做重大決定。)$/;

const norm = (s: string) => s.replace(/[。！？\s]+$/g, '');

/** 把一段文字拆成條列；同一依據重複出現時，後面的併入前一條當作建議 */
export function toTrendBullets(text: string, opts?: { splitSemicolon?: boolean }): TrendBullet[] {
  const lines = (text || '').split('\n').map((s) => s.trim()).filter(Boolean);
  const out: TrendBullet[] = [];
  const byLabel = new Map<string, TrendBullet>();
  for (const raw of lines) {
    if (REL_NOTE.test(raw)) continue; // 相對說明改掛在月份標題旁
    const pieces = opts?.splitSemicolon ? splitActions(raw) : [raw];
    for (const piece of pieces) {
      const m = piece.match(LABEL);
      if (m) {
        const label = m[1].trim();
        const body = m[2].trim();
        const prev = byLabel.get(label);
        if (prev) {
          if (norm(body) && norm(body) !== norm(prev.text) && !prev.tips.some((t) => norm(t) === norm(body))) prev.tips.push(body);
          continue;
        }
        const b: TrendBullet = { label, text: body, tips: [] };
        byLabel.set(label, b);
        out.push(b);
        continue;
      }
      out.push(...splitTrendSentence(piece));
    }
  }
  return out;
}

/** 「最適合做／不適合做」：以「；」串起來的幾個行動各成一條，句尾的月份提示另成一條 */
function splitActions(line: string): string[] {
  const tailRe = /(想推進重要的事，優先排在農曆[^。]*。|農曆[^。]*盡量不要做重大決定。)$/;
  const tm = line.match(tailRe);
  const body = tm ? line.slice(0, line.length - tm[0].length) : line;
  const items = body.split('；').map((s) => s.trim().replace(/。$/, '')).filter(Boolean).map((s) => `${s}。`);
  return tm ? [...items, tm[0]] : items;
}

/** 時期提示：比較順／要放慢的月份各自成一條 */
function splitTrendSentence(line: string): TrendBullet[] {
  let m = line.match(TREND_MONTHS);
  if (m) return [{ label: m[1], text: '比較順的時期。', tips: [] }, { label: m[2], text: '要放慢腳步的時期。', tips: [] }];
  m = line.match(TROUBLE_MONTHS);
  if (m) return [{ text: `特別是${m[1]}`, tips: [] }];
  m = line.match(DO_MONTHS);
  if (m) return [{ text: m[0], tips: [] }];
  m = line.match(AVOID_MONTHS);
  if (m) return [{ text: m[0], tips: [] }];
  return [{ text: line, tips: [] }];
}

/** 取出「（相對於全年算是比較…的月份）」這類相對說明，掛在月份標題旁 */
export function relativeNote(text: string): string {
  const m = (text || '').match(/（相對於全年算是比較[^）]*月份）/);
  return m ? m[0] : '';
}
