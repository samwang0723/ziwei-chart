/**
 * 白話分析：把與評分相同的星曜／四化／干支因子，編成「好的地方／要注意／建議」。
 * 用詞避開宿命與驚嚇，專有名詞若出現會隨句解釋。
 */
import { factorMag as fm } from './factorMag';
import type { Factor, CatKey } from './fortune';
import type { ZChart, Horo } from './ziwei';
import { opposite, starLocator } from './ziwei';
import { SIHUA, HUA, LUCKY, SHA, STEM_ELEMENT, BRANCH_ELEMENT } from './consts';
import type { BaZi } from './bazi';
import { tenGod, tenGodOfBranch, GOD_GROUP, relationsBetween } from './bazi';
import { LUNAR_MONTH_CN } from './consts';
import { adaptTalk, domainOf, catDisplayLabel, HEALTH_DISCLAIMER, type LifeContext } from './life';
import { PALACE_PLAIN, MINOR_PLAIN, PATTERN_PLAIN } from '../kb/plainText';

export interface PlainTalk {
  good: string;
  caution: string;
  advice: string;
  headline: string;
}

export interface Overview {
  headline: string;
  reminders: string[];
}

type Snip = { good?: string; caution?: string; tip?: string };

const CAT_DOMAIN: Record<CatKey, string> = {
  總運: '整體步調與心情',
  工作: '工作與職涯',
  財運: '金錢往來與花費',
  愛情: '感情與親密關係',
  健康: '身體與作息',
  家庭: '父母、子女與手足',
  人際: '朋友、同事與合作',
  出行: '外出、奔波與搬家移動',
  父母: '與長輩、上司的互動',
  子女: '孩子、晚輩或帶人的責任',
};

/** 十四主星：生活裡實際會碰到的面向，依類別給具體說法 */
const STAR: Record<string, { who: string; area: Partial<Record<CatKey | '福德' | '田宅', Snip>> & { all?: Snip } }> = {
  紫微: { who: '帶領導氣質的紫微', area: {
    工作: { good: '比較容易被託付做決定，或在團隊裡被看見', caution: '容易一把抓，也容易被期待過多', tip: '把權責寫清楚，該授權就授權' },
    愛情: { good: '對方會感受到你的穩定與安全感', caution: '太要主導時，親密關係會變得像在開會', tip: '留一些不必完美的相處時間' },
    all: { good: '你比較有主導權，事情較能照你的節奏走', caution: '責任感太重時，會把自己繃得很緊', tip: '先排出真正重要的兩三件事' },
  } },
  天機: { who: '主思考與策劃的天機', area: {
    工作: { good: '適合規劃、協調與想辦法', caution: '想太多、改太多，執行會卡住', tip: '先定一個可執行的版本，再微調' },
    愛情: { good: '願意溝通、也善於想對方的感受', caution: '想得太細時，容易在心裡疊加太多猜測', tip: '有疑慮就直接問，少在心裡演對白' },
    all: { good: '腦袋轉得快，變化裡也能找到路', caution: '思緒一多就容易反覆', tip: '把想法寫下來，再決定下一步' },
  } },
  太陽: { who: '主公開場合與名聲的太陽', area: {
    工作: { good: '適合簡報、對外與被看見的工作', caution: '曝光增加時也較容易被檢視', tip: '公開發言前先核對事實與語氣' },
    父母: { good: '與父親或長輩、主管的往來較有光彩', caution: '面子問題容易放大', tip: '意見不合時改私下談' },
    健康: { good: '精神較振奮', caution: '眼目、血壓或過勞要留意', tip: '白天事情排滿也要留休息' },
    all: { good: '人緣與公開機會較明顯', caution: '太出風頭時也容易惹來閒話', tip: '表現歸表現，功勞記得分享' },
  } },
  武曲: { who: '主務實與金錢事務的武曲', area: {
    財運: { good: '較適合談收入、投資與把帳目理清', caution: '現金流或借款條件要盯緊，別只看表面數字', tip: '大額決定先列收支再下手' },
    工作: { good: '適合處理具體、可計算的任務', caution: '語氣一硬，協調就容易冷場', tip: '談條件時先對齊目標再談數字' },
    all: { good: '做事乾脆，較能把資源落到實處', caution: '過於計較時，關係會變緊', tip: '重要的數字都留書面紀錄' },
  } },
  天同: { who: '主安逸與情理的天同', area: {
    工作: { good: '適合協調、服務與讓氣氛變好的角色', caution: '容易嫌麻煩、不夠積極', tip: '把截止日期寫死，分小步完成' },
    愛情: { good: '相處溫和，對方較有被照顧的感覺', caution: '太好說話時，需求會被忽略', tip: '喜歡什麼、受不了什麼，說明白' },
    福德: { good: '心境較鬆，比較懂得享受', caution: '懶散時會拖累進度', tip: '玩歸玩，固定一件每日必做的事' },
    all: { good: '節奏比較柔，人際摩擦較少', caution: '安逸過頭會錯過時機', tip: '舒適之餘，仍保留一點推進力' },
  } },
  廉貞: { who: '主原則與情感濃度的廉貞', area: {
    工作: { good: '對品質與對錯很敏銳，能把關', caution: '容易因原則起爭執，辦公室是非也較多', tip: '爭議先對事、少在群組公開批評' },
    愛情: { good: '感情認真、有熱情', caution: '吃醋或情緒一來，話會比較傷人', tip: '激動時先暫停，隔天再談' },
    all: { good: '熱情與行動力都夠', caution: '情緒波動會連帶影響判斷', tip: '重要決定不要在情緒高漲時拍板' },
  } },
  天府: { who: '主穩妥與庫藏的天府', area: {
    財運: { good: '較能存住錢、守住既有成果', caution: '過於保守，可能錯過該投入的機會', tip: '先保留安全水位，再做小額嘗試' },
    田宅: { good: '家宅與資產較有安定感', caution: '房子、保險或合約條款要看仔細', tip: '大額固定支出先比較再簽' },
    all: { good: '整體求穩，有基本盤可依', caution: '變通不夠時會顯得被動', tip: '穩健之中留一個彈性方案' },
  } },
  太陰: { who: '主細膩與內在感受的太陰', area: {
    財運: { good: '適合細水長流的收入與理財規劃', caution: '帳目或私下往來不夠透明時，容易心煩', tip: '收支分開記，避免口頭約定' },
    愛情: { good: '體貼、觀察入微', caution: '容易想太多、情緒放在心裡', tip: '不安時說出來，讓對方有機會解釋' },
    健康: { good: '適合調養、放慢', caution: '睡眠、腸胃與情緒性疲勞要顧', tip: '固定睡眠時間，少熬夜處理心事' },
    all: { good: '心思細、計畫周到', caution: '敏感時會把氣氛讀得比實際更重', tip: '先核對事實，再決定要不要擔心' },
  } },
  貪狼: { who: '主社交、學習與慾望的貪狼', area: {
    工作: { good: '人脈與新機會較活絡，適合拓展', caution: '目標一多就容易分心，也較容易應酬過頭', tip: '每週只鎖定一個最重要的機會' },
    愛情: { good: '魅力與新鮮感增加，認識新朋友的機會較多', caution: '界線一鬆，容易讓另一半不安，或自己承諾過多', tip: '邀約與承諾先想清楚再說出口' },
    財運: { good: '多元收入或交際裡可能帶到機會', caution: '忍不住想花錢、想試新投資', tip: '娛樂與投資分開預算' },
    all: { good: '生活較熱鬧，學習與嘗試的慾望強', caution: '欲望一多，節奏會亂', tip: '玩得開心，但把底線先講好' },
  } },
  巨門: { who: '主說話、訊息與談判的巨門', area: {
    工作: { good: '適合簡報、談判、寫作或把事情說清楚', caution: '話容易被聽成別的意思，跟主管、同事的溝通特別要小心合約與會議紀錄', tip: '重要約定都寫下來，會議後寄一句確認，少傳未經證實的閒話' },
    人際: { good: '有話直說，問題比較容易被攤開來談', caution: '語氣稍尖就容易變成口角或誤會', tip: '先複述對方的意思，再表達自己的立場' },
    愛情: { good: '願意深談，關係裡的話可以說開', caution: '一句話講重了，對方會記很久', tip: '批評改成具體請求，避免翻舊帳' },
    父母: { good: '可以把想法跟長輩或上司談開', caution: '文書、證明或口頭交代容易出差錯', tip: '對上溝通用書面再確認一次' },
    all: { good: '表達與資訊流通對你有利', caution: '口舌、訊息誤傳是最常見的卡關點', tip: '先寫再送、先核對再轉傳' },
  } },
  天相: { who: '主協調與服務的天相', area: {
    工作: { good: '適合輔助、整合與把關流程', caution: '兩邊討好時，自己的立場會變模糊', tip: '幫忙之前先問清楚範圍與截止日' },
    人際: { good: '別人願意找你調和衝突', caution: '容易被拜託過量', tip: '不會的事情要早說，不要默默攬下' },
    all: { good: '處事圓融，容易成為可靠的幫手', caution: '界線不清就容易累', tip: '先顧好自己的本職，再伸出援手' },
  } },
  天梁: { who: '主貴人、提醒與照顧的天梁', area: {
    工作: { good: '容易遇到提點你的前輩，或自己成為別人的依靠', caution: '勸告一多，聽的人會覺得被管', tip: '建議點到為止，讓對方自己做決定' },
    健康: { good: '有警覺、也較肯調理', caution: '容易想太多而緊張', tip: '不適就就醫檢查，不要自己嚇自己' },
    父母: { good: '與長輩的緣分、照顧責任較明顯', caution: '長輩健康或意見可能成為心事', tip: '定期關心，但不必把所有責任扛在一個人身上' },
    all: { good: '身邊較有人可問、也較能照應他人', caution: '操心過度會變成就誼壓力', tip: '該提醒就提醒，結果不必全由你負責' },
  } },
  七殺: { who: '主行動與突破的七殺', area: {
    工作: { good: '適合扛專案、處理急件與打開局面', caution: '行動太快時，細節與協調會跟不上', tip: '衝之前先跟相關的人同步一次' },
    出行: { good: '適合出差、改換環境', caution: '行程變動大，交通與安全要預留時間', tip: '出發前把備案想好' },
    健康: { good: '體力與鬥志較旺', caution: '容易硬撐、外傷或睡眠不足', tip: '運動可以，但不逞強' },
    all: { good: '執行力強，變化裡也能往前走', caution: '衝動時容易與人硬碰硬', tip: '重大行動隔一夜再決定' },
  } },
  破軍: { who: '主重整與變化的破軍', area: {
    工作: { good: '適合改革、轉換跑道或結束舊專案再開新的', caution: '變動太急，團隊或客戶會跟不上', tip: '先列出要保留的，再動手調整' },
    財運: { good: '有機會汰換投資或改變賺錢方式', caution: '為了求新而大額進出，容易不穩', tip: '變動先小規模試，不要一次清空' },
    田宅: { good: '適合整修、搬遷或重新安排空間', caution: '搬家或房屋合約的細節不可省', tip: '驗屋、點交都留清單' },
    all: { good: '有勇氣把不適合的放下，迎來新局面', caution: '破舊之後若沒計劃，空窗會讓人焦慮', tip: '先想好下一步，再結束舊的' },
  } },
};

