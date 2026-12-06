import { baziSchoolPlain, baziCompareHint } from '../plainSections';
import type { BaZi } from '../bazi';
import { tenGod, tenGodOfBranch, GOD_GROUP, relationsBetween, elementOfGroup } from '../bazi';
import { STEM_ELEMENT as SE, BRANCH_ELEMENT } from '../consts';
import { TEN_GODS } from '../../kb/bazi';
import { ziping, yuanhai, shenfeng, ditian, ditianRen, ditianMisc, qiongtong, tiaohouOf, sanming, yuzhao } from '../analysis/classics';
import type { Para, Section } from '../analysis/types';
import type { SchoolBlock, SchoolBundle } from './types';
import { cmpTitle } from './types';
import { plainFromBazi } from '../plain';
import type { LifeContext } from '../life';

export type YunFocus = { dayunGz?: string; yearGz?: string; monthGz?: string; dayGz?: string; labels?: Record<string, string> };

const favEl = (b: BaZi, el: string) => b.yongshen.favorable.includes(el);
const elOf = (ganOrZhi: string) => SE[ganOrZhi] || BRANCH_ELEMENT[ganOrZhi] || '';
const toneByFav = (b: BaZi, gz?: string): 'good' | 'bad' | 'mixed' | 'info' => {
  if (!gz) return 'info';
  const a = favEl(b, SE[gz[0]]), c = favEl(b, BRANCH_ELEMENT[gz[1]]);
  return a && c ? 'good' : !a && !c ? 'bad' : 'mixed';
};

function xiangshen(b: BaZi): { name: string; el: string; why: string } {
  const ge = b.geju.name;
  const weak = b.strength.verdict.includes('弱');
  if (ge.includes('官') && !ge.includes('殺') && !ge.includes('伤')) {
    if (weak) return { name: '印', el: elementOfGroup(b.dayMaster, '印'), why: '正官格而日主偏弱，取印為相神：印化官生身，成官印相生之勢。' };
    return { name: '財', el: elementOfGroup(b.dayMaster, '財'), why: '正官格而日主不弱，取財為相神，財生官、官護財。' };
  }
  if (ge.includes('殺') || ge.includes('七殺')) {
    if (weak) return { name: '印', el: elementOfGroup(b.dayMaster, '印'), why: '殺格身弱，取印化殺生身為相神。' };
    return { name: '食傷', el: elementOfGroup(b.dayMaster, '食傷'), why: '殺格身旺，取食傷制殺為相神。' };
  }
  if (ge.includes('財')) return { name: weak ? '印' : '食傷', el: elementOfGroup(b.dayMaster, weak ? '印' : '食傷'), why: weak ? '財格身弱，先要印比幫身，才能任財。' : '財格身旺，取食傷生財為相神。' };
  if (ge.includes('食') || ge.includes('傷')) return { name: '財', el: elementOfGroup(b.dayMaster, '財'), why: '食傷格以財為相神，食傷生財、洩秀有歸。' };
  if (ge.includes('印')) return { name: weak ? '比劫' : '官殺', el: elementOfGroup(b.dayMaster, weak ? '比劫' : '官殺'), why: weak ? '印格身弱，比劫幫身護印。' : '印格身旺，取官殺生印為相。' };
  return { name: b.yongshen.useGroup, el: elementOfGroup(b.dayMaster, b.yongshen.useGroup), why: '以月令格局參照相神常見搭配。' };
}

function gejuChengBai(b: BaZi): { ok: boolean; text: string } {
  const gods = new Set(b.pillars.flatMap((p, i) => i === 2 ? p.zhiGods : [p.ganGod, ...p.zhiGods]));
  const has = (g: string) => [...gods].some((x) => x.includes(g));
  if (b.geju.name.includes('正官')) {
    if (has('傷官') && !has('印')) return { ok: false, text: '官格見傷官而無印通關，經典所謂傷官見官，為破格之象；需印制傷、化官，才有救應。' };
    if (has('印')) return { ok: true, text: '官格有印，官印相生，格局有成；若行傷官運而無印護，仍需小心破格。' };
  }
  return { ok: true, text: `${b.geju.name}：${b.geju.basis}` };
}

