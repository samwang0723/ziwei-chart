/**
 * 大運結構：地支定十年基調，天干定主題，流年強互動定應期。
 * 「上五年看干、下五年看支」只當參考刻度（天干偏外顯急快，地支偏內在慢久），不是鐵律。
 */
import KB from '../../kb/baziAnalysis.json';
import type { BaZi, DaYun } from '../bazi';
import { tenGod, tenGodOfBranch, relationsBetween, HIDDEN, liunianList } from '../bazi';
import { STEM_ELEMENT, BRANCH_ELEMENT } from '../consts';
import type { DerivedChart } from './chart';
import { evaluateYear, kongEffect, CHONG_MAP, type Element, type KongEffect } from './score';
import { isYouthAge, jobGroupOf, type LifeContext } from '../life';

const PILLAR = ['年柱', '月柱', '日柱', '時柱'];
const PILLAR_GONG = ['長輩、根基', '父母、職場', '夫妻宮、身體', '子女、專案、居所'];
const YOUTH_PILLAR_GONG = ['家庭、根基', '父母、學習環境', '情緒、作息與身體', '才藝、興趣與目標'];
const XIANG = KB.shishenXiang as Record<string, { upper: string; lower: string }>;
const YOUTH_XIANG: Record<string, { upper: string; lower: string }> = {
  正財: { upper: '讀書計畫落實、日常自律見效', lower: '好習慣與專注力逐步累積' },
  偏財: { upper: '課外興趣活躍、接觸新事物', lower: '多元學習與時間管理慢慢成形' },
  正官: { upper: '學業評比進步、受師長肯定', lower: '自我要求穩定、學習規律鞏固' },
  七殺: { upper: '課業難度提升、考試競爭壓力', lower: '長期抗壓、專注與耐力考驗' },
  正印: { upper: '師長貴人提點、讀書吸收順利', lower: '內在成長、學科基礎沉澱' },
  偏印: { upper: '特殊才藝、數理或冷門興趣', lower: '獨立思考與專長慢慢顯現' },
  食神: { upper: '創意、表達與才藝發揮', lower: '理解力熟成、學習節奏較穩' },
  傷官: { upper: '想法活躍、表現慾與提問多', lower: '專長深耕，也需留意與師長溝通分寸' },
  比肩: { upper: '新同學、同儕切磋或合作', lower: '交友圈穩固、團隊學習助力' },
  劫財: { upper: '同儕競爭、注意力容易被分散', lower: '團體互動多，宜顧好自己的讀書節奏' },
};
const SHISHEN_DY = KB.shishenDayun as Record<string, { strong: string; weak: string }>;
const YOUTH_SHISHEN_DY: Record<string, { strong: string; weak: string }> = {
  比肩: {
    strong: '身強再逢比肩，同儕間較易暗自較勁或分心，宜專注自己的學習節奏、避免盲目比較',
    weak: '身弱逢比肩是幫身，同學、社團與同儕一起切磋學習很有助力',
  },
  劫財: {
    strong: '身強再逢劫財，容易好勝心強或因玩樂分心，宜控管時間與零用錢花費',
    weak: '身弱逢劫財有同儕相伴的助力，但也要分清哪些活動該先放一邊、顧好課業',
  },
  食神: {
    strong: '身強逢食神是洩秀得用，理解力、才藝與作品表達容易被看見，利創意與學習發揮',
    weak: '身弱逢食神偏洩氣，想法多但體力與專注容易吃緊，宜先顧好作息與睡眠',
  },
  傷官: {
    strong: '身強逢傷官，思考敏銳、才藝外放，利突破瓶頸，與師長溝通時記得放軟語氣',
    weak: '身弱逢傷官洩身較多，思緒活躍但也容易坐不住或頂嘴，宜用固定複習節奏穩住',
  },
  正財: {
    strong: '身強逢正財能穩住執行，讀書計畫踏實落地，按部就班累積成績較有成',
    weak: '身弱逢正財容易被太多課業或外務牽著跑，目標要拆小、量力而為，不貪多',
  },
  偏財: {
    strong: '身強逢偏財活力足，適合多元興趣與課外探索，同時把時間管理練好',
    weak: '身弱逢偏財注意力容易分散、節奏不穩，先把核心科目顧好再加課外活動',
  },
  正官: {
    strong: '身強逢正官能承擔要求，自律度高，利學業評比、班級幹部與考試表現',
    weak: '身弱逢正官對課業規範與考試壓力感受較重，需要師長引導與充足休息來緩衝',
  },
  七殺: {
    strong: '身強逢七殺若有制（有食傷或印化），壓力能轉成學習衝勁與突破力；無制則易急躁衝動',
    weak: '身弱逢七殺又無制，課業與升學壓力容易讓人喘不過氣，宜先顧身心、找師長家人商量',
  },
  正印: {
    strong: '身強再逢正印容易想得多、動得慢，讀書別只看不練，宜配合解題與實作',
    weak: '身弱逢正印是師長與貴人庇蔭，非常利於讀書吸收、打好學科底子與考運',
  },
  偏印: {
    strong: '身強再逢偏印，思考獨特但容易鑽牛角尖，宜多和師長同學討論、把想法落地',
    weak: '身弱逢偏印在特定興趣或數理靈感上有助力，但發揮較起伏，宜穩住基本科目',
  },
};
const isYouthDayun = (dy: DaYun, bz: BaZi) => isYouthAge(bz.birthYear, Math.floor((dy.startYear + dy.endYear) / 2));
const GAN_HE: [string, string][] = [['甲', '己'], ['乙', '庚'], ['丙', '辛'], ['丁', '壬'], ['戊', '癸']];
const ganHe = (a: string, b: string) => GAN_HE.some(([x, y]) => (a === x && b === y) || (a === y && b === x));

