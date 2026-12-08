# ④ 分派到各類別（routing）

程式：`src/lib/engine/routing.ts`（`routeDomains`、`framePalace`、`movingFeixing`、`dieGong`、`isShaFactor`、`jiFactors`）

每個類別讀一組運限宮位，乘上宮位權重：

<!-- gen:cfg-cats -->
| 類別 | 值 |
|---|---|
| 總運 | 命宮 ×1、福德 ×0.25 |
| 工作 | 官祿 ×1、命宮 ×0.3 |
| 財運 | 財帛 ×1、田宅 ×0.4 |
| 愛情 | 夫妻 ×1、福德 ×0.3 |
| 健康 | 疾厄 ×1、命宮 ×0.3 |
| 家庭 | 父母 ×1、子女 ×1、兄弟 ×0.5、田宅 ×0.5 |
| 人際 | 僕役 ×1、兄弟 ×0.5 |
| 出行 | 遷移 ×1 |
| 父母 | 父母 ×1 |
| 子女 | 子女 ×1 |
<!-- /gen:cfg-cats -->

## A. 運限宮位（framePalace）

對類別的每個運限宮位 i（宮位權重 w）：

```
因子 = Σ_落點 讀法(落點, i) + 流曜(i) + 底盤(i) + 運限飛星(i)，全部 × w
祿權科讀法：入 pts × relation.入；化祿在對宮 pts × relation.照；在三合宮 pts × relation.會
化忌讀法：入 (palace.in × mult + 投入 palace.eff × (2 − clamp(mult, effBand))) ；沖 palace.chong × mult；會 min(0, palace.in × hui × mult)
          負面部分 × (1 − relief) × amp × stack，整條 × lw × toPoints
生年忌：改用 ② 的常駐點數（會 × hui）
```

化忌在每個宮位各有入、投入、沖係數（化忌落官祿、財帛、田宅可能有「投入／收藏」的加分；沖才是破耗的主要來源）：

<!-- gen:cfg-ji-palace -->
| 宮位 | in | eff | chong |
|---|---|---|---|
| 命宮 | -1.6 | 0.2 | -1.8 |
| 兄弟 | -1.2 | 0.2 | -1.2 |
| 夫妻 | -1.6 | 0.2 | -2.2 |
| 子女 | -1.2 | 0.2 | -1.4 |
| 財帛 | -0.9 | 0.7 | -2.6 |
| 疾厄 | -2 | 0.1 | -2 |
| 遷移 | -1.4 | 0.2 | -2.4 |
| 僕役 | -1.4 | 0.2 | -1.6 |
| 官祿 | -1 | 0.55 | -2.6 |
| 田宅 | -0.8 | 0.7 | -2 |
| 福德 | -1.4 | 0.3 | -1.8 |
| 父母 | -1.2 | 0.2 | -1.6 |
<!-- /gen:cfg-ji-palace -->

流曜（× 本期權重 × unit）；其中運羊／運陀／流羊／流陀依落宮條件調整：若**無化忌（非忌煞交沖）**且落宮見制化，強制化（見祿權且有廟旺主星或六吉／紫府祿存）乘 `羊陀制化強`、弱制化乘 `羊陀制化弱`；若逢忌煞交沖又見火鈴無吉（火金相剋）則乘 `羊陀火金剋` 加重：

<!-- gen:cfg-flow -->
| 流曜 | 值 |
|---|---|
| 羊陀 | -1.5 |
| 羊陀制化強 | 0.4 |
| 羊陀制化弱 | 0.65 |
| 羊陀火金剋 | 1.15 |
| 祿 | 1.5 |
| 魁鉞 | 1 |
| 昌曲 | 0.6 |
| 馬 | {"own":1,"other":0.3} |
| 鸞喜 | {"own":1,"other":0.3} |
<!-- /gen:cfg-flow -->

運限飛星 `movingFeixing`：運限四化入或沖來因宮、祿隨忌走、本期各宮宮干飛入本期命宮。運限化忌入或沖來因宮時，套用那顆忌在 ③ 的同一個減傷（權忌交戰的忌標「（權忌交戰）」）。

## B. 跨類別轉移（同一族群，軟上限 `saturation.route`）

1. **落宮論事**：運限（非生年）四化依落在本命哪一宮論事，× `route.w` 計入那一宮管的類別（化忌沖對宮再 × `route.chong`）；運限框架已經讀到的同一宮不重算。
   - **六親**（原本的獨立模組併入這裡）：化忌入或沖本命夫妻、父母、子女、兄弟宮，同宮或對宮又有羊陀火鈴空劫（含流羊陀）時，加重 `1 + lqZw × min(shaCap, shaEach × 煞數)`；沒有化忌但流羊陀沖入時，另計 `flowYangTuo × 宮位權重`。