function periodLines(b: BaZi, focus?: YunFocus, prefer: 'geju' | 'fuyi' | 'tiao' | 'mang' = 'fuyi', tiaoYong: string[] = []): Para[] {
  const out: Para[] = [];
  for (const [lab, gz] of [['大運', focus?.dayunGz], ['流年', focus?.yearGz], ['流月', focus?.monthGz], ['流日', focus?.dayGz]] as [string, string | undefined][]) {
    if (!gz) continue;
    const g = tenGod(b.dayMaster, gz[0]), z = tenGodOfBranch(b.dayMaster, gz[1]);
    let text = `天干${gz[0]}為${g}（${SE[gz[0]]}），地支${gz[1]}本氣${z}（${BRANCH_ELEMENT[gz[1]]}）。`;
    if (prefer === 'fuyi') text += `扶抑看法：干為${favEl(b, SE[gz[0]]) ? '喜' : '忌'}、支為${favEl(b, BRANCH_ELEMENT[gz[1]]) ? '喜' : '忌'}。${TEN_GODS[g]}`;
    if (prefer === 'tiao') {
      const hit = tiaoYong.includes(gz[0]) || tiaoYong.some((s) => SE[s] === SE[gz[0]]) || tiaoYong.some((s) => SE[s] === BRANCH_ELEMENT[gz[1]]);
      text += `調候看法：本期${hit ? '引出或接近調候用神' : '並非調候所專取之神'}（調候用神為${tiaoYong.join('、') || '見原文'}）。`;
    }
    if (prefer === 'geju') {
      const x = xiangshen(b);
      const help = GOD_GROUP[g] === x.name || SE[gz[0]] === x.el || BRANCH_ELEMENT[gz[1]] === x.el;
      text += `格局看法：相神為${x.name}（${x.el}），本期${help ? '有助相神／成格' : '未必生助相神，需防破格'}。`;
    }
    if (prefer === 'mang') text += `盲派看法：看此步干支對原局做了什麼功——合、克、沖、洩，而不是先問旺衰平衡。`;
    const rel = relationsBetween(
      [{ k: lab, v: gz[0] }, ...b.pillars.map((p) => ({ k: p.label, v: p.gan }))],
      [{ k: lab, v: gz[1] }, ...b.pillars.map((p) => ({ k: p.label, v: p.zhi }))],
    ).filter((r) => r.members.includes(lab));
    if (rel.length) text += `\n與命局：${rel.map((r) => `${r.desc}（${r.members.join('、')}）`).join('；')}。`;
    out.push({ label: `${lab}${gz}`, tone: toneByFav(b, gz), text });
  }
  return out;
}

function zipingSchool(b: BaZi, focus?: YunFocus): SchoolBlock {
  const x = xiangshen(b);
  const cb = gejuChengBai(b);
  const paras: Para[] = [
    { label: b.geju.name, tone: cb.ok ? 'good' : 'bad', text: `${cb.text}\n${x.why}相神取『${x.name}』（${x.el}）。`, cites: [...ziping('八、論用神', 1), ...yuanhai('正官論', 1)] },
    { tone: 'info', text: '子平以月令為提綱，先定格、再看相神與成敗救應，不先從分數上論身強身弱。', cites: [...ziping('論用神', 1), ...yuanhai('論月令', 1), ...yuanhai('論日為主', 1)] },
  ];
  paras.push(...periodLines(b, focus, 'geju'));
  if (focus?.dayunGz || focus?.yearGz) paras.push({ tone: 'info', text: '大運、歲君如何看：', cites: [...yuanhai('論大運', 1), ...yuanhai('論太歲吉凶', 1)] });
  return { id: 'ziping', name: '子平格局派', method: '以月令取格，再取相神，看成敗救應（《子平真詮》《淵海子平》）。', verdict: `${b.geju.name}，相神『${x.name}』（${x.el}）。${cb.ok ? '格局有成之象。' : '有破格之憂，需尋救應。'}`, tone: cb.ok ? 'good' : 'bad', sections: [{ title: '子平格局派', paras }] };
}

