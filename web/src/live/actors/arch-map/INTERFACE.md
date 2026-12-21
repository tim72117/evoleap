# arch-map 介面規範

> 狀態:實驗(新演員,尚無已發布腳本)    規範依據:actor.ts(行號以撰寫當時為準)

## 1. 用途
架構圖:用精緻向量圖(電腦、手機、伺服器、雲)畫出節點與連線,讓資料沿連線傳送,連線可被牆擋住;用來說明「誰連得到誰」。內容文字全由腳本傳入。

## 2. 使用概況
統計日 2026-12-17:0 份已發布腳本;1 份草稿腳本使用(本機資料庫草稿,未發布)。

## 3. props(登場設定)
| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| title | string | 無 | 否 | 實驗 | 左上角小標題 | `actor.ts` mount |
| minScale / maxScale | number | 0.46 / 0.5 | 否 | 實驗 | 物件(卡片、字、線寬、封包、徽章)的縮放上下限(1 設計單位 = 縮放值 px)。預設卡片最大 88px、名稱字最大 16px、副標最大 12px;視窗再大物件也不變大,最小字約 11px | `actor.ts` render |
| maxWidth / maxHeight | number | 960 / 600 | 否 | 實驗 | 整張圖的最大寬高(CSS px),超過就置中留白;區域底與節點位置都以這塊範圍的百分比計算,不會鋪到舞台邊 | `actor.ts` render |
| look | "soft" \| "flat" | soft | 否 | 實驗 | 整體風格。soft = 擬真向量圖;flat = 平面插畫(米色細格底、圓角卡片加線條圖示、淡色區域、虛線折線連線加箭頭、帶光暈的圓點封包、紅色擋板) | `actor.ts` init |
| zones | ZoneDef[] | [] | 否 | 實驗 | 區域(虛線圓角矩形):`{ id, label?, tint?, x, y, w, h, hidden? }`,x、y 中心、w、h 寬高(百分比);tint 為底色(同節點 tint 色名);可 appear/fade;id 不可與節點重複 | `actor.ts` init |
| nodes | NodeDef[] | [] | 否 | 實驗 | 節點;每項 id、label、art(computer/phone/server/cloud)必填;x、y(百分比)、sub、size、cloud、screen、mode(page/error/term/blank)、badge、tone、tint(purple/blue/green/amber/rose/gray,flat 卡片底色)、labelAt(top/bottom,預設 bottom:名稱、小字、badge 放上方或下方)、hidden 選填。flat 風格下 art 決定卡片形狀與線條圖示,screen、mode、cloud 不畫 | `actor.ts` init |
| links | LinkDef[] | [] | 否 | 實驗 | 連線 `{from,to,label?,route?,hidden?}`,代號 `from>to`;flat 風格連線是直線或一個直角彎(route: hv=先橫後直(預設)、vh=先直後橫),牆放在第一段直線中點 | `actor.ts` init |

## 4. 動作(kinds / steps)
| 動作 | 欄位 | 時間 | 前置條件 | 錯誤行為 | 狀態 | 依據 |
|---|---|---|---|---|---|---|
| appear | appear: 節點、區域或連線的代號(或陣列) | 800ms + 每多一項 260ms | 代號存在 | 找不到丟錯 | 實驗 | `actor.ts` apply |
| fade | fade: 節點、區域或連線的代號(或陣列) | 600ms | 同上 | 同上 | 實驗 | 同上 |
| put | put: 節點;screen?、mode?、badge?、sub? | 700ms | 節點存在 | 找不到、mode 不合法丟錯 | 實驗 | 同上 |
| light | light: 節點;tone?、badge?、sub? | 900ms | 節點存在 | 找不到、tone 不合法丟錯 | 實驗 | 同上 |
| block | block: 連線;label? | 900ms | 連線沒有牆 | 已有牆丟錯 | 實驗 | 同上 |
| unblock | unblock: 連線;label? | 700ms | 連線有牆 | 沒牆丟錯 | 實驗 | 同上 |
| send | send: 連線(可逆向);label?、payload?(packet/page/box)、tone? | 2400ms | 兩端節點與連線都已出場 | 看不到丟錯 | 實驗 | 同上 |

