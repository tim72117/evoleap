# air-fryer-3d 介面規範

> 狀態:實驗(新演員;腳本在正式站草稿 tech-news/2-1,尚未發布)    規範依據:actor.ts、model.ts

## 1. 用途
氣炸鍋 3D 互動展示:畫面只有一台機身,底盤可切換(海星導流底盤/平底盤;爆炸展開時另一種底盤的零件擺在機身左側對照),爆炸、剖面、氣流粒子、酥脆度。整個原頁面(3D 畫面、頂部/底部工具列、標籤)掛成演員,學員自由操作。

## 2. 使用概況
統計日 2026-12-22:repo 內沒有腳本檔(腳本放在站上草稿,tech-news 2-1 以 `?draft=1` 預覽);已發布腳本 0 份。

## 3. props(登場設定)
| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| model | string | `https://storage.googleapis.com/shuttle-voice/3d/airfryer/airfryer.v3.glb` | 否 | 實驗 | 模型網址;只接受同站 `.glb` 檔名,或 `https://storage.googleapis.com/shuttle-voice/3d/` 底下的 `.glb`,其餘顯示載入失敗 | `model.ts` pickModelUrl |

## 4. 動作(kinds / steps)
| kind | 欄位 | 語意 | 狀態 |
|---|---|---|---|
| view | `view: true`;全部欄位選填、沒寫沿用上一個狀態:<br>`arrange`(star/flat,機身裝哪一種底盤;`both` 等同 star)、`explode`(布林或 0~1 的展開量)、`section`(剖面)、`flow`(氣流)、`style`(particles/streams/both/smoke/heat 氣流表現)、`speed`(動畫速度 0.2~2)、`play`(布林,暫停/繼續動畫)、`crisp`(0~1,把表面/底面酥脆度設到這個值)、`reset`(布林,重置酥脆度並重設視角)<br>**部分顯示**:`only`(零件 key 陣列,只顯示這些,`null`=全部)、`ghost`(零件 key 陣列,這些淡化成半透明)、`tags`(零件 key 陣列,標出名稱,`null`=回到「展開後全標」)<br>**鏡頭**:`cam`:`{ at, zoom, yaw, pitch, spin }`(at=看哪個零件;zoom=倍率 1 剛好框住;yaw/pitch=視角度數,0/12 約為預設正面略高;spin=自動繞行度/秒,0=停;`null`=回整台)、`focus`(舊欄位 all/fan/basket/plate/drawer,拉開後才推近,新腳本用 `cam.at`)<br>**節奏**:`ms`(這一步的轉場毫秒,展開與鏡頭共用)、`ui`(false 收起工具列,畫面只剩內容)<br>零件 key:panel pcb housing cfan motor shield coil blades guard body basket drawer plate base | 設定 3D 畫面的檢視。不佔時間,不打斷影片(`interrupts` 為 false) | 實驗 |

演員設 `page: true`、`bare: true`(靜態互動時當一般網頁排版、撐滿安全區,不再包卡片)。學員自己按的按鈕在 DOM 內處理;腳本狀態只在改變時才套用到畫面,不會把學員按的結果蓋回去。

## 5. 目標(targets)
`window`。

## 6. 狀態與 init/apply
狀態 `{ layout, explode, section, flow, resets, focus, only, ghost, cam, speed, play, crisp, style, tags, ui, ms }`,起始 `{ star, false, true, true, 0, all, null, [], null, 1, true, null, particles, null, true, null }`;`apply` 把 `view` 步驟的欄位蓋上去(`reset` 讓 resets 加一)。畫面由演員自己的 requestAnimationFrame 跑(粒子、爆炸、酥脆度隨實際時間),不由時間軸決定;隱藏或離開頁面時自動停畫、卸載時釋放 WebGL。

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
- 2026-12-24:`view` 新增 `only`/`ghost`/`tags`(部分顯示、淡化、標名)、`cam`(對零件推近、縮放倍率、視角、自動繞行)、`explode` 可給 0~1、`speed`/`play`/`crisp`/`style`(控制動畫)、`ms`(轉場時間)、`ui`(收起工具列);舊欄位照舊可用。
- 2026-12-25:展示零件時(`only` 有列零件、`cam.at` 指向零件、或舊 `focus` 拉開後)剖面切面暫時不套用,零件完整顯示;回到整台就恢復剖面(`section` 狀態不變)。
- 2026-12-24:畫面只留一台機身,可切換平底盤/海星底盤;展開時另一種底盤零件擺在左側;`arrange: both` 視為 star;起始 layout 改 star。
- 2026-12-23:新增動作 `view`(並排/單看、爆炸、剖面、氣流、重置),讓腳本帶著旁白操作 3D 畫面。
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
  "kinds": { "view": { "status": "experimental", "fields": ["arrange", "explode", "section", "flow", "focus", "reset", "only", "ghost", "cam", "speed", "play", "crisp", "style", "tags", "ui", "ms"] } },
  "targets": ["window"],
  "targetsOpen": false
}
```
