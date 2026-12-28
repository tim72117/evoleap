# 影片編輯器(會員空間 /member/editor)

使用者建立影片的介面。和 MCP 共用同一份後端即時腳本(`server/internal/api/livescript.go`):編輯器改完整份腳本 PUT 回去,後端推新版本,
預覽、時間軸、MCP 看到的永遠是同一份。

## 版面
```
┌ 頂列:連線、版本、復原/重做、方向、角色預覽開關 ─────────────────────────┐
│ 左面板(腳本｜素材庫*｜旁白*｜轉場*) │ 預覽播放器 │ 右面板(屬性｜角色預覽｜AI·MCP*｜匯出*) │
├ 時間軸:左邊圖層(演員表),右邊刻度尺、章節、旁白、各演員的步驟區塊、播放頭 ──────────┤
```
\* = 模擬(之後取捨)。

## 區塊與負責檔案(只透過 `editorStore` 溝通,不互相引用)
| 區塊 | 檔案 | 說明 |
|---|---|---|
| 頁面骨架 | `VideoEditorPage.tsx` | 版面、分頁、連線 |
| 共用狀態 | `contract.ts`、`editorStore.ts`、`liveDoc.ts`、`timelineModel.ts` | store、存檔、後端連線、時間表整理 |
| 預覽播放器 | `PreviewPlayer.tsx` | 舞台 + 外殼、載入腳本、回報、截圖與操控指令 |
| 時間軸 | `Timeline.tsx`、`timelineOps.ts` | 圖層、刻度、播放頭、區塊選取/拖曳/縮放 |
| 角色預覽 | `ActorLab.tsx`、`actorCatalog.ts` | 單獨演一位演員、編輯動作、加入時間軸 |
| 側邊面板 | `panels/*` | 屬性、腳本、素材庫、旁白、轉場、AI·MCP、匯出 |
| MCP | `server/cmd/evoleap/mcp.go`、`livescript.go` | 時間軸、操控、截圖、演員目錄工具 |

## 風格選擇
MCP 送 control `{id, op:'styles', ids?: string[]}`(`ids` 省略 = 全部風格;不存在的 id 會被略過,全部不存在就顯示全部)→ `liveDoc.ts` 直接攔截並呼叫 `editorStore.openStylePicker(ids)`(`PreviewPlayer` 的 control handler 會略過 `styles`)→ `StylePicker.tsx` 彈出視窗(Esc 或點背景關閉),使用者點卡片選取、按「就用這個風格」→ `POST /api/live-script/style-choice`,body `{id, name, guide}`(JSON),成功後關閉並顯示短提示,失敗在視窗內顯示錯誤。頂列與 AI·MCP 面板也有手動「選擇風格」按鈕(開全部風格)。
檔案:`styleCatalog.ts`(10 種內建風格與給 AI 的 guide)、`stylePreviews.tsx`(每種風格的 SVG 預覽,統一範例「狐狸、小房子、太陽、雲」)、`StylePicker.tsx` / `.module.css`。狀態在 `ui.stylePicker`(`{open, ids?}`,`reset()` 會重設)。

## 專案檔
腳本旁邊另有一份「專案檔」(製作設定,**不是播放內容,不進腳本**):`style`(風格 id/名稱/guide/色票)、`audience`(程度、年齡層、語系)、`brand`(logo 素材、浮水印、片頭、片尾)、`notes`(備註,≤4000 字),頂層欄位白名單,另有 `schema: 1`。AI 作畫與寫旁白前會先讀它;腳本只管「演什麼」,專案檔管「怎麼做、給誰看」。
- 端點:`GET /api/live-project` → `{version, project}`;`PUT` `{project}` 整份取代;`PATCH` `{set:{…}}` 頂層欄位淺合併(值 `null` 刪除該欄位,內層物件整個取代);回應皆 `{version, project}`,錯誤 `{code, message}`。
- 推播:SSE `script` 事件的 snapshot 多帶 `project` 與 `projectVersion`。腳本版本沒變、只有 `projectVersion` 變 = 專案檔被 MCP 或別的分頁改了,**不重新載入腳本、不動復原堆疊與舞台**。風格選擇確認時後端自己把選擇寫進 `project.style`,前端只要在 style-choice 的 body 多帶 `palette`。
- 前端:`editorStore.project` / `projectVersion` / `projectError`、`receiveProject(project, version)`(只收較新版本;非自己送出的會在異動紀錄記「MCP 修改專案設定:風格、備註」並顯示短提示)、`saveProject(patch)`(PATCH,依序排隊;失敗保留原值並設 `projectError`)。`liveDoc.ts` 的 `patchProject` 負責呼叫。介面是左側「專案」頁籤(`panels/ProjectPanel.tsx`)。