export interface DayunStructure {
  gz: string;
  startYear: number;
  endYear: number;
  startAge: number;
  endAge: number;
  midYear: number;
  isCurrent: boolean;
  基調: string;
  主題: string;
  節奏參考: string;
  應期: string;
  /** 第 5→6 年轉折窗：流年沖日支或合大運干的標記 */
  轉折窗: string;
  /** 前後各一年的交脫期提醒 */
  交脫期: string;
  人生階段: string;
  十神讀法: string;
  /** 大運地支逢空的標籤（忌神逢空／喜神逢空，含減損數字） */
  tags: string[];
  kong?: KongEffect;
}

const isXi = (ch: DerivedChart, el: string) => ch.wuxingScore[el as Element] > 0;
const xiWord = (ch: DerivedChart, el: string) => (isXi(ch, el) ? '喜用' : ch.wuxingScore[el as Element] < 0 ? (ch.wuxingScore[el as Element] > -15 ? '輕忌' : '忌神') : '閒神');
const join = (a: string[], sep = '、') => a.filter(Boolean).join(sep);

function rootsOf(gan: string, yunZhi: string, bz: BaZi): { rooted: boolean; text: string } {
  const el = STEM_ELEMENT[gan];
  const inYun = (HIDDEN[yunZhi] ?? []).some((s) => s === gan || STEM_ELEMENT[s] === el);
  const natal: string[] = [];
  bz.pillars.forEach((p, i) => {
    if (p.gan === gan || STEM_ELEMENT[p.gan] === el) natal.push(`${PILLAR[i]}天干${p.gan}`);
    p.hidden.forEach((s) => { if (s === gan || STEM_ELEMENT[s] === el) natal.push(`${p.zhi}中${s}`); });
  });
  const uniqNatal = [...new Set(natal)];
  if (inYun && uniqNatal.length) return { rooted: true, text: `坐${yunZhi}通根，原局亦有根（${uniqNatal.slice(0, 3).join('、')}），苗不浮` };
  if (inYun) return { rooted: true, text: `坐${yunZhi}通根，這步大運的天干有地支承接` };
  if (uniqNatal.length) return { rooted: true, text: `大運地支${yunZhi}少藏此干，但原局有根（${uniqNatal.slice(0, 3).join('、')}）` };
  return { rooted: false, text: `坐${yunZhi}，原局與大運地支都少通根，天干偏虛浮，不一定能在前五年成氣候` };
}

