# elephant-trunk 介面規範

> 狀態:實驗(新演員,尚無腳本)    規範依據:actor.ts、scene.ts

## 1. 用途
大象鼻子肌肉模擬(教學用簡化模型):三段肌肉參數、鼻尖捏合、預設動作、自動示範撿花生、肌肉疊圖與橫切面。整個原頁面掛成演員,學員自由操作。

## 2. 使用概況
統計日 2026-12-22:0 份腳本。

## 3. props(登場設定)
無。

## 4. 動作(kinds / steps)
無。演員目前沒有腳本動作(使用者要求先不做腳本控制接口);腳本只用舞台的 `show` / `hide`。

## 5. 目標(targets)
`window`。

## 6. 狀態與 init/apply
無狀態。模擬與動畫由演員自己的 requestAnimationFrame 跑,不由時間軸決定;隱藏時停畫、卸載時釋放 WebGL。

## 7. 最小範例
```json
{
  "title": "大象鼻子",
  "cast": { "tr": { "actor": "elephant-trunk", "place": "window" } },
  "steps": [{ "show": "tr" }, { "wait": 5000 }]
}
```

## 8. 隱性依賴與危險點
- 位置窄(容器寬 ≤ 640px)時說明面板收起,用「說明」按鈕展開;太矮(≤ 420px)時橫切面小圖隱藏。
- 滑鼠滾輪在畫面上是縮放。

## 9. 異動紀錄
- 2026-12-22:新增。

## 機器可讀規範(給 check-script-interface.mjs)
```interface-spec
{
  "actor": "elephant-trunk",
  "status": "experimental",
  "props": {},
  "propsOpen": false,
  "stepFields": [],
  "kinds": {},
  "targets": ["window"],
  "targetsOpen": false
}
```
