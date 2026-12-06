/**
 * ④ 分派到各類別：把 ② 底盤與 ③ 四化力度讀進每個類別。
 *   A. 運限宮位（CAT_PALACES）：每個宮位 × 權重，讀底盤、四化「入／照／會」或化忌「入／沖／會」、流曜、運限飛星。
 *   B. 跨類別轉移（同一族群，合計以 saturation.route 軟上限飽和）：
 *      落宮論事（依本命落宮論事，含六親宮的煞忌交沖）、權忌交戰的摩擦、煞坐流命移往健康。
 *   C. 總運專屬：河洛疊宮（本期四化落在上一層命宮）、十年身宮主題。
 * 每條因子帶 src（來源落點）與 layer（來源層級），供 ⑤ 去重與 ⑥ 十年合成使用。
 */
import type { ZChart } from '../ziwei';
import { opposite, sanfang, palaceNameFrom } from '../ziwei';
import { SHA, PALACE_ORDER } from '../consts';
import { HUA_CITE } from '../../kb/sihua';
import { JI_PALACE, JI_CITES, JI_STAR_FLAVOR } from '../../kb/sihuaJi';
import { LQ_CITES } from '../../kb/liuqin';
import { ENGINE } from '../engineParams';
import { CFG, CAT_PALACES, type CatKey } from './config';
import type { Factor, Frame, HuaEffect, Layer } from './types';
import { palaceBase, shengNianJiPoints, fxDecorate } from './palaceBase';
import { laiyinIndex, stemFly, stackTag, scoredLayers, placeHua, makeFrame } from './placements';
import { huaEffects } from './huaEffects';
import { saturate } from './saturate';

const r2 = (x: number) => Math.round(x * 100) / 100;
const TIME_WORD: Record<string, string> = { 流年: '今年', 流月: '這個月', 流日: '今天', 大限: '這十年', 生年: '從出生盤看，' };
const TAIL = '算法：一般規則（src/kb/engine.json），不擬合任何人的事件。';

