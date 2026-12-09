/**
 * ② 宮位底盤：不隨運限變動的星曜點數（主星平均廟陷去中心化、六吉、祿存、六煞與減免、火貪、夾宮）、
 * 三方四正的底盤（對宮 ×0.5、三合 ×0.3；空宮借對宮主星後不再重複算對宮主星；夾宮只論本宮）、
 * 生年四化底盤、雙祿會照（由運限化祿或流祿引動時歸為動態）、命宮格局，以及本命飛星。
 * 第 11 版（V4）：靜態底盤依時間尺度套用 scopeW（大限 0.9、年 0.7、月 0.4、日 0.25），避免流月／流日被靜態星數主導。
 */
import type { ZChart } from '../ziwei';
import { starLocator, opposite } from '../ziwei';
import { SIHUA, LUCKY, SHA, HUA } from '../consts';
import { CFG, type CatKey } from './config';
import type { Factor, Layer, ScopeKind } from './types';
import { laiyinIndex, stemFly } from './placements';
import { saturate } from './saturate';

const B = CFG.base;
const allStars = (p: ZChart['palaces'][number]) => [...p.major, ...p.minor, ...p.adj];
const lvl = (b: string) => B.major[b] ?? 0.5;
export type BaseItem = { label: string; value: number; why: string };

/**
 * 單一宮位的星曜底盤（不含四化）：
 * - 主星取平均廟陷（雙主星不再直接加倍），雙廟旺微加 doubleMiaoBonus，再減去中性基準 majorNeutral。
 * - 空宮借對宮主星 × emptyBorrow；作為對宮／三合底盤讀取（isRing）時，不把鄰宮夾宮外洩進本宮。
 */
