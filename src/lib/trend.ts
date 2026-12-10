/**
 * 年度走勢：把「逐月運勢」（和運勢頁同一套評分引擎）整理成走勢圖、強弱時期與分類摘要。
 * 所有分數都來自 fortune()：流月四化、流曜、流月干支與原局的互動，沒有任何隨機或另算的數字。
 * 月份以「農曆月」為單位（和運勢頁、紫微流月一致）；八字月柱的節氣界線另附在「命理依據」。
 */
import L from 'lunar-javascript';
import type { CatKey, CatResult, FortuneResult, Factor } from './fortune';
import { scoreMid } from './engine';
import { ratingOf } from './fortune';
import { plainFromFactors } from './plain';
import type { LifeContext } from './life';
import { toTw } from './zhTw';
const { Lunar, LunarMonth } = L as any;

export const TREND_CATS: { key: CatKey; label: string; chart: string; short: string }[] = [
  { key: '總運', label: '自身運勢', chart: '自身運勢', short: '自身' },
  { key: '工作', label: '工作事業', chart: '事業運勢', short: '事業' },
  { key: '財運', label: '財運', chart: '財運', short: '財運' },
  { key: '愛情', label: '愛情／情感', chart: '感情運勢', short: '感情' },
  { key: '健康', label: '健康', chart: '健康運勢', short: '健康' },
  { key: '家庭', label: '家庭／六親', chart: '家庭運勢', short: '家庭' },
];
export const MONTH_LABEL = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '臘月'];
export interface YMD { y: number; m: number; d: number }
export interface MonthRange { start: YMD; end: YMD; text: string }
export interface MonthPoint { m: number; label: string; score: number; v: number; rating: string; range: MonthRange; gz: string; jieqi: string; factors: Factor[]; pos: number; neg: number }
export interface PeriodNote { m: number; head: string; text: string; score: number }
export interface Energy { head: string; dir: '正能量' | '負能量' | '平衡'; degree: string; score: number; pos: number; neg: number }
export interface CatTrend {
  leapNote?: string;
  key: CatKey; label: string; short?: string; title: string; year: number; points: MonthPoint[]; energy: Energy;
  best: PeriodNote[]; worst: PeriodNote[]; flat: boolean;
  love?: { best: { partner: string; single: string }; worst: { partner: string; single: string } };
  summary: { fortune: string; trouble: string; doGood: string; avoid: string };
  yearFactors: Factor[]; yearScore: number;
}

/** 該農曆年若有閏月，回傳閏的是哪一個月（圖中以正常月份為準，閏月不另列） */
export function leapMonthOf(year: number): number {
  for (let m = 1; m <= 12; m++) {
    const r = lunarMonthRange(year, m);
    if ((L as any).Solar.fromYmd(r.end.y, r.end.m, r.end.d).next(1).getLunar().getMonth() < 0) return m;
  }
  return 0;
}
const toYMD = (s: any): YMD => ({ y: s.getYear(), m: s.getMonth(), d: s.getDay() });
export const fmtYMD = (x: YMD) => `${x.y}年${x.m}月${x.d}日`;

/** 農曆某月的公曆起訖（逐日精確，取自 lunar-javascript） */
export function lunarMonthRange(year: number, m: number): MonthRange {
  const s = Lunar.fromYmd(year, m, 1).getSolar();
  const days = LunarMonth.fromYm(year, m).getDayCount();
  const e = s.next(days - 1);
  const start = toYMD(s), end = toYMD(e);
  return { start, end, text: `公曆${fmtYMD(start)}-${fmtYMD(end)}` };
}
/** 該農曆月（以十五日為代表）所在的八字節氣月：月柱干支與起迄節氣 */
export function jieqiMonthOf(year: number, m: number): { gz: string; from: { name: string; date: YMD }; to: { name: string; date: YMD }; text: string } {
  const mid = Lunar.fromYmd(year, m, 15);
  const pj = mid.getPrevJie(true), nj = mid.getNextJie(true);
  const t = (j: any) => ({ name: toTw(String(j.getName())), date: toYMD(j.getSolar()) });
  const from = t(pj), to = t(nj);
  const gz = String(mid.getMonthInGanZhi());
  return { gz, from, to, text: `${gz}月（${from.name} ${from.date.m}/${from.date.d} 起，${to.name} ${to.date.m}/${to.date.d} 前）` };
}

