/**
 * 把函式庫（lunar-javascript 等）輸出的簡體，轉成台灣繁體顯示字。
 * 節日先走台灣用語對照；其餘再用 OpenCC cn→tw，並保住斗數、天干等命理用字。
 */
import { Converter } from 'opencc-js';

const s2tw = Converter({ from: 'cn', to: 'tw' });

/** 簡體（或簡轉後）→ 台灣用語；null 表示不要顯示（中國大陸政治節日等）。 */
const FESTIVAL_MAP: Record<string, string | null> = {
  圣诞节: '聖誕節',
  平安夜: '平安夜',
  元旦节: '元旦',
  春节: '春節',
  除夕: '除夕',
  元宵节: '元宵節',
  端午节: '端午節',
  中秋节: '中秋節',
  重阳节: '重陽節',
  七夕节: '七夕',
  七夕: '七夕',
  中元节: '中元節',
  下元节: '下元節',
  腊八节: '臘八節',
  龙头节: '龍頭節',
  寒食节: '寒食節',
  母亲节: '母親節',
  妇女节: '婦女節',
  劳动节: '勞動節',
  植树节: '植樹節',
  情人节: '情人節',
  白色情人节: '白色情人節',
  愚人节: '愚人節',
  万圣节: '萬聖節',
  万圣夜: '萬聖夜',
  // 大陸專屬或日期與台灣不同，改由台灣節日表補上
  建党节: null,
  建軍節: null,
  建军节: null,
  青年节: null,
  国庆节: null,
  國慶節: null,
  教师节: null,
  儿童节: null,
  父亲节: null,
  香港回归纪念日: null,
  国家公祭日: null,
  教師節: null,
  兒童節: null,
  父親節: null,
  建黨節: null,
  青年節: null,
};

const HIDE_SUB = /建黨|建党|建軍|建军|國慶節|国庆节|香港回歸|香港回归|國家公祭|国家公祭|毛澤東|毛泽东|周恩來|周恩来|鄧小平|邓小平|列寧|列宁|馬克思|马克思|中國人民警察|中国人民警察/;

/** 日曆條優先顯示的節慶（轉繁之後）。其餘國際日不佔那一格。 */
const PREFERRED = new Set([
  '聖誕節', '平安夜', '元旦', '春節', '除夕', '元宵節', '端午節', '中秋節', '重陽節', '七夕', '中元節', '下元節',
  '臘八節', '龍頭節', '寒食節', '清明', '冬至', '尾牙', '祭灶日', '小年',
  '母親節', '父親節', '婦女節', '勞動節', '植樹節', '兒童節', '教師節', '和平紀念日', '雙十國慶',
  '情人節', '白色情人節', '愚人節', '萬聖節', '萬聖夜',
]);

/** 轉換時先佔住、避免 OpenCC 把命理用字改壞（例如斗數→鬥數）。 */
const PROTECT = /紫微斗數|斗數|北斗|南斗|天斗|天干地支|天干|地支|干支|十干|日干|月干|年干|時干|乙丑|丁丑|己丑|辛丑|癸丑|丑時|丑月|丑年|丑日|鄉里|故里/g;

const TAIWAN_PHRASE: Record<string, string> = {
  軟件: '軟體',
  網絡: '網路',
  信息: '資訊',
  視頻: '影片',
  默認: '預設',
};

export function toTw(s: string): string {
  if (!s) return s;
  const held: string[] = [];
  let t = s.replace(PROTECT, (m) => {
    held.push(m);
    return `\u0000${held.length - 1}\u0000`;
  });
  t = s2tw(t);
  t = t.replace(/\u0000(\d+)\u0000/g, (_, i) => held[Number(i)]);
  for (const [a, b] of Object.entries(TAIWAN_PHRASE)) {
    if (a === b) continue;
    t = t.split(a).join(b);
  }
  return t;
}

function hideFest(name: string): boolean {
  if (FESTIVAL_MAP[name] === null) return true;
  if (HIDE_SUB.test(name)) return true;
  return false;
}

/** 單一節日名稱：台灣用語或繁體；不應顯示則回傳 null。 */
export function festivalName(raw: string): string | null {
  const src = String(raw || '').trim();
  if (!src) return null;
  if (hideFest(src)) return null;
  if (Object.prototype.hasOwnProperty.call(FESTIVAL_MAP, src) && FESTIVAL_MAP[src]) return FESTIVAL_MAP[src];
  const tw = toTw(src);
  if (hideFest(tw) || FESTIVAL_MAP[tw] === null) return null;
  return tw;
}

/** 國曆固定日的台灣節日（與函式庫日期不同者在此補上）。 */
export function taiwanHolidays(y: number, m: number, d: number): string[] {
  const out: string[] = [];
  if (m === 1 && d === 1) out.push('元旦');
  if (m === 2 && d === 28) out.push('和平紀念日');
  if (m === 4 && d === 4) out.push('兒童節');
  if (m === 5 && d === 1) out.push('勞動節');
  if (m === 8 && d === 8) out.push('父親節');
  if (m === 9 && d === 28) out.push('教師節');
  if (m === 10 && d === 10) out.push('雙十國慶');
  if (m === 12 && d === 24) out.push('平安夜');
  if (m === 12 && d === 25) out.push('聖誕節');
  void y;
  return out;
}

function unique(xs: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of xs) {
    if (x && !seen.has(x)) { seen.add(x); out.push(x); }
  }
  return out;
}

/**
 * 日曆條要顯示的那一個節日／節氣。優先台灣節日與傳統節慶，沒有再退回節氣。
 */
export function pickFestival(y: number, m: number, d: number, jieqi?: string): string {
  const injected = taiwanHolidays(y, m, d);
  const preferred = injected.filter((n) => PREFERRED.has(n));
  if (preferred[0]) return preferred[0];
  const jq = jieqi ? toTw(jieqi) : '';
  if (jq && PREFERRED.has(jq)) return jq;
  return jq || injected[0] || '';
}

/** 從函式庫節日清單挑出可顯示者，再與台灣節日、節氣合併，回傳日曆條用的第一個名稱。 */
export function pickFestivalFrom(y: number, m: number, d: number, raw: string[], jieqi?: string): string {
  const kept = unique(raw.map(festivalName).filter((x): x is string => !!x));
  const injected = taiwanHolidays(y, m, d);
  const jq = jieqi ? toTw(jieqi) : '';
  const preferred = unique([...injected, ...kept]).filter((n) => PREFERRED.has(n));
  return preferred[0] || (PREFERRED.has(jq) ? jq : '') || jq || '';
}

/** 字元級：是否含「簡體專用」字（不含台/裡/后/于等兩岸都用的字形）。 */
const VARIANT_OK = new Set('台裡里后後于於云雲余餘干幹冲衝沖斗鬥丑醜并並面麵谷穀只隻准準為爲裏臺著着松鍾范範系係志徵征曲禦御願愿蒙向捨舍板製制遊游胡劃划薦荐表凶兇咸鹹采採占佔羣群祕秘僞偽衆眾脣唇麪麵几污洩泄纔才皁皂峯峰樑梁啓啟喫吃癡痴岳嶽丰豐郁鬱佣傭'.split(''));

export function simplifiedChars(s: string): string[] {
  const out: string[] = [];
  for (const c of s) {
    if (c < '\u4e00' || c > '\u9fff') continue;
    if (VARIANT_OK.has(c)) continue;
    const t = s2tw(c);
    if (t !== c) out.push(c);
  }
  return out;
}

export function hasSimplified(s: string): boolean {
  return simplifiedChars(s).length > 0;
}
