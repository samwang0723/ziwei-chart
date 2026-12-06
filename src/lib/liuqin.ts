/**
 * 六親規則（家庭／配偶）：古籍先定方向與先驗力度，整體再乘 ENGINE.lqZw（紫微）與 ENGINE.lqBz（八字）。
 *  紫微：以「本命」夫妻／父母／子女／兄弟宮為準，看當期（流年、大限、流月…）化忌入或沖、原局煞星與流羊陀。
 *  八字：歲運地支沖、刑六親宮位；歲運十神剋六親星；流年喪門、弔客。
 */
import type { ZChart } from './ziwei';
import { starLocator, opposite, palaceIndexFrom } from './ziwei';
import { SIHUA, HUA, SHA } from './consts';
import type { BaZi } from './bazi';
import { tenGod, tenGodOfBranch, GOD_GROUP, gzParts, type GzLayer } from './bazi';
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

const CH: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const XING: Record<string, string[]> = { 寅: ['巳', '申'], 巳: ['寅', '申'], 申: ['寅', '巳'], 丑: ['戌', '未'], 戌: ['丑', '未'], 未: ['丑', '戌'], 子: ['卯'], 卯: ['子'], 辰: ['辰'], 午: ['午'], 酉: ['酉'], 亥: ['亥'] };
const BR = '子丑寅卯辰巳午未申酉戌亥';

/** 六親星（十神類別或十神名）與剋它的類別 */
function relTargets(bz: BaZi, cat: LqCat): { who: string; star: (god: string) => boolean; starName: string; attacker: string; spouse?: boolean; cite: keyof typeof LQ_CITES }[] {
  const male = bz.gender === '男';
  if (cat === '愛情') return male
    ? [{ who: '妻', star: (g) => GOD_GROUP[g] === '財', starName: '財星', attacker: '比劫', spouse: true, cite: '六親受剋' }]
    : [{ who: '夫', star: (g) => GOD_GROUP[g] === '官殺', starName: '官殺', attacker: '食傷', spouse: true, cite: '傷官見官' }];
  return [
    { who: '母', star: (g) => g === '正印', starName: '正印', attacker: '財', cite: '六親受剋' },
    { who: '父', star: (g) => g === '偏財', starName: '偏財', attacker: '比劫', cite: '六親受剋' },
    male ? { who: '子女', star: (g) => GOD_GROUP[g] === '官殺', starName: '官殺', attacker: '食傷', cite: '傷官見官' }
      : { who: '子女', star: (g) => GOD_GROUP[g] === '食傷', starName: '食傷', attacker: '印', cite: '六親受剋' },
  ];
}