/** 化忌在某個運限宮位的讀法（入／沖／會），回傳點數與完整說明 */
function jiRelation(f: Frame, e: HuaEffect, idx: number, pn: string, palName: string): Factor | null {
  const p = e.p, ji = e.ji!; const c = f.c; const rule = JI_PALACE[pn]; if (!rule) return null;
  const rel: '入' | '沖' | '會' | null = p.at === idx ? '入' : p.at === opposite(idx) ? '沖' : sanfang(idx).slice(1, 3).includes(p.at) ? '會' : null;
  if (!rel) return null;
  const J = CFG.ji; const negScale = (1 - ji.relief.frac) * ji.amp * ji.stack;
  let neg = rel === '入' ? rule.in * ji.mult : rel === '沖' ? rule.chong * ji.mult : Math.min(0, rule.in * J.hui * ji.mult);
  const pos = rel === '入' ? rule.eff * (2 - Math.max(J.effBand[0], Math.min(J.effBand[1], ji.mult))) : 0;
  neg *= negScale;
  let value = (neg + pos) * ji.lw * J.toPoints * ENGINE.zwJi;
  const natal = p.layer.name === '生年';
  if (natal) value = shengNianJiPoints(p.star) * (rel === '會' ? J.hui : 1);
  value = r2(value);
  if (Math.abs(value) < 0.25) return null;
  const atP = c.palaces[p.at]; const L = p.layer; const sev = ji.sev; const bright = ji.bright;
  const tw = TIME_WORD[L.name] ?? '';
  const lead = rel === '入' ? rule.inText : rel === '沖' ? rule.chongText : `忌落在三合宮，間接牽動${rule.topic}，影響不大`;
  const rk = ji.relief.kind;
  const tag = rk === '祿忌同見' ? '高波動／勞而有獲' : rk === '權忌交戰' ? '權忌交戰' : rel === '沖' ? '偏波動' : rel === '會' ? '輕微牽動' : natal ? '常駐執念' : pos >= Math.abs(neg) ? (rule.tone === 'save' ? '偏收藏' : '偏投入') : (rule.tone === 'save' && pos >= Math.abs(neg) * 0.5 ? '偏收藏' : '偏壓力');
  const extra = [
    ...(bright && ji.brightMult < 1 ? [`${p.star}${bright}，力量足、影響較輕`] : []),
    ...(bright && ji.brightMult > 1 ? [`${p.star}${bright}，力量弱、影響較大`] : []),
    ...(rk === '祿忌同見' ? ['祿忌交戰／帶祿見忌：過程煩、節奏被打亂，但能拿回成果'] : []),
    ...(rk === '權忌交戰' ? [`撞上${ji.quan!.star}${stackTag(ji.quan!.n, '權')}：煩在是非、口舌與分潤拉扯，不是沒有錢`] : []),
    ...(natal ? ['這是常駐的執念與在意，不是突發的災難'] : []),
    ...(ji.stack > 1 ? ['同一處或對宮疊到大限／流年忌，份量加重'] : []),
    ...(rk === '同宮接應' && ji.relief.frac >= 0.25 ? ['有祿權接應，一邊辛苦一邊有收穫'] : []),
    ...(ji.shaN > 0 ? ['又遇煞星，要多留意'] : []),
  ];
  const plain = `〔${tag}〕${tw}${natal ? '生年化忌是常駐的執念與在意，不是突發的災難' : lead}；${p.star}化忌偏${sev.meaning}${extra.length ? '；' + extra.join('；') : ''}。`;
  const vOld = value / J.toPoints;
  const snip = rk === '祿忌同見'
    ? { caution: '過程會煩、節奏容易被打亂', tip: '這是祿忌交戰、勞而有獲：先穩住步調，再把能拿回的成果收下' }
    : rk === '權忌交戰' ? { caution: '口舌、職場政治與分潤拉扯多', tip: '公事公辦、白紙黑字，權責先講清楚' }
    : natal ? { caution: `${p.star}生年化忌是常駐的執念與在意，不是突發災難`, tip: '被大限忌或流年忌疊上時再提高警覺' }
    : rel === '入' ? (vOld >= 0.1 ? { good: rule.inSnip.good, tip: rule.inSnip.tip } : vOld > -0.6 ? { good: rule.inSnip.good, caution: rule.inSnip.caution, tip: rule.inSnip.tip } : { caution: rule.inSnip.caution, tip: rule.inSnip.tip })
    : rel === '沖' ? { caution: rule.chongSnip.caution, tip: rule.chongSnip.tip }
    : { caution: `三合宮也有牽動，${rule.topic}多留點心就好` };
  const strengthCite = ['廟', '旺'].includes(bright) ? JI_CITES.廟 : ['陷', '不'].includes(bright) ? JI_CITES.陷 : null;
  const cites = [...(strengthCite ? [strengthCite] : []), ...ji.cites].filter((x, i, a) => a.findIndex((y) => y.text === x.text) === i).slice(0, 3);
  const relWhy = rel === '入' ? `正落${palName}（原局${c.palaces[idx].name}位）` : rel === '沖' ? `落在${palName}的對宮（原局${atP.name}位），形成忌沖` : `落在${palName}的三合宮（原局${atP.name}位），間接影響`;
  const calc = natal
    ? `算法：單獨生年忌（常駐執念）依星性 ${p.star} ×${sev.severity}，扣 ${-shengNianJiPoints(p.star)} 點${rel === '會' ? `，會 ×${J.hui}` : ''}。`
    : `算法：${rel === '入' ? `入 ${rule.in}${pos ? ` ＋ 投入 ${r2(pos)}` : ''}` : rel === '沖' ? `沖 ${rule.chong}` : `會 ${r2(rule.in * J.hui)}`} × 星曜強度 ${r2(ji.mult)}（${p.star}${bright || '無廟陷資料'}、星性 ×${sev.severity}${ji.brightMult !== 1 ? `、廟旺 ×${ji.brightMult}` : ''}${ji.nuanceMult !== 1 ? `、特例 ×${r2(ji.nuanceMult)}` : ''}）${ji.relief.frac ? `，${rk} −${Math.round(ji.relief.frac * 100)}%（三種減傷取最大）` : ''}${ji.amp > 1 ? `，煞星 +${Math.round((ji.amp - 1) * 100)}%` : ''}${ji.stack > 1 ? `，疊忌 ×${ji.stack}` : ''}，層級 ×${r2(ji.lw)}（${L.name}${p.promoted ? '，流命疊上一層命宮，視同本期' : ''}），× ${J.toPoints} 換成點數。`;
  return {
    label: `${L.name}${p.star}化忌${rel}${palName}${rk === '權忌交戰' ? '（權忌交戰）' : ''}`, value,
    why: `${L.name}天干${L.stem}使${p.star}化忌，${relWhy}。${ji.notes.length ? ji.notes.join('；') + '。' : ''}${calc}`,
    plain, snip, cites: cites.length ? cites : undefined, side: '紫微', src: p.id, layer: L.name,
    ...(!natal && rel !== '會' && ji.stackN >= 2 ? { stackJi: { n: ji.stackN, star: p.star, at: palName } } : {}),
  };
}

