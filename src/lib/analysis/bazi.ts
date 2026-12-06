import type { BaZi } from '../bazi';
import { tenGod, tenGodOfBranch, GOD_GROUP, relationsBetween, groupOfElement } from '../bazi';
import { STEM_ELEMENT, BRANCH_ELEMENT } from '../consts';
import { DAY_MASTER, TEN_GODS, GROUP_MEANING, SHENSHA_MEANING, RELATION_MEANING } from '../../kb/bazi';
import { ditian, ditianNote, ditianMisc, qiongtong, ziping, sanming } from './classics';
import type { Section, Para } from './types';
import { baziSectionPlain, baziOverviewPlain } from '../plainSections';
import type { LifeContext } from '../life';

export function analyzeBazi(b: BaZi, focus?: { dayunGz?: string; yearGz?: string; monthGz?: string }, life?: LifeContext): Section[] {
  const dm = b.dayMaster, out: Section[] = [];
  // 日主
  out.push({ title: '日主性情', paras: [
    { label: `日主${dm}${STEM_ELEMENT[dm]}`, tone: 'info', text: DAY_MASTER[dm], cites: ditian(dm) },
    { tone: 'info', text: `原注大意：${ditianNote(dm).slice(0, 120)}…（《滴天髓》原注，解釋上列賦文）` },
  ] });
  // 格局
  const gj: Para[] = [
    { label: b.geju.name, tone: 'info', text: `${b.geju.basis}\n《子平真詮》以月令為提綱：先從月支所藏之神決定「格」，再看四柱如何「成格」或「破格」、有無「救應」。`, cites: ziping('八、論用神', 1) },
  ];
  if (b.geju.chapter) gj.push({ tone: 'info', text: `${b.geju.name}的論述見《子平真詮·${b.geju.chapter}》：`, cites: ziping(b.geju.chapter, 1) });
  out.push({ title: '月令與格局', paras: gj });
  // 強弱
  out.push({ title: '日主強弱', paras: [
    { label: b.strength.verdict, tone: 'info', text: b.strength.reasons.join('\n') + '\n（演算法：得令〔月支藏干〕45%、得地〔日支 0.4、年支 0.3、時支 0.3 的通根〕30%、得勢〔年月時干〕25%；藏干依本氣、中氣、餘氣 0.6/0.3/0.1 計，單藏干者 1。58% 以上身強、42% 以下身弱，中間為中和。）', cites: ditianMisc('衰旺', '通神論·衰旺') },
  ] });
  // 用神
  const ys: Para[] = [{ label: `取用：${b.yongshen.useGroup}`, tone: 'info', text: b.yongshen.reasons.join('\n') }];
  const qt = qiongtong(dm, b.lunarMonth, 2);
  if (qt.length) ys.push({ label: '調候（窮通寶鑑）', tone: 'info', text: `生於農曆${b.lunarMonth}月的${dm}${STEM_ELEMENT[dm]}，《窮通寶鑑》專論如下。調候法著重季節寒暖燥濕，與上方的扶抑法互相參照：兩者一致時取用更確定，不一致時以“先調候、後扶抑”或視格局而定。`, cites: qt });
  ys.push({ tone: 'info', text: '何謂喜神與忌神：', cites: [...ditianMisc('何知其人吉', '通神論·吉凶'), ...ditianMisc('何知其人凶', '通神論·吉凶')] });
  out.push({ title: '用神喜忌', paras: ys });
  // 十神
  const cnt: Record<string, number> = {};
  b.pillars.forEach((p, i) => { if (i !== 2) cnt[p.ganGod] = (cnt[p.ganGod] || 0) + 1; p.zhiGods.forEach((g, k) => (cnt[g] = (cnt[g] || 0) + (k === 0 ? 0.6 : 0.2))); });
  const top = Object.entries(cnt).sort((a, z) => z[1] - a[1]).slice(0, 4);
  out.push({ title: '十神結構', paras: top.map(([g, v]) => ({ label: `${g}（約 ${v.toFixed(1)}）`, tone: 'info', text: `${TEN_GODS[g]}\n屬「${GOD_GROUP[g]}」類：${GROUP_MEANING[GOD_GROUP[g]]}。對本命而言為${b.yongshen.favorable.includes(STEM_ELEMENT[g === '比肩' || g === '劫財' ? dm : dm]) ? '' : ''}${b.yongshen.favorable.includes(elementOfGod(dm, g)) ? '喜神' : '忌神'}。` } as Para)) });
  // 合沖
  out.push({ title: '合沖刑害', paras: b.relations.length ? b.relations.map((r) => ({ label: `${r.type}：${r.desc}`, tone: ['六沖', '相害', '相刑', '相破', '天干相沖', '自刑'].includes(r.type) ? 'bad' : 'good', text: `${r.members.join('、')}。${RELATION_MEANING[r.type]?.text ?? ''}`, cites: RELATION_MEANING[r.type]?.smth ? sanming(RELATION_MEANING[r.type].smth!, 2) : [] } as Para)) : [{ text: '四柱間無明顯合沖刑害。', tone: 'info' }] });
  // 神煞
  out.push({ title: '神煞', paras: b.shensha.map((s) => ({ label: `${s.name}（${s.pillars.join('、')}）`, tone: SHENSHA_MEANING[s.name]?.good ? 'good' : 'bad', text: `${SHENSHA_MEANING[s.name]?.text ?? ''}（查法：${s.basis}）`, cites: SHENSHA_MEANING[s.name]?.smth ? sanming(SHENSHA_MEANING[s.name].smth!, 1) : [] } as Para)).concat([{ tone: 'info', text: '《子平真詮》主張神煞只是輔助，論命仍以格局用神為主。', cites: ziping('二十一、論星辰無關格局', 1) }]) });
  // 空亡
  out.push({ title: '空亡', paras: [{ tone: 'info', text: `年柱旬空 ${b.pillars[0].xunkong}、日柱旬空 ${b.pillars[2].xunkong}。${b.pillars.filter((p) => b.pillars[2].xunkong.includes(p.zhi)).map((p) => `${p.label}${p.zhi}落日空`).join('、') || '四柱地支未落日柱空亡'}。空亡之支，吉者減吉、凶者減凶；運歲填實或沖空時，該支所代表的六親事務會被「引出」。`, cites: sanming('論空亡', 3) }] });
  // 運歲
  if (focus?.dayunGz || focus?.yearGz) {
    const rp: Para[] = [];
    for (const [lab, gz] of [['大運', focus.dayunGz], ['流年', focus.yearGz], ['流月', focus.monthGz]] as [string, string | undefined][]) {
      if (!gz) continue;
      const g = tenGod(dm, gz[0]), z = tenGodOfBranch(dm, gz[1]);
      const fav = (el: string) => b.yongshen.favorable.includes(el);
      const rel = relationsBetween([{ k: lab + '干', v: gz[0] }, ...b.pillars.map((p) => ({ k: p.label + '干', v: p.gan }))], [{ k: lab + '支', v: gz[1] }, ...b.pillars.map((p) => ({ k: p.label + '支', v: p.zhi }))]).filter((r) => r.members.some((m) => m.startsWith(lab)));
      rp.push({ label: `${lab}${gz}`, tone: fav(STEM_ELEMENT[gz[0]]) && fav(BRANCH_ELEMENT[gz[1]]) ? 'good' : !fav(STEM_ELEMENT[gz[0]]) && !fav(BRANCH_ELEMENT[gz[1]]) ? 'bad' : 'mixed',
        text: `天干${gz[0]}為${g}（${STEM_ELEMENT[gz[0]]}，${fav(STEM_ELEMENT[gz[0]]) ? '喜' : '忌'}），地支${gz[1]}本氣為${z}（${BRANCH_ELEMENT[gz[1]]}，${fav(BRANCH_ELEMENT[gz[1]]) ? '喜' : '忌'}）。` + (rel.length ? `\n與命局互動：${rel.map((r) => r.desc + '（' + r.members.join('、') + '）').join('；')}。` : '\n與命局無明顯合沖。') + `\n${TEN_GODS[g]}` });
    }
    rp.push({ tone: 'info', text: '歲運的看法：', cites: [...ditianMisc('歲運', '通神論·歲運'), ...ziping('二十五、論行運', 1)] });
    out.push({ title: '大運流年', paras: rp });
  }
  for (const s of out) s.plain ??= baziSectionPlain(s.title, b, focus, life);
  const tot: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  for (const d of b.strength.detail) tot[d.el] = (tot[d.el] || 0) + d.weight;
  out.unshift({ title: '四柱五行概覽', plain: baziOverviewPlain(b, life), paras: [
    { tone: 'info', text: `四柱：${b.pillars.map((p) => `${p.label}${p.gz}`).join('、')}；日主${dm}${STEM_ELEMENT[dm]}，${b.strength.verdict}。` },
    { tone: 'info', text: `五行力量（含地支藏干，月支加倍）：${Object.entries(tot).map(([k, v]) => `${k} ${v.toFixed(1)}`).join('、')}。喜 ${b.yongshen.favorable.join('、')}，忌 ${b.yongshen.unfavorable.join('、')}。` },
  ] });
  return out;
}
function elementOfGod(dm: string, g: string) {
  const grp = GOD_GROUP[g];
  for (const el of ['木', '火', '土', '金', '水']) if (groupOfElement(dm, el) === grp) return el;
  return '';
}
