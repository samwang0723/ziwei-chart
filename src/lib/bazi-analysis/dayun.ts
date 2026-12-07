/**
 * 大運結構：地支定十年基調，天干定主題，流年強互動定應期。
 * 「上五年看干、下五年看支」只當參考刻度（天干偏外顯急快，地支偏內在慢久），不是鐵律。
 */
import KB from '../../kb/baziAnalysis.json';
import type { BaZi, DaYun } from '../bazi';
import { tenGod, tenGodOfBranch, relationsBetween, HIDDEN, liunianList } from '../bazi';
import { STEM_ELEMENT, BRANCH_ELEMENT } from '../consts';
import type { DerivedChart } from './chart';
import { evaluateYear, type Element } from './score';

const PILLAR = ['年柱', '月柱', '日柱', '時柱'];
const PILLAR_GONG = ['長輩、根基', '父母、職場', '夫妻宮、身體', '子女、專案、居所'];
const XIANG = KB.shishenXiang as Record<string, { upper: string; lower: string }>;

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

function baseTone(dy: DaYun, bz: BaZi, ch: DerivedChart): string {
  const z = dy.gz[1];
  const gans = [{ k: '大運', v: dy.gz[0] }, ...bz.pillars.map((p) => ({ k: p.label, v: p.gan }))];
  const zhis = [{ k: '大運', v: z }, ...bz.pillars.map((p) => ({ k: p.label, v: p.zhi }))];
  const rel = relationsBetween(gans, zhis).filter((r) => r.members.includes('大運') && r.type !== '天干相克');
  const zhiRel = rel.filter((r) => !r.type.startsWith('天干'));
  const bits: string[] = [];
  if (!zhiRel.length) bits.push(`與原局地支沒有直接的沖合刑害`);
  else {
    for (const r of zhiRel) {
      const others = r.members.filter((m) => m !== '大運');
      const gong = others.map((o) => {
        const pi = PILLAR.indexOf(o);
        return pi >= 0 ? `${o}（${PILLAR_GONG[pi]}）` : o;
      }).join('、');
      bits.push(gong ? `${r.desc}，動${gong}` : r.desc);
    }
  }
  const el = BRANCH_ELEMENT[z];
  const kong = ch.kongWang.includes(z) ? `；地支落日柱空亡，勢微而非絕，${isXi(ch, el) ? '喜用力量較虛，要靠實務補強' : '忌神也比較架空，未必全程承壓'}` : '';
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

function paceOf(dy: DaYun, bz: BaZi, ch: DerivedChart): string {
  const mid = dy.startYear + 5;
  const gGod = tenGod(bz.dayMaster, dy.gz[0]);
  const zGod = tenGodOfBranch(bz.dayMaster, dy.gz[1]);
  const gEl = STEM_ELEMENT[dy.gz[0]], zEl = BRANCH_ELEMENT[dy.gz[1]];
  const gXi = isXi(ch, gEl), zXi = isXi(ch, zEl);
  const xiangG = XIANG[gGod]?.upper ?? gGod;
  const xiangZ = XIANG[zGod]?.lower ?? zGod;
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
  return `若以參考刻度（非鐵律）來看：上五年（${dy.startYear}–${mid - 1}）偏天干${gGod}主導，外顯、來得快而銳，可見「${xiangG}」；下五年（${mid}–${dy.endYear}）偏地支主氣${zGod}，內在、來得慢而久，可見「${xiangZ}」。${arc}。${body}。真正應期仍看流年與大運、原局的強互動，不是平均切在第五年。`;
}

function yingqiOf(dy: DaYun, bz: BaZi, ch: DerivedChart): string {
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
  const desc = top.map((e) => `${e.year}${e.gz}（${e.ev.關鍵標籤[0] ?? '互動'}，變動值${e.ev.變動值}）`);
  return `這步大運主題較可能在流年與大運、原局發生強互動的年份顯現：${desc.join('、')}。跟「第幾年」關係不大。`;
}

/** 與前後五年表重疊的大運（含當步與下一步），各自寫一份結構。 */
export function buildDayunStructures(bz: BaZi, ch: DerivedChart, fromYear: number, toYear: number, nowYear: number): DayunStructure[] {
  const hit = bz.dayun.filter((d) => d.endYear >= fromYear && d.startYear <= toYear);
  return hit.map((d) => ({
    gz: d.gz,
    startYear: d.startYear,
    endYear: d.endYear,
    startAge: d.startAge,
    endAge: d.endAge,
    midYear: d.startYear + 5,
    isCurrent: nowYear >= d.startYear && nowYear <= d.endYear,
    基調: baseTone(d, bz, ch),
    主題: themeOf(d, bz, ch),
    節奏參考: paceOf(d, bz, ch),
    應期: yingqiOf(d, bz, ch),
  }));
}