function energyOf(r: CatResult): Energy {
  const net = r.score - scoreMid(), mag = Math.abs(net);
  const dir = mag < 3 ? '平衡' : net > 0 ? '正能量' : '負能量';
  const degree = mag < 8 ? '偏弱' : mag < 18 ? '中強' : mag < 32 ? '強' : '極強';
  return { head: dir === '平衡' ? '平衡（正負相當）' : `${dir} ${degree}`, dir, degree, score: r.score, pos: r.pos, neg: r.neg };
}

const flag = (fs: Factor[], re: RegExp, sign?: 1 | -1) => fs.some((f) => re.test(f.label) && (!sign || Math.sign(f.value) === sign));

function loveAdvice(pt: MonthPoint, best: boolean): { partner: string; single: string } {
  const f = pt.factors;
  const taohua = flag(f, /桃花|鸞|喜|配偶星/, 1), chong = flag(f, /沖日支/, -1), he = flag(f, /合日支/, 1), ji = flag(f, /化忌/, -1), lu = flag(f, /化祿|化科|流祿/, 1);
  if (best) {
    return {
      partner: `${he ? '日常的默契與相處很融洽。' : lu ? '互動裡多了一份甜頭與好心情。' : '情緒比較穩，容易好好說話。'}適合安排約會、小旅行，或趁這個月把心裡的想法與未來規劃好好談一談；有結婚、同居等計畫的話，也可以從這個月開始討論。`,
      single: `${taohua ? '人緣與桃花都比較旺，容易遇到有好感的人。' : '心情比較開放，比較容易讓人看見你的優點。'}多參加聚會、讓朋友介紹，或主動把握一次邀約；認識之後慢慢相處，不必急著定義關係。`,
    };
  }
  return {
    partner: `${chong ? '容易因為小事擦槍走火。' : ji ? '會對對方的反應特別敏感、容易鑽牛角尖。' : '步調不太同步，容易覺得對方不懂自己。'}話說到一半覺得生氣時，先暫停、隔天再談；重要的決定（搬家、借貸、結婚）盡量延後。可以用小禮物或一起吃頓飯，先把關係的溫度顧好。`,
    single: `${ji ? '容易對感情患得患失。' : '這個月緣分比較不順，也容易遇到曖昧不明的對象。'}不用勉強自己在這個月做決定；把時間拿來充實自己、整理過去的情緒，等運勢回穩再主動出擊。`,
  };
}