## 多專案
一個「專案」= 一支影片(各自有腳本、素材、影片設定檔),每位管理員可建立多個並切換目前開啟的專案,全放伺服器記憶體。原本左側的「專案」頁籤(風格/對象/品牌/備註)改名「影片設定」,只管單支影片的製作資訊;「專案」一詞留給多專案。

- 推播:SSE `script` 事件的 snapshot 每則多帶 `docId`(目前專案)、`docName`、`docs`(`[{id,name}]`,建立順序)。換專案時 `docId` 變、腳本版本號重新算(可能和舊專案相同或更小),所以前端**用 `docId` 判斷換專案,不能只看 version**。建立/改名/刪除也會推一則 snapshot(版本不變,docs 或 docName 變)。
- 端點:`GET /api/live-projects` → `{current, items:[{id,name,steps,version,createdAt,updatedAt,styleName}]}`;`POST /api/live-projects {name?, inherit?}` 建立並切換;`POST /api/live-projects/{id}/open` 切換;`PATCH /api/live-projects/{id} {name}` 改名;`DELETE /api/live-projects/{id}`。回應都是清單格式,錯誤 `{code,message}`。上限 20 個、名稱 ≤60 字、只剩一個不能刪。
- store:`docId` / `docName` / `docs` / `docItems`(清單摘要,打開切換器時抓)/ `projectsError` / `projectsBusy`;動作 `createDoc(name?, inherit?)`、`openDoc(id)`、`renameDoc(id, name)`、`deleteDoc(id)`、`loadDocItems()`。動作用單一旗標防連點,成功後不自己改狀態,靠 SSE 的 `docId` 變化驅動。
- 切換流程:`liveDoc.ts` 收到 snapshot 先呼叫 `receiveDoc(docId, docName, docs)`。第一次收到 docId 只是初始載入;同 docId 只更新名稱與清單;docId 變了 = `switchReset`:清掉選取、復原/重做、編輯佇列與待送狀態、異動紀錄、場景提示與呼吸燈、影片設定檔狀態、風格選擇視窗,播放位置回 0;保留連線、專案清單與介面偏好(分頁、方向、縮放)。接著腳本與影片設定照第一次載入收,**不產生「MCP 修改了…」異動紀錄或提示、不自動切窗格**。
- 新專案沒勾「沿用目前風格」:建立成功後自動開風格選擇視窗(切過去後才開,避免被重置關掉)。
- 介面:頂列 `ProjectSwitcher.tsx`(名稱 ▾ → 清單:整列切換、改名、刪除兩段確認、＋新專案)。

## MCP 正在製作的呼吸燈

MCP(外部來源)改了某個部位時,該部位的介面出現柔和的呼吸燈(#7a82ff 半透明外框+光暈,約 1.8 秒一週期),最後一次相關變更後 3 秒再用 0.5 秒淡出。不改協定,前端自己比對新舊版本判斷(`mcpActivity.ts` 的 `touchedKeys`);只在 `source === 'mcp'`(非本機編輯送出中/剛完成 1.5 秒內)時才亮。狀態在 `editorStore.mcpActivity`(key → 結束時間),元件用 `useMcpGlow(key, inset?)` 取 class,樣式在 `mcpGlow.module.css`。
- 步驟:用共同前後綴找出被改區段 → 時間軸該步區塊(`step:i`)、腳本面板該列、屬性面板、時間軸與腳本分頁;改動幾乎整份(≥60% 且 ≥4 步,如 set_live_script)則只亮時間軸與腳本面板整體。
- 場景差異 → 場景;角色 define 差異 → 角色預覽;素材差異 → 素材庫;專案檔欄位 → 影片設定(含風格欄位則風格按鈕);換專案/改名 → 專案切換器;open_style_picker → 風格按鈕。
- 每次都同時亮「AI · MCP」並在頂列顯示「AI 正在製作:<部位>」。分頁按鈕也亮(面板不在目前分頁時看得到)。
- `prefers-reduced-motion: reduce` 改靜態外框;不影響 pointer-events。關閉:在 `glowPatch`/`markMcp` 不寫入即可(或把 `GLOW_MS` 設 0)。