export function palaceBaseItems(c: ZChart, i: number, opt: { isRing?: boolean; skipMajor?: boolean } = {}): BaseItem[] {
  const P = c.palaces, p = P[i]; const out: BaseItem[] = [];
  const names = allStars(p).map((s) => s.name);
  const empty = p.major.length === 0;
  const majors = empty ? P[opposite(i)].major : p.major; const k = empty ? B.emptyBorrow : 1;
  if (!opt.skipMajor && majors.length > 0) {
    const avgBr = majors.reduce((a, s) => a + lvl(s.brightness), 0) / majors.length;
    const doubleMiao = majors.length >= 2 && majors.every((s) => s.brightness === '廟' || s.brightness === '旺');
    const rawMajor = B.majorPts * avgBr + (doubleMiao ? B.doubleMiaoBonus : 0) - B.majorNeutral;
    const v = +(rawMajor * k).toFixed(2);
    const label = `${empty ? '借對宮' : ''}${majors.map((s) => `${s.name}${s.brightness || ''}`).join('、')}`;
    if (Math.abs(v) >= 0.05) out.push({
      label, value: v,
      why: `主星${majors.map((s) => `${s.name}${s.brightness ? `（${s.brightness} ×${lvl(s.brightness)}）` : ''}`).join('、')}，平均強度 ${B.majorPts} × ${avgBr.toFixed(2)}${doubleMiao ? ` ＋ 雙星廟旺加成 ${B.doubleMiaoBonus}` : ''} − 中性基準 ${B.majorNeutral}${empty ? `，本宮無主星，借對宮主星 ×${B.emptyBorrow}` : ''}。`,
    });
  }
  const majorNames = majors.map((s) => s.name);
  const strong = names.includes('紫微') || names.includes('天府') || names.includes('祿存') || (empty && majors.some((s) => ['紫微', '天府'].includes(s.name)));
  const hasMiaoMajor = majors.some((s) => s.brightness === '廟' || s.brightness === '旺');
  const allXianMajor = majors.length > 0 && majors.every((s) => s.brightness === '陷' || s.brightness === '不');
  const hasLucky = p.minor.some((s) => LUCKY.includes(s.name));
  const hasShaPoLang = majorNames.some((n) => n === '七殺' || n === '破軍' || n === '貪狼');
  const hasYangTuo = p.minor.some((s) => s.name === '擎羊' || s.name === '陀羅');
  const hasHuoLing = p.minor.some((s) => s.name === '火星' || s.name === '鈴星');
  const huoJinClash = hasYangTuo && hasHuoLing && !hasLucky;
  const huoTan = names.includes('貪狼') && (names.includes('火星') || names.includes('鈴星'));
  const R = B.shaRelief;
  for (const s of p.minor) {
    if (LUCKY.includes(s.name) || s.name === '祿存') {
      // 六吉與祿存：和六煞對稱，有制化（落陷、同宮有煞、主星陷、同宮生年忌）與加重（廟旺無煞、成對同宮）
      const LB = CFG.good.luckyBase; const hasSha = p.minor.some((x) => SHA.includes(x.name));
      const birthJiHere = [...p.major, ...p.minor].some((x) => x.birthHua === '忌');
      const PAIRS = [['左輔', '右弼'], ['文昌', '文曲'], ['天魁', '天鉞']];
      const paired = PAIRS.some((pr) => pr.includes(s.name) && pr.every((n) => names.includes(n)));
      let D = 1; const why: string[] = [];
      if (paired && !hasSha) { D = LB.成對同宮無煞; why.push('左右、昌曲或魁鉞成對同宮且無煞，助力加重'); }
      else {
        if (['陷', '不'].includes(s.brightness)) { D = Math.min(D, LB.落陷); why.push('吉星落陷，助力減弱'); }
        if (hasSha) { D = Math.min(D, LB.同宮煞); why.push('同宮有煞星，助力被牽制'); }
        if (allXianMajor) { D = Math.min(D, LB.主星陷); why.push('同宮主星落陷，沒有底氣承接'); }
        if (allXianMajor && hasSha) D = Math.min(D, LB.煞且主星陷);
        if (birthJiHere) { D = Math.min(D, LB.同宮生年忌); why.push('同宮有生年化忌，助力打折'); }
        if (D === 1 && hasMiaoMajor && !hasSha) { D = LB.主星廟旺無煞; why.push('主星廟旺且無煞，助力加重'); }
      }
      const base0 = s.name === '祿存' ? B.luCun : B.lucky;
      out.push({ label: s.name, value: +(base0 * D).toFixed(2), why: `${s.name}為${s.name === '祿存' ? '祿星' : '六吉星'}，有助力，基本 +${base0}${D !== 1 ? ` × ${D}（${why.join('、')}）` : ''}。` });
    }
    else if (SHA.includes(s.name)) {
      const hi = ['廟', '旺'].includes(s.brightness);
      const isKongJie = s.name === '地空' || s.name === '地劫';
      const isLingShaPo = s.name === '鈴星' && (majorNames.includes('七殺') || majorNames.includes('破軍'));
      let D = 1; const why: string[] = [];
      if (huoJinClash && !isKongJie) {
        D = R.huoJinClashAmp; why.push('羊陀火鈴同宮且無六吉調和（火金相剋）');
      } else if (isLingShaPo) {
        D = R.lingShaPoAmp; why.push('鈴星遇七殺／破軍');
      } else {
        if (hi) { D = Math.min(D, R.miaoWang); why.push('煞星入廟旺'); }
        if (strong) { D = Math.min(D, hi ? R.both : R.strong); why.push('同宮有紫微、天府或祿存'); }
        if (hasMiaoMajor) { D = Math.min(D, R.majorMiao); why.push('同宮甲級主星廟旺制煞'); }
        if (hasLucky) { D = Math.min(D, R.lucky); why.push('同宮六吉星調和'); }
        if (hasMiaoMajor && (hasLucky || strong)) { D = Math.min(D, R.both); }
        if (hasShaPoLang && hasMiaoMajor && hasLucky && !isKongJie) { D = Math.min(D, R.shaPoLang); why.push('殺破狼廟旺會吉化煞為用'); }
        if (isKongJie && ['命宮', '官祿', '福德'].includes(p.name) && (hasMiaoMajor || hasLucky)) { D = Math.min(D, R.kongJieCreative); why.push('空劫落思想／事業宮且有制化，偏創意突破'); }
        if (huoTan && (s.name === '火星' || s.name === '鈴星')) { D = Math.min(D, R.huoTan); why.push('火貪、鈴貪格'); }
        if (D === 1 && allXianMajor && !hasLucky && !strong) { D = R.majorXianAmp; why.push('同宮主星落陷且無吉制煞'); }
      }
      const modeTxt = D < 1 ? ` × 制化減免 ${D}` : D > 1 ? ` × 加重 ${D}` : '';
      out.push({ label: s.name, value: +(B.sha * D).toFixed(2), why: `${s.name}為六煞，基本 ${B.sha}${modeTxt}${why.length ? `（${why.join('、')}）` : ''}。` });
    }
  }
  if (huoTan) out.push({ label: names.includes('火星') ? '火貪格' : '鈴貪格', value: B.huoTan, why: `貪狼與火星或鈴星同宮，稱火貪（鈴貪）格，主突發的機遇與爆發力，+${B.huoTan}。` });
  // 夾宮只論本宮，不外洩到對宮或三合宮
  if (!opt.isRing) {
    const nb = [P[(i + 11) % 12], P[(i + 1) % 12]].map((x) => allStars(x).map((s) => s.name));
    const pair = (a: string, b: string) => (nb[0].includes(a) && nb[1].includes(b)) || (nb[0].includes(b) && nb[1].includes(a));
    const sd = p.name; const J = B.jia;
    const jia = (lab: string, why: string) => out.push({ label: lab, value: J[lab], why: `${why}${J[lab] > 0 ? '+' : ''}${J[lab]}。` });
    if (pair('太陽', '太陰')) jia('日月夾', `太陽、太陰分居${sd}左右，日月夾，`);
    if (pair('左輔', '右弼')) jia('左右夾', `左輔、右弼分居${sd}左右，`);
    if (pair('文昌', '文曲')) jia('昌曲夾', `文昌、文曲分居${sd}左右，`);
    if (pair('天魁', '天鉞')) jia('魁鉞夾', `天魁、天鉞分居${sd}左右，`);
    const birthLuStar = SIHUA[c.yearStem]?.[0];
    const birthQuanStar = SIHUA[c.yearStem]?.[1];
    const birthKeStar = SIHUA[c.yearStem]?.[2];
    const shuangLuJia = (nb[0].includes('祿存') && nb[1].includes(birthLuStar)) || (nb[1].includes('祿存') && nb[0].includes(birthLuStar));
    if (shuangLuJia) jia('雙祿夾', `祿存與生年化祿星分居${sd}左右，雙祿夾，`);
    const sanQi = [birthLuStar, birthQuanStar, birthKeStar].filter(Boolean);
    const kqlJia = sanQi.some((a) => sanQi.some((b) => a !== b && nb[0].includes(a) && nb[1].includes(b)));
    if (kqlJia && J['科權祿夾']) jia('科權祿夾', `生年化祿、化權、化科中之二星分居${sd}左右，科權祿夾，主貴人與意外助力，`);
    if (pair('擎羊', '陀羅')) jia('羊陀夾', `擎羊、陀羅分居${sd}左右，羊陀夾，受制、進退兩難，`);
    if (pair('火星', '鈴星')) jia('火鈴夾', `火星、鈴星分居${sd}左右，火鈴夾，`);
    if (pair('地空', '地劫')) jia('空劫夾', `地空、地劫分居${sd}左右，空劫夾，`);
  }
  return out;
}

