# ipad 介面規範

> 狀態:實驗(新演員,2026-12-19)    規範依據:actor.ts、layout.ts、../../wrapActor.ts

## 1. 用途
iPad 外觀的外框,「包覆」另一位演員:鋁金屬機身、黑色螢幕邊、前鏡頭、窄狀態列、可選的 Home 指示條,內容區就是被包覆的演員。寫法與 `phone-frame` 一致(狀態、動作格式相同);iPad 的樣子只在這裡,被包覆的演員不因畫面寬窄自己變樣。

## 2. 使用概況
新演員,尚無腳本使用(統計日 2026-12-19)。`device` 演員在容器寬度落在 iPad 區間時會用它。

## 3. props(登場設定)
| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| `actor` | string | — | 是 | 實驗 | 被包覆的演員名稱,例如 `"browser"`、`"chat"` | `actor.ts` init |
| `props` | object | `{}` | 否 | 實驗 | 被包覆演員自己的 props,照該演員的 INTERFACE.md | `actor.ts` init |
| `orientation` | `portrait`、`landscape` | `landscape` | 否 | 實驗 | 機身橫放(4:3)或直放(3:4);放不下時以較小的邊為準、置中。其他值 → init 丟錯 | `actor.ts` init |
| `homeBar` | boolean | `true` | 否 | 實驗 | 螢幕下緣的 Home 指示條。非布林 → init 丟錯 | `actor.ts` init |

props 不是開放的:多餘的鍵被悄悄忽略。

## 4. 動作(kinds / steps)
| 動作 | 欄位 | 語意 |
|---|---|---|
| `inner` | 被包覆演員的動作(物件) | 轉給被包覆的演員演。狀態、時長、虛擬滑鼠、`ms` 都照它自己的規則;被包覆演員沒有這個動作會丟錯 |

例:`{ "pad": { "inner": { "width": "tablet" } } }`。

## 5. 目標(targets)
被包覆演員的目標名稱原樣轉發(鏡頭、圈選、虛擬滑鼠照寫);另有 `frame`(整台機身)、`screen`(螢幕,含狀態列)。

## 6. 狀態與 init/apply
狀態 `{ actor, inner }`:`inner` 是被包覆演員的狀態,`init` 用 `props.props` 呼叫它的 init,`apply` 轉給它的 apply。畫面是狀態與時間的純函式。

## 7. 最小範例
```json
{ "cast": { "pad": { "actor": "ipad", "props": { "actor": "browser", "props": { "look": "card", "site": "v3", "url": "bakery.example.com" }, "orientation": "landscape" } } },
  "steps": [ { "pad": { "inner": { "width": "tablet" } } } ] }
```

## 8. 隱性依賴與危險點
- 被包覆的演員要先載入:`load` 會掃整份腳本(含 ai-float 的 base)找出所有 ipad 的 `props.actor` 並載入。
- 字級由機身寬度決定(container query 單位);內容區比整個舞台窄,內容演員的版面要能適應。
- 被包覆演員的鏡頭提示(autoFocus、cues)不轉發;虛擬滑鼠(cursor)會轉發。
- 外框樣式與 `phone-frame` 各自獨立(沒有共用 CSS),改手機外框不會影響這裡。

## 9. 異動紀錄
| 日期 | 版本 | 異動 |
|---|---|---|
| 2026-12-19 | — | 新增 |

## 機器可讀規範(給 check-script-interface.mjs)
```interface-spec
{
  "actor": "ipad",
  "status": "experimental",
  "props": { "actor": "experimental", "props": "experimental", "orientation": "experimental", "homeBar": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": { "inner": { "status": "experimental", "fields": [] } },
  "targets": ["frame", "screen"],
  "targetsOpen": true
}
```