function baseTone(dy: DaYun, bz: BaZi, ch: DerivedChart, youth = false): string {
  const z = dy.gz[1];
  const gans = [{ k: '大運', v: dy.gz[0] }, ...bz.pillars.map((p) => ({ k: p.label, v: p.gan }))];
  const zhis = [{ k: '大運', v: z }, ...bz.pillars.map((p) => ({ k: p.label, v: p.zhi }))];
  const rel = relationsBetween(gans, zhis).filter((r) => r.members.includes('大運') && r.type !== '天干相克');
  const zhiRel = rel.filter((r) => !r.type.startsWith('天干'));
  const gongMap = youth ? YOUTH_PILLAR_GONG : PILLAR_GONG;
  const bits: string[] = [];
  if (!zhiRel.length) bits.push(`與原局地支沒有直接的沖合刑害`);
  else {
    for (const r of zhiRel) {
      const others = r.members.filter((m) => m !== '大運');
      const gong = others.map((o) => {
        const pi = PILLAR.indexOf(o);
        return pi >= 0 ? `${o}（${gongMap[pi]}）` : o;
      }).join('、');
      bits.push(gong ? `${r.desc}，動${gong}` : r.desc);
    }
  }
  const el = BRANCH_ELEMENT[z];
  const ganXi = isXi(ch, STEM_ELEMENT[dy.gz[0]]);
  const kong = ch.kongWang.includes(z)
    ? `；地支落日柱空亡，勢微而非絕，${isXi(ch, el) ? '喜神逢空，地支只剩兩成半力道、同柱喜干坐空打五折且另扣踩空分，容易看得到吃不到，務必步步做實' : ganXi ? '忌支逢空（地支分打兩成半），但天干喜神坐空無根打五折且大運另扣踩空分，表面有機會、落地易虛浮' : '忌神逢空，力量被明顯架空（地支分打兩成半），未必全程承壓'}`
    : '';
  return `${z}${el}（${xiWord(ch, el)}）與原局：${join(bits, '；')}。地支是這十年的根，這些作用可貫穿整十年，不必等到後五年才看${kong}。`;
}

function themeOf(dy: DaYun, bz: BaZi, ch: DerivedChart): string {
  const gan = dy.gz[0];
  const god = tenGod(bz.dayMaster, gan);
  const el = STEM_ELEMENT[gan];
  const root = rootsOf(gan, dy.gz[1], bz);
  const tiao = ch.tiaohouGan.includes(gan) ? `，又是調候用神` : '';
  return `天干${gan}${el}為${god}（${xiWord(ch, el)}）${tiao}，${root.text}。這十年的主題偏在${god}所主之事。`;
}

function paceOf(dy: DaYun, bz: BaZi, ch: DerivedChart, youth = false): string {
  const mid = dy.startYear + 5;
  const gGod = tenGod(bz.dayMaster, dy.gz[0]);
  const zGod = tenGodOfBranch(bz.dayMaster, dy.gz[1]);
  const gEl = STEM_ELEMENT[dy.gz[0]], zEl = BRANCH_ELEMENT[dy.gz[1]];
  const gXi = isXi(ch, gEl), zXi = isXi(ch, zEl);
  const xiangTbl = youth ? YOUTH_XIANG : XIANG;
  const xiangG = xiangTbl[gGod]?.upper ?? gGod;
  const xiangZ = xiangTbl[zGod]?.lower ?? zGod;
  let arc: string;
  if (gXi && !zXi) arc = '整體走向較像先盛後衰（前半喜用較顯、後半忌神沉下去）';
  else if (!gXi && zXi) arc = '整體走向較像先苦後甘（前半忌神較顯、後半喜用比較能沉住）';
  else if (gXi && zXi) arc = '上下五年都偏喜用，不是先盛後衰或先苦後甘，而是全程較有助力，只是節奏前快後慢';
  else arc = ch.tiaohouGan.includes(dy.gz[0])
    ? `上下五年五行都偏忌，但天干${dy.gz[0]}是調候用神，不是一味受壓，而是小用為佳、過旺才忌`
    : '上下五年都偏忌，不是先盛後衰或先苦後甘，而是全程帶著壓力，只是前半較銳、後半較沉';
  const weak = ch.weak;
  const body = weak
    ? `日主${bz.strength.verdict}，上五年的外顯衝擊宜保守承接，下五年較有時間調整布局`
    : `日主${bz.strength.verdict}，上五年來得猛時較接得住，仍要看流年何時點火`;
  const lowerEvents = youth ? '升學轉學、學習環境調整、作息健康、家庭互動' : '婚姻、房產搬家、慢性健康、六親';
  return `若以參考刻度（非鐵律）來看：上五年（${dy.startYear}–${mid - 1}）偏天干${gGod}主導，外顯、來得快而銳，可見「${xiangG}」，多半是「看得到但未落實」——消息、機會、形象、社交先動；下五年（${mid}–${dy.endYear}）偏地支主氣${zGod}，內在、來得慢而久，可見「${xiangZ}」，多半是「落地事件」——${lowerEvents}，日支沖合傳統上也多應在後半。${arc}。${body}。真正應期仍看流年與大運、原局的強互動，不是平均切在第五年。`;
}