export function jiSeverityOf(star: string) { return CFG.ji.stars[star] ?? CFG.ji.defaultStar; }
/** 單獨的生年化忌（底盤）點數：依星性伸縮，夾在 birthJi.min–max。 */
export function shengNianJiPoints(star: string): number {
  const S = B.birthJi; const pts = S.base * jiSeverityOf(star).severity;
  return -Math.max(S.min, Math.min(S.max, +pts.toFixed(2)));
}

/** 一個運限宮位的完整底盤因子（本宮 ×1、對宮、三合、生年四化底盤、雙祿會照、命宮格局、本命飛星），依 kind 套用底盤時間尺度權重 scopeW。 */
export function palaceBase(c: ZChart, i: number, palName: string, cat: CatKey, layers: Layer[], kind?: ScopeKind): Factor[] {
  const bw = kind ? (B.scopeW[kind] ?? 1) : 1;
  const scaleBase = (f: Factor): Factor => {
    if (!f.base || bw === 1) return f;
    return { ...f, value: +(f.value * bw).toFixed(2), why: `${f.why}（此層級底盤權重 ×${bw}）` };
  };
  const empty = c.palaces[i].major.length === 0;
  const out: Factor[] = [];
  for (const it of palaceBaseItems(c, i)) out.push({ label: `${it.label}（底盤）`, value: it.value, why: it.why, side: '紫微', base: true });
  const ring: [number, number, string, boolean][] = [
    [opposite(i), B.ring.對宮, '對宮', empty],
    [(i + 4) % 12, B.ring.三合, '三合', false],
    [(i + 8) % 12, B.ring.三合, '三合', false],
  ];
  for (const [k, w, nm, skipMajor] of ring) {
    const items = palaceBaseItems(c, k, { isRing: true, skipMajor });
    const sum = items.reduce((a, b) => a + b.value, 0);
    if (Math.abs(sum) >= 0.5) out.push({
      label: `${nm}${c.palaces[k].name}底盤（×${w}）`, base: true, value: +(sum * w).toFixed(2),
      why: `${palName}的${nm}（${c.palaces[k].name}）底盤合計 ${sum.toFixed(1)} 點，三合派以三方四正論吉凶，${nm}宮 ×${w}${skipMajor ? '（對宮主星已借入本宮，不重複計）' : ''}。${items.map((x) => `${x.label}${x.value > 0 ? '+' : ''}${x.value}`).join('、')}`,
      side: '紫微',
    });
  }
  out.push(...sanheBase(c, i, palName, cat, layers));
  // 命宮格局疊加（鏡射雙忌 ×1.8、三忌 ×2.2）：同一命宮同時成立的吉格（或凶格）每個都乘疊加倍數
  if (cat === '總運' && palName.endsWith('命宮')) {
    const nm = (x: Factor) => x.label.replace(/（底盤）$/, '').replace(/^.*命宮(?=雙祿)/, '');
    const isPat = (x: Factor) => /夾$/.test(nm(x)) || PAT_NAMES.has(nm(x));
    for (const sign of [1, -1]) {
      const ps = out.filter((x) => isPat(x) && x.value * sign > 0);
      const m = ps.length >= 3 ? CFG.good.patternStack.三格 : ps.length >= 2 ? CFG.good.patternStack.雙格 : 1;
      if (m > 1) for (const x of ps) { x.value = +(x.value * m).toFixed(2); x.label += `（${ps.length}個${sign > 0 ? '吉' : '凶'}格疊加 ×${m}）`; x.why += `命宮同時成立 ${ps.length} 個${sign > 0 ? '吉' : '凶'}格，與雙忌、三忌同理疊加，每個 ×${m}。`; }
    }
  }
  out.push(...natalFeixing(c, i));
  return out.map(scaleBase);
}