連線有牆時,send 的封包撞牆彈回消失(終點不閃);沒有牆則抵達終點、終點閃一下。

## 5. 目標(targets)
`window`、`node:<id>`、`link:<from>><to>`、`packet`(只在封包飛行時存在)。

## 6. 狀態與 init/apply
state = 各區域(shown)、各節點(shown、tone、badge、sub、screen、mode)與各連線(shown、blocked、label)。props 的 art、mode、tone、連線端點在 init 驗證。畫面由 ms 與事件的 local 時間算出,不用 CSS 動畫。

## 7. 最小範例
```json
{
  "cast": { "map": { "actor": "arch-map", "props": {
    "nodes": [
      { "id": "a", "label": "甲", "art": "computer", "x": 20, "y": 50, "screen": "$ run", "mode": "term" },
      { "id": "b", "label": "乙", "art": "phone", "x": 80, "y": 50 }
    ],
    "links": [{ "from": "b", "to": "a" }]
  } } },
  "steps": [
    { "show": "map" },
    { "block": "b>a", "label": "擋住" },
    { "send": "b>a", "label": "請求" }
  ]
}
```

## 8. 隱性依賴與危險點
- `actor.ts` 匯出的 `diagram.mount(root, props, options)` 是所有架構圖共用的畫面,`fc3-flow` 也組合它(把自己的狀態換成 `DiagramState`)。改畫法、字級、縮放會同時影響兩個演員;只有組合方用的能力(自訂圖示、狀態文字、線旁標籤、紀錄欄、直線/虛線/剪線、`fit` 換行)不屬於 arch-map 的腳本介面。新的架構圖需求加在這裡,不要另寫一套。
- flat 風格下連線永遠帶箭頭(指向 to),線上的字是掛在線上的小膠囊;被擋住時標籤移到牆與起點之間。兩端節點要大致水平或垂直對齊才會是直線,否則走一個直角彎。
- 物件大小以 1600×900 設計座標為準、依視窗縮放並受 minScale/maxScale 限制;x、y 是畫布實際寬高的百分比(窄視窗時畫布以最小縮放算,實際可用設計寬度變小,物件可能擠,請用 390 寬檢查)。
- 連線上的字:水平線放牆上方、垂直線放右側;斜線可能與節點重疊,需自行調整位置。

## 9. 異動紀錄
- 2026-12-17:新增演員(實驗)。
- 2026-12-17:新增 minScale / maxScale / maxWidth / maxHeight:物件縮放有上限(預設卡片 ≤88px)、整張圖有最大寬高並置中,取代舊的整張圖等比放大。
- 2026-12-17:向下相容擴充:look(flat 平面插畫風格)、zones(虛線圓角區域)、node.tint / labelAt、link.route;預設 look 為 soft,舊腳本畫面不變。

## 機器可讀規範(給 check-script-interface.mjs)
```interface-spec
{
  "actor": "arch-map",
  "status": "experimental",
  "props": { "title": "experimental", "minScale": "experimental", "maxScale": "experimental", "maxWidth": "experimental", "maxHeight": "experimental", "look": "experimental", "zones": "experimental", "nodes": "experimental", "links": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": {
    "appear": { "status": "experimental", "fields": [] },
    "fade": { "status": "experimental", "fields": [] },
    "put": { "status": "experimental", "fields": ["screen", "mode", "badge", "sub"] },
    "light": { "status": "experimental", "fields": ["tone", "badge", "sub"] },
    "block": { "status": "experimental", "fields": ["label"] },
    "unblock": { "status": "experimental", "fields": ["label"] },
    "send": { "status": "experimental", "fields": ["label", "payload", "tone"] }
  },
  "targets": ["window", "node:*", "link:*", "packet"],
  "targetsOpen": false
}
```
