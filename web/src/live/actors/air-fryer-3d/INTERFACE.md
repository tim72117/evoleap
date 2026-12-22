# air-fryer-3d 介面規範

> 狀態:實驗(新演員;腳本在正式站草稿 tech-news/2-1,尚未發布)    規範依據:actor.ts、model.ts

## 1. 用途
氣炸鍋 3D 互動展示:平底盤與海星導流底盤並排對照,爆炸、剖面、氣流粒子、酥脆度。整個原頁面(3D 畫面、頂部/底部工具列、標籤)掛成演員,學員自由操作。

## 2. 使用概況
統計日 2026-12-22:repo 內沒有腳本檔(腳本放在站上草稿,tech-news 2-1 以 `?draft=1` 預覽);已發布腳本 0 份。

## 3. props(登場設定)
| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| model | string | `https://storage.googleapis.com/shuttle-voice/3d/airfryer/airfryer.v1.glb` | 否 | 實驗 | 模型網址;只接受同站 `.glb` 檔名,或 `https://storage.googleapis.com/shuttle-voice/3d/` 底下的 `.glb`,其餘顯示載入失敗 | `model.ts` pickModelUrl |

## 4. 動作(kinds / steps)
無。演員沒有腳本動作(kinds 為空);腳本只用舞台的 `show` / `hide`。演員設 `page: true`、`bare: true`(靜態互動時當一般網頁排版、撐滿安全區,不再包卡片),未設 `selfPress` / `press`:點擊全由演員內的 DOM 自己處理,不走舞台的互動點。

## 5. 目標(targets)
`window`。

## 6. 狀態與 init/apply
無狀態。畫面由演員自己的 requestAnimationFrame 跑(粒子、爆炸、酥脆度隨實際時間),不由時間軸決定;隱藏或離開頁面時自動停畫、卸載時釋放 WebGL。

## 7. 最小範例
```json
{
  "title": "氣炸鍋 3D",
  "cast": { "af": { "actor": "air-fryer-3d", "place": "window" } },
  "steps": [{ "show": "af" }, { "wait": 5000 }]
}
```

## 8. 隱性依賴與危險點
- 模型放在 GCS(CORS 需允許播放網站),載入逾時 40 秒;缺少必要零件(nugget、body__shell、housing__shell、plate__flat__base、plate__star__ribs、blades__blades、coil__tube)會報錯。
- 氣流粒子只在「剖面」開啟時顯示(`vis = 氣流模擬 && 剖面 && 未展開`);剖面時才補的外殼內襯與斷面蓋掛在 body/housing 群組下、隨外殼位移,與粒子同樣在剖面且展開量小(k>0.02)時顯示,不受「氣流模擬」開關影響。
- 位置太小時工具列在容器內可捲動;滑鼠滾輪在畫面上是縮放。

## 9. 異動紀錄
- 2026-12-22:新增。
- 2026-12-22:海星底盤改為 5 條彎肋條(對數螺旋)加中央圓台,平底改為實心厚盤;新增剖面用的外殼內襯與斷面蓋;熱氣/水氣/油脂在海星肋條通道內走,粒子不穿肋條與圓台;actor 設 `page: true`、`bare: true`。

## 機器可讀規範(給 check-script-interface.mjs)
```interface-spec
{
  "actor": "air-fryer-3d",
  "status": "experimental",
  "props": { "model": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": {},
  "targets": ["window"],
  "targetsOpen": false
}
```
