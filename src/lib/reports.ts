import type { ZChart } from './ziwei';
import { horoscope, starLocator, palaceIndexFrom, palaceNameFrom, sanfang, opposite } from './ziwei';
import type { BaZi } from './bazi';
import { SIHUA, HUA, PALACE_ORDER, BRANCHES } from './consts';
import { STARS, MINOR } from '../kb/stars';
import { PALACES, FLY_MEANING } from '../kb/palaces';
import { HUA_INFO } from '../kb/sihua';
import { detectPatterns } from '../kb/patterns';
import { analyzePalace, palaceLabel, chartSummary } from './analysis/ziwei';
import { starQA, palaceStarLines, mingVerse, fuSentence } from './analysis/classics';
import { fortune, dominantText, MAIN_CATS, type CatKey, type Factor, type FortuneResult } from './fortune';
type CatItem = FortuneResult['cats'][number];
import type { Section, Para, Cite } from './analysis/types';
import { overviewFromCats, withTiming, timingFromScores, monthNames, plainFromPalace } from './plain';
import type { SchoolBundle } from './schools/types';
import { analyzePalaceSchools } from './schools/ziwei';
import { buildTrends, type CatTrend } from './trend';
import type { TopicReportData } from './topics';
import { isYouthAge, youthLife, catDisplayLabel, filterYouthCats, type LifeContext } from './life';

export interface Report { id: string; title: string; subtitle: string; star: string; gradient: string; sections: Section[]; schools?: SchoolBundle[]; headline?: string; reminders?: string[]; remindTitle?: string; trends?: CatTrend[]; topic?: TopicReportData; }
const pickSections = (s: Section[], titles: string[]) => s.filter((x) => titles.includes(x.title));
const QF = (chapter: string, text: string): Cite => ({ book: '紫微斗數全書', chapter, text });

/** 把評分因子整理成簡短自然的人話摘要（優先動態流年／大限因子，不裸露內部係數標籤） */
function briefFactors(factors: Factor[], limit = 2): string {
  const ordered = [
    ...factors.filter((f) => !f.base),
    ...factors.filter((f) => f.base),
  ];
  const out: string[] = [];
  for (const f of ordered) {
    let s = f.label
      .replace(/^〔[^〕]+〕/, '')
      .replace(/（[^）]*×[^）]*）/g, '')
      .replace(/（底盤）/g, '')
      .replace(/(?<!流年)流(命宮|兄弟|夫妻|子女|財帛|疾厄|遷移|僕役|官祿|田宅|福德|父母)/g, '$1')
      .replace(/(?<!大)限(命宮|兄弟|夫妻|子女|財帛|疾厄|遷移|僕役|官祿|田宅|福德|父母)/g, '大限$1')
      .trim();
    const mOpp = s.match(/^對宮(命宮|兄弟|夫妻|子女|財帛|疾厄|遷移|僕役|官祿|田宅|福德|父母)底盤$/);
    if (mOpp) s = `對宮${mOpp[1]}宮牽動`;
    const mTri = s.match(/^三合(命宮|兄弟|夫妻|子女|財帛|疾厄|遷移|僕役|官祿|田宅|福德|父母)底盤$/);
    if (mTri) s = `三合${mTri[1]}宮呼應`;
    if (s && !out.includes(s)) out.push(s);
    if (out.length >= limit) break;
  }
  return out.join('、');
}

function catSectionTitle(x: CatItem, youth = false): string {
  const tags = [x.volatility?.tag, x.toil?.tag].filter(Boolean);
  return `${catDisplayLabel(x.key, youth)}：${x.rating}（${x.score}${tags.length ? `・${tags.join('／')}` : ''}）`;
}

function catSummaryText(x: CatItem): string {
  const notes = [x.volatility?.text, x.toil?.text].filter(Boolean);
  return notes.length ? `${x.summary} ${notes.join(' ')}` : x.summary;
}

