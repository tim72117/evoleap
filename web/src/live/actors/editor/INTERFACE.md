# editor 介面規範

> 狀態:實驗(2026-12-17 新增規範與 `look: "vscode"`、`write`)    規範依據:`actor.ts`、`actor.css`、`actor.test.ts`

## 1. 用途

通用程式碼編輯器:檔案分頁、行號、程式碼區,依副檔名上色(html、css、js)。演出「自己一行一行寫程式」(`type`、`paste`、`write` 手打)與「AI 補全」(`suggest`、`accept`)。兩種外觀:原本的深色視窗(舞台用),和 `look: "vscode"`(VS Code 風格的小面板,給 ai-float 的獨立工具用,見 `../ai-float/INTERFACE.md` 的 `tools[].actor`)。程式與課程內容全由腳本 props 傳入,演員不含課程字串(「打開一個檔案開始寫程式」是預設提示字,可用 `empty` 換掉)。

## 2. 使用概況

2026-12-17 本機資料庫:舞台上直接當演員的老用法是 `open`、`type`、`paste`、`suggest`、`accept`(L2 4.1、`web/0.2.json` 等);`look: "vscode"` 與 `write` 只有 `l0/0.intro.json`(software 1.1)的 ai-float 工具用。

## 3. props(登場設定)

| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 |
|---|---|---|---|---|---|
| `project` | string | `bakery` | 否 | 穩定 | 專案資料夾名(舊外觀的標題列與檔案清單);`look: vscode` 不畫 |
| `files` | `{ 檔名: 內容 }` | `{}` | 否 | 穩定 | 一開始就有的檔案,依序開成分頁,最後一個是目前的檔案 |
| `look` | `"vscode"` | 舊外觀 | 否 | 實驗 | VS Code 風格:左側活動列、檔案分頁、行號、程式碼區、底下藍色狀態列;字級跟著外面給的(浮動面板 16px;窄畫面 12px) |
| `theme` | `"dark"｜"light"` | `dark` | 否 | 實驗 | 只對 `look: vscode` |
| `draft` | `{ file, lines[], hand? }` | 無 | 否 | 實驗 | `write` 要打的程式;`file` 是檔名(一開始就開著、空白)、`lines` 每一行、`hand` 同 then-now 的 `write.hand`(`missed`、`wrong`、`breaks`;沒寫就是一路打完)。缺 `file` 或 `lines` → init 丟錯 |
| `status` | `{ left?, right? }` | 不畫狀態列 | 否 | 實驗 | `look: vscode` 的狀態列字句,`{lines}`(目前行數)、`{ln}`(游標行)、`{col}`(游標欄)會填入,由腳本決定要寫什麼(「寫了 {lines} 行」之類) |
| `plays` | `{ 名稱: { lead?, scale?, events[] } }` | `{}` | 否 | 實驗 | 命名的示範,動作 `play` 演。事件 `{ at, ms?, mouse?, text?, saved?, opened?, mark? }`:`at`(play 自己的時間)那一刻把檔案換成 `text`(字串,或 `{ draft: true, omit?: "行內容的一部分" }` = draft 全部或略過某行)、存檔/打開狀態、標出一行(`mark`,行內容的一部分,`null` 取消);`mouse`(`code`｜`save`｜`open`)是 `[at, at+ms)` 滑鼠移過去、70% 處按下。實際時間 = `lead` + `scale` × play 時間 |
| `terminal` | `{ title?, button?: { label, press }, runs: { 名稱: TestRun } }` | 無 | 否 | 實驗 | `look: vscode`:底部終端機。`runs` 的格式同 then-now 的 `TestRun`(how、items、summary、each、stopOnFail、fix),動作 `run` 演一遍(失敗後有 fix 會停一下、改程式、重跑);`button` 是還沒跑時的「▶ 執行」按鈕,只在互動頁出現,按下去等於按 `press` 這個名稱(ai-float 會轉給基底) |
| `buttons` | `{ save?, open? }`(各 `{ label, done }`) | 無 | 否 | 實驗 | `look: vscode`:分頁列右邊的「存檔」「打開」兩顆示意按鈕,`saved`/`opened` 為真時顯示 `done` 字(例如「已存檔」「重新整理」),給 `play` 的滑鼠點;沒寫就不畫 |
| `empty` | string | 打開一個檔案開始寫程式 | 否 | 實驗 | 還沒打開檔案時的提示字 |

## 4. 動作(kinds / steps)

