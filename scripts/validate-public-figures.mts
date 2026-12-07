/**
 * 由 docs/validation-runs/ 的 before.json、after.json（原 3 人，0c90e74 原始參數）、chinese-holdout.json（華人測試組，0c90e74 原始參數），
 * *-calibrated.json（依參考命盤校正、加六親規則前）與 *-liuqin.json（目前預設：校正＋六親規則）產生 docs/validation-public-figures.md 與 src/kb/validationSummary.json。
 * 先跑：OUT=docs/validation-runs/after-liuqin.json npx tsx scripts/validate-after.mts、
 *       OUT=docs/validation-runs/chinese-holdout-liuqin.json npx tsx scripts/validate-chinese.mts
 * 規則評分版：OUT=docs/validation-runs/after-rules.json npx tsx scripts/validate-after.mts、
 *       OUT=docs/validation-runs/chinese-holdout-rules.json npx tsx scripts/validate-chinese.mts
 * 雙模型整合版：OUT=docs/validation-runs/after-ensemble.json …、chinese-holdout-ensemble.json
 * 紫微單系統版：OUT=docs/validation-runs/after-ziwei.json npx tsx scripts/validate-after.mts、
 *       OUT=docs/validation-runs/chinese-holdout-ziwei.json npx tsx scripts/validate-chinese.mts
 * 化忌修正版：OUT=docs/validation-runs/after-ji.json …、chinese-holdout-ji.json
 * 多派技法版：OUT=docs/validation-runs/after-fx.json …、NPERM=1000 OUT=docs/validation-runs/chinese-holdout-fx.json …
 * 第 7 版（T-15）：OUT=docs/validation-runs/after-t15.json …、NPERM=1000 OUT=docs/validation-runs/chinese-holdout-t15.json …
 * 第 8 版（T-15 續：三疊、權忌交戰、煞坐流命、壓力年）：after-t15b.json、chinese-holdout-t15b.json
 * 第 9 版（T-16：管線重構，docs/algorithm/）：OUT=docs/validation-runs/after-t16.json …、NPERM=1000 OUT=docs/validation-runs/chinese-holdout-t16.json …
 * 第 10 版（T-17：年運檢討修正）：OUT=docs/validation-runs/after-t17.json …、NPERM=1000 OUT=docs/validation-runs/chinese-holdout-t17.json …
 * 第 11 版（T-18：V4 三盤疊宮、跨層連動、底盤修正與單領域雙軸標示）：OUT=docs/validation-runs/after-t18.json …、NPERM=1000 OUT=docs/validation-runs/chinese-holdout-t18.json …
 * 再跑：npx tsx scripts/validate-public-figures.mts
 */
import { readFileSync, writeFileSync } from 'node:fs';
const SCALE_KAPPA = JSON.parse(readFileSync('src/kb/scoreScale.json', 'utf8')).kappa;
import { PUBLIC_FIGURES } from '../src/lib/publicFigures';
import { HOLDOUT_FIGURES } from '../src/lib/holdoutFigures';
const B = JSON.parse(readFileSync('docs/validation-runs/before.json', 'utf8'));
const A = JSON.parse(readFileSync('docs/validation-runs/after.json', 'utf8'));
const C0 = JSON.parse(readFileSync('docs/validation-runs/chinese-holdout.json', 'utf8'));
const CC = JSON.parse(readFileSync('docs/validation-runs/chinese-holdout-calibrated.json', 'utf8'));
const AC = JSON.parse(readFileSync('docs/validation-runs/after-calibrated.json', 'utf8'));
const C = JSON.parse(readFileSync('docs/validation-runs/chinese-holdout-liuqin.json', 'utf8'));
const AL = JSON.parse(readFileSync('docs/validation-runs/after-liuqin.json', 'utf8'));
const GC = CC.pooled as Record<string, any>;
/** 目前預設：第 11 版（*-t18.json）。上一版是第 10 版（*-t17.json）。 */
const R = JSON.parse(readFileSync('docs/validation-runs/chinese-holdout-t18.json', 'utf8'));
const AR = JSON.parse(readFileSync('docs/validation-runs/after-t18.json', 'utf8'));
const ARP = JSON.parse(readFileSync('docs/validation-runs/after-t17.json', 'utf8'));
const GR = R.pooled as Record<string, any>;
/** 私人參考命盤 14 件事在歷史對照的命中數（事件本身不入庫；沒有回頭調參數） */
const REF_RULES = { n: 14, hits: 8, hitsBefore: 8 };
/** 上一個上線版本（第 10 版，T-17）的華人測試組結果 */
const GA = JSON.parse(readFileSync('docs/validation-runs/chinese-holdout-t17.json', 'utf8')).pooled as Record<string, any>;
import { GENERIC_DEFAULTS, CALIBRATED } from '../src/lib/engineParams';
/** 參考命盤擬合的彙總數字（事件本身不入庫），見 src/lib/engineParams.ts */
const REF = { n: 14, lambda: 0.3, lambdas: [[0, 9, 9], [0.003, 9, 9], [0.01, 10, 9], [0.03, 10, 10], [0.1, 11, 11], [0.3, 11, 11]] as [number, number, number][],
  inGeneric: 8, inTuned: 11, looTuned: 11, loyTuned: 11, permGeneric: { mean: 6.71, p: 0.31 }, permTuned: { mean: 8.53, p: 0.086 }, refit: { mean: 6.95, p: 0.098, n: 40 },
  // 六親規則（家庭）：力度事先定在 src/kb/liuqin.ts；只擬合兩個總倍率，同一套正則／留一法
  lq: { lambdas: [[0, 11, 11], [0.003, 11, 11], [0.01, 11, 11], [0.03, 11, 11], [0.1, 11, 11], [0.3, 11, 11], [1, 11, 11]] as [number, number, number][], lambda: 1, off: 12, prior: 11, permOff: 0.051, permPrior: 0.135, refit: { mean: 9.45, p: 0.195 } },
  unregularised: '不加正則（λ＝0）時 12 個參數全部會動（紫微權重 0.8、大運 0.95、喜用倍率 0.5、忌倍率 1.5…），在樣本內只對 10/14，留一法 9/14，只比原始參數的 8/14 多 1 件、也不如加正則後的 11/14，屬於過度擬合。' };