const HUA_HINT: Record<string, { goodLead: string; cautionLead: string }> = {
  祿: { goodLead: '帶來實際的好處與機會', cautionLead: '' },
  權: { goodLead: '讓你更有主導權，也更需要出力', cautionLead: '主導權變大時，摩擦也可能跟著來' },
  科: { goodLead: '帶來名聲、貴人，或讓事情比較好化解', cautionLead: '' },
  忌: { goodLead: '', cautionLead: '這件事會特別讓你操心，溝通與計劃也比較容易卡住' },
};

const FLOW_SNIP: Record<string, Snip> = {
  羊: { caution: '過程較容易碰到阻礙、爭執或拖延', tip: '預留緩衝時間，衝突當下先不要回擊' },
  陀: { caution: '事情可能拖、或感覺被纏住', tip: '把截止日提前，拆成小步驟比較不容易卡住' },
  祿: { good: '較有實質收穫或順水推舟的機會', tip: '把握眼前看得見的機會即可，不必一次全押' },
  魁: { good: '較容易遇見肯幫忙的人', tip: '主動打招呼、把需求說具體' },
  鉞: { good: '貴人運不錯，關鍵時有人拉一把', tip: '記得感謝與回報，關係才會長' },
  昌: { good: '文書、考試、表達比較順', tip: '重要文字多校對一次再送出' },
  曲: { good: '創意與溝通的管道較開', tip: '適合提案、寫作或協調，但別只靠臨場發揮' },
  馬: { good: '移動、出差或環境改變的機會增加', caution: '奔波變多，行程容易疊在一起', tip: '出發與轉換前提早確認時間與證件' },
  鸞: { good: '喜慶、聚會或好消息的機會較多', tip: '社交可以開心參加，約定仍要講清楚' },
  喜: { good: '氣氛較輕鬆，有值得開心的事', tip: '開心之餘，別忽略後續要處理的細節' },
};

