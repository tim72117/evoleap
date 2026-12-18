# phone-frame 介面規範

> 狀態:實驗(新演員,2026-12-18)    規範依據:actor.ts

## 1. 用途
手機外觀的外框,「包覆」另一位演員:有鈦色機身、黑色螢幕邊、動態島、9:41 狀態列、Home 指示條,內容區就是被包覆的演員。手機的樣子只在這裡;被包覆的演員(例如 browser)不會因為畫面窄而自己變手機,窄畫面只做響應式排版。

## 2. 使用概況
新演員,尚無腳本使用(統計日 2026-12-18)。

## 3. props(登場設定)
| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| `actor` | string | — | 是 | 實驗 | 被包覆的演員名稱,例如 `"browser"`、`"chat"` | `actor.ts` init |
| `props` | object | `{}` | 否 | 實驗 | 被包覆演員自己的 props,照該演員的 INTERFACE.md | `actor.ts` init |

## 4. 動作(kinds / steps)
| 動作 | 欄位 | 語意 |
|---|---|---|
| `inner` | 被包覆演員的動作(物件) | 轉給被包覆的演員演。狀態、時長、虛擬滑鼠、`ms` 都照它自己的規則;被包覆演員沒有這個動作會丟錯 |

例:`{ "phone": { "inner": { "width": "tablet" } } }`。

## 5. 目標(targets)
被包覆演員的目標名稱原樣轉發(鏡頭、圈選、虛擬滑鼠照寫,例如 browser 的 `window`、`#id`);另有 `frame`(整支手機機身)、`screen`(螢幕,含狀態列)。

## 6. 狀態與 init/apply
狀態 `{ actor, inner }`:`inner` 是被包覆演員的狀態,`init` 用 `props.props` 呼叫它的 init,`apply` 轉給它的 apply。畫面仍是狀態與時間的純函式(外層事件換成被包覆演員自己的事件再 render)。靜態互動的 `press` 也轉發,回傳的步驟包回 `{ "inner": … }`。

## 7. 最小範例
```json
{ "cast": { "phone": { "actor": "phone-frame", "props": { "actor": "browser", "props": { "look": "card", "site": "v3", "url": "bakery.example.com" } } } },
  "steps": [ { "phone": { "inner": { "width": "phone" } } } ] }
```

## 8. 隱性依賴與危險點
- 被包覆的演員要先載入:`load` 會掃整份腳本(含 ai-float 的 base)找出所有 phone-frame 的 `props.actor` 並載入。
- 外框用 em,字級由外面決定;機身高度用滿容器、比例約 9:19,內容區會比整個舞台窄。
- 被包覆演員的鏡頭提示(autoFocus、cues)不轉發;虛擬滑鼠(cursor)會轉發。

## 9. 異動紀錄
| 日期 | 版本 | 異動 |
|---|---|---|
| 2026-12-18 | — | 新增。從 browser 抽出手機外觀:browser 不再在窄畫面自動變手機,需要手機樣式改用 phone-frame 包覆 |

## 機器可讀規範(給 check-script-interface.mjs)
```interface-spec
{
  "actor": "phone-frame",
  "status": "experimental",
  "props": { "actor": "experimental", "props": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": { "inner": { "status": "experimental", "fields": [] } },
  "targets": ["frame", "screen"],
  "targetsOpen": true
}
```
