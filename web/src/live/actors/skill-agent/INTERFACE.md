# skill-agent 介面規範

> 狀態:實驗(2026-12-19 補寫;只有 1 份已發布腳本用,而且是當 ai-float 的工具)    規範依據:actor.ts(行號以撰寫當時為準)

## 1. 用途
示範「AI 怎麼用技能文件」:AI 吉祥物在畫面中間,技能文件(每份一個圖示)繞著它轉。流程是收開頭 → 接到任務 → 思考 → 取整份 → 交出成果。通用機制,文件內容與任務文字都由腳本給。

## 2. 使用概況
統計日 2026-12-19(已發布 336 份腳本、草稿 173 份,字串比對,不分位置):
- 已發布 1 份(`claude-code/24-know`),草稿 0 份。
- 用法:不是獨立 cast 演員,而是放在 `ai-float` 的 `props.tools[]`,cast 項數 1;動作由 ai-float 的提示詞結果 `{ "tool": { "cycle": { "run": { … } } } }` 轉進來,所以步驟裡只看得到 `run`(該腳本 `cycle` 出現 7 次)。
- `load`、`task`、`think`、`read`、`done`、`reset` 沒有腳本使用。

## 3. props(登場設定)
| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| `docs` | `{ id, label, icon, color?, tag? }[]` | `[]` | 是(至少兩份) | 實驗 | 技能文件。`id` 不可重複或空白;`icon` 要是內建圖示之一(list、user、search、file、doc、book、check、bolt、flag、box、megaphone、brush、chart、coin);`color` 預設依序取調色盤;`tag` 是斜貼在文件上的短標籤,預設取名稱前兩個字 | `actor.ts` init、`GLYPHS`、`colorOf` |
| `task` | string | 無 | 否 | 實驗 | 左上角任務卡的文字;`run.task` 會蓋過它 | `actor.ts` mount |
| `result` | `{ label, icon? }` | 「完成」 | 否 | 實驗 | 最後交出的成果卡;`run.result` 會蓋過它 | `actor.ts` mount |

props 不是開放的:多餘的鍵被悄悄忽略。文件少於兩份、代號重複或沒寫、圖示不存在 → init 丟錯,訊息列出有哪些圖示。

## 4. 動作(kinds / steps)
動作必須依序演,順序不對會丟錯(`phase` 遞增):

| 動作 | 值 | 時間(ms) | 前置條件 | 錯誤行為 | 狀態 |
|---|---|---|---|---|---|
| `load` | `true` | 7200 | 無 | — | 實驗 |
| `task` | `true` | 1400 | 已 `load` | 否則丟錯「要先 load」 | 實驗 |
| `think` | 文件代號 | 2200 | 已 `task` | 否則丟錯;代號不存在丟錯並列出有哪些 | 實驗 |
| `read` | 文件代號 | 3800 | 已 `think` | 代號必須等於 `think` 想到的那份,否則丟錯 | 實驗 |
| `done` | `true` | 2200 | 已 `read` | 否則丟錯「要先 read」 | 實驗 |
| `reset` | `true` | 400 | 無 | — | 實驗 |
| `run` | `{ pick, task?, result? }` | 9600 | 無(沒 `load` 也可以演,文件開頭直接當作已收過) | `pick` 不存在、`task` 不是文字、`result` 沒有 `label` → 丟錯 | 實驗 |

- `run` 一次演完整個週期:任務卡 → 思考 → 取整份 → 完成,各段依 task、think、read、done 的長度比例分配,合計 9600 ms;步驟寫了 `ms` 就照比例縮放。做完後可以再 `run` 另一個任務(從任務卡重演)。
- `run` 的 `task`、`result` 之後的 `task`、`done` 也沿用。
- 時間只由這個動作的開始時間與動作內的毫秒決定(`runPhase`),畫面是時間的純函式。

## 5. 目標(targets)
`window`(整個畫板)、`ai`(吉祥物)、`bubble`(思考泡泡)、`doc:<代號>`(那一份文件;代號不存在回 null)。

## 6. 狀態與 init/apply
狀態 `{ ids, phase, pick, task?, result? }`:`phase` 0 到 5(0 未開始、1 已 load、2 已 task、3 已 think、4 已 read、5 已 done 或 run)。`init` 驗證 `docs`;`apply` 檢查順序。畫面依狀態與時間重畫,往回拖時間軸會跟著回去。吉祥物與道具用 canvas 畫 3D 立體圖,低動態偏好(`prefers-reduced-motion`)時減少動作。

## 7. 最小範例
```json
{ "cast": { "agent": { "actor": "skill-agent", "props": {
    "docs": [
      { "id": "draw", "label": "繪圖", "icon": "brush" },
      { "id": "ad", "label": "行銷", "icon": "megaphone" },
      { "id": "money", "label": "財經", "icon": "coin" }
    ],
    "task": "幫我做一張活動海報", "result": { "label": "海報完成", "icon": "check" } } } },
  "steps": [
    { "agent": { "load": true } },
    { "agent": { "task": true } },
    { "agent": { "think": "draw" } },
    { "agent": { "read": "draw" } },
    { "agent": { "done": true } }
  ] }
```

## 8. 隱性依賴與危險點
- 目前唯一的用法是 ai-float 的工具,`run` 之外的動作沒有被腳本驗證過,最近的實際行為只有 `run`。
- `read` 的代號必須等於 `think` 想到的那份;兩個寫不一樣不會自動修正,會丟錯。
- 立體道具用 canvas 畫,首次載入可能比一般演員慢;`prefers-reduced-motion` 的行為以程式為準,沒有逐項驗證。
- 圖示只能用內建那 14 個,不能自帶 SVG。

## 9. 異動紀錄
| 日期 | 版本 | 異動 |
|---|---|---|
| 2026-12-19 | 0.99.7 | 新增演員(v0.99.7 發版) |
| 2026-12-19 | — | 補寫本文件 |

## 機器可讀規範(給 check-script-interface.mjs)
```interface-spec
{
  "actor": "skill-agent",
  "status": "experimental",
  "props": { "docs": "experimental", "task": "experimental", "result": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": {
    "load": { "status": "experimental", "fields": [] },
    "task": { "status": "experimental", "fields": [] },
    "think": { "status": "experimental", "fields": [] },
    "read": { "status": "experimental", "fields": [] },
    "done": { "status": "experimental", "fields": [] },
    "reset": { "status": "experimental", "fields": [] },
    "run": { "status": "experimental", "fields": [] }
  },
  "targets": ["window", "ai", "bubble", "doc:*"],
  "targetsOpen": false
}
```
