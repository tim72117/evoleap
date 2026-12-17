# chat 介面規範

> 狀態:穩定    規範依據:actor.ts / actor.css(行號以撰寫當時為準)

## 1. 用途

通用的手機聊天畫面(不仿任何品牌),用來演出對方傳來的訊息(靠左、帶頭像與名字)與自己的回覆(靠右、綠泡泡)。依據 `actor.ts:1-13`。

## 2. 使用概況

統計日 2026-12-17,本機資料庫 389 份腳本,含草稿。

- 用到的腳本 11 份(排除 tech-news 10 份);cast 11 項;步驟 28。
- 動作:receive 22、reply 6。receive 的 `from` 22 次(每次都有)。
- props:title 11、look 1(`card`)。
- 目標:msg:last 4、msg:1 2、msg:2 2、msg:3 1。
- 有些是以 `env-tabs` 的 `view: "chat"` 分頁嵌入使用,這時 props 來自分頁(`title`),動作寫在 env-tabs 的步驟(帶 `env`),見 `env-tabs/actor.ts:4`、`:141`;本統計只算頂層 cast 的 chat。
- 範例腳本:`actors/chat.json`、`launch/0.1.json`(card)、`demo/interactive-bakery.json`。

## 3. props(登場設定)

| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| title | string | `聊天` | 否 | 穩定 | 聊天室名稱(標題列) | `actor.ts:82` |
| look | `"card"` | 無 | 否 | 實驗 | 網頁大小呈現:手機外框放大鋪滿、字維持網頁大小、有狀態列與輸入列(輸入列只是畫面,不能打字)。其他值在 mount 丟錯。只有 1 份腳本在用 | `actor.ts:73-75`、`:78-81`;`actor.css:42-` |

## 4. 動作(kinds / steps)

| 動作 | 欄位 | 時間 | 前置條件 | 錯誤行為 | 狀態 | 依據 |
|---|---|---|---|---|---|---|
| receive | `receive` 訊息文字(必填)、`from` 傳的人(必填) | 650(輸入中)+ 420(彈出)+ 900 = 1970ms,固定,不隨字數變 | 無 | 缺文字或缺 `from` 在載入時丟錯 | 穩定 | `actor.ts:58-62`、`:67-69`、`:37-38` |
| reply | `reply` 訊息文字(必填) | 420 + 900 = 1320ms | 無 | 缺文字丟錯 | 穩定 | `actor.ts:63-64`、`:68` |

`reply` 沒有 `from`(自己傳的,靠右)。

## 5. 目標(targets)

寫法 `代號:目標`(`actor.ts:112-119`)。

- `window`:整支手機。
- `msg:N`:第 N 則訊息的泡泡(1 起算);`msg:last` 最後一則。N 超過則數或 0 回傳 null(`:117-118`)。

## 6. 狀態與 init/apply

- state = `{ msgs: [{text, from}] }`,`init` 為空陣列(`actor.ts:53-55`);`apply` 只是把訊息接在後面,對方的 `from` 為字串,自己的是 `null`(`:57-65`)。
- 沒有 temp。畫面是時間的純函式:正在進行的 receive 前 650ms 顯示「輸入中…」(點點依時間變),之後彈出泡泡(`:101-109`)。
- `hide` 時畫面用 `view.prev` 的訊息(`:99`)。
- 頭像字取 `from` 的最後一個字,顏色由名字決定(`:41-42`),所以同一個人的名字寫法要一致(「客人甲」「甲」會是兩個人,頭像字相同但顏色不同)。

## 7. 最小範例

```json
{
  "cast": { "msg": { "actor": "chat", "props": { "title": "甲" }, "place": "window" } },
  "steps": [
    { "show": "msg" },
    { "receive": "明天可以拿嗎?", "from": "甲" },
    { "reply": "可以,幫您留一份。" }
  ]
}
```

## 8. 隱性依賴與危險點

1. **固定中文字串**:「聊天」(預設標題)、「輸入中」、輸入列的「訊息」(`actor.ts:82`、`:89`、`:108`、`:80`)寫死在程式裡,沒有 props 可換語言(總綱第 7 節「固定標籤要能換」未達成)。
2. **`from` 必填但名字決定外觀**:顏色用名字雜湊(`actor.ts:42`);頭像字是最後一個字(`:41`)。沒有「用 props 指定頭像」的方式。
3. **`reply` 的 `from` 悄悄忽略**:`reply` 即使帶 `from` 也不看(`:63-64`);自己永遠靠右。腳本統計沒有這種寫法。
4. **duration 與文字長度無關**:`receive` 固定 1970ms,長訊息也一樣(`:67-69`)。
5. **`msg:N` 以畫面上的列數為準**:`hide` 與 `show` 之間顯示的是 `prev` 的訊息,目標是依 DOM 當下的列(`:116`);在 `hide` 中指向 `msg:last` 與狀態不一定一致(待確認)。
6. **`look: "card"` 時輸入列只是畫面**(`actor.ts:76-80`);非 card 沒有輸入列、狀態列與橫條。
7. **經 env-tabs 嵌入時**:`env-tabs` 呼叫 `chat.init`/`duration` 時用 `strip(step)`(`env-tabs/actor.ts:106`、`:141`),步驟要寫 `env`;`look` 由 env-tabs 決定,不由腳本控制(待確認)。
8. **課程資訊檢查**(總綱第 7 節):程式與 CSS 沒有課程、人名、品牌字串,沒有 cast 代號分支;名稱不含課程編號;訊息文字全由腳本傳入;預設是通用空狀態。通過(只有第 1 點的固定標籤)。腳本中的「小森烘焙」等是腳本內容,不是演員內含。
9. **`hotspots`**:互動模式下 `window` 提供「回覆訊息」輸入,送出的步驟是 `{reply: 文字}`(`actor.ts:49-51`)。

## 9. 異動紀錄

無(2026-12-17 首次撰寫規範,未改程式)。

## 機器可讀規範(給 check-script-interface.mjs)

```interface-spec
{
  "actor": "chat",
  "status": "stable",
  "props": { "title": "stable", "look": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": {
    "receive": { "status": "stable", "fields": ["from"] },
    "reply": { "status": "stable", "fields": [] }
  },
  "targets": ["window", "msg:*"],
  "targetsOpen": false
}
```