/** 祿權科在某個運限宮位的讀法：入 ×1、化祿照（對宮）× 照、三合會 × 會 */
function luRelation(f: Frame, e: HuaEffect, idx: number, palName: string): Factor | null {
  const p = e.p; const R = CFG.hua.relation; const L = p.layer;
  const tag = e.stackMult > 1 ? `（${stackTag(p.stackN, p.hua)}）` : '';
  const stackWhy = e.stackMult > 1 ? `同一顆星在${p.stackN >= 3 ? '流年、大限、生年三層' : '多個層級'}都化${p.hua}，稱${stackTag(p.stackN, p.hua)}，加成 ×${e.stackMult}。` : '';
  const promo = p.promoted ? `流年命宮正是${f.upperMingName}，${L.name}在此的四化視同本期（權重 1）。` : '';
  const base = { side: '紫微' as const, src: p.id, layer: L.name };
  if (p.at === idx) return { ...base, label: `${L.name}${p.star}化${p.hua}入${palName}${tag}`, value: r2(e.pts * R.入), why: `${L.name}天干${L.stem}使${p.star}化${p.hua}，正落${palName}（原局${f.c.palaces[idx].name}位）。${stackWhy}${promo}`, cites: Math.abs(e.pts) >= 7.5 && HUA_CITE[p.hua] ? [HUA_CITE[p.hua]] : undefined };
  if (p.at === opposite(idx) && p.hua === '祿') return { ...base, label: `${L.name}${p.star}化祿照${palName}${tag}`, value: r2(e.pts * R.照), why: `${p.star}化祿落在${palName}的對宮，從對宮照入，有外來助力（× ${R.照}）。${stackWhy}` };
  if (sanfang(idx).slice(1, 3).includes(p.at)) return { ...base, label: `${L.name}${p.star}化${p.hua}會${palName}${tag}`, value: r2(e.pts * R.會), why: `${p.star}化${p.hua}落在${palName}的三合宮，間接影響（× ${R.會}）。${stackWhy}` };
  return null;
}

/** 本期流曜（流羊陀、流祿、流魁鉞、流昌曲、流馬、流鸞喜）入宮 */
function flowStarFactors(L: Layer, idx: number, palName: string, cat: CatKey): Factor[] {
  if (!L.stars || !L.prefix) return [];
  const FS = CFG.flowStars; const out: Factor[] = [];
  for (const s of L.stars[idx] || []) {
    const n: string = s.name; const k = n.slice(1);
    let v = 0; let why = '';
    if (/羊|陀/.test(k)) { v = FS.羊陀; why = '流羊／流陀入宮，主阻礙、衝突、拖延。'; }
    else if (k === '祿') { v = FS.祿; why = '流祿入宮，主得財、得利。'; }
    else if (/魁|鉞/.test(k)) { v = FS.魁鉞; why = '流魁鉞入宮，主貴人、機會。'; }
    else if (/昌|曲/.test(k)) { v = FS.昌曲; why = '流昌曲入宮，利文書、考試、表達。'; }
    else if (k === '馬') { v = cat === '出行' ? FS.馬.own : FS.馬.other; why = '流馬入宮，主變動、出行。'; }
    else if (/鸞|喜/.test(k)) { v = cat === '愛情' ? FS.鸞喜.own : FS.鸞喜.other; why = '流鸞／流喜入宮，主喜慶、桃花。'; }
    if (v) out.push({ label: `${n}入${palName}`, value: r2(v * L.weight * CFG.unit), why, cites: /羊|陀/.test(k) ? [{ book: '紫微斗數全書', chapter: '太微賦', text: '羊陀憑太歲以引行，病符官符皆作禍' }] : undefined, side: '紫微', src: `flow|${n}|${idx}`, layer: L.name });
  }
  return out;
}

