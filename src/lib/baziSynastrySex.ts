/**
 * 合婚「親密與性愛契合」的加強版：雙方性慾強度、性需求、喜愛的風格與方式、卡關點與實戰建議。
 * 純八字、只「讀」既有資料，不參與合婚總分或任何既有評分。
 *
 * 判斷依據（每個結論都附「依據」字串）：
 *  - 水火比例：水主腎氣與情慾流動，火主熱情爆發。
 *  - 食傷旺度：感官、享受與情慾表現。
 *  - 日支：自坐十二長生（沐浴＝桃花帶、帝旺、墓、絕）、日支坐桃花（子午卯酉）。
 *  - 紅豔煞（以日干查）、日支藏干的配偶星（男財／女官殺）。
 *  - 日主陰陽剛柔、主導十神、日支夫妻宮的五行氣質、寒暖燥濕。
 */
import type { BaZi } from './bazi';
import { GOD_GROUP, tenGod, yinyang } from './bazi';
import { STEM_ELEMENT, BRANCH_ELEMENT } from './consts';

export interface SexPerson {
  name: string;
  libido: number;          // 0–100，性慾強度
  level: string;           // 高漲／偏高／中等偏熱／中等／偏淡
  basis: string[];         // 依據逐條
  frequency: string;       // 頻率與進入狀態的傾向
  initiative: string;      // 主動／被動
  need: string;            // 性需求：要什麼才滿足
  dominance: string;       // 主導權偏好
  style: string;           // 偏好的刺激與方式
  turnOns: string[];       // 開關
  turnOffs: string[];      // 地雷
  tone: string;            // 風格代碼（供配對比較）
}
export interface SexReport {
  a: SexPerson; b: SexPerson;
  compare: string;         // 性慾落差比較
  chemistry: string;       // 床上的化學反應
  blocks: string[];        // 卡關點
  tips: string[];          // 3–4 條實戰建議
}

interface Info { share: Record<string, number>; groupShare: Record<string, number>; climate: { t: number; m: number } }
type In = { bz: BaZi; name: string; share: Record<string, number>; groupShare: Record<string, number>; climate: { t: number; m: number } };

const pc = (x: number) => `${Math.round(x * 100)}%`;
const HONGYAN: Record<string, string> = { 甲: '午', 乙: '申', 丙: '寅', 丁: '未', 戊: '辰', 己: '辰', 庚: '戌', 辛: '酉', 壬: '子', 癸: '申' };
const TAOHUA_ZHI = ['子', '午', '卯', '酉'];
const AN_HE: [string, string][] = [['寅', '丑'], ['午', '亥'], ['卯', '申']];

const topGroup = (x: In) => ['比劫', '印', '食傷', '財', '官殺'].sort((p, q) => x.groupShare[q] - x.groupShare[p]);

