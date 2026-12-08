/**
 * 內建「範例：公眾人物」命盤（唯讀）。生日、出生地、性別與大事件全部來自公開資料，每一筆附來源。
 * 所有人物的出生時辰皆未公開，預設時辰依事件定盤推定（沈伯洋另依本人自述線索取寅時）；畫面上標明推定依據，可自行切換 12 個時辰。
 * 這些命盤不寫進使用者的 localStorage 命盤清單。
 */
import type { EventCategory, Gender, LifeEvent, Profile } from './input';
import type { CatKey } from './fortune';

export type EventDomain = '工作' | '財運' | '愛情婚姻' | '健康' | '家庭' | '名聲官非';
export type Polarity = 'good' | 'bad';
export type DatePrecision = 'day' | 'month' | 'year';

export interface PFEvent {
  id: string;
  /** YYYY-MM-DD；precision 為 month 時取 15 日，year 時取 7 月 1 日 */
  date: string;
  precision: DatePrecision;
  domain: EventDomain;
  polarity: Polarity;
  /** 定盤頁使用的事件類別 */
  appCategory: EventCategory;
  title: string;
  sources: string[];
}

export interface PublicFigure {
  id: string;
  name: string;
  role: string;
  gender: Gender;
  birth: { year: number; month: number; day: number; place: string };
  birthSources: string[];
  /** 公開資料中的出生時辰序號（0 子 … 11 亥）；沒有公開 → null */
  publicHour: number | null;
  /** 測試組：時辰有可靠來源，修改算法前就定稿 */
  holdout?: boolean;
  hourSources?: string[];
  /** 時辰來源的品質：高＝出生紀錄或年譜、中＝本人自述或年表加族譜、低＝單一轉載或傳記轉述 */
  hourQuality?: { level: '高' | '中' | '低'; kind: string };
  /** 華裔但在海外出生（邊界個案，驗證時另列「含／不含」） */
  overseas?: boolean;
  hourNote?: string;
  /** 出生地標準時間（扣掉夏令時間）的鐘點 */
  clock?: [number, number];
  /** 依事件推定的時辰序號（0 子 … 11 亥），由驗證腳本算出後填入 */
  hourIndex: number;
  /** 預設時辰的依據：events 依事件推定（預設）、clue 依本人線索、public 公開來源 */
  hourBasis?: 'events' | 'clue' | 'public';
  /** 本人公開提過、可用來對照的命盤線索（不是時辰） */
  clues?: { text: string; source: string }[];
  notes?: string[];
  events: PFEvent[];
}

export const DOMAIN_CAT: Record<EventDomain, CatKey> = {
  工作: '工作', 財運: '財運', 愛情婚姻: '愛情', 健康: '健康', 家庭: '家庭', 名聲官非: '總運',
};

const W_JH = 'https://en.wikipedia.org/wiki/Jensen_Huang';
const W_NV = 'https://en.wikipedia.org/wiki/Nvidia';
const W_CUDA = 'https://en.wikipedia.org/wiki/CUDA';
const W_SHEN = 'https://zh.wikipedia.org/zh-tw/%E6%B2%88%E4%BC%AF%E6%B4%8B';
const W_LAI = 'https://zh.wikipedia.org/zh-tw/%E8%B3%B4%E6%B8%85%E5%BE%B7';
const W_KO = 'https://zh.wikipedia.org/zh-tw/%E6%9F%AF%E6%96%87%E5%93%B2';
const W_TSAI = 'https://zh.wikipedia.org/zh-tw/%E8%94%A1%E8%8B%B1%E6%96%87';
const W_HKC = 'https://zh.wikipedia.org/zh-tw/%E9%BB%83%E5%9C%8B%E6%98%8C';
const W_WU = 'https://zh.wikipedia.org/zh-tw/%E5%90%B3%E5%AE%97%E6%86%B2';
const W_LUO = 'https://zh.wikipedia.org/zh-tw/%E7%BE%85%E5%BF%97%E7%A5%A5';
const W_MA = 'https://zh.wikipedia.org/zh-tw/%E9%A6%AC%E8%8B%B1%E4%B9%9D';
const W_HO = 'https://zh.wikipedia.org/zh-tw/%E4%BD%95%E6%AC%A3%E7%B4%94';
const W_TC2026 = 'https://zh.wikipedia.org/zh-tw/2026%E5%B9%B4%E8%87%BA%E4%B8%AD%E5%B8%82%E5%B8%82%E9%95%B7%E9%81%B8%E8%88%89';
const W_RECALL = 'https://zh.wikipedia.org/wiki/%E5%A4%A7%E7%BD%B7%E5%85%8D';
const CNA_726 = 'https://www.cna.com.tw/news/aipl/202507265011.aspx';
const CNA_726_LAI = 'https://www.cna.com.tw/news/aipl/202507260239.aspx';
const TVBS_TPE = 'https://news.tvbs.com.tw/politics/4055050';
const TN_TPE = 'https://www.taiwannews.com.tw/zh/news/6481776';
const MIRROR_SHEN = 'https://www.mirrormedia.mg/story/20190427pol006';
const CNA_ADOPT = 'https://www.cna.com.tw/news/acul/202110010186.aspx';