function yingqiOf(dy: DaYun, bz: BaZi, ch: DerivedChart, youth = false): string {
  const years = liunianList(dy.startYear, dy.endYear - dy.startYear + 1, bz.birthYear);
  const evs = years.map((y) => ({ year: y.year, gz: y.gz, ev: evaluateYear(dy.gz[0], dy.gz[1], y.gz[0], y.gz[1], ch) }));
  const weight = (e: typeof evs[0]) => {
    let w = e.ev.變動值;
    if (e.ev.關鍵標籤.includes('沖夫妻宮/根基動盪')) w += 20;
    if (e.ev.關鍵標籤.some((t) => t.includes('三合'))) w += 8;
    if (e.ev.關鍵標籤.some((t) => t.includes('相害'))) w += 5;
    if (e.ev.關鍵標籤.some((t) => t.includes('調候'))) w += 2;
    return w;
  };
  const ranked = evs.map((e) => ({ ...e, w: weight(e) })).sort((a, b) => b.w - a.w || a.year - b.year);
  const top = ranked.filter((e) => e.w > 0 && e.w >= ranked[0].w * 0.7).slice(0, 3);
  if (!top.length) return '這十年沒有特別強的沖害合流年，應期較散，不必把某一年當成鐵定轉折。';
  const fmtTag = (t?: string) => (youth && t === '沖夫妻宮/根基動盪' ? '沖日支／環境變動' : (t ?? '互動'));
  const desc = top.map((e) => `${e.year}${e.gz}（${fmtTag(e.ev.關鍵標籤[0])}，變動值${e.ev.變動值}）`);
  return `這步大運主題較可能在流年與大運、原局發生強互動的年份顯現：${desc.join('、')}。跟「第幾年」關係不大。`;
}

function turnWindow(dy: DaYun, bz: BaZi, ch: DerivedChart): string {
  const a = dy.startYear + 4, b = dy.startYear + 5;
  const dayZhi = bz.pillars[2].zhi;
  const hits: string[] = [];
  for (const y of [a, b]) {
    if (y > dy.endYear) continue;
    const gz = liunianList(y, 1, bz.birthYear)[0].gz;
    const bits: string[] = [];
    if (CHONG_MAP[gz[1]] === dayZhi) bits.push(`${gz[1]}${dayZhi}沖日支`);
    if (ganHe(gz[0], dy.gz[0])) bits.push(`${gz[0]}${dy.gz[0]}合大運干`);
    if (bits.length) hits.push(`${y}${gz}（${bits.join('、')}）`);
  }
  const head = `第 5→6 年（${a}–${b}）是這步大運前後半的轉折窗：流年若沖日支（${dayZhi}→${CHONG_MAP[dayZhi]}）或與大運干${dy.gz[0]}相合（${GAN_HE.find(([x, y]) => x === dy.gz[0] || y === dy.gz[0])!.filter((g) => g !== dy.gz[0])[0]}），本站會在該年標「轉折窗應期」。`;
  return hits.length ? `${head}這步大運的窗內有：${hits.join('、')}，留意主題轉換。` : `${head}這步大運窗內沒有這類流年，轉折感不會特別集中在這兩年。`;
}

function handoverOf(dy: DaYun, bz: BaZi, life?: LifeContext, youth = false): string {
  const next = bz.dayun.find((d) => d.startYear === dy.endYear + 1);
  const inW = `${dy.startYear - 1}–${dy.startYear + 1}`;
  const outW = next ? `${dy.endYear}–${dy.endYear + 2}（接${next.gz}大運）` : '';
  const jg = jobGroupOf(life?.job);
  let examples = '離職創業、大額投資、搬遷結婚';
  if (youth || dy.endAge <= 18 || jg === 'student') examples = '轉學轉系、升學抉擇、轉換學習環境';
  else if (dy.startAge >= 60 || jg === 'retire') examples = '大額資產變動、搬遷、醫療與養老安排';
  else if (jg === 'owner') examples = '重大擴張、合夥變動、大額投資、搬遷';
  else if (life?.marriage === '單身' || life?.marriage === '離婚/喪偶') examples = '離職轉職、大額投資、搬遷、重大關係承諾';
  else if (life?.marriage === '已婚') examples = '離職創業、大額投資、置產搬遷';
  return `換運前後一年是交脫期：舊運的氣未退、新運的氣未穩。入運交脫期 ${inW}${outW ? `；出運交脫期 ${outW}` : ''}，這幾年在年表上會標「交脫期」。建議：重大且不可逆的決定（${examples}）盡量延到新運的第 2–3 年再定；健康檢查可提早做；交脫期的起伏多半來自交接，不等於新運的全貌。`;
}