/** 運限飛星：祿隨忌走、來因宮被引動、本期各宮宮干飛入本期命宮（每宮合計飽和） */
export function movingFeixing(f: Frame, i: number, palName: string, effects?: Map<string, HuaEffect>): Factor[] {
  const c = f.c; const P = c.palaces, out: Factor[] = []; const FX = CFG.feixing;
  const li = laiyinIndex(c);
  const add = (label: string, value: number, why: string, L?: Layer) => { if (Math.abs(value) >= 0.05) out.push({ label, value: +value.toFixed(2), why, side: '紫微', src: `fx|${label}`, layer: L?.name }); };
  for (const L of scoredLayers(f)) {
    if (L.name === '生年') continue;
    const fl = stemFly(c, L.stem);
    const lu = fl.find((x) => x.hua === '祿'), ji = fl.find((x) => x.hua === '忌');
    if (lu) {
      const A = lu.at; const aji = stemFly(c, P[A].stem).find((x) => x.hua === '忌');
      if (aji && aji.at !== A) {
        if (aji.at === i) add(`${L.name}${lu.star}祿隨忌走入${palName}`, FX.luSuiJi.into * L.weight, `飛星派：${L.name}${lu.star}化祿落在${P[A].name}，${P[A].name}宮干${P[A].stem}使${aji.star}化忌飛入本宮，祿隨忌走，好處最後歸到這裡，+${(FX.luSuiJi.into * L.weight).toFixed(1)} 點。`, L);
        else if (A === i) add(`${L.name}${lu.star}祿入${palName}隨忌走出`, FX.luSuiJi.out * L.weight, `飛星派：${L.name}${lu.star}化祿入本宮，但本宮宮干${P[A].stem}使${aji.star}化忌飛往${P[aji.at].name}，祿隨忌走，得而復失或轉手他處，${(FX.luSuiJi.out * L.weight).toFixed(1)} 點。`, L);
      }
    }
    if (i === li) {
      if (lu?.at === i) add(`${L.name}${lu.star}化祿入來因宮`, FX.laiyin.movLu * L.weight, `欽天四化：${L.name}${lu.star}化祿進入來因宮（${P[i].name}），動到一生重心的好事，+${(FX.laiyin.movLu * L.weight).toFixed(1)} 點。`, L);
      const je = ji ? effects?.get(`${L.name}|${ji.star}|忌`)?.ji : undefined; const jr = 1 - (je?.relief.frac ?? 0);
      if (ji && (ji.at === i || ji.at === opposite(i))) add(`${L.name}${ji.star}化忌${ji.at === i ? '入' : '沖'}來因宮${je?.relief.kind === '權忌交戰' ? '（權忌交戰）' : ''}`, FX.laiyin.movJi * L.weight * jr, `欽天四化：${L.name}${ji.star}化忌${ji.at === i ? '進入' : '沖到'}來因宮（${P[i].name}），根本處受牽動，${(FX.laiyin.movJi * L.weight * jr).toFixed(1)} 點${jr < 1 ? `（這顆忌的減傷 −${Math.round((1 - jr) * 100)}% 同樣適用）` : ''}。`, L);
    }
  }
  const mn = `${palName[0]}命宮`; const fm = f.mingIdx; const main = f.layers[0];
  if (i !== fm) {
    const pf = stemFly(c, P[i].stem);
    const lu = pf.find((x) => x.hua === '祿'), ji = pf.find((x) => x.hua === '忌');
    if (lu?.at === fm) add(`${palName}宮干${P[i].stem}化祿入${mn}`, FX.flowPalaceToMing.luIn, `飛星派：${palName}（原局${P[i].name}，宮干${P[i].stem}）使${lu.star}化祿飛入${mn}，這一塊的事帶來好處，+${FX.flowPalaceToMing.luIn} 點。`, main);
    if (ji?.at === fm) add(`${palName}宮干${P[i].stem}化忌入${mn}`, FX.flowPalaceToMing.jiIn, `飛星派：${palName}（宮干${P[i].stem}）使${ji.star}化忌飛入${mn}，這一塊的事讓你操心，${FX.flowPalaceToMing.jiIn} 點。`, main);
    if (ji && ji.at === opposite(fm)) add(`${palName}宮干${P[i].stem}化忌沖${mn}`, FX.flowPalaceToMing.jiChong, `飛星派：${palName}（宮干${P[i].stem}）使${ji.star}化忌沖${mn}，${FX.flowPalaceToMing.jiChong} 點。`, main);
  }
  return saturate(out.map((x) => fxDecorate(x, CFG.saturation.feixing)), CFG.saturation.feixing, '運限飛星修正');
}