const DO_AVOID: Record<string, { hi: [string[], string[]]; mid: [string[], string[]]; lo: [string[], string[]] }> = {
  總運: {
    hi: [['把一直想做的事排進行事曆、主動爭取機會', '拓展人脈、參加讓你有成就感的活動', '學新技能或規劃今年最重要的兩三個目標'], ['答應太多邀約，把自己排到喘不過氣', '因為順利就忽略身體與睡眠']],
    mid: [['把手上的事一件件做完，打好基礎', '整理生活空間、檢視目標與預算', '固定運動、規律作息'], ['一次開太多新戰場', '在情緒上來時做重大決定']],
    lo: [['休息、整理、充電，把重心放在家人與健康', '學習與進修，為下一個高點做準備', '把事情拆成小步驟，一次做一件'], ['衝動換環境、換重要的人事', '硬撐著逞強，或把壓力都往自己身上扛']],
  },
  工作: {
    hi: [['提案、爭取升遷或加薪、接下有挑戰的專案', '主動表現、讓主管與同事看見你的成果', '談合作、談轉換跑道的機會'], ['忽略團隊的感受、一個人攬下全部', '承諾過頭、讓期待超出你的負荷']],
    mid: [['把手上的專案做出成績、累積資歷', '進修、考證照、整理作品集', '把分工與期限寫清楚，減少誤會'], ['在沒準備好時貿然換工作', '在會議上為小事爭輸贏']],
    lo: [['守住本分、把細節核對清楚，保留書面紀錄', '利用空檔學習、更新履歷、默默累積實力', '和主管把期待說清楚，需要時尋求支援'], ['衝動離職或與上司正面衝突', '簽重大合約前沒有仔細確認']],
  },
  財運: {
    hi: [['做長期規劃，例如分配儲蓄、保險與投資比例', '把握有根據的機會，例如談薪資、接案、談合作', '把收入的一部分固定存起來'], ['因為順利就加槓桿或借錢給人', '把大筆資金放在自己看不懂的商品']],
    mid: [['記帳、檢視固定支出，把不必要的訂閱砍掉', '小額、分批嘗試新的收入來源', '先把緊急預備金補足'], ['衝動消費與跟風投資', '替別人作保或借貸']],
    lo: [['守住現金、延後大額消費與投資', '把重要的金錢往來寫成書面，簽約前多看幾遍', '多花時間提升本業與技能，之後才有底氣'], ['借錢給人、合夥投資或高風險操作', '情緒性購物、為了面子花錢']],
  },
  愛情: {
    hi: [['安排約會、見朋友與家人，主動表達心意', '有伴的人可以談未來的規劃；單身的人多參加聚會', '把平常不好意思說的感謝說出口'], ['因為氣氛好就倉促做重大決定', '拿過去的舊帳來比較']],
    mid: [['用日常小事維持感情的溫度，例如一起吃飯、散步', '單身者培養興趣、擴大生活圈', '把想法說清楚，避免靠猜'], ['冷處理、已讀不回', '在還沒想清楚時給承諾']],
    lo: [['有伴者先照顧彼此的情緒，需要時給彼此空間', '單身者把心力放在自己與朋友身上', '有煩惱就找信任的朋友傾訴'], ['在氣頭上說重話或提分手', '勉強自己進入不確定的關係']],
  },
  家庭: {
    hi: [['安排家族聚會、帶長輩出遊或陪孩子做一件有記憶點的事', '有添丁或育兒計畫可以好好規劃', '把感謝家人的話說出口'], ['因為一切順利就忽略長輩的小病小痛', '在家人面前許下做不到的承諾']],
    mid: [['固定問候父母長輩，陪孩子的時間排進行事曆', '長輩的健康檢查、保險文件趁平順時整理好', '手足之間有事直接說清楚'], ['把家裡的事一直往後拖', '用忙碌當作不回家的理由']],
    lo: [['多回家看看長輩，留意他們的健康與就醫', '孩子、懷孕與生產相關的事多一分謹慎，遵照醫囑', '家裡有狀況時先分工，不要一個人扛'], ['在家人情緒低落時說重話', '在沒有共識時做影響全家的重大決定']],
  },
  健康: {
    hi: [['建立固定運動與飲食習慣，趁狀態好把底子養起來', '安排健康檢查與牙齒、視力保養', '嘗試新的運動或戶外活動'], ['仗著狀態好而熬夜、暴飲暴食', '運動量一次拉太高']],
    mid: [['規律作息、多喝水、均衡飲食', '安排例行檢查，把小毛病先處理', '找到適合自己的紓壓方式'], ['長時間久坐、熬夜追劇', '忽視輕微不適']],
    lo: [['早點睡、放慢步調，有不舒服就盡快看醫生', '多曬太陽、散步，讓身心放鬆', '把壓力說出來，必要時尋求專業協助'], ['硬撐與過度勞累', '劇烈運動或突然改變作息']],
  },
};

