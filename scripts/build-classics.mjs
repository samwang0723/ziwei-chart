// Parses the public-domain corpus in sources/corpus into src/kb/classics.json.
// All text in the JSON is copied verbatim (after s2t normalization) from the corpus,
// so every quoted 原文 in the app can be traced back to its source file.
import fs from 'node:fs';
const C = (f) => fs.readFileSync(new URL(`../sources/corpus/${f}.txt`, import.meta.url), 'utf8');
const MAIN = ['紫微','天機','太陽','武曲','天同','廉貞','天府','太陰','貪狼','巨門','天相','天梁','七殺','破軍'];
const AUX = ['文昌','文曲','左輔','右弼','天魁','天鉞','祿存','天馬','擎羊','陀羅','火星','鈴星','地空','地劫'];
const ALL = [...MAIN, ...AUX];
const tidy = (s) => s.replace(/[ \t\u3000]+/g, '').trim();

// ---------- 紫微斗數全書 ----------
const zw = C('紫微斗數全書').split('\n');
const sectionOf = (title) => {
  const i = zw.findIndex((l) => l.replace(/\s/g, '') === title.replace(/\s/g, ''));
  if (i < 0) throw new Error('missing ' + title);
  const lvl = (zw[i].match(/^=+/) || [''])[0].length;
  let j = i + 1;
  while (j < zw.length) { const m = zw[j].match(/^(=+)[^=]/); if (m && m[1].length <= lvl) break; j++; }
  return zw.slice(i + 1, j);
};
// 諸星問答
const qa = {};
const qaLines = sectionOf('===諸星問答論===');
let cur = null;
for (const raw of qaLines) {
  const m = raw.match(/^====(.+)====\s*$/);
  if (m) { const title = m[1]; const stars = ALL.filter((s) => title.includes(s)).concat(title.includes('化祿') ? ['化祿'] : [], title.includes('化權') ? ['化權'] : [], title.includes('化科') ? ['化科'] : [], title.includes('化忌') ? ['化忌'] : [], title.includes('天空地劫') ? ['地空', '地劫'] : []); cur = { title, stars: [...new Set(stars)], lines: [] }; qa[title] = cur; continue; }
  const t = tidy(raw); if (cur && t) cur.lines.push(t);
}
const starQA = {};
for (const sec of Object.values(qa)) for (const s of sec.stars) (starQA[s] ||= []).push({ chapter: '卷一·諸星問答論·' + sec.title, lines: sec.lines });

// 卷二 命宮 per star
const ming = sectionOf('===一 命宮===');
const mingStar = {};
let curStar = null;
for (const raw of ming) {
  const t = tidy(raw); if (!t) continue;
  const indented = /^[ \t\u3000]/.test(raw);
  const starStart = !indented && ALL.find((s) => t.startsWith(s) && !/^(.{2,3})入(男|女)命|入限/.test(t));
  if (starStart && /^(.{2})(屬)?[金木水火土]|^(.{2})[，,]|^.{2}(屬|乃)/.test(t)) { curStar = starStart; }
  if (!curStar) continue;
  const o = (mingStar[curStar] ||= { general: [], branch: [], male: [], female: [], limit: [] });
  if (/入男命吉凶訣/.test(t)) { o._mode = 'male'; continue; }
  if (/入女命吉凶訣/.test(t)) { o._mode = 'female'; continue; }
  if (/入限吉凶訣/.test(t)) { o._mode = 'limit'; continue; }
  if (indented && /^[子丑寅卯辰巳午未申酉戌亥]+宮/.test(t) && !o._mode) { const br = t.match(/^([子丑寅卯辰巳午未申酉戌亥]+)宮/)[1].split(''); o.branch.push({ branches: br, text: t }); continue; }
  (o[o._mode || 'general']).push(t);
}
for (const o of Object.values(mingStar)) delete o._mode;