const HUA_ROLE: Record<string, string> = {
  祿: '資源與順勢的機會',
  權: '主導權、推動力與掌控感',
  科: '貴人、名聲與緩衝化解的力量',
  忌: '最放不下、需要反覆面對的功課',
};

function flySentence(hua: string, spanLabel: string, dynPal: string, natalPal: string): string {
  const dynMean = (FLY_MEANING[hua]?.[dynPal] ?? '').replace(/。$/, '');
  const natMean = (FLY_MEANING[hua]?.[natalPal] ?? '').replace(/。$/, '');
  if (dynPal === natalPal) {
    return `${spanLabel}化${hua}落在${dynPal}（與原局同宮），力量格外集中：${dynMean || HUA_ROLE[hua]}。`;
  }
  const second = natMean ? `同時會牽動原局「${natalPal}」的課題——${natMean}。` : '';
  return `${dynMean ? `${dynMean}。` : ''}${second}`;
}

export function natalReport(c: ZChart, b: BaZi, life?: LifeContext): Report {
  const ming = c.palaces[c.soulIndex];
  const mains = ming.major.length ? ming.major : c.palaces[opposite(c.soulIndex)].major;
  const secs: Section[] = [];
  secs.push({ title: '命盤總覽', paras: chartSummary(c) });
  // 性格
  const pers: Para[] = mains.map((s) => ({ label: `命宮${s.name}`, tone: 'info', text: `${STARS[s.name].nature}\n代表特質：${STARS[s.name].keywords.join('、')}。`, cites: starQA(s.name, 1) }));
  const fu = c.palaces[palaceIndexFrom(c.soulIndex, '福德')];
  pers.push({ label: '福德宮（內心世界）', tone: 'info', text: fu.major.length ? `福德宮看的是壓力消化方式與內在狀態：${fu.major.map((s) => `${s.name}——${STARS[s.name].palaces['福德']}`).join(' ')}` : '福德宮本宮沒有主星，會借對宮星曜來看，心境也比較容易隨環境氣氛起伏。' });
  const body = c.palaces[c.bodyIndex];
  pers.push({ label: `身宮在${palaceLabel(body)}`, tone: 'info', text: `身宮代表中年後你會自然投入最多心力的位置。你的身宮落在${palaceLabel(body)}：${PALACES[body.name].meaning}`, cites: [QF('斗數骨髓賦', '立命可知貴賤，安身便曉根基')] });
  secs.push({ title: '性格與天賦', paras: pers });
  // 格局
  const pats = detectPatterns(c, c.soulIndex);
  secs.push({ title: '命宮格局', paras: pats.length ? pats.map((h) => ({ label: h.name, tone: h.good, text: `${h.why}。${h.explain}`, cites: h.quotes })) : [{ text: '命盤沒有落入特定的古籍成格，不代表沒特色——直接看主星組合與四化流向，反而更貼近真實狀態。', tone: 'info' }] });
  // 生年四化
  const loc = starLocator(c);
  secs.push({ title: `生年四化（${c.yearStem}干）`, paras: SIHUA[c.yearStem].map((star, k) => { const i = loc[star]; const p = c.palaces[i]; const hua = HUA[k]; return { label: `${star}化${hua} → ${palaceLabel(p)}`, tone: hua === '忌' ? 'bad' : 'good', text: `生年化${hua}代表先天帶來的${HUA_ROLE[hua]}（${HUA_INFO[hua].text}）。落在${palaceLabel(p)}：${FLY_MEANING[hua][p.name]}這會是一生反覆出現的核心主題。`, cites: starQA('化' + hua, 1) } as Para; }) });
  // 12 宮
  secs.push({ title: '十二宮速覽', paras: PALACE_ORDER.map((n) => { const i = palaceIndexFrom(c.soulIndex, n); const p = c.palaces[i]; const ms = p.major.length ? p.major : c.palaces[opposite(i)].major; return { label: `${palaceLabel(p)}・${p.stem}${p.branch}${p.major.length ? '' : '（借對宮）'}`, tone: 'info', text: `${ms.map((s) => s.name + (s.brightness || '')).join('、') || '—'}${p.minor.length ? '；輔煞見' + p.minor.map((s) => s.name).join('、') : ''}\n${ms.map((s) => STARS[s.name].palaces[n]).join(' ')}`, cites: ms.slice(0, 1).flatMap((s) => (n === '命宮' ? [] : palaceStarLines(n, s.name).slice(0, 1))) } as Para; }) });
  const natalPlain = plainFromPalace(c, c.soulIndex, undefined, life);
  const natalRemind = [natalPlain.good, natalPlain.caution, natalPlain.advice].map((s) => (s.split('。').find((x) => x.trim()) || '') + '。').filter((x) => x !== '。');
  secs.unshift({ title: '白話重點', plain: natalPlain, paras: [] });
  return { id: 'natal', title: '先天報告', subtitle: '先天命盤分析', star: mains[0]?.name ?? '命', gradient: 'radial-gradient(85% 70% at 100% 100%, rgba(255,255,255,.30) 0%, rgba(255,255,255,0) 60%), linear-gradient(150deg, #C0103A 0%, #E8264F 55%, #F2566B 100%)', sections: secs, schools: [analyzePalaceSchools(c, c.soulIndex, undefined, {}, life)], headline: natalPlain.headline, reminders: natalRemind, remindTitle: '命盤重點提醒' };
}

