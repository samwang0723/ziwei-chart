import type { ZChart } from './ziwei';
import { horoscope, starLocator, palaceIndexFrom, palaceNameFrom, sanfang, opposite } from './ziwei';
import type { BaZi } from './bazi';
import { tenGod, tenGodOfBranch, GOD_GROUP, liunianList, relationsBetween } from './bazi';
import { SIHUA, HUA, PALACE_ORDER, BRANCHES } from './consts';
import { STARS, MINOR } from '../kb/stars';
import { PALACES, FLY_MEANING } from '../kb/palaces';
import { HUA_INFO } from '../kb/sihua';
import { detectPatterns } from '../kb/patterns';
import { analyzePalace, palaceLabel, chartSummary } from './analysis/ziwei';
import { analyzeBazi } from './analysis/bazi';
import { starQA, palaceStarLines, mingVerse, ditianMisc, fuSentence } from './analysis/classics';
import { fortune, dominantText, MAIN_CATS, loadFortuneWeight, viewFortune, type CatKey, type FortuneResult, type DetailMode } from './fortune';
import type { Section, Para, Cite } from './analysis/types';
import { overviewFromCats, withTiming, timingFromScores, monthNames, plainFromPalace, plainFromBazi } from './plain';
import type { SchoolBundle } from './schools/types';
import { analyzeBaziSchools } from './schools/bazi';
import { analyzePalaceSchools } from './schools/ziwei';
import { buildTrends, type CatTrend } from './trend';
import type { LifeContext } from './life';

export interface Report { id: string; title: string; subtitle: string; star: string; gradient: string; sections: Section[]; schools?: SchoolBundle[]; headline?: string; reminders?: string[]; remindTitle?: string; trends?: CatTrend[]; }
const pickSections = (s: Section[], titles: string[]) => s.filter((x) => titles.includes(x.title));
const QF = (chapter: string, text: string): Cite => ({ book: '紫微斗數全書', chapter, text });

