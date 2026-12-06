import type { ZChart, Horo, ZPalace } from '../ziwei';
import { sanfang, opposite, flyHua, starLocator, palaceNameFrom } from '../ziwei';
import { SIHUA, HUA, LUCKY, SHA, MAIN_STARS } from '../consts';
import { STARS, MINOR, CHANGSHENG, BOSHI } from '../../kb/stars';
import { PALACES, FLY_MEANING } from '../../kb/palaces';
import { HUA_INFO } from '../../kb/sihua';
import { detectPatterns } from '../../kb/patterns';
import { starQA, mingBranch, mingGeneral, mingVerse, palaceStarLines } from './classics';
import type { Section, Para, Cite } from './types';
import { palaceSectionPlain } from '../plainSections';
import type { LifeContext } from '../life';

const QZ = (chapter: string, text: string): Cite => ({ book: '紫微斗數全書', chapter, text });
const WTZ = '王亭之（中州派）方法論大意';
const brightTone = (b: string) => (['廟', '旺'].includes(b) ? 'good' : ['陷', '不'].includes(b) ? 'bad' : 'mixed');
const brightText = (b: string) => ({ 廟: '入廟（最得力）', 旺: '旺（得力）', 得: '得地（尚可）', 利: '利（略有力）', 平: '平（力量普通）', 不: '不得地（力弱）', 陷: '落陷（失力）' } as any)[b] || '（未標廟陷）';
export const palaceLabel = (p: ZPalace) => `${p.name}${p.name === '命宮' ? '' : '宮'}`;

export function starsOf(p: ZPalace) { return [...p.major, ...p.minor]; }

