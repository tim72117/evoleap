# device 介面規範

> 狀態:實驗(新演員,2026-12-19)    規範依據:actor.ts、layout.ts、../../wrapActor.ts

## 1. 用途
薄外層:依「容器寬度」在 mac、ipad、iphone 三種裝置外框之間切換,裡面包覆一位內容演員。Mac 外框是 `mac-screen` 的桌面(內容演員放在桌面中央的視窗)、iPhone 外框是 `iphone-screen`(狀態列、動態島、Home 指示條,內容演員是開啟中的 App)、iPad 用 `ipad-screen`(機身同 `ipad` 演員,內容演員是開啟中的 App)。

## 2. 使用概況
正式機草稿 `guide/1`(怎麼上互動課)用了兩個:`device` 包 `arch-map`、`device` 包 `player`(2026-12-21)。

## 3. props(登場設定)
| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| `actor` | string | — | 是 | 實驗 | 被包覆的演員名稱 | `actor.ts` init |
| `props` | object | `{}` | 否 | 實驗 | 被包覆演員自己的 props | `actor.ts` init |
| `device` | `auto`、`mac`、`ipad`、`iphone` | `auto` | 否 | 實驗 | `auto` 依容器寬度挑;其他是固定裝置(不看寬度)。其他值 → init 丟錯 | `actor.ts` init、`layout.ts` pickDevice |
| `breakpoints` | `{ iphone, ipad }` | `{ iphone: 600, ipad: 1024 }` | 否 | 實驗 | 容器寬度(px,不含舞台縮放)≤ iphone 畫 iPhone、≤ ipad 畫 iPad,再寬畫 Mac;兩個都要大於 0 且 iphone < ipad,只寫一個時另一個用預設 | `layout.ts` normalizeBreakpoints |
| `orientation` | `portrait`、`landscape` | `landscape` | 否 | 實驗 | 只給 ipad 外框用(同 `ipad` 的 orientation) | `actor.ts` |
| `homeBar` | boolean | `true` | 否 | 實驗 | 只給 ipad 外框用 | `actor.ts` |

props 不是開放的:多餘的鍵被悄悄忽略。

## 4. 動作(kinds / steps)
| 動作 | 欄位 | 語意 |
|---|---|---|
| `inner` | 被包覆演員的動作(物件) | 轉給被包覆的演員演(與 phone-frame、ipad 相同) |

## 5. 目標(targets)
被包覆演員的目標名稱原樣轉發;另有 `frame`(整台機身)、`screen`(螢幕)。

## 6. 狀態與 init/apply
狀態 `{ actor, inner }`,與 `phone-frame`、`ipad` 的狀態與動作格式相同,所以換裝置時畫面原封不動交給對應的外框演員。

## 7. 最小範例
```json
{ "cast": { "dev": { "actor": "device", "props": { "actor": "browser", "props": { "look": "card", "site": "v3", "url": "bakery.example.com" } } } },
  "steps": [ { "dev": { "inner": { "width": "desktop" } } } ] }
```

## 8. 隱性依賴與危險點
- 換裝置(`device: auto` 且容器寬度跨過斷點)時,會重新掛上新的外框與被包覆的演員,再用最後一次的畫面重畫:狀態會回到同一個,但捲動位置、被包覆演員自己暫存在畫面上的東西不保證保留。
- 寬度取演員所在容器的版面寬度(`clientWidth`),不是視窗寬度、也不含 CSS 縮放;`page` 演員的容器會跟著視窗,所以視窗變窄時會自動換外框。
- `load` 會把 `mac-screen`、`iphone-screen`、`ipad-screen` 與被包覆的演員一起載入。
- Mac、iPhone 外框固定用起始狀態(預設桌布與時間),沒有改它們的 props 或動作。

## 9. 異動紀錄
| 日期 | 版本 | 異動 |
|---|---|---|
| 2026-12-19 | — | 新增 |
| 2026-12-21 | — | Mac 外框改用 `mac-screen`、iPhone 外框改用 `iphone-screen`(不再用 `phone-frame` 與自畫的 Mac 螢幕) |
| 2026-12-21 | — | iPad 外框改用 `ipad-screen` |

## 機器可讀規範(給 check-script-interface.mjs)
```interface-spec
{
  "actor": "device",
  "status": "experimental",
  "props": { "actor": "experimental", "props": "experimental", "device": "experimental", "breakpoints": "experimental", "orientation": "experimental", "homeBar": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": { "inner": { "status": "experimental", "fields": [] } },
  "targets": ["frame", "screen"],
  "targetsOpen": true
}
```