export function natalReport(c: ZChart, b: BaZi, life?: LifeContext): Report {
  const ming = c.palaces[c.soulIndex];
  const mains = ming.major.length ? ming.major : c.palaces[opposite(c.soulIndex)].major;
  const secs: Section[] = [];
  secs.push({ title: '命盤總覽', paras: chartSummary(c) });
  // 性格
  const pers: Para[] = mains.map((s) => ({ label: `命宮${s.name}`, tone: 'info', text: `${STARS[s.name].nature}\n關鍵字：${STARS[s.name].keywords.join('、')}。`, cites: starQA(s.name, 1) }));
  const fu = c.palaces[palaceIndexFrom(c.soulIndex, '福德')];
  pers.push({ label: '福德宮（內在）', tone: 'info', text: `福德宮代表內心與精神狀態：${fu.major.map((s) => `${s.name}——${STARS[s.name].palaces['福德']}`).join(' ') || '無主星，精神狀態易受環境影響。'}` });
  const body = c.palaces[c.bodyIndex];
  pers.push({ label: `身宮在${palaceLabel(body)}`, tone: 'info', text: `身宮代表後天的著力點。身宮落${palaceLabel(body)}，${PALACES[body.name].meaning}`, cites: [QF('斗數骨髓賦', '立命可知貴賤，安身便曉根基')] });
  secs.push({ title: '性格與天賦', paras: pers });
  // 格局
  const pats = detectPatterns(c, c.soulIndex);
  secs.push({ title: '命宮格局', paras: pats.length ? pats.map((h) => ({ label: h.name, tone: h.good, text: `${h.why}。${h.explain}`, cites: h.quotes })) : [{ text: '未見常見特殊格局，以主星組合論。', tone: 'info' }] });
  // 生年四化
  const loc = starLocator(c);
  secs.push({ title: `生年四化（${c.yearStem}干）`, paras: SIHUA[c.yearStem].map((star, k) => { const i = loc[star]; const p = c.palaces[i]; const hua = HUA[k]; return { label: `${star}化${hua} → ${palaceLabel(p)}`, tone: hua === '忌' ? 'bad' : 'good', text: `${HUA_INFO[hua].text}\n落在${palaceLabel(p)}：${FLY_MEANING[hua][p.name]}這是先天帶來、一生反覆出現的主題。`, cites: starQA('化' + hua, 1) } as Para; }) });
  // 12 宮
  secs.push({ title: '十二宮速覽', paras: PALACE_ORDER.map((n) => { const i = palaceIndexFrom(c.soulIndex, n); const p = c.palaces[i]; const ms = p.major.length ? p.major : c.palaces[opposite(i)].major; return { label: `${palaceLabel(p)}・${p.stem}${p.branch}${p.major.length ? '' : '（借對宮）'}`, tone: 'info', text: `${ms.map((s) => s.name + (s.brightness || '')).join('、') || '—'}${p.minor.length ? '；' + p.minor.map((s) => s.name).join('、') : ''}\n${ms.map((s) => STARS[s.name].palaces[n]).join(' ')}`, cites: ms.slice(0, 1).flatMap((s) => (n === '命宮' ? [] : palaceStarLines(n, s.name).slice(0, 1))) } as Para; }) });
  // 八字
  const ba = analyzeBazi(b, undefined, life);
  const natalPlain = plainFromPalace(c, c.soulIndex, undefined, life);
  const natalRemind = [natalPlain.good, natalPlain.caution, natalPlain.advice].map((s) => (s.split('。').find((x) => x.trim()) || '') + '。').filter((x) => x !== '。');
  secs.unshift({ title: '白話重點', plain: natalPlain, paras: [] });
  return { id: 'natal', title: '先天報告', subtitle: '先天命盤分析', star: mains[0]?.name ?? '命', gradient: 'linear-gradient(135deg,#ff9a8b,#ff6a88 55%,#ff99ac)', sections: secs, schools: [analyzePalaceSchools(c, c.soulIndex, undefined, {}, life), analyzeBaziSchools(b, undefined, life)], headline: natalPlain.headline, reminders: natalRemind, remindTitle: '命盤重點提醒' };
}