const YOUTH_DO_AVOID: Partial<Record<CatKey, { hi: [string[], string[]]; mid: [string[], string[]]; lo: [string[], string[]] }>> = {
  工作: {
    hi: [['把想加強的科目或才藝排進固定計畫，主動爭取表現機會', '多閱讀、整理重點筆記，趁吸收快把基礎打紮實', '參加社團、競賽或嘗試新的學習方式'], ['因為學得順就掉以輕心、跳過基礎練習', '把課後活動排太滿，壓縮到睡眠與休息']],
    mid: [['每天固定留一段專心讀書與寫作業的時間', '把不熟的單元拆小、錯題整理成自己的筆記', '有不懂的地方及早問師長或同學，不要堆到考前'], ['考前才臨時抱佛腳或熬夜趕進度', '邊讀書邊分心滑手機，拉長耗時卻沒記住']],
    lo: [['先顧好基本功與課堂作業，把進度拆成每天做得到的小目標', '放慢步調、找老師或家人一起整理卡關的地方', '先顧好作息與睡眠，精神穩了學習效率才會回來'], ['因為一次考差就否定自己或直接放棄', '熬夜硬撐、一次把所有科目混在一起焦慮']],
  },
  財運: {
    hi: [['練習把零用錢或紅包分成儲蓄與日常花費兩份', '買喜歡的東西前先列清單，存到目標再入手', '順手記錄花費，培養對金錢的基本感覺'], ['拿到零用錢或紅包就一時興起全部花掉', '跟風買自己其實用不到的東西']],
    mid: [['先區分「需要」與「想要」，大一點的花費先和家人討論', '養成每週核對零用錢與儲蓄的小習慣', '把想買的東西寫下來，隔幾天再看還想不想要'], ['衝動課金、抽盲盒或跟風網購', '沒跟家人商量就和同學有金錢借貸']],
    lo: [['把零用錢與紅包先存起來，減少衝動小額花費', '需要買學習用品或大件物品時先和家人一起規劃', '收好隨身物品與錢包，避免遺失'], ['為了面子請客或跟風消費', '把錢借給別人或隨意在網路上付費']],
  },
  家庭: {
    hi: [['多和爸媽或家人分享學校和日常發生的事', '主動幫忙分擔一件家務，安排一起出遊或吃飯', '把感謝家人的話直接說出口'], ['因為相處順就把家人的付出當成理所當然', '答應家人的約定卻忘記做到']],
    mid: [['固定留時間和家人聊聊天，有想法直接好好說', '尊重彼此的生活空間與作息，減少小摩擦', '有煩惱或課業壓力時可以找家人商量'], ['把心事悶在心裡，或用不說話表達生氣', '一直把答應家人的事往後拖']],
    lo: [['多體諒家人的辛苦，家裡氣氛緊繃時先冷靜再溝通', '遇到委屈或壓力時找信任的長輩或老師聊聊', '把自己的作息與本分顧好，減少家人擔心'], ['在情緒上來時對家人說重話', '一有意見不合就關門冷戰']],
  },
};

/** 摘要各段之間補換行，讓畫面可以逐條列出（文字內容不變） */
const joinSummary = (xs: string[]) => xs.map((x) => x.trim()).filter(Boolean).join('\n');
const pickTier = (score: number) => (score >= 58 ? 'hi' : score >= 45 ? 'mid' : 'lo') as 'hi' | 'mid' | 'lo';
const list = (xs: string[]) => xs.join('；');
const names = (ps: { m: number }[]) => ps.map((p) => `農曆${MONTH_LABEL[p.m - 1]}`).join('、');

