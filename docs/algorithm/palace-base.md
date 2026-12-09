# ② 宮位底盤（palaceBase）

程式：`src/lib/engine/palaceBase.ts`（`palaceBaseItems`、`palaceBase`、`natalFeixing`、`shengNianJiPoints`）

底盤是「這一宮本來長什麼樣子」：每期都在，計入規則分，但標 `base`，不算進 ⑤ 吉凶量與 ⑧ 起伏。

## 公式

一個運限宮位 i 的底盤：

```
底盤(i) = items(i) × 1 + items(對宮) × ring.對宮 + Σ items(三合宮) × ring.三合
        + 生年四化（入本宮）+ 雙祿會照 + 命宮格局 + 本命飛星（軟飽和 saturation.feixing）
items(p) = Σ 主星 majorPts × major[廟陷] + 六吉 lucky + 祿存 luCun + 六煞 sha × 減免 + 夾宮
空宮：借對宮主星 × emptyBorrow
```

煞星條件制化與加重（不採一律重扣）：
- **加重條件**：羊陀與火鈴同宮且無六吉調和（火金相剋，`huoJinClashAmp`）；鈴星遇七殺／破軍（`lingShaPoAmp`）；同宮甲級主星全落陷／不且無吉星或紫府祿存制煞（`majorXianAmp`）。
- **減免條件**（未觸發火金相剋／鈴遇殺破時，取符合項中最小係數）：煞星入廟旺（`miaoWang`）、同宮有紫微／天府／祿存（`strong`）、同宮甲級主星廟旺制煞（`majorMiao`）、同宮六吉星調和（`lucky`）、兩項以上並見（`both`）、殺破狼廟旺會吉化煞為用（`shaPoLang`）、地空／地劫落命／官／福宮且有制化偏創意突破（`kongJieCreative`）、火貪／鈴貪格（`huoTan`）。

## 係數

主星廟陷：

<!-- gen:cfg-base-major -->
| 廟陷 | 值 |
|---|---|
| 廟 | 1.2 |
| 旺 | 1 |
| 得 | 0.8 |
| 利 | 0.6 |
| 平 | 0.5 |
| 不 | 0.3 |
| 陷 | 0.1 |
<!-- /gen:cfg-base-major -->

<!-- gen:cfg-base-misc -->
| 鍵 | 值 |
|---|---|
| majorPts | 10 |
| majorNeutral | 6.5 |
| doubleMiaoBonus | 1.5 |
| emptyBorrow | 0.8 |
| scopeW | {"decade":0.9,"year":0.7,"month":0.4,"day":0.25} |
| lucky | 5 |
| luCun | 8 |
| sha | -8 |
| huoTan | 12 |
| shuangLu | 8 |
<!-- /gen:cfg-base-misc -->

煞星減免：

<!-- gen:cfg-base-relief -->
| 鍵 | 值 |
|---|---|
| miaoWang | 0.4 |
| strong | 0.5 |
| both | 0.3 |
| huoTan | 0.3 |
| majorMiao | 0.55 |
| lucky | 0.6 |
| shaPoLang | 0.45 |
| kongJieCreative | 0.55 |
| majorXianAmp | 1.2 |
| huoJinClashAmp | 1.25 |
| lingShaPoAmp | 1.15 |
<!-- /gen:cfg-base-relief -->

夾宮：

<!-- gen:cfg-base-jia -->
| 夾 | 值 |
|---|---|
| 日月夾 | 8 |
| 左右夾 | 8 |
| 昌曲夾 | 5 |
| 魁鉞夾 | 5 |
| 雙祿夾 | 8 |
| 科權祿夾 | 6 |
| 羊陀夾 | -12 |
| 火鈴夾 | -10 |
| 空劫夾 | -10 |
<!-- /gen:cfg-base-jia -->

對宮、三合：

<!-- gen:cfg-base-ring -->
| 位置 | 值 |
|---|---|
| 對宮 | 0.5 |
| 三合 | 0.3 |
<!-- /gen:cfg-base-ring -->