export function yearReport(c: ZChart, b: BaZi, year: number, id: string, title: string, life?: LifeContext, opt?: { weight?: number; detail?: DetailMode }): Report {
  const h = horoscope(c, `${year}-7-1`);
  const y = h.yearly; const loc = starLocator(c);
  const yp = c.palaces[y.index];
  const secs: Section[] = [];
  const catKeys = ['總運', '工作', '財運', '愛情', '健康', '人際', '出行', '父母', '子女'] as CatKey[];
  const weight = opt?.weight ?? loadFortuneWeight();
  const detail = opt?.detail ?? 'all';
  const fr = viewFortune(fortune(c, b, 'year', { year, life, weight }, catKeys), detail);
  const monthFr = Array.from({ length: 12 }, (_, i) => viewFortune(fortune(c, b, 'month', { year, lunarMonth: i + 1, life, weight }, catKeys), detail));
  const timingOf = (key: CatKey) => timingFromScores(monthFr.map((r, i) => ({ name: monthNames(i + 1), score: r.cats.find((x) => x.key === key)?.score ?? r.cats[0].score })));
  for (const x of fr.cats) x.plain = withTiming(x.plain, timingOf(x.key));
  const ov = overviewFromCats(fr.cats, `${year}年`);
  secs.push({ title: `${year}年概要（${y.stem}${y.branch}年，${fr.range}）`, paras: [
    { tone: 'info', text: `${dominantText(fr)}流年命宮在原局${palaceLabel(yp)}（${yp.stem}${yp.branch}），所在大限為${h.decadal.stem}${h.decadal.branch}（原局${palaceLabel(c.palaces[h.decadal.index])}），虛歲 ${h.age.nominalAge}。` },
  ] });
  for (const x of fr.cats) {
    secs.push({ title: `${x.key}：${x.rating}（${x.score}，紫微 ${x.ziwei.score}・八字 ${x.bazi.score}）`, plain: x.plain, factors: x.factors, paras: [{ tone: x.score >= 55 ? 'good' : x.score < 45 ? 'bad' : 'mixed', text: `${x.summary}${x.blendNote ? ' ' + x.blendNote : ''}${x.diverge ? ' ' + x.diverge : ''}` }] });
  }
  secs.push({ title: '流年四化落宮', paras: SIHUA[y.stem].map((star, k) => { const i = loc[star]; const hua = HUA[k]; const yn = y.palaceNames[i]; return { label: `${star}化${hua} → 流年${yn}（原局${c.palaces[i].name}）`, tone: hua === '忌' ? 'bad' : 'good', text: `${FLY_MEANING[hua][yn] ?? ''}同時影響原局${c.palaces[i].name}的事務：${FLY_MEANING[hua][c.palaces[i].name]}`, cites: k === 3 ? starQA('化忌', 1) : [] } as Para; }) });
  // 太歲
  const natalYearBr = c.yearBranch; const yb = y.branch;
  const CH = (a: string, z: string) => Math.abs(BRANCHES.indexOf(a as any) - BRANCHES.indexOf(z as any)) === 6;
  const tai: Para[] = [];
  if (yb === natalYearBr) tai.push({ label: '本命年（值太歲）', tone: 'mixed', text: `流年地支${yb}與生年地支相同，俗稱「本命年」。流年命宮與原局「年支」重疊，舊有課題會被再度引動，宜穩健。` });
  if (CH(yb, natalYearBr)) tai.push({ label: '沖太歲', tone: 'bad', text: `流年地支${yb}沖生年地支${natalYearBr}，主變動、奔波與意外，宜防守。` });
  const sb = c.palaces[c.soulIndex].branch;
  if (CH(yb, sb)) tai.push({ label: '流年沖命宮', tone: 'bad', text: `流年太歲${yb}沖原局命宮${sb}，太歲坐在遷移位，外界的變化會強烈影響自己。` });
  if (yb === sb) tai.push({ label: '太歲入命', tone: 'mixed', text: `流年太歲${yb}正臨原局命宮，該年的重心回到自己身上，原局命宮星曜的特質會被放大。` });
  tai.push({ tone: 'info', text: `歲前十二神中「歲建」隨流年太歲而行，今年在${yb}（原局${palaceLabel(c.palaces[(BRANCHES.indexOf(yb as any) + 10) % 12])}）。`, cites: [QF('太微賦', '羊陀憑太歲以引行，病符官符皆作禍'), QF('斗數骨髓賦', '更兼太歲官符至，官非口舌決不空')] });
  secs.push({ title: '太歲與歲建', paras: tai });
  // 流年命宮分析
  secs.push(...pickSections(analyzePalace(c, y.index, h, { decadal: true, yearly: true }, life), ['主星解析', '大限・流年・流月疊宮']).map((s) => ({ ...s, title: '流年命宮・' + s.title })));
  // 逐月
  const months: Para[] = [];
  for (let m = 1; m <= 12; m++) { const r = fortune(c, b, 'month', { year, lunarMonth: m, life }, MAIN_CATS); const t = r.cats[0]; months.push({ label: `${r.title}（${r.range}）・${r.gz}・總運 ${t.rating} ${t.score}`, tone: t.score >= 55 ? 'good' : t.score < 45 ? 'bad' : 'mixed', text: `${dominantText(r)}工作 ${r.cats[1].rating}、財運 ${r.cats[2].rating}、愛情 ${r.cats[3].rating}、健康 ${r.cats[4].rating}。關鍵：${t.factors.slice(0, 2).map((f) => f.label).join('、')}。` }); }
  secs.push({ title: '逐月展望（農曆）', paras: months });
  // 八字
  const ln = liunianList(year, 1, b.birthYear)[0];
  const dy = b.dayun.find((d) => year >= d.startYear && year <= d.endYear);
  const baziY = analyzeBaziSchools(b, { dayunGz: dy?.gz, yearGz: ln.gz }, life);
  return { id, title, subtitle: '流年命盤分析', star: (yp.major[0] ?? c.palaces[opposite(y.index)].major[0])?.name ?? '流年', gradient: id === 'thisyear' ? 'linear-gradient(135deg,#a18cd1,#fbc2eb)' : 'linear-gradient(135deg,#84fab0,#8fd3f4)', sections: secs, schools: [analyzePalaceSchools(c, y.index, h, { decadal: true, yearly: true }, life), baziY], headline: ov.headline, reminders: ov.reminders, remindTitle: id === 'nextyear' ? '明年重點提醒' : '今年重點提醒', trends: buildTrends(year, fr, monthFr, life) };
}

