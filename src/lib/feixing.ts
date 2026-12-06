/**
 * 飛星派、欽天四化、河洛派的技法，疊在三合派點數之上（見 docs/scoring-rules.md「多派技法」）。
 * 單位與三合四化相同（祿 +15、忌 −20 的點數），每宮合計限制在 ±FX.cap 點，只作修正，不取代三合。
 * - 自化：離心（本宮宮干化本宮星，↓）主外洩、有而易散；向心（對宮宮干化入本宮星，↑）主得到、收進來。
 * - 宮干飛化：命宮宮干的祿忌飛入本宮或沖本宮；本宮宮干的祿忌飛入命宮或沖命；祿祿、忌忌交流。
 * - 來因宮（欽天四化）：與生年天干同干的宮位（甲、乙年不取子、丑），一生重心所在。
 * - 祿隨忌走：運限化祿所在宮，其宮干化忌飛往何處，祿就跟著走到哪裡。
 * - 河洛（限流疊宮）：本期四化落在上一層運限的命宮（流年看大限命宮，大限看本命命宮）。
 */
import type { ZChart } from './ziwei';
import { starLocator, opposite } from './ziwei';
import { SIHUA, HUA } from './consts';
import type { Factor } from './fortune';
import FXJ from '../kb/feixing.json';

export const FX = FXJ as unknown as {
  version: number; cap: number;
  selfOut: Record<string, number>; selfIn: Record<string, number>;
  mingFly: { luIn: number; jiIn: number; jiChong: number }; toMing: { luIn: number; jiIn: number; jiChong: number };
  exchange: { luLu: number; jiJi: number }; laiyin: { base: number; movLu: number; movJi: number };
  luSuiJi: { into: number; out: number }; flowPalaceToMing: { luIn: number; jiIn: number; jiChong: number };
  dieGong: Record<string, number>;
};

const HUA_SENSE: Record<string, string> = { 祿: '得利、有緣', 權: '掌握、用力', 科: '名聲、貴人', 忌: '執著、虧欠' };

/** 來因宮：與生年天干同干的宮位；甲、乙年各有兩宮同干，取寅卯起算的那一宮（不取子、丑）。 */
export function laiyinIndex(c: ZChart): number {
  const hits = c.palaces.filter((p) => p.stem === c.yearStem);
  if (!hits.length) return -1;
  return (hits.find((p) => p.branch !== '子' && p.branch !== '丑') ?? hits[0]).index;
}
/** 某宮宮干的四化落點 */
export function stemFly(c: ZChart, stem: string): { hua: string; star: string; at: number }[] {
  const loc = starLocator(c);
  return (SIHUA[stem] ?? []).map((star, k) => ({ hua: HUA[k], star, at: loc[star] ?? -1 })).filter((x) => x.at >= 0);
}


/** 飛星類因子的白話一行與算法註記 */
function hintOf(label: string, v: number): string {
  if (/疊宮/.test(label)) return v > 0 ? '上一層運限的核心得到助力' : '上一層運限的核心被牽動，影響放大';
  if (/離心/.test(label)) return /忌/.test(label) ? '容易漏失、守不住，事情不了了之' : '力量往外散，有而易失';
  if (/向心/.test(label)) return v > 0 ? '外來的助力收進來' : '外來的牽絆壓進來';
  if (/祿隨忌走入/.test(label)) return '好處最後歸到這裡';
  if (/隨忌走出/.test(label)) return '好處進來又轉手出去，得而復失';
  if (/來因/.test(label)) return v > 0 ? '一生重心所在，被吉化引動' : '一生重心所在，被化忌牽動';
  if (/交流/.test(label)) return v > 0 ? '雙向互惠' : '彼此牽絆、互相虧欠';
  if (/化忌沖/.test(label)) return '這一塊容易受衝擊，節奏被打亂';
  if (/化忌/.test(label)) return '這一塊讓你在意、操心，也容易有虧欠感';
  return '這一塊容易有好處、有緣分';
}
export function fxDecorate(f: Factor): Factor {
  const tag = /疊宮/.test(f.label) ? '河洛' : /來因/.test(f.label) ? '欽天' : '飛星';
  return { ...f, plain: f.plain ?? `〔${tag}〕${f.label.replace(/（[^）]*）$/, '')}：${hintOf(f.label, f.value)}。`, why: /算法：/.test(f.why) ? f.why : `${f.why}算法：多派修正項，每宮合計限制在 ±${FX.cap} 點內。` };
}