// 卷二 other palaces
const PAL = { '二兄弟': '兄弟', '三妻妾': '夫妻', '四子女': '子女', '五財帛': '財帛', '六疾厄': '疾厄', '七遷移': '遷移', '八奴僕': '僕役', '九官祿': '官祿', '十田宅': '田宅', '十一福德': '福德', '十二父母': '父母' };
const palaceStar = {};
for (const [h, p] of Object.entries(PAL)) {
  const lines = sectionOf(`===${h}===`).map(tidy).filter(Boolean);
  const o = (palaceStar[p] = { chapter: '卷二·' + h, intro: [], stars: {} });
  for (const l of lines) {
    const s = ALL.find((x) => l.startsWith(x)) || (l.startsWith('羊') || l.startsWith('擎羊') ? '擎羊' : null);
    if (s) (o.stars[s] ||= []).push(l); else if (l.startsWith('文昌文曲')) { (o.stars['文昌'] ||= []).push(l); (o.stars['文曲'] ||= []).push(l); } else o.intro.push(l);
  }
}
// 賦文 (verbatim sentences) for searching
const fu = {};
for (const t of ['太微賦', '形性賦', '斗數骨髓賦', '女命骨髓賦', '增補太微賦', '定富局', '定貴局', '定貧賤局', '定雜局']) {
  fu[t] = sectionOf(`===${t}===`).map(tidy).filter(Boolean).join('');
}

// ---------- 滴天髓闡微 天干 ----------
const dt = C('滴天髓闡微').split('\n');
const STEMS = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const STEM_KEY = { 甲: '甲木參天', 乙: '乙木雖柔', 丙: '丙火猛烈', 丁: '丁火柔中', 戊: '戊土固重', 己: '己土卑溼', 庚: '庚金帶煞', 辛: '辛金軟弱', 壬: '壬水通河', 癸: '癸水至弱' };
const ditian = {};
for (const s of STEMS) { const i = dt.findIndex((l) => l.startsWith(STEM_KEY[s])); ditian[s] = { verse: tidy(dt[i]), note: tidy(dt[i + 1] || '').replace(/^原注：/, '') }; }
const findLine = (arr, key) => tidy(arr.find((l) => l.includes(key)) || '');
const ditianMisc = {
  衰旺: findLine(dt, '能知衰旺之真機'),
  何知其人富: findLine(dt, '何知其人富'),
  何知其人貴: findLine(dt, '何知其人貴'),
  何知其人貧: findLine(dt, '何知其人貧'),
  何知其人賤: findLine(dt, '何知其人賤'),
  何知其人吉: findLine(dt, '何知其人吉'),
  何知其人凶: findLine(dt, '何知其人凶'),
  何知其人壽: findLine(dt, '何知其人壽'),
  何知其人夭: findLine(dt, '何知其人夭'),
  歲運: findLine(dt, '休囚繫乎運'),
  夫妻: findLine(dt, '夫妻因緣宿世來'),
  子女: findLine(dt, '子女根枝一世傳'),
  六親: findLine(dt, '父母或降與或替'),
  中和: findLine(dt, '既識中和之正理'),
};

// ---------- 窮通寶鑑 ----------
const qt = C('窮通寶鑑').split('\n');
const qiongtong = {};
const ELE = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const MONTH_CN = ['正','二','三','四','五','六','七','八','九','十','十一','十二'];
for (const s of STEMS) {
  qiongtong[s] = {};
  for (let m = 1; m <= 12; m++) {
    const key = `${MONTH_CN[m - 1]}月${s}${ELE[s]}`;
    const idx = qt.findIndex((l) => tidy(l).startsWith(key));
    if (idx < 0) continue;
    const paras = [tidy(qt[idx])];
    for (let k = idx + 1; k < qt.length && paras.length < 4; k++) { const l = tidy(qt[k]); if (!l || l.startsWith('{|') || l.startsWith('=') || /^[正二三四五六七八九十]+月/.test(l)) break; paras.push(l); }
    qiongtong[s][m] = paras;
  }
}