export function analyzePalace(c: ZChart, idx: number, horo?: Horo | null, scopes: { decadal?: boolean; yearly?: boolean; monthly?: boolean } = {}, life?: LifeContext): Section[] {
  const p = c.palaces[idx];
  const info = PALACES[p.name];
  const out: Section[] = [];
  const opp = c.palaces[opposite(idx)];
  const loc = starLocator(c);

  // 1. 宮位
  const intro: Para[] = [{ text: `【${palaceLabel(p)}・${p.stem}${p.branch}】${info.meaning}`, tone: 'info' }];
  if (p.isBody) intro.push({ text: `此宮同時為「身宮」。身宮代表後天努力的方向與中年以後的重心，命宮看先天、身宮看後天；身宮落在${p.name}，表示一生的著力點會落在「${info.alias}」相關事務上。`, tone: 'info', cites: [QZ('斗數骨髓賦', '立命可知貴賤，安身便曉根基')] });
  intro.push({ text: `觀察重點：${info.look.join('；')}。`, tone: 'info' });
  out.push({ title: '宮位意義', paras: intro });

  // 2. 主星
  const mainParas: Para[] = [];
  const majors = p.major.length ? p.major : opp.major;
  if (!p.major.length) mainParas.push({ text: `本宮無主星，依傳統「借對宮」安星，以對宮（${palaceLabel(opp)}・${opp.branch}）的${opp.major.map((s) => s.name).join('、') || '（亦無主星）'}來論，但力量打折、更容易受同宮輔煞與運限影響。`, tone: 'mixed' });
  for (const s of majors) {
    const k = STARS[s.name]; if (!k) continue;
    const borrowed = !p.major.length;
    const paras: Para = { label: `${s.name}${s.brightness ? '・' + s.brightness : ''}`, tone: brightTone(s.brightness) as any,
      text: `${s.name}（${k.element}，化氣為「${k.huaQi}」，${k.dou}）${borrowed ? '〔借星〕' : ''}在此宮${brightText(s.brightness)}。${k.nature}${['廟', '旺'].includes(s.brightness) ? k.bright : ['陷', '不'].includes(s.brightness) ? k.dark : ''}\n➤ 落在${palaceLabel(p)}：${k.palaces[p.name] ?? ''}`,
      cites: [] };
    if (p.name === '命宮') {
      paras.cites!.push(...mingBranch(s.name, borrowed ? opp.branch : p.branch), ...mingGeneral(s.name, 1));
      paras.cites!.push(...mingVerse(s.name, c.gender === '女' ? 'female' : 'male', 1));
    } else {
      paras.cites!.push(...palaceStarLines(p.name, s.name).slice(0, 2));
    }
    paras.cites!.push(...starQA(s.name, 1));
    mainParas.push(paras);
  }
  if (p.major.length >= 2) mainParas.push({ text: `雙星同宮（${p.major.map((s) => s.name).join('＋')}）時，要把兩星的性質「合參」而非分開看：例如一主動一主靜、一主財一主權，往往形成互補或拉扯，本宮事務會同時帶有兩種色彩。`, tone: 'info', cites: [] });
  out.push({ title: '主星解析', paras: mainParas });

  // 3. 輔佐煞曜
  const mp: Para[] = [];
  for (const s of p.minor) {
    const m = MINOR[s.name]; if (!m) continue;
    const cs = palaceStarLines(p.name, s.name).slice(0, 1);
    if (p.name === '命宮') cs.push(...starQA(s.name, 1));
    mp.push({ label: `${s.name}${s.brightness ? '・' + s.brightness : ''}`, tone: m.cat === '六煞' ? 'bad' : 'good', text: `【${m.cat}】${m.text}`, cites: cs });
  }
  const adjKnown = p.adj.filter((s) => MINOR[s.name]);
  if (adjKnown.length) mp.push({ label: '雜曜', tone: 'info', text: adjKnown.map((s) => `${s.name}：${MINOR[s.name].text}`).join('\n') });
  const lucky = p.minor.filter((s) => LUCKY.includes(s.name)).length, sha = p.minor.filter((s) => SHA.includes(s.name)).length;
  mp.push({ tone: lucky > sha ? 'good' : sha > lucky ? 'bad' : 'mixed', text: `本宮六吉星 ${lucky} 顆、六煞星 ${sha} 顆。${sha && !lucky ? '煞多吉少，主星的優點較難發揮，需以後天修養與運限吉化來補。' : lucky && !sha ? '吉多煞少，主星特質較能正面發揮。' : lucky && sha ? '吉煞並見，好壞參半，關鍵看運限引動哪一面。' : '無六吉六煞，主星本色較單純。'}`, cites: sha >= 2 ? [QZ('太微賦', '諸星吉，逢凶也吉。諸星凶，逢凶也凶')] : [] });
  out.push({ title: '輔佐煞曜與雜曜', paras: mp });

  // 4. 四化
  const hp: Para[] = [];
  for (const s of starsOf(p)) if (s.birthHua) {
    const h = HUA_INFO[s.birthHua];
    hp.push({ label: `生年${s.name}化${s.birthHua}`, tone: s.birthHua === '忌' ? 'bad' : 'good', text: `${h.text}\n生年四化是先天帶來的「業力標記」：${s.name}化${s.birthHua}坐${palaceLabel(p)}，代表${FLY_MEANING[s.birthHua][p.name] ?? ''}這是一生反覆出現的主題。`, cites: starQA('化' + s.birthHua, 1) });
  }
  for (const s of starsOf(p)) for (const h of s.selfHua) {
    hp.push({ label: `自化${h}（${s.name}）`, tone: h === '忌' ? 'bad' : 'mixed', text: `本宮宮干${p.stem}使${s.name}化${h}，留在本宮，稱為「自化${h}」（又稱離心自化）。${{ 祿: '自化祿：好處來得快也散得快，對此宮事務大方、不計較，但不易守住。', 權: '自化權：此宮事務上主觀、想掌控，做事果決但易固執。', 科: '自化科：重面子與形象，遇事能自我化解，但也可能流於表面。', 忌: '自化忌：此宮事務容易「自己出狀況」或反覆，來得快去得也快，宜避免衝動決定。' }[h]}`, cites: [] });
  }
  const fly = flyHua(c, p.stem);
  hp.push({ label: `${p.stem}干飛化`, tone: 'info', text: `本宮宮干「${p.stem}」的四化飛出（飛星論法）：\n` + fly.map((f) => f.index < 0 ? `化${f.hua}：${f.star}（不在盤上）` : `化${f.hua}：${f.star} → 入${palaceLabel(c.palaces[f.index])}${f.index === idx ? '（自化）' : ''}。${FLY_MEANING[f.hua][c.palaces[f.index].name]}`).join('\n') + `\n飛化代表「${p.name}這件事」的能量流向：化祿入哪裡，就在哪裡得到好處；化忌入哪裡，就在哪裡放不下、產生牽絆。` });
  const incoming: string[] = [];
  for (const q of c.palaces) { if (q.index === idx) continue; for (const f of flyHua(c, q.stem)) if (f.index === idx && (f.hua === '祿' || f.hua === '忌')) incoming.push(`${palaceLabel(q)}（${q.stem}干）化${f.hua}入本宮（${f.star}）`); }
  if (incoming.length) hp.push({ label: '他宮飛入', tone: 'info', text: incoming.join('；') + '。他宮化祿飛入，表示那個領域會「給予」本宮資源；化忌飛入，表示那個領域的事情會「牽累」或「執著」到本宮。' });
  out.push({ title: '四化與飛化', paras: hp });

  // 5. 三方四正
  const sf = sanfang(idx).slice(1);
  const sp: Para[] = sf.map((i) => {
    const q = c.palaces[i];
    const ms = q.major.map((s) => s.name + (s.brightness || '') + (s.birthHua ? '化' + s.birthHua : '')).join('、') || '無主星';
    const ls = q.minor.map((s) => s.name + (s.birthHua ? '化' + s.birthHua : '')).join('、');
    return { label: `${i === opposite(idx) ? '對宮' : '三合'}・${palaceLabel(q)}`, tone: 'info', text: `${q.stem}${q.branch}：${ms}${ls ? '；' + ls : ''}` } as Para;
  });
  const all = sanfang(idx).flatMap((i) => starsOf(c.palaces[i]));
  const g = all.filter((s) => LUCKY.includes(s.name) || s.name === '祿存').length, b = all.filter((s) => SHA.includes(s.name)).length;
  const huas = all.filter((s) => s.birthHua).map((s) => `${s.name}化${s.birthHua}`);
  sp.push({ tone: g > b ? 'good' : b > g ? 'bad' : 'mixed', text: `三方四正合計：吉星（六吉＋祿存）${g} 顆、煞星 ${b} 顆${huas.length ? '，生年四化見 ' + huas.join('、') : ''}。${g > b ? '整體得助力，本宮主題較能順勢發展。' : b > g ? '煞星較多，主題中帶有壓力與挑戰，宜以穩健應對。' : '吉煞相當。'}`, cites: [QZ('斗數骨髓賦', '第一先看福德，再三細考遷移，分對宮之體用，定三合之源流')] });
  sp.push({ tone: 'info', label: WTZ, text: '中州派強調論斷應以「星系」為單位：本宮主星要與對宮、三合宮的星曜一併觀察，看它們組成什麼樣的結構（如殺破狼、機月同梁、紫府相），再看祿權科忌與煞曜如何加入，而不是逐顆星堆砌吉凶。（大意轉述，非原文）' });
  out.push({ title: '三方四正', paras: sp });

  // 6. 格局
  const pats = detectPatterns(c, idx);
  out.push({ title: '格局', paras: pats.length ? pats.map((h) => ({ label: h.name, tone: h.good, text: `成立條件：${h.why}。\n${h.explain}`, cites: h.quotes })) : [{ text: '以本宮為中心未偵測到常見的特殊格局，論斷時以主星組合與四化為主。', tone: 'info' }] });

  // 7. 神煞十二
  out.push({ title: '十二神', paras: [{ tone: 'info', text: `長生十二神：${p.changsheng}——${CHANGSHENG[p.changsheng] ?? ''}\n博士十二神：${p.boshi}——${BOSHI[p.boshi] ?? ''}\n將前：${p.jiangqian}；歲前：${p.suiqian}\n大限：${p.decadal[0]}–${p.decadal[1]} 歲；小限年齡：${p.ages.slice(0, 8).join('、')}…` }] });

  // 8. 運限疊宮
  if (horo) {
    const op: Para[] = [];
    const layers: [string, any, boolean][] = [['大限', horo.decadal, scopes.decadal !== false], ['流年', horo.yearly, scopes.yearly !== false], ['流月', horo.monthly, !!scopes.monthly]];
    for (const [lab, sc, on] of layers) {
      if (!on || !sc) continue;
      const nm = sc.palaceNames[idx];
      const hits = SIHUA[sc.stem].map((star, k) => ({ star, hua: HUA[k], at: loc[star] })).filter((x) => x.at === idx);
      const sfHits = SIHUA[sc.stem].map((star, k) => ({ star, hua: HUA[k], at: loc[star] })).filter((x) => sanfang(idx).slice(1).includes(x.at));
      const flow = (sc.stars?.[idx] || []).map((s: any) => s.name);
      let t = `${lab}（${sc.stem}${sc.branch}）：本宮在此${lab}盤中為「${lab[0]}${lab === '流月' ? '月' : ''}${nm}」。`;
      t += hits.length ? `${lab}四化 ${hits.map((h) => `${h.star}化${h.hua}`).join('、')} 直接落入本宮——${hits.map((h) => FLY_MEANING[h.hua][nm] ?? FLY_MEANING[h.hua][p.name]).join(' ')}` : `${lab}四化未直接入本宮。`;
      if (sfHits.length) t += `\n三方四正受引動：${sfHits.map((h) => `${h.star}化${h.hua}（${palaceLabel(c.palaces[h.at])}）`).join('、')}。`;
      if (flow.length) t += `\n${lab}流曜入宮：${flow.join('、')}。`;
      const bad = hits.some((h) => h.hua === '忌') || flow.some((n: string) => /羊|陀/.test(n));
      const good = hits.some((h) => h.hua !== '忌');
      const cs: Cite[] = [];
      if (flow.some((n: string) => /羊|陀/.test(n))) cs.push(QZ('太微賦', '羊陀憑太歲以引行，病符官符皆作禍'));
      if (sc.index === idx) { for (const s of p.major) cs.push(...mingVerse(s.name, 'limit', 2)); t += `\n此宮正是${lab}的「命宮」，${lab}期間的整體基調由本宮星曜決定。`; }
      op.push({ label: `${lab}・${lab[0]}${nm}`, tone: bad && !good ? 'bad' : good && !bad ? 'good' : 'mixed', text: t, cites: cs });
    }
    op.push({ tone: 'info', label: WTZ, text: '運限推斷講究「疊併」：先看原局本宮的先天條件，再看大限四化如何改變它，最後看流年（太歲）四化是否在同一宮位或三方再度引動；祿與祿疊、忌與忌疊（或祿忌相沖）時，事情最容易應驗。（大意轉述，非原文）', cites: [QZ('斗數骨髓賦', '命好身好限好到老榮昌。命衰身衰限衰終身乞丐')] });
    out.push({ title: '大限・流年・流月疊宮', paras: op });
  }
  for (const s of out) s.plain ??= palaceSectionPlain(s.title, c, idx, horo, life);
  return out;
}

/** 命盤總覽（先天）摘要：命身、五行局、生年四化 */
export function chartSummary(c: ZChart): Para[] {
  const ming = c.palaces[c.soulIndex], body = c.palaces[c.bodyIndex];
  const bh = c.palaces.flatMap((p) => starsOf(p).filter((s) => s.birthHua).map((s) => `${s.name}化${s.birthHua}入${palaceLabel(p)}`));
  return [
    { tone: 'info', text: `命宮在${ming.stem}${ming.branch}（${ming.major.map((s) => s.name + s.brightness).join('、') || '無主星'}），身宮在${palaceLabel(body)}；${c.fiveElements}，命主${c.soulStar}、身主${c.bodyStar}。` },
    { tone: 'info', text: `生年${c.yearStem}干四化：${bh.join('；')}。` },
  ];
}
export { palaceNameFrom, MAIN_STARS };
