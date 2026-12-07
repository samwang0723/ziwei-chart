/**
 * 古籍參照：《三命通會》（明・萬民英，公版）。
 * 引文逐字摘錄自維基文庫，kb 與來源見 docs/bazi-analysis.md「古籍參照」；白話是本站自己的解讀，介面上分開標示。
 * 純顯示用，不影響任何分數。
 */
import TOPICS from '../../kb/sanmingTonghui.json';
import type { BaZi } from '../bazi';
import { BRANCH_ELEMENT } from '../consts';
import type { DerivedChart } from './chart';
import type { Element } from './score';
import type { YearRow } from './report';

export interface Quote {
  /** 原文，逐字 */
  text: string;
  /** 例：卷三・論空亡 */
  ref: string;
  url: string;
  /** 本站白話解讀（不是原文） */
  gloss: string;
  /** 小標，例：日時斷、格局 */
  tag?: string;
}

export interface RishiTable {
  items: Record<string, { t: string; j: number; g?: string; e?: Record<string, string> }>;
}

const T = TOPICS.quotes as Record<string, { text: string; juan: number; title: string; url: string; gloss: string }>;
const J = '一二三四五六七八九';
const WS = 'https://zh.wikisource.org/wiki/三命通會/卷';

function q(id: string, tag?: string): Quote | null {
  const v = T[id];
  if (!v) return null;
  return { text: v.text, ref: `卷${J[v.juan - 1]}・${v.title}`, url: encodeURI(v.url), gloss: v.gloss, tag };
}
const some = (a: (Quote | null)[]) => a.filter((x): x is Quote => !!x);
const sign = (ch: DerivedChart, zhi: string) => ch.wuxingScore[BRANCH_ELEMENT[zhi] as Element];

/** 空亡解讀：一則總論＋依日柱空亡地支的喜忌選一則（忌神逢空／喜神逢空）。 */
export function kongQuotes(ch: DerivedChart): Quote[] {
  const signs = ch.kongWang.map((z) => sign(ch, z));
  return some([
    q('kong-1'),
    signs.some((s) => s < 0) ? q('kong-ji') : null,
    signs.some((s) => s > 0) ? q('kong-xi') : null,
  ]).slice(0, 3);
}

/** 格局：依 bz.geju.name 取一則；月劫格沒有對應篇章，不引。 */
export function gejuQuotes(bz: BaZi): Quote[] {
  return some([q(`geju-${bz.geju.name}`, '格局')]);
}

export function dayunQuotes(): Quote[] {
  return some([q('dayun-1'), q('dayun-2')]);
}

/** 年卡用：最多兩則。沖→「有吉有凶」＋依被沖位置喜忌的條件句；三合→合吉神／凶神＋三字缺一不成局；都沒有時才看流年空亡。 */
export function yearQuotes(r: YearRow, ch: DerivedChart): Quote[] {
  const hits = r.ev.hits;
  const chong = hits.filter((h) => h.kind === '沖');
  const sanhe = hits.some((h) => h.kind === '三合');
  const out: (Quote | null)[] = [];
  if (chong.length) {
    out.push(q('chong-1'));
    if (!sanhe) {
      const target = chong.find((h) => h.dayZhi) ?? chong[0];
      const s = sign(ch, target.with);
      out.push(s < 0 ? q('chong-ji') : s > 0 ? q('chong-xi') : null);
    }
  }
  if (sanhe) {
    out.push(q('sanhe-1'));
    if (!chong.length) out.push(q('sanhe-2'));
  }
  if (!out.length) {
    const ky = r.ev.kong.find((k) => k.who === '流年' && !k.cleared);
    if (ky) out.push(ky.ji ? q('kong-ji') : q('kong-xi'));
  }
  return some(out).slice(0, 2);
}

/** 該節的來源連結。 */
export function rishiUrl(title: string, juan: number): string {
  return encodeURI(`${WS}${J[juan - 1]}#${title}`);
}

/** 日時斷：日柱＋時柱。回傳總論與該日柱條目（有收才給），每則附本站解讀。 */
export function rishiQuotes(bz: BaZi, table: RishiTable): Quote[] {
  const day = bz.pillars[2], hour = bz.pillars[3];
  if (!day?.gz || !hour?.gz) return [];
  const it = table.items[`${day.gan}|${hour.gz}`];
  if (!it) return [];
  const ref = `卷${J[it.j - 1]}・${it.t}`;
  const url = rishiUrl(it.t, it.j);
  const out: Quote[] = [];
  const special = RISHI_GLOSS[`${day.gz}|${hour.gz}`];
  if (it.g) {
    out.push({ text: it.g, ref, url, tag: '日時斷', gloss: special?.g ?? `這是古書依「${day.gan}日＋${hour.gz}時」整理的總論，看日主與時柱的十神、五行得氣。古書多半加上「通月氣」「柱中有托」之類條件，要月令與原局配合才成立，不能只憑日時下定論。` });
  }
  const e = it.e?.[day.gz];
  if (e) {
    out.push({ text: e, ref, url, tag: '日時斷', gloss: special?.e?.(bz) ?? `這一條是古書專門列給「${day.gz}日${hour.gz}時」的斷語。後面常接年、月支的條件，本站不替你對號入座，當作文化參考即可；古書語氣偏絕對，也不是定論。` });
  }
  return out;
}

/** 個別日時的白話（只有人工校對過的組合才有；其餘用通用說明）。 */
const RISHI_GLOSS: Record<string, { g?: string; e?: (bz: BaZi) => string }> = {
  '壬子|甲辰': {
    g: '「壬騎龍背」是古書的說法：壬水日主坐在辰（龍，水之庫）上，時干甲木是壬的食神（才華、輸出），古人把這看成才華與福氣的組合。原文接著強調要「通月氣」，也就是月令要配合；這裡只摘錄較溫和的前半，後面的句子已略去。這是文化參考，不影響分數。',
    e: (bz) => {
      const yz = bz.pillars[0].zhi, mz = bz.pillars[1].zhi;
      const pure = yz === '子' && mz === '子';
      return `這一條接著列了「純子年月」「巳酉」「亥」等條件，但原文沒有說明是指年支、月支還是別的位置。你的年支是${yz}、月支是${mz}，${pure ? '剛好是「純子年月」' : '不是「純子年月」'}，本站不替你對號入座，當作氛圍參考就好。古書語氣偏絕對（例如「大貴」），不是定論。`;
    },
  },
};