const G0 = C0.pooled as Record<string, any>;
const PARAM_LABEL: Record<string, string> = { weight: '紫微占綜合分比例', dayunW: '八字流年層的大運權重', bzUpperW: '八字流月／流日層的上一層權重', zwUpperW: '紫微上一層運限權重', xiScale: '喜用／次喜加分倍率', jiScale: '輕忌／忌扣分倍率', tiaohouStem: '調候用神中性略喜分', huaLu: '化祿基礎分', huaQuan: '化權基礎分', huaKe: '化科基礎分', zwJi: '紫微化忌倍率', chongW: '八字沖／刑扣分倍率', heW: '八字合日支加分倍率', lqZw: '紫微六親扣分倍率', lqBz: '八字六親扣分倍率' };
const pct = (x: number | null) => (x == null ? '—' : `${Math.round(x * 100)}%`);
const p2 = (x: number) => x.toFixed(2);
const p3 = (x: number) => (x < 0.005 ? '<0.01' : x.toFixed(2));
const fisher = (ps: number[]) => { const chi = -2 * ps.reduce((a, p) => a + Math.log(Math.max(p, 0.001)), 0); let s = 0, t = 1; const h = chi / 2; for (let i = 0; i < ps.length; i++) { if (i) t *= h / i; s += t; } return Math.min(1, Math.exp(-h) * s); };
const allF = [...PUBLIC_FIGURES, ...HOLDOUT_FIGURES];
const fig = (id: string) => allF.find((f) => f.id === id)!;
const G = C.pooled as Record<string, any>;
const famRows = (X: any) => X.people.flatMap((p: any) => p.rows);
const famIds = famRows(C).filter((r: any) => r.cat === '家庭').map((r: any) => r.id);
const okRow = (r: any) => (r.polarity === 'good') === (r.s.combined > 50);
const famN = famIds.length;
const famBefore = famRows(CC).filter((r: any) => famIds.includes(r.id) && okRow(r)).length;
const famAfter = famRows(C).filter((r: any) => famIds.includes(r.id) && okRow(r)).length;
const all = G['全部'];
const L: string[] = [];
const P = (s = '') => L.push(s);
const row = (g: string) => { const x = G[g]; return `| ${g} | ${x.people.length}（${x.people.join('、')}） | ${x.bazi.n} | ${pct(x.bazi.hit)} / ${pct(x.bazi.perm)} / ${p3(x.bazi.pFisher)} | ${pct(x.comb.hit)} / ${pct(x.comb.perm)} / ${p3(x.comb.pFisher)} | ${x.rank.meanRank.toFixed(1)}（前三 ${x.rank.top3}/${x.people.length}）/ ${p2(x.rank.p)} |`; };
P('# 算法驗證：公眾人物大事件（第十四版：T-18 三盤疊宮與跨層連動）');
P();
P(`> 由 \`scripts/validate-public-figures.mts\` 從 \`docs/validation-runs/\` 產生。打亂次數 ${R.nPerm}，亂數種子固定。華人測試組資料先凍結提交（commit ${C.frozenDataCommit}）。**本版運勢與報告都只看三合派紫微**（加飛星、欽天四化與河洛的小幅修正；係數見 \`src/kb/engine.json\`，算法見 \`docs/algorithm/\`）。規則分再用合成命盤的 μ、σ 換成顯示分（50＋50z），沒有依參考命盤或任何事件擬合。八字命盤、干支時間軸與稱骨只作展示，不計入分數。下表是目前預設（第 11 版／T-18）對照上一版（第 10 版／T-17）的結果；其後各節保留更早版本的歷史數字供對照。`);
P();
P('## 三盤疊宮、跨層連動與底盤修正（目前預設，第 11 版／T-18）');
P();
P('本版整合 T-18（V4）評分演算法修正：底盤改雙星平均、空宮對宮 0.7 折算並扣除中性值置中；夾宮對煞夾改採獨立低額扣分；對宮開放化權／化科且空宮可借對宮四化；落宮論事修正本宮與對宮忌沖同權並區分三層權重；加入原局＋大限＋流年三盤疊宮與大限×流年跨層連動；單領域吉凶並強時新增「大破大立／劇變」雙軸標示，並於公開範例新增柯文哲。分數尺度以同一組 480 張合成命盤重新凍結（第 11 版，κ＝' + SCALE_KAPPA + '）。詳見 `docs/algorithm/changes-t18.md`。');
P();
P('### 前一版說明：年運檢討修正（第 10 版）');
P();
P('本版只改說明層與一條格局：助力／風險改依顯示分挑、家庭納入田宅（×0.5）並標示「看哪些宮」、雙忌且分數為正的領域加「操勞・勞而有獲」、吉凶雙軸顯示十分位位置，以及命宮三方四正有天魁、天鉞時加「天乙拱命」格局（+4）。分數尺度重新凍結。詳見 `docs/algorithm/changes-t17.md`。');
P();
P('## 評分管線重構（第 9 版）');
P();
P('本版沒有新增命理規則，而是把評分整理成一條管線：① 四化落點 → ② 宮位底盤 → ③ 四化力度 → ④ 分派到各類別 → ⑤ 吉凶雙軸 → ⑥ 年／十年／總運合成 → ⑦ 顯示分 → ⑧ 說明（起伏標籤與分數拆解）。每條規則只在一處計算，所有係數集中在 `src/kb/engine.json`，算法寫在 `docs/algorithm/`。合併或移除了重複計分的規則（流年命宮星曜、流命疊大命、祿解忌、十年主題的類別與來因宮部分、三方忌軸），硬上限改成同一種軟飽和，總運的「只扣不加」拖累與 40 分下限改成對稱外溢。分數尺度用同一組合成樣本重新凍結（第 9 版，κ＝1.96）。下表「上一版」是第 8 版。');
P();
P('### 前一版說明：三疊、權忌交戰、煞坐流命與壓力年（第 8 版）');
P();
P('本版再加四條一般規則：流年＝大限＝生年天干時祿權科三疊（三祿 ×2.2、三權 ×1.8、三科 ×1.6，三忌 ×2.2 照舊）；運限化忌落進疊權宮稱權忌交戰，這顆忌在總運 ×0.5、財運 ×0.6，另以 ×0.3、×0.5 計工作與人際的摩擦；煞星坐流年命宮時總運只計 0.6，其餘改計健康；年運吉量加看命宮三方吉化，兩軸都高的年份總運不計拖累、最低 40。分數尺度以同一組合成樣本重新凍結（第 8 版，κ＝1.96）。下表「上一版」是第 7 版。');
P();
P('### 前一版說明：疊化、十年主題、落宮論事與吉凶雙軸（第 7 版）');
P();
P('本版把另一份多派分析的推理拆成一般規則：同星多層疊權 ×1.5、疊科 ×1.4（疊祿、雙忌 ×1.8 照舊）；大限命宮落在本命某宮時，大限命宮四化的一半計入該宮的類別（上限 ±10），同時是身宮或來因宮時總運再加 1/4（上限 ±6）；運限四化另依落在本命哪一宮論事（×0.35），落在疾厄的忌不直接扣財運；總運被健康、家庭拖累只算 0.6，吉凶並見時最多減半；年運加看流年命宮星曜、流命疊大命與祿解忌；十年分改為結構與各年各半。分數尺度用同一組合成樣本重新凍結（第 7 版，κ＝1.96）。下表「上一版」是多派技法版。');
P();
P('### 前一版說明：三合為底、加入多派技法');
P();
P('本版依作者提供的多派分析方法，在三合點數制上加入飛星、欽天四化與河洛的小幅修正：離心自化（↓）扣分、向心自化（↑）加分，命宮宮干飛化與各宮宮干飛入命宮（化祿入、化忌入、化忌沖），祿祿／忌忌交流，來因宮，祿隨忌走，以及限流疊宮（本期四化落在上一層運限命宮）。每宮合計限制在 ±10 點，點數當時寫在 `src/kb/feixing.json`（第 9 版起併入 `src/kb/engine.json`）；化忌三條修正照舊。分數尺度用同一組合成樣本重新凍結（第 6 版，κ＝1.98）。下表「上一版」是化忌修正版。');
P();
P('### 前一版說明：只看三合派紫微、化忌修正');
P();
P('依作者要求，運勢分數只看三合派紫微，不再把八字算進分數。本版在上一版點數制上補了化忌三條修正：本宮或三方四正見疊祿／大限化祿／流年化祿或祿存、且本宮主星廟旺時，流年（及流月）化忌打約 0.55 折，標成「高波動／勞而有獲」；單獨的生年化忌只扣 3 到 5 分，當作常駐執念，雙忌加重只在大限或流年忌疊上或對沖時才用；十四主星加文昌、文曲依星性分級，並套廟旺減傷。顯示分＝50＋50·tanh((規則分−μ)／σ)，μ、σ 以同一種子重新凍結。不用飛星派的自化、宮干飛化、來因宮、忌轉忌。報告與解讀也只列紫微。');
P();
P('| 分組 | 事件 | 紫微命中（上一版→本版） | 打亂基準 | p（Fisher） | 真實時辰平均名次 |');
P('|---|---|---|---|---|---|');
for (const g of ['全部', '不含海外出生華裔', '1940 後出生', '晚清民初（1920 前）', '時辰品質高']) { const a = GA[g], b = GR[g]; P(`| ${g} | ${b.comb.n} | ${pct(a.comb.hit)}→${pct(b.comb.hit)} | ${pct(a.comb.perm)}→${pct(b.comb.perm)} | ${p3(b.comb.pFisher)} | ${a.rank.meanRank.toFixed(1)}→${b.rank.meanRank.toFixed(1)} |`); }
{ const origIds = new Set(ARP.original.map((o: any) => o.id)); const hitOf = (X: any, onlyOrig: boolean) => { const xs = onlyOrig ? X.original.filter((o: any) => origIds.has(o.id)) : X.original; const h = xs.reduce((s: number, o: any) => s + Math.round(o.atHourHit * o.n), 0); const N = xs.reduce((s: number, o: any) => s + o.n, 0); return { h, N }; }; const p0 = hitOf(ARP, true), p1 = hitOf(AR, true), pAll = hitOf(AR, false); P(`| 原 3 人（預設時辰） | ${p1.N} | ${pct(p0.h / p0.N)}→${pct(p1.h / p1.N)} | — | — | — |`); if (AR.original.length > ARP.original.length) P(`| 公開範例全部（含柯文哲，${AR.original.length} 人） | ${pAll.N} | ${pct(pAll.h / pAll.N)} | — | — | — |`); }
P();
P('## 為什麼改成華人測試組');
P();
P('Sam 的要求是「不要測外國人，不準，只用中國人」。上一版的歐巴馬、川普、賈伯斯、查爾斯三世已從網站、驗證資料與文件移除。保留李小龍（華人、生於舊金山）當邊界個案；另外新增的張德培、關穎珊也是美國出生的華裔，同樣列為「邊界個案」，結果一律另列「不含海外出生華裔」。');
P();
P('**現代華人的出生時辰很難找到可靠來源。** 掃過 Astro-Databank／Astrotheme 與中文資料後，周杰倫、王菲、周星馳、張學友、梅艷芳、習近平、蔡英文、李嘉誠等多半只有生日、沒有時辰（Astrotheme 標「time unknown」）；成龍有 09:45 但評級 C（準確度存疑）；鄧小平、周恩來、康有為、郭沫若、鄧麗君、張國榮、陳水扁、馬英九等不是時辰有互相衝突的說法、就是只有小說化的傳記描寫，我們一律不收。所以測試組只有 11 人，其中 1940 年後出生只有 4 人（李小龍、姚明、張德培、關穎珊），而且三位是海外出生華裔、姚明的時辰品質低。**這是樣本的天然限制，不是挑選的結果。**');
P();
P('## 結論');
P();
P(`- **第 11 版（T-18 三盤疊宮與跨層連動）在華人外部測試組上仍是隨機水準。** 華人測試組 ${GR['全部'].comb.n} 件事，紫微分命中 ${pct(GA['全部'].comb.hit)}（上一版第 10 版）→ ${pct(GR['全部'].comb.hit)}，打亂日期的基準 ${pct(GA['全部'].comb.perm)}→${pct(GR['全部'].comb.perm)}（p＝${p3(GR['全部'].comb.pFisher)}）；真實時辰平均名次 ${GA['全部'].rank.meanRank.toFixed(1)}→${GR['全部'].rank.meanRank.toFixed(1)}。沒有證據顯示單靠靜態分數的辨識力高於亂猜，系統改版目標是消除底盤結構偏差並清楚呈現吉凶並存的「大破大立／劇變」脈絡。`);
P(`- **參考命盤的校正沒有推廣到別人。** 用參考命盤校正後只有「紫微占比 50%→55%」存活。套到華人測試組（沒參與校正）：綜合分命中 ${pct(G0['全部'].comb.hit)}→${pct(GC['全部'].comb.hit)}，但打亂基準也是 ${pct(G0['全部'].comb.perm)}→${pct(GC['全部'].comb.perm)}，仍低於基準（p＝${p3(GC['全部'].comb.pFisher)}）；真實時辰平均名次 ${G0['全部'].rank.meanRank.toFixed(1)}→${GC['全部'].rank.meanRank.toFixed(1)}。詳見「全域參數校正」。`);
P(`- **六親規則讓家庭類壞事比較會被抓到，但整體仍未超過基準。** 依《紫微斗數全書》《子平真詮》《淵海子平》《神峰通考》加上父母、子女、兄弟、夫妻宮與六親星受沖剋的扣分，並把家庭事件改算新的「家庭」類別。測試組 ${famN} 件家庭事件命中 ${famBefore}→${famAfter}；全部 ${all.comb.n} 件綜合分 ${pct(GC['全部'].comb.hit)}→${pct(all.comb.hit)}，打亂基準 ${pct(GC['全部'].comb.perm)}→${pct(all.comb.perm)}（p＝${p3(GC['全部'].comb.pFisher)}→${p3(all.comb.pFisher)}），仍不顯著。詳見「六親規則（家庭）」。`);
P(`- **歷史對照（校正＋六親那一版）也仍是隨機水準。** 11 人 ${all.comb.n} 件事，綜合分命中 ${pct(all.comb.hit)}，打亂基準 ${pct(all.comb.perm)}（p＝${p3(all.comb.pFisher)}）。`);
P(`- **事件定盤找不回真實時辰。** 真實時辰在 12 個時辰中平均排第 ${all.rank.meanRank.toFixed(1)} 名（亂猜期望 6.5），前三名 ${all.rank.top3}/11 人，p≈${p2(all.rank.p)}。`);
P(`- **各種切法結論一致。** 不含李小龍、不含海外出生華裔、只看 1940 後出生、只看 1920 前的歷史人物、只看時辰品質高的人，本版紫微分命中率都沒有高於打亂基準（見上表）。`);
P('- 所以運勢分數與定盤結果請當作參考與自我觀察的起點，不要當成預測。這個網站比較適合定位成排盤與解讀工具。');
P();
P('## 全域參數校正（參考命盤）');
P();
P('依作者的決定，這一版以一張私人參考命盤當算法基準：用它的 14 件有好壞方向的大事（出生時辰確定；中性的變動事件不計）當作校正資料，擬合**所有命盤共用的通則參數**，不擬合任何人的喜忌標籤。事件與擬合腳本不入庫，只有結果寫在 `src/lib/engineParams.ts`。');
P();
P('- 參數：13 個通則權重（見下表），每個在合理範圍內取 3–13 個格點，座標搜尋。');
P('- 目標：事件分數方向（好事 >50、壞事 <50，用 tanh 平滑）與「好事排在壞事前面」的成對排序各半。');
P(`- 正則：往 0c90e74 原始值收斂的 L2 懲罰；強度 λ 用參考命盤的留一法（每次拿掉一件事）與留一年法挑選。各 λ 的留一法／留一年法命中：${REF.lambdas.map(([l, a, b]) => `λ=${l}：${a}/${REF.n}、${b}/${REF.n}`).join('；')}。取表現最好之中最保守的 λ=${REF.lambda}。`);
P(`- ${REF.unregularised}`);
P();
P('| 參數 | 0c90e74 原始值 | 校正後（目前預設） |');
P('|---|---|---|');
for (const k of (Object.keys(GENERIC_DEFAULTS) as (keyof typeof GENERIC_DEFAULTS)[]).filter((k) => !k.startsWith('lq'))) P(`| ${PARAM_LABEL[k] ?? k} | ${GENERIC_DEFAULTS[k]} | ${(CALIBRATED as any)[k] ?? GENERIC_DEFAULTS[k]}${(CALIBRATED as any)[k] != null ? ' ←' : ''} |`);
P();
P('身強身弱的分項權重與界線沒有放進搜尋：一張命盤只有一個旺衰判定，這些參數在單一命盤上無法辨識。參考命盤校正後仍為身弱、金水喜用、木輕忌、火土忌。');
P();
P('**參考命盤本身（樣本內，不能當證據）：**');
P();
P('| | 命中（14 件） | 打亂日期基準 | p |');
P('|---|---|---|---|');
P(`| 原始參數 | ${REF.inGeneric} | ${REF.permGeneric.mean} | ${REF.permGeneric.p} |`);
P(`| 校正後，樣本內 | ${REF.inTuned} | ${REF.permTuned.mean} | ${REF.permTuned.p} |`);
P(`| 校正後，留一法／留一年法 | ${REF.looTuned}／${REF.loyTuned} | — | — |`);
P(`| 打亂日期後同樣重新擬合（${REF.refit.n} 次） | ${REF.inTuned}（實際） | ${REF.refit.mean} | ${REF.refit.p} |`);
P();
P('多對的 3 件都是原本落在 49–50 分、差一點就過線的好事，紫微比例調高後升到 50–52 分；其餘答錯的 3 件壞事在任何參數組合下都維持 65–84 分，方向仍然相反。打亂日期再重新擬合也平均能對 7 件，實際的 11 件 p≈0.10，未達顯著。');
P();
P('**外部檢驗：華人測試組與原 3 人（都沒有參與校正）**');
P();
P('| 分組 | 事件 | 綜合@真實時辰 校正前→後 | 打亂基準 前→後 | p 前→後 | 真實時辰平均名次 前→後 |');
P('|---|---|---|---|---|---|');
for (const g of ['全部', '不含海外出生華裔', '1940 後出生', '晚清民初（1920 前）', '時辰品質高']) { const a = G0[g], b = GC[g]; P(`| ${g} | ${b.comb.n} | ${pct(a.comb.hit)}→${pct(b.comb.hit)} | ${pct(a.comb.perm)}→${pct(b.comb.perm)} | ${p3(a.comb.pFisher)}→${p3(b.comb.pFisher)} | ${a.rank.meanRank.toFixed(1)}→${b.rank.meanRank.toFixed(1)} |`); }
{ const n = (X: any) => X.original.reduce((s: number, o: any) => s + Math.round(o.atHourHit * o.n), 0); const N = AC.original.reduce((s: number, o: any) => s + o.n, 0); P(`| 原 3 人（預設時辰） | ${N} | ${pct(n(A) / N)}→${pct(n(AC) / N)} | — | — | — |`); }
P();
P('八字命中率（12 時辰平均）完全不受紫微比例影響，校正前後相同。結論：參考命盤的基準在別人身上看不出改善，測試組仍在隨機水準；依作者的選擇，校正值仍作為全域預設，使用者可在運勢頁拉桿自行調整比例。');
P();
P('## 六親規則（家庭）');
P();
P('紫微與八字原本沒有「家人」的專門規則，親人過世、子女出生等事件只能用總運去算，參考命盤與測試組的這類事件幾乎全部答錯。這一版先依古籍寫規則、事先定下力度，再只擬合兩個總倍率。');
P();
P('- **紫微（當時的 `src/kb/liuqin.ts`；第 9 版起併入 `src/lib/engine/routing.ts` 的落宮論事）**：流年、大限、流月的化忌入或沖本命夫妻宮（愛情）、父母／子女宮（家庭，兄弟宮減半）；同宮或對宮有擎羊、陀羅、火星、鈴星、地空、地劫時加重（「加火忌劫空衝破，殘疾離祖刑剋六親」「與鈴刑忌集限……或生剋父母」）；流年擎羊陀羅入宮也扣分（「羊陀憑太歲以引行」）。');
P('- **八字（採《子平真詮・論宮分用神配六親》）**：宮位——年柱祖上、月柱父母、日支配偶、時柱子女；十神——正印為母、偏財為父；男命財為妻、官殺為子女；女命官殺為夫、食傷為子女；比劫為兄弟。流年、大運沖刑對應宮位，或剋對應的六親星（《淵海子平・六親總篇》「印綬見財，剋母……見比劫陽刃，剋妻妾及父」，「傷官見官……子喪妻傷」），以及流年逢喪門、弔客（《神峰通考》），都扣分；流年帶出子女星或印星生身時小幅加分。');
P('- **類別**：配偶仍在「愛情」，父母、子女、手足放進新的「家庭」類別；事件分類：離婚→愛情，親人過世、生子、流產／墮胎→家庭。');
P(`- **擬合**：只有紫微、八字兩個六親倍率（先驗都是 1），同樣往先驗收斂、λ 用留一法／留一年法挑。各 λ：${REF.lq.lambdas.map(([l, a, b]) => `λ=${l}：${a}/${REF.n}、${b}/${REF.n}`).join('；')}。全部打平，依規則取最保守的 λ=${REF.lq.lambda}，倍率維持 1、1。`);
P();
P('| | 參考命盤命中（14 件） | 打亂日期 p |');
P('|---|---|---|');
P(`| 六親扣分關閉（倍率 0） | ${REF.lq.off} | ${REF.lq.permOff} |`);
P(`| 六親規則（倍率 1、1，目前預設） | ${REF.lq.prior} | ${REF.lq.permPrior} |`);
P(`| 打亂日期後同樣重新擬合 | ${REF.lq.prior}（實際） | 平均 ${REF.lq.refit.mean}，p＝${REF.lq.refit.p} |`);
P();
P(`參考命盤上，規則在對的年份確實會觸發（化忌、陀羅等因子出現），相關壞事的分數明顯下降、相關好事沒有被拉低；但答錯的 3 件仍然答錯（分數降到 50–68 之間，還沒跨過 50），所以命中數沒有增加。關閉扣分時樣本內反而多對 1 件——這是因為在少量事件上扣分會同時壓到好事；我們沒有因此關掉規則，因為規則來自古籍、事先定好，不是用這 14 件事挑出來的。`);
P();
P('**外部檢驗（沒有參與）：**');
P();
P('| 分組 | 事件 | 綜合 加規則前→後 | 打亂基準 前→後 | p 前→後 | 真實時辰平均名次 前→後 |');
P('|---|---|---|---|---|---|');
for (const g of ['全部', '不含海外出生華裔', '1940 後出生', '晚清民初（1920 前）', '時辰品質高']) { const a = GC[g], b = G[g]; P(`| ${g} | ${b.comb.n} | ${pct(a.comb.hit)}→${pct(b.comb.hit)} | ${pct(a.comb.perm)}→${pct(b.comb.perm)} | ${p3(a.comb.pFisher)}→${p3(b.comb.pFisher)} | ${a.rank.meanRank.toFixed(1)}→${b.rank.meanRank.toFixed(1)} |`); }
P(`| 其中家庭事件（以前算總運） | ${famN} | ${famBefore}→${famAfter} 件 | — | — | — |`);
{ const n = (X: any) => X.original.reduce((s: number, o: any) => s + Math.round(o.atHourHit * o.n), 0); const N = AL.original.reduce((s: number, o: any) => s + o.n, 0); P(`| 原 3 人（預設時辰） | ${N} | ${pct(n(AC) / N)}→${pct(n(AL) / N)} | — | — | — |`); }
P();
P('結論：家庭事件從「幾乎全錯」變成「偶爾抓得到」，但 12 件家庭事件只對 3 件，兩件子女出生的好事仍落在 50 以下；整體命中率的增加與打亂基準的增加幅度相近，看不出規則讓算法顯著變準。六親規則保留在預設中，運勢頁新增「家庭」分類，並附古籍原文與白話。');
P();
P('## 方法');
P();
P('- 命中：好事分數高於 50、壞事低於 50。類別：工作→工作、財運→財運、愛情婚姻→愛情、健康→健康、家庭→家庭（六親規則）、名聲官非→總運。');
P('- 事件只用有日期、有來源的大事；知道日期用流年＋流月＋流日，只知月份用流年＋流月，只知年份用流年（精度寫在每件事的日期欄）。八字用立春換年、節氣換月。');
P('- **八字命中率**取 12 個時辰八字分的平均。**綜合分命中率**用該人的真實時辰。基準：把事件日期在同一人的事件之間打亂 1000 次。p＝打亂後命中率大於等於實際的比例（越小越像有效；接近 1 表示打亂的日期幾乎都比真實日期命中更多）。合併 p 用 Fisher 法。');
P('- **時辰定盤**：12 個時辰各算 `hourFit()` 一致度（引動與方向各半，與定盤頁共用）並排名，看真實時辰排第幾；若沒有鑑別力，名次均勻分布於 1–12（平均 6.5）。合併檢定用 20000 次模擬。');
P('- 外國出生者（李小龍、張德培、關穎珊）用出生地標準時間（扣掉夏令時間），不做真太陽時換算。');
P();
P('## 時辰品質分級（先定義、再套用）');
P();
P('- **高**：出生紀錄／出生證明（Astro-Databank Rodden AA）、官修或編年的年譜。');
P('- **中**：本人在回憶錄／自傳自述，或年表加族譜互證。');
P('- **低**：單一族譜轉錄、傳記轉述、占星書轉引（Astro-Databank A 或 B 級但沒有看到原文）。');
P();
P('## 拆分結果');
P();
P('| 分組 | 人數 | 事件 | 八字：命中 / 打亂基準 / p | 綜合@真實時辰：命中 / 基準 / p | 真實時辰平均名次（亂猜 6.5）/ p |');
P('|---|---|---|---|---|---|');
for (const g of Object.keys(G)) P(row(g));
P();
P('## 每人結果');
P();
P('| 人物 | 出生 | 時辰（品質） | 事件 | 真實時辰名次 | 定盤第一名 | 綜合@真實時辰 / 基準 / p | 八字 / 基準 / p |');
P('|---|---|---|---|---|---|---|---|');
for (const a of R.people) P(`| ${a.name}${a.overseas ? '（華裔・海外出生）' : ''} | ${a.born} | ${a.trueHour}時（${a.quality}：${a.qualityKind}） | ${a.n} | ${a.trueRank} | ${a.best} | ${pct(a.atHourHit)} / ${pct(a.atHourPerm)} / ${p2(a.atHourP)} | ${pct(a.baziHit)} / ${pct(a.baziPerm)} / ${p2(a.baziPPerm)} |`);
P();
P('## 原本 3 人（時辰未公開；「修正後」為 0c90e74 原始參數）');
P();
P('| 人物 | 事件 | 修正前：推定時辰 p(最佳) | 修正後：推定時辰 p(最佳) | 八字命中 前→後 | 打亂基準 前→後 | p(打亂) 前→後 |');
P('|---|---|---|---|---|---|---|');
B.original.forEach((b: any, i: number) => { const a = A.original[i]; P(`| ${a.name} | ${a.n} | ${b.best} ${p2(b.pBest)} | ${a.best} ${p2(a.pBest)} | ${pct(b.baziHit)}→${pct(a.baziHit)} | ${pct(b.baziPerm)}→${pct(a.baziPerm)} | ${p2(b.baziPPerm)}→${p2(a.baziPPerm)} |`); });
P(`| 合計 | ${A.pooled.originalBazi.n} | | | ${pct(B.pooledOriginal.hit)}→${pct(A.pooled.originalBazi.hit)} | ${pct(B.pooledOriginal.nullPermMean)}→${pct(A.pooled.originalBazi.perm)} | ${p2(fisher(B.original.map((x: any) => x.baziPPerm)))}→${p2(A.pooled.originalBazi.pFisher)}（Fisher） |`);
P();
P('## 上一版（含外國人）的結果，僅供對照');
P();
P('上一版測試組 8 人（含 4 位外國人）修正後：八字命中 50%（基準 52%）、綜合分命中 42%（基準 47%）、真實時辰平均名次 8.3；結論同樣是隨機水準。外國人資料已移除，原始數字見 git 歷史 commit 0c90e74。');
P();
P('## 測試組名單與時辰來源');
P();
for (const f of HOLDOUT_FIGURES) P(`- **${f.name}**（${f.birth.year}-${f.birth.month}-${f.birth.day}，${f.birth.place}${f.overseas ? '；華裔、海外出生' : ''}）【品質：${f.hourQuality?.level}，${f.hourQuality?.kind}】${f.hourNote} 來源：${(f.hourSources ?? []).map((u, i) => `[${i + 1}](${u})`).join('、')}`);
P();
P('## 評估過但沒有收進測試組的人');
P();
P('- 周恩來：1898-03-05 卯時只見於文學筆法的傳記《早年周恩來》（「夜將盡……」），中共中央文獻研究室的年譜沒有時辰。');
P('- 郭沫若：傳記只寫「已近正午」，另有網頁寫午時，沒有本人自述的時辰。');
P('- 鄧小平：來源互相衝突（清晨 5–7 點對子時）；Astro-Databank B 級。');
P('- 康有為：自編年譜沒有時辰，張伯楨記未時、林庚白記子時，互相衝突。');
P('- 成龍：Astro-Databank 09:45 但 C 級（準確度存疑）。');
P('- 蔣經國、梁啟超、胡適、鄧麗君（只記「清晨」）、陳水扁（身分證日期與實際不同，也無時辰）、張國榮（命理文章各說各話）：找不到可靠時辰。');
P('- 布蘭登・李（Astro-Databank AA）：父為李小龍、母為美國人，不算華人，沒有收。');
P();
P('## 每件事的分數（真實時辰）');
P();
for (const a of R.people) {
  const f = fig(a.id);
  P(`### ${a.name}（${a.trueHour}時）`);
  P();
  P('| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |');
  P('|---|---|---|---|---|---|---|---|---|');
  for (const r of a.rows) {
    const e = f.events.find((x) => x.id === r.id)!;
    const d = e.precision === 'year' ? e.date.slice(0, 4) : e.precision === 'month' ? e.date.slice(0, 7) : e.date;
    const ok = (r.polarity === 'good') === (r.s.combined > 50);
    P(`| ${d} | ${r.title} | ${r.polarity === 'good' ? '好' : '壞'} | ${r.cat} | ${r.s.combined}${ok ? ' ✓' : ''} | ${r.s.ziwei} | ${r.s.bazi} | ${r.fit >= 0 ? '+' : ''}${r.fit} | ${e.sources.map((u, i) => `[${i + 1}](${u})`).join(' ')} |`);
  }
  P();
}
P('## 限制');
P();
P('- 每人只有 11–14 件事，好壞二分很粗；即使算法有一點效果，這個樣本量也很難測出小幅差異。');
P('- 事件挑的是公開資料裡的大事，好事偏多（也因此打亂基準高於 50%），類別集中在工作與名聲。只知年份或月份的事件在打亂時仍用原精度，並不完全公平。');
P('- 11 人裡只有 4 人是 1940 後出生，其中 3 人是海外出生華裔；現代華人的可靠時辰來源非常稀少。');
P('- 時辰品質有高有低：毛澤東（族譜轉錄）、李光耀（占星書轉引）、姚明（只知傍晚）為低，結果另列「時辰品質高」的拆分。');
P('- 李敖的日期有家人異說（農曆三月二十三或三月初三）；孫中山另有十月十六日一說（國父年譜採初六）。');
P('- 「方向」與「引動」各半是事先定下的，沒有測試別的比例，避免在同一批資料上挑最好看的。');
P('- 規則評分版的分值與換算公式是事先寫定的，沒有在測試組或參考命盤上調整；上一版的參考命盤校正（14 件事、留一法挑正則強度）已移除，相關數字只作歷史對照。');
writeFileSync('docs/validation-public-figures.md', L.join('\n') + '\n');
const grp = (g: string) => ({ people: GR[g].people.length, n: GR[g].bazi.n, bazi: GR[g].bazi.hit, baziPerm: GR[g].bazi.perm, baziP: GR[g].bazi.pFisher, comb: GR[g].comb.hit, combPerm: GR[g].comb.perm, combP: GR[g].comb.pFisher, rank: GR[g].rank.meanRank, rankP: GR[g].rank.p, top3: GR[g].rank.top3 });
const sum = {
  generated: '2026-12-07', nPerm: C.nPerm,
  original: AR.original.map((a: any, i: number) => ({ id: a.id, name: a.name, n: a.n, bestBefore: B.original[i]?.best ?? null, best: a.best, pBest: a.pBest, baziBefore: B.original[i]?.baziHit ?? null, bazi: a.baziHit, baziPerm: a.baziPerm })),
  originalPooled: { hitBefore: B.pooledOriginal.hit, hit: AR.pooled.originalBazi.hit, perm: AR.pooled.originalBazi.perm, p: AR.pooled.originalBazi.pFisher },
  chinese: R.people.map((a: any) => ({ id: a.id, name: a.name, born: a.born, overseas: a.overseas, quality: a.quality, n: a.n, trueHour: a.trueHour, rank: a.trueRank, comb: a.atHourHit, combPerm: a.atHourPerm, bazi: a.baziHit, baziPerm: a.baziPerm })),
  groups: Object.fromEntries(Object.keys(GR).map((g) => [g, grp(g)])),
  rules: {
    ref: REF_RULES,
    holdout: { n: GR['全部'].comb.n, combBefore: GA['全部'].comb.hit, comb: GR['全部'].comb.hit, combPermBefore: GA['全部'].comb.perm, combPerm: GR['全部'].comb.perm, combP: GR['全部'].comb.pFisher, bazi: GR['全部'].comb.hit, baziPerm: GR['全部'].comb.perm },
  },
  calibration: {
    params: Object.fromEntries(Object.keys(CALIBRATED).map((k) => [k, { before: (GENERIC_DEFAULTS as any)[k], after: (CALIBRATED as any)[k] }])),
    ref: { n: REF.n, inGeneric: REF.inGeneric, inTuned: REF.inTuned, loo: REF.looTuned, loy: REF.loyTuned, refitMean: REF.refit.mean, refitP: REF.refit.p },
    liuqin: { familyN: famN, familyBefore: famBefore, family: famAfter, combBefore: GC['全部'].comb.hit, comb: G['全部'].comb.hit, combPermBefore: GC['全部'].comb.perm, combPerm: G['全部'].comb.perm, refitP: REF.lq.refit.p, ref: REF.lq.prior, refOff: REF.lq.off },
    holdout: { combBefore: G0['全部'].comb.hit, comb: GC['全部'].comb.hit, combPermBefore: G0['全部'].comb.perm, combPerm: GC['全部'].comb.perm, rankBefore: G0['全部'].rank.meanRank, rank: GC['全部'].rank.meanRank },
  },
};
writeFileSync('src/kb/validationSummary.json', JSON.stringify(sum, null, 2) + '\n');
console.log('ok');
