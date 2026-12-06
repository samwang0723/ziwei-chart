/**
 * 多派綜合命書（只看紫微）：三合為底，加入欽天四化、飛星、河洛的讀法。
 * 結構：結論先行 → 一、格局總論（分派）→ 二、六大面向（特質、盲點、建議）→ 三、關鍵轉折點表
 * → 四、前八大限逐年 → 一句話 → 娛樂聲明。全部由規則與模板產生。
 */
import type { ZChart, ZPalace } from './ziwei';
import { horoscope, opposite, palaceIndexFrom, palaceNameFrom, sanfang } from './ziwei';
import type { BaZi } from './bazi';
import { SIHUA, HUA, LUCKY, SHA } from './consts';
import { STARS } from '../kb/stars';
import { FLY_MEANING } from '../kb/palaces';
import { JI_STAR_FLAVOR } from '../kb/sihuaJi';
import { detectPatterns } from '../kb/patterns';
import { fortune, ziweiDecades, palaceBaseItems, MAIN_CATS, type CatKey } from './fortune';
import { laiyinIndex, stemFly } from './feixing';

export interface MDocYear { year: number; age: number; text: string; key?: boolean; score: number; }
export interface MDocDecade { no: number; gz: string; range: string; title: string; summary: string; score: number; years: MDocYear[]; /** 高承重／高波動 */ load?: string; }
export interface MDocTurn { range: string; dalim: string; nature: string; stars: number; text: string; }
export interface MDoc {
  lead: string[];
  schools: { title: string; items: { label: string; text: string }[] }[];
  aspects: { title: string; trait: string; blind: string; advice: string }[];
  turns: MDocTurn[];
  decades: MDocDecade[];
  closing: string;
  disclaimer: string;
}

const NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
const pick = <T,>(arr: T[], seed: number): T => arr[Math.abs(seed) % arr.length];
const allStars = (p: ZPalace) => [...p.major, ...p.minor];
const pIdx = (c: ZChart, name: string) => palaceIndexFrom(c.soulIndex, name);
const good = (b: string) => b === '廟' || b === '旺';
const starTxt = (p: ZPalace) => p.major.map((s) => `${s.name}${s.brightness ? `（${s.brightness}）` : ''}`).join('＋') || '無主星';
const palLabel = (p: ZPalace) => `${p.name === '命宮' ? '命宮' : p.name + '宮'}（${p.stem}${p.branch}）`;

