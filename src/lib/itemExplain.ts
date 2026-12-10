/**
 * 先天報告「六大人生面向」逐項白話解釋：
 * 每個特質／盲點項目（例如「官祿見地空」「財帛貪狼生年化忌」）都產生各自的說明，
 * 組成＝星曜意義（kb/itemMeaning.json 的 stars／main／hua）＋宮位領域（palaces）＋實務建議；
 * 常見組合另有手寫條目（combos），優先採用。只產生文字，不碰任何分數或計算。
 */
import KB from '../kb/itemMeaning.json';
import { STARS } from '../kb/stars';
import { FLY_MEANING } from '../kb/palaces';
import { JI_STAR_FLAVOR } from '../kb/sihuaJi';
import { PALACE_ORDER } from './consts';

export type ItemSpec =
  | { kind: 'birthHua'; palace: string; star: string; hua: '祿' | '權' | '科'; brightness?: string }
  | { kind: 'birthJi'; palace: string; star: string; brightness?: string }
  | { kind: 'inLu'; palace: string; star: string }
  | { kind: 'selfJi'; palace: string; star: string }
  | { kind: 'lucky'; palace: string; star: string; brightness?: string }
  | { kind: 'sha'; palace: string; star: string; brightness?: string }
  | { kind: 'bright'; palace: string; star: string; brightness: string }
  | { kind: 'dim'; palace: string; star: string; brightness: string }
  | { kind: 'mingJiIn'; palace: string }
  | { kind: 'mingJiClash'; palace: string };

export interface ReportItem { label: string; text: string; tone: 'good' | 'bad' }

type PalaceKb = { domain: string; act: string; use: string };
type StarKb = { core: string; tip: string; by: Record<string, string> };
const K = KB as unknown as {
  cats: Record<string, string>; palaces: Record<string, PalaceKb>; brightness: Record<string, string>; hua: Record<string, string>;
  main: Record<string, { rise: string; fall: string }>; stars: Record<string, StarKb>; combos: Record<string, string>;
};
export const ITEM_KB = K;

const pl = (n: string) => (n === '命宮' ? '命宮' : `${n}宮`);
const strip = (s: string) => s.replace(/。$/, '');
const oppositeName = (n: string) => PALACE_ORDER[(PALACE_ORDER.indexOf(n as never) + 6) % 12];
const isGoodBright = (b?: string) => b === '廟' || b === '旺';

/** 項目標題（與報告上顯示的一致） */
export function itemLabel(s: ItemSpec): string {
  switch (s.kind) {
    case 'birthHua': return `${s.palace}有${s.star}生年化${s.hua}`;
    case 'birthJi': return `${s.palace}${s.star}生年化忌`;
    case 'inLu': return `${s.palace}${s.star}得對宮向心祿`;
    case 'selfJi': return `${s.palace}${s.star}自化忌`;
    case 'lucky': case 'sha': return `${s.palace}見${s.star}${s.brightness ? `（${s.brightness}）` : ''}`;
    case 'bright': case 'dim': return `${s.palace}${s.star}${s.brightness}`;
    case 'mingJiIn': return `命宮化忌入${s.palace}`;
    case 'mingJiClash': return `命宮化忌沖${s.palace}`;
  }
}
const comboKey = (s: ItemSpec): string => (s.kind === 'lucky' || s.kind === 'sha' ? `${s.palace}見${s.star}` : s.kind === 'dim' ? `${s.palace}${s.star}${s.brightness}` : '');

/** 這顆星在這個宮位的具體表現：主星用 stars.ts 的各宮解說，輔星／煞星用 itemMeaning 的分類說明 */
function starShow(star: string, palace: string): string {
  const m = STARS[star]?.palaces?.[palace];
  if (m) return strip(m);
  const by = K.stars[star]?.by?.[K.cats[palace]];
  return by ? strip(by) : `${star}在${pl(palace)}的影響會依整張盤的配置而定`;
}

/** 煞星／輔星的亮度補充一句（亮度平、利、得時不多說） */
function brightNote(kind: 'sha' | 'lucky', star: string, b?: string): string {
  if (kind === 'sha') return isGoodBright(b) ? `${star}亮度在「${b}」，煞氣比較能轉成衝勁與魄力，影響相對溫和。` : b === '陷' ? `${star}亮度落陷，這股力道比較不受控，更需要提早留心。` : '';
  return b === '陷' || b === '不' ? `${star}亮度偏弱，助力不一定穩定出現，記得自己也要主動爭取。` : isGoodBright(b) ? `${star}亮度在「${b}」，這份助力相當有力。` : '';
}

