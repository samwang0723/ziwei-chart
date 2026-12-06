# 算法驗證：公眾人物大事件（第三版：只用華人測試組）

> 由 `scripts/validate-public-figures.mts` 從 `docs/validation-runs/` 產生。打亂次數 1000，亂數種子固定。引擎凍結在 commit 0c90e74（本版沒有改任何算法或權重）；華人測試組資料先凍結提交（commit 90934e4），之後才跑驗證。前兩版報告見 git 歷史（fbe0c99、0c90e74）。

## 為什麼改成華人測試組

Sam 的要求是「不要測外國人，不準，只用中國人」。上一版的歐巴馬、川普、賈伯斯、查爾斯三世已從網站、驗證資料與文件移除。保留李小龍（華人、生於舊金山）當邊界個案；另外新增的張德培、關穎珊也是美國出生的華裔，同樣列為「邊界個案」，結果一律另列「不含海外出生華裔」。

**現代華人的出生時辰很難找到可靠來源。** 掃過 Astro-Databank／Astrotheme 與中文資料後，周杰倫、王菲、周星馳、張學友、梅艷芳、習近平、蔡英文、李嘉誠等多半只有生日、沒有時辰（Astrotheme 標「time unknown」）；成龍有 09:45 但評級 C（準確度存疑）；鄧小平、周恩來、康有為、郭沫若、鄧麗君、張國榮、陳水扁、馬英九等不是時辰有互相衝突的說法、就是只有小說化的傳記描寫，我們一律不收。所以測試組只有 11 人，其中 1940 年後出生只有 4 人（李小龍、姚明、張德培、關穎珊），而且三位是海外出生華裔、姚明的時辰品質低。**這是樣本的天然限制，不是挑選的結果。**

## 結論

- **仍是隨機水準，沒有一項贏過打亂日期的基準。** 11 人 144 件事：八字命中 53%，打亂基準 55%（p＝1.00）；用真實時辰算的綜合分命中 49%，基準 53%（p＝1.00）。實際命中率甚至略低於基準，但差距小，在這個樣本量下不能說反向有效。
- **事件定盤找不回真實時辰。** 真實時辰在 12 個時辰中平均排第 7.5 名（亂猜期望 6.5），前三名 3/11 人，p≈0.83。
- **各種切法結論一致。** 不含李小龍、不含海外出生華裔、只看 1940 後出生、只看 1920 前的歷史人物、只看時辰品質高的人，八字與綜合命中率都沒有高於基準（見下表）。1940 後出生的現代組八字 57% 對基準 59%，歷史組 49% 對 52%。唯一八字命中率略高於基準的是時辰品質低的 3 人（59% 對 57%，p＝0.77，不顯著，也只有 39 件事）。
- 所以運勢分數與定盤結果請當作參考與自我觀察的起點，不要當成預測。這個網站比較適合定位成排盤與解讀工具。

## 方法

- 命中：好事分數高於 50、壞事低於 50。類別：工作→工作、財運→財運、愛情婚姻→愛情、健康→健康、家庭與名聲官非→總運。
- 事件只用有日期、有來源的大事；知道日期用流年＋流月＋流日，只知月份用流年＋流月，只知年份用流年（精度寫在每件事的日期欄）。八字用立春換年、節氣換月。
- **八字命中率**取 12 個時辰八字分的平均。**綜合分命中率**用該人的真實時辰。基準：把事件日期在同一人的事件之間打亂 1000 次。p＝打亂後命中率大於等於實際的比例（越小越像有效；接近 1 表示打亂的日期幾乎都比真實日期命中更多）。合併 p 用 Fisher 法。
- **時辰定盤**：12 個時辰各算 `hourFit()` 一致度（引動與方向各半，與定盤頁共用）並排名，看真實時辰排第幾；若沒有鑑別力，名次均勻分布於 1–12（平均 6.5）。合併檢定用 20000 次模擬。
- 外國出生者（李小龍、張德培、關穎珊）用出生地標準時間（扣掉夏令時間），不做真太陽時換算。

## 時辰品質分級（先定義、再套用）

- **高**：出生紀錄／出生證明（Astro-Databank Rodden AA）、官修或編年的年譜。
- **中**：本人在回憶錄／自傳自述，或年表加族譜互證。
- **低**：單一族譜轉錄、傳記轉述、占星書轉引（Astro-Databank A 或 B 級但沒有看到原文）。

## 拆分結果

| 分組 | 人數 | 事件 | 八字：命中 / 打亂基準 / p | 綜合@真實時辰：命中 / 基準 / p | 真實時辰平均名次（亂猜 6.5）/ p |
|---|---|---|---|---|---|
| 全部 | 11（孫中山、蔣中正、毛澤東、李小龍、曾國藩、左宗棠、李敖、李光耀、姚明、張德培、關穎珊） | 144 | 53% / 55% / 1.00 | 49% / 53% / 1.00 | 7.5（前三 3/11）/ 0.83 |
| 不含李小龍 | 10（孫中山、蔣中正、毛澤東、曾國藩、左宗棠、李敖、李光耀、姚明、張德培、關穎珊） | 133 | 53% / 55% / 1.00 | 50% / 54% / 1.00 | 7.0（前三 3/10）/ 0.69 |
| 不含海外出生華裔 | 8（孫中山、蔣中正、毛澤東、曾國藩、左宗棠、李敖、李光耀、姚明） | 106 | 52% / 54% / 0.98 | 49% / 53% / 0.99 | 6.6（前三 3/8）/ 0.56 |
| 1940 後出生 | 4（李小龍、姚明、張德培、關穎珊） | 51 | 57% / 59% / 0.97 | 51% / 55% / 0.92 | 7.5（前三 1/4）/ 0.73 |
| 1920–1939 出生 | 2（李敖、李光耀） | 28 | 54% / 55% / 0.82 | 54% / 60% / 0.97 | 6.0（前三 0/2）/ 0.46 |
| 晚清民初（1920 前） | 5（孫中山、蔣中正、毛澤東、曾國藩、左宗棠） | 65 | 49% / 52% / 0.95 | 45% / 49% / 0.97 | 8.0（前三 2/5）/ 0.84 |
| 1920 後出生（近現代） | 6（李小龍、李敖、李光耀、姚明、張德培、關穎珊） | 79 | 56% / 58% / 0.99 | 52% / 57% / 0.99 | 7.0（前三 1/6）/ 0.66 |
| 時辰品質高 | 6（孫中山、李小龍、曾國藩、左宗棠、張德培、關穎珊） | 78 | 51% / 56% / 0.99 | 47% / 52% / 0.99 | 7.5（前三 2/6）/ 0.77 |
| 時辰品質高或中 | 8（孫中山、蔣中正、李小龍、曾國藩、左宗棠、李敖、張德培、關穎珊） | 105 | 50% / 55% / 1.00 | 48% / 52% / 1.00 | 7.9（前三 2/8）/ 0.88 |
| 時辰品質低 | 3（毛澤東、李光耀、姚明） | 39 | 59% / 57% / 0.77 | 51% / 57% / 0.91 | 6.3（前三 1/3）/ 0.50 |