export const PUBLIC_FIGURES: PublicFigure[] = [
  {
    id: 'pf-huang', name: '黃仁勳', role: 'NVIDIA 共同創辦人、執行長', gender: '男',
    birth: { year: 1963, month: 2, day: 17, place: '臺灣臺北' }, birthSources: [W_JH],
    publicHour: null, hourIndex: 9,
    notes: ['維基百科寫「Born February 17, 1963, Taipei」；部分中文資料寫生於臺南，英文維基寫幼年才搬到臺南，此處採臺北。'],
    events: [
      { id: 'jh-1973', date: '1973-07-01', precision: 'year', domain: '家庭', polarity: 'bad', appCategory: '出國', title: '9 歲被送往美國，誤入肯塔基州教養學校，常遭霸凌', sources: [W_JH] },
      { id: 'jh-1984', date: '1984-07-01', precision: 'year', domain: '工作', polarity: 'good', appCategory: '升遷', title: '奧勒岡州立大學電機系以最高榮譽畢業，進入 AMD', sources: [W_JH] },
      { id: 'jh-1985', date: '1985-07-01', precision: 'year', domain: '愛情婚姻', polarity: 'good', appCategory: '婚姻', title: '與大學實驗課搭檔 Lori Mills 結婚', sources: [W_JH] },
      { id: 'jh-1993', date: '1993-04-05', precision: 'day', domain: '工作', polarity: 'good', appCategory: '創業', title: '簽署 NVIDIA 公司章程，創立 NVIDIA 並出任執行長', sources: [W_JH, W_NV] },
      { id: 'jh-1996', date: '1996-07-01', precision: 'year', domain: '財運', polarity: 'bad', appCategory: '財務破耗', title: 'NV1 路線失敗、Sega 換供應商，裁員過半（100 人減到 40 人），瀕臨倒閉', sources: [W_NV, W_JH] },
      { id: 'jh-1997', date: '1997-08-15', precision: 'month', domain: '財運', polarity: 'good', appCategory: '財務進帳', title: 'RIVA 128 上市、四個月賣出約百萬片，公司起死回生', sources: [W_JH, W_NV] },
      { id: 'jh-1999', date: '1999-01-22', precision: 'day', domain: '財運', polarity: 'good', appCategory: '財務進帳', title: 'NVIDIA 在那斯達克掛牌上市', sources: [W_NV] },
      { id: 'jh-2007', date: '2007-02-16', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: 'CUDA 正式發表（SDK 2007-02-15 公開）', sources: [W_CUDA] },
      { id: 'jh-2008', date: '2008-07-15', precision: 'month', domain: '財運', polarity: 'bad', appCategory: '財務破耗', title: '筆電 GPU 瑕疵，提列約 2 億美元損失，9 月遭集體訴訟', sources: [W_NV] },
      { id: 'jh-2022', date: '2022-05-06', precision: 'day', domain: '名聲官非', polarity: 'bad', appCategory: '官司', title: '美國 SEC 指 NVIDIA 未揭露挖礦營收，和解罰款 550 萬美元', sources: [W_NV] },
      { id: 'jh-2023', date: '2023-05-30', precision: 'day', domain: '財運', polarity: 'good', appCategory: '財務進帳', title: 'AI 熱潮，NVIDIA 市值首度觸及 1 兆美元', sources: [W_NV] },
      { id: 'jh-2024', date: '2024-06-15', precision: 'month', domain: '財運', polarity: 'good', appCategory: '財務進帳', title: 'NVIDIA 市值首度達 3 兆美元，個人身家約 1,000 億美元', sources: [W_JH] },
      { id: 'jh-2025', date: '2025-10-15', precision: 'month', domain: '財運', polarity: 'good', appCategory: '財務進帳', title: 'NVIDIA 成為全球第一家市值超過 5 兆美元的公司', sources: [W_JH] },
      { id: 'jh-2026a', date: '2026-11-08', precision: 'day', domain: '愛情婚姻', polarity: 'bad', appCategory: '其他', title: '紐約時報報導後，於內部信承認婚外情', sources: [W_JH] },
      { id: 'jh-2026b', date: '2026-11-11', precision: 'day', domain: '工作', polarity: 'bad', appCategory: '離職', title: '董事會接受其辭去總裁、執行長與董事（11/23 復職）', sources: [W_JH] },
    ],
  },
  {
    id: 'pf-shen', name: '沈伯洋', role: '立法委員、犯罪學者', gender: '男',
    birth: { year: 1982, month: 6, day: 7, place: '臺灣臺北市' }, birthSources: [W_SHEN],
    publicHour: null, hourIndex: 2, hourBasis: 'clue',
    clues: [{ text: '2019 年受訪時自述：「我命宮是七殺，三十五歲以後是破軍。」（沒有說出生時辰）。本站 12 個時辰中只有寅時是命宮七殺、身宮破軍，與這句話相符。', source: MIRROR_SHEN }],
    events: [
      { id: 'sh-1988', date: '1988-07-01', precision: 'year', domain: '家庭', polarity: 'bad', appCategory: '其他', title: '6 歲時父母離婚', sources: [W_SHEN] },
      { id: 'sh-2005', date: '2005-11-15', precision: 'month', domain: '工作', polarity: 'good', appCategory: '考試', title: '考取律師資格', sources: [W_SHEN] },
      { id: 'sh-2017', date: '2017-07-01', precision: 'year', domain: '工作', polarity: 'good', appCategory: '升遷', title: '取得 UC Irvine 博士，回臺任教臺北大學犯罪學研究所', sources: [W_SHEN] },
      { id: 'sh-2019', date: '2019-07-01', precision: 'year', domain: '工作', polarity: 'good', appCategory: '創業', title: '創辦台灣民主實驗室並任理事長', sources: [W_SHEN] },
      { id: 'sh-2021', date: '2021-07-01', precision: 'year', domain: '家庭', polarity: 'good', appCategory: '生子', title: '透過勵馨基金會收養女兒', sources: [W_SHEN, CNA_ADOPT] },
      { id: 'sh-2023', date: '2023-11-15', precision: 'month', domain: '工作', polarity: 'good', appCategory: '升遷', title: '列民進黨不分區立委名單第 2 名', sources: [W_SHEN] },
      { id: 'sh-2024a', date: '2024-01-13', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '當選第 11 屆立法委員', sources: [W_SHEN] },
      { id: 'sh-2024b', date: '2024-05-17', precision: 'day', domain: '健康', polarity: 'bad', appCategory: '意外', title: '國會改革法案衝突中被甩出，輕微腦震盪、肩膀挫傷', sources: [W_SHEN] },
      { id: 'sh-2024c', date: '2024-10-14', precision: 'day', domain: '名聲官非', polarity: 'bad', appCategory: '官司', title: '中共國台辦列為「台獨頑固分子」並制裁', sources: [W_SHEN] },
      { id: 'sh-2025a', date: '2025-04-17', precision: 'day', domain: '家庭', polarity: 'bad', appCategory: '其他', title: '收到揚言傷害妻女的恐嚇信', sources: [W_SHEN] },
      { id: 'sh-2025b', date: '2025-06-05', precision: 'day', domain: '家庭', polarity: 'bad', appCategory: '其他', title: '父親公司遭港媒爆料，其後被國台辦懲戒', sources: [W_SHEN] },
      { id: 'sh-2025c', date: '2025-07-26', precision: 'day', domain: '名聲官非', polarity: 'bad', appCategory: '其他', title: '身為大罷免核心人物，首波 24 案全數未通過', sources: [W_SHEN, CNA_726] },
      { id: 'sh-2025d', date: '2025-10-28', precision: 'day', domain: '名聲官非', polarity: 'bad', appCategory: '官司', title: '重慶市公安局對其「分裂國家」立案偵查', sources: [W_SHEN] },
      { id: 'sh-2026a', date: '2026-05-13', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '民進黨徵召參選臺北市長', sources: [W_SHEN] },
      { id: 'sh-2026b', date: '2026-11-28', precision: 'day', domain: '工作', polarity: 'bad', appCategory: '離職', title: '臺北市長落選（45.69%，蔣萬安 53.72%）', sources: [TVBS_TPE, TN_TPE] },
    ],
  },
  {
    id: 'pf-lai', name: '賴清德', role: '中華民國總統', gender: '男',
    birth: { year: 1959, month: 10, day: 6, place: '臺灣臺北縣萬里鄉（今新北市萬里區）' }, birthSources: [W_LAI],
    publicHour: null, hourIndex: 10,
    notes: ['網路上有丑時、寅時、申時、辰時等推測，皆無本人或官方公開出處，這裡不採用。'],
    events: [
      { id: 'lai-1960', date: '1960-01-08', precision: 'day', domain: '家庭', polarity: 'bad', appCategory: '親人過世', title: '出生 95 天時，父親在礦坑一氧化碳中毒過世', sources: [W_LAI] },
      { id: 'lai-1994', date: '1994-07-01', precision: 'year', domain: '工作', polarity: 'good', appCategory: '升遷', title: '任陳定南省長選舉醫師後援會總召，踏入政壇', sources: [W_LAI] },
      { id: 'lai-1998', date: '1998-07-01', precision: 'year', domain: '工作', polarity: 'good', appCategory: '升遷', title: '當選臺南市立法委員', sources: [W_LAI] },
      { id: 'lai-2010', date: '2010-11-27', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '當選改制後首任臺南市長', sources: [W_LAI] },
      { id: 'lai-2014', date: '2014-11-29', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '連任臺南市長', sources: [W_LAI] },
      { id: 'lai-2015', date: '2015-08-28', precision: 'day', domain: '名聲官非', polarity: 'bad', appCategory: '其他', title: '登革熱疫情，在議會表示「要負最大責任」', sources: [W_LAI] },
      { id: 'lai-2017', date: '2017-09-08', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '就任行政院長', sources: [W_LAI] },
      { id: 'lai-2018', date: '2018-11-24', precision: 'day', domain: '工作', polarity: 'bad', appCategory: '離職', title: '九合一民進黨慘敗，請辭行政院長（2019-01 內閣總辭）', sources: [W_LAI] },
      { id: 'lai-2019', date: '2019-06-15', precision: 'month', domain: '工作', polarity: 'bad', appCategory: '其他', title: '總統黨內初選民調輸給蔡英文', sources: [W_LAI] },
      { id: 'lai-2020', date: '2020-01-11', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '當選副總統', sources: [W_LAI] },
      { id: 'lai-2023', date: '2023-01-15', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '當選民進黨主席', sources: [W_LAI] },
      { id: 'lai-2024', date: '2024-01-13', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '以 40.05% 當選總統', sources: [W_LAI] },
      { id: 'lai-2025a', date: '2025-07-26', precision: 'day', domain: '名聲官非', polarity: 'bad', appCategory: '其他', title: '大罷免首波 24 案全數未通過，被視為對執政的不信任', sources: [CNA_726_LAI, W_RECALL] },
      { id: 'lai-2025b', date: '2025-12-15', precision: 'month', domain: '名聲官非', polarity: 'bad', appCategory: '官司', title: '藍白立委對其發起彈劾案', sources: [W_LAI] },
      { id: 'lai-2026', date: '2026-05-15', precision: 'month', domain: '名聲官非', polarity: 'good', appCategory: '官司', title: '彈劾案在立法院未達門檻、不通過', sources: [W_LAI] },
    ],
  },
  {
    id: 'pf-ko', name: '柯文哲', role: '前臺北市市長、台灣民眾黨前主席', gender: '男',
    birth: { year: 1959, month: 8, day: 6, place: '臺灣新竹市' }, birthSources: [W_KO],
    publicHour: null, hourIndex: 3,
    notes: ['公開傳記與維基百科均未載明出生時辰；網路流傳的戌時等說法皆屬坊間推測，無本人或官方出處，這裡不採用。'],
    events: [
      { id: 'ko-1991', date: '1991-01-14', precision: 'day', domain: '愛情婚姻', polarity: 'good', appCategory: '婚姻', title: '與陳佩琪結婚', sources: [W_KO] },
      { id: 'ko-2011', date: '2011-08-24', precision: 'day', domain: '名聲官非', polarity: 'bad', appCategory: '官司', title: '臺大醫院愛滋器捐疏失案遭調查與懲處', sources: [W_KO] },
      { id: 'ko-2014', date: '2014-11-29', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '以無黨籍身分當選第 6 屆臺北市市長', sources: [W_KO] },
      { id: 'ko-2018', date: '2018-11-24', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '九合一大選連任臺北市市長', sources: [W_KO] },
      { id: 'ko-2019', date: '2019-08-06', precision: 'day', domain: '工作', polarity: 'good', appCategory: '創業', title: '創立台灣民眾黨並出任首任黨主席', sources: [W_KO] },
      { id: 'ko-2024a', date: '2024-01-13', precision: 'day', domain: '工作', polarity: 'bad', appCategory: '離職', title: '代表台灣民眾黨參選 2024 總統選舉落敗', sources: [W_KO] },
      { id: 'ko-2024b', date: '2024-09-05', precision: 'day', domain: '名聲官非', polarity: 'bad', appCategory: '官司', title: '京華城案遭臺北地方法院裁定羈押禁見', sources: [W_KO] },
      { id: 'ko-2024c', date: '2024-12-26', precision: 'day', domain: '名聲官非', polarity: 'bad', appCategory: '官司', title: '臺北地檢署依貪污、公益侵占及背信等罪起訴並求刑 28 年 6 月', sources: [W_KO] },
      { id: 'ko-2025a', date: '2025-02-17', precision: 'day', domain: '家庭', polarity: 'bad', appCategory: '親人過世', title: '父親柯承發病逝', sources: [W_KO] },
      { id: 'ko-2025b', date: '2025-09-08', precision: 'day', domain: '名聲官非', polarity: 'good', appCategory: '其他', title: '羈押 363 天後獲 7,000 萬元交保並限制出境出海', sources: [W_KO] },
      { id: 'ko-2026', date: '2026-03-26', precision: 'day', domain: '名聲官非', polarity: 'bad', appCategory: '官司', title: '臺北地方法院一審依收賄、公益侵占與背信等罪判處有期徒刑 17 年、褫奪公權 6 年', sources: [W_KO] },
    ],
  },
  {
    id: 'pf-tsai', name: '蔡英文', role: '前中華民國總統', gender: '女',
    birth: { year: 1956, month: 8, day: 31, place: '臺灣臺北市中山區' }, birthSources: [W_TSAI],
    publicHour: null, hourIndex: 3,
    notes: ['維基百科與公開傳記未載明出生時辰，預設時辰依公開事件推定，可自行切換 12 時辰對照。'],
    events: [
      { id: 'tsai-1984', date: '1984-07-01', precision: 'year', domain: '工作', polarity: 'good', appCategory: '考試', title: '取得英國倫敦政治經濟學院法學博士，返臺任教政大', sources: [W_TSAI] },
      { id: 'tsai-2000', date: '2000-05-20', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '出任行政院大陸委員會主任委員', sources: [W_TSAI] },
      { id: 'tsai-2006a', date: '2006-01-25', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '出任行政院副院長', sources: [W_TSAI] },
      { id: 'tsai-2006b', date: '2006-07-07', precision: 'day', domain: '家庭', polarity: 'bad', appCategory: '親人過世', title: '父親蔡潔生逝世', sources: [W_TSAI] },
      { id: 'tsai-2008', date: '2008-05-18', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '當選第 12 屆民主進步黨主席', sources: [W_TSAI] },
      { id: 'tsai-2010', date: '2010-11-27', precision: 'day', domain: '工作', polarity: 'bad', appCategory: '離職', title: '參選第 1 屆新北市長落選', sources: [W_TSAI] },
      { id: 'tsai-2012', date: '2012-01-14', precision: 'day', domain: '工作', polarity: 'bad', appCategory: '離職', title: '參選第 13 任總統落選，請辭民進黨主席', sources: [W_TSAI] },
      { id: 'tsai-2014', date: '2014-05-25', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '第三度當選民進黨主席，同年底九合一選舉大勝', sources: [W_TSAI] },
      { id: 'tsai-2016', date: '2016-01-16', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '當選第 14 任中華民國總統', sources: [W_TSAI] },
      { id: 'tsai-2018a', date: '2018-03-03', precision: 'day', domain: '家庭', polarity: 'bad', appCategory: '親人過世', title: '母親張金鳳辭世', sources: [W_TSAI] },
      { id: 'tsai-2018b', date: '2018-11-24', precision: 'day', domain: '工作', polarity: 'bad', appCategory: '離職', title: '九合一選舉敗選，請辭民進黨主席', sources: [W_TSAI] },
      { id: 'tsai-2020', date: '2020-01-11', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '以 817 萬餘票連任第 15 任總統', sources: [W_TSAI] },
      { id: 'tsai-2022', date: '2022-11-26', precision: 'day', domain: '工作', polarity: 'bad', appCategory: '離職', title: '九合一選舉敗選，請辭民進黨主席', sources: [W_TSAI] },
    ],
  },
  {
    id: 'pf-kuochang', name: '黃國昌', role: '台灣民眾黨主席、前立法委員', gender: '男',
    birth: { year: 1973, month: 8, day: 19, place: '臺灣臺北縣汐止鎮（今新北市汐止區）' }, birthSources: [W_HKC],
    publicHour: null, hourIndex: 3,
    notes: ['公開資料未載明出生時辰，預設時辰依公開事件推定，可自行切換 12 時辰對照。'],
    events: [
      { id: 'hkc-1995', date: '1995-07-01', precision: 'year', domain: '工作', polarity: 'good', appCategory: '考試', title: '臺大法律系畢業，同年通過司法官特考與律師高考', sources: [W_HKC] },
      { id: 'hkc-2002', date: '2002-07-01', precision: 'year', domain: '工作', polarity: 'good', appCategory: '考試', title: '取得美國康乃爾大學法學博士學位返臺', sources: [W_HKC] },
      { id: 'hkc-2006', date: '2006-07-01', precision: 'year', domain: '工作', polarity: 'good', appCategory: '升遷', title: '出任中央研究院法律學研究所研究員', sources: [W_HKC] },
      { id: 'hkc-2015', date: '2015-01-25', precision: 'day', domain: '工作', polarity: 'good', appCategory: '創業', title: '參與創立時代力量並出任黨主席', sources: [W_HKC] },
      { id: 'hkc-2016', date: '2016-01-16', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '當選第 9 屆立法委員（新北市第十二選區）', sources: [W_HKC] },
      { id: 'hkc-2017', date: '2017-12-16', precision: 'day', domain: '名聲官非', polarity: 'good', appCategory: '其他', title: '罷免案投票未達同意門檻，保住立委席次', sources: [W_HKC] },
      { id: 'hkc-2019', date: '2019-01-21', precision: 'day', domain: '工作', polarity: 'bad', appCategory: '離職', title: '宣布辭去時代力量黨主席', sources: [W_HKC] },
      { id: 'hkc-2020', date: '2020-01-11', precision: 'day', domain: '工作', polarity: 'bad', appCategory: '離職', title: '列時代力量不分區第 4 名落選，卸任立委', sources: [W_HKC] },
      { id: 'hkc-2024', date: '2024-01-13', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '代表台灣民眾黨當選第 11 屆不分區立委並任黨團總召', sources: [W_HKC] },
      { id: 'hkc-2025', date: '2025-02-15', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '當選台灣民眾黨主席', sources: [W_HKC] },
      { id: 'hkc-2026', date: '2026-02-01', precision: 'day', domain: '工作', polarity: 'bad', appCategory: '離職', title: '依民眾黨兩年條款辭去立委，後續藍白新北市長整合未獲提名', sources: [W_HKC] },
    ],
  },
  {
    id: 'pf-wu', name: '吳宗憲', role: '主持人、歌手、節目製作人', gender: '男',
    birth: { year: 1962, month: 9, day: 26, place: '臺灣臺南市中西區' }, birthSources: [W_WU],
    publicHour: null, hourIndex: 4,
    notes: ['公開資料未載明出生時辰，預設時辰依公開事件推定，可自行切換 12 時辰對照。'],
    events: [
      { id: 'wu-1987', date: '1987-05-15', precision: 'month', domain: '工作', polarity: 'good', appCategory: '升遷', title: '發行首張個人專輯《是不是這樣的夜晚你才會這樣的想起我》正式出道', sources: [W_WU] },
      { id: 'wu-1990', date: '1990-07-01', precision: 'year', domain: '愛情婚姻', polarity: 'good', appCategory: '婚姻', title: '與張葳葳結婚', sources: [W_WU] },
      { id: 'wu-1994', date: '1994-11-26', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '以《真心換絕情》獲第 6 屆金曲獎最佳方言歌曲男演唱人獎', sources: [W_WU] },
      { id: 'wu-2005', date: '2005-04-18', precision: 'day', domain: '健康', polarity: 'bad', appCategory: '意外', title: '凌晨於臺北市光復南路遭不明人士毆打受傷就醫', sources: [W_WU] },
      { id: 'wu-2008', date: '2008-10-31', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '以《我猜我猜我猜猜猜》獲第 43 屆金鐘獎娛樂綜藝節目主持人獎', sources: [W_WU] },
      { id: 'wu-2013', date: '2013-12-27', precision: 'day', domain: '名聲官非', polarity: 'bad', appCategory: '官司', title: '聯明案一審依違反證交法判刑 1 年 10 月、緩刑 3 年並罰款 300 萬元', sources: [W_WU] },
      { id: 'wu-2016a', date: '2016-06-15', precision: 'month', domain: '名聲官非', polarity: 'bad', appCategory: '官司', title: '聯明案高院駁回上訴，全案判刑緩刑定讞', sources: [W_WU] },
      { id: 'wu-2016b', date: '2016-10-08', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '與長女吳姍儒以《小明星大跟班》獲第 51 屆金鐘獎綜藝節目主持人獎', sources: [W_WU] },
      { id: 'wu-2017', date: '2017-09-30', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '以《綜藝玩很大》獲第 52 屆金鐘獎益智及實境節目主持人獎', sources: [W_WU] },
      { id: 'wu-2018', date: '2018-10-06', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '以《綜藝玩很大》連莊第 53 屆金鐘獎益智及實境節目主持人獎', sources: [W_WU] },
      { id: 'wu-2023', date: '2023-10-20', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '以《綜藝大熱門》獲第 58 屆金鐘獎綜藝節目主持人獎', sources: [W_WU] },
    ],
  },
  {
    id: 'pf-luo', name: '羅志祥', role: '歌手、主持人、演員', gender: '男',
    birth: { year: 1979, month: 7, day: 30, place: '臺灣基隆市' }, birthSources: [W_LUO],
    publicHour: null, hourIndex: 10,
    notes: ['公開資料未載明出生時辰，預設時辰依公開事件推定，可自行切換 12 時辰對照。'],
    events: [
      { id: 'luo-1996', date: '1996-07-01', precision: 'year', domain: '工作', polarity: 'good', appCategory: '升遷', title: '組成偶像團體「四大天王」正式出道', sources: [W_LUO] },
      { id: 'luo-2003', date: '2003-12-05', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '發行首張個人專輯《Show Time》展開個人歌手生涯', sources: [W_LUO] },
      { id: 'luo-2005a', date: '2005-07-15', precision: 'month', domain: '家庭', polarity: 'bad', appCategory: '親人過世', title: '父親羅忠慶因肝癌病逝', sources: [W_LUO] },
      { id: 'luo-2005b', date: '2005-11-18', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '成為首位登上臺北小巨蛋開個人演唱會的流行歌手', sources: [W_LUO] },
      { id: 'luo-2006', date: '2006-07-01', precision: 'year', domain: '財運', polarity: 'good', appCategory: '創業', title: '創立個人潮流品牌 STAGE', sources: [W_LUO] },
      { id: 'luo-2010', date: '2010-01-15', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '發行《羅生門》開啟連續四年臺灣唱片年度銷售總冠軍紀錄', sources: [W_LUO] },
      { id: 'luo-2015', date: '2015-06-14', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '固定演出《極限挑戰》，兩岸人氣再度攀升', sources: [W_LUO] },
      { id: 'luo-2017', date: '2017-09-30', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '以《娛樂百分百》獲第 52 屆金鐘獎綜藝節目主持人獎', sources: [W_LUO] },
      { id: 'luo-2020', date: '2020-04-23', precision: 'day', domain: '愛情婚姻', polarity: 'bad', appCategory: '其他', title: '與周揚青分手並爆發感情風波，演藝事業全面停擺', sources: [W_LUO] },
      { id: 'luo-2022', date: '2022-01-01', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '於花蓮跨年晚會壓軸登臺復出，重啟個人演出與演唱會', sources: [W_LUO] },
    ],
  },
  {
    id: 'pf-ma', name: '馬英九', role: '前中華民國總統', gender: '男',
    birth: { year: 1950, month: 7, day: 13, place: '英屬香港九龍（1 歲移居臺灣）' }, birthSources: [W_MA],
    publicHour: null, hourIndex: 7,
    notes: ['公開傳記與維基百科未載明出生時辰，預設時辰依公開事件推定，可自行切換 12 時辰對照。'],
    events: [
      { id: 'ma-1977', date: '1977-08-20', precision: 'day', domain: '愛情婚姻', polarity: 'good', appCategory: '婚姻', title: '與周美青於美國紐約結婚', sources: [W_MA] },
      { id: 'ma-1981', date: '1981-07-01', precision: 'year', domain: '工作', polarity: 'good', appCategory: '考試', title: '取得哈佛大學法學博士，返臺任蔣經國英文秘書', sources: [W_MA] },
      { id: 'ma-1993', date: '1993-02-27', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '出任法務部部長', sources: [W_MA] },
      { id: 'ma-1998', date: '1998-12-05', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '當選第 2 屆直轄市臺北市長', sources: [W_MA] },
      { id: 'ma-2005a', date: '2005-07-16', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '當選中國國民黨主席', sources: [W_MA] },
      { id: 'ma-2005b', date: '2005-11-01', precision: 'day', domain: '家庭', polarity: 'bad', appCategory: '親人過世', title: '父親馬鶴凌病逝', sources: [W_MA] },
      { id: 'ma-2007', date: '2007-02-13', precision: 'day', domain: '名聲官非', polarity: 'bad', appCategory: '官司', title: '特別費案遭臺北地檢署起訴，宣布辭去國民黨主席', sources: [W_MA] },
      { id: 'ma-2008a', date: '2008-03-22', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '以 765 萬餘票當選第 12 任中華民國總統', sources: [W_MA] },
      { id: 'ma-2008b', date: '2008-04-24', precision: 'day', domain: '名聲官非', polarity: 'good', appCategory: '官司', title: '特別費案三審無罪定讞', sources: [W_MA] },
      { id: 'ma-2012', date: '2012-01-14', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '連任第 13 任中華民國總統', sources: [W_MA] },
      { id: 'ma-2014a', date: '2014-05-02', precision: 'day', domain: '家庭', polarity: 'bad', appCategory: '親人過世', title: '母親秦厚修病逝', sources: [W_MA] },
      { id: 'ma-2014b', date: '2014-11-29', precision: 'day', domain: '工作', polarity: 'bad', appCategory: '離職', title: '九合一選舉國民黨敗選，辭去黨主席', sources: [W_MA] },
      { id: 'ma-2018', date: '2018-07-10', precision: 'day', domain: '名聲官非', polarity: 'bad', appCategory: '官司', title: '三中案遭臺北地檢署起訴（後歷審無罪定讞）', sources: [W_MA] },
    ],
  },
  {
    id: 'pf-ho', name: '何欣純', role: '臺中市長、前立法委員', gender: '女',
    birth: { year: 1973, month: 12, day: 18, place: '臺灣臺中縣大里鄉（今臺中市大里區）' }, birthSources: [W_HO],
    publicHour: null, hourIndex: 4,
    notes: ['公開資料未載明出生時辰，預設時辰依公開事件推定，可自行切換 12 時辰對照。'],
    events: [
      { id: 'ho-1998', date: '1998-01-24', precision: 'day', domain: '工作', polarity: 'bad', appCategory: '離職', title: '以無黨籍首度參選臺中縣議員落選', sources: [W_HO] },
      { id: 'ho-2002', date: '2002-01-26', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '代表民進黨當選第 15 屆臺中縣議員', sources: [W_HO] },
      { id: 'ho-2005', date: '2005-12-03', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '連任第 16 屆臺中縣議員', sources: [W_HO] },
      { id: 'ho-2010', date: '2010-11-27', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '當選升格後第 1 屆臺中市議員並獲選區最高票', sources: [W_HO] },
      { id: 'ho-2012', date: '2012-01-14', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '當選第 8 屆立法委員（臺中市第七選區）', sources: [W_HO] },
      { id: 'ho-2016', date: '2016-01-16', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '連任第 9 屆立法委員', sources: [W_HO] },
      { id: 'ho-2020', date: '2020-01-11', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '以 149,538 票連任第 10 屆立法委員，獲全國區域立委最高票', sources: [W_HO] },
      { id: 'ho-2024', date: '2024-01-13', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '連任第 11 屆立法委員（立委四連霸）', sources: [W_HO] },
      { id: 'ho-2025', date: '2025-10-15', precision: 'month', domain: '工作', polarity: 'good', appCategory: '升遷', title: '獲民進黨徵召參選 2026 年臺中市長', sources: [W_HO] },
      { id: 'ho-2026', date: '2026-11-28', precision: 'day', domain: '工作', polarity: 'good', appCategory: '升遷', title: '以 50.68% 得票率當選第 5 屆臺中市長', sources: [W_TC2026, W_HO] },
    ],
  },
];