export function yearReport(c: ZChart, b: BaZi, year: number, id: string, title: string, life?: LifeContext): Report {
  const birthY = Number(c.solarDate.split('-')[0]);
  const youth = isYouthAge(birthY, year);
  const effLife = youthLife(life, youth);
  const h = horoscope(c, `${year}-7-1`);
  const y = h.yearly; const loc = starLocator(c);
  const yp = c.palaces[y.index];
  const secs: Section[] = [];
  const catKeys = ['總運', '工作', '財運', '愛情', '健康', '家庭', '人際', '出行', '父母', '子女'] as CatKey[];
  const fr = fortune(c, b, 'year', { year, life: effLife }, catKeys);
  const monthFr = Array.from({ length: 12 }, (_, i) => fortune(c, b, 'month', { year, lunarMonth: i + 1, life: effLife }, catKeys));
  const timingOf = (key: CatKey) => timingFromScores(monthFr.map((r, i) => ({ name: monthNames(i + 1), score: r.cats.find((x) => x.key === key)?.score ?? r.cats[0].score })));
  for (const x of fr.cats) x.plain = withTiming(x.plain, timingOf(x.key));
  const dispCats = filterYouthCats(fr.cats, youth);
  const ov = overviewFromCats(dispCats, `${year}年`, { youth, life: effLife });
  const volHighlights = dispCats.filter((x) => x.key !== '總運' && x.volatility).map((x) => `${catDisplayLabel(x.key, youth)}（${x.volatility!.tag}）`);
  secs.push({ title: `${year}年概要（${y.stem}${y.branch}年，${fr.range}）`, paras: [
    { tone: 'info', text: `${dominantText(fr)}這一年虛歲 ${h.age.nominalAge}，流年命宮走到原局${palaceLabel(yp)}（${yp.stem}${yp.branch}），正處於${h.decadal.stem}${h.decadal.branch}大限（原局${palaceLabel(c.palaces[h.decadal.index])}）。${volHighlights.length ? `特別要留意的是，今年在${volHighlights.join('、')}出現明顯的雙向拉扯或變動訊號。` : ''}` },
  ] });
  for (const x of dispCats) {
    secs.push({ title: catSectionTitle(x, youth), plain: x.plain, factors: x.factors, paras: [{ tone: x.score >= 55 ? 'good' : x.score < 45 ? 'bad' : 'mixed', text: catSummaryText(x) }] });
  }
  secs.push({ title: '流年四化落宮', paras: SIHUA[y.stem].map((star, k) => { const i = loc[star]; const hua = HUA[k]; const yn = y.palaceNames[i]; return { label: `${star}化${hua} → 流年${yn}（原局${c.palaces[i].name}）`, tone: hua === '忌' ? 'bad' : 'good', text: flySentence(hua, '流年', yn, c.palaces[i].name), cites: k === 3 ? starQA('化忌', 1) : [] } as Para; }) });
  // 太歲
  const natalYearBr = c.yearBranch; const yb = y.branch;
  const CH = (a: string, z: string) => Math.abs(BRANCHES.indexOf(a as any) - BRANCHES.indexOf(z as any)) === 6;
  const tai: Para[] = [];
  if (yb === natalYearBr) tai.push({ label: '本命年（值太歲）', tone: 'mixed', text: `流年地支「${yb}」與出生年相同，也就是常說的本命年。這一年舊課題容易再度浮上檯面，步調穩一點、把基礎顧好比盲目衝刺更重要。` });
  if (CH(yb, natalYearBr)) tai.push({ label: '沖太歲', tone: 'bad', text: `流年地支「${yb}」正沖出生年地支「${natalYearBr}」，代表環境變動、奔波與突發插曲比平常多，重要決策記得留緩衝。` });
  const sb = c.palaces[c.soulIndex].branch;
  if (CH(yb, sb)) tai.push({ label: '流年沖命宮', tone: 'bad', text: `流年太歲「${yb}」正沖原局命宮「${sb}」（太歲坐在遷移位），外在環境的調整會直接牽動你的計畫，主動因應比被動等待更省力。` });
  if (yb === sb) tai.push({ label: '太歲入命', tone: 'mixed', text: `流年太歲「${yb}」正好坐進原局命宮，今年的焦點會明顯回到你自己身上，本命主星的優缺點也都會一起被放大。` });
  tai.push({ tone: 'info', text: `歲前十二神裡的「歲建」隨流年太歲而行，今年落在「${yb}」（原局${palaceLabel(c.palaces[(BRANCHES.indexOf(yb as any) + 10) % 12])}），這個宮位的事也容易成為年度焦點。`, cites: [QF('太微賦', '羊陀憑太歲以引行，病符官符皆作禍'), QF('斗數骨髓賦', '更兼太歲官符至，官非口舌決不空')] });
  secs.push({ title: '太歲與歲建', paras: tai });
  // 流年命宮分析
  secs.push(...pickSections(analyzePalace(c, y.index, h, { decadal: true, yearly: true }, effLife), ['主星解析', '大限・流年・流月疊宮']).map((s) => ({ ...s, title: '流年命宮・' + s.title })));
  // 逐月
  const months: Para[] = [];
  for (let m = 1; m <= 12; m++) {
    const r = fortune(c, b, 'month', { year, lunarMonth: m, life: effLife }, MAIN_CATS);
    const t = r.cats[0];
    const mCats = filterYouthCats(r.cats, youth);
    const mVol = mCats.filter((x) => x.key !== '總運' && x.volatility).slice(0, 2).map((x) => `${catDisplayLabel(x.key, youth)}${x.volatility!.tag}`);
    const keyTxt = briefFactors(t.factors, 2);
    const mSummary = (youth ? ['工作', '財運', '健康', '家庭'] as CatKey[] : ['工作', '財運', '愛情', '健康'] as CatKey[])
      .map((k) => `${catDisplayLabel(k, youth)} ${r.cats.find((x) => x.key === k)!.rating}`)
      .join('、');
    months.push({
      label: `${r.title}（${r.range}）・${r.gz}・總運 ${t.rating} ${t.score}`,
      tone: t.score >= 55 ? 'good' : t.score < 45 ? 'bad' : 'mixed',
      text: `${dominantText(r)}${mSummary}${mVol.length ? `（留意：${mVol.join('、')}）` : ''}。${keyTxt ? `本月主軸在${keyTxt}。` : ''}`,
    });
  }
  secs.push({ title: '逐月展望（農曆）', paras: months });
  return { id, title, subtitle: '流年命盤分析', star: (yp.major[0] ?? c.palaces[opposite(y.index)].major[0])?.name ?? '流年', gradient: id === 'thisyear' ? 'radial-gradient(85% 70% at 100% 100%, rgba(255,255,255,.30) 0%, rgba(255,255,255,0) 60%), linear-gradient(150deg, #4F2FA8 0%, #6A45CC 55%, #8A63E0 100%)' : 'radial-gradient(85% 70% at 100% 100%, rgba(255,255,255,.30) 0%, rgba(255,255,255,0) 60%), linear-gradient(150deg, #0B6478 0%, #10808F 55%, #1AA3A6 100%)', sections: secs, schools: [analyzePalaceSchools(c, y.index, h, { decadal: true, yearly: true }, effLife)], headline: ov.headline, reminders: ov.reminders, remindTitle: id === 'nextyear' ? '明年重點提醒' : '今年重點提醒', trends: buildTrends(year, fr, monthFr, effLife, youth) };
}