2. **權忌交戰的摩擦**：那顆忌未減傷的點數 × `quanJi.toWork` 計工作、× `quanJi.toPeople` 計人際。
3. **煞坐流命**：流年命宮的煞星依有無制化與化忌分流——無制化或逢忌煞交沖時，總運計 `shaMing.total`（0.6）、其餘 `shaMing.toHealth`（0.4）移到健康；有制化且無化忌時，總運改計 `shaMing.relievedTotal`（0.8）、其餘 `shaMing.relievedToHealth`（0.2）移到健康。

<!-- gen:cfg-route -->
| 鍵 | 值 |
|---|---|
| w | 0.35 |
| threePlate.yearDecade | 0.45 |
| threePlate.monthYear | 0.35 |
| threePlate.monthDecade | 0.25 |
| threePlate.flowShaW | 0.5 |
| palaces.工作 | 官祿 ×1、命宮 ×0.3 |
| palaces.財運 | 財帛 ×1、田宅 ×0.6 |
| palaces.愛情 | 夫妻 ×1 |
| palaces.健康 | 疾厄 ×1 |
| palaces.家庭 | 田宅 ×0.5、父母 ×1、子女 ×1、兄弟 ×0.5 |
| palaces.人際 | 僕役 ×1、兄弟 ×0.5 |
| palaces.出行 | 遷移 ×1 |
| palaces.父母 | 父母 ×1 |
| palaces.子女 | 子女 ×1 |
<!-- /gen:cfg-route -->

<!-- gen:cfg-kin -->
| 鍵 | 值 |
|---|---|
| palaces | 夫妻、父母、子女、兄弟 |
| shaEach | 0.25 |
| shaCap | 0.75 |
| flowYangTuo | -2 |
<!-- /gen:cfg-kin -->

<!-- gen:cfg-misc-route -->
| 鍵 | 值 |
|---|---|
| theme.bodyW | 0.25 |
| quanJi.minQuanStack | 2 |
| quanJi.toWork | 0.3 |
| quanJi.toPeople | 0.5 |
| shaMing.total | 0.6 |
| shaMing.toHealth | 0.4 |
| shaMing.relievedTotal | 0.8 |
| shaMing.relievedToHealth | 0.2 |
<!-- /gen:cfg-misc-route -->

## C. 總運專屬

- **河洛疊宮 `dieGong`**：本期宮干四化落在上一層命宮（或忌沖它），用 `feixing.dieGong` 的點數；化忌同樣套 ③ 的減傷。流命＝上一層命宮時不計（那時已經由 ① 的提升處理）。合計以 `saturation.dieGong` 飽和。
- **十年身宮主題**：大限命宮正是身宮時，大限命宮四化合計 × `theme.bodyW`，以 `saturation.theme` 飽和。

## 飽和

唯一的飽和機制（`src/lib/engine/saturate.ts`）：

```
S' = C · tanh(S / C)，各因子等比縮放 k = S'/S
```

S＝C/4 時只縮約 2%，大量平滑趨近 ±C。取代舊版各規則各自的硬上限（±10、±12、±8、±6、±4…）。

<!-- gen:cfg-saturation -->
| 族群 | 值 |
|---|---|
| feixing | 10 |
| dieGong | 10 |
| route | 16 |
| theme | 6 |
<!-- /gen:cfg-saturation -->

## 示範盤：2026 總運的因子（依來源分組）

<!-- gen:ex-routing -->
**流年四化與流曜（本期）**：小計 −4.6

| 點數 | 因子 |
|---|---|
| −4.5 | 流羊入流命宮（煞坐流命 ×0.6） |
| +3.0 | 流曲入流命宮 |
| −2.5 | 流年廉貞化忌會流命宮 |
| −2.4 | 流年廉貞化忌沖流福德 |
| +0.8 | 流昌入流福德 |
| +0.7 | 流年文昌化科會流福德 |
| +0.4 | 其餘 1 項 |

**大限四化（上一層運限）**：小計 −6.6

| 點數 | 因子 |
|---|---|
| −9.8 | 大限武曲化忌入流命宮 |
| +2.9 | 大限紫微化權會流命宮 |
| +0.3 | 運馬入流福德 |

**底盤（本命星曜、格局，每期都在）**：小計 +13.3

| 點數 | 因子 |
|---|---|
| +5.6 | 紫府朝垣 |
| +4.2 | 生年武曲化權（底盤） |
| +3.5 | 武曲旺、天府旺（底盤） |
| −2.7 | 原局子女武曲自化忌（離心） |
| −2.1 | 羊陀夾（底盤） |
| −1.8 | 火鈴夾（底盤） |
| +6.5 | 其餘 9 項 |
<!-- /gen:ex-routing -->