function fuyiSchool(b: BaZi, focus?: YunFocus): SchoolBlock {
  const paras: Para[] = [
    { label: b.strength.verdict, tone: 'info', text: b.strength.reasons.join('\n') + `\n取用：${b.yongshen.useGroup}。喜 ${b.yongshen.favorable.join('、')}，忌 ${b.yongshen.unfavorable.join('、')}。`, cites: [...ditianMisc('衰旺', '通神論·衰旺'), ...ditianRen('衰旺'), ...ditianRen('體用')] },
    { tone: 'info', text: b.yongshen.reasons.join('\n'), cites: [...ditian(b.dayMaster), ...ditianRen('通關'), ...shenfeng('病藥說', 1)] },
  ];
  paras.push(...periodLines(b, focus, 'fuyi'));
  if (focus?.dayunGz) paras.push({ tone: 'info', text: '歲運戰衝與喜忌：', cites: [...ditianMisc('歲運', '通神論·歲運'), ...ditianRen('歲運')] });
  return { id: 'fuyi', name: '旺衰扶抑派', method: '先秤日主旺衰，再取扶抑用神，必要時以通關為用（《滴天髓》任鐵樵注、《神峰通考》病藥）。', verdict: `日主${b.strength.verdict}，扶抑用神為${b.yongshen.favorable.join('、')}（${b.yongshen.useGroup}），忌 ${b.yongshen.unfavorable.join('、')}。`, tone: 'info', sections: [{ title: '旺衰扶抑派', paras }] };
}

function tiaohouSchool(b: BaZi, focus?: YunFocus): SchoolBlock {
  const th = tiaohouOf(b.dayMaster, b.lunarMonth);
  const yong = th?.yong || [];
  const yongEl = [...new Set(yong.map((s) => SE[s]))];
  const paras: Para[] = [
    { label: `調候用神 ${yong.join('、') || '見原文'}`, tone: 'info', text: `日主${b.dayMaster}${SE[b.dayMaster]}生於農曆${b.lunarMonth}月，調候不先問身強身弱，而問這個季節缺什麼、多餘什麼。撮要用神：${yong.join('、') || '（未能自動抽出，請參原文）'}（${yongEl.join('、')}）。`, cites: th?.text ? [{ book: '窮通寶鑑', chapter: `論${b.dayMaster}${SE[b.dayMaster]}`, text: th.text, mine: `你是${b.dayMaster}日主、生在農曆${b.lunarMonth}月，這是專為這個組合寫的調候重點。` }] : qiongtong(b.dayMaster, b.lunarMonth, 1) },
  ];
  const qt = qiongtong(b.dayMaster, b.lunarMonth, 2);
  if (qt.length) paras.push({ tone: 'info', text: '《窮通寶鑑》本月專論如下。', cites: qt });
  paras.push(...periodLines(b, focus, 'tiao', yong));
  const vs = b.yongshen.favorable.slice().sort().join('') !== yongEl.slice().sort().join('');
  if (vs) paras.push({ tone: 'mixed', text: `請注意：調候用神（${yongEl.join('、') || '—'}）與扶抑用神（${b.yongshen.favorable.join('、')}）並不一致，這是兩派方法不同，不是其中一派算錯。` });
  return { id: 'tiao', name: '調候派', method: '依日干與生月取調候用神，先顧寒暖燥濕（《窮通寶鑑》）。', verdict: yong.length ? `調候用神為${yong.join('、')}（${yongEl.join('、')}）。` : '請直接參《窮通寶鑑》本月條文。', tone: 'info', sections: [{ title: '調候派', paras }] };
}

