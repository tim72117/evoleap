# device 介面規範

> 狀態:實驗(新演員,2026-12-19)    規範依據:actor.ts、layout.ts、../../wrapActor.ts

## 1. 用途
薄外層:依「容器寬度」在 mac、ipad、iphone 三種裝置外框之間切換,裡面包覆一位內容演員。iPhone 外框用 `phone-frame`、iPad 用 `ipad` 演員;Mac 因為現有的 `macbook`(3D 筆電,沒有放內容的位置)與 `mac-screen`(桌面畫面,視窗只放得下 browser 的網頁)都不能包覆任意演員,所以由本演員畫最小的 Mac 螢幕外框(螢幕、瀏海、底座)。

## 2. 使用概況
新演員,尚無腳本使用(統計日 2026-12-19)。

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
- `load` 會把 `phone-frame`、`ipad` 與被包覆的演員一起載入。
- Mac 外框沒有選單列與 Dock(要完整 macOS 桌面請直接用 `mac-screen`)。

## 9. 異動紀錄
| 日期 | 版本 | 異動 |
|---|---|---|
| 2026-12-19 | — | 新增 |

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
