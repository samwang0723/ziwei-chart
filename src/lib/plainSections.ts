/**
 * 八字／紫微分析頁的白話層：每個分析區塊（與每個流派）都編成
 * 「一句話總結／好的地方／要注意／建議」，技術推論則收在「命理依據」裡。
 * 文字來自 src/kb/plainText.ts 與同一份盤面資料，不另外捏造內容。
 */
import type { PlainTalk } from './analysis/types';
import type { BaZi } from './bazi';
import { GOD_GROUP } from './bazi';
import type { ZChart, Horo, ZPalace } from './ziwei';
import { opposite, sanfang, flyHua } from './ziwei';
import { LUCKY, SHA } from './consts';
import { SHENSHA_MEANING } from '../kb/bazi';
import { FLY_MEANING } from '../kb/palaces';
import { detectPatterns } from '../kb/patterns';
import { plainFromPalace, plainFromBazi } from './plain';
import { adaptTalk, type LifeContext } from './life';
import type { CatKey } from './fortune';
import {
  DAY_MASTER_PLAIN, GEJU_PLAIN, STRENGTH_PLAIN, ELEMENT_PLAIN, TEN_GOD_PLAIN, GROUP_PLAIN, REL_PLAIN, SHENSHA_PLAIN,
  PALACE_PLAIN, MINOR_PLAIN, CHANGSHENG_PLAIN, PATTERN_PLAIN, type P,
} from '../kb/plainText';

const fromP = (p: P): PlainTalk => ({ headline: p.h, good: p.g, caution: p.c, advice: p.a });
const T = (headline: string, good: string, caution: string, advice: string): PlainTalk => ({ headline, good, caution, advice });
const end = (s: string) => (/[。！？]$/.test(s) ? s : s + '。');
const join = (xs: string[], sep = '') => xs.filter(Boolean).map(end).join(sep);
const HARSH = ['六沖', '相害', '相刑', '相破', '天干相沖', '天干相克', '自刑'];
const PILLAR_AREA: Record<string, string> = { 年: '祖上、早年與外在環境', 月: '父母、事業與成長環境', 日: '自己與配偶', 時: '子女、晚年與計畫' };
const SEASON: Record<string, { name: string; nature: string; good: string; caution: string }> = {
  春: { name: '春天', nature: '氣候回暖、生機旺盛', good: '做事有朝氣，點子與機會比較多', caution: '想法太多時容易發散、沒有收尾' },
  夏: { name: '夏天', nature: '天氣偏熱、偏燥', good: '熱情、行動力強', caution: '容易急躁、上火、情緒起伏大' },
  秋: { name: '秋天', nature: '天氣轉涼、偏乾', good: '頭腦清楚、做事有條理', caution: '容易太嚴肅、挑剔，對自己與別人都要求很高' },
  冬: { name: '冬天', nature: '天氣偏冷、偏潮', good: '沉得住氣、思慮周到', caution: '容易缺乏動力、想縮起來不動' },
};
const seasonOf = (br: string) => ('寅卯辰'.includes(br) ? '春' : '巳午未'.includes(br) ? '夏' : '申酉戌'.includes(br) ? '秋' : '冬');


const PALACE_CAT: Record<string, CatKey> = {
  命宮: '總運', 遷移: '出行', 福德: '總運', 官祿: '工作', 財帛: '財運', 田宅: '財運',
  夫妻: '愛情', 疾厄: '健康', 僕役: '人際', 兄弟: '人際', 父母: '父母', 子女: '子女',
};
const palaceCat = (c: ZChart, idx: number): CatKey => PALACE_CAT[c.palaces[idx].name] || '總運';
const withLife = <T extends PlainTalk | undefined>(p: T, cat: CatKey, life?: LifeContext): T => (p ? adaptTalk(p as PlainTalk, cat, life) as T : p);

// ───────────────────────── 八字 ─────────────────────────
const elementTotals = (b: BaZi) => {
  const tot: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  for (const d of b.strength.detail) tot[d.el] = (tot[d.el] || 0) + d.weight;
  return Object.entries(tot).sort((a, z) => z[1] - a[1]);
};
const favAdvice = (b: BaZi) => {
  const f = b.yongshen.favorable[0];
  return f ? `對你比較有幫助的是「${f}」：${ELEMENT_PLAIN[f].use}。` : '';
};

