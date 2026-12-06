import type { ZChart, Horo, ZPalace } from '../ziwei';
import { sanfang, opposite, flyHua, starLocator } from '../ziwei';
import { SIHUA, HUA, LUCKY, SHA } from '../consts';
import { STARS, MINOR } from '../../kb/stars';
import { FLY_MEANING } from '../../kb/palaces';
import { HUA_INFO } from '../../kb/sihua';
import { detectPatterns } from '../../kb/patterns';
import { starQA, mingBranch, mingGeneral, mingVerse, palaceStarLines } from '../analysis/classics';
import { analyzePalace, palaceLabel, starsOf, chartSummary } from '../analysis/ziwei';
import type { Para, Cite, Section } from '../analysis/types';
import type { SchoolBlock, SchoolBundle } from './types';
import { cmpTitle } from './types';
import { plainFromPalace } from '../plain';
import { palaceSchoolPlain, palaceCompareHint, palaceSectionPlain } from '../plainSections';
import type { LifeContext } from '../life';

const QZ = (chapter: string, text: string): Cite => ({ book: '紫微斗數全書', chapter, text });
const brightTone = (b: string) => (['廟', '旺'].includes(b) ? 'good' : ['陷', '不'].includes(b) ? 'bad' : 'mixed');

function sanheSchool(c: ZChart, idx: number, horo?: Horo | null, scopes?: { decadal?: boolean; yearly?: boolean; monthly?: boolean }, life?: LifeContext): SchoolBlock {
  // reuse the classical star / pattern / 三方 parts of analyzePalace
  const all = analyzePalace(c, idx, horo, scopes || {}, life);
  const keep = all.filter((s) => ['主星解析', '輔佐煞曜與雜曜', '三方四正', '格局', '十二神', '大限・流年・流月疊宮'].includes(s.title));
  // strip 中州派 paragraphs from 三方 / 運限 so this school stays 三合
  const sections = keep.map((s) => ({ ...s, plain: undefined, paras: s.paras.filter((p) => p.label !== '王亭之（中州派）方法論大意') }));
  const p = c.palaces[idx];
  const pats = detectPatterns(c, idx);
  const majors = p.major.length ? p.major : c.palaces[opposite(idx)].major;
  const verdict = pats.length
    ? `見格局『${pats.map((x) => x.name).join('、')}』；主星${majors.map((s) => s.name + (s.brightness || '')).join('、')}。`
    : `以${majors.map((s) => s.name + (s.brightness || '')).join('、') || '對宮借星'}與三方四正論，未見特殊格局名稱。`;
  return { id: 'sanhe', name: '三合派', method: '看星曜廟旺、格局與三方四正（《紫微斗數全書》《骨髓賦》《太微賦》）。', verdict, tone: pats.some((x) => x.good === 'good') ? 'good' : pats.some((x) => x.good === 'bad') ? 'bad' : 'info', sections: [{ title: '三合派', paras: [{ tone: 'info', text: '三合派以本宮主星的廟旺利陷為根基，合看對宮與三合宮，並以傳統格局與賦文為斷。' }] }, ...sections] };
}

function laiyinIndex(c: ZChart): number {
  return c.palaces.find((p) => p.branch === c.yearBranch)?.index ?? c.soulIndex;
}

function jiZhuanJi(c: ZChart, idx: number): string[] {
  const p = c.palaces[idx];
  const notes: string[] = [];
  const selfJi = starsOf(p).some((s) => s.selfHua.includes('忌') || s.birthHua === '忌');
  const incomingJi = c.palaces.some((q) => q.index !== idx && flyHua(c, q.stem).some((f) => f.index === idx && f.hua === '忌'));
  if (selfJi && incomingJi) notes.push('本宮既有忌（自化或生年），又有他宮化忌飛入，形成忌再轉忌，事情容易反覆糾纏。');
  const opp = c.palaces[opposite(idx)];
  const hereJi = starsOf(p).some((s) => s.birthHua === '忌' || s.selfHua.includes('忌')) || flyHua(c, p.stem).some((f) => f.index === idx && f.hua === '忌');
  const oppJi = starsOf(opp).some((s) => s.birthHua === '忌' || s.selfHua.includes('忌'));
  if (hereJi && oppJi) notes.push(`本宮與對宮（${palaceLabel(opp)}）皆見忌，為忌沖忌之象，兩邊的執著會互相牽動。`);
  return notes;
}