// ───────── 每個主導十神類別的床上風格 ─────────
const GROUP_STYLE: Record<string, { tone: string; dominance: string; style: string; on: string[]; off: string[] }> = {
  食傷: {
    tone: '感官型', dominance: '喜歡互有攻守、輪流帶節奏，被管太死會掃興',
    style: '重視前戲：親吻、撫摸、耳邊說的情話與挑逗都很重要，喜歡被逗、被稱讚，感官的細節（光線、香氣、音樂、材質）越講究越投入；節奏宜有變化，慢慢挑逗之後再放開。',
    on: ['耳邊低聲說情話、講出想要什麼', '長時間前戲與全身撫摸', '用稱讚與反應回饋對方的表現', '氣味、燈光等氛圍布置'],
    off: ['還沒熱就直接進入正題', '對方悶不吭聲、沒有回應', '被催促或草草結束'],
  },
  財: {
    tone: '感官型', dominance: '想主導場面、掌握節奏，喜歡感覺「對方在我手裡」的掌控感',
    style: '務實而直接，重視身體的實感與滿足，喜歡明確、看得見的回應；偏好有規劃、有默契的節奏，也享受佔有對方的感覺。',
    on: ['主動的身體接觸與明確的邀請', '對方在對方面前放得開、大方展現', '偶爾的驚喜與新的嘗試'],
    off: ['對方被動、冷淡或敷衍', '被拒絕又沒有理由', '斤斤計較或在床上談錢與家務'],
  },
  官殺: {
    tone: '激烈型', dominance: '喜歡掌控節奏，也喜歡被強勢、有魄力的對方帶著走，攻守要明確',
    style: '偏好激烈、緊湊、有力道的肢體互動，喜歡有張力與征服感；一旦被點燃就很投入，但需要對方敢給回應、敢表達想要什麼。',
    on: ['對方展現自信與慾望', '節奏加快、力道加重的肢體衝擊', '帶一點拉扯、主導與被主導的遊戲'],
    off: ['對方猶豫不決、一直等', '被冷落或被當成例行公事', '對方在最後一刻退縮'],
  },
  印: {
    tone: '溫存型', dominance: '偏好被對方引領、被照顧，但要感到安全才會放開',
    style: '偏愛慢節奏、深層的貼合與緊密的擁抱，重視被珍惜的感覺；前戲與情緒上的安全感比技巧更重要，事後的溫存、擁抱與聊天是必要的一部分。',
    on: ['被溫柔地擁抱、親吻與撫摸', '對方說出在乎與愛', '慢慢升溫、沒有壓力的氣氛'],
    off: ['被催促或帶有命令口氣', '事後立刻轉身睡覺或滑手機', '在不安全、會被打擾的環境'],
  },
  比劫: {
    tone: '互攻型', dominance: '喜歡平等、互有攻守，不喜歡被單方面主導',
    style: '直來直往、重實際感受，喜歡有來有回的互動，誰都能先開口；享受一起探索、一起玩的感覺，討厭被要求配合卻沒有回應。',
    on: ['彼此都主動、輪流主導', '直接說出想要的方式', '一起嘗試新東西、開玩笑'],
    off: ['被當成配角、單方面承受', '對方不聽回饋', '事後被比較或被批評表現'],
  },
};
const EL_ADD: Record<string, { style: string; on: string; off: string }> = {
  木: { style: '日主屬木，有原則、在意被尊重，喜歡對方順著節奏推進，不喜歡被硬逼。', on: '對方先用溫和的肢體動作建立默契', off: '對方硬來、不聽制止' },
  火: { style: '日主屬火，熱情來得快、也容易燒得猛，喜歡有情緒的張力與眼神。', on: '眼神接觸、挑逗的穿著與肢體暗示', off: '對方慢吞吞、毫無情緒起伏' },
  土: { style: '日主屬土，慢熱但穩定，重視熟悉感與信任，越熟悉越放得開。', on: '固定而安心的環境、慢慢推進', off: '突然的變化或被打斷' },
  金: { style: '日主屬金，重感受與自尊，喜歡乾淨、講究、有品質的性愛。', on: '乾淨的身體、整潔的環境、有品味的布置', off: '髒亂、粗糙、被批評身材或表現' },
  水: { style: '日主屬水，情緒與感受先行，喜歡被撩撥到心裡發癢，也容易隨情緒忽冷忽熱。', on: '先撩情緒：曖昧訊息、眼神、擁抱', off: '情緒沒被接住、感覺被當成工具' },
};
const ZHI_ADD: Record<string, { style: string; on: string }> = {
  木: { style: '夫妻宮屬木，對新鮮感與變化有興趣，願意嘗試新姿勢、新場景。', on: '換個地方、換個時間的新鮮感' },
  火: { style: '夫妻宮屬火，喜歡熱情外放、節奏快一點的互動。', on: '熱情的親吻與主動的擁抱' },
  土: { style: '夫妻宮屬土，偏好熟悉、安心的節奏，喜歡貼身、實在的感覺。', on: '長時間的身體貼合' },
  金: { style: '夫妻宮屬金，在意細節與整潔，喜歡乾淨、俐落的節奏。', on: '洗過澡、換上喜歡的衣著' },
  水: { style: '夫妻宮屬水，情緒化、感受力強，喜歡先有情緒的鋪陳。', on: '低聲的情話與親密的耳語' },
};

