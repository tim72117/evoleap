# fc1-terminal 介面規範

> 狀態:穩定    規範依據:`actor.ts` / `commands.ts` / `picker.ts`

## 1. 用途

通用的終端機視窗(不仿任何品牌):演「自己在終端機打指令、看輸出」。可獨立當演員,也當 env-tabs 的終端機分頁。
畫面與指令內容全由腳本決定。

## 2. props

| 欄位 | 型別 | 預設 | 狀態 | 語意 |
|---|---|---|---|---|
| `os` | `mac`/`win` | `mac` | 穩定 | 提示字元樣式;其他值 init 丟錯 |
| `cwd` | string | `~` | 穩定 | 起始資料夾 |
| `user` | string | `you` | 穩定 | 使用者名稱 |
| `title` | string | 依 os | 穩定 | 視窗標題 |
| `embed` | boolean | `false` | 穩定 | 不畫視窗外框與標題列 |
| `look` | `card` | 無 | 穩定 | 圓角卡片、底部指令列;其他值 init 丟錯 |
| `commands` | `{ steps, when? }[]` | 無 | 實驗 | 學員可挑的指令列,見第 3 節。沒寫就沒有指令列,演員沒有 `press`、`hear` |

## 3. 指令列(`commands`,opt-in)

```json
"term": {
  "actor": "fc1-terminal",
  "props": {
    "look": "card",
    "commands": [
      { "when": { "web:stage": "login" },
        "steps": [ { "type": "gcloud auth login", "out": "…" }, { "on": "map", "click": "[data-bw-signal=\"auth\"]", "afterPrev": true } ] }
    ]
  },
  "listens": "map"
}
```

- `steps`:學員挑了這個指令要演的步驟。沒寫 `on` 的是終端機自己的(本演員的動作或 `layout`);寫 `on` 的原樣交給舞台,由那位演員演。
  至少要有一步自己的 `type`,指令列顯示的就是它。自己的 `type` 自動整行貼上(`paste`)。
- `map` 是 browser 時要寫 `props.stageCues: true` 才會回報 `web:stage`。
- `when`:選填。用 `cast.<代號>.listens` 收到的訊號比對,每一項相等才出現;沒寫一直出現。
  **寫了 `when` 但沒寫 `listens`,或來源演員不發這個訊號,指令列永遠不出現(不報錯)。** 多個來源的同名訊號,後收到的來源蓋前面的。
- 按鈕名稱 `ft:run:<第幾項,0 起算>`。學員挑了指令後自動送出,指令列收起;訊號變化或畫面倒轉(紀錄變短)後再出現。
- 腳本在播時,終端機自己打字期間指令列讓開,挑到一半的狀態收掉。
- 型別與內容錯誤在載入時丟錯(`checkCommands`);別的演員的步驟要到按下去才驗證。

限制:

- 各演員的步驟預設**同時**開始演;要等指令跑完,別的演員那一步寫 `"afterPrev": true`(`../../FLAT-STAGE-DESIGN.md` 7.10)。
- 互動課的靜態演員層:本演員沒有宣告 `selfPress`;寫了 `props.commands` 時要列在 `stage.operable`(同時 focus 或 operable 裡有宣告 `selfPress` 的演員,靜態層才收點擊),指令列的按鈕才會交給本演員(`studio/interactive/pressHands.ts`)。

## 4. 動作

| 動作 | 欄位 | 語意 |
|---|---|---|
| `type` | `out`、`tone`(`err`/`ok`/`dim`)、`cps`、`paste` | 打指令、按 Enter、逐行印輸出;`cd` 會換資料夾 |
| `print` | `tone` | 直接印輸出 |
| `secret` | 無 | 要輸入密碼的提示(畫面不顯示) |
| `clear` | 無 | 清畫面 |
| `restart` | 無 | 重開終端機 |

## 5. 目標

`window`、`screen`、`prompt`、`cmd:N`、`out:N`(1 起算)、`cmd:last`、`out:last`。

## 機器可讀規範(給 check-script-interface.mjs)

```interface-spec
{
  "actor": "fc1-terminal",
  "status": "stable",
  "props": { "os": "stable", "cwd": "stable", "user": "stable", "title": "stable", "embed": "stable", "look": "stable", "commands": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": {
    "type": { "status": "stable", "fields": ["out", "tone", "cps", "paste"] },
    "print": { "status": "stable", "fields": ["tone"] },
    "secret": { "status": "stable", "fields": [] },
    "clear": { "status": "experimental", "fields": [] },
    "restart": { "status": "experimental", "fields": [] }
  },
  "targets": ["window", "screen", "prompt", "cmd:*", "out:*"],
  "targetsOpen": false
}
```