// ---------- 子平真詮 ----------
const zp = C('子平真詮').split(/\n(?=## )/);
const ziping = {};
for (const ch of zp) { const [h, ...rest] = ch.split('\n'); const title = h.replace(/^## /, '').trim(); ziping[title] = rest.map(tidy).filter((l) => l && !/中華典藏|在線閱讀|子平真詮_|zj_|function|document|px|\$|國學|營利|網友|cambrian|PDF|論壇|專題|書單/.test(l) && (l.match(/[\u4e00-\u9fff]/g) || []).length >= 12 && l.replace(/\s/g, '') !== title.replace(/\s/g, '')); }

// ---------- 三命通會 (hard-wrapped; join paragraphs) ----------
const sm = C('三命通會').split('\n');
const sanming = {};
for (let i = 0; i < sm.length; i++) {
  const m = sm[i].match(/^==([^=].*?)==\s*$/); if (!m) continue;
  const body = []; for (let j = i + 1; j < sm.length && !/^==/.test(sm[j]); j++) body.push(sm[j]);
  const joined = body.join('').replace(/[ \t\u3000]+/g, '');
  sanming[m[1].trim()] = joined.split(/(?<=[。」”])/).filter(Boolean).slice(0, 30);
}


// ---------- 淵海子平 ----------
const yhRaw = C('淵海子平').split(/\n(?=# )/);
const yuanhai = {};
for (const ch of yhRaw) {
  const lines = ch.split('\n');
  const title = lines[0].replace(/^#\s*/, '').trim();
  if (!title) continue;
  yuanhai[title] = lines.slice(1).map(tidy).filter((l) => l && (l.match(/[\u4e00-\u9fff]/g) || []).length >= 8).slice(0, 12);
}

// ---------- 神峰通考（獨立短標題分段） ----------
const sfLines = C('神峰通考').split('\n');
const shenfeng = {};
let sfTitle = '敘';
let sfBuf = [];
const flushSf = () => {
  const arr = sfBuf.map(tidy).filter((l) => l && (l.match(/[\u4e00-\u9fff]/g) || []).length >= 10);
  if (arr.length) shenfeng[sfTitle] = arr.slice(0, 12);
};
for (const raw of sfLines) {
  const t = raw.trim();
  if (t && t.length <= 16 && /[說類論法]$/.test(t) && !/[，。；：]/.test(t)) { flushSf(); sfTitle = t; sfBuf = []; continue; }
  sfBuf.push(raw);
}
flushSf();

// ---------- 任鐵樵《滴天髓闡微》分段（任氏曰） ----------
const ditianRen = {};
const REN_KEYS = { 體用: '十三、體用', 月令: '十五、月令', 衰旺: '十七、衰旺', 中和: '十八、中和', 通關: '二十、通關', 官殺: '二十一、官殺', 傷官: '二十二、傷官', 歲運: '二十八、歲運' };
for (const [key, head] of Object.entries(REN_KEYS)) {
  const i = dt.findIndex((l) => l.includes(head));
  if (i < 0) continue;
  let j = i + 1;
  const body = [];
  while (j < dt.length && !/^===/.test(dt[j])) { body.push(dt[j]); j++; }
  const verse = tidy(body.find((l) => l && !l.startsWith('原注') && !l.startsWith('任氏') && !/^[甲乙丙丁戊己庚辛壬癸]{1,4}$/.test(tidy(l))) || '');
  const ri = body.findIndex((l) => /任氏[曰日]/.test(l));
  let ren = '';
  if (ri >= 0) {
    const acc = [];
    for (let k = ri; k < body.length && acc.join('').length < 280; k++) {
      const l = tidy(body[k]); if (!l) { if (acc.length) break; continue; }
      if (k > ri && /^任氏/.test(l)) break;
      acc.push(l);
    }
    ren = acc.join('');
  }
  ditianRen[key] = { verse, ren: ren.replace(/^任氏[曰日][：:;；]?/, '') };
}

// ---------- 窮通寶鑑調候用神（取「N月X水，專用／先…」撮要句） ----------
const tiaohou = {};
const MONTH_KEYS = ['正月','二月','三月','四月','五月','六月','七月','八月','九月','十月','十一月','十二月'];
const yongFrom = (text) => {
  const stems = [];
  const add = (s) => { if (s && !stems.includes(s)) stems.push(s); };
  for (const m of text.matchAll(/專用([甲乙丙丁戊己庚辛壬癸])/g)) add(m[1]);
  for (const m of text.matchAll(/先用([甲乙丙丁戊己庚辛壬癸])/g)) add(m[1]);
  for (const m of text.matchAll(/先([甲乙丙丁戊己庚辛壬癸])後([甲乙丙丁戊己庚辛壬癸])/g)) { add(m[1]); add(m[2]); }
  for (const m of text.matchAll(/次(?:用|取)([甲乙丙丁戊己庚辛壬癸])/g)) add(m[1]);
  for (const m of text.matchAll(/([甲乙丙丁戊己庚辛壬癸][金木水火土])為佐/g)) add(m[1][0]);
  return stems;
};
for (const s of STEMS) {
  tiaohou[s] = {};
  for (let m = 1; m <= 12; m++) {
    const key = `${MONTH_KEYS[m - 1]}${s}`;
    const all = [];
    let from = 0;
    for (;;) {
      const idx = qt.findIndex((l, i) => i >= from && tidy(l).startsWith(key));
      if (idx < 0) break;
      all.push(idx); from = idx + 1;
    }
    // take the first heading in the stem's own month essay (skip tables later)
    const start = all[0];
    if (start == null) continue;
    const nextKey = m < 12 ? `${MONTH_KEYS[m]}${s}` : null;
    let end = qt.length;
    for (let k = start + 1; k < qt.length; k++) {
      const t = tidy(qt[k]);
      if (nextKey && t.startsWith(nextKey)) { end = k; break; }
      if (/^===\s*/.test(qt[k]) && k > start + 1) { end = k; break; }
      if (m === 12 && /^===/.test(qt[k]) && k > start + 1) { end = k; break; }
    }
    const chunk = qt.slice(start, end).map(tidy).filter(Boolean).join('');
    const sents = chunk.split(/(?<=[。])/).filter((x) => x.startsWith(key) && /專用|先用|先.|次用|次取/.test(x));
    const pick = (sents.sort((a, b) => a.length - b.length)[0]) || chunk.split(/(?<=[。])/)[0] || '';
    tiaohou[s][m] = { yong: yongFrom(pick), text: pick.slice(0, 180) };
  }
}

// ---------- 李虛中命書、玉照定真經（取可引用長句） ----------
const sentSplit = (t) => t.replace(/[ \t\u3000]+/g, '').split(/(?<=[。])/).filter((x) => (x.match(/[\u4e00-\u9fff]/g) || []).length >= 16).slice(0, 40);
const lizhong = sentSplit(C('李虛中命書'));
const yuzhao = sentSplit(C('玉照定真經').replace(/〈注云/g, '注云').replace(/〉/g, '。'));

const out = { generatedFrom: 'sources/corpus/*.txt', starQA, mingStar, palaceStar, fu, ditian, ditianMisc, qiongtong, ziping, sanming, yuanhai, shenfeng, ditianRen, tiaohou, lizhong, yuzhao };
fs.writeFileSync(new URL('../src/kb/classics.json', import.meta.url), JSON.stringify(out));
console.log('stars QA', Object.keys(starQA).length, 'mingStar', Object.keys(mingStar).length, 'palaces', Object.keys(palaceStar).length, 'qt', Object.values(qiongtong).map((x) => Object.keys(x).length).join(','), 'zp', Object.keys(ziping).length, 'sm', Object.keys(sanming).length, 'yh', Object.keys(yuanhai).length, 'sf', Object.keys(shenfeng).length, 'th', tiaohou['壬']?.[6], 'bytes', JSON.stringify(out).length);
console.log(JSON.stringify(ditianMisc).slice(0, 600));
console.log(Object.keys(mingStar).join(' '));
console.log(JSON.stringify(mingStar['天同']).slice(0, 800));
console.log(JSON.stringify(qiongtong['壬'][6]).slice(0, 300));