/** A：一個運限宮位的全部因子（未乘宮位權重） */
export function framePalace(f: Frame, effects: Map<string, HuaEffect>, idx: number, pn: string, cat: CatKey): Factor[] {
  const palName = `${f.scopeName[0]}${pn}`; const out: Factor[] = [];
  for (const e of effects.values()) {
    const x = e.p.hua === '忌' ? jiRelation(f, e, idx, pn, palName) : luRelation(f, e, idx, palName);
    if (x) out.push(x);
  }
  out.push(...flowStarFactors(f.layers[0], idx, palName, cat));
  out.push(...palaceBase(f.c, idx, palName, cat, f.layers));
  out.push(...movingFeixing(f, idx, palName, effects));
  return out;
}

const SHA_RE = /^(擎羊|陀羅|火星|鈴星|地空|地劫)(（底盤）)?$|^流[羊陀]入/;
export const isShaFactor = (label: string) => SHA_RE.test(label);
const WHO: Record<string, string> = { 夫妻: '配偶／伴侶', 父母: '父母長輩', 子女: '子女晚輩', 兄弟: '手足' };

/** B1：依本命落宮論事（含六親宮的煞忌交沖）。frame 宮位已讀到的同一宮不重算。 */
function natalRoute(f: Frame, effects: Map<string, HuaEffect>, cat: CatKey): Factor[] {
  const pals = CFG.route.palaces[cat]; if (!pals) return [];
  const c = f.c; const RT = CFG.route; const K = RT.kin; const out: Factor[] = [];
  const shaAt = (i: number) => c.palaces[i].minor.filter((s) => SHA.includes(s.name)).map((s) => s.name);
  const main = f.layers[0];
  const flowYT = (i: number) => (main.stars?.[i] || []).filter((s: any) => /羊|陀/.test(String(s.name).slice(1))).map((s: any) => s.name as string);
  for (const [pn, w] of pals) {
    const kin = K.palaces.includes(pn);
    let jiHit = false;
    for (const e of effects.values()) {
      const p = e.p; if (p.layer.name === '生年') continue;
      if (f.idxOf(pn) === p.at) continue;
      const nn = c.palaces[p.at].name, on = c.palaces[p.chong].name;
      const tag = p.stackN >= 2 ? `（${stackTag(p.stackN, p.hua)}）` : '';
      const head = `${p.layer.name}${p.star}化${p.hua}`;
      if (nn !== pn && !(p.hua === '忌' && on === pn)) continue;
      const rel = nn === pn ? '落' : '沖';
      let v = e.pts * w * RT.w * (rel === '沖' ? RT.chong : 1);
      let kinWhy = ''; let label = `〔落宮論事〕${head}${rel === '落' ? '落' : '沖'}本命${pn}${tag}`;
      const fx: Partial<Factor> = {};
      if (p.hua === '忌' && kin) {
        jiHit = true;
        const ni = nn === pn ? p.at : p.chong;
        const sha = [...shaAt(ni), ...shaAt(opposite(ni)), ...flowYT(ni), ...flowYT(opposite(ni))];
        const amp = sha.length ? 1 + ENGINE.lqZw * Math.min(K.shaCap, K.shaEach * sha.length) : 1;
        v *= amp;
        const shaTxt = [...new Set(sha)].join('、');
        label = `〔落宮論事〕${head}${rel === '落' ? '入' : '沖'}本命${pn}${sha.length ? `，見${shaTxt}` : ''}（六親）`;
        kinWhy = sha.length ? (amp > 1 ? `${pn}宮或對宮又有${shaTxt}，煞忌交沖，古書以此論刑剋六親，加重 ×${r2(amp)}。` : `${pn}宮或對宮又有${shaTxt}（六親加重倍率目前設為 0，不另加重）。`) : '沒有煞星同會，只作提醒。';
        Object.assign(fx, {
          cites: [LQ_CITES.擎羊刑剋, ...(pn === '父母' ? [LQ_CITES.太陽剋父母] : [])],
          plain: `〔六親〕${WHO[pn]}方面${sha.length ? '容易有變故，或需要你分心照顧' : '有些事需要多關心'}；這是提醒多留意，不代表一定出事。`,
          snip: { caution: `${WHO[pn]}方面${sha.length ? '容易有變故或需要你分心照顧' : '可能有些事需要多關心'}`, tip: pn === '父母' ? '多陪長輩、留意他們的健康檢查與就醫' : pn === '子女' ? '孩子與懷孕生產相關的事多留意、遵醫囑' : pn === '夫妻' ? '重大的感情決定先冷靜，再好好談' : '手足之間的事有話直說，不要積著' },
        });
      }
      out.push({
        label, value: v, side: '紫微', src: p.id, layer: p.layer.name,
        why: `${head}${rel === '落' ? `落在本命${pn}宮` : `落本命${nn}，沖對宮${pn}`}，依落宮的宮位論事，計入「${cat}」× ${RT.w}${rel === '沖' ? ` × ${RT.chong}` : ''}${w !== 1 ? `（此宮在本類權重 ${w}）` : ''}。${kinWhy}運限宮位那一份另計。${TAIL}`,
        plain: `〔落宮論事〕${p.star}化${p.hua}${rel === '落' ? '落在' : '沖'}本命${pn}：${p.hua === '忌' ? `${pn}的事要多費心，這裡只計一小部分（×${RT.w}）` : `${pn}的事得到助力（×${RT.w}）`}。`,
        ...fx,
      });
    }
    if (kin && !jiHit) {
      const ni = f.c.palaces.findIndex((x) => x.name === pn);
      const yt = [...flowYT(ni), ...flowYT(opposite(ni))];
      if (yt.length && ENGINE.lqZw) out.push({ label: `${[...new Set(yt)].join('、')}沖入本命${pn}（六親）`, value: K.flowYangTuo * w * ENGINE.lqZw, side: '紫微', src: `flow|kin|${pn}`, layer: main.name,
        why: `當期的流羊／流陀落在本命${pn}宮或對宮（${WHO[pn]}）。算法：${K.flowYangTuo} 點 × 宮位權重 ${w}。`, cites: [LQ_CITES.羊陀太歲],
        snip: { caution: `${WHO[pn]}方面有些拉扯或耗神`, tip: '先處理家裡的事，再談其他承諾' } });
    }
  }
  return out;
}