export function decadeReport(c: ZChart, b: BaZi, decadeIndex: number, life?: LifeContext): Report {
  const p = c.palaces[decadeIndex]; const birthY = Number(c.solarDate.split('-')[0]);
  const y0 = birthY + p.decadal[0] - 1, y1 = birthY + p.decadal[1] - 1;
  const youth = isYouthAge(birthY, Math.floor((y0 + y1) / 2));
  const effLife = youthLife(life, youth);
  const h = horoscope(c, `${y0 + 1}-7-1`); const d = h.decadal; const loc = starLocator(c);
  const fr = fortune(c, b, 'decade', { decadeIndex, life: effLife }, MAIN_CATS);
  const secs: Section[] = [];
  const yearFr: { y: number; r: FortuneResult }[] = [];
  for (let y = y0; y <= y1; y++) yearFr.push({ y, r: fortune(c, b, 'year', { year: y, life: youthLife(life, isYouthAge(birthY, y)) }, MAIN_CATS) });
  const timingOfD = (key: '總運' | '工作' | '財運' | '愛情' | '健康' | '家庭') => timingFromScores(yearFr.map((x) => ({ name: `${x.y}年`, score: x.r.cats.find((c) => c.key === key)?.score ?? x.r.cats[0].score })), '');
  for (const x of fr.cats) x.plain = withTiming(x.plain, MAIN_CATS.includes(x.key) ? timingOfD(x.key as any) : undefined);
  const dispCats = filterYouthCats(fr.cats, youth);
  const ovD = overviewFromCats(dispCats, '這十年', { youth, life: effLife });
  const peak = fr.bestYear && fr.worstYear && fr.bestYear.year !== fr.worstYear.year
    ? `這十年裡，勢頭最強的是 ${fr.bestYear.year} 年（總運 ${fr.bestYear.score}），最需要穩住腳步的則是 ${fr.worstYear.year} 年（總運 ${fr.worstYear.score}）。`
    : '';
  secs.push({ title: `紫微大限概要（${p.decadal[0]}–${p.decadal[1]}歲，${y0}–${y1}）`, paras: [{ tone: 'info', text: `${dominantText(fr)}這一步紫微大限的命宮落在原局${palaceLabel(p)}（${d.stem}${d.branch}），分數由大限本身結構與十年間各年表現各佔一半綜合得出。${peak}` }] });
  for (const x of dispCats) secs.push({ title: catSectionTitle(x, youth), plain: x.plain, factors: x.factors, paras: [{ tone: x.score >= 55 ? 'good' : x.score < 45 ? 'bad' : 'mixed', text: catSummaryText(x) }] });
  secs.push({ title: '大限四化', paras: SIHUA[d.stem].map((star, k) => { const i = loc[star]; const hua = HUA[k]; const dn = d.palaceNames[i]; return { label: `${star}化${hua} → 大限${dn}（原局${c.palaces[i].name}）`, tone: hua === '忌' ? 'bad' : 'good', text: `${flySentence(hua, '大限', dn, c.palaces[i].name)}這十年的${hua === '忌' ? '主要壓力與考驗' : '資源與發揮空間'}會集中在「${dn}」。` } as Para; }) });
  secs.push(...pickSections(analyzePalace(c, decadeIndex, h, { decadal: true, yearly: false }, effLife), ['主星解析', '格局']).map((s) => ({ ...s, title: '大限命宮・' + s.title })));
  const yrs: Para[] = [];
  for (let y = y0; y <= y1; y++) {
    const yYouth = isYouthAge(birthY, y);
    const r = yearFr.find((x) => x.y === y)!.r;
    const t = r.cats[0];
    const yCats = filterYouthCats(r.cats, yYouth);
    const yVol = yCats.filter((x) => x.key !== '總運' && x.volatility).slice(0, 2).map((x) => `${catDisplayLabel(x.key, yYouth)}${x.volatility!.tag}`);
    const keyTxt = briefFactors(t.factors, 2);
    const ySummary = (yYouth ? ['工作', '財運', '健康', '家庭'] as CatKey[] : ['工作', '財運', '愛情', '健康'] as CatKey[])
      .map((k) => `${catDisplayLabel(k, yYouth)} ${r.cats.find((x) => x.key === k)!.rating}`)
      .join('、');
    yrs.push({
      label: `${y}（${r.gz}）總運 ${t.rating} ${t.score}`,
      tone: t.score >= 55 ? 'good' : t.score < 45 ? 'bad' : 'mixed',
      text: `${ySummary}${yVol.length ? `（留意：${yVol.join('、')}）` : ''}。${keyTxt ? `當年重心在${keyTxt}。` : ''}`,
    });
  }
  secs.push({ title: '逐年重點', paras: yrs });
  return { id: 'decade', title: '大限報告', subtitle: '紫微大限運勢', star: (p.major[0] ?? c.palaces[opposite(decadeIndex)].major[0])?.name ?? '大限', gradient: 'radial-gradient(85% 70% at 100% 100%, rgba(255,255,255,.30) 0%, rgba(255,255,255,0) 60%), linear-gradient(150deg, #B8480A 0%, #DE6418 55%, #F2873A 100%)', sections: secs, schools: [analyzePalaceSchools(c, decadeIndex, h, { decadal: true, yearly: false }, effLife)], headline: ovD.headline, reminders: ovD.reminders, remindTitle: '這十年重點提醒' };
}