export function decadeReport(c: ZChart, b: BaZi, decadeIndex: number, life?: LifeContext, opt?: { weight?: number; detail?: DetailMode }): Report {
  const p = c.palaces[decadeIndex]; const birthY = Number(c.solarDate.split('-')[0]);
  const y0 = birthY + p.decadal[0] - 1, y1 = birthY + p.decadal[1] - 1;
  const h = horoscope(c, `${y0 + 1}-7-1`); const d = h.decadal; const loc = starLocator(c);
  const weight = opt?.weight ?? loadFortuneWeight();
  const detail = opt?.detail ?? 'all';
  const fr = viewFortune(fortune(c, b, 'decade', { decadeIndex, life, weight }, MAIN_CATS), detail);
  const secs: Section[] = [];
  const yearFr: { y: number; r: FortuneResult }[] = [];
  for (let y = y0; y <= y1; y++) yearFr.push({ y, r: viewFortune(fortune(c, b, 'year', { year: y, life, weight }, MAIN_CATS), detail) });
  const timingOfD = (key: '總運' | '工作' | '財運' | '愛情' | '健康') => timingFromScores(yearFr.map((x) => ({ name: `${x.y}年`, score: x.r.cats.find((c) => c.key === key)?.score ?? x.r.cats[0].score })), '');
  for (const x of fr.cats) x.plain = withTiming(x.plain, MAIN_CATS.includes(x.key) ? timingOfD(x.key as any) : undefined);
  const ovD = overviewFromCats(fr.cats, '這十年');
  const peak = fr.bestYear && fr.worstYear && fr.bestYear.year !== fr.worstYear.year
    ? `這十年裡較旺的是 ${fr.bestYear.year} 年（總運 ${fr.bestYear.score}），較弱的是 ${fr.worstYear.year} 年（總運 ${fr.worstYear.score}）。`
    : '';
  secs.push({ title: `紫微大限概要（${p.decadal[0]}–${p.decadal[1]}歲，${y0}–${y1}）`, paras: [{ tone: 'info', text: `${dominantText(fr)}這是紫微斗數的「大限」，不是八字的「大運」。大限命宮在原局${palaceLabel(p)}（${d.stem}${d.branch}）。標題分數是本段各年綜合分的平均，再依十年略為拉開，讓大限之間的高低還看得出差異。${peak}` }] });
  for (const x of fr.cats) secs.push({ title: `${x.key}：${x.rating}（${x.score}，紫微 ${x.ziwei.score}・八字 ${x.bazi.score}）`, plain: x.plain, factors: x.factors, paras: [{ tone: x.score >= 55 ? 'good' : x.score < 45 ? 'bad' : 'mixed', text: `${x.summary}${x.blendNote ? ' ' + x.blendNote : ''}${x.diverge ? ' ' + x.diverge : ''}` }] });
  secs.push({ title: '大限四化', paras: SIHUA[d.stem].map((star, k) => { const i = loc[star]; const hua = HUA[k]; const dn = d.palaceNames[i]; return { label: `${star}化${hua} → 大限${dn}（原局${c.palaces[i].name}）`, tone: hua === '忌' ? 'bad' : 'good', text: `${FLY_MEANING[hua][dn] ?? ''}這十年的${hua === '忌' ? '壓力與功課' : '資源與機會'}集中在「${dn}」。` } as Para; }) });
  secs.push(...pickSections(analyzePalace(c, decadeIndex, h, { decadal: true, yearly: false }, life), ['主星解析', '格局']).map((s) => ({ ...s, title: '大限命宮・' + s.title })));
  const yrs: Para[] = [];
  for (let y = y0; y <= y1; y++) { const r = fortune(c, b, 'year', { year: y, life }, MAIN_CATS); const t = r.cats[0]; yrs.push({ label: `${y}（${r.gz}）總運 ${t.rating} ${t.score}（紫微 ${t.ziwei.score}・八字 ${t.bazi.score}）`, tone: t.score >= 55 ? 'good' : t.score < 45 ? 'bad' : 'mixed', text: `工作 ${r.cats[1].rating}、財運 ${r.cats[2].rating}、愛情 ${r.cats[3].rating}、健康 ${r.cats[4].rating}。${t.factors.slice(0, 2).map((f) => f.label).join('、')}。` }); }
  const overlapParas: Para[] = (fr.segments ?? []).map((seg) => {
    const a = seg.span.startYear, z = seg.span.endYear;
    const t = (k: string) => seg.cats.find((c) => c.key === k) ?? seg.cats[0];
    const tot = t('總運');
    return { label: `${a}–${z} 八字大運 ${seg.span.dayun.gz}（${seg.span.dayun.startAge}–${seg.span.dayun.endAge}歲）`, tone: tot.score >= 55 ? 'good' : tot.score < 45 ? 'bad' : 'mixed', text: `這一段與本大限重疊。綜合總運 ${tot.score}（紫微 ${tot.ziwei.score}・八字 ${tot.bazi.score}）。工作 ${t('工作').score}、財運 ${t('財運').score}、愛情 ${t('愛情').score}、健康 ${t('健康').score}。` } as Para;
  });
  if (overlapParas.length) secs.push({ title: '與八字大運的重疊時段', paras: overlapParas });
  secs.push({ title: '逐年重點', paras: yrs });
  const dy = b.dayun.find((x) => y0 + 2 >= x.startYear && y0 + 2 <= x.endYear);
  return { id: 'decade', title: '大限報告', subtitle: '紫微大限與八字大運綜合', star: (p.major[0] ?? c.palaces[opposite(decadeIndex)].major[0])?.name ?? '大限', gradient: 'linear-gradient(135deg,#f6d365,#fda085)', sections: secs, schools: [analyzePalaceSchools(c, decadeIndex, h, { decadal: true, yearly: false }, life), dy ? analyzeBaziSchools(b, { dayunGz: dy.gz }, life) : analyzeBaziSchools(b, undefined, life)], headline: ovD.headline, reminders: ovD.reminders, remindTitle: '這十年重點提醒' };
}