生年四化（底盤）。單獨的生年化忌是常駐的執念，依星性嚴重度 `base × severity`，夾在 `min`–`max`：

<!-- gen:cfg-base-birth -->
| 生年四化 | 值 |
|---|---|
| 祿 | 7.5 |
| 權 | 6 |
| 科 | 4 |

| 生年忌 | 值 |
|---|---|
| min | 3 |
| max | 5 |
| base | 5 |
<!-- /gen:cfg-base-birth -->

命宮格局（只在總運的命宮讀；天乙拱命＝天魁、天鉞同會三方四正，兩顆左右相夾時改計「魁鉞夾」，不重複；三方火貪＝貪狼廟旺且三方四正會照火鈴、不同宮時另計；權祿巡逢＝生年化祿與生年化權同會命宮三方四正）：

<!-- gen:cfg-base-patterns -->
| 格局 | 值 |
|---|---|
| 紫府朝垣 | 8 |
| 府相朝垣 | 6 |
| 日月並明 | 8 |
| 機月同梁格 | 4 |
| 殺破狼格 | 0 |
| 天乙拱命 | 4 |
| 三方火貪 | 5 |
| 權祿巡逢 | 6 |
<!-- /gen:cfg-base-patterns -->

## 本命飛星（飛星、欽天、河洛）

離心自化↓、向心自化↑、命宮宮干飛化、各宮宮干飛入命宮、祿祿／忌忌交流、來因宮、祿隨忌走。每宮合計以 `saturation.feixing` 軟飽和。運限才有的部分（運限四化入來因宮、本期各宮宮干飛入本期命宮）在 ④ 的 `movingFeixing`；河洛疊宮在 ④ 的 `dieGong`。

<!-- gen:cfg-feixing -->
| 飛星規則 | 祿 | 權 | 科 | 忌 | luIn | jiIn | jiChong | luLu | jiJi | base | movLu | movJi | into | out | 忌沖 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| selfOut | -2 | -1.5 | -1 | -4 | — | — | — | — | — | — | — | — | — | — | — |
| selfIn | 3 | 2 | 1.5 | -2 | — | — | — | — | — | — | — | — | — | — | — |
| mingFly | — | — | — | — | 3 | -2 | -4 | — | — | — | — | — | — | — | — |
| toMing | — | — | — | — | 2 | -2 | -3 | — | — | — | — | — | — | — | — |
| exchange | — | — | — | — | — | — | — | 2 | -2 | — | — | — | — | — | — |
| laiyin | — | — | — | — | — | — | — | — | — | 3 | 2 | -2 | — | — | — |
| luSuiJi | — | — | — | — | — | — | — | — | — | — | — | — | 3 | -2 | — |
| flowPalaceToMing | — | — | — | — | 1.5 | -1.5 | -1.5 | — | — | — | — | — | — | — | — |
| dieGong | 3 | 2 | 1.5 | -3 | — | — | — | — | — | — | — | — | — | — | -2 |
<!-- /gen:cfg-feixing -->

## 示範盤：2026 總運的底盤（已乘類別宮位權重）

<!-- gen:ex-base -->
| 點數 | 底盤因子（總運，已乘宮位權重） |
|---|---|
| +12.3 | 紫府朝垣（3個吉格疊加 ×2.2） |
| +9.2 | 科權祿夾(運限)（3個吉格疊加 ×2.2） |
| +9.2 | 府相朝垣（3個吉格疊加 ×2.2） |
| +4.4 | 生年武曲化權（底盤） |
| +3.5 | 武曲旺、天府旺（底盤） |
| −2.7 | 原局子女武曲自化忌（離心） |
| −2.1 | 羊陀夾（底盤） |
| −1.8 | 火鈴夾（底盤） |
| +1.4 | 祿存（底盤） |
| +1.2 | 對宮田宅底盤（×0.5） |
| +1.2 | 三合僕役底盤（×0.3） |
| +0.7 | 三合父母底盤（×0.3） |
| +38.1 | 小計（17 項） |
<!-- /gen:ex-base -->
