/**
 * 化忌依情況評分（紫微側）。係數與規則見 src/kb/sihuaJi.ts。
 * 每一個化忌（生年、大限、流年、流月、流日）各產生一條因子，附白話與依據。
 */
import type { ZChart, ZPalace } from './ziwei';
import { starLocator, opposite, sanfang } from './ziwei';
import { SIHUA, HUA, SHA } from './consts';
import type { Factor } from './fortune';
import type { Cite } from './analysis/types';
import {
  JI_PALACE, JI_STRENGTH, JI_MULT_MIN, JI_MULT_MAX, JI_LAYER, JI_OFFSET, JI_SELF, JI_HUI,
  JI_GOOD_STARS, JI_CITES, JI_STAR_FLAVOR, LU_JI_RELIEF, jiSeverityOf, shengNianJiPoints, JI_TO_POINTS,
} from '../kb/sihuaJi';
/** 評分流派：紫微採三合派。 */
const SCORE_SCHOOL: string = '三合';

export interface JiLayer { stem: string; weight: number; name: string }

const TIME_WORD: Record<string, string> = { 流年: '今年', 流月: '這個月', 流日: '今天', 大限: '這十年', 生年: '從出生盤看，' };
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const r2 = (x: number) => Math.round(x * 100) / 100;

export function jiLayerWeight(name: string, weight: number): number {
  switch (name) {
    case '生年': return JI_LAYER.生年;
    case '大限': return JI_LAYER.大限;
    case '流年': return weight >= 1 ? JI_LAYER.流年主 : JI_LAYER.流年上層;
    case '流月': return weight >= 1 ? JI_LAYER.流月主 : JI_LAYER.流月上層;
    case '流日': return JI_LAYER.流日;
    default: return weight;
  }
}

interface Nuance { mult: number; notes: string[]; cites: Cite[] }

export function starNuance(c: ZChart, star: string, atP: ZPalace, bright: string, pn: string): Nuance {
  let mult = 1; const notes: string[] = []; const cites: Cite[] = [];
  const br = atP.branch;
  const all = [...atP.major, ...atP.minor, ...atP.adj];
  const names = new Set(all.map((s) => s.name));
  const shaIn = SHA.filter((n) => names.has(n));
  if (star === '太陰') {
    if ('酉戌亥子'.includes(br)) { mult *= 0.8; notes.push(`太陰在${br}宮得垣，古書以忌為福論，力度打八折`); cites.push(JI_CITES.日月); }
    else if ('卯辰巳午未'.includes(br)) { mult *= 1.15; notes.push(`太陰在${br}宮陷地（日月陷地化忌，古書說主大凶），力度加重`); cites.push(JI_CITES.日月陷); }
    const night = [9, 10, 11, 12, 0, 1, 2].includes(c.timeIndex);
    mult *= night ? 0.92 : 1.05;
    notes.push(night ? '夜生人太陰當令，略緩和（現代補充，非古籍原文）' : '日生人太陰不當令，略加重（現代補充，非古籍原文）');
  } else if (star === '太陽') {
    if ('寅卯辰巳午'.includes(br)) { mult *= 0.8; notes.push(`太陽在${br}宮得地，古書以忌為福論，力度打八折`); cites.push(JI_CITES.日月); }
    else if (bright === '陷') { mult *= 1.15; notes.push('太陽落陷（日月陷地化忌主大凶），力度加重'); cites.push(JI_CITES.日月陷); }
    cites.push(JI_CITES.太陽);
  } else if (star === '巨門') {
    const sun = all.find((s) => s.name === '太陽');
    if (sun && ['廟', '旺'].includes(sun.brightness)) { mult *= 0.85; notes.push('巨門與廟旺的太陽同宮，古書說吉凶相半，力度打八五折'); cites.push(JI_CITES.巨日); }
    if (br === '子' || br === '午') {
      notes.push('巨門在子午是石中隱玉格，原本靠科權祿成格，遇化忌會減損');
      cites.push(JI_CITES.巨子午);
      if (shaIn.length) { mult *= 1.15; notes.push('子午又見煞星，格局受損，力度加重'); }
    }
  } else if (star === '武曲') {
    if (names.has('擎羊')) {
      const jq = atP.jiangqian === '劫煞';
      mult *= jq ? 1.4 : 1.2;
      notes.push(jq ? '武曲忌同宮擎羊又見劫煞，正是古書「因財持刀」的組合，要防因錢起爭執' : '武曲忌同宮擎羊，偏向因錢而起的衝突，力度加重');
      cites.push(JI_CITES.武刀);
    } else if (['官祿', '命宮', '遷移'].includes(pn)) {
      mult *= 0.95;
      notes.push('武曲忌落在事業宮位且沒有擎羊同宮，偏向經營與決策上的自我要求，不是「因財持刀」那一型');
    } else if (['財帛', '田宅'].includes(pn)) {
      mult *= 1.1;
      notes.push('武曲是財星，忌落在財位，對金錢特別敏感');
    }
    if (names.has('貪狼') && shaIn.length) { notes.push('武貪同宮又加煞忌，古書說偏技藝之人'); cites.push(JI_CITES.武貪); }
  } else if (star === '貪狼') {
    if ('辰戌丑未'.includes(br)) { mult *= 0.9; notes.push(`貪狼在${br}宮（四墓、廟地），忌偏向收藏與執著而不是破耗`); cites.push(JI_CITES.貪墓); }
    if (bright === '陷' || bright === '不') { mult *= 1.1; notes.push('貪狼落陷，古書說遇吉化忌也不利，力度加重'); cites.push(JI_CITES.貪陷); }
  } else if (star === '廉貞') {
    if (br === '亥') { mult *= 0.7; notes.push('廉貞在亥宮化忌，古書說「火入泉鄉」不為害，力度打七折'); cites.push(JI_CITES.廉亥); }
  }
  return { mult, notes, cites };
}

