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
      if (!b.shensha.length) return T('盤裡沒有本站收錄的主要神煞，看格局與用神就夠了。', '沒有特別需要記的標記。', '不需要為神煞擔心或期待。', '把重心放在格局與用神。');
      const goods = b.shensha.filter((s) => SHENSHA_MEANING[s.name]?.good && SHENSHA_PLAIN[s.name]);
      const bads = b.shensha.filter((s) => !SHENSHA_MEANING[s.name]?.good && SHENSHA_PLAIN[s.name]);
      return T(
        `你的盤裡有${b.shensha.slice(0, 4).map((s) => s.name).join('、')}等神煞，它們只是調味料，不是主菜。`,
        goods.length ? join(goods.slice(0, 3).map((s) => `「${s.name}」：${SHENSHA_PLAIN[s.name]}`), '') : '沒有特別顯眼的吉星標記。',
        bads.length ? join(bads.slice(0, 3).map((s) => `「${s.name}」：${SHENSHA_PLAIN[s.name]}`), '') : '沒有特別需要提防的標記。',
        '先看格局與用神，再把神煞當作加分或提醒：好的標記當作助力、有壓力的標記當作提醒自己留意。',
      );
    }
    case '空亡': {
      const dayEmpty = b.pillars[2].xunkong;
      const hit = b.pillars.filter((p, i) => i !== 2 && dayEmpty.includes(p.zhi));
      if (!hit.length) return T('四柱沒有落在空亡，空亡的影響不明顯。', '各柱的力量比較完整。', '沒有特別需要補足的缺口。', '不需要特別處理。');
      const labs = hit.map((p) => p.label.replace('柱', ''));
      return T(
        `${labs.join('、')}柱落在空亡，像是這個位置的力量比較「空」。`,
        '空亡也有好處：該柱帶來的麻煩比較容易淡化，不必太放在心上。',
        `${labs.map((l) => PILLAR_AREA[l] || '').filter(Boolean).join('、')}這幾個面向的助力較難直接使上力，期待不要太高。`,
        '遇到運勢轉換、空位被「填實」的年份，這一塊會比較明顯，到時再多花心思經營就好。',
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
      return T(
        `${p.name}宮看的是：${info.area}。`,
        `這一宮回答的問題是「${info.ask}」。你的${p.name}宮落在${p.stem}${p.branch}${p.isBody ? '，同時是身宮，代表後天你會把很多心力放在這個主題上' : ''}。`,
        p.major.length ? '同一宮的星會互相影響，看單一顆星容易偏頗，要連同下面的四化與三方一起看。' : '這一宮沒有主星，要借對宮的星來看，受環境與運勢影響比較大。',
        `想先抓重點，就看下面的「主星解析」，再看「四化」，需要細節再展開「命理依據」。`,
      );
    }
    case '主星解析': return plainFromPalace(c, idx, undefined, life);
    case '輔佐煞曜與雜曜': {
      const lucky = p.minor.filter((s) => LUCKY.includes(s.name) || s.name === '祿存' || s.name === '天馬');
      const sha = p.minor.filter((s) => SHA.includes(s.name));
      const adj = p.adj.filter((s) => MINOR_PLAIN[s.name]);
      if (!lucky.length && !sha.length && !adj.length) return T('這一宮沒有明顯的輔助星或煞星，主要看主星與四化。', '沒有額外的助力，也沒有額外的壓力。', '表現比較看主星本身與運勢。', '把重心放在主星與四化的解析。');
      return T(
        `這一宮有${[...lucky, ...sha].map((s) => s.name).join('、') || adj.map((s) => s.name).join('、')}，會替主星加分或加壓。`,
        lucky.length ? join(lucky.slice(0, 3).map((s) => `「${s.name}」：${MINOR_PLAIN[s.name] ?? ''}`), '') : adj.length ? join(adj.slice(0, 2).map((s) => `「${s.name}」：${MINOR_PLAIN[s.name]}`), '') : '沒有特別的助力星。',
        sha.length ? join(sha.slice(0, 3).map((s) => `「${s.name}」：${MINOR_PLAIN[s.name] ?? ''}`), '') : '沒有煞星，壓力比較小。',
        sha.length > lucky.length ? '煞星多時，把節奏放慢、凡事留一點餘地，比硬衝更安全。' : '把助力用在實際的事情上，讓主星的優點發揮出來。',
      );
    }
    case '四化與飛化': {
      const items: { hua: string; star: string }[] = [];
      for (const s of starsAll(p)) if (s.birthHua) items.push({ hua: s.birthHua, star: s.name });
      const good = items.filter((x) => x.hua !== '忌'), bad = items.filter((x) => x.hua === '忌');
      const fly = flyHua(c, p.stem).filter((f) => f.index >= 0);
      const flyGood = fly.find((f) => f.hua !== '忌'), flyBad = fly.find((f) => f.hua === '忌');
      const fm = (hua: string, name: string) => FLY_MEANING[hua]?.[name] ?? '';
      const goodBits = [...good.map((x) => `生年${x.star}化${x.hua}在這一宮：${fm(x.hua, p.name)}`), flyGood ? `這一宮的力量會帶動「${c.palaces[flyGood.index].name}」：${fm(flyGood.hua, c.palaces[flyGood.index].name)}` : ''];
      const badBits = [...bad.map((x) => `生年${x.star}化忌在這一宮：${fm('忌', p.name)}`), flyBad ? `這一宮的在意會牽動「${c.palaces[flyBad.index].name}」：${fm('忌', c.palaces[flyBad.index].name)}` : ''];
      return T(
        items.length ? `這一宮有生年${items.map((x) => `${x.star}化${x.hua}`).join('、')}，是一輩子會反覆出現的主題。` : `這一宮沒有生年四化，主題要看宮干帶動到哪裡。`,
        join(goodBits, '') || '沒有特別明顯的助力標記。',
        join(badBits, '') || '沒有特別明顯的卡點標記。',
        '四化是「標記」不是定論：祿多留意把握、忌多留意放寬心，需要時把想法說出來、請別人協助。',
      );
    }
    case '三方四正': {
      const all = sanfang(idx).flatMap((i) => starsAll(c.palaces[i]));
      const g = all.filter((s) => LUCKY.includes(s.name) || s.name === '祿存').length, b = all.filter((s) => SHA.includes(s.name)).length;
      return T(
        g > b ? '這一宮的周圍（對宮與兩個三合宮）助力比壓力多。' : b > g ? '這一宮的周圍壓力比助力多。' : '這一宮的周圍助力與壓力差不多。',
        g ? `周圍有${g}顆吉星，遇到困難比較容易找到幫手。` : '周圍吉星不多，要靠自己主動爭取資源。',
        b ? `周圍有${b}顆煞星，外在環境偶爾會帶來挑戰。` : '周圍沒有明顯的煞星。',
        '看這一宮時，把「自己＋對面＋兩邊的助力」一起考慮：不只看這一宮本身，也看周圍的條件。',
      );
    }
    case '格局': {
      const pats = detectPatterns(c, idx).filter((h) => PATTERN_PLAIN[h.name]);
      if (!pats.length) return T('這一宮沒有特別的格局名稱，以主星與四化來看就好。', '沒有被格局「定型」，彈性比較大。', '沒有現成的格局可以借力，要靠自己累積。', '把重心放在主星與四化的解析。');
      const good = pats.filter((h) => h.good !== 'bad'), bad = pats.filter((h) => h.good !== 'good');
      return T(
        `這一宮看到「${pats.map((h) => h.name).join('、')}」。`,
        good.length ? join(good.slice(0, 2).map((h) => `「${h.name}」：${PATTERN_PLAIN[h.name]}`), '') : '沒有特別吉的格局。',
        bad.length ? join(bad.slice(0, 2).map((h) => `「${h.name}」：${PATTERN_PLAIN[h.name]}`), '') : '沒有特別需要提防的格局。',
        '格局只是起點，真正的結果還要看大限、流年與你的選擇。',
      );
    }
    case '十二神': {
      const cs = CHANGSHENG_PLAIN[p.changsheng];
      if (!cs) return undefined;
      return T(`這一宮的「節奏」是「${p.changsheng}」：${cs}`, `${p.changsheng}的狀態：${cs}`, '十二神是輔助，影響比主星與四化小，不必過度解讀。', '把它當作這個領域目前節奏的小參考，真正的決定仍以主星與四化為主。');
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
  const base = plainFromPalace(c, idx, horo, life);
  const cat = palaceCat(c, idx);
  const R = (x: PlainTalk) => withLife(x, cat, life);
  if (id === 'sanhe') {
    const ps = (o.patterns || []).filter((n) => PATTERN_PLAIN[n]);
    return R(T(
      ps.length ? `三合派看星的亮度與格局：這一宮見到「${ps.join('、')}」。` : '三合派看星的亮度與三方四正：這一宮沒有特別的格局名稱，以主星與周圍星曜為主。',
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
      '飛星派不先看星亮不亮，而是看這一宮的「天干」把四化帶到哪裡，也就是力量往哪裡流。',
      g ? `好處會流向「${c.palaces[g.index].name}」：${fm(g.hua, c.palaces[g.index].name)}` : base.good,
      j ? `在意與卡點會流向「${c.palaces[j.index].name}」：${fm('忌', c.palaces[j.index].name)}${o.hasJi ? '若又有忌轉忌，事情容易反覆糾纏，需要多一點耐心。' : ''}` : base.caution,
      '看到「忌」的去向，就是提醒你這個領域要提早放寬心、把話說清楚；看到「祿」的去向，就是主動把握的地方。',
    ));
  }
  // zhongzhou
  const xs = o.xingxi || [];
  return R(T(
    xs.length ? `中州派把星看成「一組」：這一宮周圍偏向「${xs.join('、')}」的星系。` : '中州派把星看成「一組」：這一宮周圍沒有特別完整的星系，以實際組合來看。',
    xs.length ? '同一組星有共同的性格與方向，看懂星系，就能理解你處理這個領域的風格。' : base.good,
    base.caution,
    '把相關的星當作一個「團隊」來看：誰主導、誰輔助、誰扯後腿，比單看一顆星更接近真實狀況。',
  ));
}
export function palaceCompareHint(c: ZChart, idx: number, pats: string[], life?: LifeContext): PlainTalk {
  return withLife(T(
    '三個流派看同一宮，問的問題不同；大家說法一致的地方最可靠。',
    pats.length ? `三合派與其他派都能對應到「${pats[0]}」這類結構，代表這個特質比較明確。` : '沒有特別的格局名稱，各派都會回到主星與四化來判斷。',
    '如果各派說法有出入，通常是因為看的面向不同（亮度、四化流向、星系），不是誰算錯。',
    '先抓共同點當主軸，只有一派提到的當作參考。',
  ), palaceCat(c, idx), life);
}
export { opposite };
