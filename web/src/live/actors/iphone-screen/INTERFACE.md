# iphone-screen 介面規範

> 狀態:實驗(2026-12-21,從 mac-screen 的手機畫面拆出)    規範依據:`actor.ts`、`screen.ts`、`screen.css`、`actor.css`

## 1. 用途
擬真的手機主畫面(狀態列、動態島、App 圖示格、底部 Dock、Home 指示條),表示「學員的手機」。`mac-screen` 窄畫面與本演員用同一份 markup 與樣式(`screen.ts`、`screen.css`)。機身比例 9:19,置中,寬度最多 640px。

## 2. 使用概況
新演員,尚無腳本直接使用;`device` 的 iPhone 模式拿它當外框。

## 3. props(登場設定)
| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 |
|---|---|---|---|---|---|
| `time` | 非空字串 | `週三 9:41` | 否 | 實驗 | 狀態列時間(只顯示時鐘部分) |
| `wallpaper` | `dawn`、`meadow`、`dusk`、`ocean`、`sand` | `dawn` | 否 | 實驗 | 桌布 |
| `dock` | 同 `mac-screen` | 同 `mac-screen` | 否 | 實驗 | 底部 Dock 只顯示前四個(不含垃圾桶) |

## 4. 動作
| 動作 | 欄位 | 時間(ms) | 狀態 |
|---|---|---|---|
| `clock` | 值:時間文字(非空字串) | 300 | 實驗 |

## 5. 目標
`window`(整個螢幕)、`status`(狀態列)、`dock`(底部 Dock)。

## 6. 內容插槽
不是腳本介面:`openPhoneApp(root)`(`actor.ts`)在掛好的畫面上開一個 App 區塊放內容演員,圖示格與 Dock 隱藏,保留狀態列、動態島、Home 指示條。沒呼叫就是主畫面。

## 機器可讀規範(給 check-script-interface.mjs)
```interface-spec
{
  "actor": "iphone-screen",
  "status": "experimental",
  "props": { "time": "experimental", "wallpaper": "experimental", "dock": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": { "clock": { "status": "experimental", "fields": [] } },
  "targets": ["window", "status", "dock"],
  "targetsOpen": false
}
```
