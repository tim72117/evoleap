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
| 預覽播放器 | `PreviewPlayer.tsx`、`captionAt.ts` | 舞台 + 外殼、載入腳本、回報、截圖與操控指令;工具列「字幕」開關(localStorage `editor:captions`,預設關)依 `stage.captions`(展開 demo 後的旁白時間表)用純函式 `captionAt(spans, ms)` 在預覽下方顯示當下字幕,外殼自己的 .vp-cc 在此不啟用 |
| 時間軸 | `Timeline.tsx`、`timelineOps.ts` | 圖層、刻度、播放頭、區塊選取/拖曳/縮放 |
| 角色預覽 | `ActorLab.tsx`、`actorCatalog.ts` | 單獨演一位演員、編輯動作、加入時間軸 |
| 側邊面板 | `panels/*` | 屬性、腳本、素材庫、旁白、轉場、AI·MCP、匯出 |
| MCP | `server/cmd/evoleap/mcp.go`、`livescript.go` | 時間軸、操控、截圖、演員目錄工具 |

## 風格選擇
MCP 送 control `{id, op:'styles', ids?: string[]}`(`ids` 省略 = 全部風格;不存在的 id 會被略過,全部不存在就顯示全部)→ `liveDoc.ts` 直接攔截並呼叫 `editorStore.openStylePicker(ids)`(`PreviewPlayer` 的 control handler 會略過 `styles`)→ `StylePicker.tsx` 彈出視窗(Esc 或點背景關閉),使用者點卡片選取、按「就用這個風格」→ `POST /api/live-script/style-choice`,body `{id, name, guide}`(JSON),成功後關閉並顯示短提示,失敗在視窗內顯示錯誤。頂列與 AI·MCP 面板也有手動「選擇風格」按鈕(開全部風格)。
檔案:`styleCatalog.ts`(10 種內建風格與給 AI 的 guide)、`stylePreviews.tsx`(每種風格的 SVG 預覽,統一範例「狐狸、小房子、太陽、雲」)、`StylePicker.tsx` / `.module.css`。狀態在 `ui.stylePicker`(`{open, ids?}`,`reset()` 會重設)。

## 頂層場景與草稿
- 頂層 `scenes[]`(通用場景):編輯器載入腳本時由 `previewDemos.ts` 的 `expandDemos` 呼叫 `studio/interactive/sceneNormalize.ts` 的 `normalizeScenes`,把頂層場景分配回包住 `from` 的步驟;`from`/`to` 須在同一步驟(跨步驟報錯)。格式與限制見 `web/src/live/README.md`「頂層 scenes(通用場景)」。
- 從草稿載入、寫入草稿(**進行中**,後端 `livedraft.go` 尚未完成,契約):`POST /api/live-projects/from-draft {path|id, source?, name?}` 建立專案並記住來源 `{path,scriptId,kind,baseHash}`;`POST /api/live-projects/{id}/save-draft {path?, force?}` 只寫草稿,草稿載入後被改過回 409 `draft_conflict`,頂層場景錯誤回 400。前端包裝 `draftApi.ts`(`DraftApiError.isConflict`、`needsPath`)、介面 `DraftSave.tsx`。

## 專案檔
腳本旁邊另有一份「專案檔」(製作設定,**不是播放內容,不進腳本**):`style`(風格 id/名稱/guide/色票)、`audience`(程度、年齡層、語系)、`brand`(logo 素材、浮水印、片頭、片尾)、`notes`(備註,≤4000 字),頂層欄位白名單,另有 `schema: 1`。AI 作畫與寫旁白前會先讀它;腳本只管「演什麼」,專案檔管「怎麼做、給誰看」。
- 端點:`GET /api/live-project` → `{version, project}`;`PUT` `{project}` 整份取代;`PATCH` `{set:{…}}` 頂層欄位淺合併(值 `null` 刪除該欄位,內層物件整個取代);回應皆 `{version, project}`,錯誤 `{code, message}`。
- 推播:SSE `script` 事件的 snapshot 多帶 `project` 與 `projectVersion`。腳本版本沒變、只有 `projectVersion` 變 = 專案檔被 MCP 或別的分頁改了,**不重新載入腳本、不動復原堆疊與舞台**。風格選擇確認時後端自己把選擇寫進 `project.style`,前端只要在 style-choice 的 body 多帶 `palette`。
- 前端:`editorStore.project` / `projectVersion` / `projectError`、`receiveProject(project, version)`(只收較新版本;非自己送出的會在異動紀錄記「MCP 修改專案設定:風格、備註」並顯示短提示)、`saveProject(patch)`(PATCH,依序排隊;失敗保留原值並設 `projectError`)。`liveDoc.ts` 的 `patchProject` 負責呼叫。介面是左側「專案」頁籤(`panels/ProjectPanel.tsx`)。