function capList(list: Factor[], cap = FX.cap): Factor[] {
  list = list.map(fxDecorate);
  const sum = list.reduce((a, b) => a + b.value, 0);
  if (Math.abs(sum) <= cap || !sum) return list;
  const k = cap / Math.abs(sum);
  return list.map((f) => ({ ...f, value: +(f.value * k).toFixed(2), why: `${f.why}（飛星類修正合計超過 ±${cap} 點，等比縮到上限）` }));
}

/** 本命底盤的飛星項：自化、命宮與本宮的宮干飛化、祿忌交流、來因宮。 */
export function natalFeixing(c: ZChart, i: number, palName: string): Factor[] {
  const P = c.palaces, p = P[i], soul = c.soulIndex, out: Factor[] = [];
  const opp = P[opposite(i)];
  const add = (label: string, value: number, why: string) => { if (value) out.push({ label, value, why, side: '紫微', base: true }); };
  for (const s of [...p.major, ...p.minor]) {
    for (const h of s.selfHua) add(`原局${p.name}${s.name}自化${h}（離心）`, FX.selfOut[h] ?? 0, `飛星派：本宮宮干${p.stem}使同宮${s.name}化${h}，稱離心自化（↓），${h === '忌' ? '主漏失、守不住、事情容易不了了之' : `${HUA_SENSE[h]}的力量往外散，有而易失`}，${FX.selfOut[h]} 點。`);
    for (const h of s.inHua ?? []) add(`原局${p.name}${s.name}向心化${h}（對宮飛入）`, FX.selfIn[h] ?? 0, `飛星派：對宮（${opp.name}，宮干${opp.stem}）使本宮${s.name}化${h}，稱向心自化（↑），${h === '忌' ? '外來的牽絆壓進來' : `外來的${HUA_SENSE[h]}收進本宮`}，${FX.selfIn[h] > 0 ? '+' : ''}${FX.selfIn[h]} 點。`);
  }
  const ming = P[soul];
  if (i !== soul) {
    const mf = stemFly(c, ming.stem);
    const lu = mf.find((x) => x.hua === '祿'), ji = mf.find((x) => x.hua === '忌');
    if (lu?.at === i) add(`本命命宮干${ming.stem}化祿入原局${p.name}`, FX.mingFly.luIn, `飛星派：命宮宮干${ming.stem}使${lu.star}化祿飛入${p.name}，主自己看重、願意經營這一宮，緣分好，+${FX.mingFly.luIn} 點。`);
    if (ji?.at === i) add(`本命命宮干${ming.stem}化忌入原局${p.name}`, FX.mingFly.jiIn, `飛星派：命宮宮干${ming.stem}使${ji.star}化忌飛入${p.name}，主執著、在意、投入，也容易在這裡有虧欠感，${FX.mingFly.jiIn} 點。`);
    if (ji && ji.at === opposite(i)) add(`本命命宮干${ming.stem}化忌沖原局${p.name}`, FX.mingFly.jiChong, `飛星派：命宮宮干${ming.stem}使${ji.star}化忌入${P[ji.at].name}，正沖${p.name}，主這一宮易受自己的情緒與做法衝擊，${FX.mingFly.jiChong} 點。`);
    const pf = stemFly(c, p.stem);
    const plu = pf.find((x) => x.hua === '祿'), pji = pf.find((x) => x.hua === '忌');
    if (plu?.at === soul) add(`原局${p.name}干${p.stem}化祿入本命命宮`, FX.toMing.luIn, `飛星派：${p.name}宮干${p.stem}使${plu.star}化祿飛入命宮，這一宮的人事物對自己有利，+${FX.toMing.luIn} 點。`);
    if (pji?.at === soul) add(`原局${p.name}干${p.stem}化忌入本命命宮`, FX.toMing.jiIn, `飛星派：${p.name}宮干${p.stem}使${pji.star}化忌飛入命宮，這一宮的事會回頭讓自己操心，${FX.toMing.jiIn} 點。`);
    if (pji && pji.at === opposite(soul)) add(`原局${p.name}干${p.stem}化忌沖本命命宮`, FX.toMing.jiChong, `飛星派：${p.name}宮干${p.stem}使${pji.star}化忌入遷移、沖命宮，這一宮的事對自己衝擊較大，${FX.toMing.jiChong} 點。`);
    if (lu?.at === i && plu?.at === soul) add(`本命命宮與原局${p.name}祿祿交流`, FX.exchange.luLu, `飛星派：命宮化祿入${p.name}、${p.name}化祿回命，祿祿交流，雙向互惠，+${FX.exchange.luLu} 點。`);
    if (ji?.at === i && pji?.at === soul) add(`本命命宮與原局${p.name}忌忌交流`, FX.exchange.jiJi, `飛星派：命宮化忌入${p.name}、${p.name}化忌回命，忌忌交流，彼此牽絆、互相虧欠，${FX.exchange.jiJi} 點。`);
  } else {
    const ji = stemFly(c, ming.stem).find((x) => x.hua === '忌');
    if (ji && ji.at === opposite(soul)) add(`本命命宮干${ming.stem}化忌入遷移、回沖命宮`, FX.mingFly.jiChong, `飛星派：命宮宮干${ming.stem}使${ji.star}化忌入遷移、回沖命宮，主奔波、心不定，${FX.mingFly.jiChong} 點。`);
  }
  if (i === laiyinIndex(c)) add(`來因宮在原局${p.name}`, FX.laiyin.base, `欽天四化：${p.name}宮干${p.stem}與生年天干相同，是來因宮，代表這一生的重心與緣起，+${FX.laiyin.base} 點。`);
  return capList(out);
}