const BAZI_SNIP: Record<string, Snip> = {
  喜用: { good: '這段時間的氣場跟你比較合，做事較順手', tip: '適合推進原本就在進行的計劃' },
  忌神: { caution: '節奏可能不太對味，硬衝容易累', tip: '先把範圍縮小，完成一件再加一件' },
  官殺: { good: '職位、責任或被看見的機會被放大', caution: '壓力與考核感也會上來', tip: '把交付事項列成清單，定期回報進度' },
  印: { good: '較容易得到上司、長輩或資格上的支持', tip: '主動請益，把問題問具體' },
  食傷: { good: '適合表現創意、技術或把想法說出來', caution: '意見太直時，容易跟主管或規則唱反調', tip: '提案先對齊目標，再講改進方式' },
  財: { good: '進帳、談錢或資源往來的機會較明顯', caution: '看得見的錢也伴隨著要付出的時間與責任', tip: '先問自己能不能承接，再答應條件' },
  比劫: { good: '朋友、同事或同行會更常出現', caution: '競爭、分帳或被借錢的情況也較容易發生', tip: '合夥與借貸都寫清楚，避免口頭交情' },
  配偶星: { good: '感情議題會被碰到，有機會加深關係或認識新對象', caution: '舊的誤會也可能被翻出來', tip: '把想說的話講清楚，少用猜測填空' },
  子女星: { good: '與孩子、學生或你帶領的人互動變多', caution: '照顧與教導的心力會被用到', tip: '先安排好時間與分工' },
  桃花: { good: '人緣與互動變熱絡', caution: '曖昧訊號容易被放大', tip: '界線先對自己誠實' },
  驛馬: { good: '適合出行、轉換環境', caution: '移動中容易趕、也容易出錯', tip: '行程預留彈性，重要檔案備份一份' },
  沖日: { caution: '生活作息、情緒或親近的人際比較容易波動', tip: '給自己和身邊的人多一點空間，作息盡量固定' },
  合日: { good: '較有人作伴，合作或感情比較合得來', tip: '適合把合作關係定下來' },
};

const HEALTH_BAZI_SNIP: Record<string, Snip> = {
  官殺: { caution: '壓力大的時候，身體也容易緊繃、睡不好', tip: '事情排滿也要留睡前緩衝，有不適就去檢查，不要硬撐' },
  印: { good: '比較有休養的本錢，適合把作息調回來', caution: '想太多時，睡眠與腸胃也容易受影響', tip: '固定睡眠與短散步，比一次大補更有用' },
  食傷: { caution: '勞心勞力時比較耗神，容易覺得疲乏或口乾', tip: '飲食定時、少熬夜；不舒服就先休息或就醫，不要自行對號入座' },
};


const FALLBACK: Record<CatKey, { good: string; caution: string; advice: string }> = {
  總運: { good: '這一塊沒有特別突出的利多，整體仍可按原本的步調走。', caution: '沒有明顯的警報，只需維持日常節奏，避免一次承諾太多。', advice: '把心力放在已經在進行的事情上，穩穩做完比新開戰場重要。' },
  工作: { good: '工作上沒有特別耀眼的助攻，照常把本份做完就會有交代。', caution: '溝通與期限仍是日常功課，別等到最後一天才對齊。', advice: '每週列出三件最重要的工作，完成再加新的。' },
  財運: { good: '財務沒有特別的進帳訊號，守住既有的就好。', caution: '沒有大警訊，但臨時花費仍可能出現。', advice: '維持記帳習慣，大額支出先等一夜再決定。' },
  愛情: { good: '感情沒有被特別推一把，也沒有必要強求變化。', caution: '平淡時最容易忽略對方的感受。', advice: '固定留一點二人時間，有話就當天說完。' },
  健康: { good: '體質沒有被特別衝擊，維持就能過得去。', caution: '忙碌時最容易犧牲睡眠與用餐。', advice: '把睡眠和一週兩次伸展排進行事曆。' },
  家庭: { good: '家人之間維持平常，沒有特別被引動的事。', caution: '長輩健康、孩子狀況若只放在心裡，容易錯過該處理的時機。', advice: '固定問候長輩、陪伴孩子，有狀況就早點一起討論。' },
  人際: { good: '社交維持在平常水位，既有的關係就夠用。', caution: '語氣與約定仍要小心，免得小誤會變大。', advice: '答應幫忙前先看自己的時間是否真的夠。' },
  出行: { good: '沒有被特別驅動要遠行，短途往返即可。', caution: '臨時改行程時容易手忙腳亂。', advice: '出門前列清單，證件與充電線固定放同一個位置。' },
  父母: { good: '與長輩的互動維持平常，沒有被特別放大的衝突。', caution: '關心如果只留在心裡，對方感受不到。', advice: '定期問安即可，大事再當面談。' },
  子女: { good: '與孩子或晚輩的相處維持平常節奏。', caution: '功課、健康或情緒若被忽略，之後會一次湧出。', advice: '每週留一段不被手機打斷的陪伴時間。' },
};

const PALACE_TO_CAT: Record<string, CatKey> = {
  命宮: '總運', 福德: '總運', 遷移: '出行', 官祿: '工作', 財帛: '財運', 田宅: '財運',
  夫妻: '愛情', 疾厄: '健康', 僕役: '人際', 兄弟: '人際', 父母: '父母', 子女: '子女',
};

function palaceNameOf(raw: string): string {
  const s = raw.replace(/^[流日月大限生年運]/, '');
  for (const n of Object.keys(PALACE_TO_CAT)) if (s.includes(n)) return n;
  return s;
}

function pickStar(name: string, cat: CatKey): Snip {
  const st = STAR[name];
  if (!st) return {};
  return { ...(st.area.all || {}), ...(st.area[cat] || {}) };
}

function uncap(s: string) {
  return s.replace(/^同時，/, '').replace(/^另外，/, '');
}

function similar(a: string, b: string) {
  if (a === b) return true;
  if (a.includes(b) || b.includes(a)) return true;
  const na = a.replace(/[，。；、\s]/g, '');
  const nb = b.replace(/[，。；、\s]/g, '');
  if (na.length >= 8 && nb.includes(na.slice(0, 8))) return true;
  if (nb.length >= 8 && na.includes(nb.slice(0, 8))) return true;
  return false;
}

function formatBasis(f: Factor): string {
  let s = f.label.replace(/流(命宮|兄弟|夫妻|子女|財帛|疾厄|遷移|僕役|官祿|田宅|福德|父母)/g, '$1');
  if (f.years?.length && !/\d{4}年/.test(s)) {
    s += f.years.length === 1 ? `（${f.years[0]}年）` : `（${f.years[0]}–${f.years[f.years.length - 1]}年）`;
  }
  if (f.why) {
    if (/屬喜用/.test(f.why) && !/喜用/.test(s)) s += '，屬喜用';
    else if (/屬忌神/.test(f.why) && !/忌神/.test(s)) s += '，屬忌神';
    else if (/財多身弱/.test(f.why) && !/身弱/.test(s)) s += '，身弱見財較費力';
    else if (/為喜/.test(f.why) && !/喜/.test(s)) s += '，屬喜用';
    else if (/為忌/.test(f.why) && !/忌/.test(s)) s += '，屬忌神';
  }
  return s;
}