function mangSchool(b: BaZi, focus?: YunFocus): SchoolBlock {
  const month = b.pillars[1];
  const host = `月令${month.gz}當令，${month.ganGod}（${SE[month.gan]}）為這一季的『主』`;
  const guest = `日主${b.dayMaster}為『賓』，看賓能否受主之作用、或反過來對主做功`;
  const rel = b.relations.slice(0, 8);
  const work = rel.length ? rel.map((r) => `${r.desc}（${r.members.join('、')}）`).join('；') : '四柱之間合沖刑害不顯，做功主要看月令對日主的生剋';
  const paras: Para[] = [
    { label: '賓主與體用', tone: 'info', text: `${host}；${guest}。體是日主自己，用是對日主或對當令之神實際發生作用（生、剋、合、沖、洩）的那一層力量。這與扶抑派『先秤平衡再取用神』不同：盲派先問『誰在做功、功做成了沒有』。\n（以上為盲派口傳與段建業等當代著述的大意轉述，非原文。）` },
    { label: '原局做功', tone: 'info', text: `看得到的作用：${work}。月令${month.zhi}對日支、日干的生剋，是先天最穩定的一層做功。` },
  ];
  paras.push(...periodLines(b, focus, 'mang'));
  if (focus?.dayunGz || focus?.yearGz) {
    paras.push({ tone: 'info', text: '歲運為賓、原局為主：運歲合住或沖動原局某一神，就是把那一層做功『啟動』或『打斷』。吉兇要看被啟動的是原局喜的功還是忌的功，而不是只看運幹本身旺不旺。\n（大意轉述，非原文。）' });
  }
  paras.push({ tone: 'info', text: '象法／宿命的層面：納音、神煞、宮位象只作輔助，用來描述『像什麼事』，仍要回到做功是否完成。本站不以條文式宿命斷語取代做功分析。' });
  return { id: 'mang', name: '盲派', method: '以做功、賓主、體用為主，不以旺衰分數定吉兇（段建業等盲派命理，大意轉述）。', verdict: `${host}。先看做功，再談平衡。`, tone: 'info', sections: [{ title: '盲派', paras }] };
}

function sanmingSchool(b: BaZi, focus?: YunFocus): SchoolBlock {
  const nayin = b.pillars.map((p) => `${p.label}${p.nayin}`).join('、');
  const paras: Para[] = [
    { label: '納音', tone: 'info', text: `四柱納音：${nayin}。納音論氣象與喜忌，需與正五行參看，不宜單獨定終身。`, cites: sanming('論納音', 2) },
    { label: '神煞', tone: 'info', text: b.shensha.length ? b.shensha.map((s) => `${s.name}在${s.pillars.join('、')}（${s.basis}）`).join('；') + '。' : '未見本站所載的主要神煞。', cites: sanming('論天乙貴人', 1) },
    { label: '空亡', tone: 'info', text: `年柱旬空${b.pillars[0].xunkong}，日柱旬空${b.pillars[2].xunkong}。`, cites: sanming('論空亡', 2) },
  ];
  if (focus?.yearGz) paras.push({ label: `流年納音`, tone: 'info', text: `流年${focus.yearGz}可再看其納音與原局年柱納音的生剋，作為輔助，不以納音蓋過十神與格局。` });
  return { id: 'sanming', name: '三命通會（神煞納音）', method: '以神煞、納音、空亡為輔證（《三命通會》，參《玉照定真經》）。', verdict: `納音${b.pillars[0].nayin}年、${b.pillars[2].nayin}日；神煞 ${b.shensha.slice(0, 3).map((s) => s.name).join('、') || '少見'}。`, tone: 'info', sections: [{ title: '三命通會（神煞納音）', paras }] };
}

export function tiaohouYongshen(b: BaZi) { return tiaohouOf(b.dayMaster, b.lunarMonth); }