export function liuqinBzFactors(bz: BaZi, cat: LqCat, gzs: GzLayer[]): Factor[] {
  // 倍率只作用在扣分（沖刑、剋六親星、喪門弔客）；子女星、印星的正面因子固定，不隨倍率變
  const k = ENGINE.lqBz;
  const W = LQ_W.bz; const dm = bz.dayMaster; const out: Factor[] = [];
  const P = bz.pillars;
  const natalGods = [...[P[0], P[1], P[3]].map((p) => tenGod(dm, p.gan)), ...P.map((p) => tenGodOfBranch(dm, p.zhi))];
  for (const e of gzs) {
    const { name, weight: w } = e; const { g, z } = gzParts(e); const gz = g + z;
    const gg = g ? tenGod(dm, g) : '', zg = z ? tenGodOfBranch(dm, z) : '';
    // 1) 宮位：家庭看年（祖上，半權）、月（父母）、時（子女）；配偶的日支沖刑已在一般八字因子
    if (cat === '家庭' && k) {
      for (const [pi, who, mult] of [[1, '父母', 1], [0, '祖上', W.祖上宮倍率], [3, '子女', 1]] as [number, string, number][]) {
        const pz = P[pi].zhi; const lab = ['年', '月', '日', '時'][pi];
        if (z && CH[pz] === z) out.push({ side: '八字', label: `${name}${z}沖${lab}支${pz}（${who}宮）`, value: r2(W.沖宮 * mult * w * k),
          why: `《子平真詮》宮分：年月日時依序為祖、父、妻、子。${name}地支${z}沖${lab}支${pz}，${who}宮受沖。算法：${W.沖宮}×${mult}，乘層級 ${w}、六親倍率 ${k}。`, cites: [LQ_CITES.宮分],
          snip: { caution: `${who === '子女' ? '子女晚輩' : '家中長輩'}方面容易有變動`, tip: who === '子女' ? '孩子、懷孕與生產相關的事多一分謹慎' : '多回家看看長輩，健康檢查別拖' } });
        else if (z && XING[pz]?.includes(z)) out.push({ side: '八字', label: `${name}${z}刑${lab}支${pz}（${who}宮）`, value: r2(W.刑宮 * mult * w * k),
          why: `${name}地支${z}刑${lab}支${pz}（${who}宮），主牽制、內耗。算法：${W.刑宮}×${mult}，乘層級 ${w}、六親倍率 ${k}。`, cites: [LQ_CITES.宮分] });
      }
      // 喪門弔客：只看流年
      if (name === '流年' && z) {
        const yb = BR.indexOf(P[0].zhi), zb = BR.indexOf(z);
        const tag = zb === (yb + 2) % 12 ? '喪門' : zb === (yb + 10) % 12 ? '弔客' : '';
        if (tag) out.push({ side: '八字', label: `流年${z}為${tag}（年支${P[0].zhi}）`, value: r2(W.喪門弔客 * k),
          why: `生年${P[0].zhi}，${tag === '喪門' ? '命前三辰' : '命後三辰'}為${z}，今年太歲在${z}，屬${tag}。神煞只作輕度提醒。算法：${W.喪門弔客}，乘六親倍率 ${k}。`, cites: [LQ_CITES.喪門弔客],
          snip: { caution: '家族長輩的健康與禮俗之事多留意', tip: '親友間的探望、慰問別省略' } });
      }
    }
    // 2) 十神剋六親星
    for (const t of k ? relTargets(bz, cat) : []) {
      const hit = [gg, zg].filter(Boolean).some((x) => GOD_GROUP[x] === t.attacker);
      if (!hit) continue;
      const inNatal = natalGods.some((x) => t.star(x));
      const base = (t.spouse ? W.剋配偶星 : W.剋星) * (inNatal ? 1 : W.元無減半);
      out.push({ side: '八字', label: `${name}${gz}見${t.attacker}剋${t.starName}（${t.who}）`, value: r2(base * w * k),
        why: `${t.who}以${t.starName}為代表（${bz.gender}命）。${name}${gz}帶${t.attacker}，${t.attacker}剋${t.starName}${inNatal ? '' : '；原局沒有明顯的' + t.starName + '，依「元無者輕」減半'}。算法：${base}，乘層級 ${w}、六親倍率 ${k}。`,
        cites: [LQ_CITES[t.cite], LQ_CITES.用神配六親],
        snip: { caution: t.spouse ? '感情裡容易有第三方、競爭或意見對立' : `${t.who}方面需要多分心照顧`, tip: t.spouse ? '重大決定先冷靜，不要在情緒上做決定' : `多關心${t.who === '子女' ? '孩子（含懷孕、生產）' : t.who === '母' ? '母親' : '父親'}的狀況` } });
    }
    // 3) 家庭的正面：六親星現、印星扶身
    if (cat === '家庭') {
      const child = relTargets(bz, '家庭')[2];
      if ((gg && child.star(gg)) || (zg && child.star(zg))) out.push({ side: '八字', label: `${name}見子女星（${child.starName}）`, value: r2(W.六親星現 * w),
        why: `${bz.gender}命以${child.starName}為子女，${name}出現子女星，主子女、添丁之事被引動。`, cites: [LQ_CITES.用神配六親], snip: { good: '家裡有添丁、孩子或晚輩方面的好消息' } });
      if (GOD_GROUP[gg] === '印' || GOD_GROUP[zg] === '印') out.push({ side: '八字', label: `${name}見印星（長輩扶持）`, value: r2(W.印扶 * w),
        why: '印星生身，代表母親、長輩與庇蔭。', cites: [LQ_CITES.用神配六親], snip: { good: '長輩或家人的支持比較到位' } });
    }
  }
  return out;
}