export function marriageReport(c: ZChart, b: BaZi, life?: LifeContext): Report {
  const fi = palaceIndexFrom(c.soulIndex, '夫妻'); const fp = c.palaces[fi];
  const secs: Section[] = [];
  const an = analyzePalace(c, fi, undefined, {}, life);
  const mains = fp.major.length ? fp.major : c.palaces[opposite(fi)].major;
  secs.push({ title: '伴侶特質', paras: [...mains.map((s) => ({ label: s.name + (s.brightness || ''), tone: 'info', text: `${fp.major.length ? '夫妻宮坐' : '夫妻宮無主星、借對宮'}${s.name}：${STARS[s.name].palaces['夫妻']}\n另一半常見的性格輪廓偏向${STARS[s.name].keywords.join('、')}。`, cites: palaceStarLines('夫妻', s.name).slice(0, 1).concat(c.gender === '女' ? mingVerse(s.name, 'female', 1) : []) } as Para)),
    ...(c.gender === '女' ? [{ tone: 'info', text: '《女命骨髓賦》強調女命看感情不能只看夫妻宮，要連同命宮與三方一起看：', cites: [QF('女命骨髓賦', '三方四正嫌逢殺，更在夫宮禍患深')] } as Para] : [])] });
  secs.push(...pickSections(an, ['輔佐煞曜與雜曜', '四化與飛化', '三方四正', '格局']).map((s) => ({ ...s, title: '夫妻宮・' + s.title })));
  // 桃花星
  const loc = starLocator(c); const peach: Para[] = [];
  for (const n of ['紅鸞', '天喜', '天姚', '咸池', '貪狼', '廉貞']) { const i = loc[n]; if (i == null) continue; peach.push({ label: `${n} → ${palaceLabel(c.palaces[i])}`, tone: 'info', text: `${MINOR[n]?.text ?? (STARS[n] ? STARS[n].nature.split('。')[0] + '。' : '')}${[c.soulIndex, fi].includes(i) ? '（正好落在命宮或夫妻宮，感情上的感受會特別直接）' : sanfang(fi).includes(i) || sanfang(c.soulIndex).includes(i) ? '（落在命宮或夫妻宮的三方四正，互動上容易有感）' : ''}` }); }
  secs.push({ title: '桃花星分布', paras: peach });
  // 時機
  const birthY = Number(c.solarDate.split('-')[0]); const now = new Date().getFullYear();
  const cand: { y: number; s: number; why: string[] }[] = [];
  for (let y = Math.max(birthY + 18, now - 15); y <= now + 12; y++) {
    const h = horoscope(c, `${y}-7-1`); let s = 0; const why: string[] = [];
    const yn = h.yearly.palaceNames; const yFi = yn.indexOf('夫妻');
    if (h.yearly.index === fi) { s += 2; why.push('流年命宮走到原局夫妻宮'); }
    SIHUA[h.yearly.stem].forEach((star, k) => { if (loc[star] === fi && HUA[k] !== '忌') { s += 2; why.push(`流年${star}化${HUA[k]}飛入原局夫妻宮`); } if (loc[star] === yFi && HUA[k] === '祿') { s += 1.5; why.push(`流年${star}化祿進流年夫妻宮`); } });
    for (const st of (h.yearly.stars?.[fi] || []).concat(h.yearly.stars?.[h.yearly.index] || [])) if (/鸞|喜/.test(st.name)) { s += 1.5; why.push(`${st.name.replace('流鸞', '流年紅鸞').replace('流喜', '流年天喜')}進命宮或夫妻宮`); }
    if (h.decadal.palaceNames[fi] === '命宮' || h.decadal.index === fi) { s += 1; why.push('正值大限走夫妻宮'); }
    if (s >= 3) cand.push({ y, s, why });
  }
  cand.sort((a, z) => z.s - a.s);
  const strengthLabel = (s: number) => (s >= 5 ? '訊號很強' : s >= 4 ? '引動明顯' : '有機會');
  secs.push({ title: '感情時機（紫微流年）', paras: cand.length ? cand.slice(0, 8).sort((a, z) => a.y - z.y).map((x) => ({ label: `${x.y}年（虛歲${x.y - birthY + 1}）・${strengthLabel(x.s)}`, tone: 'good', text: `這一年${x.why.length > 1 ? '同時出現' : '出現'}${x.why.join('、')}，感情容易有進展或重要決定。` } as Para)) : [{ tone: 'info', text: '這段時間裡沒有特別集中的婚戀引動年份，感情進展主要看雙方日常經營。' }] });
  const mPlain = plainFromPalace(c, fi, undefined, life);
  secs.unshift({ title: '白話重點', plain: mPlain, paras: [] });
  return { id: 'marriage', title: '姻緣', subtitle: '夫妻宮分析', star: mains[0]?.name ?? '夫妻', gradient: 'radial-gradient(85% 70% at 100% 100%, rgba(255,255,255,.30) 0%, rgba(255,255,255,0) 60%), linear-gradient(150deg, #9E1E53 0%, #C92E6B 55%, #E4518A 100%)', sections: secs, schools: [analyzePalaceSchools(c, fi, undefined, {}, life)], headline: mPlain.headline, reminders: [mPlain.good, mPlain.caution, mPlain.advice].map((s) => (s.split('。').find((x) => x.trim()) || '') + '。').filter((x) => x !== '。'), remindTitle: '姻緣重點提醒' };

}
export { palaceNameFrom, fuSentence };
