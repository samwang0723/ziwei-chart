# 紫微評分算法（第 11 版：一條管線・三盤疊宮）

網站的運勢分數只看**紫微斗數**：以三合派（《紫微斗數全書》）為底，加上飛星、欽天四化與河洛的小幅修正。從第 9 版起，評分是一條由純函式組成的管線，**每條規則只在一個地方計算，所有係數只寫在 `src/kb/engine.json`**。本資料夾逐段說明公式、係數與示範盤算例；係數表與算例都是 `scripts/gen-algorithm-docs.mts` 從程式產生的，`tests/docs-sync.test.ts` 會在文件與程式不一致時失敗。

> 分數是規則的結果，**不是預測**。驗證結果見 [validation.md](validation.md)：在公眾人物的外部測試組上仍是隨機水準。

## 管線

```mermaid
flowchart LR
  C[命盤 iztro] --> P1["① placements<br/>四化落點、疊化、提升"]
  P1 --> P3["③ huaEffects<br/>每個落點一個標準點數"]
  C --> P2["② palaceBase<br/>宮位底盤、本命飛星"]
  P2 --> P4
  P3 --> P4["④ routing<br/>分派到各類別、跨類別轉移"]
  P4 --> P5["⑤ axes<br/>吉凶雙軸 g / x"]
  P4 --> P6["⑥ compose<br/>規則分、總運外溢、十年合成"]
  P6 --> P7["⑦ scale<br/>顯示分 5–98"]
  P5 --> P8
  P7 --> P8["⑧ explain<br/>起伏標籤、分數拆解"]
```

| 階段 | 輸入 → 輸出 | 程式 | 文件 |
|---|---|---|---|
| ① 四化落點 | 命盤、期別、日期 → `Frame`、`Placement[]` | `src/lib/engine/placements.ts` | [placements.md](placements.md) |
| ② 宮位底盤 | 命盤、宮位 → 底盤 `Factor[]` | `src/lib/engine/palaceBase.ts` | [palace-base.md](palace-base.md) |
| ③ 四化力度 | `Placement[]` → `Map<id, HuaEffect>` | `src/lib/engine/huaEffects.ts` | [hua-effects.md](hua-effects.md) |
| ④ 分派 | `Frame`、`HuaEffect` → 各類別 `Factor[]` | `src/lib/engine/routing.ts` | [routing.md](routing.md) |
| ⑤ 吉凶雙軸 | 各類別 `Factor[]` → `{ g, x }`、標籤 | `src/lib/engine/axes.ts` | [axes.md](axes.md) |
| ⑥ 合成 | 因子 → 規則分；年 → 十年；總運外溢 | `src/lib/engine/compose.ts`、`src/lib/fortune.ts` | [compose.md](compose.md) |
| ⑦ 顯示分 | 規則分 → 32–98（60 為平） | `src/lib/engine/scale.ts`、`src/kb/scoreScale.json` | [scale.md](scale.md) |
| ⑧ 說明 | 因子、分數 → 標籤、白話、拆解 | `src/lib/engine/explain.ts` | [explain.md](explain.md) |
| 飽和 | 同族群合計 → 軟上限 | `src/lib/engine/saturate.ts` | [routing.md](routing.md#飽和) |

`scorePeriod()`（`src/lib/engine/index.ts`）執行 ①–⑤；`src/lib/fortune.ts` 只負責組裝畫面要的結果（呼叫 ⑥⑦⑧、白話文字）。

## 共通約定

- **點數**：所有因子都以點數計（化祿 +15 那一種尺度）。`unit`（5 點＝1 單位）只用在吉凶量與起伏標籤。
- **因子 `Factor`**：`label`（畫面與報告共用的名稱）、`value`（點數）、`why`（算法說明）、`src`（來源落點 id，例如 `流年|廉貞|忌`）、`layer`（來源層級）、`base`（底盤）。
- **一條規則一個地方**：同一個四化落點在 ③ 只算一次強度；各類別在 ④ 讀它的「入／照／會／沖」，不再各自重算。
- **一種飽和**：同一族群的合計 S 以 `C·tanh(S/C)` 收斂、各因子等比縮放（見 [routing.md](routing.md#飽和)）。
- **不擬合**：所有係數都是事先寫定的規則；分數尺度只用固定種子的合成命盤凍結（[scale.md](scale.md)）。

## 目前設定

<!-- gen:cfg-top -->
| 鍵 | 值 |
|---|---|
| version | 2 |
| unit | 5 |
| factorCap | 40 |
<!-- /gen:cfg-top -->

## 名詞

| 名詞 | 意思 |
|---|---|
| 運限 | 大限（十年）、流年、流月、流日。 |
| 層級 | 四化的來源天干：生年、大限、流年、流月、流日。本期權重 1，上一層 0.5。 |
| 入／照／會／沖 | 四化落在本宮（入）、化祿在對宮（照）、落在三合宮（會）、化忌在對宮（沖）。 |
| 疊化 | 同一顆星在兩層化同一種四化（疊祿、疊權、疊科、雙忌）；三層都同稱三疊（三祿、三權、三科、三忌）。 |
| 提升 | 流命＝上一層命宮時，上一層落在命宮的四化視同本期（權重 1），取代舊的「流命疊大命」。 |
| 底盤 | 本命星曜、六吉六煞、夾宮、格局與生年四化；每期都在，計入規則分，但不算「被引動」的吉凶量。 |
| 減傷 | 化忌的負面打折：同宮接應、祿忌同見、權忌交戰，三者取最大，不連乘。 |
| 落宮論事 | 運限四化依落在本命哪一宮論事，計入那一宮管的類別（例如落疾厄的忌主要算健康）。 |
| 外溢 | 總運再看別類最強與最弱的一類，往上帶、往下拉，係數對稱。 |
| 吉量 g／凶量 x | 當期被引動的吉、凶合計（單位），每個來源只算一次。兩者都高時標「高承重」或「高波動」。 |
| 規則分 | 各因子點數總和（加外溢）。 |
| 顯示分 | 規則分依「層級 × 類別」的 μ、σ 換成 32–98（最低 32），60 是一般命盤的同一段時間，與八字直覺刻度一致。 |
| 起伏 | 類別旁的標籤，看被引動的吉凶量大小（小／中／大）與方向（偏吉／偏凶／略偏吉／略偏凶／吉凶參半），不是分數。 |

## 其他文件

- [changes-t18.md](changes-t18.md)：第 11 版（T-18／V4 整合版）評分演算法精進：修正底盤雙星／空宮／夾宮偏差、對宮開放權科與空宮借四化、落宮論事忌沖修正、三盤疊宮與跨層連動、單領域大破大立標示。
- [changes-t17.md](changes-t17.md)：第 10 版（T-17）針對年運檢討的修正：助力與風險依分數、家庭納入田宅並標示看哪些宮、操勞標籤、雙軸位置。
- [changes-t16.md](changes-t16.md)：第 9 版整理時合併、移除、改動的每一條規則與原因，以及改過的測試。
- [validation.md](validation.md)：前後回歸、示範盤與外部測試組結果。
- 舊的 `docs/scoring-rules.md` 只剩導向本資料夾的說明。

## 重新產生

```bash
npx tsx scripts/gen-algorithm-docs.mts     # 改寫本資料夾的產生區塊
npx vitest run tests/docs-sync.test.ts     # 檢查文件與程式一致
```
