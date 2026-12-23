# object-3d 介面規範

> 狀態:實驗(新演員)    規範依據:actor.ts、pose.ts、scene.ts

## 1. 用途
透明背景的 3D 物件,疊在別的演員(例如 svg 畫板)上,和 2D 畫面混在同一個舞台裡;用旋轉、位置、縮放、顏色與鏡頭的補間演出。

## 2. 使用概況
新演員,還沒有腳本使用。

## 3. props(登場設定)
| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| shape | `cube`、`sphere`、`cone`、`cylinder`、`torus`、`gem` | `gem` | 否 | 實驗 | 內建形狀 | `actor.ts` resolveProps、`scene.ts` geometryOf |
| color | `#rgb` / `#rrggbb` | `#83a56f` | 否 | 實驗 | 物件顏色 | `pose.ts` isColor |
| flat | boolean | `true` | 否 | 實驗 | true = 低多邊形(平面著色),false = 平滑 | `actor.ts` resolveProps |
| spin | number(度/秒,±720) | 0 | 否 | 實驗 | 繞 Y 軸恆定自轉,由影片時間算 | `scene.ts` draw |
| model | string | 無 | 否 | 實驗 | 選用的模型;只接受同站 `.glb` 檔名,或 `https://storage.googleapis.com/shuttle-voice/3d/` 底下的 `.glb`;有寫就不畫內建形狀,載入的模型會縮放到單位大小並置中 | `model.ts` pickModelUrl |
| fov | number(10–90 度) | 35 | 否 | 實驗 | 視角 | `actor.ts` resolveProps |

props 不合格在載入腳本(init)時丟錯。

## 4. 動作(kinds / steps)
| 動作 | 欄位 | 時間 | 前置條件 | 錯誤行為 | 狀態 | 依據 |
|---|---|---|---|---|---|---|
| pose | `pose: true`;`rotate`([x,y,z] 度)、`shift`([x,y],-1..1,0 在正中央,x 往右、y 往上)、`scale`(0.01–20)、`color`、`camera`({az, el, dist})、`ease`(`out`、`inOut`、`linear`) | 預設 900 毫秒(`ms` 覆寫);補間到新姿態 | 無 | 欄位型別或範圍不對丟錯 | 實驗 | `pose.ts` applyPose |

沒寫的欄位沿用上一個姿態。`camera.az` 水平繞行角(0 = 正面)、`el` 仰角(正值從上往下看)、`dist` 距離(物件大小約 2,預設 5)。`color` 從 null(物件原色)補間到顏色時,到點才切換。

## 5. 目標(targets)
`window`。

## 6. 狀態與 init/apply
狀態 `{ rot, pos, scale, color, cam }`;起始姿態:不旋轉、置中、1 倍、原色、`cam = { az: 0, el: 15, dist: 5 }`。畫面由 `poseAt(prev, state, ev)` 與影片時間算出,沒有自己的動畫迴圈(`spin` 也是影片時間的函式),所以暫停、拖進度條、截圖一致。

## 7. 最小範例
```json
{
  "title": "3D 疊在 svg 上",
  "cast": {
    "s": { "actor": "svg", "place": "full", "props": { "viewBox": [0, 0, 1600, 900], "background": "#fff7e6" } },
    "g": { "actor": "object-3d", "place": "full", "props": { "shape": "gem", "color": "#83a56f" } }
  },
  "steps": [
    { "show": "s" },
    { "show": "g", "pose": true, "rotate": [0, 0, 0] },
    { "pose": true, "rotate": [20, 160, 0], "shift": [0.4, 0], "scale": 1.2, "ms": 1500, "narration": "物件轉過來,移到右邊" }
  ]
}
```
cast 裡排在後面的演員在上層:3D 演員放在 svg 後面,背景透明,底下的 svg 看得到。

## 8. 隱性依賴與危險點
- 背景透明靠 WebGL 的 alpha 與透明清除色;canvas 開了 `preserveDrawingBuffer` 才截得到圖,所以比一般 WebGL 稍耗資源。
- 一個演員一個 WebGL 場景,退場時釋放;同時放很多個會變重。
- 不處理點擊(`pointer-events: none`),底下的演員照常被點。
- 載入的模型是共用快取,不在退場時釋放;模型顏色不受 `color`/`pose.color` 影響(只有內建形狀會換色)。
- 光源固定在左上(對應低多邊形美術風格的明暗方向),腳本不能改。

## 9. 異動紀錄
- 2026-12-23:位置欄位叫 `shift`,不叫 `move`(舞台已有 `move` 動作,同名會被當成舞台動作)。
- 2026-12-23:新增(內建六種形狀、選用 `.glb`、`pose` 動作)。

## 機器可讀規範(給 check-script-interface.mjs)
```interface-spec
{
  "actor": "object-3d",
  "status": "experimental",
  "props": { "shape": "experimental", "color": "experimental", "flat": "experimental", "spin": "experimental", "model": "experimental", "fov": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": { "pose": { "status": "experimental", "fields": ["rotate", "shift", "scale", "color", "camera", "ease"] } },
  "targets": ["window"],
  "targetsOpen": false
}
```