function withBasis(basis: string, text: string): string {
  const t = (text || '').replace(/^[。；，、\s]+|[。；，、\s]+$/g, '');
  if (!t) return '';
  if (basis && (t.includes(basis) || t.startsWith(basis.slice(0, Math.min(6, basis.length))))) return /[。！？]$/.test(t) ? t : t + '。';
  return `${basis}：${uncap(t)}${/[。！？]$/.test(t) ? '' : '。'}`;
}

function basisKey(s: string) {
  const i = s.indexOf('：');
  return (i > 0 ? s.slice(0, i) : s.slice(0, 16)).replace(/，屬.*$/, '').replace(/（\d{4}.*$/, '');
}

function bodyOf(s: string) {
  const i = s.indexOf('：');
  return i > 0 ? s.slice(i + 1).trim() : s.trim();
}

function bullets(parts: string[], fallback: string, hasFactors: boolean, emptyNote: string): string {
  const uniq: string[] = [];
  for (const p of parts) {
    const t = p.replace(/^[。；，、\s]+|[。；，、\s]+$/g, '');
    if (!t) continue;
    const ended = /[。！？]$/.test(t) ? t : t + '。';
    const b = bodyOf(ended);
    if (uniq.some((u) => similar(u, ended) || basisKey(u) === basisKey(ended) || (b.length >= 10 && bodyOf(u) === b))) continue;
    uniq.push(ended);
    if (uniq.length >= 4) break;
  }
  if (!uniq.length) return hasFactors ? emptyNote : fallback;
  return uniq.join('\n');
}

function firstLine(s: string) {
  return (s.split('\n').map((x) => x.trim()).filter(Boolean)[0] || s.split('。').filter(Boolean)[0] || '').replace(/。$/, '');
}

const JIA_SNIP: Record<string, Snip> = {
  日月夾: { good: '太陽與太陰從左右護持，長輩、主管或外在環境容易給出好條件', tip: '把握貴人與公開舞台，大方展現實力' },
  左右夾: { good: '左輔與右弼分居左右，身邊不缺肯搭把手的夥伴，做事不必單打獨鬥', tip: '分工講清楚，該借力時就主動開口' },
  昌曲夾: { good: '文昌與文曲從兩側加持，表達、文書、企劃或進修表現特別加分', tip: '把想法整理成具體文字或作品，更容易被看見' },
  魁鉞夾: { good: '天魁與天鉞左右相夾，關鍵時刻容易遇到貴人提攜或適時指點', tip: '遇到卡關別悶著自己想，主動找前輩請益' },
  雙祿夾: { good: '祿存與生年化祿左右相夾，資源與財氣往中間聚，條件與待遇容易比別人好一截', tip: '把看準的主線顧穩，優勢會越滾越大' },
  羊陀夾: { caution: '擎羊與陀羅前後夾擊，進退容易受人或環境牽制，硬衝反而不划算', tip: '先穩住底線、留出緩衝，別在受激時倉促拍板' },
  火鈴夾: { caution: '火星與鈴星前後夾著，節奏容易被催得很急，情緒也容易跟著燥起來', tip: '遇到突發狀況先緩口氣再回應，避免一時衝動把事情鬧大' },
  空劫夾: { caution: '地空與地劫左右夾住，理想與現實容易出現落差，花費或承諾也容易走漏', tip: '資金與時間都多留一層安全邊際，先落地再談擴張' },
};

const MINOR_SNIP: Record<string, Snip> = {
  左輔: { good: '有左輔坐鎮，身邊容易出現穩重可靠的幫手，推進事情有人一起扛', tip: '主動分工、把需求說具體，團隊助力會更明顯' },
  右弼: { good: '有右弼相助，協調力與人緣不錯，關鍵時常有人在旁幫你圓場', tip: '維繫好長期合作的人脈，有需要時別客氣開口' },
  文昌: { good: '有文昌加持，條理、文書、合約與考試表現都比較紮實', tip: '善用文字、簡報或專業認證替自己加分' },
  文曲: { good: '有文曲加持，口才、創意與臨場應變靈活，溝通特別容易打動人', tip: '靈感不錯，但重要約定還是落成白紙黑字最保險' },
  天魁: { good: '有天魁貴人，做事容易被主管或長輩看見，公開場合較有提攜運', tip: '把握能見度高的任務，該請教前輩時主動開口' },
  天鉞: { good: '有天鉞貴人，常在轉折處得到暗中協助或意外的好消息', tip: '平常累積善緣，關鍵時自然有人拉一把' },
  祿存: { good: '祿存坐守，自帶穩健財氣與守成底氣，資源比較留得住', tip: '穩住既有成果之餘，遇到好機會也別過度保守' },
  擎羊: { caution: '擎羊坐底盤，做事衝勁足但稜角也明顯，容易一時性急和人硬碰硬', tip: '衝刺前先留三秒緩衝，重要溝通收斂一點鋒芒' },
  陀羅: { caution: '陀羅坐底盤，事情容易反覆拉扯或拖延，想太久反而卡在原地', tip: '把大目標拆成小節點、押死期限，動起來就順了' },
  火星: { caution: '火星坐底盤，爆發力強但節奏偏急，突發狀況與火氣都來得快', tip: '情緒上來先離開現場冷靜一下，別在氣頭上做決定' },
  鈴星: { caution: '鈴星坐底盤，壓力容易悶在心裡慢慢累積，久了會突然爆發', tip: '找個固定出口把心事說出來，別等到忍無可忍才攤牌' },
  地空: { caution: '地空坐底盤，點子很有想像力，但現實執行面容易出現空窗或不如預期', tip: '預算與進度抓寬鬆一點，把創意轉成可驗證的小步驟' },
  地劫: { caution: '地劫坐底盤，資源與精力容易被分散或臨時消耗，守成難度略高', tip: '大額支出或投資別一次全壓，先守住核心現金流' },
};

const PATTERN_TIP: Record<string, string> = {
  紫府朝垣: '格局穩重有主導權，把核心方向定下來就能帶動身邊的人',
  府相朝垣: '衣祿與合作基礎都不錯，維持信用與穩定節奏最能累積成果',
  日月並明: '能見度與貴人運兼具，適合把實力大方展現出來',
  機月同梁格: '靠專業、細心與制度累積最有優勢，穩紮穩打比冒險划算',
  天乙拱命: '貴人運在三方匯聚，遇到瓶頸主動請益往往能找到解方',
  火貪格: '突發機會與爆發力強，抓緊風口之餘記得留好退路與紀律',
  鈴貪格: '機遇常在意料之外冒出來，平常先把基本功準備好才接得住',
  紫府同宮: '領導力與穩定度兼具，適合主導全局、把資源整合起來',
  英星入廟: '有魄力、敢開創，把衝勁放在值得投入的新方向上',
  七殺朝斗: '決斷力與衝勁強，扛責任、開新局的機會多，注意別太強勢',
  擎羊入廟: '壓力能轉成魄力，果斷處理難題，但說話做事留點餘地',
  文星拱命: '文書、考試與表達有加分，適合把想法寫出來、說出來',
  祿馬交馳: '機會要主動出門才會來，適合拓展、外出與跨地合作',
  權祿巡逢: '有實權也有資源，適合把事業與財務的主線穩穩經營',
  三奇嘉會: '機會、權責與名聲同時到位，把握時機推進重要的事',
  甲第登科: '名聲與實力並進，適合考試、進修與爭取升遷',
  科名會祿: '才華容易換成實際收穫，適合爭取名聲與晉升',
  鈴陀: '壓力與磨鍊並存，一步一步熬過去就是歷練',
};
const PATTERN_WARN: Record<string, { caution: string; tip: string }> = {
  命裡逢空: { caution: '容易有孤獨感，錢也不容易留住，期待落空時會特別有感', tip: '先把基本盤與現金流守住，別把期待全押在單一事情上' },
  祿逢衝破: { caution: '好處可能來了又走，吉中帶著隱憂', tip: '有收穫就先落袋，凡事居安思危、留好退路' },
};