/** 產生一個項目的白話解釋（2–4 句） */
export function explainItem(s: ItemSpec): string {
  const P = K.palaces[s.palace];
  if (!P) return '';
  const combo = K.combos[comboKey(s)];
  const bNote = (s.kind === 'sha' || s.kind === 'lucky') ? brightNote(s.kind, s.star, s.brightness) : '';
  if (combo) return combo + bNote;
  switch (s.kind) {
    case 'sha': case 'lucky': {
      const st = K.stars[s.star];
      const cat = K.cats[s.palace];
      return `${s.star}${st.core}。落在${pl(s.palace)}（${P.domain}）：${strip(st.by[cat])}。實務上${st.tip}；${s.kind === 'sha' ? P.act : P.use}。${bNote}`;
    }
    case 'birthHua': {
      const fm = FLY_MEANING[s.hua]?.[s.palace] ?? '';
      return `${s.star}化${s.hua}，${K.hua[s.hua]}。落在${pl(s.palace)}（${P.domain}）：${fm}${starShow(s.star, s.palace)}。實務上${P.use}。`;
    }
    case 'birthJi': {
      const fm = FLY_MEANING['忌']?.[s.palace] ?? '';
      const fl = JI_STAR_FLAVOR[s.star];
      const soft = isGoodBright(s.brightness) ? `好在${s.star}亮度在「${s.brightness}」，忌的壓力相對溫和。` : '';
      return `${s.star}化忌，${K.hua['忌']}${fl ? `；這個忌${fl}` : ''}。落在${pl(s.palace)}（${P.domain}）：${fm}${soft}實務上${P.act}。`;
    }
    case 'inLu': {
      return `${s.star}得對宮向心祿，意思是對宮宮干的化祿飛進${pl(s.palace)}，正好落在${s.star}身上。在${P.domain}這一塊，容易有外來的機會與資源自己送上門。${starShow(s.star, s.palace)}。實務上${P.use}。`;
    }
    case 'selfJi': {
      const fl = JI_STAR_FLAVOR[s.star];
      return `${s.star}自化忌，是這一宮的天干剛好讓${s.star}自己化忌，能量像是用出去又散掉。在${pl(s.palace)}（${P.domain}）常見的是前期投入很多、中途放手或不了了之，或時而在意、時而灰心${fl ? `，${fl}` : ''}。實務上${P.act}，事情開始前先想好做到哪裡算完成。`;
    }
    case 'bright': {
      const r = K.main[s.star]?.rise ?? '特質比較容易發揮';
      return `${s.star}在${pl(s.palace)}（${P.domain}），${K.brightness[s.brightness] ?? ''}，${r}。在這一宮的表現是：${starShow(s.star, s.palace)}。實務上${P.use}。`;
    }
    case 'dim': {
      const f = K.main[s.star]?.fall ?? '特質比較不容易發揮';
      return `${s.star}在${pl(s.palace)}（${P.domain}），${K.brightness[s.brightness] ?? ''}，${f}。在這一宮原本的特質是：${starShow(s.star, s.palace)}；亮度不足時，這些會打點折扣，需要靠後天多費心。實務上${P.act}。`;
    }
    case 'mingJiIn':
      return `命宮宮干的化忌飛入${pl(s.palace)}（${P.domain}），表示你特別在意、放不下這一塊，容易反覆琢磨、凡事想親自顧好。這份在意讓你對這件事很用心，但也容易給自己壓力。實務上${P.act}；覺得放不下時，先分辨是「真的需要處理」還是「只是在擔心」。`;
    case 'mingJiClash': {
      const o = oppositeName(s.palace);
      return `命宮宮干的化忌飛到${pl(o)}，對沖到${pl(s.palace)}（${P.domain}），意思是你在意的事會牽動這一塊，遇到相關的事情時，心情或狀況比較容易起伏。實務上${P.act}；有狀況時先安頓情緒，再處理事情。`;
    }
  }
}
export function makeItem(s: ItemSpec): ReportItem {
  return { label: itemLabel(s), text: explainItem(s), tone: s.kind === 'birthHua' || s.kind === 'inLu' || s.kind === 'lucky' || s.kind === 'bright' ? 'good' : 'bad' };
}
