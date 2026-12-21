# ipad-screen 介面規範

> 狀態:實驗(2026-12-21)    規範依據:`actor.ts`、`actor.css`

## 1. 用途
擬真的平板主畫面(狀態列、App 圖示格、底部 Dock、Home 指示條),表示「學員的平板」。機身用 `ipad` 演員的,桌布與 App 圖示和 `iphone-screen`、`mac-screen` 同一份。`device` 的 iPad 模式拿它當外框。

## 2. 使用概況
新演員,尚無腳本直接使用。

## 3. props(登場設定)
| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 |
|---|---|---|---|---|---|
| `time` | 非空字串 | `週三 9:41` | 否 | 實驗 | 狀態列時間(只顯示時鐘部分) |
| `wallpaper` | `dawn`、`meadow`、`dusk`、`ocean`、`sand` | `dawn` | 否 | 實驗 | 桌布 |
| `dock` | 同 `mac-screen` | 同 `mac-screen` | 否 | 實驗 | 底部 Dock 顯示前六個(不含垃圾桶) |
| `orientation` | `portrait`、`landscape` | `landscape` | 否 | 實驗 | 同 `ipad` |
| `homeBar` | boolean | `true` | 否 | 實驗 | 同 `ipad` |

## 4. 動作
| 動作 | 欄位 | 時間(ms) | 狀態 |
|---|---|---|---|
| `clock` | 值:時間文字(非空字串) | 300 | 實驗 |

## 5. 目標
`frame`(整台機身)、`screen`(螢幕)、`dock`(底部 Dock)。

## 6. 內容插槽
不是腳本介面:`openIpadApp(root)`(`actor.ts`)清掉主畫面,回傳放內容演員的元素(當作開啟中的 App)。

## 機器可讀規範(給 check-script-interface.mjs)
```interface-spec
{
  "actor": "ipad-screen",
  "status": "experimental",
  "props": { "time": "experimental", "wallpaper": "experimental", "dock": "experimental", "orientation": "experimental", "homeBar": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": { "clock": { "status": "experimental", "fields": [] } },
  "targets": ["frame", "screen", "dock"],
  "targetsOpen": false
}
```