/** 年齡階段 */
type Stage = 'kid' | 'school' | 'teen' | 'college' | 'young' | 'mid' | 'senior' | 'old';
function stageOf(age: number): Stage {
  if (age <= 6) return 'kid'; if (age <= 12) return 'school'; if (age <= 18) return 'teen'; if (age <= 22) return 'college';
  if (age <= 35) return 'young'; if (age <= 55) return 'mid'; if (age <= 70) return 'senior'; return 'old';
}
const young = (s: Stage) => s === 'kid' || s === 'school' || s === 'teen';
/** 宮位在不同年齡的題材 */
function topic(name: string, st: Stage): string {
  const y = young(st), col = st === 'college';
  const T: Record<string, string> = {
    命宮: y ? '自己的情緒與主見' : '自己的狀態與重大決定',
    兄弟: y ? '手足與同學' : '手足、同事與合夥夥伴',
    夫妻: st === 'kid' || st === 'school' ? '和玩伴、同學的相處' : st === 'teen' || col ? '人際好感與感情萌芽' : '感情與伴侶',
    子女: st === 'kid' || st === 'school' ? '玩樂與活動安全' : st === 'teen' || col ? '社團、才藝與玩伴' : st === 'old' || st === 'senior' ? '子孫與晚輩' : '子女、部屬與合夥投資',
    財帛: y ? '零用錢與做事的細節' : col ? '生活費與打工收入' : '收入與理財',
    疾厄: '身體與作息',
    遷移: y ? '外出與運動安全' : '外出、出差與外部機會',
    僕役: y ? '朋友圈' : '朋友、客戶與人脈',
    官祿: y || col ? '學業與考試' : st === 'old' ? '退休後的事務與經驗傳承' : '工作與事業',
    田宅: y ? '家裡的環境與搬遷' : '房產與家庭',
    福德: '心情、睡眠與興趣',
    父母: y ? '父母師長的期望' : '長輩、上司與文書',
  };
  return T[name] ?? name;
}
/** 依宮位與年齡的建議（兩種寫法輪替） */
function advice(name: string, st: Stage, bad: boolean, seed: number): string {
  const y = young(st);
  const A: Record<string, [string[], string[]]> = {
    命宮: [['多陪他把情緒說出來，少用命令句', '給他自己做決定的空間，大人在旁邊把關'], ['重大決定放慢一點，先睡一晚再說', '把精力放在一兩件最重要的事上']],
    兄弟: [['多教他怎麼跟同儕表達不滿', '和同學有摩擦時，先聽他講完經過'], ['和夥伴把錢與分工講清楚，不借貸、不作保', '合作前先談好規則，比事後補救省力']],
    夫妻: [['教他尊重別人的意見，不用爭贏', '人際上的小衝突，是學溝通的好機會'], ['相處時少比誰有道理，多問對方怎麼想', '把期待說出口，比冷戰有用']],
    子女: [['玩的時候注意碰撞與安全', '陪他選一兩樣真正喜歡的才藝深耕'], ['和子女或部屬多溝通，少下指令', '合夥或投資先看清條款']],
    財帛: [['寫完作業陪他檢查一遍，養成核對的習慣', '從小練習記帳與檢查細節'], ['不碰高槓桿，合約條款逐條看', '支出先列預算，大額決定多算一遍']],
    疾厄: [['作息固定、早點睡，注意腸胃', '保護視力，多到戶外活動'], ['安排健康檢查，別硬撐', '規律運動，減少熬夜']],
    遷移: [['外出、運動時注意跌倒與擦撞', '騎車、過馬路多提醒安全'], ['出門與開車放慢一點，行程留餘裕', '外地機會可以爭取，但安全第一']],
    僕役: [['留意交友圈，別被朋友帶著分心', '鼓勵他交幾個真心朋友就好'], ['人脈貴精不貴多，替人作保要三思', '應酬適量，留意小人是非']],
    官祿: [['用有邏輯、有挑戰的方式引導學習，別逼死背', '考前調整讀書方法，比熬夜更有效'], ['先累積實力再談轉換跑道', '工作量大時懂得分工，別一肩扛下']],
    田宅: [['家裡有變動時，多跟他說明原因', '給他一個安定的讀書角落'], ['房產與房貸量力而為', '居家修繕與家人健康多留意']],
    福德: [['多給心理支持，聽他說壓力', '睡前少用螢幕，情緒比較穩'], ['給自己留一段不被打擾的時間', '培養一個能放鬆的興趣']],
    父母: [['師長期望高時，幫他把目標拆小', '親子溝通多點耐心'], ['和長輩或上司的文書往來要留紀錄', '多關心長輩健康']],
  };
  const a = A[name] ?? A['命宮'];
  const arr = y ? a[0] : st === 'senior' || st === 'old' ? (ELDER[name] ?? a[1]) : a[1];
  return bad ? pick(arr, seed) : pick(arr, seed + 1);
}

const ELDER: Record<string, string[]> = {
  命宮: ['心放寬，凡事不必親力親為', '保持規律生活，少為小事動氣'],
  兄弟: ['和手足老友保持界線，少管閒事', '老友相聚是好事，但財物往來要清楚'],
  夫妻: ['多體諒伴侶的情緒，結伴出遊增進感情', '兩人一起安排生活節奏'],
  子女: ['和子孫相處多傾聽，少下指令', '把經驗交給晚輩，不必事事插手'],
  財帛: ['理財轉向低風險、高流動，防詐騙與推銷', '守好養老金，大額支出先和家人商量'],
  疾厄: ['定期健檢，注意血壓、心血管與視力', '作息規律，適度活動'],
  遷移: ['外出放慢腳步，防跌倒、注意交通', '少安排長途舟車勞頓'],
  僕役: ['社交適量，留意應酬傷身', '多和老朋友走動，生活不孤單'],
  官祿: ['把經驗傳承出去，減少操心外務', '退而不休可以，但量力而為'],
  田宅: ['房產不宜再擴張，居家安全多留意', '家中修繕與長輩照護提早規劃'],
  福德: ['培養音樂、藝術或養生興趣', '多曬太陽、保持社交，心情會穩'],
  父母: ['文書與遺產安排提早處理', '多和家人溝通身後事與醫療意願'],
};
/** 來因宮各宮的含義（欽天四化） */
const LAIYIN: Record<string, string> = {
  命宮: '人生主軸在自己身上，靠自己的個性與努力開創',
  兄弟: '人生主軸與手足、合夥夥伴及資金周轉有關',
  夫妻: '人生主軸繞著感情與伴侶，婚姻對一生影響大',
  子女: '人生主軸與子女、晚輩、合夥投資有關',
  財帛: '人生主軸在賺錢與理財，重視實質收入',
  疾厄: '人生主軸與身體、工作環境有關，身心狀態決定成就',
  遷移: '人生主軸在外面的世界，出外發展、與人互動是重心',
  僕役: '人生主軸與朋友、團隊、客戶有關，靠人脈成事',
  官祿: '人生主軸是事業、專業與社會成就，為了在工作上發光而來',
  田宅: '人生主軸與家庭、房產有關，重視根基與家業',
  福德: '人生主軸在精神與興趣，福分與心境決定一生',
  父母: '人生主軸與長輩、師長、文書有關，讀書與資歷是助力',
};
const SELF_OUT: Record<string, string> = { 祿: '有好處但留不住、容易散給別人', 權: '想掌握卻常使不上力，或用力在別處', 科: '名聲與貴人來得快也去得快', 忌: '這一塊的牽絆容易放下，也容易不了了之；財物往來要清楚' };
const SELF_IN: Record<string, string> = { 祿: '外來的好處自動送上門，是收進來的祿', 權: '外力推著你承擔、掌握', 科: '外面替你帶來名聲與貴人', 忌: '外來的牽絆壓進來，需要回應' };