## 每人結果

| 人物 | 出生 | 時辰（品質） | 事件 | 真實時辰名次 | 定盤第一名 | 綜合@真實時辰 / 基準 / p | 八字 / 基準 / p |
|---|---|---|---|---|---|---|---|
| 孫中山 | 1866 | 寅時（高：年譜） | 14 | 3 | 酉 | 43% / 42% / 0.61 | 36% / 45% / 0.98 |
| 蔣中正 | 1887 | 午時（中：年表＋族譜） | 13 | 12 | 寅 | 46% / 44% / 0.57 | 54% / 56% / 0.73 |
| 毛澤東 | 1893 | 辰時（低：族譜轉錄） | 12 | 12 | 子 | 33% / 49% / 0.92 | 50% / 47% / 0.56 |
| 李小龍（華裔・海外出生） | 1940 | 辰時（高：出生紀錄（Astro-Databank AA 級）） | 11 | 12 | 亥 | 36% / 47% / 0.88 | 55% / 57% / 0.79 |
| 曾國藩 | 1811 | 亥時（高：年譜） | 12 | 1 | 亥 | 50% / 61% / 1.00 | 42% / 57% / 0.94 |
| 左宗棠 | 1812 | 寅時（高：年譜） | 14 | 12 | 卯 | 50% / 49% / 0.58 | 64% / 57% / 0.35 |
| 李敖 | 1935 | 辰時（中：本人自述） | 14 | 6 | 子 | 50% / 57% / 0.92 | 43% / 47% / 0.79 |
| 李光耀 | 1923 | 巳時（低：Astro-Databank A 級（轉引占星書，未見回憶錄原文）） | 14 | 6 | 午 | 57% / 63% / 0.83 | 64% / 63% / 0.59 |
| 姚明 | 1980 | 戌時（低：傳記（Astro-Databank B 級；僅知「傍晚」）） | 13 | 1 | 戌 | 62% / 56% / 0.47 | 62% / 60% / 0.60 |
| 張德培（華裔・海外出生） | 1972 | 未時（高：出生紀錄（Astro-Databank AA 級）） | 13 | 11 | 卯 | 54% / 53% / 0.48 | 54% / 52% / 0.66 |
| 關穎珊（華裔・海外出生） | 1980 | 巳時（高：出生紀錄（Astro-Databank AA 級）） | 14 | 6 | 未 | 50% / 63% / 1.00 | 57% / 66% / 1.00 |

## 原本 3 人（時辰未公開，沿用上一版）

| 人物 | 事件 | 修正前：推定時辰 p(最佳) | 修正後：推定時辰 p(最佳) | 八字命中 前→後 | 打亂基準 前→後 | p(打亂) 前→後 |
|---|---|---|---|---|---|---|
| 黃仁勳 | 15 | 戌 0.20 | 酉 0.49 | 53%→40% | 43%→52% | 0.27→0.89 |
| 沈伯洋 | 15 | 酉 0.49 | 戌 0.57 | 20%→20% | 35%→44% | 0.99→1.00 |
| 賴清德 | 15 | 午 0.35 | 戌 0.07 | 47%→53% | 53%→59% | 0.84→0.98 |
| 合計 | 45 | | | 40%→38% | 44%→52% | 0.82→1.00（Fisher） |

## 上一版（含外國人）的結果，僅供對照

上一版測試組 8 人（含 4 位外國人）修正後：八字命中 50%（基準 52%）、綜合分命中 42%（基準 47%）、真實時辰平均名次 8.3；結論同樣是隨機水準。外國人資料已移除，原始數字見 git 歷史 commit 0c90e74。

## 測試組名單與時辰來源