export function analyzeBaziSchools(b: BaZi, focus?: YunFocus, life?: LifeContext): SchoolBundle {
  const schools = [zipingSchool(b, focus), fuyiSchool(b, focus), tiaohouSchool(b, focus), mangSchool(b, focus), sanmingSchool(b, focus)];
  const th = tiaohouOf(b.dayMaster, b.lunarMonth);
  const tEl = [...new Set((th?.yong || []).map((s) => SE[s]))];
  const fEl = b.yongshen.favorable;
  const same = tEl.filter((e) => fEl.includes(e));
  const onlyT = tEl.filter((e) => !fEl.includes(e));
  const onlyF = fEl.filter((e) => !tEl.includes(e));
  { const cb0 = gejuChengBai(b), x0 = xiangshen(b); for (const s of schools) s.plain = baziSchoolPlain(s.id, b, { ok: cb0.ok, xiang: x0, tiaoYong: tEl }); }
  const paras: Para[] = [
    { tone: 'info', text: `五派同看這張${b.dayMaster}${SE[b.dayMaster]}日、月令${b.pillars[1].gz}的盤，但提問不同：子平問『格成了沒有』、扶抑問『身弱要不要幫』、調候問『這個季節缺什麼』、盲派問『誰在做功』、三命則以神煞納音作輔證。` },
  ];
  if (onlyT.length || onlyF.length) {
    paras.push({ label: '用神不同', tone: 'mixed', text: `扶抑用神為${fEl.join('、')}，調候用神為${tEl.join('、') || '（見原文）'}。共同點：${same.join('、') || '幾乎沒有重疊'}。調候多出來的是${onlyT.join('、') || '無'}，扶抑多出來的是${onlyF.join('、') || '無'}。例如食傷之五行，扶抑在身弱時常列為忌神，調候卻可能用來疏土、調候寒暖——兩派結論可以相反，應並陳，不必強行合一。` });
  } else if (tEl.length) {
    paras.push({ label: '用神相近', tone: 'good', text: `這一局調候與扶抑取出的五行較接近（${fEl.join('、')}），結論比較容易統一，但仍要看運歲是否同時符合『成格』與『做功』。` });
  }
  const x = xiangshen(b);
  paras.push({ tone: 'info', text: `子平相神取『${x.name}』（${x.el}），與扶抑用神（${fEl.join('、')}）${fEl.includes(x.el) ? '方向一致' : '並不完全相同'}。盲派不先給用神清單，而是指出月令${b.pillars[1].ganGod}當令對日主做的功。` });
  if (focus?.dayunGz || focus?.yearGz) {
    const bits: string[] = [];
    for (const [lab, gz] of [['大運', focus.dayunGz], ['流年', focus.yearGz]] as [string, string | undefined][]) {
      if (!gz) continue;
      const tf = tEl.includes(SE[gz[0]]) || tEl.includes(BRANCH_ELEMENT[gz[1]]);
      const ff = favEl(b, SE[gz[0]]) || favEl(b, BRANCH_ELEMENT[gz[1]]);
      bits.push(`${lab}${gz}：扶抑視為${ff ? '偏喜或有喜' : '偏忌'}，調候視為${tf ? '接近用神' : '非調候之神'}${tf !== ff ? '——兩派在這一步運的吉兇判斷可能分歧' : ''}。`);
    }
    paras.push({ label: '運歲吉兇', tone: 'mixed', text: bits.join('') });
  }
  return { intro: { title: '日主與四柱', paras: [{ tone: 'info', text: `日主${b.dayMaster}${SE[b.dayMaster]}，${b.strength.verdict}。四柱 ${b.pillars.map((p) => p.gz).join('、')}。` }] }, schools, compare: { title: cmpTitle, paras, plain: baziCompareHint(b, same, onlyT, life) }, plain: plainFromBazi(b, focus, life) };
}