export function baziOverviewPlain(b: BaZi, life?: LifeContext): PlainTalk {
  const tot = elementTotals(b);
  const top = tot[0][0], low = tot[tot.length - 1][0];
  const dm = DAY_MASTER_PLAIN[b.dayMaster];
  return withLife(T(
    `四根柱子合起來看，「${top}」最旺、「${low}」最弱；你是${b.dayMaster}日主，整體${b.strength.verdict}。`,
    `你在「${ELEMENT_PLAIN[top].name}」這一面比較有本錢。${dm ? dm.g : ''}`,
    end(ELEMENT_PLAIN[top].over) + `「${low}」相對偏少，這一面比較需要靠生活習慣補一補。`,
    favAdvice(b) + '不用刻意改變自己，把這些小事變成習慣就好。',
  ), '總運', life);
}
export function baziSectionPlain(title: string, b: BaZi, focus?: { dayunGz?: string; yearGz?: string; monthGz?: string; dayGz?: string }, life?: LifeContext): PlainTalk | undefined {
  const dm = b.dayMaster;
  const raw = ((): PlainTalk | undefined => {
  switch (title) {
    case '日主性情': return DAY_MASTER_PLAIN[dm] ? fromP(DAY_MASTER_PLAIN[dm]) : undefined;
    case '月令與格局': {
      const hit = GEJU_PLAIN.find((x) => b.geju.name.includes(x.key));
      return hit ? fromP(hit.p) : undefined;
    }
    case '日主強弱': {
      const p = STRENGTH_PLAIN[b.strength.verdict]; if (!p) return undefined;
      return T(p.h, p.g + (b.strength.deLing ? '而且出生的月份站在你這邊，是加分。' : ''), p.c + (b.strength.deLing ? '' : '出生的月份沒有直接幫到你，要靠其他柱子的支持。'), p.a);
    }
    case '用神喜忌': {
      const fav = b.yongshen.favorable, un = b.yongshen.unfavorable;
      if (!fav.length) return undefined;
      return T(
        `對你最有幫助的是「${fav.join('、')}」${un.length ? `，比較要避免過度的是「${un.join('、')}」` : ''}。`,
        join(fav.slice(0, 2).map((e) => `「${e}」：${ELEMENT_PLAIN[e].use}`), ''),
        un.length ? join(un.slice(0, 2).map((e) => ELEMENT_PLAIN[e].over), '') + '這些是「不用再加碼」的方向。' : '沒有特別需要避開的方向。',
        '每週挑一兩件和「對你有幫助的方向」有關的小事來做，做成習慣就好；這是傾向，不是命定。',
      );
    }
    case '十神結構': {
      const cnt: Record<string, number> = {};
      b.pillars.forEach((p, i) => { if (i !== 2) cnt[p.ganGod] = (cnt[p.ganGod] || 0) + 1; p.zhiGods.forEach((g, k) => (cnt[g] = (cnt[g] || 0) + (k === 0 ? 0.6 : 0.2))); });
      const top = Object.entries(cnt).sort((a, z) => z[1] - a[1]).filter(([g]) => TEN_GOD_PLAIN[g]).slice(0, 2);
      if (!top.length) return undefined;
      const [g0, g1] = [top[0][0], top[1]?.[0]];
      const p0 = TEN_GOD_PLAIN[g0], p1 = g1 ? TEN_GOD_PLAIN[g1] : null;
      return T(
        `你的盤裡最突出的是「${g0}」${g1 ? `和「${g1}」` : ''}，代表你比較常碰到「${GROUP_PLAIN[GOD_GROUP[g0]]}」這類主題。`,
        join([`「${g0}」：${p0.g}`, p1 ? `「${g1}」：${p1.g}` : ''], ''),
        join([`「${g0}」：${p0.c}`, p1 ? `「${g1}」：${p1.c}` : ''], ''),
        p0.a,
      );
    }
    case '合沖刑害': {
      if (!b.relations.length) return T('四柱之間沒有明顯的合、沖、刑、害，彼此比較平靜。', '各柱各管各的，個性與環境不太容易互相拉扯。', '不太容易被外力推一把，有時也少了「被迫改變」的機會。', '遇到大運、流年轉換時再留意即可，平常不用特別擔心。');
      const types = [...new Set(b.relations.map((r) => r.type))].filter((t) => REL_PLAIN[t]);
      const soft = types.filter((t) => !HARSH.includes(t)), hard = types.filter((t) => HARSH.includes(t));
      return T(
        `你的盤裡有${b.relations.length}組互動：${types.join('、')}。有的像「牽手」，有的像「推擠」。`,
        soft.length ? join(soft.slice(0, 2).map((t) => `「${t}」：${REL_PLAIN[t].g}`), '') : '沒有特別拉扯的組合，整體比較平穩。',
        hard.length ? join(hard.slice(0, 2).map((t) => `「${t}」：${REL_PLAIN[t].c}`), '') : '沒有特別需要擔心的衝撞。',
        (hard.length ? REL_PLAIN[hard[0]].a : soft.length ? REL_PLAIN[soft[0]].a : '') || '把溝通說清楚，就能把這些互動變成助力。',
      );
    }
    case '神煞': {
      if (!b.shensha.length) return T('盤裡沒有特別顯眼的神煞，直接看格局與五行用神反而乾淨俐落。', '少了雜訊干擾，命盤主軸更清楚。', '不必為了有沒有特殊神煞而多心。', '把注意力留在格局、五行平衡與大運流年的變化上。');
      const goods = b.shensha.filter((s) => SHENSHA_MEANING[s.name]?.good && SHENSHA_PLAIN[s.name]);
      const bads = b.shensha.filter((s) => !SHENSHA_MEANING[s.name]?.good && SHENSHA_PLAIN[s.name]);
      return T(
        `盤上帶有${b.shensha.slice(0, 4).map((s) => s.name).join('、')}等神煞——它們比較像氣質與插曲，不是決定勝負的主軸。`,
        goods.length ? join(goods.slice(0, 3).map((s) => `「${s.name}」：${SHENSHA_PLAIN[s.name]}`), '') : '這盤的神煞偏提醒性質，吉凶主體仍看五行用神與格局。',
        bads.length ? join(bads.slice(0, 3).map((s) => `「${s.name}」：${SHENSHA_PLAIN[s.name]}`), '') : '神煞層面沒有特別刺眼的警訊，照常步調即可。',
        '先抓準格局與用神，神煞當作補充線索就好：偏吉的借來發揮，偏提醒的就當提前避坑。',
      );
    }
    case '空亡': {
      const dayEmpty = b.pillars[2].xunkong;
      const hit = b.pillars.filter((p, i) => i !== 2 && dayEmpty.includes(p.zhi));
      if (!hit.length) return T('四柱都沒有落入空亡，原本的配置都能扎實發揮。', '各柱之間的連結比較完整，不太容易出現使不上力的斷層。', '這塊沒有明顯的空缺問題，不必額外費心。', '按原本的五行喜忌去經營，不必為空亡多做調整。');
      const labs = hit.map((p) => p.label.replace('柱', ''));
      return T(
        `${labs.join('、')}柱落在空亡，代表那個位置的力量比較虛、不容易一次到位。`,
        '空亡也有好的一面：這個位置原本帶來的壓力或糾纏會相對變淡，比較放得開。',
        `${labs.map((l) => PILLAR_AREA[l] || '').filter(Boolean).join('、')}這塊的資源往往不能只靠現成，期待放低一點比較不會失落。`,
        '等大運或流年把空位「填實」時，相關機會會浮上來，到時候再順勢發力就好。',
      );
    }
    case '大運流年': return plainFromBazi(b, focus, life);
    default: return undefined;
  }
  })();
  return withLife(raw, '總運', life);
}