/** B2：權忌交戰的摩擦（化忌未減傷時的點數 × toWork／toPeople） */
function quanJiFriction(f: Frame, effects: Map<string, HuaEffect>): Partial<Record<CatKey, Factor[]>> {
  const out: Partial<Record<CatKey, Factor[]>> = {}; const Q = CFG.quanJi;
  for (const e of effects.values()) {
    const ji = e.ji; if (!ji || ji.relief.kind !== '權忌交戰' || !ji.quan) continue;
    const R0 = e.pts / (1 - ji.relief.frac);
    const lbl = `〔權忌交戰〕${e.p.layer.name}${e.p.star}化忌撞${ji.quan.star}${stackTag(ji.quan.n, '權')}`;
    const why = `${e.p.layer.name}${e.p.star}化忌進入${ji.quan.star}${stackTag(ji.quan.n, '權')}所在的本命${f.c.palaces[e.p.at].name}。這顆忌本身減傷 ${Math.round(ji.relief.frac * 100)}%，另以未減傷點數（${R0.toFixed(1)}）× ${Q.toWork} 計工作、× ${Q.toPeople} 計人際，寫成口舌、職場政治、合約／分潤的摩擦。${TAIL}`;
    (out.工作 ??= []).push({ label: `${lbl}：職場政治與口舌`, value: R0 * Q.toWork, why, side: '紫微', src: e.p.id, layer: e.p.layer.name, plain: '〔權忌交戰〕職場政治、口舌與分潤拉扯多，事情做得好也要應付是非。' });
    (out.人際 ??= []).push({ label: `${lbl}：人際摩擦`, value: R0 * Q.toPeople, why, side: '紫微', src: e.p.id, layer: e.p.layer.name, plain: '〔權忌交戰〕容易遇到強勢的對手或意見分歧，公事公辦、白紙黑字。' });
  }
  return out;
}