export function buildTrends(year: number, fr: FortuneResult, monthFr: FortuneResult[], life?: LifeContext, youth = false): CatTrend[] {
  const leap = leapMonthOf(year);
  const specs = TREND_CATS
    .filter((t) => (!youth || t.key !== '愛情') && fr.cats.some((c) => c.key === t.key) && monthFr.every((r) => r.cats.some((c) => c.key === t.key)))
    .map((t) => (youth && t.key === '工作' ? { ...t, label: '學業進修', chart: '學業運勢', short: '學業' } : t));
  return specs.map(({ key, label, chart, short }) => {
    const points: MonthPoint[] = monthFr.map((r, i) => {
      const x = r.cats.find((c) => c.key === key)!;
      const jq = jieqiMonthOf(year, i + 1);
      return { m: i + 1, label: MONTH_LABEL[i], score: x.score, v: Math.round((x.score / 100) * 120) / 10, rating: x.rating, range: lunarMonthRange(year, i + 1), gz: r.gz, jieqi: jq.text, factors: x.factors, pos: x.pos, neg: x.neg };
    });
    const yr = fr.cats.find((c) => c.key === key)!;
    const sorted = [...points].sort((a, b) => b.score - a.score || a.m - b.m);
    const spread = sorted[0].score - sorted[sorted.length - 1].score;
    const flat = spread < 8;
    const bestPts = sorted.slice(0, 2).sort((a, b) => a.m - b.m);
    const worstPts = sorted.slice(-2).sort((a, b) => a.m - b.m);
    const note = (pt: MonthPoint, best: boolean): PeriodNote => {
      const p = plainFromFactors(pt.factors, key, { rating: pt.rating, life });
      const rel = best ? (pt.score >= 55 ? '' : '（相對於全年算是比較順的月份）') : (pt.score < 45 ? '' : '（相對於全年算是比較吃力的月份）');
      // 說明與建議之間補換行，畫面才能一條一條列出來（文字內容不變）
      const text = best ? joinSummary([p.good, rel, p.advice]) : joinSummary([p.caution, rel, p.advice]);
      return { m: pt.m, head: `農曆${pt.label}（${pt.range.text}）`, text, score: pt.score };
    };
    const t: CatTrend = {
      key, label, short, title: `${year}年${chart}${chart.endsWith('走勢圖') ? '' : '走勢圖'}`, year, points, energy: energyOf(yr), flat,
      best: bestPts.map((p) => note(p, true)), worst: worstPts.map((p) => note(p, false)),
      yearFactors: yr.factors, yearScore: yr.score,
      leapNote: leap ? `這一年有閏${MONTH_LABEL[leap - 1].replace('月', '')}月，圖中以正常月份為準，閏月不另列。` : undefined,
      summary: { fortune: '', trouble: '', doGood: '', avoid: '' },
    };
    if (key === '愛情') t.love = { best: loveAdvice(sorted[0], true), worst: loveAdvice(sorted[sorted.length - 1], false) };
    const p = plainFromFactors(yr.factors, key, { rating: yr.rating, life });
    const tier = pickTier(yr.score);
    const [dos, donts] = ((youth && YOUTH_DO_AVOID[key]) || DO_AVOID[key])[tier];
    const trend = flat ? '各月起伏不大，整年的節奏相當平穩。' : `${names(bestPts)}是比較順的時期，${names(worstPts)}則要放慢腳步。`;
    t.summary = {
      fortune: joinSummary([`${year}年${label}整體「${yr.rating}」（${yr.score} 分）。`, p.headline, p.good, trend]),
      trouble: joinSummary([p.caution, flat ? '' : `特別是${names(worstPts)}，容易覺得事情卡卡的。`]),
      doGood: `${list(dos)}。${flat ? '' : `想推進重要的事，優先排在${names(bestPts)}。`}`,
      avoid: `${list(donts)}。${flat ? '' : `${names(worstPts)}盡量不要做重大決定。`}`,
    };
    return t;
  });
}

export const TREND_DISCLAIMER = '以上內容由命盤規則自動推算，僅供參考，不能取代專業的醫療、法律、財務或心理建議。命運握在自己手裡，趨勢只是提醒你什麼時候該積極、什麼時候該放慢。';
export { ratingOf };