export const isPublicFigureId = (id: string) => id.startsWith('pf-');

export function figureById(id: string): PublicFigure | undefined {
  return PUBLIC_FIGURES.find((f) => f.id === id);
}

/** 轉成命盤用的 Profile（唯讀，不存 localStorage）。hour 可覆寫推定時辰。 */
export function figureProfile(f: PublicFigure, hourIndex = f.hourIndex): Profile {
  const clock = f.clock && hourIndex === f.publicHour ? f.clock : hourIndex === 0 ? [0, 30] : [hourIndex * 2, 0];
  const events: LifeEvent[] = f.events.map((e) => ({ id: e.id, date: e.date.split('-').map(Number).join('-'), category: e.appCategory, precision: e.precision, polarity: e.polarity, cat: DOMAIN_CAT[e.domain] as LifeEvent['cat'], note: e.precision === 'year' ? `${e.title}（只知年份，日期以 7 月 1 日代入）` : e.precision === 'month' ? `${e.title}（只知月份，以 15 日代入）` : e.title }));
  return {
    id: f.id, name: `範例：${f.name}`, gender: f.gender, calendar: 'solar',
    year: f.birth.year, month: f.birth.month, day: f.birth.day, hour: clock[0], minute: clock[1],
    ziRule: 'zi23', timeIndexOverride: hourIndex, events,
  };
}