/** C1：河洛限流疊宮——本期四化落在上一層運限的命宮（已是本期命宮時不重算） */
export function dieGong(f: Frame, effects?: Map<string, HuaEffect>): Factor[] {
  const c = f.c; const L = f.layers[0]; const out: Factor[] = []; const D = CFG.feixing.dieGong; const um = f.upperMing;
  if (um === f.mingIdx) return out;
  // 同一顆忌的減傷（③）在這裡同樣適用
  const relief = (star: string) => 1 - (effects?.get(`${L.name}|${star}|忌`)?.ji?.relief.frac ?? 0);
  const qj = (star: string) => (effects?.get(`${L.name}|${star}|忌`)?.ji?.relief.kind === '權忌交戰' ? '（權忌交戰）' : '');
  for (const x of stemFly(c, L.stem)) {
    if (x.at === um) {
      const v = (D[x.hua] ?? 0) * (x.hua === '忌' ? relief(x.star) : 1);
      out.push({ label: `${L.name}${x.star}化${x.hua}入${f.upperMingName}（疊宮）${x.hua === '忌' ? qj(x.star) : ''}`, value: v, side: '紫微', src: `${L.name}|${x.star}|${x.hua}`, layer: L.name, why: `河洛派重限流疊宮：${L.name}天干${L.stem}使${x.star}化${x.hua}，正落${f.upperMingName}（原局${c.palaces[um].name}），${x.hua === '忌' ? '上一層運限的核心被牽動，影響放大' : '上一層運限的核心得到助力'}，${v > 0 ? '+' : ''}${v} 點。` });
    } else if (x.hua === '忌' && x.at === opposite(um)) {
      const v = D['忌沖'] * relief(x.star);
      out.push({ label: `${L.name}${x.star}化忌沖${f.upperMingName}（疊宮）${qj(x.star)}`, value: v, side: '紫微', src: `${L.name}|${x.star}|${x.hua}`, layer: L.name, why: `河洛派重限流疊宮：${L.name}${x.star}化忌落在${f.upperMingName}的對宮，回沖上一層運限的核心，${v} 點。` });
    }
  }
  return saturate(out.map((x) => ({ ...x, plain: `〔河洛〕${x.label.replace(/（[^）]*）(（權忌交戰）)?$/, '')}：${x.value > 0 ? '上一層運限的核心得到助力' : '上一層運限的核心被牽動，影響放大'}。` })), CFG.saturation.dieGong, '疊宮修正');
}

/** C2：十年身宮主題——大限命宮正是身宮，大限命宮內四化對總運再加 theme.bodyW */
function themeBody(f: Frame, effects: Map<string, HuaEffect>): Factor[] {
  if (f.kind !== 'decade' || f.mingIdx !== f.c.bodyIndex) return [];
  const pts = [...effects.values()].filter((e) => e.p.at === f.mingIdx);
  const S = pts.reduce((a, e) => a + e.pts, 0); if (Math.abs(S) < 0.5) return [];
  const desc = pts.map((e) => `${e.p.layer.name}${e.p.star}化${e.p.hua}${e.p.stackN >= 2 ? '（疊）' : ''}`).join('、');
  return saturate([{ label: '〔十年主題〕大限命宮走身宮', value: S * CFG.theme.bodyW, side: '紫微', src: 'theme|body', layer: '大限', why: `大限命宮正是身宮（後天著力點），大限命宮的四化（${desc}，合計 ${r2(S)} 點）對整體的影響加重 × ${CFG.theme.bodyW}。${TAIL}` }], CFG.saturation.theme, '十年主題');
}

export interface Routed { byCat: Partial<Record<CatKey, Factor[]>>; notes: string[] }