## 多專案
一個「專案」= 一支影片(各自有腳本、素材、影片設定檔),每位登入會員(各用自己的專案庫;非管理員目前只開放 svg 演員、不能建立網頁素材、不能讀寫站內腳本草稿)可建立多個。專案存在資料庫,伺服器記憶體是工作副本(閒置 15 分鐘且寫回完成後釋放,下次用到再讀)。**沒有「目前專案」**:編輯器開啟時是「選擇專案」畫面,選了才顯示,換專案 = SSE 帶新的 `?project=<id>` 重連;每個內容請求都帶 `?project=`。原本左側的「專案」頁籤(風格/對象/品牌/備註)改名「影片設定」,只管單支影片的製作資訊;「專案」一詞留給多專案。

- 推播:SSE `script` 事件的 snapshot 多帶 `docId`(這條連線顯示的專案)、`docName`、`docs`(`[{id,name}]`,建立順序)。SSE 不帶 project 時只收 `docs`(專案清單)與 `auth_request`/`auth_resolved`(AI 要改非畫面專案的授權提示與收回)事件。建立/改名/刪除會對所有連線推更新(顯示專案的連線收 snapshot,版本不變;選擇畫面的收 `docs`)。
- 端點:`GET /api/live-projects` → `{items:[{id,name,steps,version,createdAt,updatedAt,styleName}]}`;`POST /api/live-projects {name?, inherit?, from?}` 建立(不切換)回 `{id, items}`;`PATCH /api/live-projects/{id} {name}` 改名;`DELETE /api/live-projects/{id}`(最後一個也可刪,專案庫可以是空的)。錯誤 `{error,message}`。上限 20 個、名稱 ≤60 字。`POST /api/live-script/auth {requestId, allow, connId?}` 回答授權。
- store:`docId` / `docName` / `docs` / `docItems`(清單摘要,打開切換器時抓)/ `projectsError` / `projectsBusy`;動作 `createDoc(name?, inherit?)`、`openDoc(id)`、`renameDoc(id, name)`、`deleteDoc(id)`、`loadDocItems()`。動作用單一旗標防連點,成功後不自己改狀態,靠 SSE 的 `docId` 變化驅動。
- 切換流程:`liveDoc.ts` 收到 snapshot 先呼叫 `receiveDoc(docId, docName, docs)`。第一次收到 docId 只是初始載入;同 docId 只更新名稱與清單;docId 變了 = `switchReset`:清掉選取、復原/重做、編輯佇列與待送狀態、異動紀錄、場景提示與呼吸燈、影片設定檔狀態、風格選擇視窗,播放位置回 0;保留連線、專案清單與介面偏好(分頁、方向、縮放)。接著腳本與影片設定照第一次載入收,**不產生「MCP 修改了…」異動紀錄或提示、不自動切窗格**。
- 新專案沒勾「沿用目前風格」:建立成功後自動開風格選擇視窗(切過去後才開,避免被重置關掉)。
- 介面:頂列 `ProjectSwitcher.tsx`(名稱 ▾ → 清單:整列切換、改名、刪除兩段確認、＋新專案)。

## MCP 正在製作的呼吸燈