function applyHua(base: Snip, hua: string, rel: string, extraTag = ''): Snip {
  const h = HUA_HINT[hua] || { goodLead: '', cautionLead: '' };
  const out: Snip = { ...base };
  const stackLu = /疊祿|三祿|雙祿交馳|三祿交馳/.test(extraTag);
  const stackQuan = /疊權|三權/.test(extraTag);
  const stackKe = /疊科|三科/.test(extraTag);
  if (hua === '忌' || (hua === '權' && rel === '沖')) {
    out.caution = base.caution || h.cautionLead;
    if (rel === '沖' && out.caution && !out.caution.includes('從外頭')) out.caution += '；壓力比較像從外頭推進來，不一定是你造成的，但得正面回應';
    delete out.good;
  } else {
    let g = base.good || h.goodLead;
    if (stackLu) g += '；多層化祿疊加，這波實質好處與機會特別明顯';
    else if (stackQuan) g += '；化權疊加，掌控力與扛責分量同步拉高';
    else if (stackKe) g += '；化科疊加，名聲與貴人化解力更有感';
    if (rel === '照' && !g.includes('外圍') && !g.includes('對宮')) g += '；這股助力從對宮照過來，自己主動接住就能落袋';
    out.good = g;
    if (hua !== '權') delete out.caution;
  }
  return out;
}