export interface FxLayer { stem: string; weight: number; name: string }
/** 運限的飛星項：祿隨忌走、來因宮被引動、流年各宮宮干飛入流命。 */
export function movingFeixing(c: ZChart, i: number, palName: string, layers: FxLayer[], flowMing: number): Factor[] {
  const P = c.palaces, out: Factor[] = [];
  const li = laiyinIndex(c);
  const add = (label: string, value: number, why: string) => { if (Math.abs(value) >= 0.05) out.push({ label, value: +value.toFixed(2), why, side: '紫微' }); };
  for (const L of layers) {
    if (L.name === '生年') continue;
    const fl = stemFly(c, L.stem);
    const lu = fl.find((x) => x.hua === '祿'), ji = fl.find((x) => x.hua === '忌');
    if (lu) {
      const A = lu.at; const aji = stemFly(c, P[A].stem).find((x) => x.hua === '忌');
      if (aji && aji.at !== A) {
        if (aji.at === i) add(`${L.name}${lu.star}祿隨忌走入${palName}`, FX.luSuiJi.into * L.weight, `飛星派：${L.name}${lu.star}化祿落在${P[A].name}，${P[A].name}宮干${P[A].stem}使${aji.star}化忌飛入本宮，祿隨忌走，好處最後歸到這裡，+${(FX.luSuiJi.into * L.weight).toFixed(1)} 點。`);
        else if (A === i) add(`${L.name}${lu.star}祿入${palName}隨忌走出`, FX.luSuiJi.out * L.weight, `飛星派：${L.name}${lu.star}化祿入本宮，但本宮宮干${P[A].stem}使${aji.star}化忌飛往${P[aji.at].name}，祿隨忌走，得而復失或轉手他處，${(FX.luSuiJi.out * L.weight).toFixed(1)} 點。`);
      }
    }
    if (i === li) {
      if (lu?.at === i) add(`${L.name}${lu.star}化祿入來因宮`, FX.laiyin.movLu * L.weight, `欽天四化：${L.name}${lu.star}化祿進入來因宮（${P[i].name}），動到一生重心的好事，+${(FX.laiyin.movLu * L.weight).toFixed(1)} 點。`);
      if (ji && (ji.at === i || ji.at === opposite(i))) add(`${L.name}${ji.star}化忌${ji.at === i ? '入' : '沖'}來因宮`, FX.laiyin.movJi * L.weight, `欽天四化：${L.name}${ji.star}化忌${ji.at === i ? '進入' : '沖到'}來因宮（${P[i].name}），根本處受牽動，${(FX.laiyin.movJi * L.weight).toFixed(1)} 點。`);
    }
  }
  // 流年（本期）的各宮宮干飛入流命：只看主層級（權重 1）
  const mn = `${palName[0]}命宮`;
  if (i !== flowMing) {
    const pf = stemFly(c, P[i].stem);
    const lu = pf.find((x) => x.hua === '祿'), ji = pf.find((x) => x.hua === '忌');
    if (lu?.at === flowMing) add(`${palName}宮干${P[i].stem}化祿入${mn}`, FX.flowPalaceToMing.luIn, `飛星派：${palName}（原局${P[i].name}，宮干${P[i].stem}）使${lu.star}化祿飛入${mn}，這一塊的事帶來好處，+${FX.flowPalaceToMing.luIn} 點。`);
    if (ji?.at === flowMing) add(`${palName}宮干${P[i].stem}化忌入${mn}`, FX.flowPalaceToMing.jiIn, `飛星派：${palName}（宮干${P[i].stem}）使${ji.star}化忌飛入${mn}，這一塊的事讓你操心，${FX.flowPalaceToMing.jiIn} 點。`);
    if (ji && ji.at === opposite(flowMing)) add(`${palName}宮干${P[i].stem}化忌沖${mn}`, FX.flowPalaceToMing.jiChong, `飛星派：${palName}（宮干${P[i].stem}）使${ji.star}化忌沖${mn}，${FX.flowPalaceToMing.jiChong} 點。`);
  }
  return capList(out);
}

