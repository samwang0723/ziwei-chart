# 算法驗證：公眾人物大事件（第二版：修正前後＋測試組）

> 由 `scripts/validate-public-figures.mts` 從 `docs/validation-runs/` 的 before.json、after.json 產生。打亂次數 1000，亂數種子固定。第一版報告見 git 歷史（commit fbe0c99）。

## 結論

- **修正後仍是隨機水準。** 原本 3 人的八字命中率 38%（打亂基準 52%），測試組 8 人 102 件事 50%（基準 52%）。用測試組的真實時辰算綜合分，命中 42%，基準 47%。沒有一項贏過基準。
- **時辰定盤找不回真實時辰。** 測試組 8 人的真實時辰在 12 個時辰中平均排第 8.3 名（亂猜的期望是 6.5 名），只有 2 人進前三（p≈0.93）。修正前是平均第 7.0 名（p≈0.67），定盤頁舊計分是第 7.6 名。
- **修正改善了邏輯，但沒有改善準度。** 事件改用實際日期（流年＋流月＋流日、立春換年）之後，同一年內的事件會拿到不同分數，但方向大多沒對上：李小龍 1965 年 2 月長子出生 47 分、一週後父親過世 55 分，剛好相反；川普 2024 年 11 月勝選 48 分，比 5 月被判重罪（58）還低。身強身弱跨時辰的翻轉變少（12 張盤相鄰時辰的強弱方向翻轉，11 人合計由 18 次降為 12 次），定盤頁和驗證也共用一套計分。這些都是本來就該有的正確性，但命中率沒有因此超過隨機。
- 這一輪沒有為了這些人調整任何權重；測試組名單在修改算法之前就定稿並提交（commit ffde4b3），修改前的結果也先寫檔提交（before.json），修改完成後才打開來比較。

## 這一輪的四項修正

1. **事件看實際日期，不只看年。** 只知年份的事件看流年；知道月份加流月；知道日期再加流日，各層等權平均。紫微用該日所在的農曆年、農曆月；八字用該日的節氣年柱（立春換年）、月柱（交節換月）與當時的大運（`src/lib/eventScore.ts`、`fortune()` 的 `anchorDate`）。
2. **身強身弱分項明確、加中和帶。** 生扶比例＝得令（月支藏干）45%＋得地（日支 0.4、年支 0.3、時支 0.3 的通根）30%＋得勢（年月時干）25%。58% 以上身強、42% 以下身弱，中間是中和帶；中和帶內扶抑方向保留，但喜用降為次喜、忌降為輕忌，不再因一個時辰之差讓喜忌整個顛倒。Sam 的盤（癸亥 己未 壬子 甲辰）生扶比例 28%，仍是身弱，金水喜用、木輕忌（調候用甲）不變。
3. **定盤頁與驗證共用 `hourFit()`。** 每件事的吻合度＝一半看「引動」（應事宮是否被流年、大限、小限點到或四化入宮，原定盤頁規則），一半看「方向」（事件當時的運勢分，好事高、壞事低）。只知是變動的事件只看引動。
4. **沈伯洋預設寅時。** 依他本人說的「命宮七殺、35 歲後破軍」，12 個時辰只有寅時相符；仍可切換 12 個時辰。

## 方法

- 命中：好事分數高於 50、壞事低於 50。類別：工作→工作、財運→財運、愛情婚姻→愛情、健康→健康、家庭與名聲官非→總運。
- **八字命中率**取 12 個時辰八字分的平均（年月日柱與時辰無關，但旺衰會參考時柱）。基準一：把事件日期在同一人的事件之間打亂；基準二：從出生到最後一件事之間隨機抽日期。p 是基準命中率大於等於實際的比例。
- **時辰定盤**：12 個時辰各算一致度並排名；打亂事件日期重算，得到「最高分這麼高」的機率 p(最佳)。測試組另看真實時辰的名次；若定盤沒有鑑別力，名次會在 1–12 之間均勻分布。
- 修正前（BEFORE）沿用第一版方法：事件所在農曆年的年分數；定盤用綜合分的有號差，另列定盤頁舊計分（四化／宮位 0–10 分）。合併 p 值用 Fisher 法合併各人的打亂 p 值。
- 外國出生者用出生地標準時間（扣掉夏令時間），本站不做真太陽時換算。歐巴馬、賈伯斯換成真太陽時會從戌時落到酉時，報告以鐘錶時間的戌時為真實時辰。

## 原本 3 人（時辰未公開）

