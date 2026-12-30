# craft-wreath 介面規範

> 狀態:實驗(新演員,2026-12-30)    規範依據:`actor.ts`、`model.ts`、`stage3d.ts`

## 1. 用途
聖誕花圈手作台(3D,Three.js):剪紙盤底圈、捏黏土葉子與裝飾、排到圈上、上白膠、檢查掛繩後掛起來。學員可以轉視角、直接用手拉形狀、拖東西(`selfPress`),腳本用同一套動作示範;每一步做的形狀都會帶到最後的成品與爆炸圖。

## 2. 使用概況
新演員,給手作課「做一個你自己設計的聖誕花圈」用。

## 3. props(登場設定)
| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| `step` | 1–6 | 1 | 否 | 實驗 | 一開始在第幾步 | `model.ts` init |
| `ring` | `{ outer, inner, amp, waves, edge }` | 420/237/30/12/round | 否 | 實驗 | 一開始的底圈 | `model.ts` fitRing |
| `leaf` | `holly`/`point`/`slim`/`round` | `holly` | 否 | 實驗 | 一開始的葉形 | `model.ts` init |
| `leafColor`、`leafColor2` | `#rrggbb` | `#2f6b4f`、`#8bb56a` | 否 | 實驗 | 底層、上層葉子的綠 | `model.ts` init |
| `ready` | boolean | false | 否 | 實驗 | 花圈已經排好、黏好 | `model.ts` init |

## 4. 動作(kinds / steps)
按按鈕的動作前面另加 750 ms 讓虛擬滑鼠點下去。每個動作都收 `byHand`(學員自己做的:`true` 是用手拖、不播動畫,`"button"` 是按按鈕;演員自己加,腳本不要寫)。沒有 `byHand` 的就是示範:做之前先換到該在的那一步;學員自己改過的部分(底圈、葉子、每一種裝飾、掛繩、排在圈上的東西)不蓋掉;要放的位置已經有同類的東西就不再放。

| 動作 | 值 | 時間(ms) | 狀態 |
|---|---|---|---|
| `go` | 1–6:換到第幾步(結構、底圈、葉片、裝飾、組裝、完成);作品不變 | 450 | 實驗 |
| `boom` | `true`/`false`:沿中心軸拆成爆炸圖/合起來(第 1 步) | 1700 | 實驗 |
| `peek` | `plate`、`leaves`、`deco`、`bow`:看某一層(會自己拆開);`false` 看全部 | 900 | 實驗 |
| `cut` | `flip` 翻面 → `draw` 扣上碗畫圓 → `poke` 戳洞剪開 → `cut` 剪下中間 → `punch` 背面打兩個洞 → `tie` 穿掛繩打結(第 2 步);學員要照順序(`flip` 隨時可以重來),示範可以從任何一格接著演 | 1700;`draw` 2600、`punch` 2600、`tie` 2800 | 實驗 |
| `ring` | `{ outer, inner, amp, waves, edge }` 寫要改的;半徑 420 = 紙盤邊,waves 8/12/16,edge `round`/`wave`;最窄的地方一定留 2.5 公分 | 900 | 實驗 |
| `form` | `ball`、`drop`、`flat`、`tip`、`vein`:葉子做到哪(第 3 步) | 900 | 實驗 |
| `leaf` | `holly`、`point`、`slim`、`round`:換葉形(回到原型) | 600 | 實驗 |
| `veins` | 0、3、5:側脈幾對 | 200 | 實驗 |
| `pinch` | `{ deg, by, finger? }`:在時鐘方向 deg 往外拉 by(負 = 往內壓);捏的是目前的葉子或裝飾,體積不變 | 1100 | 實驗 |
| `finger` | `tip` 指尖、`palm` 手掌 | 200 | 實驗 |
| `soften` | `true`:抹圓一點 | 500 | 實驗 |
| `remake` | `true`:重新捏 | 600 | 實驗 |
| `tint` | `color`、`color2`:第 3 步要換哪一種綠(底層、上層) | 200 | 實驗 |
| `paint` | `#rrggbb`:換目前這塊黏土的顏色 | 200 | 實驗 |
| `pick` | `berry`、`star`、`cone`、`bell`、`bow`(第 4 步) | 200 | 實驗 |
| `put` | `leaf` 或裝飾;`spot: { deg, depth, rot? }` 沒寫就放最空的地方(第 5 步) | 650 | 實驗 |
| `hold` | 編號、`"last"` 或 `false`:拿起花圈上的一個 | 200 | 實驗 |
| `carry` | `{ deg, depth, rot? }`:搬拿著的 | 900 | 實驗 |
| `turn` | 轉幾度 | 400 | 實驗 |
| `front` | `true`:移到同一層最上面 | 200 | 實驗 |
| `remove` | `true`:拿掉 | 200 | 實驗 |
| `clear` | `true`:全部拿下來 | 300 | 實驗 |
| `arrange` | `leaves` 鋪 39 片葉子(底層深綠 26、上層淺綠 13)、`deco` 配一組裝飾(紅果 7、星星 3、松果 2、鈴鐺 1、蝴蝶結 1);排過的留著、只補空的地方,沒有空位就什麼都不改。示範時學員已經排了 20 片葉子(5 個裝飾)以上就不補 | 3200 | 實驗 |
| `glue` | `"all"`、`"held"` 或編號清單 | 900 | 實驗 |
| `unglue` | `"all"`、`"held"` | 200 | 實驗 |
| `brush` | `true`/`false`:拿膠刷,手指劃過的都上膠 | 200 | 實驗 |
| `cord` | `{ type, color, length }`:`yarn`/`ribbon`、長 80–280(第 2 步) | 400 | 實驗 |
| `tug` | `true`:拉一拉掛繩,看牢不牢(第 6 步、掛起來之前) | 1500 | 實驗 |
| `hang` | `true`/`false`:掛起來 | 3200 | 實驗 |
| `place` | `door`、`wall`、`night` | 500 | 實驗 |
| `lights` | `true`/`false`:燈串 | 3000 | 實驗 |
| `list` | `true`/`false`:製作清單 | 200 | 實驗 |
| `look` | `{ yaw, tilt, zoom }`(度、度、倍):轉視角;`false` 回到這一步預設的角度 | 1200 | 實驗 |
| `undo` | `true` | 300 | 實驗 |
| `redo` | `true` | 300 | 實驗 |