function lifeStageOf(dy: DaYun, bz: BaZi): string {
  const n = bz.dayun.findIndex((d) => d.startYear === dy.startYear) + 1;
  const midAge = (dy.startAge + dy.endAge) / 2;
  let stageText: string;
  if (midAge <= 15) stageText = '屬童年與求學打底期：環境、家庭與學習習慣的底色';
  else if (midAge <= 35) stageText = '屬青年探索與累積期：學業、職涯起步、感情與第一桶金';
  else if (midAge <= 55) stageText = '屬中年決勝與兌現期：前面累積的實力與人脈在這裡見分曉';
  else stageText = '屬熟齡與晚年收成期：健康、精神、傳承與家庭重心';
  return `這是第 ${n} 步大運（${dy.startAge}–${dy.endAge} 歲），${stageText}。`;
}

function shishenReading(dy: DaYun, bz: BaZi, ch: DerivedChart, youth = false): string {
  const gG = tenGod(bz.dayMaster, dy.gz[0]), zG = tenGodOfBranch(bz.dayMaster, dy.gz[1]);
  const side = ch.weak ? 'weak' : 'strong';
  const who = `日主${bz.strength.verdict}`;
  const el = (z: string) => xiWord(ch, z);
  const gEl = STEM_ELEMENT[dy.gz[0]], zEl = BRANCH_ELEMENT[dy.gz[1]];
  const soften = (t?: string) => {
    if (!t || !ch.neutral) return t ?? '';
    return t.replace(/^身強/, '中和偏強').replace(/^身弱/, '中和偏弱');
  };
  const tbl = youth ? YOUTH_SHISHEN_DY : SHISHEN_DY;
  const gT = soften(tbl[gG]?.[side]), zT = soften(tbl[zG]?.[side]);
  if (!gT) return '';
  if (gG === zG) return `${who}：天干地支都是${gG}（${gEl === zEl ? `${gEl}${el(gEl)}` : `${gEl}${el(gEl)}、${zEl}${el(zEl)}`}）。${gT}。`;
  return `${who}：天干${gG}（${gEl}${el(gEl)}）——${gT}；地支主氣${zG}（${zEl}${el(zEl)}）——${zT}。`;
}

/** 與前後五年表重疊的大運（含當步與下一步），各自寫一份結構。 */
export function buildDayunStructures(bz: BaZi, ch: DerivedChart, fromYear: number, toYear: number, nowYear: number, life?: LifeContext): DayunStructure[] {
  const hit = bz.dayun.filter((d) => d.endYear >= fromYear && d.startYear <= toYear);
  return hit.map((d) => {
    const kong = kongEffect('大運', d.gz[1], ch, false, d.gz[0]);
    const youth = isYouthDayun(d, bz);
    return {
      gz: d.gz,
      startYear: d.startYear,
      endYear: d.endYear,
      startAge: d.startAge,
      endAge: d.endAge,
      midYear: d.startYear + 5,
      isCurrent: nowYear >= d.startYear && nowYear <= d.endYear,
      基調: baseTone(d, bz, ch, youth),
      主題: themeOf(d, bz, ch),
      節奏參考: paceOf(d, bz, ch, youth),
      應期: yingqiOf(d, bz, ch, youth),
      轉折窗: turnWindow(d, bz, ch),
      交脫期: handoverOf(d, bz, life, youth),
      人生階段: lifeStageOf(d, bz),
      十神讀法: shishenReading(d, bz, ch, youth),
      tags: kong ? [kong.tag] : [],
      kong: kong ?? undefined,
    };
  });
}

