import type { ZChart } from '../lib/ziwei';
import { sanfang, opposite, starLocator, birthHuaList } from '../lib/ziwei';

export interface Quote { book: string; chapter: string; text: string; mine?: string; }
export interface PatternHit { name: string; good: 'good' | 'bad' | 'mixed'; why: string; explain: string; quotes: Quote[]; }
const Q = (chapter: string, text: string): Quote => ({ book: '紫微斗數全書', chapter, text });
const GSF = '斗數骨髓賦', TWF = '太微賦', NMF = '女命骨髓賦';

interface Ctx { c: ZChart; at: number; br: string; sf: number[]; loc: Record<string, number>; has: (i: number, s: string) => boolean; inSF: (s: string) => boolean; huaAt: Record<string, number>; mains: (i: number) => string[]; }
function ctx(c: ZChart, at: number): Ctx {
  const loc = starLocator(c);
  const has = (i: number, s: string) => [...c.palaces[i].major, ...c.palaces[i].minor, ...c.palaces[i].adj].some((x) => x.name === s);
  const sf = sanfang(at);
  const huaAt: Record<string, number> = {};
  for (const h of birthHuaList(c)) huaAt[h.hua] = h.index;
  return { c, at, br: c.palaces[at].branch, sf, loc, has, inSF: (s) => sf.includes(loc[s]), huaAt, mains: (i) => c.palaces[i].major.map((x) => x.name) };
}
type Rule = (x: Ctx) => PatternHit | null;
const L = (i: number) => (i + 11) % 12, R = (i: number) => (i + 1) % 12;
const flank = (x: Ctx, a: string, b: string) => (x.has(L(x.at), a) && x.has(R(x.at), b)) || (x.has(L(x.at), b) && x.has(R(x.at), a));

