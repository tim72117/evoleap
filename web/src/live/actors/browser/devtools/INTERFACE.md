# 介面規範:browser 的 devtools 區域(`actors/browser/devtools/`)

> 2026-12-20 起,`devtools` 不再是腳本能直接寫的演員名稱,它是 `browser` 的一個區域:
> `{ "actor": "browser", "props": { "region": "devtools", …下表的 props } }`。載入腳本時(`browserRegions.ts`)改寫成實際演員 `devtools`,
> 所以 DOM 類別 `A-devtools`、動作、目標、舞台與互動頁的判斷(`InteractiveScenePage.tsx`、`StaticActor.tsx`、`gitPractice/`)都不變。
> 直接寫 `"actor": "devtools"` 載入時丟錯,檢查工具報 `merged-actor`。
> 同一畫面要網頁加開發者工具並排,用 `browser` 的 `regions`(本目錄的 props 放在 `regions.devtools`,動作寫 `{ "in": "devtools", "do": {…} }`,
> 規格見 `../INTERFACE.md` 3B 節)。

演員本體:`actor.ts`(狀態、動作、畫面都在這一檔,頂端註解有逐項說明)。穩定度:`stable` = 已發布腳本在用;`experimental` = 程式有、沒有已發布腳本用。

## props(登場設定)

| 欄位 | 型別 | 預設 | 穩定度 | 說明 |
|---|---|---|---|---|
| `url` | string | `https://shop.example/` | stable | 網址列網址;第一個請求(document)的名稱取它的主機名稱 |
| `title` | string | `小森選物` | stable | 分頁標題 |
| `console` | `{ level, text, src? }[]` | `[]` | stable | 一開始 Console 裡已經有的訊息 |
| `play` | boolean | false | stable | 可以操作時是練習面板(點分頁、元素、重新整理,Console 能打字);重新整理恢復網頁文字,沒修好的錯誤會再出現 |
| `assistant` | `{ title, folder, model, sessions }` | 無 | stable | 要 `play`;多一個 AI 助手分頁(寬畫面和瀏覽器並排) |
| `asks` | `[{ say, turns, when? }]` | `[]` | stable | 課程自己的 AI 選項(固定流程,不是真的 AI) |
| `open` | boolean | false | experimental | 一開始開發者工具就是開著的 |
| `tab` | `elements`｜`console`｜`network` | `elements` | experimental | 一開始的分頁 |
| `look` | `"panel"` | 無 | experimental | 只畫面板(沒有網頁),給舞台 panel 版位的工具面板用;不能同時寫 `play`、`assistant` |
| `dom` | 節點樹 | 內建示範小店 | experimental | 換掉 Elements 檢視的 DOM(`look: "panel"` 對上基底網頁用) |
| `expanded` | string[] | `["html","body"]` | experimental | 要寫 `dom` 才有用 |
| `requests` | `{ name, type, mime, size, time, start, status?, url? }[]` | 內建 6 筆 | experimental | 換掉 Network 的請求清單 |

## 動作(演員自己的步驟欄位)

`open`、`tab`、`pick`、`hover`、`inspect`、`click`、`error`(`log`、`warn`、`error` 都可以帶 `src`)、`reload`、`request`、`pane`、`chat`、`reset`:stable;
`close`、`expand`、`collapse`、`log`、`warn`、`clear`、`run`、`fix`:experimental。各動作的意思與「對不上目前狀態就載入時報錯」見 `actor.ts` 頂端。

## 目標(`演員代號:目標`)

`window`、`page`、`panel`、`picker`、`reload`、`close`、`menu`、`styles`、`console`、`console:last`、`clear`、`network`、`detail`、`ai`、`cmd`、
`tab:<分頁>`、`el:<id>`、`node:<id>`、`request:<N 或名稱>`。

## 機器可讀規範(給 check-script-interface.mjs)

```interface-spec
{
  "actor": "devtools",
  "status": "experimental",
  "props": { "url": "stable", "title": "stable", "console": "stable", "play": "stable", "assistant": "stable", "asks": "stable", "open": "experimental", "tab": "experimental", "look": "experimental", "dom": "experimental", "expanded": "experimental", "requests": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": {
    "open": { "status": "stable", "fields": [] },
    "tab": { "status": "stable", "fields": [] },
    "pick": { "status": "stable", "fields": [] },
    "hover": { "status": "stable", "fields": [] },
    "inspect": { "status": "stable", "fields": [] },
    "click": { "status": "stable", "fields": [] },
    "error": { "status": "stable", "fields": ["src"] },
    "reload": { "status": "stable", "fields": [] },
    "request": { "status": "stable", "fields": [] },
    "pane": { "status": "stable", "fields": [] },
    "chat": { "status": "stable", "fields": [] },
    "reset": { "status": "stable", "fields": [] },
    "close": { "status": "experimental", "fields": [] },
    "expand": { "status": "experimental", "fields": [] },
    "collapse": { "status": "experimental", "fields": [] },
    "log": { "status": "experimental", "fields": ["src"] },
    "warn": { "status": "experimental", "fields": ["src"] },
    "clear": { "status": "experimental", "fields": [] },
    "run": { "status": "experimental", "fields": [] },
    "fix": { "status": "experimental", "fields": [] }
  },
  "targets": ["window", "page", "panel", "picker", "reload", "close", "menu", "styles", "console", "console:last", "clear", "network", "detail", "ai", "cmd", "tab:*", "el:*", "node:*", "request:*"],
  "targetsOpen": false
}
```

## 異動紀錄

- 2026-12-20:`devtools` 併入 `browser`(實作從 `actors/devtools/` 搬到 `actors/browser/devtools/`,不留別名);首次寫機器可讀規範(原本沒有,檢查工具對它「沒有規範」)。