/** 生年四化底盤、雙祿會照（由運限化祿或流祿引動時歸為動態因子）、命宮格局 */
function sanheBase(c: ZChart, i: number, palName: string, cat: CatKey, layers: Layer[]): Factor[] {
  const f: Factor[] = []; const P = c.palaces; const loc = starLocator(c);
  const sf = [i, (i + 4) % 12, (i + 8) % 12, opposite(i)];
  const natalLu = sf.some((k) => allStars(P[k]).some((s) => s.birthHua === '祿'));
  const movLuLayer = layers.filter((l) => !l.silent && l.name !== '生年').find((L) => {
    const st = SIHUA[L.stem]?.[0]; const at = st ? loc[st] : undefined; return at != null && sf.includes(at);
  });
  const natalCun = sf.some((k) => allStars(P[k]).some((s) => s.name === '祿存'));
  const movCunLayer = layers.filter((l) => !l.silent && l.stars).find((L) =>
    sf.some((k) => (L.stars?.[k] || []).some((s: any) => String(s.name).slice(1) === '祿'))
  );
  if ((natalLu || movLuLayer) && (natalCun || movCunLayer)) {
    const dyn = !!(movLuLayer || movCunLayer) && !(natalLu && natalCun);
    const triggerLayer = movLuLayer?.name ?? movCunLayer?.name;
    f.push({
      label: `${palName}雙祿會照`, value: B.shuangLu, side: '紫微',
      base: !dyn,
      ...(dyn ? { src: `shuangLu|${i}`, layer: triggerLayer } : {}),
      why: `祿存（含運限祿存）與化祿同會於三方四正，稱雙祿交流，主財祿豐厚（三合派常用格），+${B.shuangLu}${dyn ? '（由本期運限引動，計入動態吉量）' : ''}。`,
    });
  }
  // 生年四化：十年有生年層時由四化落點計分；年／月／日當作先天底盤
  if (!layers.some((l) => l.name === '生年' && !l.silent)) for (const s of P[i].major.concat(P[i].minor)) {
    const bh0 = B.birthHua; const gs = (h: string) => CFG.good.stars[h]?.[s.name] ?? 1;
    const bh = { 祿: +(bh0.祿 * gs('祿')).toFixed(2), 權: +(bh0.權 * gs('權')).toFixed(2), 科: +(bh0.科 * gs('科')).toFixed(2) };
    if (s.birthHua === '祿') f.push({ label: `生年${s.name}化祿（底盤）`, value: bh.祿, why: `原局生年化祿在此，先天有福（+${bh.祿}）。`, side: '紫微', base: true });
    if (s.birthHua === '權') f.push({ label: `生年${s.name}化權（底盤）`, value: bh.權, why: `生年化權坐本宮，先天有掌握力（+${bh.權}）。`, side: '紫微', base: true });
    if (s.birthHua === '科') f.push({ label: `生年${s.name}化科（底盤）`, value: bh.科, why: `生年化科坐本宮，先天有名聲、貴人（+${bh.科}）。`, side: '紫微', base: true });
    if (s.birthHua === '忌') {
      const pts = shengNianJiPoints(s.name); const sev = jiSeverityOf(s.name);
      f.push({
        label: `生年${s.name}化忌（底盤）`, value: pts, side: '紫微', base: true,
        why: `生年化忌坐本宮，是常駐的執念與在意，不是突發的災難。${s.name}化忌偏${sev.meaning}。算法：底盤生年忌依星性 ×${sev.severity}，扣 ${-pts} 點（介於 ${B.birthJi.min}～${B.birthJi.max}）。被大限忌或流年忌疊上或對沖時，由那一條的雙忌倍數加重。`,
        plain: `〔常駐執念〕${s.name}生年化忌坐${palName}：這是常駐的執念與在意，不是突發的災難，偏${sev.meaning}；被大限忌或流年忌疊上時再提高警覺。`,
        snip: { caution: `${s.name}生年化忌是常駐的執念與在意，不是突發災難`, tip: '被大限忌或流年忌疊上時再提高警覺' },
      });
    }
  }
  if (cat === '總運' && palName.endsWith('命宮')) {
    const inSf = (n: string) => sf.some((k) => P[k].major.some((s) => s.name === n));
    const br = (n: string) => sf.flatMap((k) => P[k].major).find((s) => s.name === n)?.brightness ?? '';
    const good = (b: string) => b === '廟' || b === '旺'; const G = B.patterns;
    f.push(...extraPatterns(c, i, sf, layers));
    if (P[i].major.some((s) => s.name === '紫微') && P[i].major.some((s) => s.name === '天府')) f.push({ label: '紫府同宮', value: G.紫府朝垣, why: `紫微天府同坐命宮，+${G.紫府朝垣}。`, side: '紫微', base: true });
    else if (inSf('紫微') && inSf('天府')) f.push({ label: '紫府朝垣', value: G.紫府朝垣, why: `紫微、天府會於命宮三方四正，三合派稱紫府朝垣，主格局穩重、有領導力，+${G.紫府朝垣}。`, side: '紫微', base: true });
    if (inSf('天府') && inSf('天相')) f.push({ label: '府相朝垣', value: G.府相朝垣, why: `天府、天相會照命宮，稱府相朝垣，主衣祿穩定，+${G.府相朝垣}。`, side: '紫微', base: true });
    if (inSf('太陽') && inSf('太陰') && good(br('太陽')) && good(br('太陰'))) f.push({ label: '日月並明', value: G.日月並明, why: `太陽、太陰皆廟旺且會照命宮，稱日月並明，主光明、得貴，+${G.日月並明}。`, side: '紫微', base: true });
    if (['天機', '太陰', '天同', '天梁'].every(inSf)) f.push({ label: '機月同梁格', value: G.機月同梁格, why: `天機、太陰、天同、天梁會於命宮三方，稱機月同梁，主宜公職、穩定任事，+${G.機月同梁格}。`, side: '紫微', base: true });
    const nbN = [P[(i + 11) % 12], P[(i + 1) % 12]].map((x) => allStars(x).map((s) => s.name));
    const kuiYueJia = (nbN[0].includes('天魁') && nbN[1].includes('天鉞')) || (nbN[0].includes('天鉞') && nbN[1].includes('天魁'));
    const inSfAny = (n: string) => sf.some((k) => [...P[k].minor, ...P[k].adj].some((s) => s.name === n));
    if (inSfAny('天魁') && inSfAny('天鉞') && !kuiYueJia) f.push({ label: '天乙拱命', value: G.天乙拱命, why: `天魁、天鉞同會命宮三方四正，稱天乙拱命，主貴人扶持、逢凶化吉，+${G.天乙拱命}。`, side: '紫微', base: true });
    const hasSamePalHuoTan = allStars(P[i]).some((s) => s.name === '貪狼') && allStars(P[i]).some((s) => s.name === '火星' || s.name === '鈴星');
    const tanMiao = P[i].major.some((s) => s.name === '貪狼' && good(s.brightness));
    const ringHuoLing = sf.slice(1).some((k) => P[k].minor.some((s) => s.name === '火星' || s.name === '鈴星'));
    if (tanMiao && !hasSamePalHuoTan && ringHuoLing && G.三方火貪) f.push({ label: '三方火貪格', value: G.三方火貪, why: `貪狼廟旺坐命宮且三方四正會照火星或鈴星，稱三方火（鈴）貪格，主突發機遇與爆發力（較同宮略緩），+${G.三方火貪}。`, side: '紫微', base: true });
    // 權祿巡逢由 extraPatterns 判斷（任一層級的化祿、化權皆算）
    if (['七殺', '破軍', '貪狼'].every(inSf)) f.push({ label: '殺破狼格', value: G.殺破狼格, why: '七殺、破軍、貪狼會於命宮三方，主變動開創，吉凶看四化與煞忌，不另加減分。', side: '紫微', base: true });
  }
  return f;
}

