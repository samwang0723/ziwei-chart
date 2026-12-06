/**
 * 六親規則（家庭／配偶）：古籍先定方向與先驗力度，整體再乘 ENGINE.lqZw。
 *  紫微：以「本命」夫妻／父母／子女／兄弟宮為準，看當期（流年、大限、流月…）化忌入或沖、原局煞星與流羊陀。
 */
import type { ZChart } from './ziwei';
import { starLocator, opposite, palaceIndexFrom } from './ziwei';
import { SIHUA, HUA, SHA } from './consts';
import { ENGINE } from './engineParams';
import { LQ_CITES, LQ_W } from '../kb/liuqin';
import type { Factor } from './fortune';

export type LqCat = '愛情' | '家庭';
const PAL: Record<LqCat, [string, number][]> = { 愛情: [['夫妻', 1]], 家庭: [['父母', 1], ['子女', 1], ['兄弟', 0.5]] };
const WHO: Record<string, string> = { 夫妻: '配偶／伴侶', 父母: '父母長輩', 子女: '子女晚輩', 兄弟: '手足' };
const r2 = (x: number) => Math.round(x * 100) / 100;

interface ZLayer { stem: string; weight: number; name: string; stars?: any[][]; prefix?: string }

export function liuqinZwFactors(c: ZChart, cat: LqCat, layers: ZLayer[]): Factor[] {
  const k = ENGINE.lqZw; if (!k) return [];
  const loc = starLocator(c); const W = LQ_W.zw; const out: Factor[] = [];
  const timeLayers = layers.filter((l) => l.name !== '生年');
  const main = timeLayers[0];
  for (const [pn, pw] of PAL[cat]) {
    const ni = palaceIndexFrom(c.soulIndex, pn); const opp = opposite(ni);
    const shaHere = (i: number) => c.palaces[i].minor.filter((s) => SHA.includes(s.name)).map((s) => s.name);
    const flowYT = (main?.stars?.[ni] || []).concat(main?.stars?.[opp] || []).filter((s: any) => /羊|陀/.test(s.name.slice(1))).map((s: any) => s.name);
    let used = false;
    for (const L of timeLayers) {
      const star = SIHUA[L.stem][3]; const at = loc[star]; // 第 4 個是化忌
      if (at == null || HUA[3] !== '忌') continue;
      const rel = at === ni ? '入' : at === opp ? '沖' : null; if (!rel) continue;
      const sha = [...shaHere(ni), ...shaHere(opp), ...(L === main ? flowYT : [])];
      const lw = L.weight >= 1 ? 1 : L.weight;
      const base = sha.length ? W.煞忌 * (1 + Math.min(W.煞上限, W.每多一煞 * (sha.length - 1))) : W.忌;
      const value = r2(base * lw * pw * k);
      out.push({ side: '紫微', label: `${L.name}${star}化忌${rel}本命${pn}${sha.length ? `，見${[...new Set(sha)].join('、')}` : ''}（六親）`, value,
        why: `${L.name}天干${L.stem}使${star}化忌，${rel === '入' ? '落入' : '沖'}本命${pn}宮（${WHO[pn]}）。${sha.length ? `${pn}宮或對宮又有${[...new Set(sha)].join('、')}，煞忌交沖，古書以此論刑剋六親。` : '沒有煞星同會，只作輕度提醒。'}算法：${sha.length ? `煞忌 ${W.煞忌}，每多一煞加重 ${W.每多一煞 * 100}%` : `只見忌 ${W.忌}`}，乘層級 ${lw}、宮位 ${pw}、六親倍率 ${k}。`,
        cites: [LQ_CITES.擎羊刑剋, ...(pn === '父母' ? [LQ_CITES.太陽剋父母] : [])],
        plain: `〔六親〕${WHO[pn]}方面${sha.length ? '容易有變故，或需要你分心照顧' : '有些事需要多關心'}；這是提醒多留意，不代表一定出事。`,
        snip: { caution: `${WHO[pn]}方面${sha.length ? '容易有變故或需要你分心照顧' : '可能有些事需要多關心'}`, tip: pn === '父母' ? '多陪長輩、留意他們的健康檢查與就醫' : pn === '子女' ? '孩子與懷孕生產相關的事多留意、遵醫囑' : pn === '夫妻' ? '重大的感情決定先冷靜，再好好談' : '手足之間的事有話直說，不要積著' } });
      used = true;
    }
    if (!used && flowYT.length) {
      const value = r2(W.羊陀 * pw * k);
      out.push({ side: '紫微', label: `${[...new Set(flowYT)].join('、')}沖入本命${pn}（六親）`, value,
        why: `當期的流羊／流陀落在本命${pn}宮或對宮（${WHO[pn]}）。算法：${W.羊陀}，乘宮位 ${pw}、六親倍率 ${k}。`, cites: [LQ_CITES.羊陀太歲],
        snip: { caution: `${WHO[pn]}方面有些拉扯或耗神`, tip: '先處理家裡的事，再談其他承諾' } });
    }
  }
  return out;
}