// ── 八字各派 ──
export function baziSchoolPlain(id: string, b: BaZi, o: { ok?: boolean; xiang?: { name: string; el: string }; tiaoYong?: string[]; relCount?: number }): PlainTalk | undefined {
  const dm = b.dayMaster;
  if (id === 'ziping') {
    const hit = GEJU_PLAIN.find((x) => b.geju.name.includes(x.key)); if (!hit) return undefined;
    const p = hit.p;
    return T(
      `子平派看你是「${b.geju.name}」：${p.h}${o.ok ? '格局有成，發揮空間比較大。' : '不過格局有些破損，要找補救的力量。'}`,
      p.g,
      (o.ok ? '' : '格局有破損的地方，容易在關鍵時刻卡關；') + p.c,
      p.a + (o.xiang ? `可以借力的方向是「${o.xiang.name}」（${o.xiang.el}）。` : ''),
    );
  }
  if (id === 'fuyi') {
    const p = STRENGTH_PLAIN[b.strength.verdict]; if (!p) return undefined;
    return T(`扶抑派先秤你的力量：${p.h}`, p.g, p.c, favAdvice(b) + p.a);
  }
  if (id === 'tiao') {
    const s = SEASON[seasonOf(b.monthBranch)];
    const yong = [...new Set(o.tiaoYong || [])];
    return T(
      `調候派看的是「季節」：你生在${s.name}，${s.nature}，要看缺什麼、多什麼來平衡。`,
      `${s.good}。` + (yong.length ? `這個季節特別需要的是「${yong.join('、')}」：${ELEMENT_PLAIN[yong[0]].use}。` : '請參考《窮通寶鑑》本月條文的重點。'),
      `${s.caution}。`,
      yong.length ? `把「${yong[0]}」這一面多融入生活，例如：${ELEMENT_PLAIN[yong[0]].use}。` : favAdvice(b),
    );
  }
  if (id === 'mang') {
    const types = [...new Set(b.relations.map((r) => r.type))].filter((t) => REL_PLAIN[t]);
    const hard = types.filter((t) => HARSH.includes(t)), soft = types.filter((t) => !HARSH.includes(t));
    return T(
      '盲派不先問誰強誰弱，而是問「誰在做事、事有沒有做成」。',
      soft.length ? `你的盤裡有「${soft[0]}」：${REL_PLAIN[soft[0]].g}` : '四柱之間的互動比較單純，主要看出生月份對你的影響。',
      hard.length ? `你的盤裡有「${hard[0]}」：${REL_PLAIN[hard[0]].c}` : '沒有特別明顯的衝撞。',
      '看運勢時，留意哪一年把原本的組合「合住」或「沖開」，那常是事情啟動的時間點；那一年多做準備、少做情緒性的決定。',
    );
  }
  if (id === 'sanming') {
    const goods = b.shensha.filter((s) => SHENSHA_MEANING[s.name]?.good && SHENSHA_PLAIN[s.name]);
    const bads = b.shensha.filter((s) => !SHENSHA_MEANING[s.name]?.good && SHENSHA_PLAIN[s.name]);
    return T(
      '三命通會看的是「氣象」：納音、神煞與空亡，作為輔助的氣氛與提醒。',
      goods.length ? join(goods.slice(0, 2).map((s) => `「${s.name}」：${SHENSHA_PLAIN[s.name]}`), '') : `你的年柱納音是「${b.pillars[0].nayin}」、日柱是「${b.pillars[2].nayin}」，是命格的氣象，用來描述你給人的整體感覺。`,
      bads.length ? join(bads.slice(0, 2).map((s) => `「${s.name}」：${SHENSHA_PLAIN[s.name]}`), '') : '沒有特別需要提防的神煞。',
      '把這一派當作輔助：好的標記當作助力，有壓力的當作提醒，最後仍回到格局與用神。',
    );
  }
  return undefined;
}
export function baziCompareHint(b: BaZi, same: string[], onlyT: string[], life?: LifeContext): PlainTalk {
  return withLife(T(
    '五派問的問題不同，看到「大家都同意的地方」最可靠。',
    same.length ? `調候與扶抑都指向「${same.join('、')}」，這個方向最穩、最值得優先照顧。` : '各派取用的方向不完全相同，代表你有多種可以發展的路。',
    onlyT.length ? `「${onlyT.join('、')}」只有部分派別強調，當作參考就好。` : '各派的說法差異不大，不用特別為此煩惱。',
    '把大家都同意的當主軸，只有一派提到的當作加分選項。說法不同不是誰算錯，而是在看不同的面向。',
  ), '總運', life);
}