export function parseFactor(f: Factor, cat: CatKey = '總運'): { snips: Snip; catHint?: CatKey } {
  const l = f.label;
  if (f.snip) {
    const pm = l.match(/(?:入|沖|會)(.*)$/);
    return { snips: f.snip, catHint: pm ? PALACE_TO_CAT[palaceNameOf(pm[1])] : undefined };
  }
  // 0. 權忌交戰、煞坐流命、十年主題
  if (l.startsWith('〔權忌交戰〕')) {
    return { snips: { caution: '手上有實權也有是非，容易碰到職場政治、口舌或分潤條件拉扯', tip: '公事公辦、權責與分潤白紙黑字寫清楚' } };
  }
  if (l.startsWith('〔煞坐流命〕')) {
    return { snips: { caution: '這段時間容易急躁、操勞、發炎或出現突發變動，身體不要硬撐', tip: '作息顧穩、留緩衝時間，有不適就早點檢查' } };
  }
  if (l.startsWith('〔十年主題〕')) {
    return { snips: f.value >= 0
      ? { good: '這十年大限走到身宮（後天著力點），你主動經營的方向會放大見效', tip: '鎖定最想深耕的主軸，這十年投入的回報率特別高' }
      : { caution: '這十年大限走到身宮，後天責任與考驗都會集中放大，特別考驗耐力', tip: '先顧好健康與底線，穩住節奏就不容易被拖垮' } };
  }
  // 1. 運限四化（含〔三盤疊宮〕、〔落宮論事〕與一般入／落／沖／照／會）
  const stripped = l.replace(/^〔(?:三盤疊宮|落宮論事)〕/, '').replace(/（[^）]*）$/g, '');
  const extraTag = (l.match(/（([^）]*)）$/)?.[1] ?? '');
  let m = stripped.match(/^(流年|流月|流日|大限|生年|大運)?(.+?)化([祿權科忌])(入|落|沖|照|會)(.*)$/);
  if (m) {
    const star = m[2].replace(/^(流年|流月|流日|大限|生年)/, '');
    const palace = palaceNameOf(m[5]);
    const palCat = PALACE_TO_CAT[palace];
    const rel = m[4] === '落' ? '入' : m[4];
    const snips = applyHua(pickStar(star, palCat || cat), m[3], rel, extraTag);
    if (l.startsWith('〔三盤疊宮〕')) {
      if (snips.good) snips.good += `（直接牽動${m[5]}，影響比單層流年更深）`;
      if (snips.caution) snips.caution += `（直接打到${m[5]}，需特別留意）`;
    }
    return { snips, catHint: palCat };
  }
  // 2. 生年四化（底盤），例如「生年破軍化祿（底盤）」
  m = l.match(/^生年(.+?)化([祿權科忌])（底盤）/);
  if (m) {
    const star = m[1], hua = m[2];
    const st = STAR[star];
    const base = pickStar(star, cat);
    const who = st ? st.who : star;
    if (hua === '祿') return { snips: { good: `先天帶有${who}化祿的福分，${base.good || '這塊領域容易順手得利'}，本身就自帶資源與機會`, tip: base.tip || '善用這份先天優勢，主動把機會做大' } };
    if (hua === '權') return { snips: { good: `先天帶有${who}化權的企圖心，${base.good || '在這裡敢扛責也有主導力'}`, caution: base.caution || '太想掌控時容易把自己繃太緊', tip: base.tip || '拿主導權的同時，記得給身邊的人留空間' } };
    if (hua === '科') return { snips: { good: `先天帶有${who}化科的好口碑，${base.good || '做事體面、遇事常有人幫忙化解'}`, tip: base.tip || '保持專業與好名聲，貴人自然會靠過來' } };
    return { snips: { caution: `先天在這裡特別在意、放不下，${base.caution || '容易反覆掛心'}`, tip: base.tip || '意識到是自己的執念時，先把標準放寬一點' } };
  }
  // 3. 雙祿會照（含流年／大限引動）
  if (/雙祿會照/.test(l)) {
    return { snips: { good: '祿存與化祿同會三方四正，財路與資源雙邊接應，談收入、爭取待遇或推案特別容易出成果', tip: '把精力集中在最有把握的主線，順勢把成果真正收進口袋' } };
  }
  // 4. 對宮／三合底盤，例如「對宮子女底盤（×0.5）」、「三合官祿底盤（×0.3）」
  m = l.match(/^(對宮|三合)(.+?)底盤/);
  if (m) {
    const rel = m[1], pal = m[2];
    const pInfo = PALACE_PLAIN[pal];
    const area = pInfo ? `（管${pInfo.area.split('：')[0]}）` : '';
    const luckyHits = (f.why.match(/祿存|左輔|右弼|天魁|天鉞|文昌|文曲|火貪格|鈴貪格/g) ?? []);
    const shaHits = (f.why.match(/擎羊|陀羅|火星|鈴星|地空|地劫/g) ?? []);
    const luckyNote = luckyHits.length ? `，帶著${[...new Set(luckyHits)].slice(0, 2).join('、')}的助攻` : '';
    const shaNote = shaHits.length ? `，帶有${[...new Set(shaHits)].slice(0, 2).join('、')}的干擾` : '';
    if (f.value >= 0) {
      return { snips: { good: `${rel}的${pal}宮${area}底氣不錯${luckyNote}，從外圍替這塊領域多撐了一把`, tip: `多善用${pal}宮相關的人脈或資源，事情推起來會更省力` } };
    }
    return { snips: { caution: `${rel}的${pal}宮${area}底盤偏緊${shaNote}，外圍牽動下來會讓這塊多幾分波折`, tip: `先把${pal}宮相關的環節顧穩，別讓外圍的小狀況拖累主線` } };
  }
  // 4b. 擎羊入廟是命宮吉格，不是流羊入宮，先於流曜判斷
  if (/^擎羊入廟/.test(l)) return { snips: { good: PATTERN_PLAIN['擎羊入廟'].replace(/。$/, ''), tip: PATTERN_TIP['擎羊入廟'] } };
  // 5. 運限流曜（含〔三盤疊宮〕流羊陀）
  m = l.match(/(羊|陀|祿|魁|鉞|昌|曲|馬|鸞|喜)入(.*)$/);
  if (m) {
    const palace = palaceNameOf(m[2]);
    const flow = FLOW_SNIP[m[1]] || {};
    const starish = pickStar('', PALACE_TO_CAT[palace] || cat);
    return { snips: { ...starish, ...flow }, catHint: PALACE_TO_CAT[palace] };
  }
  // 6. 主星底盤（單星、雙星、借對宮），例如「破軍廟（底盤）」、「紫微廟、天府旺（底盤）」、「借對宮天機平（底盤）」
  m = l.match(/^(借對宮)?((?:[^、（）]+[廟旺得利平不陷]、?)+)（底盤）/);
  if (m) {
    const borrowed = !!m[1];
    const parts = m[2].split('、').map((x) => {
      const sm = x.match(/^(.+?)([廟旺得利平不陷])$/);
      return sm ? { name: sm[1].replace(/^生年/, ''), br: sm[2] } : null;
    }).filter((x): x is { name: string; br: string } => !!x);
    const first = parts[0];
    const base = first ? pickStar(first.name, cat) : {};
    const namesTxt = parts.map((x) => x.name).join('與');
    const allBright = parts.every((x) => x.br === '廟' || x.br === '旺');
    const dim = f.value < 0 || parts.every((x) => x.br === '陷' || x.br === '不');
    const borrowTxt = borrowed ? '本宮無主星、借對宮的' : '';
    if (dim) {
      const detail = base.caution || '發揮起來比較吃力，需要多花一點準備時間';
      return { snips: { caution: `${borrowTxt}${namesTxt}在此力量偏弱，${detail}`, tip: base.tip || '先做最有把握的部分，穩住節奏再往外推' } };
    }
    const detail = base.good || '底氣紮實，有發揮的本錢';
    const strongTag = allBright ? '氣勢足、很得力，' : borrowed ? '來發揮，' : '';
    return { snips: { good: `${borrowTxt}${namesTxt}${strongTag}${detail}${borrowed ? '（但狀態較受外在環境帶動）' : ''}`, tip: base.tip } };
  }
  // 7. 夾宮
  for (const [k, sn] of Object.entries(JIA_SNIP)) {
    if (l.includes(k)) return { snips: sn };
  }
  // 8. 格局（吉格逐個列出，凶格另給提醒）
  for (const [k, sn] of Object.entries(PATTERN_WARN)) {
    if (l.includes(k)) return { snips: sn };
  }
  for (const [k, tip] of Object.entries(PATTERN_TIP)) {
    if (l.includes(k)) {
      const pKey = k.replace(/格$/, '');
      const desc = PATTERN_PLAIN[k] || PATTERN_PLAIN[pKey] || `${k}成格，先天格局偏穩健有力`;
      return { snips: { good: desc.replace(/。$/, ''), tip } };
    }
  }
  // 9. 六吉、祿存、六煞（底盤）逐星給具體白話
  for (const [star, sn] of Object.entries(MINOR_SNIP)) {
    if (l.startsWith(star) && /底盤/.test(l)) return { snips: sn };
  }
  if (/六吉|左輔|右弼|文昌|文曲|天魁|天鉞|祿存/.test(l) && /底盤/.test(l)) {
    return { snips: { good: '身邊有輔助的力量，不一定轟轟烈烈，但能在關鍵時拉一把', tip: '需要幫忙時，具體說出你缺什麼' } };
  }
  if (/羊刀|陀羅|火星|鈴星|地空|地劫|擎羊/.test(l) || (/底盤/.test(l) && /羊|陀|火|鈴|空|劫/.test(l))) {
    return { snips: { caution: '過程可能比較費勁，計劃外的小阻礙會多一些', tip: '預留緩衝，一次只處理一個難題' } };
  }
  // 10. 八字展示用因子
  if (/見官殺/.test(l)) return { snips: cat === '健康' ? HEALTH_BAZI_SNIP.官殺 : BAZI_SNIP.官殺 };
  if (/見印星/.test(l)) return { snips: cat === '健康' ? HEALTH_BAZI_SNIP.印 : BAZI_SNIP.印 };
  if (/見食傷/.test(l)) return { snips: cat === '健康' ? HEALTH_BAZI_SNIP.食傷 : BAZI_SNIP.食傷 };
  if (/見財星/.test(l)) return { snips: BAZI_SNIP.財 };
  if (/見比劫/.test(l)) return { snips: BAZI_SNIP.比劫 };
  if (/見配偶星/.test(l)) return { snips: BAZI_SNIP.配偶星 };
  if (/見子女星/.test(l)) return { snips: BAZI_SNIP.子女星 };
  if (/為桃花/.test(l)) return { snips: BAZI_SNIP.桃花 };
  if (/為驛馬/.test(l)) return { snips: BAZI_SNIP.驛馬 };
  if (/沖日支/.test(l)) return { snips: BAZI_SNIP.沖日 };
  if (/合日支/.test(l)) return { snips: BAZI_SNIP.合日 };
  if (/喜用/.test(f.why) || /屬喜/.test(f.why)) return { snips: f.value >= 0 ? BAZI_SNIP.喜用 : BAZI_SNIP.忌神 };
  if (/忌神/.test(f.why) || /屬忌/.test(f.why)) return { snips: f.value >= 0 ? BAZI_SNIP.喜用 : BAZI_SNIP.忌神 };
  // 11. 飛星／欽天／河洛：直接使用因子自帶的白話說明（不再落入籠統模板）
  if (f.plain) {
    const cleaned = f.plain.replace(/^〔[^〕]+〕/, '').replace(/^[^：]{2,24}：/, '').replace(/。$/, '').trim();
    if (cleaned.length >= 6) {
      return { snips: f.value >= 0
        ? { good: cleaned, tip: '順著這股助力推進，把能落地的成果先收起來' }
        : { caution: cleaned, tip: '提早做好防護與備案，別讓小變數擴大' } };
    }
  }
  const domain = CAT_DOMAIN[cat] || '這塊領域';
  if (f.value > 0) return { snips: { good: `對${domain}帶來實質加分，順著推進比較容易看到進展` } };
  return { snips: { caution: `對${domain}會多花一些心力應付，放慢節奏把細節顧好比較穩`, tip: '把步驟拆細，先完成最關鍵的一件事' } };
}