export function marriageReport(c: ZChart, b: BaZi, life?: LifeContext): Report {
  const fi = palaceIndexFrom(c.soulIndex, '夫妻'); const fp = c.palaces[fi];
  const secs: Section[] = [];
  const an = analyzePalace(c, fi, undefined, {}, life);
  const mains = fp.major.length ? fp.major : c.palaces[opposite(fi)].major;
  secs.push({ title: '伴侶特質', paras: [...mains.map((s) => ({ label: s.name + (s.brightness || ''), tone: 'info', text: `夫妻宮${s.name}：${STARS[s.name].palaces['夫妻']}\n伴侶性格傾向：${STARS[s.name].keywords.join('、')}。`, cites: palaceStarLines('夫妻', s.name).slice(0, 1).concat(c.gender === '女' ? mingVerse(s.name, 'female', 1) : []) } as Para)),
    ...(c.gender === '女' ? [{ tone: 'info', text: '《女命骨髓賦》以夫妻宮與命宮合看女命婚姻：', cites: [QF('女命骨髓賦', '三方四正嫌逢殺，更在夫宮禍患深')] } as Para] : [])] });
  secs.push(...pickSections(an, ['輔佐煞曜與雜曜', '四化與飛化', '三方四正', '格局']).map((s) => ({ ...s, title: '夫妻宮・' + s.title })));
  // 桃花星
  const loc = starLocator(c); const peach: Para[] = [];
  for (const n of ['紅鸞', '天喜', '天姚', '咸池', '貪狼', '廉貞']) { const i = loc[n]; if (i == null) continue; peach.push({ label: `${n} → ${palaceLabel(c.palaces[i])}`, tone: 'info', text: `${MINOR[n]?.text ?? (STARS[n] ? STARS[n].nature.split('。')[0] + '。' : '')}${[c.soulIndex, fi].includes(i) ? '（直接在命宮或夫妻宮，影響明顯）' : sanfang(fi).includes(i) || sanfang(c.soulIndex).includes(i) ? '（在命宮或夫妻宮三方四正）' : ''}` }); }
  secs.push({ title: '桃花星分布', paras: peach });
  // 八字
  const dm = b.dayMaster; const spouseG = b.gender === '男' ? '財' : '官殺';
  const stars = b.pillars.flatMap((p, i) => [...(i === 2 ? [] : [{ w: p.label + '干' + p.gan, g: GOD_GROUP[tenGod(dm, p.gan)] }]), { w: p.label + '支' + p.zhi, g: GOD_GROUP[tenGodOfBranch(dm, p.zhi)] }]).filter((x) => x.g === spouseG);
  const dz = b.pillars[2].zhi;
  const rel = relationsBetween([], b.pillars.map((p) => ({ k: p.label, v: p.zhi }))).filter((r) => r.members.includes('日柱'));
  function spouseText() {
    const main = b.gender === '男' ? '正財' : '正官', side = b.gender === '男' ? '偏財' : '七殺';
    const hidden = b.pillars.flatMap((p) => p.hidden.slice(1).filter((h) => GOD_GROUP[tenGod(dm, h)] === spouseG).map((h) => `${p.label}支${p.zhi}藏${h}（${tenGod(dm, h)}）`));
    const fav = b.yongshen.favorable.includes(elOfG(dm, spouseG));
    const dys = b.dayun.filter((d) => d.gz && (GOD_GROUP[tenGod(dm, d.gz[0])] === spouseG || GOD_GROUP[tenGodOfBranch(dm, d.gz[1])] === spouseG)).map((d) => `${d.gz}（${d.startAge}–${d.endAge}歲）`);
    let t = `${b.gender === '男' ? '男命以財星為妻，' + main + '為正緣、' + side + '多為異性緣' : '女命以官殺為夫，' + main + '為正緣、' + side + '多為異性緣'}。`;
    t += stars.length ? `本命配偶星透出或為地支本氣：${stars.map((x) => x.w).join('、')}。` : '四柱天干與地支本氣都沒有配偶星。';
    if (hidden.length) t += `配偶星藏於地支餘氣：${hidden.join('、')}——緣分較含蓄，常要運歲把它「引出」才明朗。`;
    if (!stars.length && !hidden.length) t += '原局配偶星完全不現，婚緣多靠運歲引動。';
    t += fav ? `配偶星（${elOfG(dm, spouseG)}）屬喜用，伴侶對自己有實質助力。` : `配偶星（${elOfG(dm, spouseG)}）不屬喜用，婚姻需要更多經營與包容。`;
    if (dys.length) t += `\n大運見配偶星：${dys.join('、')}，這些十年較容易遇到正式對象或感情有變化。`;
    return t;
  }
  secs.push({ title: '八字・配偶星與夫妻宮（日支）', paras: [
    { tone: 'info', label: `配偶星（${spouseG}）`, text: spouseText(), cites: ditianMisc('夫妻', '六親論·夫妻') },
    { tone: 'info', label: `日支${dz}（${tenGodOfBranch(dm, dz)}）`, text: `日支為夫妻宮，坐${tenGodOfBranch(dm, dz)}。${rel.length ? '日支與其他柱的關係：' + rel.map((r) => r.desc).join('、') + '。' + (rel.some((r) => ['六沖', '相害', '相刑'].includes(r.type)) ? '日支逢沖刑害，婚姻中較易有摩擦或聚少離多，宜多溝通。' : '日支逢合，夫妻關係有凝聚力。') : '日支與其他柱無明顯沖合。'}` },
  ] });
  // 時機
  const birthY = Number(c.solarDate.split('-')[0]); const now = new Date().getFullYear();
  const cand: { y: number; s: number; why: string[] }[] = [];
  for (let y = Math.max(birthY + 18, now - 15); y <= now + 12; y++) {
    const h = horoscope(c, `${y}-7-1`); let s = 0; const why: string[] = [];
    const yn = h.yearly.palaceNames; const yFi = yn.indexOf('夫妻');
    if (h.yearly.index === fi) { s += 2; why.push('流年命宮走到原局夫妻宮'); }
    SIHUA[h.yearly.stem].forEach((star, k) => { if (loc[star] === fi && HUA[k] !== '忌') { s += 2; why.push(`流年${star}化${HUA[k]}入原局夫妻宮`); } if (loc[star] === yFi && HUA[k] === '祿') { s += 1.5; why.push(`流年${star}化祿入流年夫妻宮`); } });
    for (const st of (h.yearly.stars?.[fi] || []).concat(h.yearly.stars?.[h.yearly.index] || [])) if (/鸞|喜/.test(st.name)) { s += 1.5; why.push(`${st.name}入命／夫妻`); }
    if (h.decadal.palaceNames[fi] === '命宮' || h.decadal.index === fi) { s += 1; why.push('大限走夫妻宮'); }
    if (s >= 3) cand.push({ y, s, why });
  }
  cand.sort((a, z) => z.s - a.s);
  secs.push({ title: '感情時機（紫微流年）', paras: cand.length ? cand.slice(0, 8).sort((a, z) => a.y - z.y).map((x) => ({ label: `${x.y}年（虛歲${x.y - birthY + 1}）・強度 ${x.s}`, tone: 'good', text: x.why.join('；') + '。' } as Para)) : [{ tone: 'info', text: '近年未見明顯的婚戀引動年份。' }] });
  const mPlain = plainFromPalace(c, fi, undefined, life);
  secs.unshift({ title: '白話重點', plain: mPlain, paras: [] });
  return { id: 'marriage', title: '姻緣報告', subtitle: '夫妻宮分析', star: mains[0]?.name ?? '夫妻', gradient: 'linear-gradient(135deg,#fccb90,#d57eeb)', sections: secs, schools: [analyzePalaceSchools(c, fi, undefined, {}, life), analyzeBaziSchools(b, undefined, life)], headline: mPlain.headline, reminders: [mPlain.good, mPlain.caution, mPlain.advice].map((s) => (s.split('。').find((x) => x.trim()) || '') + '。').filter((x) => x !== '。'), remindTitle: '姻緣重點提醒' };

}
function elOfG(dm: string, g: string) { const order = ['木', '火', '土', '金', '水']; const m: any = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' }; const i = order.indexOf(m[dm]); return ({ 比劫: order[i], 食傷: order[(i + 1) % 5], 財: order[(i + 2) % 5], 官殺: order[(i + 3) % 5], 印: order[(i + 4) % 5] } as any)[g]; }
export { palaceNameFrom, fuSentence };