| 人物 | 事件 | 修正前：推定時辰 p(最佳) | 修正後：推定時辰 p(最佳) | 八字命中 前→後 | 打亂基準 前→後 | p(打亂) 前→後 |
|---|---|---|---|---|---|---|
| 黃仁勳 | 15 | 戌 0.20 | 酉 0.49 | 53%→40% | 43%→52% | 0.27→0.89 |
| 沈伯洋 | 15 | 酉 0.49 | 戌 0.57 | 20%→20% | 35%→44% | 0.99→1.00 |
| 賴清德 | 15 | 午 0.35 | 戌 0.07 | 47%→53% | 53%→59% | 0.84→0.98 |
| 合計 | 45 | | | 40%→38% | 44%→52% | 0.82→1.00（Fisher） |

網站預設時辰：黃仁勳、賴清德改用修正後定盤的第一名（酉時、戌時），沈伯洋用本人線索的寅時。三位的 p(最佳) 都不顯著，預設時辰只是起點。

## 測試組 8 人（時辰有來源）

| 人物 | 事件 | 真實時辰 | 真實時辰名次 前→後（定盤頁舊計分） | 修正後第一名 | 綜合命中＠真實時辰 前→後 | 打亂基準 | p | 八字命中 前→後 | 八字基準 | p |
|---|---|---|---|---|---|---|---|---|---|---|
| 孫中山 | 14 | 寅 | 3→3（4） | 酉 | 43%→43% | 42% | 0.61 | 36%→36% | 45% | 0.98 |
| 蔣中正 | 13 | 午 | 8→12（11） | 寅 | 38%→46% | 44% | 0.57 | 46%→54% | 56% | 0.73 |
| 毛澤東 | 12 | 辰 | 5→12（12） | 子 | 33%→33% | 49% | 0.92 | 50%→50% | 47% | 0.56 |
| 李小龍 | 11 | 辰 | 8→12（12） | 亥 | 36%→36% | 47% | 0.88 | 55%→55% | 57% | 0.79 |
| 歐巴馬 | 13 | 戌 | 11→9（9） | 亥 | 23%→46% | 50% | 0.79 | 46%→54% | 49% | 0.46 |
| 川普 | 15 | 巳 | 8→7（3） | 申 | 60%→40% | 46% | 0.85 | 60%→60% | 50% | 0.31 |
| 賈伯斯 | 13 | 戌 | 1→8（7） | 午 | 77%→38% | 49% | 0.88 | 31%→38% | 52% | 0.95 |
| 查爾斯三世 | 11 | 亥 | 12→3（3） | 丑 | 27%→55% | 54% | 0.62 | 55%→55% | 58% | 0.78 |
| 合計 | 102 | | 平均 7.0→8.3（7.6） | | 43%→42% | 47% | 1.00 | 47%→50% | 52% | 0.98 |

真實時辰名次的合併檢定（名次越小越好，亂猜期望 6.5）：修正前 p≈0.67、定盤頁舊計分 p≈0.83、修正後 p≈0.93。

### 拆解：修正後引擎＋舊的年層級方法

為了分開「引擎修正（旺衰）」和「方法修正（事件改看日期、新一致度）」的效果，也用修正後的引擎跑一次舊方法：

| 人物 | 年層級推定時辰 p(最佳) | 年層級八字命中 | p(打亂) | 真實時辰名次 |
|---|---|---|---|---|
| 黃仁勳 | 戌 0.20 | 53% | 0.27 | — |
| 沈伯洋 | 亥 0.34 | 20% | 0.99 | — |
| 賴清德 | 午 0.35 | 47% | 0.84 | — |
| 孫中山 | 未 0.40 | 36% | 0.81 | 3 |
| 蔣中正 | 未 0.29 | 38% | 0.88 | 9 |
| 毛澤東 | 子 0.56 | 50% | 0.71 | 5 |
| 李小龍 | 戌 0.96 | 55% | 0.63 | 10 |
| 歐巴馬 | 亥 0.90 | 54% | 0.35 | 10 |
| 川普 | 未 0.06 | 60% | 0.12 | 8 |
| 賈伯斯 | 申 0.72 | 31% | 0.99 | 5 |
| 查爾斯三世 | 寅 0.99 | 45% | 0.90 | 11 |
| 測試組合計 | | 46%（基準 49%） | 0.83 | |

## 測試組名單與時辰來源