## 5. 目標(targets)
`window`、`tabs`、`board`(工作台)、`tools`(工作台下的工具)、`panel`(右側面板)、`clay`(正在捏的黏土)、`wreath`(花圈)、`handle:inner`/`handle:outer`/`handle:amp`(拉圈的圓點),以及每顆按鈕的名稱(`go:3`、`layer:leaves`、`edge:wave`、`pick:star`、`put:leaf`、`arrange:leaves`、`glue:all`、`place:wall`、`home`…)。按鈕只在那一步的畫面上才有。

## 6. 狀態與 init/apply
狀態分兩部分:`design`(底圈、葉形、裝飾、排好的東西、掛繩;可以復原與重做)和畫面(第幾步、拆開沒、視角、拿著哪一個…)。位置用方向與內外比例記,圈改大小時東西跟著走。葉子與裝飾分三層(底層葉、上層葉、裝飾),層的順序固定、紙盤永遠在最下面,所以爆炸圖合起來就是成品。結構與完成畫面:還沒排的部分(葉子不到 20 片、裝飾不到 5 個)用示範的排法補在空的地方,學員排的都留著,形狀一律是學員的。做不到的動作丟錯(例如黏住了還要轉)。

## 7. 最小範例
```json
{ "cast": { "craft": { "actor": "craft-wreath", "place": "full" } },
  "steps": [ { "boom": true }, { "go": 3 }, { "pinch": { "deg": 0, "by": 60 } }, { "go": 5 }, { "arrange": "leaves" } ] }
```

## 8. 隱性依賴與危險點
需要 WebGL;不能用時工作台顯示說明文字,面板仍可按。WebGL context 與 `print3d-design` 共用(`gl.ts` 的 `paint`),虛擬滑鼠的 `tap.ts` 也是。乾淨舞台(flat)時自己依 `[data-fs-safe]` 等比例縮小。學員一動手(抓到作品、轉視角、按做得到的按鈕)就用 `liveSurface.ts` 的 `takeOver` 請播放頁暫停影片。橫的照 1920 寬、直的照 860 寬排;手機橫拿(安全區高度不到 420 像素)改用三欄的 `.wr-short`。第 5 步直式時材料鈕在工作台下面,不在面板裡。擺動、燈串、雪花只在動作演出時動,演完停住。

## 9. 異動紀錄
| 日期 | 版本 | 異動 |
|---|---|---|
| 2026-12-30 | — | 新增 |

## 機器可讀規範(給 check-script-interface.mjs)
```interface-spec
{
  "actor": "craft-wreath",
  "status": "experimental",
  "props": {
    "step": "experimental",
    "ring": "experimental",
    "leaf": "experimental",
    "leafColor": "experimental",
    "leafColor2": "experimental",
    "ready": "experimental"
  },
  "propsOpen": false,
  "stepFields": [],
  "kinds": {
    "go": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "boom": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "peek": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "cut": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "ring": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "form": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "leaf": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "veins": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "pinch": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "finger": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "soften": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "remake": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "tint": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "paint": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "pick": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "put": {
      "status": "experimental",
      "fields": [
        "spot",
        "byHand"
      ]
    },
    "hold": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "carry": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "turn": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "front": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "remove": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "clear": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "arrange": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "glue": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "unglue": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "brush": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "cord": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "tug": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "hang": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "place": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "lights": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "list": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "look": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "undo": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    },
    "redo": {
      "status": "experimental",
      "fields": [
        "byHand"
      ]
    }
  },
  "targets": [
    "window",
    "board",
    "tools",
    "panel",
    "tabs",
    "clay",
    "wreath",
    "boom",
    "undo",
    "redo",
    "soften",
    "remake",
    "front",
    "remove",
    "clear",
    "brush",
    "tug",
    "hang",
    "lights",
    "list",
    "home"
  ],
  "targetsOpen": true
}
```
