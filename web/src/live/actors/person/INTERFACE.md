# person 介面規範

> 狀態:穩定    規範依據:actor.ts / actor.css(行號以撰寫當時為準)

## 1. 用途

情境動畫裡的插畫人物(程式畫的 SVG 半身像 + 名字 + 對話泡泡):說一句話時泡泡冒出、逐字出現、嘴巴跟著動,表情依 `mood`。依據 `actor.ts:1-14`。

## 2. 使用概況

統計日 2026-12-17,本機資料庫 389 份腳本,含草稿。

- 用到的腳本 14 份(排除 tech-news 12 份);cast 22 項;步驟 37。
- 動作:say 37(每步都帶 `mood`)。mood 分布:tired 9、happy 9、worried 9、busy 5、calm 5。
- props:name 22(每個 cast 都有)、look 15;look 值:customer 7、boss 6、staff 2、未寫 7;`teacher` 目前沒有腳本在用。
- 同一腳本有 2 個以上 person 的腳本 4 份(`l1/1.0-opening`、`life-tools/T1.1`、`promo/software-tools` 與其 tech-news 版),這時每步要 `on`。
- 目標:bubble 1 次。
- 範例腳本:`actors/person.json`、`claude-code/remote.json`。

## 3. props(登場設定)

| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| name | string | 空字串(不顯示名字) | 否(腳本實際都有寫) | 穩定 | 顯示在人物下方;**同時決定 customer 的衣服顏色與眨眼時間** | `actor.ts:138`、`:148`、`:150`、`:40` |
| look | `boss`\|`staff`\|`teacher`\|`customer` | `customer` | 否 | 穩定(`teacher` 為實驗) | 造型:boss 戴烘焙帽留鬍子、staff 包頭巾綠圍裙、teacher 短髮眼鏡深藍外套、customer 衣服顏色依名字。未知值在 mount 丟錯 | `actor.ts:30`、`:136-137`、`:39-83` |

## 4. 動作(kinds / steps)

| 動作 | 欄位 | 時間 | 前置條件 | 錯誤行為 | 狀態 | 依據 |
|---|---|---|---|---|---|---|
| say | `say` 台詞(必填)、`mood` 表情(calm 預設、tired、worried、happy、busy) | `300 + 逐字時間(9 字/秒)+ 1100` | 同腳本有多個 person(或其他也有 `say` 的演員,如 claude-desktop)時要寫 `on` | 空台詞、`mood` 不在清單丟錯(在 duration 檢查,載入時就發現) | 穩定 | `actor.ts:129-133`、`:31-32`、`:29` |

## 5. 目標(targets)

寫法 `代號:目標`(`actor.ts:181-186`)。

- `window`:人物卡(像 + 名字)。
- `face`:SVG 臉。
- `bubble`:泡泡;**還沒說過話(泡泡 hidden)時回傳 null**。

## 6. 狀態與 init/apply

- 沒有 init、沒有 state(`defineActor` 的 state 型別為 `undefined`,`actor.ts:120`);畫面只看 `frame.events` 中最後一個 `say`(`:154`)。
- 表情只對「那一句」有效:下一句沒寫 `mood` 就回到 `calm`,不會延續(`:156`)。
- 泡泡冒出後留在畫面直到下一句改文字;沒有自己消失的動作(`:174-176` 只在還沒有任何 say 時隱藏)。
- 眨眼:`calm`、`worried` 才眨眼(happy/busy/tired 不眨);時間由 `ms + seed` 決定,seed 來自名字(`:157`、`:150`)。
- 台詞逐字出現、嘴巴每 130ms 開合、頭輕點、tired/busy 時頭輕晃,都是時間函式(`:161-173`)。

## 7. 最小範例

```json
{
  "cast": {
    "a": { "actor": "person", "props": { "name": "甲", "look": "customer" }, "place": "window" },
    "b": { "actor": "person", "props": { "name": "乙", "look": "staff" }, "place": "window" }
  },
  "steps": [
    { "show": "a" },
    { "on": "a", "say": "請問還有位子嗎?", "mood": "worried" },
    { "show": "b" },
    { "on": "b", "say": "有,這邊請。", "mood": "happy" }
  ]
}
```

## 8. 隱性依賴與危險點

1. **`say` 與 claude-desktop 的動作撞名**:同腳本有這些演員時每一步 `say` 必須寫 `on`(`stage.ts:395`)。目前 `claude-code/remote.json`、`life-tools/T*`、`promo/software-tools` 等都有寫;漏寫載入時才報錯。
2. **`name` 影響外觀**:customer 的衣服顏色是 `name` 的雜湊(`actor.ts:36`、`:40`),眨眼相位也是(`:150`);改名會悄悄改變顏色與眨眼時間。`name` 空字串時顏色固定、名字不顯示。
3. **look 的名稱與內含的人物特徵**:`boss`(烘焙帽、鬍子)與 `staff`(頭巾、圍裙)是特定行業的造型,不是中性角色;`teacher` 的註解寫了特定人名(「老師 Lena」,`actor.ts:7`)。檢查清單(總綱第 7 節)第 1 項:程式內有課程人物字串(註解),也沒有腳本在用 `teacher`;`boss`/`staff` 的圍裙顏色、帽子是造型而非課程資訊,但看起來偏烘焙店。建議由使用者決定是否改成中性名稱(例如 `apron`)或保留。
4. **mood 驗證放在 duration**:`say` 的錯誤在載入時由 `duration` 丟出(`actor.ts:129-133`),與一般 `apply` 丟錯同時機;但 `look` 錯誤是在 mount 才丟(`:136`),不是 init/apply(待確認:載入時是否就會 mount 而發現)。
5. **台詞長度沒有上限**:時間隨字數加長(9 字/秒,`:31`、`:132`),泡泡寬度與換行靠 CSS;腳本最長 26 字,更長是否破版待確認。
6. **`bubble` 目標在第一句之前是 null**(`actor.ts:184`):鏡頭或 callout 指向它要放在第一句 `say` 之後。
7. **沒有 `hide` 後的自己消失**:泡泡留著,人物退場由舞台 `hide` 處理。
8. **人物沒有 `init`**,不能在 `hide`/`show` 之間保留說過的話(重新 `show` 後只看目前事件)(待確認 `show` 後 events 是否保留)。
9. **名稱不含課程編號**:通過。

## 9. 異動紀錄

無(2026-12-17 首次撰寫規範,未改程式)。

## 機器可讀規範(給 check-script-interface.mjs)

```interface-spec
{
  "actor": "person",
  "status": "stable",
  "props": { "name": "stable", "look": "stable" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": {
    "say": { "status": "stable", "fields": ["mood"] }
  },
  "targets": ["window", "face", "bubble"],
  "targetsOpen": false
}
```