function person(x: In): SexPerson {
  const bz = x.bz, dm = bz.dayMaster, dz = bz.pillars[2];
  const water = x.share['水'], fire = x.share['火'], shang = x.groupShare['食傷'];
  let s = 34 + 42 * (water + fire) + 40 * shang;
  const basis: string[] = [`水占 ${pc(water)}、火占 ${pc(fire)}（水主腎氣情慾流動、火主熱情爆發）；食傷占 ${pc(shang)}（感官與情慾表現）`];
  const ds = dz.dishi;
  if (ds === '沐浴') { s += 12; basis.push(`日柱${dz.gz}自坐沐浴（傳統上的桃花帶），情慾與異性吸引力天生較旺`); }
  else if (ds === '帝旺') { s += 8; basis.push(`日柱${dz.gz}自坐帝旺，精力與慾望都偏強`); }
  else if (ds === '墓') { s -= 8; basis.push(`日柱${dz.gz}自坐墓庫，情慾偏內斂、不容易外露`); }
  else if (ds === '絕') { s -= 8; basis.push(`日柱${dz.gz}自坐絕地，性慾表現偏淡`); }
  else if (ds === '死' || ds === '病') { s -= 4; basis.push(`日柱${dz.gz}自坐${ds}，慾望表現較不張揚`); }
  if (TAOHUA_ZHI.includes(dz.zhi)) { s += 7; basis.push(`日支${dz.zhi}屬子午卯酉，本身就是桃花位`); }
  if (HONGYAN[dm] === dz.zhi) { s += 8; basis.push(`日支${dz.zhi}為${dm}日的紅豔煞，情慾濃、魅力強`); }
  else if (bz.pillars.some((p) => p.zhi === HONGYAN[dm])) { s += 4; basis.push(`${dm}日的紅豔煞在${HONGYAN[dm]}，命局帶紅豔，情感需求較強`); }
  const spouseG = bz.gender === '男' ? '財' : '官殺';
  const dzGods = dz.zhiGods.map((g) => GOD_GROUP[g]);
  if (dzGods.includes(spouseG)) { s += 5; basis.push(`日支${dz.zhi}藏${bz.gender === '男' ? '財星' : '官殺'}（${bz.gender === '男' ? '男命的妻星' : '女命的夫星'}），夫妻宮帶配偶星，對伴侶的身體吸引力需求明顯`); }
  const zs = bz.pillars.map((p) => p.zhi);
  const he = zs.filter((z, i) => i !== 2).some((z) => AN_HE.some(([p, q]) => (p === dz.zhi && q === z) || (q === dz.zhi && p === z)));
  if (he) { s += 3; basis.push(`日支${dz.zhi}與命局其他地支暗合，情慾藏在心裡，但一被點燃就很投入`); }
  const libido = Math.round(Math.max(18, Math.min(96, s)));
  const level = libido >= 78 ? '高漲' : libido >= 66 ? '偏高' : libido >= 55 ? '中等偏熱' : libido >= 44 ? '中等' : '偏淡、慢熱';
  const g = topGroup(x);
  const main = g[0];
  const gs = GROUP_STYLE[main];
  const yang = yinyang(dm) === '陽';
  const t = x.climate.t;
  const moodDep = water >= 0.3 && shang < 0.2;
  const initiative = yang && libido >= 55 ? '主動出擊型：想要就會主動靠近、暗示或直接開口，不太會等對方先來'
    : !yang && libido >= 66 ? '外柔內熱型：表面上含蓄，心裡想要的不少，需要對方先給一個安全的訊號，之後會很投入'
      : !yang ? '被動等待型：多半等對方來引導，需要先有情緒與氣氛的鋪陳，才會慢慢進入狀態'
        : '看氣氛型：本身能主動，但要先確定對方有興趣才出手，被拒絕會退回去';
  const frequency = libido >= 78 ? '慾望旺、頻率需求偏高，體力與情緒允許時幾乎隨時能進入狀態；被冷落一段時間會明顯感覺被忽視。'
    : libido >= 66 ? '慾望偏高，節奏穩定，對方主動就很容易被點燃；一週多次也不會覺得負擔。'
      : libido >= 55 ? '中等偏熱，有情緒、有氛圍時很投入，平常則不一定主動。'
        : libido >= 44 ? '中等，看當天狀態與情緒，需要一點時間暖身。'
          : '慢熱型，性慾不算強，重視情緒連結多過身體需求；被催促會更沒興趣。';
  const needMap: Record<string, string> = {
    感官型: '最需要的是被撩、被稱讚、被專心對待：前戲夠長、語言與觸感都到位，才會真正滿足。',
    激烈型: '最需要的是張力與投入：對方要敢、要有回應，力道與節奏都要到位，敷衍會讓對方很快沒興趣。',
    溫存型: '最需要的是安全感與被珍惜：先被擁抱、被告訴在乎，身體才會放鬆；事後的溫存跟做愛本身一樣重要。',
    互攻型: '最需要的是對等與回應：雙方都投入、都能開口，才會覺得盡興。',
  };
  const yyTxt = yang ? `日主${dm}屬陽，性子偏剛、偏主動` : `日主${dm}屬陰，性子偏柔、偏含蓄`;
  const ea = STEM_ELEMENT[dm], ez = BRANCH_ELEMENT[dz.zhi];
  const climateNote = t <= -0.18 ? ' 命局偏寒，身體與情緒都需要更多時間暖起來，前戲要拉長。' : t >= 0.18 ? ' 命局偏暖，熱得快，前戲不必太久，但也容易急。' : '';
  return {
    name: x.name, libido, level, basis,
    frequency: frequency + (moodDep ? ' 水旺而食傷不顯，慾望容易受情緒左右，心情好時很投入、低落時完全不想。' : ''),
    initiative,
    need: needMap[gs.tone],
    dominance: `${gs.dominance}；${yyTxt}。`,
    style: `${gs.style}${EL_ADD[ea].style}${ZHI_ADD[ez].style}${climateNote}`,
    turnOns: [...gs.on.slice(0, 3), EL_ADD[ea].on, ZHI_ADD[ez].on],
    turnOffs: [...gs.off.slice(0, 2), EL_ADD[ea].off],
    tone: gs.tone,
  };
}