/** 河洛派「限流疊宮」：本期四化落在上一層運限的命宮（流年看大限命宮；大限看本命命宮）。只計入總運一次。 */
export function dieGongFactors(c: ZChart, stem: string, layerName: string, upperMing: number, upperName: string): Factor[] {
  const out: Factor[] = [];
  for (const x of stemFly(c, stem)) {
    if (x.at === upperMing) {
      const v = FX.dieGong[x.hua] ?? 0;
      out.push({ label: `${layerName}${x.star}化${x.hua}入${upperName}（疊宮）`, value: v, why: `河洛派重限流疊宮：${layerName}天干${stem}使${x.star}化${x.hua}，正落${upperName}（原局${c.palaces[upperMing].name}），${x.hua === '忌' ? '上一層運限的核心被牽動，影響放大' : '上一層運限的核心得到助力'}，${v > 0 ? '+' : ''}${v} 點。`, side: '紫微' });
    } else if (x.hua === '忌' && x.at === opposite(upperMing)) {
      const v = FX.dieGong['忌沖'];
      out.push({ label: `${layerName}${x.star}化忌沖${upperName}（疊宮）`, value: v, why: `河洛派重限流疊宮：${layerName}${x.star}化忌落在${upperName}的對宮，回沖上一層運限的核心，${v} 點。`, side: '紫微' });
    }
  }
  return capList(out);
}