export function plainFromFactors(factors: Factor[], cat: CatKey, opts?: { timing?: string; rating?: string; life?: LifeContext }): PlainTalk {
  const fb = FALLBACK[cat];
  const goods: string[] = [];
  const cautions: string[] = [];
  const tips: string[] = [];
  const ranked = [...factors].sort((a, b) => fm(b) - fm(a));
  const domain = domainOf(cat, opts?.life);
  for (const f of ranked) {
    const basis = formatBasis(f);
    const { snips } = parseFactor(f, cat);
    const add = (arr: string[], text?: string) => { if (text) arr.push(withBasis(basis, text)); };
    if (f.value >= 0 && snips.good) add(goods, snips.good);
    if (f.value < 0 && snips.caution) add(cautions, snips.caution);
    if (snips.caution && f.value >= 0 && !snips.good) add(cautions, snips.caution);
    if (snips.tip) add(tips, snips.tip);
    if (goods.length >= 4 && cautions.length >= 4 && tips.length >= 4) break;
  }
  const has = ranked.length > 0;
  const good = bullets(goods, fb.good, has, `這段${domain}沒有特別突出的利多因子，主要影響寫在其他欄。`);
  let caution = bullets(cautions, fb.caution, has, `這段${domain}沒有特別突出的警訊，主要影響寫在其他欄。`);
  let advice = bullets(tips, fb.advice, has, `這段${domain}沒有單獨的建議條目，先把上面列到的依據核對清楚即可。`);
  if (opts?.timing) {
    const tm = opts.timing.replace(/^[。；\s]+|[。；\s]+$/g, '');
    if (tm) advice = advice + (advice.endsWith('。') || advice.endsWith('\n') ? '' : '。') + '\n' + (tm.endsWith('。') ? tm : tm + '。');
  }
  const headline = makeCatHeadline(cat, opts?.rating, goods, cautions, opts?.life);
  let talk = { good, caution, advice, headline };
  talk = adaptTalk(talk, cat, opts?.life);
  if (cat === '健康' && !talk.advice.includes('不能取代醫療建議')) {
    talk = { ...talk, advice: (talk.advice ? talk.advice + '\n' : '') + HEALTH_DISCLAIMER };
  }
  return talk;
}

function makeCatHeadline(cat: CatKey, rating: string | undefined, goods: string[], cautions: string[], life?: LifeContext): string {
  const domain = domainOf(cat, life);
  const lead = (goods[0] || cautions[0] || '').split('：')[0];
  const named = lead ? `，關鍵在${lead}` : '';
  if (cautions.length && !goods.length) return `${domain}這段時間宜放慢${named}；把溝通與細節顧好，不必急著一次做到滿。`;
  if (goods.length && !cautions.length) return `${domain}整體較有助力${named}，適合把已經在進行的事往前推一步。`;
  if (rating && ['極佳', '良好'].includes(rating)) return `${domain}看起來有不錯的發揮空間${named}；把握機會的同時仍把承諾寫清楚。`;
  if (rating && ['欠佳', '低迷'].includes(rating)) return `${domain}這段時間比較費心${named}；先守住重點、少開新戰場會比較穩。`;
  return `${domain}有機會也有功課${named}；把好處接住、把容易誤會的地方先講明白。`;
}

export function withTiming(p: PlainTalk, timing?: string): PlainTalk {
  if (!timing) return p;
  const t = timing.replace(/^[。；\s]+|[。；\s]+$/g, '');
  if (!t) return p;
  const advice = p.advice + (p.advice.endsWith('\n') ? '' : '\n') + (t.endsWith('。') ? t : t + '。');
  return { ...p, advice };
}

export function timingFromScores(rows: { name: string; score: number }[], unit = '農曆'): string {
  if (rows.length < 3) return '';
  const sorted = [...rows].sort((a, b) => b.score - a.score);
  const strong = sorted.slice(0, 2).map((x) => unit + x.name);
  const weak = sorted.slice(-2).reverse().map((x) => unit + x.name);
  if (sorted[0].score - sorted[sorted.length - 1].score < 8) return `各${unit === '農曆' ? '月' : '年'}起伏不大，維持穩定節奏即可。`;
  return `${strong.join('、')}這方面比較順；${weak.join('、')}宜放慢腳步，把細節核對清楚再走。`;
}

export function monthNames(m: number) {
  return LUNAR_MONTH_CN[m - 1] || `${m}月`;
}

export function overviewFromCats(
  cats: { key: CatKey; score: number; rating: string; plain: PlainTalk; factors: Factor[] }[],
  scope: string,
  opts?: { youth?: boolean; life?: LifeContext },
): Overview {
  const youth = !!opts?.youth;
  const dom = (k: CatKey) => (opts?.life ? domainOf(k, opts.life) : CAT_DOMAIN[k]);
  const lab = (k: CatKey) => catDisplayLabel(k, youth);
  const total = cats.find((c) => c.key === '總運') ?? cats[0];
  const best = [...cats].sort((a, b) => b.score - a.score)[0];
  const worst = [...cats].sort((a, b) => a.score - b.score)[0];
  let headline: string;
  const otherLow = [...cats].filter((c) => c.key !== '總運').sort((a, b) => a.score - b.score)[0];
  const lowKey = (worst.key === '總運' && otherLow) ? otherLow.key : worst.key;
  if (total && total.score >= 72) headline = `${scope}整體走得比較順，尤其${dom(best.key)}較有發揮空間；即使如此，該講清楚的約定還是要寫下來。`;
  else if (total && total.score < 52) headline = `${scope}步調宜放慢，先顧好${dom(lowKey)}這塊比較費心的地方；不是要你停下，而是把範圍縮小再推進。`;
  else headline = `${scope}有機會也有功課：${dom(best.key)}相對較有助力，${dom(lowKey)}則需要多花心思溝通與整理。`;
  const reminders: string[] = [];
  const seenTip: string[] = [];
  if (best && best.score >= 65) {
    const g = firstLine(best.plain.good);
    if (g) { reminders.push(`${lab(best.key)}的助力：${g}。不妨主動往這方面安排時間。`); seenTip.push(g); }
  }
  const cautionCats = [...cats].sort((a, b) => a.score - b.score);
  for (const c of cautionCats) {
    const tip = firstLine(c.plain.advice);
    if (!tip || seenTip.some((s) => similar(s, tip))) continue;
    seenTip.push(tip);
    reminders.push(`${lab(c.key)}：${tip}。`);
    if (reminders.length >= 6) break;
  }
  return { headline, reminders };
}