/** 以某宮（通常是命宮）為中心偵測格局。 */
export const RULES: Rule[] = [
  (x) => x.mains(x.at).includes('紫微') && x.mains(x.at).includes('天府') ? { name: '紫府同宮', good: 'good', why: `紫微、天府同坐${x.br}宮`, explain: '帝星與庫星同宮，主穩重有守、衣食豐足。但紫府都需要輔弼昌曲等「百官」支援，若三方煞多則成「孤君空庫」，有名無實。', quotes: [Q(GSF, '紫府同宮終身福厚'), Q(TWF, '紫微天府全依輔弼之功')] } : null,
  (x) => !x.mains(x.at).includes('紫微') && x.inSF('紫微') && x.inSF('天府') ? { name: '紫府朝垣', good: 'good', why: '紫微、天府於三方四正會照本宮', explain: '帝星、庫星自三方拱照，象徵得到上位者與資源的支持，格局穩健。', quotes: [Q(GSF, '紫府朝垣食祿萬鍾')] } : null,
  (x) => x.inSF('天府') && x.inSF('天相') && !(x.mains(x.at).includes('天府') && x.mains(x.at).includes('天相')) ? { name: '府相朝垣', good: 'good', why: '天府、天相於三方四正會照', explain: '府為庫、相為印，兩者朝拱主衣祿穩定、得人信任，「全家食祿」意指福澤能及於家人。', quotes: [Q(GSF, '府相同來會命宮全家食祿'), Q(NMF, '府相朝垣命必榮')] } : null,
  (x) => { const n = ['天機', '太陰', '天同', '天梁'].filter((s) => x.inSF(s)).length; const kp = ['七殺', '破軍', '貪狼', '紫微'].some((s) => x.inSF(s)); return n >= 3 && !kp ? { name: '機月同梁', good: 'mixed', why: `三方四正見機、月、同、梁其中 ${n} 星`, explain: '星性偏柔、重規劃與穩定，古人說「作吏人」，即適合在體制內任職（公務、行政、企劃、教育、大企業），靠專業與年資累積，不宜大起大落的投機創業。', quotes: [Q(GSF, '機月同梁作吏人')] } : null; },
  (x) => { const n = ['七殺', '破軍', '貪狼'].filter((s) => x.inSF(s)).length; return n === 3 ? { name: '殺破狼', good: 'mixed', why: '七殺、破軍、貪狼於三方四正互見', explain: '殺破狼三星永遠互為三方，主變動、開創、衝刺。人生起伏較大，適合開疆闢土、創業、業務、軍警；忌煞忌交侵而衝動冒進。', quotes: [Q(GSF, '七殺破軍宜出外'), Q(GSF, '武破貞貪沖合曲全固貴，羊陀七殺相雜互見則傷')] } : null; },
  (x) => x.mains(x.at).includes('七殺') && ['寅', '申'].includes(x.br) && x.c.palaces[opposite(x.at)].major.some((s) => s.name === '紫微') ? { name: x.br === '申' ? '七殺朝斗' : '七殺仰斗', good: 'good', why: `七殺坐${x.br}，對宮紫微天府相照`, explain: '七殺將星受帝星節制，化殺為權，主有魄力又守紀律，能成大事。', quotes: [Q(GSF, '七殺朝斗爵祿榮昌'), Q(GSF, '朝斗仰斗爵祿榮昌')] } : null,
  (x) => x.br === '午' && x.mains(x.at).includes('紫微') ? { name: '極向離明', good: 'good', why: '紫微獨坐午宮', explain: '帝星居於火旺的午宮，最為得地；若無煞星湊合，主地位崇高。', quotes: [Q(GSF, '紫微居午無殺湊位至三公')] } : null,
  (x) => x.br === '戌' && x.mains(x.at).includes('天府') ? { name: '天府臨戌', good: 'good', why: '天府坐戌宮', explain: '天府在戌宮得地，若有吉星扶持，主富貴。', quotes: [Q(GSF, '天府臨戌有星扶腰金衣紫')] } : null,
  (x) => x.br === '卯' && x.mains(x.at).includes('太陽') ? { name: '日照雷門', good: 'good', why: '太陽坐卯宮', explain: '卯為雷門（震卦），旭日東昇，主光明上進、事業有成。', quotes: [Q(GSF, '日照雷門富貴榮華')] } : null,
  (x) => x.br === '亥' && x.mains(x.at).includes('太陰') ? { name: '月朗天門', good: 'good', why: '太陰坐亥宮', explain: '亥為天門，月亮在夜間最旺之處，主清貴、富足。', quotes: [Q(GSF, '月朗天門進爵封侯')] } : null,
  (x) => x.br === '午' && x.mains(x.at).includes('太陽') ? { name: '日麗中天', good: 'good', why: '太陽坐午宮', explain: '正午之日，光芒最盛，主權貴與財富；但也易過度付出。', quotes: [Q(TWF, '太陽居午，謂之日麗中天，有專權之貴，敵國之富')] } : null,
  (x) => x.br === '子' && x.mains(x.at).includes('太陰') ? { name: '水澄桂萼', good: 'good', why: '太陰坐子宮', explain: '月在水鄉，清澈明亮，主清貴之職、忠直之才。', quotes: [Q(TWF, '太陰居子，號曰水澄桂萼，得清要之職，忠諫之材')] } : null,
  (x) => { const sun = x.loc['太陽'], moon = x.loc['太陰']; const sunBad = ['戌', '亥', '子'].includes(x.c.palaces[sun].branch), moonBad = ['卯', '辰', '巳'].includes(x.c.palaces[moon].branch); return (x.sf.includes(sun) && sunBad) || (x.sf.includes(moon) && moonBad) ? { name: '日月反背（會照）', good: 'bad', why: `${sunBad && x.sf.includes(sun) ? '太陽落' + x.c.palaces[sun].branch : ''}${moonBad && x.sf.includes(moon) ? ' 太陰落' + x.c.palaces[moon].branch : ''}，且入本宮三方四正`, explain: '日月失輝，主勞心勞力、付出多回報少；但若化祿權科或有吉星，古書也有「反背」而成的例外。宜晚發、宜幕後。', quotes: [Q(GSF, '日月最嫌反背乃為失輝，命身定要精求恐差分數')] } : null; },
  (x) => { const sun = x.c.palaces[x.loc['太陽']].branch, moon = x.c.palaces[x.loc['太陰']].branch; return x.inSF('太陽') && x.inSF('太陰') && ['寅', '卯', '辰', '巳', '午'].includes(sun) && ['申', '酉', '戌', '亥', '子'].includes(moon) ? { name: '日月並明', good: 'good', why: `太陽在${sun}、太陰在${moon}皆旺，並照本宮`, explain: '日月皆在旺地又同時照會，主光明磊落、能得上下之助。', quotes: [Q(GSF, '日月並明佐九重於堯殿'), Q(TWF, '日月守不如照合')] } : null; },
  (x) => ['子', '午'].includes(x.br) && x.mains(x.at).includes('巨門') ? { name: '石中隱玉', good: 'good', why: `巨門坐${x.br}宮`, explain: '巨門在子午入廟，像石頭中藏著美玉，才華需要時間被發掘；宜低調、先難後易，不宜過度張揚。', quotes: [Q(GSF, '子午巨門石中隱玉')] } : null,
  (x) => ['寅', '申'].includes(x.br) && x.mains(x.at).includes('巨門') && x.mains(x.at).includes('太陽') ? { name: '巨日同宮', good: 'good', why: `巨門、太陽同坐${x.br}`, explain: '太陽能化解巨門之暗，主口才與名聲兼得，適合以專業發聲。', quotes: [Q(GSF, '巨日同宮官封三代')] } : null,
  (x) => ['卯', '酉'].includes(x.br) && x.mains(x.at).includes('巨門') && x.mains(x.at).includes('天機') ? { name: '巨機同宮', good: 'good', why: `巨門、天機同坐${x.br}`, explain: '智慧與口才結合，善於分析、研究、談判。', quotes: [Q(GSF, '巨機同宮公卿之位')] } : null,
  (x) => ['寅', '申'].includes(x.br) && x.mains(x.at).includes('天同') && x.mains(x.at).includes('天梁') ? { name: '寅申同梁', good: 'good', why: `天同、天梁同坐${x.br}`, explain: '福星與蔭星同宮，主得蔭庇、為人仁厚。', quotes: [Q(GSF, '寅申最喜同梁會')] } : null,
  (x) => ['辰', '戌'].includes(x.br) && x.mains(x.at).includes('巨門') ? { name: '巨門辰戌', good: 'mixed', why: `巨門坐${x.br}陷地`, explain: '巨門在辰戌落陷，是非較多；但辛年生人巨門化祿則反主財祿崢嶸。', quotes: [Q(GSF, '辰戌應嫌陷巨門'), Q(GSF, '巨門辰戌為陷地，辛人化吉祿崢嶸')] } : null,
  (x) => ['丑', '未'].includes(x.br) && x.mains(x.at).includes('武曲') && x.mains(x.at).includes('貪狼') ? { name: '武貪同行', good: 'good', why: `武曲、貪狼同坐${x.br}`, explain: '財星與慾望之星同宮，主少年辛苦、中年後發達（約三十歲後）。', quotes: [Q(GSF, '貪武同行威鎮邊夷'), Q(GSF, '昌曲破軍逢刑克多勞碌，貪武墓中居三十才發福')] } : null,
  (x) => x.mains(x.at).includes('貪狼') && (x.has(x.at, '火星') || x.has(x.at, '鈴星')) ? { name: x.has(x.at, '火星') ? '火貪格' : '鈴貪格', good: 'good', why: `貪狼與${x.has(x.at, '火星') ? '火星' : '鈴星'}同宮`, explain: '貪狼遇火鈴，主突然的機遇與爆發性收穫，但來得快去得也快，宜見好就收。', quotes: [Q(GSF, '貪狼火星居廟旺名鎮諸邦'), Q(GSF, '貪鈴並守將相之名')] } : null,
  (x) => ['辰', '戌'].includes(x.br) && x.mains(x.at).includes('紫微') && x.c.palaces[opposite(x.at)].major.some((s) => s.name === '破軍') ? { name: '紫微遇破軍', good: 'mixed', why: '紫微在辰戌，對宮破軍', explain: '帝星受耗星沖，主有財而名不副實，宜務實。', quotes: [Q(GSF, '紫微辰戌遇破軍，富而不貴有虛名')] } : null,
  (x) => ['子', '午'].includes(x.br) && x.mains(x.at).includes('破軍') ? { name: '英星入廟', good: 'good', why: `破軍坐${x.br}入廟`, explain: '破軍在子午入廟，敢於革新、能在變局中取得地位。', quotes: [Q(GSF, '子午破軍加官進祿')] } : null,
  (x) => x.br === '戌' && x.mains(x.at).includes('天同') ? { name: '天同戌宮反背', good: 'mixed', why: '天同坐戌', explain: '天同在戌為反背，但丁年生人天同化權、天機化科等吉化可反貴。', quotes: [Q(GSF, '天同戌宮為反背，丁人化吉主大貴')] } : null,
  (x) => x.br === '午' && x.mains(x.at).includes('天梁') ? { name: '梁居午位', good: 'good', why: '天梁坐午', explain: '天梁在午入廟，主清高顯達、為人正直。', quotes: [Q(GSF, '梁居午位官資清顯')] } : null,
  (x) => ['卯', '酉'].includes(x.br) && x.mains(x.at).includes('紫微') && x.mains(x.at).includes('貪狼') ? { name: '極居卯酉', good: 'mixed', why: `紫微貪狼同坐${x.br}`, explain: '帝星與桃花同宮於卯酉（桃花地），古人說易出世修行；現代可解為對精神信仰、玄學或藝術有濃厚興趣，也需留意感情糾葛。', quotes: [Q(GSF, '極居卯酉多為脫俗僧人')] } : null,
  (x) => x.mains(x.at).includes('廉貞') && x.mains(x.at).includes('七殺') ? { name: '廉殺同宮', good: 'mixed', why: '廉貞、七殺同宮', explain: '兩股剛強的力量同宮：有煞忌時古書警示凶險（意外、血光）；無煞時反主勤儉積富。關鍵在煞忌。', quotes: [Q(GSF, '廉貞七殺反為積富之人'), Q(TWF, '七殺廉貞同位，路上埋屍')] } : null,
  (x) => (x.has(L(x.at), '左輔') && x.has(R(x.at), '右弼')) || (x.has(L(x.at), '右弼') && x.has(R(x.at), '左輔')) ? { name: x.mains(x.at).includes('紫微') ? '輔弼夾帝' : '左右夾命', good: 'good', why: '左輔、右弼分居左右鄰宮相夾', explain: '兩側都有助力，主得人幫忙、做事有支援。', quotes: [Q(TWF, '輔弼夾帝為上品')] } : null,
  (x) => flank(x, '文昌', '文曲') ? { name: '昌曲夾', good: 'good', why: '文昌、文曲分居左右相夾', explain: '文星相夾，主聰明、有文采、利考試與名聲。', quotes: [Q(GSF, '夾日夾月誰能遇，夾昌夾曲主貴兮')] } : null,
  (x) => flank(x, '太陽', '太陰') ? { name: '日月夾', good: 'good', why: '太陽、太陰分居左右相夾', explain: '日月相夾，主得父母長輩或上下雙方的照顧。', quotes: [Q(GSF, '夾日夾月誰能遇，夾昌夾曲主貴兮'), Q(TWF, '日月夾財，不權則富')] } : null,
  (x) => flank(x, '擎羊', '陀羅') ? { name: '羊陀夾', good: 'bad', why: '擎羊、陀羅分居左右相夾（本宮必為祿存所在）', explain: '祿存被羊陀所夾，有祿但受束縛，容易「守財而辛苦」；若又逢化忌，壓力更大。', quotes: [Q(GSF, '夾空夾劫主貧賤，夾羊夾陀為乞丐')] } : null,
  (x) => flank(x, '地空', '地劫') ? { name: '空劫夾', good: 'bad', why: '地空、地劫分居左右相夾', explain: '空劫相夾主想法與現實落差大、財來財去，宜重保守。', quotes: [Q(GSF, '夾空夾劫主貧賤，夾羊夾陀為乞丐')] } : null,
  (x) => x.c.palaces[x.at].major.length === 0 ? { name: '本宮無正曜', good: 'mixed', why: '本宮無十四主星，借對宮主星論', explain: '無主星的宮位「借對宮安星」，代表該領域受環境影響大、可塑性高；若為命宮，人生較需靠後天經營，也較能適應不同角色。', quotes: x.c.palaces[x.at].isSoul ? [Q(GSF, '命無正曜，夭折孤貧。吉有凶星，美玉瑕玷')] : [] } : null,
  (x) => x.c.palaces[x.at].isSoul && x.c.palaces[x.at].major.length === 0 && x.br === '未' && x.c.palaces[x.loc['太陽']].branch === '卯' && x.c.palaces[x.loc['太陰']].branch === '亥' ? { name: '明珠出海', good: 'good', why: '命坐未宮無主星，太陽在卯、太陰在亥三合拱照', explain: '日月皆旺而拱照，猶如明珠出海，主才華出眾、科名順利。', quotes: [Q(GSF, '府相同來會命宮全家食祿，三合明珠生旺地穩步蟾宮')] } : null,
  (x) => { const g = ['天魁', '天鉞'].filter((s) => x.inSF(s)).length; return g === 2 ? { name: '魁鉞拱命', good: 'good', why: '天魁、天鉞皆入三方四正', explain: '天乙貴人雙至，主一生多貴人提攜、利考試與升遷。', quotes: [Q(TWF, '魁鉞同行，位居臺輔'), Q(GSF, '天魁天鉞蓋世文章')] } : null; },
  (x) => { const hs = ['祿', '權', '科'].filter((h) => x.sf.includes(x.huaAt[h])); return hs.length === 3 ? { name: '三奇加會', good: 'good', why: '生年化祿、化權、化科皆入三方四正', explain: '祿權科齊會，主名利雙收、聲望顯著。', quotes: [Q(GSF, '科權祿拱名譽昭彰')] } : null; },
  (x) => (x.sf.includes(x.loc['祿存']) || x.sf.includes(x.huaAt['祿'])) && x.sf.includes(x.loc['天馬']) ? { name: '祿馬交馳', good: 'good', why: '祿（祿存或化祿）與天馬同會', explain: '財祿與遷動結合，主動中求財、外出或跨區域發展有利。', quotes: [Q(TWF, '日月最嫌反背，祿馬最喜交馳')] } : null,
  (x) => { const lu = [x.loc['祿存'], x.huaAt['祿']].filter((i) => i === x.at); return lu.length && (x.has(opposite(x.at), '擎羊') || x.has(opposite(x.at), '陀羅') || x.huaAt['忌'] === opposite(x.at) || x.huaAt['忌'] === x.at) ? { name: '祿逢沖破', good: 'bad', why: '本宮有祿，但同宮或對宮見化忌／羊陀', explain: '好處之中藏著隱憂：機會來時同時伴隨壓力或損耗，宜謹慎守成。', quotes: [Q(TWF, '祿逢沖破，吉處藏凶')] } : null; },
  (x) => x.has(x.at, '天馬') && (x.has(x.at, '地空') || x.has(x.at, '地劫') || x.c.palaces[x.at].adj.some((s) => s.name === '旬空' || s.name === '截路')) ? { name: '馬遇空亡', good: 'bad', why: '天馬與空亡類星同宮', explain: '奔波而成果有限，宜確立目標再行動。', quotes: [Q(TWF, '祿逢沖破，吉處藏凶。馬遇空亡，終身奔走')] } : null,
  (x) => x.br === '午' && x.has(x.at, '擎羊') && x.c.palaces[x.at].isSoul ? { name: '馬頭帶劍', good: 'mixed', why: '擎羊坐午宮命宮', explain: '擎羊在午，剛烈而有威，宜武職或競爭性行業；無吉星則易有傷災。', quotes: [Q(TWF, '馬頭帶劍，鎮衛邊疆')] } : null,
  (x) => x.mains(x.at).includes('紫微') && (x.has(x.at, '左輔') || x.has(x.at, '右弼')) ? { name: '紫微輔弼同宮', good: 'good', why: '紫微與輔弼同宮', explain: '帝星得輔佐，主有號召力、能統御。', quotes: [Q(TWF, '紫微輔弼同宮，一呼百諾居上品')] } : null,
  (x) => x.mains(x.at).includes('天相') && x.has(x.at, '擎羊') && x.mains(x.at).includes('廉貞') ? { name: '刑囚夾印', good: 'bad', why: '天相（印）與廉貞（囚）、擎羊（刑）同宮', explain: '印星被刑囚所困，主易涉官非或受牽連，宜守法、慎作保。', quotes: [Q(TWF, '刑囚夾印，刑杖惟司')] } : null,
  (x) => (x.inSF('地空') && x.inSF('地劫')) && x.c.palaces[x.at].isSoul ? { name: '劫空會命', good: 'bad', why: '地空、地劫同入命宮三方四正', explain: '理想與現實落差大，財務上宜保守；但對哲學、創意、宗教、技術研發反有靈感。', quotes: [Q(GSF, '生逢天空猶如半天折翅，命中遇劫恰如浪里行船')] } : null,
];

export function detectPatterns(c: ZChart, at: number): PatternHit[] {
  const x = ctx(c, at);
  const hits = RULES.map((r) => { try { return r(x); } catch { return null; } }).filter(Boolean) as PatternHit[];
  return hits.map((h) => ({ ...h, quotes: h.quotes.map((q) => ({ ...q, mine: `你的盤符合「${h.name}」（${h.why}），這句就是古人對這個格局的描述。` })) }));
}