/** 年卡用：交脫期、轉折窗應期、大運×流年疊加情境。不影響任何分數。 */
export interface YearExtra { tags: string[]; notes: string[]; overlay: { scene: string; text: string; key: string } }
export function yearExtra(bz: BaZi, ch: DerivedChart, year: number, gz: string, ev: ReturnType<typeof evaluateYear>): YearExtra {
  const tags: string[] = [];
  const notes: string[] = [];
  // 交脫期：每次換運的前一年、當年、後一年
  for (const d of bz.dayun) {
    const c = d.startYear;
    if (year >= c - 1 && year <= c + 1) {
      const prev = bz.dayun.find((x) => x.endYear === c - 1);
      const when = year === c - 1 ? '換運前一年' : year === c ? '換運年' : '換運後一年';
      if (!tags.includes('交脫期')) tags.push('交脫期');
      notes.push(`交脫期（${when}，${prev ? prev.gz : '小運'}→${d.gz}）：重大且不可逆的決定盡量延到新運第 2–3 年再定，健康檢查可提早做；交脫的起伏不等於新運全貌。`);
      break;
    }
  }
  // 第 5→6 年轉折窗
  const dayZhi = bz.pillars[2].zhi;
  for (const d of bz.dayun) {
    if (year !== d.startYear + 4 && year !== d.startYear + 5) continue;
    if (year > d.endYear) continue;
    const bits: string[] = [];
    if (CHONG_MAP[gz[1]] === dayZhi) bits.push('沖日支');
    if (ganHe(gz[0], d.gz[0])) bits.push('合大運干');
    if (bits.length) { tags.push(`轉折窗應期（${bits.join('、')}）`); notes.push(`第 5→6 年轉折窗：流年${gz}${bits.join('、')}，${d.gz}大運的主題在這年容易轉換、落地，仍要看整體吉凶分。`); }
  }
  // 大運三級：看地支加天干的底盤分（含空亡折扣與喜神大運踩空扣分）。正負號以進入吉凶分的值（dayunW×大運分＋踩空）判斷；
  // 「略偏忌」的門檻則換回年卡上看到的「大運分」尺度（÷dayunW，和大運卡的 −5.5、−16.8 同一把尺）：≥ 0 順運；−8（KB.dayunLevel.mildFloor）到 0 之間是平運；更低才叫偏逆運。
  // 流年看吉凶分是否在「中平」(52) 以上。只用來選疊加情境的說法與標籤，不動任何分數。
  const dyScore = KB.score.dayunW * ev.parts.dayun + ev.parts.dayunKong;
  const dyLv = dyScore >= 0 ? '順' : dyScore / KB.score.dayunW >= KB.dayunLevel.mildFloor ? '平' : '逆';
  const dyName = dyLv === '順' ? '順運' : dyLv === '平' ? '平運' : '偏逆運';
  const yr = ev.吉凶分 >= 52 ? '順' : '逆';
  const key = dyLv + yr;
  const o = (KB.overlay as unknown as Record<string, [string, string]>)[key];
  let text = o[1];
  if ((key === '逆逆' || key === '平逆') && ev.吉凶分 >= 44) text += `；不過這年吉凶分 ${ev.吉凶分} 只落在「${ev.吉凶分 >= 52 ? '中平' : '平'}」，屬偏輕的一種，不是凶`;
  // 大運天干的補充說明（只寫說明，不動分數）
  const run = bz.dayun.find((d) => year >= d.startYear && year <= d.endYear);
  if (run) {
    const g = run.gz[0], z = run.gz[1];
    if (ch.tiaohouAll.includes(g)) {
      const monthEl = BRANCH_ELEMENT[bz.pillars[1].zhi];
      const how = STEM_ELEMENT[g] === '木' && monthEl === '土' ? `${g}木疏土、調候` : `${g}${STEM_ELEMENT[g]}調候`;
      notes.push(`大運天干${g}是《窮通寶鑑》的調候用神（${how}），這十年天干有調候之用；這只是說明，不另加分，地支若木多、洩身太過仍要留意。`);
    }
    if (tenGod(bz.dayMaster, g) === '傷官' && bz.geju.name === '正官格') {
      notes.push(`大運天干${g}是傷官，原局是正官格，傷官容易損正官格${ch.kongWang.includes(z) ? `；不過大運地支${z}落日柱空亡，逢空力量減輕` : ''}。這只是說明，分數已照喜忌與空亡折扣算好，不重複扣。`);
    }
  }
  return { tags, notes, overlay: { scene: `${dyName}＋${yr}流年＝${o[0]}`, text, key } };
}