MCP(外部來源)改了某個部位時,該部位的介面出現柔和的呼吸燈(#7a82ff 半透明外框+光暈,約 1.8 秒一週期),最後一次相關變更後 3 秒再用 0.5 秒淡出。不改協定,前端自己比對新舊版本判斷(`mcpActivity.ts` 的 `touchedKeys`);只在 `source === 'mcp'`(非本機編輯送出中/剛完成 1.5 秒內)時才亮。狀態在 `editorStore.mcpActivity`(key → 結束時間),元件用 `useMcpGlow(key, inset?)` 取 class,樣式在 `mcpGlow.module.css`。

**演員圖層列**:MCP 新增或修改腳本 `cast` 裡的演員時,時間軸對應的圖層列標籤(左側)閃爍 `PULSE_MS`(8 秒,金黃色,沿用場景色塊的閃爍風格)。`castDiff.ts` 的 `diffCast` 用鍵排序後的 JSON 比對新舊 cast,回傳 `changed`(新增或內容改變,要閃)、`added`、`removed`(刪除的不閃,供異動紀錄);只在 `source === 'mcp'` 時把 `changed` 記進 `editorStore.actorFlash`(代號 → 時間戳,60 秒清理),本機編輯不記。`timeline/useActorPulse.ts` 回傳 `(id) => boolean`,`ActorRows` 對成立的列加 `actorPulse` class。

**新增場景的撐開動畫**:MCP(`source === 'mcp'`)讓場景數增加時,時間軸把新場景「塞」進去:新場景色塊寬度從 0 長到完整寬度並淡入,插入點之後的東西(場景、旁白、章節、舞台與演員圖層的區塊)從往左 `shift` 的位置滑回原位,約 700ms、緩動平順。`insertAnim.ts` 的 `planInsertAnim(prev, next, changes)` 是純函式(有測試):用 `diffScenes` 的 `added` 在新時間軸找出新場景,`at` = 最早新場景的起點,`shift` = 時間軸變長的量(上限為新場景總長),舊版時間軸是空的(初次載入)回 null。時間軸是腳本到達之後才由預覽載入重算,所以 `timeline/useInsertAnim.ts` 在 `timeline` 換新時,拿上一份時間軸與最新一筆 `sceneChanges` 算計畫(每筆異動只播一次,超過 15 秒的視為過期),再用 Web Animations API 對帶 `data-t`(起點毫秒)的元素播動畫;位移量一律是 `msToPx(shift, pps)`,所以跟著目前縮放,結束後自動還原、不擋操作。本機編輯、初次載入、`prefers-reduced-motion` 都不播;刪除場景不動畫。
- 步驟:用共同前後綴找出被改區段 → 時間軸該步區塊(`step:i`)、腳本面板該列、屬性面板、時間軸與腳本分頁;改動幾乎整份(≥60% 且 ≥4 步,如 live_set_script)則只亮時間軸與腳本面板整體。
- 場景差異 → 場景;角色 define 差異 → 角色預覽;素材差異 → 素材庫;專案檔欄位 → 影片設定(含風格欄位則風格按鈕);換專案/改名 → 專案切換器;live_open_style_picker → 風格按鈕。
- 每次都同時亮「AI · MCP」並在頂列顯示「AI 正在製作:<部位>」。分頁按鈕也亮(面板不在目前分頁時看得到)。
- `prefers-reduced-motion: reduce` 改靜態外框;不影響 pointer-events。關閉:在 `glowPatch`/`markMcp` 不寫入即可(或把 `GLOW_MS` 設 0)。

## 佈景(scenery/)

屬性面板沒選任何東西時是「佈景(整片)」;選到換景步驟(或章節格式的場景)時是該次換景。時間軸的「佈景」列顯示各段佈景與淡化,點一段即可編輯。
滑桿拖動時用 `stage.previewScenery` 直接換畫面(不寫入、不重新載入),放開才寫入(一筆復原紀錄)。寫入前檢查整支影片每一景仍合法。
只提供內建場景組;散佈物件只能調腳本裡已有的(數量/間距、深度、飄移與落下速度)。