function feixingSchool(c: ZChart, idx: number, horo?: Horo | null): SchoolBlock {
  const p = c.palaces[idx];
  const fly = flyHua(c, p.stem);
  const ly = laiyinIndex(c);
  const lyP = c.palaces[ly];
  const paras: Para[] = [
    { label: `${p.stem}干飛化`, tone: 'info', text: `飛星派以宮干四化為主軸，不先問廟旺。本宮『${p.stem}』干飛出：\n` + fly.map((f) => f.index < 0 ? `化${f.hua}：${f.star}（不在盤上）` : `化${f.hua}：${f.star} → 入${palaceLabel(c.palaces[f.index])}${f.index === idx ? '（自化）' : ''}。${FLY_MEANING[f.hua][c.palaces[f.index].name]}`).join('\n') },
  ];
  for (const s of starsOf(p)) if (s.birthHua) {
    paras.push({ label: `生年${s.name}化${s.birthHua}`, tone: s.birthHua === '忌' ? 'bad' : 'good', text: `${HUA_INFO[s.birthHua].text}`, cites: starQA('化' + s.birthHua, 1) });
  }
  for (const s of starsOf(p)) for (const h of s.selfHua) {
    paras.push({ label: `自化${h}（${s.name}）`, tone: h === '忌' ? 'bad' : 'mixed', text: `宮干使本宮之${s.name}自化${h}，能量在本宮內周轉，來得快也散得快，是飛星派特別重視的『離心』現象。` });
  }
  const incoming: string[] = [];
  for (const q of c.palaces) {
    if (q.index === idx) continue;
    for (const f of flyHua(c, q.stem)) if (f.index === idx && (f.hua === '祿' || f.hua === '忌')) incoming.push(`${palaceLabel(q)}（${q.stem}干）化${f.hua}入本宮（${f.star}）`);
  }
  if (incoming.length) paras.push({ label: '他宮飛入', tone: 'info', text: incoming.join('；') + '。' });
  const jzj = jiZhuanJi(c, idx);
  if (jzj.length) paras.push({ label: '忌轉忌', tone: 'bad', text: jzj.join('\n') });
  paras.push({ label: `來因宮在${palaceLabel(lyP)}`, tone: ly === idx ? 'mixed' : 'info', text: `來因宮取生年地支『${c.yearBranch}』所落之宮，即${palaceLabel(lyP)}（${lyP.stem}${lyP.branch}）。飛星派視此為出身、早年與『為何會走到這一盤』的線索。${ly === idx ? '本宮正是來因宮，早年與出身的課題會在此宮反覆出現。' : `本宮不是來因宮；若來因宮之干化忌或化祿飛入本宮，表示出身背景會牽動本宮事務。`}` });
  if (horo) {
    paras.push({ tone: 'info', text: '運限仍以大限干、流年干的四化重疊為主：同宮祿疊祿、忌疊忌，或對宮祿忌對沖，最容易應事。' });
  }
  const hasJi = jzj.length || starsOf(p).some((s) => s.birthHua === '忌' || s.selfHua.includes('忌'));
  return { id: 'feixing', name: '飛星四化派', method: '以宮干飛化、自化、忌轉忌與來因宮為主，廟旺只作輔助。', verdict: hasJi ? `見忌的飛化或自化，需看忌轉忌與來因宮（${palaceLabel(lyP)}）是否被引動。` : `本宮飛化以${fly.filter((f) => f.hua !== '忌').map((f) => f.hua).join('、') || '祿權科'}為主，來因宮在${palaceLabel(lyP)}。`, tone: hasJi ? 'mixed' : 'info', sections: [{ title: '飛星四化派', paras }] };
}

const XINGXI: { name: string; stars: string[]; text: string }[] = [
  { name: '殺破狼', stars: ['七殺', '破軍', '貪狼'], text: '變動、開創、不守常的星系，喜見權祿，怕疊忌而無依。' },
  { name: '機月同梁', stars: ['天機', '太陰', '天同', '天梁'], text: '思考、文書、福澤與名聲之星系，穩而巧，怕化忌與煞曜併。' },
  { name: '紫府相', stars: ['紫微', '天府', '天相'], text: '官祿、器用與管理之星系，重格局氣度。' },
  { name: '日月', stars: ['太陽', '太陰'], text: '光與暗、外顯與內斂並見；要看是否同宮、對宮或三合相對的廟旺與落陷。' },
];