const HUA_SENSE: Record<string, string> = { 祿: '得利、有緣', 權: '掌握、用力', 科: '名聲、貴人', 忌: '執著、虧欠' };
/** 飛星類因子的白話一行 */
function hintOf(label: string, v: number): string {
  if (/疊宮/.test(label)) return v > 0 ? '上一層運限的核心得到助力' : '上一層運限的核心被牽動，影響放大';
  if (/離心/.test(label)) return /忌/.test(label) ? '容易漏失、守不住，事情不了了之' : '力量往外散，有而易失';
  if (/向心/.test(label)) return v > 0 ? '外來的助力收進來' : '外來的牽絆壓進來';
  if (/祿隨忌走入/.test(label)) return '好處最後歸到這裡';
  if (/隨忌走出/.test(label)) return '好處進來又轉手出去，得而復失';
  if (/來因/.test(label)) return v > 0 ? '一生重心所在，被吉化引動' : '一生重心所在，被化忌牽動';
  if (/交流/.test(label)) return v > 0 ? '雙向互惠' : '彼此牽絆、互相虧欠';
  if (/化忌沖/.test(label)) return '這一塊容易受衝擊，節奏被打亂';
  if (/化忌/.test(label)) return '這一塊讓你在意、操心，也容易有虧欠感';
  return '這一塊容易有好處、有緣分';
}
export function fxDecorate(f: Factor, cap: number): Factor {
  const tag = /疊宮/.test(f.label) ? '河洛' : /來因/.test(f.label) ? '欽天' : '飛星';
  return { ...f, plain: f.plain ?? `〔${tag}〕${f.label.replace(/（[^）]*）$/, '')}：${hintOf(f.label, f.value)}。`, why: /算法：/.test(f.why) ? f.why : `${f.why}算法：多派修正項，同一宮合計以 ±${cap} 點軟上限飽和。` };
}

