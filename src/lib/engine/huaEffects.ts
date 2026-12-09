/**
 * ③ 四化力度：每個落點算一次「標準點數」，之後所有類別、所有宮位都讀同一個值。
 *   祿權科：點數（祿 15、權 12、科 8）× 權重 × 疊化倍數（同星雙疊 1.8/1.5/1.4、三疊 2.2/1.8/1.6；不同星雙祿同宮／交馳 1.35／1.55）
 *   化忌：  toPoints × standardIn × 強度（星性 × 廟陷 × 特例）×（1 − 減傷）×（1 + 煞）× 疊忌 × 層級權重
 * 減傷只有一個：同宮接應、祿忌同見、權忌交戰三者取最大，不再相乘。判斷都看化忌「自己所在的宮」，
 * 所以同一顆忌不論從哪一類讀，強度都一樣。
 */
import type { ZChart, ZPalace } from '../ziwei';
import { starLocator, opposite, palaceNameFrom } from '../ziwei';
import { SIHUA, SHA, LUCKY } from '../consts';
import type { Cite } from '../analysis/types';
import { JI_CITES, JI_GOOD_STARS } from '../../kb/sihuaJi';
import { CFG } from './config';
import { ENGINE } from '../engineParams';
import { jiSeverityOf } from './palaceBase';
import type { Frame, HuaEffect, JiDetail, Placement, ScopeKind } from './types';

const J = CFG.ji;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const MOVING = new Set(['大限', '流年', '流月', '流日']);

/** 祿權科的基礎點數（ENGINE 可被驗證腳本暫時覆寫） */
export const huaBasePts = (hua: string) => (hua === '祿' ? ENGINE.huaLu : hua === '權' ? ENGINE.huaQuan : ENGINE.huaKe) * CFG.unit;
export function stackMultOf(hua: string, n: number): number {
  if (hua === '忌') return 1;
  return n >= 3 ? (CFG.hua.stack3[hua] ?? 1) : n >= 2 ? (CFG.hua.stack2[hua] ?? 1) : 1;
}
/** 化忌層級權重：依檢視層級 kind（大限／流年／流月／流日）遞減，確保大限為用、層層連動 */
export function jiLayerWeight(name: string, weight: number, kind?: ScopeKind): number {
  const L = J.layer;
  switch (name) {
    case '生年': return L.生年;
    case '大限': return kind === 'decade' ? L.大限主 : kind === 'month' ? L.大限月 : kind === 'day' ? L.大限日 : L.大限;
    case '流年': return kind === 'day' ? L.流年日 : weight >= 1 ? L.流年主 : L.流年上層;
    case '流月': return weight >= 1 ? L.流月主 : L.流月上層;
    case '流日': return L.流日;
    default: return weight;
  }
}