function zhongzhouSchool(c: ZChart, idx: number): SchoolBlock {
  const p = c.palaces[idx];
  const sfStars = sanfang(idx).flatMap((i) => starsOf(c.palaces[i]).map((s) => s.name));
  const hits = XINGXI.filter((x) => x.stars.filter((s) => sfStars.includes(s)).length >= 2);
  const adj = p.adj.filter((s) => MINOR[s.name]);
  const paras: Para[] = [
    { tone: 'info', text: '中州派論斷以『星系』為單位：本宮主星要連對宮、三合一起看成一個結構，再看雜曜（華蓋、天刑、天姚等）如何為這個星系染色。祿權科忌是流動的標籤，不是一顆星的永久吉兇。\n（王亭之中州派方法論大意轉述，非原文。）' },
  ];
  if (hits.length) paras.push({ label: `星系：${hits.map((h) => h.name).join('、')}`, tone: 'info', text: hits.map((h) => `${h.name}（三方見${h.stars.filter((s) => sfStars.includes(s)).join('、')}）：${h.text}`).join('\n') });
  else paras.push({ tone: 'info', text: '三方四正未聚成最常見的殺破狼、機月同梁或紫府相等完整星系，便以本宮主星與其對宮、三合的實際組合來論。' });
  if (adj.length) paras.push({ label: '雜曜影響', tone: 'info', text: '中州派對雜曜相當重視，認為輔星可以改變主星的『性情』而不只是加減分數：' + adj.map((s) => `${s.name}（${MINOR[s.name].text}）`).join('；') + '。\n（大意轉述。）' });
  const pats = detectPatterns(c, idx);
  if (pats.length) paras.push({ label: '與格局名稱的關係', tone: 'info', text: `傳統格局名（${pats.map((x) => x.name).join('、')}）在中州派裡通常被收進星系結構再論，而不單獨當吉兇標籤。` });
  return { id: 'zhongzhou', name: '中州派', method: '以星系為單位，兼重雜曜與運限疊併（王亭之中州派，只轉述大意，不引原文）。', verdict: hits.length ? `三方傾向『${hits.map((h) => h.name).join('、')}』星系` + (adj.length ? `，並見雜曜${adj.map((s) => s.name).join('、')}` : '。') : '以本宮主星與三方組合論，未歸入最典型的幾個星系名稱。', tone: 'info', sections: [{ title: '中州派', paras }] };
}

export function analyzePalaceSchools(c: ZChart, idx: number, horo?: Horo | null, scopes: { decadal?: boolean; yearly?: boolean; monthly?: boolean } = {}, life?: LifeContext): SchoolBundle {
  const p = c.palaces[idx];
  const schools = [sanheSchool(c, idx, horo, scopes, life), feixingSchool(c, idx, horo), zhongzhouSchool(c, idx)];
  const pats = detectPatterns(c, idx);
  { const sfNames = sanfang(idx).flatMap((i) => starsOf(c.palaces[i]).map((s) => s.name));
    const xingxi = XINGXI.filter((x) => x.stars.filter((s) => sfNames.includes(s)).length >= 2).map((x) => x.name);
    const hasJi = jiZhuanJi(c, idx).length > 0 || starsOf(p).some((s) => s.birthHua === '忌' || s.selfHua.includes('忌'));
    for (const s of schools) s.plain = palaceSchoolPlain(s.id, c, idx, horo, { patterns: pats.map((x) => x.name), xingxi, hasJi }, life); }
  const ly = palaceLabel(c.palaces[laiyinIndex(c)]);
  const paras: Para[] = [
    { tone: 'info', text: `三派同看『${palaceLabel(p)}』，但提問不同。三合派問星曜廟旺與格局是否成立；飛星派問宮干四化飛到哪裡、有沒有自化與忌轉忌，並以來因宮（${ly}）看出身線索；中州派把三方星曜收成星系，再用雜曜修飾。` },
    { tone: pats.length ? 'info' : 'mixed', text: pats.length ? `格局名稱上，三合派會直接取『${pats.map((x) => x.name).join('、')}』；中州派可能把同一組星讀成星系，而不把格局名當作最終結論；飛星派則可能幾乎不提這個格局名，只問四化。` : '此宮沒有常見的格局名稱，三合派改以廟旺與三方論，飛星派仍只問四化，兩派的用詞會差很多，並不表示互相否定。' },
  ];
  const jzj = jiZhuanJi(c, idx);
  if (jzj.length) paras.push({ label: '飛星較嚴、三合未必同看', tone: 'mixed', text: '飛星派在本宮看到忌的轉疊或對沖，語氣會明顯較重；三合派若主星廟旺、三方吉星多，仍可能讀成『有壓力但可成事』。應並陳，不宜只取其中一句。' });
  return {
    intro: { title: '宮位', paras: chartSummary(c).concat([{ tone: 'info', text: `當前分析：${palaceLabel(p)}（${p.stem}${p.branch}）。` }]) },
    schools,
    compare: { title: cmpTitle, paras, plain: palaceCompareHint(c, idx, pats.map((x) => x.name), life) },
    plain: plainFromPalace(c, idx, horo, life),
  };
}