type Hit = { layer: string; star: string; hua: string; at: number };


const MOVING = new Set(['大限', '流年', '流月', '流日']);

function sanfangSi(i: number): number[] {
  return [i, (i + 6) % 12, (i + 4) % 12, (i + 8) % 12];
}

function mainStarsMiaoWang(c: ZChart, natalIdx: number): boolean {
  const p = c.palaces[natalIdx];
  const majors = p.major.length ? p.major : c.palaces[opposite(natalIdx)].major;
  return majors.some((s) => s.brightness === '廟' || s.brightness === '旺');
}

export type LuJiRelief = { apply: boolean; reasons: string[]; skippedSameSha: boolean };

/** 本宮或三方四正是否有疊祿、大限化祿、流年化祿或祿存，且本宮主星廟旺。 */
export function luJiRelief(c: ZChart, natalIdx: number, layers: JiLayer[], layerName: string, jiAt: number, shaWithLu: boolean): LuJiRelief {
  const reasons: string[] = [];
  if (!mainStarsMiaoWang(c, natalIdx)) return { apply: false, reasons, skippedSameSha: false };
  const sf = sanfangSi(natalIdx);
  const loc = starLocator(c);
  const inSf = (star: string | undefined) => star != null && loc[star] != null && sf.includes(loc[star]!);
  const stems: { name: string; stem: string }[] = layers.map((L) => ({ name: L.name, stem: L.stem }));
  if (!stems.some((s) => s.name === '生年')) stems.push({ name: '生年', stem: c.yearStem });
  const luCount: Record<string, number> = {};
  const luWhere: Record<string, number | undefined> = {};
  for (const s of stems) {
    const star = SIHUA[s.stem]?.[0];
    if (!star) continue;
    luCount[star] = (luCount[star] || 0) + 1;
    luWhere[star] = loc[star];
  }
  const stacked = Object.entries(luCount).some(([star, n]) => n >= 2 && inSf(star));
  const dayunLu = stems.some((s) => s.name === '大限' && inSf(SIHUA[s.stem]?.[0]));
  const yearLu = stems.some((s) => s.name === '流年' && inSf(SIHUA[s.stem]?.[0]));
  const cun = sf.some((i) => [...c.palaces[i].major, ...c.palaces[i].minor, ...c.palaces[i].adj].some((s) => s.name === '祿存'));
  if (stacked) reasons.push('三方四正見疊祿');
  if (dayunLu) reasons.push('三方四正見大限化祿');
  if (yearLu) reasons.push('三方四正見流年化祿');
  if (cun) reasons.push('三方四正見祿存');
  const forDayun = layerName === '大限';
  const has = forDayun ? (stacked || dayunLu) : (stacked || dayunLu || yearLu || cun);
  if (!has) return { apply: false, reasons: [], skippedSameSha: false };
  // 祿權與忌同宮又見煞：這份祿不能用來解厄（橫發橫破）；若還有其他乾淨的祿／祿存，仍可減傷。
  const luStarHere = Object.keys(luWhere).filter((star) => luWhere[star] === jiAt);
  const onlySameSha = shaWithLu && luStarHere.length > 0 && !stacked && !cun && !(forDayun ? false : (dayunLu || yearLu) && !luStarHere.length);
  // simpler: if the only qualifying lu is 同宮 with 忌+煞, skip
  const otherClean = stacked || cun || (dayunLu && loc[SIHUA[stems.find((s) => s.name === '大限')?.stem ?? '']?.[0] ?? ''] !== jiAt) || (yearLu && loc[SIHUA[stems.find((s) => s.name === '流年')?.stem ?? '']?.[0] ?? ''] !== jiAt);
  if (shaWithLu && !otherClean) return { apply: false, reasons, skippedSameSha: true };
  return { apply: true, reasons, skippedSameSha: false };
}