// ───────────────────────── 紫微 ─────────────────────────
const starsAll = (p: ZPalace) => [...p.major, ...p.minor];
export function palaceSectionPlain(title: string, c: ZChart, idx: number, horo?: Horo | null, life?: LifeContext): PlainTalk | undefined {
  const p = c.palaces[idx];
  const info = PALACE_PLAIN[p.name];
  const raw = ((): PlainTalk | undefined => {
  switch (title) {
    case '宮位意義': {
      if (!info) return undefined;
      const pName = p.name === '命宮' ? '命宮' : `${p.name}宮`;
      return T(
        `${pName}管的是「${info.area}」。`,
        `這個位置主要回應「${info.ask}」。你的${pName}落在${p.stem}${p.branch}${p.isBody ? '，而且正好是身宮——代表步入中年後，你會把相當多的精力投入在這裡' : ''}。`,
        p.major.length ? '同宮與三方的星會彼此牽動，不能只拿單一顆星下定論，要連同四化和對宮一起看。' : `${pName}本宮沒有主星，會借對宮的星曜來發揮，所以這塊的起伏更容易受環境與對象影響。`,
        `看${pName}時先抓主星個性，再看四化往哪裡飛，就能知道這輩子在「${info.area}」最常遇到的功課。`,
      );
    }
    case '主星解析': return plainFromPalace(c, idx, undefined, life);
    case '輔佐煞曜與雜曜': {
      const pName = p.name === '命宮' ? '命宮' : `${p.name}宮`;
      const lucky = p.minor.filter((s) => LUCKY.includes(s.name) || s.name === '祿存' || s.name === '天馬');
      const sha = p.minor.filter((s) => SHA.includes(s.name));
      const adj = p.adj.filter((s) => MINOR_PLAIN[s.name]);
      if (!lucky.length && !sha.length && !adj.length) {
        return T(
          `${pName}裡沒有輔佐星或煞星插手，表現純粹由主星與四化決定。`,
          '少了額外變數干擾，這個領域的節奏相對乾淨單純。',
          '外來的現成助力不多，成果更看重自己的實力累積與時運配合。',
          `判斷${pName}時直接聚焦在主星特質與流年四化的引動即可。`,
        );
      }
      return T(
        `${pName}同宮見${[...lucky, ...sha].map((s) => s.name).join('、') || adj.map((s) => s.name).join('、')}，會直接影響主星發揮的順暢度。`,
        lucky.length ? join(lucky.slice(0, 3).map((s) => `「${s.name}」：${MINOR_PLAIN[s.name] ?? ''}`), '') : adj.length ? join(adj.slice(0, 2).map((s) => `「${s.name}」：${MINOR_PLAIN[s.name]}`), '') : `${pName}本宮少了直接幫忙的吉星，更需要靠三方資源和自身執行力補位。`,
        sha.length ? join(sha.slice(0, 3).map((s) => `「${s.name}」：${MINOR_PLAIN[s.name] ?? ''}`), '') : `${pName}本宮沒有煞星直沖，日常運作比較少突如其來的摩擦。`,
        sha.length > lucky.length ? '煞星比助力多時，切忌硬碰硬——放慢節奏、把細節與備案先想好，反而能把衝勁轉成突破力。' : '善用同宮的助力星，把主星的優勢落到具體成果上。',
      );
    }
    case '四化與飛化': {
      const pName = p.name === '命宮' ? '命宮' : `${p.name}宮`;
      const items: { hua: string; star: string }[] = [];
      for (const s of starsAll(p)) if (s.birthHua) items.push({ hua: s.birthHua, star: s.name });
      const good = items.filter((x) => x.hua !== '忌'), bad = items.filter((x) => x.hua === '忌');
      const fly = flyHua(c, p.stem).filter((f) => f.index >= 0);
      const flyGood = fly.find((f) => f.hua !== '忌'), flyBad = fly.find((f) => f.hua === '忌');
      const fm = (hua: string, name: string) => FLY_MEANING[hua]?.[name] ?? '';
      const goodBits = [...good.map((x) => `生年${x.star}化${x.hua}直接落在${pName}：${fm(x.hua, p.name)}`), flyGood ? `${pName}的資源與重心會往「${c.palaces[flyGood.index].name}」流動：${fm(flyGood.hua, c.palaces[flyGood.index].name)}` : ''];
      const badBits = [...bad.map((x) => `生年${x.star}化忌落在${pName}：${fm('忌', p.name)}`), flyBad ? `${pName}的在意與壓力會牽動「${c.palaces[flyBad.index].name}」：${fm('忌', c.palaces[flyBad.index].name)}` : ''];
      return T(
        items.length ? `${pName}坐進生年${items.map((x) => `${x.star}化${x.hua}`).join('、')}，是這輩子會反覆觸碰的重點。` : `${pName}本身沒有生年四化，主要透過宮干飛化去牽動其他宮位。`,
        join(goodBits, '') || `${pName}沒有先天吉化直接坐守，順遂度會更看重流年與大限的引動。`,
        join(badBits, '') || `${pName}沒有先天化忌壓在這裡，平常不容易出現反覆卡死的執念。`,
        '四化看的是能量流向：祿指向機會所在，要主動去接；忌指向容易掛心的地方，提早把規則和溝通做足就能少踩坑。',
      );
    }
    case '三方四正': {
      const pName = p.name === '命宮' ? '命宮' : `${p.name}宮`;
      const around = sanfang(idx).filter((i) => i !== idx).flatMap((i) => starsAll(c.palaces[i]));
      const luckyNames = [...new Set(around.filter((s) => LUCKY.includes(s.name) || s.name === '祿存').map((s) => s.name))];
      const shaNames = [...new Set(around.filter((s) => SHA.includes(s.name)).map((s) => s.name))];
      const g = luckyNames.length, b = shaNames.length;
      return T(
        g > b ? `${pName}的外圍支援比阻力多，整體環境相對友善。` : b > g ? `${pName}的外圍挑戰偏多，推進事情常要靠自己扛起壓力。` : `${pName}的外圍助力與壓力大致打平，結果看你怎麼取捨。`,
        g ? `對宮與三合會進${luckyNames.join('、')}，需要支援時比較容易找到幫手或資源。` : '對宮與三合的吉星不多，在這個領域比較難靠現成資源，要靠自己一步步經營。',
        b ? `外圍見${shaNames.join('、')}照會，過程難免伴隨干擾、變數或臨時插曲。` : '對宮與三合沒有煞星夾擊，外在干擾相對少。',
        `經營${pName}不能只悶頭做，記得善用對宮與三合帶來的外部條件，提前防範外圍變數。`,
      );
    }
    case '格局': {
      const pName = p.name === '命宮' ? '命宮' : `${p.name}宮`;
      const pats = detectPatterns(c, idx).filter((h) => PATTERN_PLAIN[h.name]);
      if (!pats.length) {
        return T(
          `${pName}沒有落入特定的傳統成格，反而保留了比較大的彈性。`,
          '不受固定格局框架限制，怎麼發展取決於主星組合與後天選擇。',
          '少了現成的古籍強格加持，成績要靠實打實的累積撐起來。',
          `看${pName}時以主星特質、四化飛向和行運節奏為主就好，不必執著有沒有特殊格名。`,
        );
      }
      const good = pats.filter((h) => h.good !== 'bad'), bad = pats.filter((h) => h.good !== 'good');
      return T(
        `${pName}構成「${pats.map((h) => h.name).join('、')}」，結構上有鮮明特色。`,
        good.length ? join(good.slice(0, 2).map((h) => `「${h.name}」：${PATTERN_PLAIN[h.name]}`), '') : '盤上偏向提醒型格局，重點在於避開盲點而不是等好運上門。',
        bad.length ? join(bad.slice(0, 2).map((h) => `「${h.name}」：${PATTERN_PLAIN[h.name]}`), '') : '沒有負面格局牽絆，底盤相對乾淨。',
        '格局決定的是先天結構與天賦上限，真正能不能兌現，還是要看大限流年的契機和你的行動。',
      );
    }
    case '十二神': {
      const pName = p.name === '命宮' ? '命宮' : `${p.name}宮`;
      const cs = CHANGSHENG_PLAIN[p.changsheng];
      if (!cs) return undefined;
      return T(`${pName}的長生十二神走在「${p.changsheng}」：${cs}`, `「${p.changsheng}」帶來的節奏感是：${cs}`, '長生十二神屬於微調氣氛的輔助訊號，力道遠不如主星與四化，不用過度放大。', `把「${p.changsheng}」當成了解這個領域節奏的小線索，重大判斷仍以主星與四化為準。`);
    }
    case '大限・流年・流月疊宮': return plainFromPalace(c, idx, horo, life);
    default: return undefined;
  }
  })();
  return withLife(raw, palaceCat(c, idx), life);
}