const pair = (a: string, b: string, x: string, y: string) => (a === x && b === y) || (a === y && b === x);
const ZHI_HE = [['子', '丑'], ['寅', '亥'], ['卯', '戌'], ['辰', '酉'], ['巳', '申'], ['午', '未']];
const ZHI_CHONG = [['子', '午'], ['丑', '未'], ['寅', '申'], ['卯', '酉'], ['辰', '戌'], ['巳', '亥']];
const ZHI_HAI = [['子', '未'], ['丑', '午'], ['寅', '巳'], ['卯', '辰'], ['申', '亥'], ['酉', '戌']];
const SANHE_G = [['申', '子', '辰'], ['亥', '卯', '未'], ['寅', '午', '戌'], ['巳', '酉', '丑']];
const XING = [['寅', '巳'], ['巳', '申'], ['申', '寅'], ['丑', '戌'], ['戌', '未'], ['未', '丑'], ['子', '卯']];

export function buildSexReport(A: In, B: In): SexReport {
  const a = A.name, b = B.name;
  const pa = person(A), pb = person(B);
  const diff = pa.libido - pb.libido;
  const hi = diff >= 0 ? pa : pb, lo = diff >= 0 ? pb : pa;
  const compare = Math.abs(diff) <= 10
    ? `兩人性慾強度接近（${a} ${pa.libido}、${b} ${pb.libido}），需求大致對得上，不會常出現「一個想要、一個嫌累」。`
    : Math.abs(diff) <= 22
      ? `${hi.name}性慾較強（${hi.libido}），${lo.name}（${lo.libido}）偏溫和：大部分時候對得上，但${hi.name}想要的次數會多一些，${lo.name}累的時候容易被誤會成冷淡。`
      : `性慾落差明顯：${hi.name}${hi.libido}、${lo.name}${lo.libido}。${hi.name}想要的頻率與強度都比較高，${lo.name}容易覺得被要求、被追著跑；不說開的話，一個會覺得被拒絕，一個會覺得被逼。`;
  const za = A.bz.pillars[2].zhi, zb = B.bz.pillars[2].zhi;
  const rel = ZHI_HE.some(([x, y]) => pair(za, zb, x, y)) ? '六合' : ZHI_CHONG.some(([x, y]) => pair(za, zb, x, y)) ? '六沖'
    : za !== zb && AN_HE.some(([x, y]) => pair(za, zb, x, y)) ? '暗合' : SANHE_G.some((g) => g.includes(za) && g.includes(zb) && za !== zb) ? '半合'
      : ZHI_HAI.some(([x, y]) => pair(za, zb, x, y)) ? '相害' : XING.some(([x, y]) => pair(za, zb, x, y)) || (za === zb && ['辰', '午', '酉', '亥'].includes(za)) ? '相刑' : '';
  const chem: string[] = [];
  if (rel === '六合') chem.push(`夫妻宮${za}${zb}六合：兩人的身體天然有黏性，擁抱與貼合的感覺很合，肢體上容易找到彼此舒服的節奏，是床上最有利的結構。`);
  else if (rel === '暗合') chem.push(`夫妻宮${za}${zb}暗合：私下的吸引力比表面看到的更強，兩人獨處、關燈之後反而更放得開，帶一點「說不清的默契」。`);
  else if (rel === '半合') chem.push(`夫妻宮${za}${zb}半合：氣是通的，節奏容易合拍，一起嘗試新東西時比較不會尷尬。`);
  else if (rel === '六沖') chem.push(`夫妻宮${za}${zb}相沖：吸引力常常很強、甚至帶電，但節奏與情緒也容易對撞，有時很激烈、有時突然冷掉，起伏大。`);
  else if (rel === '相刑') chem.push(`夫妻宮${za}${zb}相刑：親密中的分寸較難拿捏，力道、速度或一句話都可能讓對方瞬間掃興。`);
  else if (rel === '相害') chem.push(`夫妻宮${za}${zb}相害：表面配合，但心裡的不滿容易悶著，床上可能「做了卻沒有真正盡興」。`);
  else chem.push(`夫妻宮${za}與${zb}沒有明顯合沖：身體默契不是天生的，要靠溝通與經驗慢慢培養，好處是可以一起找出最適合的節奏。`);
  const tA = A.climate.t, tB = B.climate.t, mA = A.climate.m, mB = B.climate.m;
  const hot = (t: number) => t >= 0.18, cold = (t: number) => t <= -0.18;
  if ((cold(tA) && hot(tB)) || (hot(tA) && cold(tB))) chem.push(`寒暖互補（${cold(tA) ? a : b}偏寒、${hot(tA) ? a : b}偏暖）：偏熱的一方能把另一方暖起來，偏寒的一方能讓熱度降得剛好，是「水火既濟」的搭配。`);
  if ((mA >= 0.18 && mB <= -0.18) || (mB >= 0.18 && mA <= -0.18)) chem.push('燥濕互補：一方能滋潤另一方，貼合時的感覺比較順，彼此身體反應也容易同步。');
  if (hot(tA) && hot(tB)) chem.push('兩人命局都偏暖偏燥：一碰就著、節奏偏快偏急，激情夠，但容易草草了事。');
  if (cold(tA) && cold(tB)) chem.push('兩人命局都偏寒：慢熱、需要比較長的暖身時間，氣氛不到位時容易各自冷掉。');
  if (mA >= 0.18 && mB >= 0.18) chem.push('兩人都偏濕：情緒容易影響狀態，氣氛低落時性慾也跟著下降。');
  if (pa.tone === pb.tone) chem.push(`兩人都偏「${pa.tone}」：喜好方向一致，${pa.tone === '激烈型' ? '都喜歡有張力與力道' : pa.tone === '溫存型' ? '都重視溫柔與事後溫存' : pa.tone === '感官型' ? '都重視前戲與感官細節' : '都喜歡平等互有攻守'}，容易懂彼此想要什麼。`);
  else chem.push(`風格不同：${a}偏「${pa.tone}」、${b}偏「${pb.tone}」，一個要的東西另一個不一定第一個想到，需要互相說出口。`);
  // 誰主導
  const yA = yinyang(A.bz.dayMaster), yB = yinyang(B.bz.dayMaster);
  if (yA !== yB) chem.push(`${yA === '陽' ? a : b}（陽干）在床上較常主動帶節奏，${yA === '陽' ? b : a}（陰干）較常順勢接納，一攻一守的分工比較自然。`);
  else chem.push(`兩人日主同為${yA}干${yA === '陽' ? '，都偏主動，誰帶節奏要靠默契' : '，都偏含蓄，容易互相等對方先出手，需要有人先邁出一步'}。`);

  const blocks: string[] = [];
  if (Math.abs(diff) > 22) blocks.push(`頻率落差：${hi.name}想要得比較多，${lo.name}被動或累的時候容易敷衍了事；建議約定「不想要時怎麼溫柔拒絕、怎麼補償擁抱」，而不是勉強。`);
  if (rel === '六沖' || rel === '相刑') blocks.push(`夫妻宮${rel}：節奏與力道容易對不上，一方覺得剛好、另一方覺得太快或太重，要在過程中開口調整。`);
  if (rel === '相害') blocks.push('夫妻宮相害：不滿意卻不說，久了累積成「例行公事」的冷淡。');
  if (pa.tone !== pb.tone) {
    const slow = [pa, pb].find((p) => p.tone === '溫存型'), fast = [pa, pb].find((p) => p.tone === '激烈型');
    if (slow && fast) blocks.push(`前戲長短不一：${fast.name}偏激烈型、想快點進入狀態，${slow.name}偏溫存型、需要慢慢暖身；${fast.name}太急會讓${slow.name}放不開。`);
    const sense = [pa, pb].find((p) => p.tone === '感官型');
    if (sense && fast) blocks.push(`${sense.name}重視前戲與語言挑逗，${fast.name}偏好直接、激烈的節奏，前戲容易被跳過。`);
  }
  if (cold(tA) && cold(tB)) blocks.push('兩人都慢熱：容易各自等對方先開口，氣氛遲遲升不起來。');
  if (hot(tA) && hot(tB)) blocks.push('兩人都急：節奏太快，容易忽略前戲與事後的溫存。');
  if ([pa, pb].some((p) => p.initiative.startsWith('被動')) && [pa, pb].every((p) => !p.initiative.startsWith('主動'))) blocks.push('雙方都偏被動等待：需要有人先製造氣氛，否則容易一直沒有進展。');
  const shy = [pa, pb].filter((p) => p.initiative.startsWith('被動') || p.initiative.startsWith('外柔'));
  if (shy.length && !blocks.some((s) => s.includes('說不出口'))) blocks.push(`${shy.map((p) => p.name).join('與')}偏含蓄，想要什麼不太說出口，對方只能用猜的，容易猜錯。`);
  if (!blocks.length) blocks.push('沒有明顯的先天卡關點：主要風險是太熟悉後變成例行公事，偶爾換點新鮮感即可。');

  const tips: string[] = [];
  const slower = Math.abs(diff) > 10 ? lo : [pa, pb].find((p) => p.tone === '溫存型') ?? pa;
  const other = slower === pa ? pb : pa;
  tips.push(`前戲以較慢熱的一方為準：${slower.name}需要${slower.level.startsWith('偏淡') || slower.tone === '溫存型' ? '較長的暖身、擁抱與情話' : '先有氣氛與安全感'}，${other.name}可以把節奏放慢，先親吻、撫摸、耳邊說想要什麼，再進入正題。`);
  tips.push(`直接說出喜好：${a}的開關是「${pa.turnOns[0]}」、「${pa.turnOns[1]}」；${b}的開關是「${pb.turnOns[0]}」、「${pb.turnOns[1]}」。床上可以直接問「這樣可以嗎？還要嗎？」，比猜更準。`);
  if (Math.abs(diff) > 10) tips.push(`頻率落差的處理：${hi.name}想要時用擁抱與暗示邀請，不要帶壓力；${lo.name}不想要時，用親吻或擁抱回應，並說清楚「不是不想要你」，避免被誤會成拒絕。`);
  else tips.push('頻率大致合得上：可以固定留一段不被打擾的兩人時間，把性愛當成共同的約會，而不是等「剛好有空」。');
  if (rel === '六沖' || rel === '相刑' || rel === '相害') tips.push(`夫妻宮${rel}的調解：做愛前後各留十分鐘聊天或擁抱，把過程中的不舒服用「我比較喜歡…」的方式講出來，避免悶著。`);
  else tips.push(hot(tA) && hot(tB) ? '兩人都偏急：刻意拉長前戲，並在事後多留一段擁抱與聊天，讓激情不只停在高潮。' : cold(tA) && cold(tB) ? '兩人都偏慢熱：先洗熱水澡、調暖燈光、一起喝點熱的，再開始親密，身體會比較快醒過來。' : '事後溫存：結束後多抱一會兒、說一句肯定的話，能讓下一次更放得開。');
  return { a: pa, b: pb, compare, chemistry: chem.join('\n'), blocks, tips };
}