| 動作 | 欄位 | 時間(ms) | 前置條件 | 錯誤行為 | 狀態 |
|---|---|---|---|---|---|
| `open` | 檔名 | 500 | 無 | 空字串 → 丟錯 | 穩定 |
| `type` | 文字 | 250 + 逐字(28 字/秒)+ 500 | 已打開檔案 | 丟錯 | 穩定 |
| `paste` | 文字 | 600 | 已打開檔案 | 丟錯 | 穩定 |
| `suggest` | 文字 | 700 | 已打開檔案 | 丟錯 | 穩定 |
| `accept` | `true` | 500 | 有建議 | 沒有建議 → 丟錯 | 穩定 |
| `run` | props.terminal.runs 的名稱 | 測試長度(each × 項數,有 fix 再加)+ 400 | 名稱在 `terminal.runs` | 沒有該名稱 → 丟錯 | 實驗 |
| `play` | props.plays 的名稱 | 有 `ms` 用 `ms`,否則 `lead` + `scale` × 最後事件結束 + 1 | 已打開檔案、名稱在 `plays` | 沒有該名稱 → 丟錯(列出有哪些) | 實驗 |
| `write` | `true`;`cps`、`pause`、`lead`、`tail` | `lead`(預設 250)+ 手打(`handMs`:`cps` 預設 92 字/秒、`pause` 段落停頓預設 600)+ `tail`(預設 500) | props 有 `draft` | 沒有 `draft` → 丟錯;打完再 write 不動 | 實驗 |

`write` 的畫面是進度的純函式(共用 `../then-now/handEdit.ts` 的 `handFrame`):一段一段打、段落間停一下、漏掉的行之後用滑鼠點回去補、寫錯的行刪掉重打。跟著 ai-float 的基底動作 `sync` 時,畫面的進度來自基底那一步,所以 `lead`、`tail` 要和基底那一步的前後停留一致(then-now 的 handwrite 是 240、1440,`cps`、`pause` 也要一樣)。

## 5. 目標(targets)

`window`、`code`、`caret`(游標那一行)、`ghost`、`status`(只有 `look: vscode`)、`tab:<檔名>`。

## 6. 狀態與 init/apply

`{ files, tabs, active, ghost, draft, written }`;`draft` 是 props 的拷貝(apply 拿不到 props),`written` 是 `write` 打完了沒。`apply` 是純函式。

## 7. 最小範例

```json
{
  "cast": { "e": { "actor": "editor", "props": { "look": "vscode", "draft": { "file": "index.html", "lines": ["<h1>hi</h1>", "<p>yo</p>"] }, "status": { "left": "{lines} 行" } } } },
  "steps": [{ "write": true }]
}
```

## 8. 隱性依賴與危險點

1. 上色只有極簡規則(html、css、js),其他副檔名不上色。
2. `write` 的 `cps`、`pause`、`lead`、`tail` 沒對上基底那一步時,手打會提早打完或拖到最後(不報錯)。
3. 程式碼區沒有橫向捲動,過長的行被切掉(窄畫面更明顯)。
4. 依賴 `../then-now/handEdit.ts` 與 `../then-now/content.ts` 的 `HandProps` 型別。
5. 舊外觀字級固定 24px(舞台用);`look: vscode` 才跟著外面。

## 9. 異動紀錄

| 日期 | 說明 |
|---|---|
| 2026-12-17 | 新增 `plays`、`buttons` 與動作 `play`(貼上整份程式、存檔、打開、標出一行,滑鼠依時間點按;給 software 1.1「後來」段用) |
| 2026-12-17 | 新增本規範;新增 `look: "vscode"`、`theme`、`draft`、`status`、`empty` 與動作 `write`、目標 `status`;舊用法不變 |

## 機器可讀規範(給 check-script-interface.mjs)

```interface-spec
{
  "actor": "editor",
  "status": "experimental",
  "props": {
    "project": "stable",
    "files": "stable",
    "look": "experimental",
    "theme": "experimental",
    "draft": "experimental",
    "status": "experimental",
    "empty": "experimental",
    "plays": "experimental",
    "terminal": "experimental",
    "buttons": "experimental"
  },
  "propsOpen": false,
  "stepFields": ["cps", "pause", "lead", "tail"],
  "kinds": {
    "open": { "status": "stable", "fields": [] },
    "type": { "status": "stable", "fields": [] },
    "paste": { "status": "stable", "fields": [] },
    "suggest": { "status": "stable", "fields": [] },
    "accept": { "status": "stable", "fields": [] },
    "write": { "status": "experimental", "fields": [] },
    "play": { "status": "experimental", "fields": [] },
    "run": { "status": "experimental", "fields": [] }
  },
  "targets": ["window", "code", "caret", "ghost", "status", "tab:*"],
  "targetsOpen": false
}
```
