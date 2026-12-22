# air-fryer-3d 介面規範

> 狀態:實驗(新演員,尚無腳本)    規範依據:actor.ts、model.ts

## 1. 用途
氣炸鍋 3D 互動展示:平底盤與海星導流底盤並排對照,爆炸、剖面、氣流粒子、酥脆度。整個原頁面(3D 畫面、頂部/底部工具列、標籤)掛成演員,學員自由操作。

## 2. 使用概況
統計日 2026-12-22:0 份腳本。

## 3. props(登場設定)
| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| model | string | `https://storage.googleapis.com/shuttle-voice/3d/airfryer/airfryer.v1.glb` | 否 | 實驗 | 模型網址;只接受同站 `.glb` 檔名,或 `https://storage.googleapis.com/shuttle-voice/3d/` 底下的 `.glb`,其餘顯示載入失敗 | `model.ts` pickModelUrl |

## 4. 動作(kinds / steps)
無。演員目前沒有腳本動作(使用者要求先不做腳本控制接口);腳本只用舞台的 `show` / `hide`。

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
- 位置太小時工具列在容器內可捲動;滑鼠滾輪在畫面上是縮放。

## 9. 異動紀錄
- 2026-12-22:新增。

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