- **孫中山**（1866-11-12，廣東香山翠亨村）【品質：高，年譜】《國父年譜》引盧慕貞遺物中的生辰八字「乾誕於同治五年十月初六寅時」；2026 年廣州展出的時日箋亦記寅時。手書自傳另記十月十六日，國父年譜採家譜的初六。 來源：[1](https://sunology.yatsen.gov.tw/detail/9c0fcaef33b2c43c95b5ce2504191fdf/)、[2](https://www.chinanews.com.cn/dwq/2026/11-11/10730319.shtml)
- **蔣中正**（1887-10-31，浙江奉化溪口）【品質：中，年表＋族譜】中正文教基金會〈蔣介石先生年表〉：光緒十三年九月十五日午時生於溪口玉泰鹽鋪；1948 年重修《武嶺蔣氏宗譜》同記午時。 來源：[1](http://www.ccfd.org.tw/ccef001/index.php?Itemid=257&catid=449&id=3242%3A2014-12-03-01-44-37&option=com_content&view=article)、[2](http://ghmafty.blogspot.com/2014/02/1948.html)
- **毛澤東**（1893-12-26，湖南湘潭韶山）【品質：低，族譜轉錄】《韶山毛氏四修族譜》（1941）記「清光緒十九年癸巳十一月十九辰時生」。來源為族譜轉錄，可信度低於出生證明。 來源：[1](http://szzy.7lue.cn/read/adf7474776cea97e94b2a7874574cad8/e9ed20b6790dcda5b59a8fb6f5fc2f81.md)
- **李小龍**（1940-11-27，美國舊金山；華裔、海外出生）【品質：高，出生紀錄（Astro-Databank AA 級）】出生紀錄 07:12（太平洋標準時間），Astrotheme 標 Rodden AA（出生證明或出生紀錄）。真太陽時約 07:13，仍是辰時。 來源：[1](https://www.astrotheme.com/astrology/Bruce_Lee)、[2](https://www.juxian.com.hk/e021/)
- **曾國藩**（1811-11-26，湖南湘鄉白楊坪）【品質：高，年譜】《曾文正公年譜》（黎庶昌編）記「嘉慶十六年辛未十月十一日亥時」生於湘鄉白楊坪，換算國曆 1811-11-26。 來源：[1](https://zh.wikisource.org/zh-hant/%E6%9B%BE%E6%96%87%E6%AD%A3%E5%85%AC%E5%B9%B4%E8%AD%9C)、[2](https://www.xuoda.com/mj/z/zgf/np/index.htm)
- **左宗棠**（1812-11-10，湖南湘陰左家塅）【品質：高，年譜】羅正鈞《左文襄公年譜》記「嘉慶十七年壬申十月初七日寅時」生；年譜並引其子所撰事略，記天剛破曉。換算國曆 1812-11-10。 來源：[1](https://ctext.org/wiki.pl?if=gb&chapter=1525821)、[2](https://www.shidianguji.com/zh/book/CADAL02021503/chapter/1l6sipys760pu)
- **李敖**（1935-4-25，哈爾濱）【品質：中，本人自述】《李敖回憶錄》《李敖自傳》自述「乙亥年三月二十三日辰時」，並說自己二十歲前才查出陽曆是 1935-04-25；晚年二姊曾說應是三月三日（陽曆 4-05），本站採本人查出的 4-25。日期與時辰均來自本人記憶與家人說法，信度中等。 來源：[1](https://www.tianyashuku.com/rwzj/7820/323303.html)、[2](http://www.ht88.com/downinfo/68121.html?pc=1)
- **李光耀**（1923-9-16，新加坡甘榜爪哇路）【品質：低，Astro-Databank A 級（轉引占星書，未見回憶錄原文）】Astrotheme／Astro-Databank 記 09:07（新加坡），Rodden A 級（記憶或自傳），出處為占星書《765 Notable Horoscopes》，我們沒能在回憶錄原文找到鐘點，因此信度列為低。9:07 為巳時，與當時 UTC+7:20 的地方時差不會跨時辰。 來源：[1](https://www.astrotheme.com/astrology/Lee_Kuan_Yew)
- **姚明**（1980-9-12，上海）【品質：低，傳記（Astro-Databank B 級；僅知「傍晚」）】《火箭竄升的姚明》記 1980-09-12 傍晚父親約 6 點離開醫院去比賽，兒子在比賽結束時已出生；Astrotheme 以傳記記 19:00（B 級）。19:00 正好是戌時起點，很可能差一個時辰，信度列為低。 來源：[1](https://www.astrotheme.com/astrology/Yao_Ming)、[2](https://sports.sohu.com/2004/02/07/29/news218972914.shtml)
- **張德培**（1972-2-22，美國新澤西州霍博肯；華裔、海外出生）【品質：高，出生紀錄（Astro-Databank AA 級）】Astrotheme／Astro-Databank 記 13:30（美東標準時間），Rodden AA（出生證明或出生紀錄），出處 Lois Rodden。美國出生的華裔，列為邊界個案。 來源：[1](https://www.astrotheme.com/astrology/Michael_Chang)
- **關穎珊**（1980-7-7，美國加州洛杉磯；華裔、海外出生）【品質：高，出生紀錄（Astro-Databank AA 級）】Astrotheme／Astro-Databank 記 10:05（洛杉磯當地時鐘，當時行夏令時間；扣掉夏令為標準時間 09:05，同為巳時），Rodden AA（出生證明或出生紀錄）。美國出生的華裔，列為邊界個案。 來源：[1](https://www.astrotheme.com/astrology/Michelle_Kwan)

## 評估過但沒有收進測試組的人

- 周恩來：1898-03-05 卯時只見於文學筆法的傳記《早年周恩來》（「夜將盡……」），中共中央文獻研究室的年譜沒有時辰。
- 郭沫若：傳記只寫「已近正午」，另有網頁寫午時，沒有本人自述的時辰。
- 鄧小平：來源互相衝突（清晨 5–7 點對子時）；Astro-Databank B 級。
- 康有為：自編年譜沒有時辰，張伯楨記未時、林庚白記子時，互相衝突。
- 成龍：Astro-Databank 09:45 但 C 級（準確度存疑）。
- 蔣經國、梁啟超、胡適、鄧麗君（只記「清晨」）、陳水扁（身分證日期與實際不同，也無時辰）、張國榮（命理文章各說各話）：找不到可靠時辰。
- 布蘭登・李（Astro-Databank AA）：父為李小龍、母為美國人，不算華人，沒有收。

## 每件事的分數（真實時辰）

### 孫中山（寅時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 1892 | 香港西醫書院首屆畢業（成績第一） | 好 | 工作 | 64 ✓ | 49 | 79 | +0.11 | [1](https://en.wikipedia.org/wiki/Sun_Yat-sen) [2](https://zh.wikipedia.org/zh-tw/%E5%AD%AB%E4%B8%AD%E5%B1%B1) |
| 1894-11-24 | 在檀香山成立興中會 | 好 | 工作 | 71.7 ✓ | 81.3 | 62.7 | -0.09 | [1](https://en.wikipedia.org/wiki/Revive_China_Society) |
| 1895-10-26 | 第一次廣州起義事洩失敗，遭清廷通緝、流亡 | 壞 | 總運 | 61.3 | 45.3 | 77.7 | -0.49 | [1](https://en.wikipedia.org/wiki/First_Guangzhou_Uprising) |
| 1896-10-11 | 倫敦蒙難：被誘禁於清使館（10/23 獲釋） | 壞 | 總運 | 71.3 | 58 | 85.3 | -0.61 | [1](https://en.wikipedia.org/wiki/Sun_Yat-sen) [2](https://zh.wikipedia.org/zh-tw/%E5%80%AB%E6%95%A6%E8%92%99%E9%9B%A3) |
| 1905-08-20 | 在東京成立中國同盟會並任總理 | 好 | 工作 | 41.7 | 31.3 | 52.3 | -0.38 | [1](https://en.wikipedia.org/wiki/Tongmenghui) |
| 1911-04-27 | 黃花崗起義失敗 | 壞 | 工作 | 51 | 47.3 | 55 | -0.51 | [1](https://en.wikipedia.org/wiki/Second_Guangzhou_uprising) |
| 1912-01-01 | 就任中華民國臨時大總統 | 好 | 工作 | 40.3 | 43 | 38.7 | -0.35 | [1](https://en.wikipedia.org/wiki/Sun_Yat-sen) [2](https://zh.wikipedia.org/zh-tw/%E5%AD%AB%E4%B8%AD%E5%B1%B1) |
| 1912-04-01 | 正式解除臨時大總統職，讓位袁世凱 | 壞 | 工作 | 45 ✓ | 26.3 | 63.7 | -0.3 | [1](https://en.wikipedia.org/wiki/Sun_Yat-sen) [2](https://zh.wikipedia.org/zh-tw/%E5%AD%AB%E4%B8%AD%E5%B1%B1) |
| 1913-09-01 | 二次革命失敗，再度流亡日本 | 壞 | 總運 | 66.7 | 55 | 78 | -0.12 | [1](https://en.wikipedia.org/wiki/Second_Revolution_(China)) |
| 1915-10-25 | 在東京與宋慶齡結婚 | 好 | 愛情 | 59.7 ✓ | 50.7 | 68.7 | -0.11 | [1](https://en.wikipedia.org/wiki/Soong_Ching-ling) |
| 1917-09-10 | 在廣州就任護法軍政府大元帥 | 好 | 工作 | 54 ✓ | 75.7 | 32.7 | -0.11 | [1](https://en.wikipedia.org/wiki/Constitutional_Protection_Movement) |
| 1922-06-16 | 陳炯明部隊砲轟總統府，倉皇登永豐艦 | 壞 | 總運 | 60.7 | 51.7 | 69.7 | -0.29 | [1](https://en.wikipedia.org/wiki/Chen_Jiongming) [2](https://zh.wikipedia.org/zh-tw/%E5%85%AD%E4%B8%80%E5%85%AD%E4%BA%8B%E8%AE%8A) |
| 1924-01-20 | 主持中國國民黨第一次全國代表大會 | 好 | 工作 | 68.3 ✓ | 55 | 81.7 | -0.22 | [1](https://en.wikipedia.org/wiki/1st_National_Congress_of_the_Kuomintang) |
| 1925-03-12 | 肝癌病逝北京 | 壞 | 健康 | 75.3 | 75.3 | 75.7 | -0.65 | [1](https://en.wikipedia.org/wiki/Sun_Yat-sen) [2](https://zh.wikipedia.org/zh-tw/%E5%AD%AB%E4%B8%AD%E5%B1%B1) |

### 蔣中正（午時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 1895-08-24 | 父親蔣肇聰病逝（虛歲九歲） | 壞 | 總運 | 64.3 | 60.3 | 68.3 | -0.64 | [1](https://en.wikipedia.org/wiki/Chiang_Kai-shek) |
| 1901 | 與毛福梅成婚 | 好 | 愛情 | 50 | 46 | 55 | -0.35 | [1](https://en.wikipedia.org/wiki/Mao_Fumei) |
| 1924 | 黃埔軍校成立，任校長 | 好 | 工作 | 32 | 9 | 55 | -0.68 | [1](https://en.wikipedia.org/wiki/Whampoa_Military_Academy) |
| 1926-07-09 | 就任國民革命軍總司令，北伐誓師 | 好 | 工作 | 48.7 | 68 | 29.3 | -0.19 | [1](https://en.wikipedia.org/wiki/Northern_Expedition) |
| 1927-08-12 | 第一次下野 | 壞 | 工作 | 44 ✓ | 50 | 37.7 | -0.24 | [1](https://en.wikipedia.org/wiki/Chiang_Kai-shek) [2](https://zh.wikipedia.org/zh-tw/%E8%94%A3%E4%B8%AD%E6%AD%A3) |
| 1927-12-01 | 在上海與宋美齡結婚 | 好 | 愛情 | 37.3 | 53.3 | 21 | -0.63 | [1](https://en.wikipedia.org/wiki/Soong_Mei-ling) |
| 1928-10-10 | 就任國民政府主席 | 好 | 工作 | 54.7 ✓ | 48.7 | 60.7 | -0.45 | [1](https://en.wikipedia.org/wiki/Chiang_Kai-shek) |
| 1936-12-12 | 西安事變，遭張學良、楊虎城扣押 | 壞 | 總運 | 72.3 | 68.7 | 76.7 | -0.62 | [1](https://en.wikipedia.org/wiki/Xi%27an_Incident) |
| 1943-11-22 | 出席開羅會議，與羅斯福、邱吉爾並列 | 好 | 總運 | 58.7 ✓ | 45.3 | 71.7 | -0.26 | [1](https://en.wikipedia.org/wiki/Cairo_Conference) |
| 1945-08-15 | 日本宣布投降，抗戰勝利 | 好 | 總運 | 68 ✓ | 66.7 | 69 | +0.03 | [1](https://en.wikipedia.org/wiki/Surrender_of_Japan) |
| 1949-01-21 | 內戰失利，宣布引退 | 壞 | 工作 | 37 ✓ | 47.3 | 26.3 | -0.37 | [1](https://en.wikipedia.org/wiki/Chiang_Kai-shek) [2](https://zh.wikipedia.org/zh-tw/%E8%94%A3%E4%B8%AD%E6%AD%A3) |
| 1950-03-01 | 在臺北復行視事 | 好 | 工作 | 53 ✓ | 66.7 | 40 | -0.35 | [1](https://en.wikipedia.org/wiki/Chiang_Kai-shek) [2](https://zh.wikipedia.org/zh-tw/%E8%94%A3%E4%B8%AD%E6%AD%A3) |
| 1975-04-05 | 心臟病逝世 | 壞 | 健康 | 50.3 | 40.3 | 59.7 | -0.5 | [1](https://en.wikipedia.org/wiki/Chiang_Kai-shek) |

### 毛澤東（辰時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 1920 | 與楊開慧結婚 | 好 | 愛情 | 73 ✓ | 83 | 62 | +0.08 | [1](https://en.wikipedia.org/wiki/Yang_Kaihui) |
| 1921-07-23 | 出席中共第一次全國代表大會 | 好 | 工作 | 59.3 ✓ | 58.3 | 60.3 | -0.22 | [1](https://en.wikipedia.org/wiki/1st_National_Congress_of_the_Chinese_Communist_Party) |
| 1930-11-14 | 妻子楊開慧被湖南軍閥槍殺 | 壞 | 總運 | 57 | 52.3 | 62.3 | -0.22 | [1](https://en.wikipedia.org/wiki/Yang_Kaihui) |
| 1935-01-15 | 遵義會議，重回軍事領導核心 | 好 | 工作 | 65.3 ✓ | 67 | 63.7 | -0.25 | [1](https://en.wikipedia.org/wiki/Zunyi_Conference) |
| 1938-11-28 | 與江青結婚 | 好 | 愛情 | 48.7 | 71 | 26.3 | -0.36 | [1](https://en.wikipedia.org/wiki/Jiang_Qing) |
| 1945 | 中共七大確立領導地位，任中共中央主席 | 好 | 工作 | 29 | 5 | 53 | -0.71 | [1](https://en.wikipedia.org/wiki/Chairman_of_the_Chinese_Communist_Party) |
| 1949-10-01 | 宣布中華人民共和國成立 | 好 | 總運 | 27 | 16.7 | 37.3 | -0.73 | [1](https://en.wikipedia.org/wiki/Proclamation_of_the_People%27s_Republic_of_China) |
| 1950-11-25 | 長子毛岸英在韓戰陣亡 | 壞 | 總運 | 71.3 | 70 | 73 | -0.27 | [1](https://en.wikipedia.org/wiki/Mao_Anying) |
| 1959 | 大躍進受挫，國家主席由劉少奇接任 | 壞 | 工作 | 37 ✓ | 30 | 43 | -0.37 | [1](https://en.wikipedia.org/wiki/Liu_Shaoqi) |
| 1971-09-13 | 林彪出逃墜機（九一三事件） | 壞 | 總運 | 50 ✓ | 49.3 | 50.3 | -0.5 | [1](https://en.wikipedia.org/wiki/Lin_Biao_incident) |
| 1972-02-21 | 尼克森訪華會面 | 好 | 總運 | 43.3 | 32.7 | 54 | -0.57 | [1](https://en.wikipedia.org/wiki/1972_visit_by_Richard_Nixon_to_China) |
| 1976-09-09 | 病逝北京 | 壞 | 健康 | 52 | 40 | 63.7 | -0.52 | [1](https://en.wikipedia.org/wiki/Mao_Zedong) |

### 李小龍（辰時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 1959-04 | 在香港屢次打架惹上警方，被父母送往美國 | 壞 | 總運 | 61.5 | 52 | 72 | -0.46 | [1](https://en.wikipedia.org/wiki/Bruce_Lee) |
| 1964-08-17 | 與 Linda Emery 結婚 | 好 | 愛情 | 40.3 | 32.3 | 48 | -0.25 | [1](https://en.wikipedia.org/wiki/Linda_Lee_Cadwell) |
| 1965-02-01 | 長子李國豪出生 | 好 | 總運 | 47.3 | 23.7 | 70.7 | -0.33 | [1](https://en.wikipedia.org/wiki/Brandon_Lee) |
| 1965-02-07 | 父親李海泉在香港過世 | 壞 | 總運 | 55 | 40.7 | 69.3 | -0.55 | [1](https://en.wikipedia.org/wiki/Lee_Hoi-chuen) |
| 1966-09-09 | 《青蜂俠》首播，飾演加藤 | 好 | 工作 | 39 | 10.7 | 67.3 | -0.61 | [1](https://en.wikipedia.org/wiki/The_Green_Hornet_(TV_series)) |
| 1970 | 練功時背部重傷，醫生說可能不能再練武 | 壞 | 健康 | 36 ✓ | 38 | 34 | -0.26 | [1](https://en.wikipedia.org/wiki/Bruce_Lee) |
| 1971-10-23 | 《唐山大兄》香港上映，打破票房紀錄 | 好 | 財運 | 63.3 ✓ | 55.3 | 70.7 | -0.28 | [1](https://en.wikipedia.org/wiki/The_Big_Boss) |
| 1972-03-22 | 《精武門》上映，再破票房紀錄 | 好 | 工作 | 56.7 ✓ | 54 | 59.3 | -0.43 | [1](https://en.wikipedia.org/wiki/Fist_of_Fury) |
| 1972-12-30 | 自編自導的《猛龍過江》上映 | 好 | 財運 | 72.3 ✓ | 96.3 | 48.3 | -0.28 | [1](https://en.wikipedia.org/wiki/The_Way_of_the_Dragon) |
| 1973-05-10 | 配音時昏倒，診斷腦水腫 | 壞 | 健康 | 57.7 | 60.3 | 54.3 | -0.58 | [1](https://en.wikipedia.org/wiki/Bruce_Lee) |
| 1973-07-20 | 在香港猝逝 | 壞 | 健康 | 64.7 | 84.7 | 44 | -0.65 | [1](https://en.wikipedia.org/wiki/Bruce_Lee) |

### 曾國藩（亥時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 1838 | 殿試中進士，入翰林院 | 好 | 工作 | 63 ✓ | 82 | 43 | +0.29 | [1](https://en.wikipedia.org/wiki/Zeng_Guofan) [2](https://zh.wikipedia.org/zh-tw/%E6%9B%BE%E5%9C%8B%E8%97%A9) |
| 1853 | 以戰功賜巴圖魯名號、黃馬褂 | 好 | 工作 | 46 | 57 | 35 | -0.54 | [1](https://en.wikipedia.org/wiki/Zeng_Guofan) |
| 1854-05-01 | 湘潭大捷，擊敗太平軍 | 好 | 工作 | 57 ✓ | 66.7 | 47.3 | -0.23 | [1](https://en.wikipedia.org/wiki/Zeng_Guofan) |
| 1855-02 | 九江、湖口大敗，投水自殺未遂 | 壞 | 工作 | 70 | 67 | 73 | -0.7 | [1](https://en.wikipedia.org/wiki/Zeng_Guofan) |
| 1857 | 父親曾麟書去世 | 壞 | 總運 | 78 | 71 | 86 | -0.36 | [1](https://en.wikipedia.org/wiki/Zeng_Guofan) |
| 1858-05 | 湘軍攻佔九江 | 好 | 工作 | 68.5 ✓ | 76 | 61.5 | +0.05 | [1](https://zh.wikipedia.org/zh-tw/%E6%9B%BE%E5%9C%8B%E8%97%A9) |
| 1860-06 | 署理兩江總督（8 月實授，兼欽差大臣） | 好 | 工作 | 57 ✓ | 63 | 51.5 | -0.23 | [1](https://en.wikipedia.org/wiki/Zeng_Guofan) [2](https://zh.wikipedia.org/zh-tw/%E6%9B%BE%E5%9C%8B%E8%97%A9) |
| 1861-09 | 曾國荃部攻陷安慶 | 好 | 工作 | 50.5 ✓ | 49.5 | 51.5 | -0.34 | [1](https://zh.wikipedia.org/zh-tw/%E6%9B%BE%E5%9C%8B%E8%97%A9) |
| 1864-07 | 湘軍攻破天京，封一等毅勇侯 | 好 | 工作 | 87.5 ✓ | 84 | 91 | +0.08 | [1](https://en.wikipedia.org/wiki/Zeng_Guofan) [2](https://zh.wikipedia.org/zh-tw/%E6%9B%BE%E5%9C%8B%E8%97%A9) |
| 1868-08 | 調任直隸總督 | 好 | 工作 | 32.5 | 36.5 | 29 | -0.47 | [1](https://zh.wikipedia.org/zh-tw/%E6%9B%BE%E5%9C%8B%E8%97%A9) |
| 1870-06 | 處理天津教案，輿論斥為「賣國賊」 | 壞 | 總運 | 50.5 | 46.5 | 54.5 | -0.28 | [1](https://zh.wikipedia.org/zh-tw/%E6%9B%BE%E5%9C%8B%E8%97%A9) |
| 1872-03-12 | 病逝於江寧總督署 | 壞 | 健康 | 54.3 | 80.7 | 28.3 | -0.39 | [1](https://en.wikipedia.org/wiki/Zeng_Guofan) [2](https://zh.wikipedia.org/zh-tw/%E6%9B%BE%E5%9C%8B%E8%97%A9) |

### 左宗棠（寅時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 1827 | 母親余氏去世 | 壞 | 總運 | 67 | 77 | 58 | -0.52 | [1](https://en.wikipedia.org/wiki/Zuo_Zongtang) |
| 1830 | 父親左觀瀾去世 | 壞 | 總運 | 53 | 60 | 47 | -0.26 | [1](https://en.wikipedia.org/wiki/Zuo_Zongtang) |
| 1832 | 與周詒端成婚 | 好 | 愛情 | 30 | 22 | 37 | -0.7 | [1](https://en.wikipedia.org/wiki/Zuo_Zongtang) |
| 1856 | 正式受聘入湖南省府任職 | 好 | 工作 | 74 ✓ | 64 | 85 | -0.11 | [1](https://en.wikipedia.org/wiki/Zuo_Zongtang) |
| 1860 | 奉命募兵五千，成軍「楚軍」 | 好 | 工作 | 27 | 29 | 26 | -0.48 | [1](https://en.wikipedia.org/wiki/Zuo_Zongtang) |
| 1863 | 授浙江巡撫 | 好 | 工作 | 64 ✓ | 73 | 55 | -0.11 | [1](https://en.wikipedia.org/wiki/Zuo_Zongtang) |
| 1864-08 | 太平天國覆亡，封一等恪靖伯 | 好 | 工作 | 56 ✓ | 60 | 53 | -0.29 | [1](https://en.wikipedia.org/wiki/Zuo_Zongtang) |
| 1865 | 任閩浙總督 | 好 | 工作 | 71 ✓ | 46 | 96 | +0.06 | [1](https://en.wikipedia.org/wiki/Zuo_Zongtang) |
| 1867 | 任陝甘總督、督辦陝甘軍務 | 好 | 工作 | 47 | 23 | 72 | -0.38 | [1](https://en.wikipedia.org/wiki/Zuo_Zongtang) |
| 1870 | 髮妻周詒端去世 | 壞 | 愛情 | 54 | 67 | 41 | -0.2 | [1](https://en.wikipedia.org/wiki/Zuo_Zongtang) |
| 1873 | 長子孝威、次女孝琪同年去世 | 壞 | 總運 | 63 | 72 | 53 | -0.39 | [1](https://en.wikipedia.org/wiki/Zuo_Zongtang) |
| 1874 | 授東閣大學士 | 好 | 工作 | 66 ✓ | 61 | 72 | -0.19 | [1](https://en.wikipedia.org/wiki/Zuo_Zongtang) |
| 1878 | 平定新疆，晉二等恪靖侯 | 好 | 工作 | 80 ✓ | 88 | 72 | +0 | [1](https://en.wikipedia.org/wiki/Zuo_Zongtang) |
| 1885-09-05 | 中法戰爭期間病逝福州 | 壞 | 健康 | 49.7 ✓ | 31.7 | 67.7 | -0.4 | [1](https://en.wikipedia.org/wiki/Zuo_Zongtang) [2](https://zh.wikipedia.org/zh-tw/%E5%B7%A6%E5%AE%97%E6%A3%A0) |

### 李敖（辰時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 1954 | 考取臺大法律專修科（後重考進歷史系） | 好 | 工作 | 67 ✓ | 73 | 62 | -0.18 | [1](https://zh.wikipedia.org/zh-tw/%E6%9D%8E%E6%95%96) |
| 1961 | 預官退伍，受蕭孟能延攬進《文星》雜誌 | 好 | 工作 | 43 | 41 | 44 | -0.48 | [1](https://zh.wikipedia.org/zh-tw/%E6%9D%8E%E6%95%96) |
| 1967-04-08 | 因偷渡案被以妨害公務罪起訴 | 壞 | 總運 | 64.7 | 55.7 | 73 | -0.44 | [1](https://zh.wikipedia.org/zh-tw/%E6%9D%8E%E6%95%96) |
| 1971-03 | 第一次入獄 | 壞 | 總運 | 61.5 | 48 | 74.5 | -0.36 | [1](https://zh.wikipedia.org/zh-tw/%E6%9D%8E%E6%95%96) |
| 1976-11 | 第一次出獄 | 好 | 總運 | 58.5 ✓ | 43 | 74.5 | -0.41 | [1](https://zh.wikipedia.org/zh-tw/%E6%9D%8E%E6%95%96) |
| 1980 | 與胡茵夢結婚 | 好 | 愛情 | 50 | 62 | 37 | -0.25 | [1](https://zh.wikipedia.org/zh-tw/%E6%9D%8E%E6%95%96) |
| 1981-08 | 第二次入獄 | 壞 | 總運 | 83 | 88.5 | 77 | -0.68 | [1](https://zh.wikipedia.org/zh-tw/%E6%9D%8E%E6%95%96) |
| 1982-02 | 第二次出獄 | 好 | 總運 | 60 ✓ | 46 | 74 | -0.1 | [1](https://zh.wikipedia.org/zh-tw/%E6%9D%8E%E6%95%96) |
| 1987-01-14 | 蕭孟能在法庭同意登報向李敖道歉 | 好 | 總運 | 63.3 ✓ | 62 | 64.7 | -0.02 | [1](https://zh.wikipedia.org/zh-tw/%E6%9D%8E%E6%95%96) |
| 2004 | 當選立法委員 | 好 | 工作 | 85 ✓ | 98 | 72 | +0 | [1](https://zh.wikipedia.org/zh-tw/%E6%9D%8E%E6%95%96) |
| 2005-09-19 | 展開「神州文化之旅」（香港、北京、上海） | 好 | 總運 | 80.7 ✓ | 89 | 72.7 | +0.06 | [1](https://zh.wikipedia.org/zh-tw/%E6%9D%8E%E6%95%96) |
| 2017 | 診斷出腦腫瘤 | 壞 | 健康 | 55 | 35 | 75 | -0.45 | [1](https://zh.wikipedia.org/zh-tw/%E6%9D%8E%E6%95%96) |
| 2017-05 | 放射治療後感染急性肺炎，一度病危 | 壞 | 健康 | 46.5 ✓ | 32.5 | 61 | -0.36 | [1](https://zh.wikipedia.org/zh-tw/%E6%9D%8E%E6%95%96) |
| 2018-03-18 | 病逝臺北榮總 | 壞 | 健康 | 72 | 72 | 71.7 | -0.72 | [1](https://zh.wikipedia.org/zh-tw/%E6%9D%8E%E6%95%96) |

### 李光耀（巳時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 1950-09-30 | 與柯玉芝結婚 | 好 | 愛情 | 61.3 ✓ | 57 | 66 | -0.04 | [1](https://en.wikipedia.org/wiki/Lee_Kuan_Yew) |
| 1951-08-07 | 取得新加坡律師資格 | 好 | 工作 | 71 ✓ | 55.7 | 86.7 | -0.1 | [1](https://en.wikipedia.org/wiki/Lee_Kuan_Yew) |
| 1954-11-21 | 人民行動黨成立 | 好 | 工作 | 60.3 ✓ | 41 | 79.7 | -0.09 | [1](https://en.wikipedia.org/wiki/Lee_Kuan_Yew) |
| 1959-05-30 | 大選大勝，出任首任總理 | 好 | 工作 | 63.3 ✓ | 68 | 58.7 | -0.37 | [1](https://en.wikipedia.org/wiki/Lee_Kuan_Yew) |
| 1965-08-09 | 新加坡被迫脫離馬來西亞獨立 | 壞 | 總運 | 69.7 | 55.7 | 84 | -0.5 | [1](https://en.wikipedia.org/wiki/Lee_Kuan_Yew) |
| 1965-09-21 | 新加坡加入聯合國 | 好 | 工作 | 81.3 ✓ | 66.7 | 95.7 | +0.01 | [1](https://en.wikipedia.org/wiki/Lee_Kuan_Yew) |
| 1967-08-08 | 與四國共同創立東協 | 好 | 工作 | 72.3 ✓ | 62 | 82.7 | -0.13 | [1](https://en.wikipedia.org/wiki/Lee_Kuan_Yew) |
| 2008-09-13 | 因心房撲動入院治療 | 壞 | 健康 | 60 | 78.7 | 41.7 | -0.6 | [1](https://en.wikipedia.org/wiki/Lee_Kuan_Yew) |
| 2010-04-29 | 入選《時代》百大影響力人物 | 好 | 總運 | 35 | 27.3 | 42.3 | -0.2 | [1](https://en.wikipedia.org/wiki/Lee_Kuan_Yew) |
| 2010-10-02 | 妻子柯玉芝逝世 | 壞 | 總運 | 64.3 | 55.7 | 72.3 | -0.64 | [1](https://en.wikipedia.org/wiki/Lee_Kuan_Yew) |
| 2011-10-19 | 在華盛頓獲頒林肯獎章 | 好 | 總運 | 55 ✓ | 58.3 | 52 | -0.1 | [1](https://en.wikipedia.org/wiki/Lee_Kuan_Yew) |
| 2013-02-15 | 心律不整住院 | 壞 | 健康 | 64.7 | 70.7 | 59 | -0.23 | [1](https://en.wikipedia.org/wiki/Lee_Kuan_Yew) |
| 2015-02-05 | 因肺炎入加護病房 | 壞 | 健康 | 61.7 | 70.7 | 53.3 | -0.62 | [1](https://en.wikipedia.org/wiki/Lee_Kuan_Yew) |
| 2015-03-23 | 逝世，享壽 91 歲 | 壞 | 健康 | 38.3 ✓ | 39 | 38 | -0.38 | [1](https://en.wikipedia.org/wiki/Lee_Kuan_Yew) |

### 姚明（戌時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 2002-06-26 | 以選秀狀元被休士頓火箭選中 | 好 | 工作 | 48.7 | 45.7 | 52.3 | -0.36 | [1](https://en.wikipedia.org/wiki/Yao_Ming) [2](https://en.wikipedia.org/wiki/2002_NBA_draft) |
| 2005-12-18 | 左腳大拇趾骨髓炎動手術 | 壞 | 健康 | 48.7 ✓ | 39 | 58.3 | -0.49 | [1](https://en.wikipedia.org/wiki/Yao_Ming) |
| 2006-04-10 | 比賽中左腳骨折，報銷季末 | 壞 | 健康 | 50.3 | 22 | 79.3 | -0.2 | [1](https://en.wikipedia.org/wiki/Yao_Ming) |
| 2006-12-23 | 右膝骨折 | 壞 | 健康 | 54 | 41.3 | 67 | -0.24 | [1](https://en.wikipedia.org/wiki/Yao_Ming) |
| 2007-08-06 | 與葉莉結婚 | 好 | 愛情 | 54.7 ✓ | 57.7 | 51.7 | -0.3 | [1](https://en.wikipedia.org/wiki/Yao_Ming) |
| 2008-02-26 | 左腳疲勞性骨折，賽季報銷 | 壞 | 健康 | 57.3 | 36.3 | 78.7 | -0.25 | [1](https://en.wikipedia.org/wiki/Yao_Ming) |
| 2009-07-16 | 買下母隊上海大鯊魚 | 好 | 工作 | 74.7 ✓ | 65.7 | 83.3 | +0.06 | [1](https://en.wikipedia.org/wiki/Yao_Ming) |
| 2010-05-21 | 女兒姚沁蕾在休士頓出生 | 好 | 總運 | 42.7 | 26.3 | 59.3 | -0.3 | [1](https://en.wikipedia.org/wiki/Yao_Ming) |
| 2010-12-16 | 左踝疲勞性骨折，賽季報銷 | 壞 | 健康 | 49.3 ✓ | 53.7 | 44.7 | -0.49 | [1](https://en.wikipedia.org/wiki/Yao_Ming) |
| 2011-07-20 | 宣布退役（傷病累積） | 壞 | 工作 | 43 ✓ | 31.3 | 55 | -0.23 | [1](https://en.wikipedia.org/wiki/Yao_Ming) |
| 2013-03-03 | 出任全國政協委員 | 好 | 工作 | 58.7 ✓ | 59.7 | 57.3 | -0.41 | [1](https://en.wikipedia.org/wiki/Yao_Ming) |
| 2016-09-09 | 入選奈史密斯籃球名人堂 | 好 | 總運 | 72.3 ✓ | 71.7 | 72.7 | -0.18 | [1](https://en.wikipedia.org/wiki/Yao_Ming) |
| 2017-02-03 | 火箭隊退休 11 號球衣 | 好 | 總運 | 64.7 ✓ | 65 | 65 | -0.25 | [1](https://en.wikipedia.org/wiki/Yao_Ming) |

### 張德培（未時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 1987-09-01 | 美網首輪獲勝，成為史上最年輕的主賽贏家（15 歲） | 好 | 工作 | 58 ✓ | 47.7 | 68.7 | -0.42 | [1](https://en.wikipedia.org/wiki/Michael_Chang) |
| 1988 | 拿下首個巡迴賽單打冠軍（Transamerica Open） | 好 | 工作 | 26 | 37 | 15 | -0.74 | [1](https://en.wikipedia.org/wiki/Michael_Chang) |
| 1989-06-05 | 法網十六強戰抽筋仍逆轉世界第一藍道 | 好 | 工作 | 52 ✓ | 59 | 45 | -0.48 | [1](https://en.wikipedia.org/wiki/Michael_Chang) |
| 1989-06 | 奪下法網冠軍，史上最年輕大滿貫男單冠軍 | 好 | 工作 | 66 ✓ | 72 | 59.5 | -0.22 | [1](https://en.wikipedia.org/wiki/Michael_Chang) [2](https://en.wikipedia.org/wiki/1989_French_Open_%E2%80%93_Men%27s_singles) |
| 1989-08 | 成為史上最年輕的世界前五 | 好 | 總運 | 54 ✓ | 40.5 | 68.5 | -0.46 | [1](https://en.wikipedia.org/wiki/Michael_Chang) |
| 1990 | 在決賽擊敗澳洲，美國奪下台維斯盃 | 好 | 工作 | 53 ✓ | 29 | 76 | -0.47 | [1](https://en.wikipedia.org/wiki/Michael_Chang) [2](https://en.wikipedia.org/wiki/1990_Davis_Cup) |
| 1991-12-14 | 大滿貫盃四強再度擊敗藍道 | 好 | 工作 | 61.3 ✓ | 62 | 60.3 | -0.19 | [1](https://en.wikipedia.org/wiki/Michael_Chang) |
| 1992-09 | 美網四強輸給艾柏格，五小時二十六分鐘長戰 | 壞 | 工作 | 69.5 | 57 | 82 | -0.59 | [1](https://en.wikipedia.org/wiki/Michael_Chang) [2](https://en.wikipedia.org/wiki/1992_US_Open_%E2%80%93_Men%27s_singles) |
| 1992 | 巴塞隆納奧運第二輪出局 | 壞 | 工作 | 68 | 70 | 66 | -0.58 | [1](https://en.wikipedia.org/wiki/Michael_Chang) |
| 1995-06 | 法網決賽輸給穆斯特 | 壞 | 工作 | 56 | 48.5 | 63 | -0.56 | [1](https://en.wikipedia.org/wiki/Michael_Chang) [2](https://en.wikipedia.org/wiki/1995_French_Open_%E2%80%93_Men%27s_singles) |
| 1996-01 | 澳網決賽輸給貝克 | 壞 | 工作 | 41.5 ✓ | 54.5 | 28.5 | -0.41 | [1](https://en.wikipedia.org/wiki/Michael_Chang) [2](https://en.wikipedia.org/wiki/1996_Australian_Open_%E2%80%93_Men%27s_singles) |
| 1996-09 | 美網決賽輸給山普拉斯 | 壞 | 工作 | 59.5 | 81 | 38.5 | -0.59 | [1](https://en.wikipedia.org/wiki/Michael_Chang) [2](https://en.wikipedia.org/wiki/1996_US_Open_%E2%80%93_Men%27s_singles) |
| 2000 | 雪梨奧運首輪出局 | 壞 | 工作 | 80 | 81 | 80 | -0.8 | [1](https://en.wikipedia.org/wiki/Michael_Chang) |

### 關穎珊（巳時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 1994-01 | 全國賽屈居第二，奧運名額仍給了 Kerrigan（僅遞補） | 壞 | 工作 | 81.5 | 87 | 76 | -0.47 | [1](https://en.wikipedia.org/wiki/Michelle_Kwan) [2](https://en.wikipedia.org/wiki/1994_U.S._Figure_Skating_Championships) |
| 1996-01 | 首次奪下美國全國冠軍 | 好 | 工作 | 48.5 | 35.5 | 61 | -0.24 | [1](https://en.wikipedia.org/wiki/Michelle_Kwan) [2](https://en.wikipedia.org/wiki/1996_U.S._Figure_Skating_Championships) |
| 1996-03 | 首次奪下世錦賽冠軍 | 好 | 工作 | 53 ✓ | 43.5 | 63 | -0.12 | [1](https://en.wikipedia.org/wiki/Michelle_Kwan) [2](https://en.wikipedia.org/wiki/1996_World_Figure_Skating_Championships) |
| 1998-02 | 長野冬奧銀牌 | 好 | 工作 | 54.5 ✓ | 21 | 87.5 | -0.46 | [1](https://en.wikipedia.org/wiki/Michelle_Kwan) |
| 2001-03 | 世錦賽冠軍 | 好 | 工作 | 55.5 ✓ | 44 | 67.5 | -0.35 | [1](https://en.wikipedia.org/wiki/Michelle_Kwan) [2](https://en.wikipedia.org/wiki/2001_World_Figure_Skating_Championships) |
| 2002-02 | 鹽湖城冬奧銅牌 | 好 | 工作 | 63 ✓ | 31.5 | 95 | -0.17 | [1](https://en.wikipedia.org/wiki/Michelle_Kwan) |
| 2003-03 | 世錦賽冠軍（第五次） | 好 | 工作 | 43.5 | 46 | 41 | -0.24 | [1](https://en.wikipedia.org/wiki/Michelle_Kwan) [2](https://en.wikipedia.org/wiki/2003_World_Figure_Skating_Championships) |
| 2006-02-12 | 都靈冬奧前傷退，退出比賽 | 壞 | 工作 | 65.3 | 38.7 | 91.7 | -0.55 | [1](https://en.wikipedia.org/wiki/Michelle_Kwan) |
| 2006-08 | 右髖關節鏡手術修補撕裂的關節唇 | 壞 | 健康 | 71 | 60.5 | 82.5 | -0.61 | [1](https://en.wikipedia.org/wiki/Michelle_Kwan) |
| 2006-11-09 | 獲國務卿萊斯任命為公共外交大使 | 好 | 工作 | 64.3 ✓ | 45.7 | 83 | -0.07 | [1](https://en.wikipedia.org/wiki/Michelle_Kwan) |
| 2009-06 | 丹佛大學畢業 | 好 | 工作 | 77 ✓ | 65.5 | 88.5 | +0.16 | [1](https://en.wikipedia.org/wiki/Michelle_Kwan) |
| 2013-01-19 | 與 Clay Pell 結婚 | 好 | 愛情 | 46.7 | 60.7 | 32.3 | -0.23 | [1](https://en.wikipedia.org/wiki/Michelle_Kwan) |
| 2022-09-29 | 參議院通過任命為駐貝里斯大使 | 好 | 工作 | 51.3 ✓ | 38 | 64.7 | -0.34 | [1](https://en.wikipedia.org/wiki/Michelle_Kwan) |
| 2025-01-16 | 大使任期隨拜登政府結束 | 壞 | 工作 | 79.3 | 81.3 | 77.7 | -0.44 | [1](https://en.wikipedia.org/wiki/Michelle_Kwan) |

## 限制

- 每人只有 11–14 件事，好壞二分很粗；即使算法有一點效果，這個樣本量也很難測出小幅差異。
- 事件挑的是公開資料裡的大事，好事偏多（也因此打亂基準高於 50%），類別集中在工作與名聲。只知年份或月份的事件在打亂時仍用原精度，並不完全公平。
- 11 人裡只有 4 人是 1940 後出生，其中 3 人是海外出生華裔；現代華人的可靠時辰來源非常稀少。
- 時辰品質有高有低：毛澤東（族譜轉錄）、李光耀（占星書轉引）、姚明（只知傍晚）為低，結果另列「時辰品質高」的拆分。
- 李敖的日期有家人異說（農曆三月二十三或三月初三）；孫中山另有十月十六日一說（國父年譜採初六）。
- 「方向」與「引動」各半是事先定下的，沒有測試別的比例，避免在同一批資料上挑最好看的。