interface Nuance { mult: number; notes: string[]; cites: Cite[] }
/** 星曜特例（太陰、太陽、巨門、武曲、貪狼、廉貞），pn 是忌所在宮在運限框架下的宮名 */
export function starNuance(c: ZChart, star: string, atP: ZPalace, bright: string, pn: string): Nuance {
  let mult = 1; const notes: string[] = []; const cites: Cite[] = [];
  const br = atP.branch;
  const all = [...atP.major, ...atP.minor, ...atP.adj];
  const names = new Set(all.map((s) => s.name));
  const shaIn = SHA.filter((n) => names.has(n));
  const SM = J.sunMoonNuance;
  if (star === '太陰') {
    if ('酉戌亥子'.includes(br)) { mult *= SM.good; notes.push(`太陰在${br}宮得垣，古書以忌為福論，力度緩和（×${SM.good}，避免與廟旺重複折減）`); cites.push(JI_CITES.日月); }
    else if ('卯辰巳午未'.includes(br)) { mult *= SM.bad; notes.push(`太陰在${br}宮陷地（日月陷地化忌，古書說主大凶），力度加重（×${SM.bad}）`); cites.push(JI_CITES.日月陷); }
    const night = [9, 10, 11, 12, 0, 1, 2].includes(c.timeIndex);
    mult *= night ? SM.night : SM.day;
    notes.push(night ? '夜生人太陰當令，略緩和（現代補充，非古籍原文）' : '日生人太陰不當令，略加重（現代補充，非古籍原文）');
  } else if (star === '太陽') {
    if ('寅卯辰巳午'.includes(br)) { mult *= SM.good; notes.push(`太陽在${br}宮得地，古書以忌為福論，力度緩和（×${SM.good}，避免與廟旺重複折減）`); cites.push(JI_CITES.日月); }
    else if (bright === '陷') { mult *= SM.bad; notes.push(`太陽落陷（日月陷地化忌主大凶），力度加重（×${SM.bad}）`); cites.push(JI_CITES.日月陷); }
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

const sanfangSi = (i: number) => [i, (i + 6) % 12, (i + 4) % 12, (i + 8) % 12];
function miaoWang(c: ZChart, i: number): boolean {
  const majors = c.palaces[i].major.length ? c.palaces[i].major : c.palaces[opposite(i)].major;
  return majors.some((s) => s.brightness === '廟' || s.brightness === '旺');
}
/** 祿忌同見：忌所在宮主星廟旺，且其三方四正見疊祿、大限化祿、流年化祿或祿存（大限忌只看疊祿與大限祿）。 */
function luJiSeen(c: ZChart, f: Frame, at: number, layerName: string, shaWithLu: boolean): string[] | null {
  if (!miaoWang(c, at)) return null;
  const sf = sanfangSi(at); const loc = starLocator(c);
  const inSf = (star?: string) => star != null && loc[star] != null && sf.includes(loc[star]!);
  const luCount: Record<string, number> = {};
  for (const L of f.layers) { const s = SIHUA[L.stem]?.[0]; if (s) luCount[s] = (luCount[s] || 0) + 1; }
  const luOf = (n: string) => SIHUA[f.layers.find((l) => l.name === n)?.stem ?? '']?.[0];
  const stacked = Object.entries(luCount).some(([s, n]) => n >= 2 && inSf(s));
  const dayunLu = inSf(luOf('大限')), yearLu = inSf(luOf('流年'));
  const cun = sf.some((i) => [...c.palaces[i].major, ...c.palaces[i].minor, ...c.palaces[i].adj].some((s) => s.name === '祿存'));
  const reasons = [stacked && '三方四正見疊祿', dayunLu && '三方四正見大限化祿', yearLu && '三方四正見流年化祿', cun && '三方四正見祿存'].filter(Boolean) as string[];
  const has = layerName === '大限' ? stacked || dayunLu : stacked || dayunLu || yearLu || cun;
  if (!has) return null;
  const otherClean = stacked || cun || (dayunLu && loc[luOf('大限')!] !== at) || (yearLu && loc[luOf('流年')!] !== at);
  if (shaWithLu && !otherClean) return null;
  return reasons;
}

/** 計算一個化忌落點的情況係數與標準點數 */
function jiDetail(f: Frame, p: Placement, all: Placement[]): JiDetail {
  const c = f.c; const atP = c.palaces[p.at];
  const starObj = [...atP.major, ...atP.minor, ...atP.adj].find((s) => s.name === p.star);
  const bright = starObj?.brightness ?? '';
  const brightMult = J.brightness[bright] ?? 1;
  const sev = jiSeverityOf(p.star);
  const nu = starNuance(c, p.star, atP, bright, palaceNameFrom(f.mingIdx, p.at));
  const mult = clamp(brightMult * sev.severity * nu.mult, J.multMin, J.multMax);
  const here = all.filter((x) => x.at === p.at && x.hua !== '忌');
  const has = (h: string) => here.some((x) => x.hua === h);
  const shaN = atP.minor.filter((s) => SHA.includes(s.name)).length;
  const goodN = atP.minor.filter((s) => JI_GOOD_STARS.includes(s.name)).length;
  const notes = [...nu.notes]; const cites: Cite[] = [...nu.cites]; const R = J.relief;
  const shaWithLu = (has('祿') || has('權')) && shaN > 0;
  // 候選 1：同宮接應
  let same = 0; const sameWhy: string[] = [];
  if (shaWithLu) { notes.push('化祿或化權與忌同宮又見煞星：有得有失、進退反覆，同宮的祿權不給減免'); cites.push(JI_CITES.祿權忌); }
  else {
    if (has('祿')) { same += R.祿同宮; sameWhy.push(`祿忌同宮 ${R.祿同宮 * 100}%`); }
    if (has('權')) { same += R.權同宮; sameWhy.push(`同宮化權 ${R.權同宮 * 100}%`); }
    if (has('科')) { same += R.科同宮; sameWhy.push(`同宮化科 ${R.科同宮 * 100}%`); }
  }
  if (goodN > 0) { same += Math.min(goodN * R.吉星每顆, R.吉星上限); sameWhy.push(`吉星 ${goodN} 顆`); cites.push(JI_CITES.吉助); }
  same = Math.min(same, R.同宮上限);
  // 候選 2：祿忌同見
  const lj = luJiSeen(c, f, p.at, p.layer.name, shaWithLu);
  // 候選 3：權忌交戰（運限忌落進疊權所在的宮）
  let quan: JiDetail['quan'];
  if (MOVING.has(p.layer.name)) {
    const q = here.find((x) => x.hua === '權' && x.stackN >= CFG.quanJi.minQuanStack);
    if (q) quan = { star: q.star, n: q.stackN };
  }
  const cands: [JiDetail['relief']['kind'], number, string[]][] = [
    ['同宮接應', same, sameWhy],
    ['祿忌同見', lj ? R.祿忌同見 : 0, lj ?? []],
    ['權忌交戰', quan ? R.權忌交戰 : 0, quan ? [`撞上${quan.star}${quan.n >= 3 ? '三權' : '疊權'}`] : []],
  ];
  const best = cands.reduce((a, x) => (x[1] > a[1] ? x : a), ['', 0, []] as (typeof cands)[number]);
  const relief = { frac: best[1], kind: best[1] > 0 ? best[0] : '' as const, reasons: best[2] };
  if (relief.kind === '同宮接應') notes.push(`同宮接應（${relief.reasons.join('、')}），負面減 ${Math.round(relief.frac * 100)}%`);
  if (relief.kind === '祿忌同見') notes.push(`祿忌交戰／帶祿見忌（${relief.reasons.join('、')}，主星廟旺）：過程煩、節奏被打亂，但能拿回成果，負面減 ${Math.round(relief.frac * 100)}%`);
  if (relief.kind === '權忌交戰') notes.push(`權忌交戰（${relief.reasons.join('、')}）：有實權也有是非，凶多半是口舌與摩擦，負面減 ${Math.round(relief.frac * 100)}%，減掉的部分改計工作、人際的摩擦`);
  const amp = 1 + Math.min(shaN * J.sha.each, J.sha.cap);
  if (shaN > 0) notes.push(`同宮有煞星 ${shaN} 顆，忌遇煞更凶，負面加重`);
  // 雙忌：要有運限層的忌落到同一宮或對宮
  let stack = 1, stackN = 1;
  if (MOVING.has(p.layer.name)) {
    const layersHit = new Set(all.filter((x) => x.hua === '忌' && (x.at === p.at || x.at === p.chong)).map((x) => x.layer.name));
    stackN = layersHit.size;
    stack = stackN >= 3 ? J.stack.三忌 : stackN >= 2 ? J.stack.雙忌 : 1;
    if (stack > 1) notes.push(`${stackN} 個忌同宮或對沖（${stackN >= 3 ? '忌疊忌' : '雙忌'}），運限份量加重；單獨的生年忌不加這個倍數`);
  }
  const lw = p.promoted ? jiLayerWeight(f.layers[0].name, 1, f.kind) : jiLayerWeight(p.layer.name, p.layer.weight, f.kind);
  return { mult, sev, bright, brightMult, nuanceMult: nu.mult, relief, amp, stack, stackN, lw, notes, cites, shaN, quan };
}

/** 全部計分落點的力度（silent 層只參與疊化、接應判斷，不產生效果） */
export function huaEffects(f: Frame, placements: Placement[]): Map<string, HuaEffect> {
  const out = new Map<string, HuaEffect>();
  for (const p of placements) {
    if (p.layer.silent) continue;
    if (p.hua === '忌') {
      const ji = jiDetail(f, p, placements);
      const pts = J.toPoints * J.standardIn * ji.mult * (1 - ji.relief.frac) * ji.amp * ji.stack * ji.lw * ENGINE.zwJi;
      out.set(p.id, { p, pts, stackMult: 1, ji });
    } else {
      const g = goodDetail(f, p, placements);
      out.set(p.id, { p, pts: huaBasePts(p.hua) * p.weight * g.mult * (1 - g.relief) * g.amp * g.stack, stackMult: g.stack });
    }
  }
  return out;
}

/** 祿權科的細節（鏡射 jiDetail）：星性 × 廟陷 ×（1 − 減力）×（1 + 吉星同宮）× 疊化 */
export function goodDetail(f: Frame, p: Placement, all: Placement[]) {
  const c = f.c; const atP = c.palaces[p.at]; const S = CFG.good;
  const starObj = [...atP.major, ...atP.minor, ...atP.adj].find((s) => s.name === p.star);
  const bright = starObj?.brightness ?? '';
  const brightMult = S.brightness[bright] ?? 1;
  const sev = S.stars[p.hua]?.[p.star] ?? 1;
  const mult = clamp(brightMult * sev, J.multMin, J.multMax);
  const shaN = atP.minor.filter((s) => SHA.includes(s.name)).length;
  const goodN = atP.minor.filter((s) => LUCKY.includes(s.name) || s.name === '祿存').length;
  const jiHere = all.some((x) => x.at === p.at && x.hua === '忌');
  let same = (jiHere ? S.relief.忌同宮 : 0) + Math.min(shaN * S.relief.煞每顆, S.relief.煞上限);
  same = Math.min(same, S.relief.同宮上限);
  // 忌吉同見：吉所在宮主星皆陷（無主星借對宮），三方四正見運限化忌
  const majors = atP.major.length ? atP.major : c.palaces[opposite(p.at)].major;
  const allXian = majors.length > 0 && majors.every((s) => s.brightness === '陷' || s.brightness === '不');
  const sf = sanfangSi(p.at);
  const jiSeen = all.some((x) => x.hua === '忌' && MOVING.has(x.layer.name) && sf.includes(x.at));
  const lj = allXian && jiSeen ? S.relief.忌吉同見 : 0;
  const relief = Math.max(same, lj);
  const amp = 1 + Math.min(goodN * S.lucky.each, S.lucky.cap);
  let stack = 1, stackN = 1;
  if (MOVING.has(p.layer.name)) {
    stackN = new Set(all.filter((x) => x.hua === p.hua && (x.at === p.at || x.at === p.chong)).map((x) => x.layer.name)).size;
    stack = stackN >= 3 ? S.stack.三吉 : stackN >= 2 ? S.stack.雙吉 : 1;
  }
  return { mult, sev, bright, brightMult, relief, reliefKind: relief === 0 ? '' : lj >= same ? '忌吉同見' : '同宮減力', amp, stack, stackN, shaN, goodN };
}