// ── 紫微各派 ──
export function palaceSchoolPlain(id: string, c: ZChart, idx: number, horo: Horo | null | undefined, o: { patterns?: string[]; xingxi?: string[]; hasJi?: boolean; ly?: string; selfHua?: string[] }, life?: LifeContext): PlainTalk {
  const p = c.palaces[idx];
  const pName = p.name === '命宮' ? '命宮' : `${p.name}宮`;
  const base = plainFromPalace(c, idx, horo, life);
  const cat = palaceCat(c, idx);
  const R = (x: PlainTalk) => withLife(x, cat, life);
  if (id === 'sanhe') {
    const ps = (o.patterns || []).filter((n) => PATTERN_PLAIN[n]);
    return R(T(
      ps.length ? `三合派著重星曜亮度與成格：${pName}見到「${ps.join('、')}」。` : `三合派著重亮度與三方結構：${pName}沒有特殊成格，直接從主星強弱與外圍照會來判斷。`,
      ps.length ? join(ps.slice(0, 2).map((n) => PATTERN_PLAIN[n]), '') : base.good,
      base.caution,
      base.advice,
    ));
  }
  if (id === 'feixing') {
    const fly = flyHua(c, p.stem).filter((f) => f.index >= 0);
    const g = fly.find((f) => f.hua !== '忌'), j = fly.find((f) => f.hua === '忌');
    const fm = (hua: string, name: string) => FLY_MEANING[hua]?.[name] ?? '';
    return R(T(
      `飛星派看的是因果流向：追蹤${pName}宮干（${p.stem}）把好處與壓力帶去哪裡。`,
      g ? `資源與動能會流向「${c.palaces[g.index].name}」：${fm(g.hua, c.palaces[g.index].name)}` : base.good,
      j ? `掛心與卡關會流向「${c.palaces[j.index].name}」：${fm('忌', c.palaces[j.index].name)}${o.hasJi ? '再加上忌轉忌的連動，這塊容易反覆拉扯，需要更多耐心拆解。' : ''}` : base.caution,
      '飛星最實用的地方在於抓方向：祿飛去的地方主動經營，忌飛去的地方提早把溝通與界線立好。',
    ));
  }
  // zhongzhou
  const xs = o.xingxi || [];
  return R(T(
    xs.length ? `中州派習慣把主星成對成組來看：${pName}偏向「${xs.join('、')}」星系。` : `中州派看重星曜互涉：${pName}沒有落入單一固定星系，要從實際組合與對宮牽動一起解讀。`,
    xs.length ? '抓到星系的整體性格，就能看出你在這個領域慣用的行事風格與切入點。' : base.good,
    base.caution,
    '別只看單一顆星的好壞，把整個宮位當成一支團隊來看：誰當主力、誰在拖後腿，一目了然。',
  ));
}
export function palaceCompareHint(c: ZChart, idx: number, pats: string[], life?: LifeContext): PlainTalk {
  const pName = c.palaces[idx].name === '命宮' ? '命宮' : `${c.palaces[idx].name}宮`;
  return withLife(T(
    `三派解讀${pName}的切入點不同，互相印證一致的地方最值得當主力依據。`,
    pats.length ? `三合的「${pats[0]}」結構能和其他派別互相呼應，代表這個特質在盤上相當明確。` : `${pName}沒有單一成格主導，各派都會回到主星強弱與四化流向來交叉確認。`,
    '若不同流派給出不一樣的重點，代表它們各自盯著亮度、飛化或星系其中一面，並不是互相矛盾。',
    '把三派都點出的共通點當主軸，單一派別的補充則當成細節提醒。',
  ), palaceCat(c, idx), life);
}
export { opposite };