/** ④ 主函式：計算 cats 中每個類別的因子清單 */
export function routeDomains(f: Frame, effects: Map<string, HuaEffect>, cats: CatKey[], triple: boolean): Routed {
  const byCat: Partial<Record<CatKey, Factor[]>> = {}; const notes: string[] = [];
  if (triple) notes.push(`三疊四化：流年、大限、生年天干都是${f.layers[0].stem}，祿權科忌整組三疊（祿 ×${CFG.hua.stack3.祿}、權 ×${CFG.hua.stack3.權}、科 ×${CFG.hua.stack3.科}、忌 ×${CFG.ji.stack.三忌}），收穫與風險都放大`);
  for (const e of effects.values()) if (e.ji?.relief.kind === '權忌交戰' && e.ji.quan) notes.push(`權忌交戰：${e.p.layer.name}${e.p.star}化忌進入${e.ji.quan.star}${stackTag(e.ji.quan.n, '權')}所在的本命${f.c.palaces[e.p.at].name}，凶主要是口舌、職場政治與合約／分潤摩擦，不是錢沒了`);
  const friction = quanJiFriction(f, effects);
  const transfer: Partial<Record<CatKey, Factor[]>> = {};
  let shaMoved = 0; const shaNames: string[] = []; const SM = CFG.shaMing;
  for (const cat of cats) {
    const list: Factor[] = [];
    for (const [pn, pw] of CAT_PALACES[cat]) {
      let pf = framePalace(f, effects, f.idxOf(pn), pn, cat).map((x) => ({ ...x, value: x.value * pw }));
      if (f.kind === 'year' && cat === '總運' && pn === '命宮') pf = pf.map((x) => {
        if (!isShaFactor(x.label) || x.value >= 0) return x;
        shaMoved += x.value * SM.toHealth; shaNames.push(x.label.replace('（底盤）', ''));
        return { ...x, label: `${x.label}（煞坐流命 ×${SM.total}）`, value: x.value * SM.total, why: `${x.why}煞星坐流年命宮，主要應在健康與突發變動：總運只計 ×${SM.total}，其餘 ×${SM.toHealth} 改計健康。` };
      });
      list.push(...pf);
    }
    if (cat === '總運') { list.push(...dieGong(f, effects)); list.push(...themeBody(f, effects)); }
    byCat[cat] = list;
    transfer[cat] = [...natalRoute(f, effects, cat), ...(friction[cat] ?? [])];
  }
  if (shaMoved <= -0.05) {
    notes.push(`煞坐流命：${[...new Set(shaNames)].join('、')}在流年命宮，主要應在健康與突發變動，總運只計一部分`);
    if (transfer.健康) transfer.健康.push({ label: `〔煞坐流命〕${[...new Set(shaNames)].join('、')}坐流年命宮：健康與突發變動`, value: shaMoved, side: '紫微', src: 'shaMing', layer: f.layers[0].name, why: `煞星坐流年命宮，主急躁、發炎、外傷、開刀或突如其來的變動；從總運移出 ×${SM.toHealth} 改計健康。${TAIL}`, plain: '〔煞坐流命〕這一年容易急躁、發炎或有突發變動，健康要多留意。' });
  }
  for (const cat of cats) byCat[cat]!.push(...saturate((transfer[cat] ?? []).map((x) => ({ ...x, value: r2(x.value) })), CFG.saturation.route, '跨類別轉移'));
  for (const cat of cats) byCat[cat] = byCat[cat]!.map((x) => ({ ...x, value: r2(x.value) }));
  return { byCat, notes };
}
export { palaceNameFrom };

/** 檢視用：單一宮位（運限宮名 pn、顯示名 palName）的化忌因子。測試與說明頁用，計分仍走 routeDomains。 */
export function jiFactors(c: ZChart, natalIdx: number, pn: string, palName: string, layers: { stem: string; weight: number; name: string }[]): Factor[] {
  const k = PALACE_ORDER.indexOf(pn as any); const f = makeFrame(c, layers, (natalIdx + k) % 12);
  const eff = huaEffects(f, placeHua(f));
  return [...eff.values()].filter((e) => e.p.hua === '忌').map((e) => jiRelation(f, e, natalIdx, pn, palName)).filter((x): x is Factor => !!x);
}