export function plainFromPalace(c: ZChart, idx: number, horo?: Horo | null, life?: LifeContext): PlainTalk {
  const p = c.palaces[idx];
  const cat = PALACE_TO_CAT[p.name] || '總運';
  const majors = p.major.length ? p.major : c.palaces[opposite(idx)].major;
  const fake: Factor[] = [];
  for (const s of majors) {
    const bright = ['陷', '不'].includes(s.brightness) ? -0.6 : ['廟', '旺'].includes(s.brightness) ? 0.8 : 0.3;
    fake.push({ label: `${s.name}${s.brightness || '平'}（底盤）`, value: bright, why: '' });
    if (s.birthHua) fake.push({ label: `生年${s.name}化${s.birthHua}入${p.name}`, value: s.birthHua === '忌' ? -1.2 : 1, why: '' });
  }
  const loc = starLocator(c);
  SIHUA[c.yearStem].forEach((star, k) => {
    const at = loc[star];
    if (at === idx) fake.push({ label: `生年${star}化${HUA[k]}入${p.name}`, value: HUA[k] === '忌' ? -2 : 1.5, why: '' });
  });
  if (horo) {
    for (const sc of [horo.decadal, horo.yearly, horo.monthly].filter(Boolean)) {
      SIHUA[sc.stem].forEach((star, k) => {
        const at = loc[star];
        if (at === idx) fake.push({ label: `${sc === horo.yearly ? '流年' : sc === horo.monthly ? '流月' : '大限'}${star}化${HUA[k]}入${p.name}`, value: HUA[k] === '忌' ? -2 : 1.2, why: '' });
      });
    }
  }
  const lucky = p.minor.filter((s) => LUCKY.includes(s.name));
  const sha = p.minor.filter((s) => SHA.includes(s.name));
  if (lucky.length) fake.push({ label: `${lucky.map((s) => s.name).join('')}（底盤）`, value: 0.5, why: '' });
  if (sha.length) fake.push({ label: `${sha.map((s) => s.name).join('')}（底盤）`, value: -0.7, why: '' });
  const plain = plainFromFactors(fake, cat, { life });
  const who = majors.map((s) => STAR[s.name]?.who || s.name).join('、');
  const place = p.name === '命宮' ? '命宮，也就是你這一生最核心的性格與方向' : `${p.name}宮，和「${CAT_DOMAIN[cat]}」最相關`;
  return { ...plain, headline: who ? `這個${place}，主要由${who}來表達。` : plain.headline };
}

export function plainFromBazi(b: BaZi, focus?: { dayunGz?: string; yearGz?: string; monthGz?: string; dayGz?: string }, life?: LifeContext): PlainTalk {
  const fake: Factor[] = [];
  const dm = b.dayMaster;
  const dayZhi = b.pillars[2].zhi;
  const CH: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
  const HE: Record<string, string> = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
  const fav = (el: string) => b.yongshen.favorable.includes(el);
  const pairs: [string, string | undefined][] = [['大運', focus?.dayunGz], ['流年', focus?.yearGz], ['流月', focus?.monthGz], ['流日', focus?.dayGz]];
  const extras = pairs.filter((x): x is [string, string] => !!x[1]).map(([k, gz]) => ({ k: k + '干', v: gz[0], k2: k + '支', v2: gz[1], gz, name: k }));
  for (const x of extras) {
    const g = tenGod(dm, x.gz[0]);
    const z = tenGodOfBranch(dm, x.gz[1]);
    fake.push({ label: `${x.name}${x.gz[0]}（${g}）`, value: fav(STEM_ELEMENT[x.gz[0]]) ? 1.2 : -1.2, why: fav(STEM_ELEMENT[x.gz[0]]) ? '屬喜用' : '屬忌神' });
    fake.push({ label: `${x.name}${x.gz[1]}（${z}）`, value: fav(BRANCH_ELEMENT[x.gz[1]]) ? 1.2 : -1.2, why: fav(BRANCH_ELEMENT[x.gz[1]]) ? '屬喜用' : '屬忌神' });
    const grp = [GOD_GROUP[g], GOD_GROUP[z]];
    if (grp.includes('官殺')) fake.push({ label: `${x.name}見官殺`, value: fav(STEM_ELEMENT[x.gz[0]]) ? 1 : -0.4, why: '' });
    if (grp.includes('印')) fake.push({ label: `${x.name}見印星`, value: 0.6, why: '' });
    if (grp.includes('食傷')) fake.push({ label: `${x.name}見食傷`, value: 0.3, why: '' });
    if (grp.includes('財')) fake.push({ label: `${x.name}見財星`, value: 0.8, why: '' });
    if (grp.includes('比劫')) fake.push({ label: `${x.name}見比劫`, value: -0.4, why: '' });
    if (CH[dayZhi] === x.gz[1]) fake.push({ label: `${x.name}${x.gz[1]}沖日支${dayZhi}`, value: -1.2, why: '' });
    if (HE[dayZhi] === x.gz[1]) fake.push({ label: `${x.name}${x.gz[1]}合日支${dayZhi}`, value: 0.8, why: '' });
  }
  const rel = relationsBetween(
    [...b.pillars.map((p) => ({ k: p.label + '干', v: p.gan })), ...extras.map((x) => ({ k: x.k, v: x.v }))],
    [...b.pillars.map((p) => ({ k: p.label + '支', v: p.zhi })), ...extras.map((x) => ({ k: x.k2, v: x.v2 }))],
  ).filter((r) => extras.some((x) => r.members.some((m) => m.startsWith(x.name))));
  for (const r of rel) {
    const harsh = ['六沖', '相害', '相刑', '相破', '天干相沖', '自刑'].includes(r.type);
    fake.push({ label: r.desc, value: harsh ? -0.8 : 0.6, why: harsh ? '屬忌神' : '屬喜用' });
  }
  if (!fake.length) {
    // 先天：用日主強弱與用神
    fake.push({ label: '喜用', value: 1, why: '屬喜用' });
    if (b.yongshen.unfavorable.length) fake.push({ label: '忌神', value: -0.6, why: '屬忌神' });
  }
  const p = plainFromFactors(fake, '總運', { life });
  const yong = b.yongshen.favorable.join('、');
  const focusLab = extras.map((x) => `${x.name}${x.gz}`).join('、') || '原局';
  return { ...p, headline: `從${focusLab}來看，先把對你有幫助的「${yong}」用起來，遇到不順的地方就縮小範圍、把話說清楚。` };
}

export { CAT_DOMAIN, PALACE_TO_CAT };