- **孫中山**（1866-11-12，廣東香山翠亨村）：《國父年譜》引盧慕貞遺物中的生辰八字「乾誕於同治五年十月初六寅時」；2026 年廣州展出的時日箋亦記寅時。手書自傳另記十月十六日，國父年譜採家譜的初六。 來源：[1](https://sunology.yatsen.gov.tw/detail/9c0fcaef33b2c43c95b5ce2504191fdf/)、[2](https://www.chinanews.com.cn/dwq/2026/11-11/10730319.shtml)
- **蔣中正**（1887-10-31，浙江奉化溪口）：中正文教基金會〈蔣介石先生年表〉：光緒十三年九月十五日午時生於溪口玉泰鹽鋪；1948 年重修《武嶺蔣氏宗譜》同記午時。 來源：[1](http://www.ccfd.org.tw/ccef001/index.php?Itemid=257&catid=449&id=3242%3A2014-12-03-01-44-37&option=com_content&view=article)、[2](http://ghmafty.blogspot.com/2014/02/1948.html)
- **毛澤東**（1893-12-26，湖南湘潭韶山）：《韶山毛氏四修族譜》（1941）記「清光緒十九年癸巳十一月十九辰時生」。來源為族譜轉錄，可信度低於出生證明。 來源：[1](http://szzy.7lue.cn/read/adf7474776cea97e94b2a7874574cad8/e9ed20b6790dcda5b59a8fb6f5fc2f81.md)
- **李小龍**（1940-11-27，美國舊金山）：出生紀錄 07:12（太平洋標準時間），Astrotheme 標 Rodden AA（出生證明或出生紀錄）。真太陽時約 07:13，仍是辰時。 來源：[1](https://www.astrotheme.com/astrology/Bruce_Lee)、[2](https://www.juxian.com.hk/e021/)
- **歐巴馬**（1961-8-4，美國夏威夷檀香山）：夏威夷出生證明 19:24（夏威夷標準時間，戌時）。檀香山在時區中線以西約 8 度，換真太陽時約 18:47，會落到酉時；本站用鐘錶時間，所以以戌時為準，兩個時辰都列出。 來源：[1](https://obamawhitehouse.archives.gov/sites/default/files/rss_viewer/birth-certificate-long-form.pdf)、[2](https://www.astrotheme.com/astrology/Barack_Obama)
- **川普**（1946-6-14，美國紐約皇后區）：醫院出生證明 10:54（當時紐約實施夏令時間），扣掉夏令時間是 09:54；兩者都是巳時。Astrotheme 標 Rodden AA。 來源：[1](https://abcnews.com/Politics/donald-trump-embraces-birther/story?id=13240431)、[2](https://www.astrotheme.com/astrology/Donald_Trump)
- **賈伯斯**（1955-2-24，美國舊金山）：出生紀錄 19:15（太平洋標準時間，戌時），Astrotheme 標 Rodden AA。換真太陽時約 18:52，會落到酉時；本站用鐘錶時間，以戌時為準。 來源：[1](https://www.astrotheme.com/astrology/Steve_Jobs)
- **查爾斯三世**（1948-11-14，英國倫敦白金漢宮）：白金漢宮公報（刊於 The Gazette）：晚上九點十四分出生（格林威治時間），亥時。 來源：[1](https://www.thegazette.co.uk/all-notices/content/100028)

## 每件事的分數（修正後；測試組用真實時辰，原 3 人用表頭標示的時辰）

### 黃仁勳（戌時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 1973 | 9 歲被送往美國，誤入肯塔基州教養學校，常遭霸凌 | 壞 | 總運 | 33 ✓ | 7 | 59 | -0.24 | [1](https://en.wikipedia.org/wiki/Jensen_Huang) |
| 1984 | 奧勒岡州立大學電機系以最高榮譽畢業，進入 AMD | 好 | 工作 | 61 ✓ | 85 | 38 | -0.39 | [1](https://en.wikipedia.org/wiki/Jensen_Huang) |
| 1985 | 與大學實驗課搭檔 Lori Mills 結婚 | 好 | 愛情 | 49 | 35 | 62 | -0.36 | [1](https://en.wikipedia.org/wiki/Jensen_Huang) |
| 1993-04-05 | 簽署 NVIDIA 公司章程，創立 NVIDIA 並出任執行長 | 好 | 工作 | 64 ✓ | 53 | 75.3 | -0.17 | [1](https://en.wikipedia.org/wiki/Jensen_Huang) [2](https://en.wikipedia.org/wiki/Nvidia) |
| 1996 | NV1 路線失敗、Sega 換供應商，裁員過半（100 人減到 40 人），瀕臨倒閉 | 壞 | 財運 | 45 ✓ | 42 | 48 | -0.25 | [1](https://en.wikipedia.org/wiki/Nvidia) [2](https://en.wikipedia.org/wiki/Jensen_Huang) |
| 1997-08 | RIVA 128 上市、四個月賣出約百萬片，公司起死回生 | 好 | 財運 | 66.5 ✓ | 90 | 43 | +0.07 | [1](https://en.wikipedia.org/wiki/Jensen_Huang) [2](https://en.wikipedia.org/wiki/Nvidia) |
| 1999-01-22 | NVIDIA 在那斯達克掛牌上市 | 好 | 財運 | 58.7 ✓ | 49 | 68 | -0.11 | [1](https://en.wikipedia.org/wiki/Nvidia) |
| 2007-02-16 | CUDA 正式發表（SDK 2007-02-15 公開） | 好 | 工作 | 37.7 | 30 | 45.3 | -0.52 | [1](https://en.wikipedia.org/wiki/CUDA) |
| 2008-07 | 筆電 GPU 瑕疵，提列約 2 億美元損失，9 月遭集體訴訟 | 壞 | 財運 | 32.5 ✓ | 25 | 40 | +0.02 | [1](https://en.wikipedia.org/wiki/Nvidia) |
| 2022-05-06 | 美國 SEC 指 NVIDIA 未揭露挖礦營收，和解罰款 550 萬美元 | 壞 | 總運 | 60 | 61 | 58.7 | -0.39 | [1](https://en.wikipedia.org/wiki/Nvidia) |
| 2023-05-30 | AI 熱潮，NVIDIA 市值首度觸及 1 兆美元 | 好 | 財運 | 45.3 | 43.3 | 47.7 | -0.2 | [1](https://en.wikipedia.org/wiki/Nvidia) |
| 2024-06 | NVIDIA 市值首度達 3 兆美元，個人身家約 1,000 億美元 | 好 | 財運 | 64.5 ✓ | 72.5 | 57 | -0.2 | [1](https://en.wikipedia.org/wiki/Jensen_Huang) |
| 2025-10 | NVIDIA 成為全球第一家市值超過 5 兆美元的公司 | 好 | 財運 | 42.5 | 43 | 42 | -0.42 | [1](https://en.wikipedia.org/wiki/Jensen_Huang) |
| 2026-11-08 | 紐約時報報導後，於內部信承認婚外情 | 壞 | 愛情 | 48.3 ✓ | 46.3 | 50 | -0.18 | [1](https://en.wikipedia.org/wiki/Jensen_Huang) |
| 2026-11-11 | 董事會接受其辭去總裁、執行長與董事（11/23 復職） | 壞 | 工作 | 56.3 | 42.3 | 70.7 | -0.56 | [1](https://en.wikipedia.org/wiki/Jensen_Huang) |

### 沈伯洋（寅時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 1988 | 6 歲時父母離婚 | 壞 | 總運 | 80 | 76 | 83 | -0.45 | [1](https://zh.wikipedia.org/zh-tw/%E6%B2%88%E4%BC%AF%E6%B4%8B) |
| 2005-11 | 考取律師資格 | 好 | 工作 | 28 | 31.5 | 24.5 | -0.22 | [1](https://zh.wikipedia.org/zh-tw/%E6%B2%88%E4%BC%AF%E6%B4%8B) |
| 2017 | 取得 UC Irvine 博士，回臺任教臺北大學犯罪學研究所 | 好 | 工作 | 45 | 42 | 48 | -0.55 | [1](https://zh.wikipedia.org/zh-tw/%E6%B2%88%E4%BC%AF%E6%B4%8B) |
| 2019 | 創辦台灣民主實驗室並任理事長 | 好 | 工作 | 78 ✓ | 90 | 66 | +0.08 | [1](https://zh.wikipedia.org/zh-tw/%E6%B2%88%E4%BC%AF%E6%B4%8B) |
| 2021 | 透過勵馨基金會收養女兒 | 好 | 總運 | 77 ✓ | 71 | 82 | +0.41 | [1](https://zh.wikipedia.org/zh-tw/%E6%B2%88%E4%BC%AF%E6%B4%8B) [2](https://www.cna.com.tw/news/acul/202110010186.aspx) |
| 2023-11 | 列民進黨不分區立委名單第 2 名 | 好 | 工作 | 47 | 45.5 | 48.5 | -0.33 | [1](https://zh.wikipedia.org/zh-tw/%E6%B2%88%E4%BC%AF%E6%B4%8B) |
| 2024-01-13 | 當選第 11 屆立法委員 | 好 | 工作 | 43 | 32.7 | 52.3 | -0.37 | [1](https://zh.wikipedia.org/zh-tw/%E6%B2%88%E4%BC%AF%E6%B4%8B) |
| 2024-05-17 | 國會改革法案衝突中被甩出，輕微腦震盪、肩膀挫傷 | 壞 | 健康 | 80.7 | 65.3 | 95.3 | -0.59 | [1](https://zh.wikipedia.org/zh-tw/%E6%B2%88%E4%BC%AF%E6%B4%8B) |
| 2024-10-14 | 中共國台辦列為「台獨頑固分子」並制裁 | 壞 | 總運 | 81 | 84 | 78.3 | -0.81 | [1](https://zh.wikipedia.org/zh-tw/%E6%B2%88%E4%BC%AF%E6%B4%8B) |
| 2025-04-17 | 收到揚言傷害妻女的恐嚇信 | 壞 | 總運 | 68.7 | 56.3 | 80.7 | -0.69 | [1](https://zh.wikipedia.org/zh-tw/%E6%B2%88%E4%BC%AF%E6%B4%8B) |
| 2025-06-05 | 父親公司遭港媒爆料，其後被國台辦懲戒 | 壞 | 總運 | 64.7 | 57.3 | 72 | -0.65 | [1](https://zh.wikipedia.org/zh-tw/%E6%B2%88%E4%BC%AF%E6%B4%8B) |
| 2025-07-26 | 身為大罷免核心人物，首波 24 案全數未通過 | 壞 | 總運 | 76.3 | 81 | 71.3 | -0.76 | [1](https://zh.wikipedia.org/zh-tw/%E6%B2%88%E4%BC%AF%E6%B4%8B) [2](https://www.cna.com.tw/news/aipl/202507265011.aspx) |
| 2025-10-28 | 重慶市公安局對其「分裂國家」立案偵查 | 壞 | 總運 | 74.7 | 77.3 | 72.3 | -0.45 | [1](https://zh.wikipedia.org/zh-tw/%E6%B2%88%E4%BC%AF%E6%B4%8B) |
| 2026-05-13 | 民進黨徵召參選臺北市長 | 好 | 工作 | 30.3 | 24.7 | 35.7 | -0.5 | [1](https://zh.wikipedia.org/zh-tw/%E6%B2%88%E4%BC%AF%E6%B4%8B) |
| 2026-11-28 | 臺北市長落選（45.69%，蔣萬安 53.72%） | 壞 | 工作 | 47.3 ✓ | 36.3 | 57.3 | -0.47 | [1](https://news.tvbs.com.tw/politics/4055050) [2](https://www.taiwannews.com.tw/zh/news/6481776) |

### 賴清德（午時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 1960-01-08 | 出生 95 天時，父親在礦坑一氧化碳中毒過世 | 壞 | 總運 | 49.7 ✓ | 37.7 | 61.7 | -0.28 | [1](https://zh.wikipedia.org/zh-tw/%E8%B3%B4%E6%B8%85%E5%BE%B7) |
| 1994 | 任陳定南省長選舉醫師後援會總召，踏入政壇 | 好 | 工作 | 85 ✓ | 98 | 72 | -0.15 | [1](https://zh.wikipedia.org/zh-tw/%E8%B3%B4%E6%B8%85%E5%BE%B7) |
| 1998 | 當選臺南市立法委員 | 好 | 工作 | 57 ✓ | 42 | 72 | -0.31 | [1](https://zh.wikipedia.org/zh-tw/%E8%B3%B4%E6%B8%85%E5%BE%B7) |
| 2010-11-27 | 當選改制後首任臺南市長 | 好 | 工作 | 64 ✓ | 50.3 | 77.3 | -0.24 | [1](https://zh.wikipedia.org/zh-tw/%E8%B3%B4%E6%B8%85%E5%BE%B7) |
| 2014-11-29 | 連任臺南市長 | 好 | 工作 | 77 ✓ | 67 | 86.7 | -0.13 | [1](https://zh.wikipedia.org/zh-tw/%E8%B3%B4%E6%B8%85%E5%BE%B7) |
| 2015-08-28 | 登革熱疫情，在議會表示「要負最大責任」 | 壞 | 總運 | 56 | 35.3 | 77 | -0.56 | [1](https://zh.wikipedia.org/zh-tw/%E8%B3%B4%E6%B8%85%E5%BE%B7) |
| 2017-09-08 | 就任行政院長 | 好 | 工作 | 47.3 | 68 | 27 | -0.53 | [1](https://zh.wikipedia.org/zh-tw/%E8%B3%B4%E6%B8%85%E5%BE%B7) |
| 2018-11-24 | 九合一民進黨慘敗，請辭行政院長（2019-01 內閣總辭） | 壞 | 工作 | 58 | 53.7 | 62 | -0.58 | [1](https://zh.wikipedia.org/zh-tw/%E8%B3%B4%E6%B8%85%E5%BE%B7) |
| 2019-06 | 總統黨內初選民調輸給蔡英文 | 壞 | 工作 | 37.5 ✓ | 20.5 | 54.5 | -0.08 | [1](https://zh.wikipedia.org/zh-tw/%E8%B3%B4%E6%B8%85%E5%BE%B7) |
| 2020-01-11 | 當選副總統 | 好 | 工作 | 56.3 ✓ | 47 | 66.3 | -0.44 | [1](https://zh.wikipedia.org/zh-tw/%E8%B3%B4%E6%B8%85%E5%BE%B7) |
| 2023-01-15 | 當選民進黨主席 | 好 | 工作 | 72.7 ✓ | 66 | 79 | -0.15 | [1](https://zh.wikipedia.org/zh-tw/%E8%B3%B4%E6%B8%85%E5%BE%B7) |
| 2024-01-13 | 以 40.05% 當選總統 | 好 | 工作 | 48.3 | 32.7 | 64.7 | -0.52 | [1](https://zh.wikipedia.org/zh-tw/%E8%B3%B4%E6%B8%85%E5%BE%B7) |
| 2025-07-26 | 大罷免首波 24 案全數未通過，被視為對執政的不信任 | 壞 | 總運 | 61.3 | 57.3 | 65.3 | -0.52 | [1](https://www.cna.com.tw/news/aipl/202507260239.aspx) [2](https://zh.wikipedia.org/wiki/%E5%A4%A7%E7%BD%B7%E5%85%8D) |
| 2025-12 | 藍白立委對其發起彈劾案 | 壞 | 總運 | 53.5 | 38 | 69 | -0.24 | [1](https://zh.wikipedia.org/zh-tw/%E8%B3%B4%E6%B8%85%E5%BE%B7) |
| 2026-05 | 彈劾案在立法院未達門檻、不通過 | 好 | 總運 | 49.5 | 51 | 47.5 | -0.3 | [1](https://zh.wikipedia.org/zh-tw/%E8%B3%B4%E6%B8%85%E5%BE%B7) |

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

### 歐巴馬（戌時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 1964-03 | 父母離婚 | 壞 | 總運 | 72.5 | 67 | 77.5 | -0.72 | [1](https://en.wikipedia.org/wiki/Barack_Obama) |
| 1982 | 生父在肯亞車禍身亡 | 壞 | 總運 | 47 ✓ | 22 | 71 | +0.13 | [1](https://en.wikipedia.org/wiki/Barack_Obama) |
| 1990-02 | 當選《哈佛法律評論》首位黑人總編輯 | 好 | 總運 | 56 ✓ | 69 | 43 | +0.05 | [1](https://en.wikipedia.org/wiki/Early_life_and_career_of_Barack_Obama) |
| 1992-10-03 | 與蜜雪兒結婚 | 好 | 愛情 | 45.7 | 33.7 | 58.7 | -0.24 | [1](https://en.wikipedia.org/wiki/Barack_Obama) |
| 1995-11-07 | 母親癌逝 | 壞 | 總運 | 57 | 46.3 | 67.3 | -0.57 | [1](https://en.wikipedia.org/wiki/Ann_Dunham) |
| 1996 | 當選伊利諾州參議員 | 好 | 工作 | 49 | 38 | 59 | -0.51 | [1](https://en.wikipedia.org/wiki/Barack_Obama) [2](https://en.wikipedia.org/wiki/Illinois_Senate_career_of_Barack_Obama) |
| 2000 | 眾議員黨內初選大敗給 Bobby Rush | 壞 | 工作 | 59 | 82 | 35 | -0.59 | [1](https://en.wikipedia.org/wiki/Barack_Obama) [2](https://en.wikipedia.org/wiki/Illinois_Senate_career_of_Barack_Obama) |
| 2004-11-02 | 當選聯邦參議員 | 好 | 工作 | 75.7 ✓ | 59.3 | 91.3 | -0.24 | [1](https://en.wikipedia.org/wiki/2004_United_States_Senate_election_in_Illinois) |
| 2008-11-04 | 當選美國總統 | 好 | 工作 | 54.7 ✓ | 45 | 64.7 | -0.1 | [1](https://en.wikipedia.org/wiki/2008_United_States_presidential_election) |
| 2009-10-09 | 獲頒諾貝爾和平獎 | 好 | 總運 | 59 ✓ | 59 | 58.3 | -0.41 | [1](https://en.wikipedia.org/wiki/Barack_Obama) |
| 2010-11-02 | 期中選舉民主黨失去眾議院 | 壞 | 工作 | 63 | 51 | 76 | -0.63 | [1](https://en.wikipedia.org/wiki/2010_United_States_elections) |
| 2012-11-06 | 連任總統 | 好 | 工作 | 61.3 ✓ | 49 | 73.7 | -0.24 | [1](https://en.wikipedia.org/wiki/Barack_Obama) |
| 2014-11-04 | 期中選舉民主黨再失參議院 | 壞 | 工作 | 75.7 | 59 | 92.3 | -0.76 | [1](https://en.wikipedia.org/wiki/2014_United_States_elections) |

### 川普（巳時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 1971 | 接任家族地產公司總裁，改名 Trump Organization | 好 | 工作 | 88 ✓ | 98 | 79 | +0.1 | [1](https://en.wikipedia.org/wiki/Donald_Trump) |
| 1977 | 與 Ivana 結婚 | 好 | 愛情 | 58 ✓ | 96 | 20 | +0 | [1](https://en.wikipedia.org/wiki/Ivana_Trump) |
| 1990 | 外遇曝光後與 Ivana 離婚 | 壞 | 愛情 | 45 ✓ | 43 | 47 | -0.16 | [1](https://en.wikipedia.org/wiki/Ivana_Trump) [2](https://en.wikipedia.org/wiki/Donald_Trump) |
| 1991 | 泰姬瑪哈賭場聲請破產保護 | 壞 | 財運 | 52 | 98 | 7 | -0.52 | [1](https://en.wikipedia.org/wiki/Trump_Taj_Mahal) |
| 1993-12-20 | 與 Marla Maples 結婚 | 好 | 愛情 | 61 ✓ | 44.3 | 78.3 | -0.3 | [1](https://en.wikipedia.org/wiki/Marla_Maples) |
| 1999-06-25 | 父親 Fred Trump 過世 | 壞 | 總運 | 62.3 | 66.7 | 57.7 | -0.47 | [1](https://en.wikipedia.org/wiki/Fred_Trump) |
| 2004 | 《誰是接班人》首播，成為電視明星 | 好 | 總運 | 90 ✓ | 98 | 81 | +0.25 | [1](https://en.wikipedia.org/wiki/The_Apprentice_(American_TV_series)) |
| 2005-01-22 | 與 Melania 結婚 | 好 | 愛情 | 42.3 | 41 | 43.3 | -0.43 | [1](https://en.wikipedia.org/wiki/Melania_Trump) |
| 2016-11-08 | 當選美國總統 | 好 | 工作 | 60.7 ✓ | 55 | 66 | -0.04 | [1](https://en.wikipedia.org/wiki/2016_United_States_presidential_election) |
| 2019-12-18 | 第一次遭眾議院彈劾 | 壞 | 總運 | 52 | 49.3 | 55 | -0.2 | [1](https://en.wikipedia.org/wiki/First_impeachment_of_Donald_Trump) |
| 2020-10 | 確診新冠肺炎住院 | 壞 | 健康 | 66 | 80.5 | 52 | -0.36 | [1](https://en.wikipedia.org/wiki/COVID-19_pandemic_in_the_White_House) |
| 2020-11-03 | 競選連任落敗 | 壞 | 工作 | 51.7 | 42.7 | 61 | -0.32 | [1](https://en.wikipedia.org/wiki/2020_United_States_presidential_election) |
| 2024-05-30 | 封口費案 34 項重罪成立 | 壞 | 總運 | 58.3 | 78.7 | 39 | -0.39 | [1](https://en.wikipedia.org/wiki/Prosecution_of_Donald_Trump_in_New_York) |
| 2024-07-13 | 造勢場合遭槍擊，右耳受傷 | 壞 | 健康 | 51.7 | 57 | 46 | -0.12 | [1](https://en.wikipedia.org/wiki/Donald_Trump) [2](https://en.wikipedia.org/wiki/Attempted_assassination_of_Donald_Trump_in_Pennsylvania) |
| 2024-11-05 | 再度當選美國總統 | 好 | 工作 | 48.3 | 62 | 34 | -0.37 | [1](https://en.wikipedia.org/wiki/2024_United_States_presidential_election) |

### 賈伯斯（戌時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 1976-04-01 | 與 Wozniak 創立 Apple | 好 | 工作 | 67 ✓ | 57.3 | 76.7 | -0.18 | [1](https://en.wikipedia.org/wiki/Steve_Jobs) [2](https://en.wikipedia.org/wiki/Apple_Inc.) |
| 1980-12-12 | Apple 上市，身家破兩億美元 | 好 | 財運 | 50 | 34.3 | 66 | -0.5 | [1](https://en.wikipedia.org/wiki/Apple_Inc.) |
| 1985-09-17 | 權力鬥爭失敗後辭職離開 Apple | 壞 | 工作 | 63.3 | 41.3 | 85 | -0.39 | [1](https://en.wikipedia.org/wiki/Steve_Jobs) |
| 1986-02-03 | 買下盧卡斯影業電腦動畫部門（Pixar） | 好 | 工作 | 86 ✓ | 82.7 | 88.7 | +0.3 | [1](https://en.wikipedia.org/wiki/Pixar) |
| 1991-03-18 | 與 Laurene Powell 結婚 | 好 | 愛情 | 42.3 | 34.7 | 50 | -0.58 | [1](https://en.wikipedia.org/wiki/Steve_Jobs) |
| 1995-11-29 | 《玩具總動員》大賣後 Pixar 上市 | 好 | 財運 | 29 | 40.3 | 18.3 | -0.51 | [1](https://en.wikipedia.org/wiki/Pixar) |
| 1997 | 回 Apple 出任臨時執行長 | 好 | 工作 | 51 ✓ | 33 | 69 | -0.34 | [1](https://en.wikipedia.org/wiki/Steve_Jobs) |
| 2003 | 診斷出胰臟神經內分泌腫瘤 | 壞 | 健康 | 49 ✓ | 24 | 74 | -0.49 | [1](https://en.wikipedia.org/wiki/Steve_Jobs) |
| 2004 | 公開胰臟腫瘤病情並接受切除手術 | 壞 | 健康 | 43 ✓ | 11 | 74 | -0.43 | [1](https://en.wikipedia.org/wiki/Steve_Jobs) |
| 2007-01-09 | 發表 iPhone | 好 | 工作 | 47 | 38.7 | 55.7 | -0.38 | [1](https://en.wikipedia.org/wiki/IPhone_(1st_generation)) |
| 2009-04 | 病假期間接受肝臟移植 | 壞 | 健康 | 52.5 | 49.5 | 55 | -0.23 | [1](https://en.wikipedia.org/wiki/Steve_Jobs) |
| 2011-08-24 | 因病辭去執行長 | 壞 | 工作 | 61 | 40.3 | 81.3 | -0.39 | [1](https://en.wikipedia.org/wiki/Steve_Jobs) |
| 2011-10-05 | 病逝 | 壞 | 健康 | 52 | 28 | 75.7 | -0.02 | [1](https://en.wikipedia.org/wiki/Steve_Jobs) |

### 查爾斯三世（亥時）

| 日期 | 事件 | 好壞 | 類別 | 綜合 | 紫微 | 八字 | 吻合度 | 來源 |
|---|---|---|---|---|---|---|---|---|
| 1958-07-26 | 受封威爾斯親王 | 好 | 總運 | 61.7 ✓ | 41.3 | 81.7 | -0.13 | [1](https://en.wikipedia.org/wiki/Charles_III) |
| 1981-07-29 | 與黛安娜結婚 | 好 | 愛情 | 53.7 ✓ | 74.3 | 33.3 | -0.31 | [1](https://en.wikipedia.org/wiki/Wedding_of_Prince_Charles_and_Lady_Diana_Spencer) |
| 1982-06-21 | 長子威廉出生 | 好 | 總運 | 56 ✓ | 36.3 | 75.7 | -0.35 | [1](https://en.wikipedia.org/wiki/William,_Prince_of_Wales) |
| 1992-12 | 宣布與黛安娜分居 | 壞 | 愛情 | 50 ✓ | 60 | 39.5 | -0.31 | [1](https://en.wikipedia.org/wiki/Charles_III) |
| 1996-08-28 | 與黛安娜正式離婚 | 壞 | 愛情 | 68.3 | 68 | 68.3 | -0.49 | [1](https://en.wikipedia.org/wiki/Charles_III) |
| 1997-08-31 | 黛安娜車禍身亡，輿論壓力極大 | 壞 | 總運 | 69 | 58.7 | 79.3 | -0.24 | [1](https://en.wikipedia.org/wiki/Death_of_Diana,_Princess_of_Wales) |
| 2005-04-09 | 與卡蜜拉結婚 | 好 | 愛情 | 38.3 | 61.3 | 15.3 | -0.32 | [1](https://en.wikipedia.org/wiki/Wedding_of_Charles,_Prince_of_Wales,_and_Camilla_Parker_Bowles) |
| 2021-04-09 | 父親菲利普親王過世 | 壞 | 總運 | 61.3 | 64.3 | 58.3 | -0.02 | [1](https://en.wikipedia.org/wiki/Prince_Philip,_Duke_of_Edinburgh) |
| 2022-09-08 | 女王過世，即位為國王 | 好 | 工作 | 68.3 ✓ | 87.7 | 49.3 | -0.32 | [1](https://en.wikipedia.org/wiki/Charles_III) |
| 2023-05-06 | 加冕典禮 | 好 | 總運 | 69.3 ✓ | 82 | 56.3 | -0.11 | [1](https://en.wikipedia.org/wiki/Coronation_of_Charles_III_and_Camilla) |
| 2024-02-05 | 白金漢宮宣布確診癌症 | 壞 | 健康 | 46 ✓ | 46 | 46.3 | -0.31 | [1](https://en.wikipedia.org/wiki/Charles_III) [2](https://www.bbc.com/news/uk-68208157) |

## 限制

- 每人只有 11–15 件事，好壞二分也很粗；即使算法真的有一點效果，這個樣本量也很難測出小幅差異。
- 事件挑的是公開資料裡的大事，政治人物、企業家的「好事」偏多，類別也集中在工作、名聲。
- 外國出生者沒有做真太陽時與時區換算；節氣交接時刻以東八區計算。
- 毛澤東的時辰出自族譜轉錄，可信度低於出生證明；孫中山出生日期另有十月十六日一說（國父年譜採初六）。
- 「方向」吻合度與「引動」各半是事先定下的，沒有測試別的比例，避免在同一批資料上挑最好看的。