function huaClause(hua: string, star: string, p: ZPalace): string {
  const m = (FLY_MEANING[hua]?.[p.name] ?? '').replace(/。$/, '');
  const sp = STARS[star]?.palaces[p.name];
  return `${star}化${hua}入${p.name}${p.name === '命宮' ? '' : '宮'}（${p.stem}${p.branch}）：${m}。${hua !== '忌' && sp ? sp : ''}`;
}

export function buildMDoc(c: ZChart, bz: BaZi): MDoc {
  const P = c.palaces;
  const birthY = Number(c.solarDate.split('-')[0]);
  const ming = P[c.soulIndex], opp = P[opposite(c.soulIndex)];
  const guan = P[pIdx(c, '官祿')], cai = P[pIdx(c, '財帛')];
  const pats = detectPatterns(c, c.soulIndex).filter((h) => h.good !== 'bad');
  const badPats = detectPatterns(c, c.soulIndex).filter((h) => h.good === 'bad');
  const birthFly = stemFly(c, c.yearStem);
  const bJi = birthFly.find((x) => x.hua === '忌');
  const li = laiyinIndex(c);
  // 各宮底盤強度（含三方四正）
  const baseSum = (i: number) => palaceBaseItems(c, i).reduce((a, b) => a + b.value, 0);
  const sfSum = (i: number) => baseSum(i) + 0.5 * baseSum(opposite(i)) + 0.3 * (baseSum((i + 4) % 12) + baseSum((i + 8) % 12));
  const ASPECTS: { title: string; pal: string[]; key: string }[] = [
    { title: '學業與天賦', pal: ['官祿', '父母', '命宮'], key: '官祿' },
    { title: '事業與成就', pal: ['官祿', '命宮'], key: '官祿' },
    { title: '財運與置產', pal: ['財帛', '田宅'], key: '財帛' },
    { title: '健康與體質', pal: ['疾厄', '遷移'], key: '疾厄' },
    { title: '人際與六親', pal: ['父母', '兄弟', '僕役', '子女'], key: '僕役' },
    { title: '婚姻與感情', pal: ['夫妻'], key: '夫妻' },
  ];

  // ---------- 一、格局總論 ----------
  const sanhe: { label: string; text: string }[] = [];
  const mingStars = ming.major.length ? ming.major : opp.major;
  sanhe.push({ label: palLabel(ming), text: `${ming.major.length ? '' : '本宮無主星，借對宮'}${starTxt(ming.major.length ? ming : opp)}坐命${allStars(ming).filter((s) => s.birthHua).map((s) => `，得生年化${s.birthHua}`).join('')}${ming.minor.length ? `，同宮見${ming.minor.map((s) => s.name).join('、')}` : ''}。${mingStars.map((s) => STARS[s.name]?.palaces['命宮'] ?? '').join('')}` });
  for (const p of [guan, cai, opp]) sanhe.push({ label: palLabel(p), text: `${starTxt(p)}${p.minor.length ? '＋' + p.minor.map((s) => s.name + (s.brightness ? `（${s.brightness}）` : '') + (s.birthHua ? `生年${s.birthHua}` : '')).join('＋') : ''}。${p.major.map((s) => STARS[s.name]?.palaces[p.name] ?? '').join('')}` });
  for (const h of pats.slice(0, 4)) sanhe.push({ label: `格局：${h.name}`, text: `${h.why}。${h.explain}` });
  for (const h of badPats.slice(0, 2)) sanhe.push({ label: `要留意：${h.name}`, text: `${h.why}。${h.explain}` });

  const qin: { label: string; text: string }[] = [];
  if (li >= 0) qin.push({ label: `來因宮在${palLabel(P[li])}`, text: `生年天干${c.yearStem}與這一宮宮干相同。${LAIYIN[P[li].name]}。` });
  for (const x of birthFly) {
    const p = P[x.at]; const s = allStars(p).find((t) => t.name === x.star);
    let extra = '';
    if (x.hua === '忌') {
      const soft: string[] = [];
      if (s && good(s.brightness)) soft.push(`${x.star}在此${s.brightness}，忌的力量較輕`);
      if (allStars(p).some((t) => t.birthHua === '祿' || t.inHua?.includes('祿') || t.selfHua.includes('祿'))) soft.push('同宮另有祿（生年祿或宮干飛來的祿），屬於有源頭、但要防細節');
      extra = `${JI_STAR_FLAVOR[x.star] ? `這個忌${JI_STAR_FLAVOR[x.star]}。` : ''}${soft.length ? soft.join('；') + '，不是凶象。' : '這是全盤最需要留意的地方，是常駐的在意，不是突發的災難。'}`;
    }
    qin.push({ label: `生年${x.star}化${x.hua}`, text: `${huaClause(x.hua, x.star, p)}${extra}` });
  }
  const body = P[c.bodyIndex];
  qin.push({ label: '河洛：身宮與疊宮', text: `身宮在${palLabel(body)}，命主${c.soulStar}、身主${c.bodyStar}。身宮代表後天的著力點，走到身宮所在的大限（${body.decadal[0]}–${body.decadal[1]}歲）時，人生重心會明顯轉到「${topic(body.name, 'young')}」。逐年分析會把流年命宮、大限宮位與流年四化疊在一起看。` });

  const fei: { label: string; text: string }[] = [];
  const mf = stemFly(c, ming.stem);
  fei.push({ label: `命宮（${ming.stem}干）飛化`, text: mf.map((x) => `${x.star}化${x.hua}入${P[x.at].name}（${(FLY_MEANING[x.hua]?.[P[x.at].name] ?? '').replace(/。$/, '')}）`).join('；') + '。命宮宮干的祿忌落點，代表自己最在意、最願意投入的地方。' });
  for (const p of P) {
    const outs = allStars(p).flatMap((s) => s.selfHua.map((h) => ({ s, h, dir: '離心' })));
    const ins = allStars(p).flatMap((s) => (s.inHua ?? []).map((h) => ({ s, h, dir: '向心' })));
    for (const o of [...outs, ...ins]) fei.push({ label: `${palLabel(p)}${o.s.name}${o.dir === '離心' ? '↓' : '↑'}${o.h}`, text: `${o.dir}自化${o.h}（${o.dir === '離心' ? '本宮宮干化本宮星' : '對宮宮干化入本宮'}）：在「${topic(p.name, 'young')}」這一塊，${o.dir === '離心' ? SELF_OUT[o.h] : SELF_IN[o.h]}。` });
  }

  // ---------- 二、六大面向 ----------
  const aspects = ASPECTS.map((a, ai) => {
    const ps = a.pal.map((n) => P[pIdx(c, n)]);
    const main = ps[0];
    const g: string[] = [], b: string[] = [];
    for (const p of ps) {
      for (const s of allStars(p)) {
        if (s.birthHua && s.birthHua !== '忌') g.push(`${p.name}${s.name}生年化${s.birthHua}`);
        if (s.birthHua === '忌') b.push(`${p.name}${s.name}生年化忌（${JI_STAR_FLAVOR[s.name] ?? '常駐的在意'}）`);
        if (s.inHua?.includes('祿')) g.push(`${p.name}${s.name}得對宮向心祿`);
        if (s.selfHua.includes('忌')) b.push(`${p.name}${s.name}自化忌（容易放手、不了了之）`);
        if (LUCKY.includes(s.name) && (p === main)) g.push(`${p.name}有${s.name}${s.brightness ? `（${s.brightness}）` : ''}`);
        if (SHA.includes(s.name) && (p === main || p.name === '遷移')) b.push(`${p.name}見${s.name}${s.brightness ? `（${s.brightness}）` : ''}`);
      }
      for (const s of p.major) { if (good(s.brightness) && p === main) g.push(`${s.name}${s.brightness}`); if (s.brightness === '陷' || s.brightness === '不') b.push(`${p.name}${s.name}${s.brightness}`); }
    }
    const mfJi = mf.find((x) => x.hua === '忌');
    if (mfJi && ps.some((p) => p.index === mfJi.at)) b.push(`命宮化忌入${P[mfJi.at].name}（在意、執著）`);
    if (mfJi && ps.some((p) => p.index === opposite(mfJi.at))) b.push(`命宮化忌沖${P[opposite(mfJi.at)].name}`);
    const descPal = (q: ZPalace) => { const ms = q.major.length ? q.major : P[opposite(q.index)].major; return `${palLabel(q)}${starTxt(q)}${q.major.length ? '' : '（借對宮）'}：${ms.map((s) => STARS[s.name]?.palaces[q.name] ?? '').join('')}`; };
    const strength = sfSum(main.index);
    let lead0: string;
    if (a.title === '學業與天賦') {
      const sf = sanfang(c.soulIndex).map((k) => P[k]);
      const wen = sf.flatMap((q) => allStars(q).filter((s) => ['文昌', '文曲', '天魁', '天鉞'].includes(s.name) || s.birthHua === '科').map((s) => `${q.name}${s.name}${s.birthHua === '科' ? '化科' : ''}`));
      lead0 = `命宮${starTxt(ming.major.length ? ming : opp)}的天性是${mingStars.flatMap((s) => STARS[s.name]?.keywords.slice(0, 3) ?? []).join('、')}；${wen.length ? `命宮三方見${[...new Set(wen)].join('、')}，利讀書、考試與證照。` : '命宮三方文星不多，讀書靠方法與毅力。'}父母宮（讀書運）${starTxt(P[pIdx(c, '父母')])}。`;
    } else {
      const extra = a.title === '人際與六親' ? [P[pIdx(c, '僕役')]] : a.title === '財運與置產' ? [P[pIdx(c, '田宅')]] : [];
      lead0 = [main, ...extra].map(descPal).join(' ');
    }
    const trait = `${lead0}${g.length ? `助力有：${[...new Set(g)].slice(0, 4).join('、')}。` : ''}${strength >= 25 ? '整體底子強。' : strength <= 8 ? '底子偏弱，要靠後天經營。' : ''}`;
    const blind = b.length ? `${[...new Set(b)].slice(0, 4).join('；')}。${a.key === '健康' || a.title.startsWith('健康') ? '身體方面' : ''}這些是要多留意的地方，不代表一定出事。` : '沒有明顯的化忌或煞星，盲點不大，維持就好。';
    const adult = a.title === '事業與成就' || a.title === '婚姻與感情';
    const adv = adult ? `${advice(a.key, 'young', b.length > 0, ai)}；到了中年，${advice(a.key, 'mid', b.length === 0, ai)}。` : `${advice(a.key, 'school', b.length > 0, ai)}；長大後${advice(a.key, 'young', b.length > 0, ai)}。`;
    return { title: a.title, trait, blind, advice: adv, strength };
  });

  // ---------- 三、四：大限與逐年 ----------
  const decs = ziweiDecades(c).slice(0, 8);
  const decades: MDocDecade[] = [];
  const turns: MDocTurn[] = [];
  decs.forEach((d, di) => {
    const dp = P[d.index];
    const dFly = stemFly(c, dp.stem);
    const dLu = dFly.find((x) => x.hua === '祿')!, dJi = dFly.find((x) => x.hua === '忌')!;
    const dn = (i: number) => palaceNameFrom(d.index, i);
    const years: (MDocYear & { same?: boolean })[] = [];
    const scores: number[] = [];
    for (let y = d.startYear; y <= d.endYear; y++) {
      const age = y - birthY + 1; const st = stageOf(age);
      const r = fortune(c, bz, 'year', { year: y }, MAIN_CATS);
      const tot = r.cats.find((x) => x.key === '總運')!.score;
      const worst = r.cats.filter((x) => x.key !== '總運').sort((a, b2) => a.score - b2.score)[0];
      scores.push(tot);
      const h = horoscope(c, `${y}-7-1`);
      const fm = h.yearly.index; const yStem = h.yearly.stem;
      const yf = stemFly(c, yStem);
      const yLu = yf.find((x) => x.hua === '祿')!, yJi = yf.find((x) => x.hua === '忌')!, yKe = yf.find((x) => x.hua === '科')!, yQuan = yf.find((x) => x.hua === '權')!;
      const nat = (i: number) => P[i].name;
      const frame = (i: number) => (dn(i) !== nat(i) ? `（限${dn(i)}）` : '');
      const stackJi = yJi.at === dJi.at || yJi.star === dJi.star;
      const chongJi = !stackJi && yJi.at === opposite(dJi.at);
      const birthJiHit = bJi && yJi.at === bJi.at;
      const luJie = yLu.star === dJi.star || yLu.at === dJi.at;
      const sameAsDec = yStem === dp.stem;
      const seed = y * 7 + age;
      const parts: string[] = [];
      // 開頭：流年命宮落點（每年不同，避免十年一輪的重複）
      const open = pick([
        `流年命宮走到原局${nat(fm)}${frame(fm)}`,
        `今年太歲落在${nat(fm)}宮${frame(fm)}`,
        `流年命宮在${nat(fm)}${frame(fm)}`,
      ], seed);
      const fmTopic = topic(nat(fm), st);
      parts.push(`${open}，重心在${fmTopic}`);
      let key = false;
      if (sameAsDec || stackJi) {
        key = true;
        parts.push(`${sameAsDec ? '流年天干與大限相同、四化整組重疊，' : ''}${yJi.star}${stackJi && yJi.star === dJi.star ? '雙忌' : '忌與大限忌'}疊在${nat(yJi.at)}${frame(yJi.at)}${birthJiHit ? `，再碰生年${bJi!.star}忌` : ''}，${topic(nat(yJi.at), st)}的壓力集中`);
      } else if (luJie) {
        parts.push(`流年${yLu.star}化祿${yLu.star === dJi.star ? '正好解開大限同星的忌' : `進到大限忌所在的${nat(yLu.at)}`}（祿解忌），${topic(nat(dJi.at), st)}的卡關會鬆動`);
      } else if (birthJiHit) {
        parts.push(`${yJi.star}忌入${nat(yJi.at)}${frame(yJi.at)}引動生年${bJi!.star}忌，${topic(nat(yJi.at), st)}的老問題容易再浮現`);
      } else if (chongJi) {
        parts.push(`${yJi.star}忌落在大限忌的對宮、兩忌相沖，${topic(nat(yJi.at), st)}和${topic(nat(dJi.at), st)}會互相牽動`);
      } else {
        const luBit = pick([`${yLu.star}祿入${nat(yLu.at)}${frame(yLu.at)}，${topic(nat(yLu.at), st)}有收穫`, `${topic(nat(yLu.at), st)}得到${yLu.star}化祿的助力${frame(yLu.at)}`], seed);
        const jiBit = pick([`${yJi.star}忌入${nat(yJi.at)}${frame(yJi.at)}，${topic(nat(yJi.at), st)}要多費心`, `${topic(nat(yJi.at), st)}有${yJi.star}化忌的牽絆${frame(yJi.at)}`], seed + 3);
        parts.push(tot >= 55 ? `${luBit}；${jiBit}` : `${jiBit}；${luBit}`);
      }
      if (!key && yKe.at === fm) parts.push(`${yKe.star}化科照命，有貴人與好名聲`);
      else if (!key && yQuan.at === fm && seed % 2 === 0) parts.push(`${yQuan.star}化權入命，主動性強`);
      if (yJi.at === fm || yJi.at === opposite(fm)) parts.push(pick(['忌沖到太歲，節奏容易被打亂', '流年忌直接碰到命宮，心情起伏較大'], seed));
      const bad = tot < 50 || key;
      const tip = advice(key ? nat(yJi.at) : tot < 50 ? (worst ? catPalace(worst.key) : nat(yJi.at)) : nat(yLu.at), st, bad, seed);
      const ld = r.load?.kind;
      const tone = ld && !key ? (ld === '高承重' ? pick(['高承重之年（收穫大、擔子也重）', '責任與回報都加重的一年'], seed) : pick(['高波動之年', '起伏大、要穩住節奏的一年'], seed)) : key && tot >= 55 ? pick(['大方向順，但有一件事要穩住', '整體不差，重點在守住一處'], seed) : tot >= 70 ? pick(['順勢之年', '可以放手去做的一年'], seed) : tot <= 35 ? pick(['宜守之年', '凡事放慢的一年'], seed) : '';
      years.push({ year: y, age, score: tot, key, same: sameAsDec, text: `${tone ? tone + '：' : ''}${parts.join('；')}。${tip}。` });
    }
    // 本限最重要年份：疊忌年中分數最低的一年
    const keys = years.filter((x) => x.key);
    // 優先：流年天干與大限宮干相同（四化整組重疊，雙忌最重）；其次疊忌年中分數最低者
    if (keys.length) { const m = keys.slice().sort((a, b) => Number(b.same) - Number(a.same) || a.score - b.score)[0]; m.text = `本限最重要年份！${m.text}`; }
    for (const x of years) { x.key = !!keys.length && x.text.startsWith('本限最重要年份'); delete (x as any).same; }
    const dres = fortune(c, bz, 'decade', { decadeIndex: d.index }, ['總運']);
    const dr = dres.cats[0].score; const dLoad = dres.load?.kind;
    const st0 = stageOf(Math.round((d.ages[0] + d.ages[1]) / 2));
    const theme = { kid: '打基礎、養習慣', school: '求學打底', teen: '升學與青春期', college: '求學與探索方向', young: '職場起步與成家', mid: '事業衝刺與累積', senior: '收成與傳承', old: '頤養天年' }[st0];
    const sum = `大限四化：${dFly.map((x) => `${x.star}${x.hua}`).join('、')}。限命在原局${dp.name}（${starTxt(dp)}），${dLu.star}祿入${P[dLu.at].name}、${dJi.star}忌入${P[dJi.at].name}${dJi.at === c.soulIndex ? '（忌入本命）' : dJi.at === opposite(c.soulIndex) ? '（忌沖本命）' : ''}。這十年重點在${theme}，${topic(P[dLu.at].name, st0)}是助力，${topic(P[dJi.at].name, st0)}是功課。${dp.stem === c.yearStem ? '大限宮干與生年天干相同，四化整組疊上生年四化（雙祿、雙權、雙科、雙忌），吉與凶都放大。' : ''}${[d.index === c.bodyIndex ? '身宮' : '', d.index === li ? '來因宮' : ''].filter(Boolean).length ? `大限命宮同時是${[d.index === c.bodyIndex ? '身宮' : '', d.index === li ? '來因宮' : ''].filter(Boolean).join('與')}，這十年的主題份量更重。` : ''}${dLoad === '高承重' ? '整體屬「高承重」：機會與成就大，壓力與耗損也大，不是衰運，是擔子重、收穫也大的十年。' : dLoad === '高波動' ? '整體屬「高波動」：吉凶都強、壓力略多，先守住健康、現金流與關係。' : ''}`;
    decades.push({ no: di + 1, gz: d.gz, range: `${d.startYear}–${d.endYear}（${d.ages[0]}–${d.ages[1]}歲）`, title: `第${NUM[di]}大限：${d.gz}`, summary: sum, score: dr, years, load: dLoad });
    const spread = Math.max(...scores) - Math.min(...scores);
    const first = scores.slice(0, 5).reduce((a, b) => a + b, 0) / 5, second = scores.slice(5).reduce((a, b) => a + b, 0) / Math.max(1, scores.length - 5);
    const nature = dr >= 65 ? (spread >= 40 ? '吉中帶波折' : '順遂期') : dr >= 55 ? (second > first + 8 ? '先難後易' : '穩中有進') : dr >= 45 ? (second > first + 8 ? '先難後易' : first > second + 8 ? '先易後難' : '起伏平穩') : dr >= 35 ? '吉凶參半、宜守' : '宜守之期';
    const stars = Math.max(2, Math.min(5, 2 + Math.round(Math.abs(dr - 50) / 12) + (keys.length ? 1 : 0)));
    const keyY = keys.length ? years.find((x) => x.key) : undefined;
    turns.push({ range: decades[di].range, dalim: `第${NUM[di]}大限［${d.gz}］`, nature, stars, text: `${theme}。${dLu.star}化祿入${P[dLu.at].name}，${topic(P[dLu.at].name, st0)}有資源；${dJi.star}化忌入${P[dJi.at].name}，${topic(P[dJi.at].name, st0)}要多費心。${keyY ? `${keyY.year} 年是本限最需要穩住的一年。` : ''}${advice(P[dJi.at].name, st0, true, di)}。` });
  });

  // ---------- 結論先行與一句話 ----------
  const ranked = aspects.slice().sort((a, b) => b.strength - a.strength);
  const patName = pats.find((h) => h.good === 'good')?.name;
  const bJiP = bJi ? P[bJi.at] : undefined;
  const bJiStar = bJiP ? allStars(bJiP).find((s) => s.name === bJi!.star) : undefined;
  const bJiSoft = bJiStar && (good(bJiStar.brightness) || allStars(bJiP!).some((t) => t.birthHua === '祿' || t.inHua?.includes('祿')));
  const bestDec = decades.slice().sort((a, b) => b.score - a.score)[0];
  const lead = [
    `先說結論：這是一張${patName ? `帶有「${patName}」格局、` : ''}${ranked[0].strength >= 25 ? '底子紮實' : '有長處也有功課'}的命盤。命宮${starTxt(ming.major.length ? ming : opp)}，${mingStars[0] ? STARS[mingStars[0].name]?.keywords.slice(0, 3).join('、') : ''}是天生的特質。`,
    `底子最穩的是${ranked[0].title.split('與')[0]}和${ranked[1].title.split('與')[0]}；${bJi && bJiP ? `最需要留意的是生年${bJi.star}化忌在${bJiP.name}，${JI_STAR_FLAVOR[bJi.star] ?? '是常駐的在意'}${bJiSoft ? '，不過星曜廟旺或同宮有祿，屬於要防細節、不是缺陷' : ''}。` : '沒有特別重的化忌。'}`,
    `長遠來看，${bestDec.range.split('（')[0]}的第${NUM[bestDec.no - 1]}大限最有發揮空間。以下依三合紫微、欽天四化、飛星紫微與河洛的讀法逐項說明。`,
  ];
  const closing = `這張盤的長處在${ranked[0].title.split('與')[0]}與${ranked[1].title.split('與')[0]}${patName ? `，又有${patName}的底子` : ''}；${bJi && bJiP ? `把${topic(bJiP.name, 'young')}的細節顧好，` : ''}順著${mingStars[0]?.name ?? '命宮'}${mingStars[0] ? STARS[mingStars[0].name]?.keywords[0] : ''}的天性去發揮，路會越走越寬。`;
  return {
    lead,
    schools: [
      { title: '1. 三合紫微：命宮與三方四正', items: sanhe },
      { title: `2. 欽天四化與河洛：來因宮在${li >= 0 ? P[li].name : '—'}`, items: qin },
      { title: '3. 飛星紫微與自化象義', items: fei },
    ],
    aspects: aspects.map(({ strength, ...a }) => a),
    turns, decades, closing,
    disclaimer: '註：以上紫微斗數分析依三合、飛星、欽天四化與河洛的傳統規則由程式推演，僅供國學研究、自我探索與娛樂參考，切勿過度迷信；未來仍取決於教養、選擇與後天努力。',
  };
}
function catPalace(k: CatKey): string {
  return ({ 總運: '命宮', 工作: '官祿', 財運: '財帛', 愛情: '夫妻', 健康: '疾厄', 家庭: '田宅', 人際: '僕役', 出行: '遷移', 父母: '父母', 子女: '子女' } as Record<string, string>)[k] ?? '命宮';
}
export { sanfang };

/** 純文字版（分享、列印備援） */
export function mdocText(doc: MDoc): string {
  const L: string[] = [...doc.lead, '', '一、命盤核心格局總論（多流派綜合）'];
  for (const s of doc.schools) { L.push(s.title); for (const it of s.items) L.push(`・${it.label}：${it.text}`); }
  L.push('', '二、六大人生面向');
  doc.aspects.forEach((a, i) => L.push(`${i + 1}. ${a.title}`, `・特質：${a.trait}`, `・盲點：${a.blind}`, `・建議：${a.advice}`));
  L.push('', '三、關鍵人生轉折點');
  for (const x of doc.turns) L.push(`・${x.range}｜${x.dalim}｜${x.nature}｜${'★'.repeat(x.stars)}${'☆'.repeat(5 - x.stars)}｜${x.text}`);
  L.push('', '四、前八大限逐年');
  for (const d of doc.decades) { L.push(`${d.title}（${d.range}）${d.load ? `［${d.load}］` : ''}`, d.summary); for (const y of d.years) L.push(`・${y.year}（${y.age}歲）：${y.text}`); }
  L.push('', `給你的一句話：${doc.closing}`, doc.disclaimer);
  return L.join('\n');
}