/** 本命底盤的飛星項：自化、命宮與本宮的宮干飛化、祿忌交流、來因宮（每宮合計飽和於 saturation.feixing）。 */
export function natalFeixing(c: ZChart, i: number): Factor[] {
  const P = c.palaces, p = P[i], soul = c.soulIndex, out: Factor[] = []; const FX = CFG.feixing;
  const opp = P[opposite(i)];
  const add = (label: string, value: number, why: string) => { if (value) out.push({ label, value, why, side: '紫微', base: true }); };
  for (const s of [...p.major, ...p.minor]) {
    for (const h of s.selfHua) add(`原局${p.name}${s.name}自化${h}（離心）`, FX.selfOut[h] ?? 0, `飛星派：本宮宮干${p.stem}使同宮${s.name}化${h}，稱離心自化（↓），${h === '忌' ? '主漏失、守不住、事情容易不了了之' : `${HUA_SENSE[h]}的力量往外散，有而易失`}，${FX.selfOut[h]} 點。`);
    for (const h of s.inHua ?? []) add(`原局${p.name}${s.name}向心化${h}（對宮飛入）`, FX.selfIn[h] ?? 0, `飛星派：對宮（${opp.name}，宮干${opp.stem}）使本宮${s.name}化${h}，稱向心自化（↑），${h === '忌' ? '外來的牽絆壓進來' : `外來的${HUA_SENSE[h]}收進本宮`}，${FX.selfIn[h] > 0 ? '+' : ''}${FX.selfIn[h]} 點。`);
  }
  const ming = P[soul];
  if (i !== soul) {
    const mf = stemFly(c, ming.stem);
    const lu = mf.find((x) => x.hua === '祿'), ji = mf.find((x) => x.hua === '忌');
    if (lu?.at === i) add(`本命命宮干${ming.stem}化祿入原局${p.name}`, FX.mingFly.luIn, `飛星派：命宮宮干${ming.stem}使${lu.star}化祿飛入${p.name}，主自己看重、願意經營這一宮，緣分好，+${FX.mingFly.luIn} 點。`);
    if (ji?.at === i) add(`本命命宮干${ming.stem}化忌入原局${p.name}`, FX.mingFly.jiIn, `飛星派：命宮宮干${ming.stem}使${ji.star}化忌飛入${p.name}，主執著、在意、投入，也容易在這裡有虧欠感，${FX.mingFly.jiIn} 點。`);
    if (ji && ji.at === opposite(i)) add(`本命命宮干${ming.stem}化忌沖原局${p.name}`, FX.mingFly.jiChong, `飛星派：命宮宮干${ming.stem}使${ji.star}化忌入${P[ji.at].name}，正沖${p.name}，主這一宮易受自己的情緒與做法衝擊，${FX.mingFly.jiChong} 點。`);
    const pf = stemFly(c, p.stem);
    const plu = pf.find((x) => x.hua === '祿'), pji = pf.find((x) => x.hua === '忌');
    if (plu?.at === soul) add(`原局${p.name}干${p.stem}化祿入本命命宮`, FX.toMing.luIn, `飛星派：${p.name}宮干${p.stem}使${plu.star}化祿飛入命宮，這一宮的人事物對自己有利，+${FX.toMing.luIn} 點。`);
    if (pji?.at === soul) add(`原局${p.name}干${p.stem}化忌入本命命宮`, FX.toMing.jiIn, `飛星派：${p.name}宮干${p.stem}使${pji.star}化忌飛入命宮，這一宮的事會回頭讓自己操心，${FX.toMing.jiIn} 點。`);
    if (pji && pji.at === opposite(soul)) add(`原局${p.name}干${p.stem}化忌沖本命命宮`, FX.toMing.jiChong, `飛星派：${p.name}宮干${p.stem}使${pji.star}化忌入遷移、沖命宮，這一宮的事對自己衝擊較大，${FX.toMing.jiChong} 點。`);
    if (lu?.at === i && plu?.at === soul) add(`本命命宮與原局${p.name}祿祿交流`, FX.exchange.luLu, `飛星派：命宮化祿入${p.name}、${p.name}化祿回命，祿祿交流，雙向互惠，+${FX.exchange.luLu} 點。`);
    if (ji?.at === i && pji?.at === soul) add(`本命命宮與原局${p.name}忌忌交流`, FX.exchange.jiJi, `飛星派：命宮化忌入${p.name}、${p.name}化忌回命，忌忌交流，彼此牽絆、互相虧欠，${FX.exchange.jiJi} 點。`);
  } else {
    const ji = stemFly(c, ming.stem).find((x) => x.hua === '忌');
    if (ji && ji.at === opposite(soul)) add(`本命命宮干${ming.stem}化忌入遷移、回沖命宮`, FX.mingFly.jiChong, `飛星派：命宮宮干${ming.stem}使${ji.star}化忌入遷移、回沖命宮，主奔波、心不定，${FX.mingFly.jiChong} 點。`);
  }
  if (i === laiyinIndex(c)) add(`來因宮在原局${p.name}`, FX.laiyin.base, `欽天四化：${p.name}宮干${p.stem}與生年天干相同，是來因宮，代表這一生的重心與緣起，+${FX.laiyin.base} 點。`);
  return saturate(out.map((f) => fxDecorate(f, CFG.saturation.feixing)), CFG.saturation.feixing, '飛星類修正');
}