/** 雙忌倍數只加在大限／流年／流月／流日；要有移動層的忌落到同一宮，或對沖已有忌的宮。 */
export function jiStackMult(jiHits: { layer: string; at: number }[], at: number, layerName: string): { n: number; stack: number } {
  if (!MOVING.has(layerName)) return { n: 1, stack: 1 };
  const places = [at, opposite(at)];
  const layersHit = new Set(jiHits.filter((x) => places.includes(x.at)).map((x) => x.layer));
  const moving = [...layersHit].filter((l) => MOVING.has(l));
  if (!moving.length) return { n: layersHit.size, stack: 1 };
  const n = layersHit.size;
  const stack = n >= 3 ? JI_OFFSET.三忌以上 : n >= 2 ? JI_OFFSET.雙忌 : 1;
  return { n, stack };
}

export function jiFactors(c: ZChart, natalIdx: number, pn: string, palName: string, layers: JiLayer[]): Factor[] {
  const rule = JI_PALACE[pn];
  if (!rule) return [];
  const loc = starLocator(c);
  const p = c.palaces[natalIdx];
  const opp = opposite(natalIdx);
  const huiSet = sanfang(natalIdx).slice(1, 3);
  const natalGiven = layers.some((l) => l.name === '生年');
  const all: JiLayer[] = natalGiven ? layers : [...layers, { stem: c.yearStem, weight: 0.5, name: '生年' }];
  const hits: Hit[] = [];
  for (const L of all) SIHUA[L.stem].forEach((star, k) => { const at = loc[star]; if (at != null) hits.push({ layer: L.name, star, hua: HUA[k], at }); });
  const jiHits = hits.filter((h) => h.hua === '忌');
  const out: Factor[] = [];
  for (const L of all) {
    // 年、月、日的生年忌改由底盤計 3～5 點；這裡仍用生年忌來判斷雙忌，但不重複計分。
    if (L.name === '生年' && !natalGiven) continue;
    for (const h of jiHits.filter((x) => x.layer === L.name)) {
      const rel: '入' | '沖' | '會' | null = h.at === natalIdx ? '入' : h.at === opp ? '沖' : huiSet.includes(h.at) ? '會' : null;
      if (!rel) continue;
      const atP = c.palaces[h.at];
      const starObj = [...atP.major, ...atP.minor, ...atP.adj].find((s) => s.name === h.star);
      const bright = starObj?.brightness ?? '';
      const sM = JI_STRENGTH[bright] ?? 1;
      const sev = jiSeverityOf(h.star);
      const nu = starNuance(c, h.star, atP, bright, pn);
      const mult = clamp(sM * sev.severity * nu.mult, JI_MULT_MIN, JI_MULT_MAX);
      let neg = rel === '入' ? rule.in * mult : rel === '沖' ? rule.chong * mult : Math.min(0, rule.in * JI_HUI * mult);
      const pos = rel === '入' ? rule.eff * (2 - clamp(mult, 0.6, 1.3)) : 0;
      // 祿權科、吉星接應，煞星加重，雙忌疊加
      const here = hits.filter((x) => x.at === h.at && x.hua !== '忌');
      const has = (hua: string) => here.some((x) => x.hua === hua);
      const shaN = atP.minor.filter((s) => SHA.includes(s.name)).length;
      const goodN = atP.minor.filter((s) => JI_GOOD_STARS.includes(s.name)).length;
      let off = 0; const notes = [...nu.notes]; const cites: Cite[] = [...nu.cites];
      if ((has('祿') || has('權')) && shaN > 0) {
        notes.push('化祿或化權與忌同宮又見煞星：有得有失、進退反覆，不給減免');
        cites.push(JI_CITES.祿權忌);
      } else {
        if (has('祿')) { off += JI_OFFSET.祿同宮; notes.push('同宮有化祿接應（祿忌同宮），付出之後有回收，負面減 35%'); }
        if (has('權')) { off += JI_OFFSET.權同宮; notes.push('同宮有化權接應，能握住主導權，負面減 20%'); }
        if (has('科')) { off += JI_OFFSET.科同宮; notes.push('同宮有化科接應，有貴人或名聲化解，負面減 10%'); }
      }
      if (goodN > 0) { off += Math.min(goodN * JI_OFFSET.吉星每顆, JI_OFFSET.吉星上限); notes.push(`同宮有吉星 ${goodN} 顆助救，負面再減一點`); cites.push(JI_CITES.吉助); }
      off = Math.min(off, JI_OFFSET.總上限);
      const amp = 1 + Math.min(shaN * JI_OFFSET.煞星每顆, JI_OFFSET.煞星上限);
      if (shaN > 0) notes.push(`同宮有煞星 ${shaN} 顆，忌遇煞更凶，負面加重`);
      const { n: nDouble, stack } = jiStackMult(jiHits, h.at, L.name);
      if (stack > 1) notes.push(`${nDouble} 個忌同宮或對沖（${nDouble >= 3 ? '忌疊忌' : '雙忌'}），大限／流年（流月）份量加重；單獨的生年忌不加這個倍數`);
      const shaWithLu = ((has('祿') || has('權')) && shaN > 0);
      const relief = luJiRelief(c, natalIdx, all, L.name, h.at, shaWithLu);
      if (relief.apply) {
        if (has('祿') && !shaWithLu) { off = Math.max(0, off - JI_OFFSET.祿同宮); notes.push('已改用祿忌同見減傷，不再另減同宮化祿 35%'); }
        off = Math.min(off, JI_OFFSET.總上限);
      }
      neg = neg * (1 - off) * amp * stack;
      if (relief.apply) {
        neg *= LU_JI_RELIEF;
        notes.push(`祿忌交戰／帶祿見忌（${relief.reasons.join('、')}，本宮主星廟旺）：過程煩、節奏被打亂，但能拿回成果，化忌扣分 ×${LU_JI_RELIEF}`);
      }
      const lw = jiLayerWeight(L.name, L.weight);
      let value = r2((neg + pos) * lw);
      if (L.name === '生年') value = r2(shengNianJiPoints(h.star) / JI_TO_POINTS);
      if (Math.abs(value) < 0.02) continue;
      // 白話
      const tw = TIME_WORD[L.name] ?? '';
      const lead = rel === '入' ? rule.inText : rel === '沖' ? rule.chongText : `忌落在三合宮，間接牽動${rule.topic}，影響不大`;
      const tag = relief.apply ? '高波動／勞而有獲' : rel === '沖' ? '偏波動' : rel === '會' ? '輕微牽動' : L.name === '生年' ? '常駐執念' : pos >= Math.abs(neg) ? (rule.tone === 'save' ? '偏收藏' : '偏投入') : (rule.tone === 'save' && pos >= Math.abs(neg) * 0.5 ? '偏收藏' : '偏壓力');
      const flavor = `；${h.star}化忌偏${sev.meaning}`;
      const extra = [
        ...(bright && sM < 1 ? [`${h.star}${bright}，力量足、影響較輕`] : []),
        ...(bright && sM > 1 ? [`${h.star}${bright}，力量弱、影響較大`] : []),
        ...(relief.apply ? ['祿忌交戰／帶祿見忌：過程煩、節奏被打亂，但能拿回成果'] : []),
        ...(L.name === '生年' ? ['這是常駐的執念與在意，不是突發的災難'] : []),
        ...(stack > 1 ? ['同一處或對宮疊到大限／流年忌，份量加重'] : []),
        ...(!relief.apply && off >= 0.25 ? ['有祿權接應，一邊辛苦一邊有收穫'] : []),
        ...(shaN > 0 ? ['又遇煞星，要多留意'] : []),
      ];
      const plain = `〔${tag}〕${tw}${L.name === '生年' ? '生年化忌是常駐的執念與在意，不是突發的災難' : lead}${flavor}${extra.length ? '；' + extra.join('；') : ''}。`;
      const snip = relief.apply
        ? { caution: '過程會煩、節奏容易被打亂', tip: '這是祿忌交戰、勞而有獲：先穩住步調，再把能拿回的成果收下' }
        : L.name === '生年'
        ? { caution: `${h.star}生年化忌是常駐的執念與在意，不是突發災難`, tip: '被大限忌或流年忌疊上時再提高警覺' }
        : rel === '入'
        ? (value >= 0.1 ? { good: rule.inSnip.good, tip: rule.inSnip.tip } : value > -0.6 ? { good: rule.inSnip.good, caution: rule.inSnip.caution, tip: rule.inSnip.tip } : { caution: rule.inSnip.caution, tip: rule.inSnip.tip })
        : rel === '沖' ? { caution: rule.chongSnip.caution, tip: rule.chongSnip.tip }
        : { caution: `三合宮也有牽動，${rule.topic}多留點心就好` };
      const strengthCite = ['廟', '旺'].includes(bright) ? JI_CITES.廟 : ['陷', '不'].includes(bright) ? JI_CITES.陷 : null;
      const finalCites = [...(strengthCite ? [strengthCite] : []), ...cites].filter((x, i, a) => a.findIndex((y) => y.text === x.text) === i).slice(0, 3);
      const relWhy = rel === '入' ? `正落${palName}（原局${p.name}位）` : rel === '沖' ? `落在${palName}的對宮（原局${atP.name}位），形成忌沖` : `落在${palName}的三合宮（原局${atP.name}位），間接影響`;
      const calc = L.name === '生年'
        ? `算法：單獨生年忌（常駐執念）依星性 ${h.star} ×${sev.severity}，扣 ${-shengNianJiPoints(h.star)} 點。`
        : `算法：${rel === '入' ? `入 ${rule.in}${pos ? ` ＋ 投入 ${r2(pos)}` : ''}` : rel === '沖' ? `沖 ${rule.chong}` : `會 ${r2(rule.in * JI_HUI)}`} × 星曜強度 ${r2(mult)}（${h.star}${bright || '無廟陷資料'}、星性 ×${sev.severity}${sM !== 1 ? `、廟旺 ×${sM}` : ''}${nu.mult !== 1 ? `、特例 ×${r2(nu.mult)}` : ''}）${off ? `，接應 −${Math.round(off * 100)}%` : ''}${amp > 1 ? `，煞星 +${Math.round((amp - 1) * 100)}%` : ''}${stack > 1 ? `，疊忌 ×${stack}` : ''}${relief.apply ? `，祿忌同見 ×${LU_JI_RELIEF}` : ''}，層級 ×${r2(lw)}（${L.name}）。`;
      out.push({
        label: `${L.name}${h.star}化忌${rel}${palName}`, value,
        why: `${L.name}天干${L.stem}使${h.star}化忌，${relWhy}。${notes.length ? notes.join('；') + '。' : ''}${calc}`,
        plain, snip, cites: finalCites.length ? finalCites : undefined, side: '紫微',
      });
    }
  }
  // 自化忌屬飛星派技法，評分採三合派，不計入（UI 細盤仍可顯示自化）。
  for (const s of (SCORE_SCHOOL === '三合' ? [] : [...p.major, ...p.minor])) {
    if (!s.selfHua.includes('忌')) continue;
    out.push({
      label: `${s.name}化忌入${palName}（自化）`, value: JI_SELF,
      why: `原局${p.name}的宮干使${s.name}自化忌：力量容易散掉，重在「消散、虎頭蛇尾」，只給很輕的 ${JI_SELF}（現代飛星派說法，非古籍原文）。`,
      plain: `〔輕微〕這一宮的星自己化忌，事情容易開頭熱、後勁散，影響很輕，收尾自己多盯一下。`,
      snip: { caution: '做事容易虎頭蛇尾，收尾要自己盯' }, side: '紫微',
    });
  }
  return out;
}
