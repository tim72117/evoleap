# photo-album 介面規範

> 狀態:實驗(新演員,2026-12-24)    規範依據:`actor.ts`、`art.ts`

## 1. 用途
手機相簿 App 的內容:很多張旅行照片排成格狀,可以平滑上下捲動、框選幾張。通常用 `device`(iPhone 外框)包覆,當手機裡「開啟中的 App」;單獨用是一個直式的相簿畫面。照片全是程式畫的 SVG 插圖(九份、老街、茶、夜景、山海、小吃…),用種子決定,不用真實照片。

## 2. 使用概況
新演員(2026-12-24),給 profit/1.15-ai 開場用。

## 3. props(登場設定)
| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| `title` | 非空字串 | `最近項目` | 否 | 實驗 | 相簿標題 | `actor.ts` init |
| `count` | 整數 12–200 | 48 | 否 | 實驗 | 照片張數 | `actor.ts` intIn |
| `cols` | 整數 2–5 | 3 | 否 | 實驗 | 每列張數 | `actor.ts` intIn |
| `heroAt` | `{ street, teahouse, tea }`(各為 0 起算的序號) | `{ 7, 20, 33 }` | 否 | 實驗 | 三張「主角」照片的位置(和 tripace 模擬網頁素材庫的三張同一批);三個位置不能重複 | `actor.ts` heroPositions |

## 4. 動作(kinds / steps)
| 動作 | 欄位 | 時間(ms) | 狀態 |
|---|---|---|---|
| `scroll` | 值:0–1 的比例、`"top"`、`"bottom"`,或主角名字(該張捲到畫面中間) | `ms`(預設 1600) | 實驗 |
| `pick` | 值:主角名字的陣列(`street`、`teahouse`、`tea`),`[]` 清掉 | 300 | 實驗 |
| `upload` | 值:`"ing"`(底部提示「正在上傳 N 張到 tripace…」)、`"done"`(「已上傳 N 張到 tripace 素材庫」)、`"off"` 收起;N = 目前框選張數 | 300 | 實驗 |

## 5. 目標(targets)
`window`(整個相簿)、`grid`(格狀區)、`street`、`teahouse`、`tea`(三張主角)。

## 6. 狀態與 init/apply
狀態 `{ scroll, picked, upload }`;捲動位置由演員依動作的進度在前後兩個位置之間插值,seek 到哪一格都一致。

## 7. 最小範例
```json
{ "cast": { "ph": { "actor": "device", "props": { "device": "iphone", "actor": "photo-album", "props": {} } } },
  "steps": [ { "on": "ph", "inner": { "scroll": 1, "ms": 8000 } }, { "on": "ph", "inner": { "pick": ["street", "teahouse", "tea"] } } ] }
```

## 8. 隱性依賴與危險點
照片張數大時每張都是內嵌 SVG(DOM 變重),上限 200。`scroll` 用主角名字時依實際版面量位置,容器還沒排好(高度 0)時捲不動。

## 9. 異動紀錄
| 日期 | 版本 | 異動 |
|---|---|---|
| 2026-12-24 | — | 新增 |
| 2026-12-25 | — | 加 `upload` 動作(上傳中/已上傳提示) |

## 機器可讀規範(給 check-script-interface.mjs)
```interface-spec
{
  "actor": "photo-album",
  "status": "experimental",
  "props": { "title": "experimental", "count": "experimental", "cols": "experimental", "heroAt": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": { "scroll": { "status": "experimental", "fields": [] }, "pick": { "status": "experimental", "fields": [] }, "upload": { "status": "experimental", "fields": [] } },
  "targets": ["window", "grid", "street", "teahouse", "tea"],
  "targetsOpen": false
}
```