const PAT_NAMES = new Set(['紫府朝垣', '紫府同宮', '府相朝垣', '日月並明', '機月同梁格', '天乙拱命', '三方火貪格', '權祿巡逢格', '權祿巡逢', '雙祿會照',
  '英星入廟', '七殺朝斗', '擎羊入廟', '文星拱命', '祿馬交馳', '三奇嘉會', '科權祿夾(運限)', '甲第登科', '科名會祿', '鈴陀', '命裡逢空', '祿逢衝破', '火貪格', '鈴貪格']);
/** 補齊的吉格、凶格：每個都獨立成項（四化含生年、大限、流年各層），不互相合併 */
function extraPatterns(c: ZChart, M: number, sf: number[], layers: Layer[]): Factor[] {
  const P = c.palaces; const loc = starLocator(c); const out: Factor[] = []; const V = { 新吉格: CFG.good.patterns.新吉格, 新凶格: CFG.good.patterns.新凶格 };
  const BR = (i: number) => P[i].branch; const opp = opposite(M); const nb = [(M + 11) % 12, (M + 1) % 12];
  const majors = (i: number) => P[i].major.map((s) => s.name);
  const has = (i: number, n: string) => [...P[i].major, ...P[i].minor].some((s) => s.name === n);
  const inSf = (n: string) => loc[n] != null && sf.includes(loc[n]);
  const Ls = [...layers.filter((l) => l.name !== '生年'), { name: '生年', stem: c.yearStem } as Layer];
  const hua = Ls.flatMap((L) => (SIHUA[L.stem] ?? []).map((star, k) => ({ layer: L.name, hua: HUA[k], star, at: loc[star] ?? -1 })));
  const huaIn = (idx: number[], h: string, lay?: string[]) => hua.filter((x) => idx.includes(x.at) && x.hua === h && (!lay || lay.includes(x.layer)));
  const add = (label: string, ok: boolean, why: string, v = V.新吉格) => { if (ok) out.push({ label, value: v, why: `${why}，${v > 0 ? '+' : ''}${v}。`, side: '紫微', base: true }); };
  const lu = huaIn(sf, '祿'), quan = huaIn(sf, '權'), ke = huaIn(sf, '科'), keM = huaIn([M], '科');
  add('英星入廟', majors(M).includes('破軍') && ['子', '午'].includes(BR(M)), '破軍坐子午入廟，英星入廟');
  add('七殺朝斗', majors(M).includes('七殺') && ['寅', '申', '子', '午'].includes(BR(M)), '七殺坐寅申子午，七殺朝斗');
  add('擎羊入廟', has(M, '擎羊') && ['辰', '戌', '丑', '未'].includes(BR(M)), '擎羊坐四墓入廟');
  add('文星拱命', inSf('文昌') && inSf('文曲'), '文昌、文曲會命宮三方四正');
  add('祿馬交馳', inSf('天馬') && lu.length > 0, '天馬與化祿同會三方四正');
  add('權祿巡逢', lu.length > 0 && quan.length > 0, '化祿、化權（不分層）同會三方四正');
  add('三奇嘉會', lu.length > 0 && quan.length > 0 && ke.length > 0, '祿權科三奇同會三方四正');
  add('甲第登科', keM.length > 0 && quan.length > 0, '化科坐命、化權會照');
  add('科名會祿', keM.length > 0 && lu.length > 0, '化科坐命、化祿會照');
  add('鈴陀', inSf('鈴星') && inSf('陀羅') && (has(M, '鈴星') || has(M, '陀羅')), '鈴星、陀羅同會命宮三方四正，其一坐命，火金相煉，歷練中成格');
  // 科權祿夾：含大限四化；只有生年四化即成立者，已由原本夾宮規則計分，不重複
  const yt = (has(nb[0], '擎羊') && has(nb[1], '陀羅')) || (has(nb[0], '陀羅') && has(nb[1], '擎羊'));
  const jh = nb.map((k) => hua.filter((x) => x.at === k && x.hua !== '忌' && ['生年', '大限'].includes(x.layer)));
  const ok = (a: typeof jh[0], b: typeof jh[0]) => a.some((x) => b.some((y) => x.hua !== y.hua));
  const birthOnly = ok(jh[0].filter((x) => x.layer === '生年'), jh[1].filter((x) => x.layer === '生年'));
  add('科權祿夾(運限)', ok(jh[0], jh[1]) && !yt && !birthOnly, '命宮左右各有生年或大限祿權科，科權祿夾', B.jia['科權祿夾']);
  add('命裡逢空', has(M, '地空') || has(M, '地劫'), '地空／地劫坐命，命裡逢空', V.新凶格);
  const luInM = has(M, '祿存') || huaIn([M], '祿', ['生年']).length > 0;
  const brk = [M, opp].some((k) => has(k, '地空') || has(k, '地劫') || huaIn([k], '忌', ['生年']).length > 0);
  add('祿逢衝破', luInM && brk, '命宮祿存或生年化祿，命遷見空劫或生年忌，祿逢衝破', V.新凶格);
  return out;
}
