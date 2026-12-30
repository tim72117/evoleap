# Changelog

格式參考 [Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/)；版號採語意化版本（0.x 階段：不相容變更升 minor）。

## [0.114.0] - 2026-12-30

**舞台佈景(場景組)、課程編制文件、聖誕花圈 3D 演員,以及會員空間改版與學習計畫。** 沒有移除或改名的公開 API 與 MCP 工具。新增資料表 `course_docs`、`scenery_sets`、`scenery_set_versions`,伺服器啟動時自動建立並寫入內建四組場景組,不用手動步驟。部署後 MCP 用戶端要重新載入工具清單。

### 新增

- 課程封面:「校園創業實驗室」「我的第一本 AI 故事書」「天氣偵探社」(對應課程目前只建在開發機)。
- 舞台佈景:腳本頂層 `scenery` 把舞台底色換成佈景(分層、景物、飄移與搖擺),沒寫的課畫面不變;步驟、`demo`、場景可中途換景或換色調(交叉淡化,`mid` 換頁時直接換),章節格式寫在場景的 `scenery`。
- 場景組存資料庫,版本只增不改,腳本以 `id@版本` 引用;內建四組(含波波公園、餐桌)。會員可建私人組(有配額,每分鐘最多寫入 30 次),官方組只有管理員能建。端點 `/api/scenery-sets`、`/api/live-script/scenery`、`/api/admin/scenery-export`、`/api/admin/scenery-import`。
- MCP 工具 `live_get_scenery`、`live_set_scenery`、`scenery_list`、`scenery_get`、`scenery_create`、`scenery_update`、`scenery_archive`、`scenery_set_visibility`(管理員)、`scenery_preview`;CLI `evoleap scenery get`;腳本檢查規則 `scenery-valid`。
- 影片編輯器:佈景面板、官方/我的場景組挑選、時間軸佈景列、升級版本。
- `bobo` 演員 `backdrop: false`:公園、餐桌改用舞台佈景當背景。
- 課程編制文件(管理員):`/api/admin/docs`,MCP 工具 `docs`、`doc_save`(局部編輯、版本防衝突)。
- 新演員 `craft-wreath`(實驗):聖誕花圈 3D 手作台;旁白語音設定檔 `campus`。
- 聖誕花圈手作課的課程封面(`craft`、`craft/1.1`、`craft/1.2`)。
- 會員空間「學習計畫」(`/member/planner`):月曆加一週時間表排每週學習時段。目前只存在瀏覽器(每位會員一份),不跨裝置。
- 2D 動畫引擎與視差模組(`web/src/anim/`、`web/src/parallax/`),canvas MCP 的 `anim_*` 工具。

### 變更

- 會員空間改版:全寬、拿掉頭像,改成一行問候、純文字分頁列與無框卡片。
- 發布課程腳本時檢查場景組引用:只能引用存在的官方場景組,私人組或寫錯的引用會擋下。
- 備份(`backup export`、`server/backup/gcs.mjs`)、`db pull`、`catalog init` 帶全部場景組與版本,**包含會員私人組**(bucket 不可公開)。
- 本機 `db pull` 前要先用這版重啟本機後端(舊版沒有場景組匯入端點,會中止)。

### 安全

- 佈景的 svg 改為解析後白名單檢查,擋掉用實體、CSS 跳脫、`image-set` 繞過外部資源限制的寫法。

### 已知限制

- 遠端 MCP(`/mcp`)的 `docs`、`doc_save` 會回 404(行程內呼叫沒有註冊 `/api/admin/docs`),目前只能用 stdio 版 `evoleap mcp`。

## [0.113.1] - 2026-12-29

0.113.0 的部署被測試擋下(e2e 與 Go 測試失敗),沒有上線;這版是同樣的功能加上測試修正,**請用 0.113.1 部署**,不相容變更見 0.113.0。

### 修正

- 本機 `-open-studio`(不用登入)的即時腳本路由改包裝後會 401:現在 `-open-studio` 下和以前一樣不用登入、每個人都當管理員。
- 即時腳本 e2e(`live-script.spec.ts`)改成先建專案、用 `?project=` 操作。
- `TestLiveEvictIdle` 不再受背景寫回計時影響(改成直接標記待寫回的專案)。

## [0.113.0] - 2026-12-29

**影片編輯(即時腳本、編輯器、MCP 工具)拿掉「目前專案」、開放給登入會員(只開放 svg 演員)、工具改名並延遲載入。** 不相容變更:MCP 工具改名、後端 API 一律要帶專案 id。沒有新增資料表;`live_user_state.current_project_id` 不再讀寫。部署時 MCP 用戶端要重新載入工具清單(Claude Code 重啟或重新連線)。

### 不相容變更

- 沒有「目前專案」:`/api/live-script/*`、`/api/live-project` 都要 `?project=<id>`(沒帶 400 `project_required`、找不到 404 `project_not_found`);`GET /api/live-projects` 回 `{items}`(不再有 `current`);`POST /api/live-projects` 回 `{id, items}` 且不切換;移除 `POST /api/live-projects/{id}/open`;專案庫可以是空的(不再自動補「未命名影片」)。
- MCP 工具改名:影片編輯工具加 `live_` 前綴(例如 `get_live_script` → `live_get_script`、`screenshot_live` → `live_screenshot`、`load_draft_script` → `live_load_draft_script`、`list_actors` → `live_list_actors`,共 43 個);練習場 `current_lesson` → `practice_current_lesson`、`create_file`/`edit_file`/`delete_file` → `git_create_file`/`git_edit_file`/`git_delete_file`、`gitignore_add`/`gitignore_remove` → `git_ignore_add`/`git_ignore_remove`、`reset_playground` → `git_reset_playground`;移除 `open_live_project`。作用在專案內容的工具都要帶必填 `project`。

### 新增

- 開放給所有登入會員(各用自己的專案庫):非管理員目前只開放 svg 演員(403 `actor_admin_only`)、不能建立網頁素材 html(403 `html_admin_only`)、不能讀寫站內腳本草稿(`from-draft`、`save-draft` 與 `live_load_draft_script`、`live_save_draft_script` 仍只有管理員)。
- 授權提示:AI(MCP 或 CLI 權杖)要改不是編輯器畫面上顯示的專案時,編輯器跳提示請使用者允許(只有寫入需要,效力為使用者的頁面期間;換專案、切分頁的重連有 8 秒寬限);拒絕或 60 秒沒回應 403 `not_authorized`,沒開編輯器 409 `page_not_open`,需要頁面回報的動作專案沒顯示 409 `project_not_displayed`;請求結束時推 `auth_resolved` 收回提示。
- 編輯器開啟時是「選擇專案」畫面(SSE 不帶 project,只收專案清單與授權請求),選了專案才顯示;顯示中的專案被刪或重連 404 時回選擇畫面。
- MCP 工具延遲載入:連線只列入口工具(`live_list_projects`、`live_create_project`、`live_load_draft_script`、`live_rename_project`、`live_delete_project`、`live_list_actors`,遠端加 `practice_current_lesson`),呼叫前三者後才展開其餘並推 `list_changed`(遠端與 stdio 都支援);遠端 `tools/list` 展開前約 5KB(原約 65KB)。
- 工具說明加演員拆分準則;腳本檢查規則 `svg-attrs`(svg 演員屬性名稱);svg 矩形認得 `width`/`height`。
- 專案庫閒置回收:寫回完成、沒有頁面連著、閒置 15 分鐘後從記憶體釋放,下次用到再從資料庫讀(資料庫是正本)。

### 修正

- 授權請求在換專案或切分頁重連時不再失敗或失效;顯示中專案在分頁隱藏期間被刪,回來不再卡在重連。

## [0.112.1] - 2026-12-29

### 變更

- `ai-agent/1.1-ai` 剪片課的專屬封面(指令 → 剪輯台),取代自動海報。

## [0.112.0] - 2026-12-29

**實戰課的課程專頁、章節格式的課程腳本,以及影片編輯器(製片介面)。** `/projects/video-editor` 實戰頁改為單課的課程專頁(舊網址 302 轉址);討論區的 board 由固定的 `video-editor` 改為課的固定 key,舊留言不會帶過去。沒有新增資料表。部署前,正式站讀不懂章節格式的腳本:要先部署再發布這種格式的課。

### 新增

- 課程專頁 `/courses/<課>/<單課>/project`(腳本寫 `page` 才有):影片、成品下載、版本歷程、討論區;`GET /api/lesson-page`,卡片封面連到專頁。
- 課程腳本的章節格式:`chapters → scenes → content`,場景裡直接寫台詞 `lines` 與 `speakers`;場景走位 `blocking`;播放條與時間軸以章節分段。
- 章節操作 API 與 MCP 工具(`add_live_chapter`、`set_live_chapter`、`remove_live_chapter`、`move_live_chapter`)、腳本檢查規則 `lesson-page`。
- 影片編輯器:章節清單(拖曳排序、跨章節搬移)、場景與台詞編輯、走位表單、時間軸縮放記在瀏覽器。
- 通用場景 `scenes[]`、草稿單場景 API、局部讀寫 MCP 與寫入時檢查、編輯器字幕開關與場景插入動畫。
- 研發基地路徑改為 `/base`、討論區、會員區「我的影片」、MCP 製作中呼吸燈、ai-agent 1.1 的剪片示意頁。

### 修正

- 編輯器復原不再覆蓋 AI、MCP 或別處後來做的修改。
- 章節格式腳本的時間軸插入、點選場景;換場景時欄位內容不再串場;「長度 ms」打錯不再刪掉原值。
- `TestSceneStructure` 的 demo id 重複案例改成符合現行規則(只有被場景指到的重複 id 才報錯)。
- 即時腳本的端對端測試改用 `skip_check` 寫入錯誤步驟(寫入時檢查現在會擋下)。
- 編輯器預覽套用版面與走位;課程專頁影片框內不再出現「課程專頁」按鈕。

### 移除

- `web/src/projects/`(獨立的剪片實戰頁與其 SEO 頁面設定)、動手練習頁 `studio/practice`。

## [0.111.0] - 2026-12-27

**新增 make-course/1 的三個示意頁、專屬封面與網頁內小演出機制（evo.miniShow／evo.mark）。** 沒有移除或改名的公開符號，沒有資料庫變更；browser 演員的 script.js 只是多收一個 `evo` 參數，舊素材不受影響。

### 新增

- `web/src/live/actors/browser/miniShow.ts`：`evo.miniShow` 小演出機制，在示範網頁裡用真的演員（bobo）渲染一小段，按播放才演；三個步驟逐字取自真實腳本 bobo-bath。
- browser 演員 script.js 的第二個參數 `evo`：`evo.mark`／`evo.unmark` 互動提示（沿用 `mark.ts` 的圈選閃動，尊重減少動態偏好）、`evo.miniShow`。
- 三個示意頁 `mk-script`、`mk-editor`、`mk-enter`（`content/live/guide/site/`）：依真實登入頁、會員空間、影片編輯器畫面還原。
- `web/src/courses/covers/make-course/1.tsx` 與 `1.module.css`：專屬卡片封面，標題「使用 evoleap 製作自己的動畫」、副標「用 AI」。

### 修正

- `actor.ts`：換頁（`load`）與離開頁面時清掉小演出與圈選計時器；`destroy` 改為無條件提供（`stageCues.test.ts` 的預期同步更新）。
- `actors/browser/INTERFACE.md`：補上 script.js 的 `evo` 參數說明。

## [0.110.3] - 2026-12-26

**首頁課程清單新增 claude-code/12-ai 的專屬卡片封面。** 沒有移除或改名的公開符號，沒有資料庫變更；只新增兩個封面檔，由 `covers/index.ts` 的 `import.meta.glob` 自動註冊，其他課的封面不受影響。

### 新增

- `web/src/courses/covers/claude-code/12-ai.tsx` 與 `12-ai.module.css`：主標「想讓 AI 直接整理 Notion？」、副標「用 Claude Code 跨資料庫整理、寫週報」、標籤 Notion／MCP／Claude Code，插圖為 AI 對話泡泡加小型任務資料庫表格；桌機格狀與手機直列兩種版面。文案依「問題？做法」的 SEO 寫法。

## [0.110.2] - 2026-12-26

**claude-code/12-ai 課程改為連接 Notion 雲端 MCP 所需的 6 個示意網頁。** 沒有移除或改名的公開符號，沒有程式碼與資料庫變更；只新增網頁資料夾，不影響既有課程。課程腳本存在正式站草稿，不在版本庫，且尚未發布。

### 新增

- `web/src/content/live/claude-code/site/` 新增 Notion 擬真示意頁：`cc-mcp-notion-auth`（授權）、`cc-mcp-notion-db`（任務資料庫讀寫）、`cc-mcp-notion-tasks`、`cc-mcp-notion-meetings`、`cc-mcp-notion-issues`、`cc-mcp-notion-report`（複雜示範：跨表整理出週報）。只用示意資料與 demo-user，網頁只用 max-width 斷點、無動畫。

## [0.110.1] - 2026-12-25

**腳本檢查器認得 `device`、`photo-album` 等用常數命名的演員。** 沒有移除或改名的公開符號；之前這些演員在檢查器被誤報 `unknown-actor`，擋住含手機外框的課程（如 profit/1.15-ai）發布。

### 修正

- 規格產生腳本（`gen-interface-spec.mjs`）的演員名稱掃描除了 `name: '字串'`，也認 `name: 常數`；`knownActors` 補上 `device`、`photo-album`、`ipad`、`ipad-screen`、`iphone-screen`、`player`。
- 檢查器新增：包覆演員（`device`、`ipad`、`phone-frame`、`player`）裡被包的演員不存在報 `unknown-actor`（路徑如 `/cast/ph/props/actor`）；`device` 的值只能是 `auto`、`mac`、`ipad`、`iphone`，其他報 `unknown-prop`（選項清單 `PROP_ENUMS` 輸出到 `spec.json` 的 `propEnums`，需與前端 `DEVICE_MODES` 手動保持一致）。

## [0.110.0] - 2026-12-25

**課前封面（`cover`）、舞台決定浮動工具層級、瀏覽器演員 `fullWidth`、手機相簿演員 `photo-album`、氣炸鍋 3D 新增底盤與氣流表現，以及 profit 課程的 tripace 模擬頁面。** 沒有移除或改名的公開符號，沒有資料庫變更；沒有 `cover` 的腳本與沒寫 `stack` 的腳本行為不變。**行為變更**：包覆演員只轉送 inner 事件、card 模式換頁不再淡入（見下）。

### 新增

- 課前封面：腳本頂層選填 `cover`（`art`、`label`、`title`、`subtitle`、`play`），學員進單課、按下播放前看到一張整塊可按的畫面，按下才開始播放（手機才有聲音）；載入完成前顯示「載入中」。目前只有兒童課播放器接了封面；有續播進度或已播過就不再蓋。邏輯在 `live/cover.ts`、元件在 `live/cover/`；插圖 `kids-tree` 用在 kids/0.2。
- 腳本檢查器規則 `cover-valid`（structure）：檢查 `cover` 格式與 `art` 是否在內建清單；新增 `cover_arts_sync_test.go`，確認 server 的封面名稱清單與前端 `COVER_ART_NAMES` 同步。
- 舞台決定浮動工具層級：演員可宣告 `floating`（目前是 `ai-assistant` 的浮動面板），外框 z 由舞台算成「所有基底當下最大 z + 1」，腳本 z 只排浮動工具彼此順序；影片與互動模式一致。刻意要基底蓋住時在該 cast 寫 `"stack": "free"`；檢查器 `cast.stack` 只認 `"free"`，其他值報 `cast-shape` 錯誤。
- 瀏覽器演員 `fullWidth`：只對 `look: card` 且 `width: desktop`，網頁版面寬度等於視窗實際寬度、不封頂 1280；沒寫維持原狀。
- 手機相簿演員 `photo-album`：iOS 26 玻璃風格，動作 `scroll`、`pick`、`upload`；詳見其 `INTERFACE.md`。
- 氣炸鍋 3D：畫面只留一台機身並可切換海星導流／平底盤、新海星底座與漩渦氣流、尾流與亮度調整、氣流表現切換（粒子／流線／兩者／煙霧／熱浪）；`view` 新增 `focus`、`only`、`ghost`、`tags`、`cam`、`speed`、`play`、`crisp`、`style`、`ui`、`ms` 等欄位；剖面預設開（先前兩個 commit 已提交，此版一併發布）。
- 首頁（課程列表）篩選條件改放網址，重新整理與分享連結會保留；新增首頁封面 kids/0.2（改版）與 profit/1.15-ai。
- profit 課程的 tripace 模擬頁面：從 `full-course/site` 搬到 `web/src/content/live/profit/site/`（含新增的 kk 系列頁面）；`full-course` 底下已不再使用的 tp 系列頁面同步移除。

### 變更

- 包覆演員（wrapActor）只轉送 inner 事件，不再把自己的事件送進 inner。
- 瀏覽器演員 card 模式換頁不淡入：舞台時間停住（互動期間、暫停）時整頁不會卡在發白的 0.15。
- 瀏覽器演員寬度轉場：前後寬度各自算一次再插值，phone／tablet → desktop 不再第一幀就跳到全寬。
- 氣炸鍋 3D 展示零件（`only` 等）時剖面暫時關閉。

### 修正

- 課前封面載入卡住：腳本與時間軸載好之前以 `progressGate` 擋住按鈕，避免按下後沒反應。
- 檢查器 `cover` 欄位順序固定，輸出穩定。

### 已知限制

- 封面只有兒童課播放器（`KidsPlayer`）接上，`LivePlayer`、`InteractiveScenePage` 會忽略 `cover`。
- `photo-album` 與 `fullWidth` 為實驗階段，尚未有已發布課程使用；手機實機排版未逐課驗證。

## [0.109.1] - 2026-12-24

**修正 0.109.0 的迴歸:互動示範先寫 `yield: true`、後寫 `yield: {fade: true}` 時,整個互動演員載入失敗(「layout.yield 不認得「on」」)。** 沒有不相容變更、沒有資料庫變更;0.109.0 尚未部署到正式站。

### 修正

- 退避合併的內部欄位 `on` 不再外洩:`mergeSpec` 不再合併 yield,示範引擎(`stageCarry`)重送時把退避狀態拆成獨立的 `{yield:true}`(有淡化再加 `{yield:{fade:true}}`)步驟;使用者自己寫 `{on:true}` 仍會被檢查擋下。
- 新增 `yieldCarry.test.ts`:重送步驟與每 50ms 的場景畫面都要通過佈局檢查(含真實 `tech-news/1.2` 版本,檔案不存在時略過)。

## [0.109.0] - 2026-12-24

**浮動工具退避改為「有起訖、淡化另有開關」並分級判定面板演出、腳本檢查器新增「結構與參數」規則(前後端共用同一份規格)、時間軸探針。** 沒有資料庫變更。**行為變更**:`layout.yield` 的視覺語意改了(見下);腳本檢查的新規則預設啟用,會影響 Run / Select / API 的檢查結果(上傳 `draft-push` / `publish` 本身不會自動執行檢查)。

### 新增

- 退避有起訖:`yield: true` 開始、`false` 結束(同時清除淡化);在下一個 `checkpoint` 步驟開始(時間軸)或場景切換清掉回應(互動)時自動結束。淡化是另一個開關 `yield: {"fade": true|false}`,退避進行中才有效,不結束退避。
- 面板演出分三級決定退避是否復原:被動(逐字稿、通知、切分頁、語音帶入提示詞的 `aiOpen:"代號"` 等,不打斷退避)、只退出淡化(`aiSend`,位移維持)、完整復原(回話、`aiOpen:true`、選擇、套用、成果展示等)。基底接手說話時再回到退避。分類為 `stagePanels.ts` 的具名常數表;手機既有的「面板開著時基底在演就滑開」(`awayOf`)不變。
- 手機退避:面板左緣移到基底寬度 50%,不透明度 1;面板右緣也延伸到基底右緣內 12px(`--st-ext-r`)。示範的 `do[]`(react 路徑)也能設退避。
- 時間軸探針:`npm run probe -- 腳本.json --ms k6+3500 --width 390`,不開瀏覽器即印出該刻的事件、面板或基底在演、退避與淡化進度、位移與不透明度;`--table` 展開事件表。載入真正的函式,不另寫第二份邏輯。
- 腳本檢查器新增 15 條規則(10 條 `interface`、5 條 `structure`),規格由各演員 `INTERFACE.md` 的 interface-spec 區塊產生(`web/scripts/gen-interface-spec.mjs` → `server/internal/scriptcheck/ifacespec/spec.json`),Go 與 node 檢查器同源;`yield-unclosed` / `yield-unopened` 警告退避開了沒關或關了沒開。

### 變更(不相容的視覺語意)

- 退避只管位置、淡化才管透明度:手機退避右移到半個螢幕且不透明,開淡化才半透明(0.70);平板右移 7%,淡化 0.85;桌機退避沒有視覺變化,只有淡化會變透明(0.90)。0.108.0 的「桌機 0.85 / 平板 0.8 / 手機 0.55 一律半透明」已取代。尚無已發布課程使用退避。
- 腳本檢查新規則預設啟用:對舊腳本會報出 `interface` 錯誤(例如 `ai-float`、`devtools` 舊動作、kids 的 `guide` 欄位),需逐課遷移或調整規格後才適合在上傳時擋下。

### 修正

- 只有旁白、pause、chapter 的步驟不再被報成 `unknown-action`;規格載入失敗改回報錯誤而不是 panic。
- 兩步退避合併(`true` 之後接 `{fade}`)不再蓋掉 `on`。

### 已知限制

- 位移的像素是依寬度與版位估算;探針與單元測試沒有量真實 DOM,手機實機排版尚未逐課驗證。
- `guide`(兒童版播放器的合法欄位)尚未列入 `wait` 的規格,會被報成多餘欄位,待確認後補。
- 退避只套用在 AI 面板;互動路徑(`data-static`)與時間軸路徑共用同一個分類函式,但沒有獨立的整合測試。

## [0.108.0] - 2026-12-23

**會員也記錄實際看的時長(累計與每次造訪明細)、舞台新增「浮動工具退避」(`layout.yield`)與手機版基底滿版、會議畫面手機版左 2 右 1、後台時間篩選加「3 天」。** 資料庫新增欄位與資料表(啟動時自動遷移,舊資料不變、`watched_ms` 預設 0);沒有不相容變更。

### 新增

- 會員實際看的時長:`progress` 與 `child_progress` 新增 `watched_ms`(同一課同一語言版累計實際播放毫秒,跨次造訪相加)。`PUT /api/progress` 多收選填的 `watchedDeltaMs`(距上次回報新增的毫秒;負數或超過單次上限 120000 回 400,累計值有上限保護);`GET /api/progress` 與 `GET /api/admin/users/{id}/progress` 每筆多 `watchedMs`。前端新增 `watchMeter`:只在「播放中」累計,暫停、拖曳、背景分頁都不算,送失敗(5xx、401、429、斷網)會還回去下次補送;與訪客共用同一份計時(`startGuestView`)。
- 會員每次造訪明細:新表 `member_views`(欄位同 `guest_views`,`guest_id` 換成 `user_id`,另有 `child_id` 標記兒童模式;沒有訪客代號與帳號的關聯)。端點 `POST /api/member/views`(回 `{id}`)、`PUT /api/member/views/{id}`(回報播放、前景、載入時間、足跡),`GET /api/admin/users/{id}/views`(管理員,最近 100 筆)。保存 180 天,與訪客同一個清理觸發點;`progress.watched_ms` 累計值不刪。管理員課程統計表多一欄「會員播放」。訪客端點對已登入會員仍不記錄。
- 舞台浮動工具退避:舞台 layout 步驟 `{ "layout": { "yield": true|false } }`,讓開著的浮動工具(AI 面板等)退到一旁、露出底下的場景;場景本身不動。桌機半透明(0.85)、平板右移 7% 並半透明(0.8)、手機右移 50% 並更透明(0.55);裝置分級沿用現有 640/900 斷點,動畫 260ms,尊重 `prefers-reduced-motion`;與手機既有的「面板開著時基底在演就滑開」整合(退避中改成留一半,不重疊位移)。不寫就與以前完全相同。腳本檢查放行 `yield`(布林)。
- 手機版:基底左右滿版(`--fs-base-pad`,只給基底用),工具列與面板浮在上面;AI 面板左緣延伸到距基底左緣 12px(`--st-ext-gap` 可調),右緣與上下不變。
- 會議畫面(meet-call)手機窄版三人時左 2 右 1(容器寬 520px 以下),其他人數維持橫排。
- 後台時間篩選新增「3 天」(`?range=3d`)。

### 修正

- 窄版 AI 面板左側延伸的量測:外框不在基底的 offsetParent 鏈上時不延伸(原本可能把面板推出畫面)。
- 退避的寬度為 0 或無效(版面尚未排好)時不分級,不會在第一格被當成手機。
- Postgres 版 `TestAddTopicDraft` 的「cached plan must not change result type」(只改測試:測試先刪欄位再加回,同一連線的舊查詢計畫失效;正式啟動時遷移在任何查詢之前,不受影響)。

### 已知限制

- 主題頁(`TopicScenePage`)與互動課程頁(`InteractiveLessonPage`)有存進度、但沒有造訪記錄器,這兩處的累計時長會是 0。
- 會員時長以「單次上限 120 秒」回報,伺服器已處理但回應沒回來時,最壞少量重複計算。
- 退避只套用在 AI 面板;其他被排成矩形的浮動內容工具窄版不延伸到左側。
- 手機橫拿的瀏海與「旁白被自動播放擋下時不計時長」尚未實機驗證;退避在 `tech-news/1.2` 等真實課程尚未使用(需把 `yield` 步驟寫進腳本)。

## [0.107.4] - 2026-12-23

**正式機開放遠端 MCP(`/mcp`、OAuth)與管理員的製片(即時腳本)工具**,並補上公開前審查提出的安全處理。**沒有資料庫結構變更**(OAuth 與製片的資料表 v0.107.0 已建立)。有一項行為變更見「變更」。

### 新增

- Cloud Run 啟用遠端 MCP:部署檔設 `EVOLEAP_MCP_PUBLIC_URL=https://evoleap.io` 與 `EVOLEAP_LIVE_TOOLS=1`(一般環境變數,不是機密)。Cloud Run 上只有設了 `EVOLEAP_MCP_PUBLIC_URL` 才開,沒設時 `/mcp`、`/oauth/`、`/.well-known/` 仍回 404。本機行為不變。
- 對外網址驗證(`Config.CloudRun`):Cloud Run 模式只認設定的網址,Host 必須完全相符;localhost、`*.run.app`、偽造的 `X-Forwarded-*` 一律 403;Origin 必須逐字等於基底網址。`EVOLEAP_MCP_PUBLIC_URL` 驗證加嚴(必須 https、不含帳密/查詢/片段/路徑)。
- 同意頁 CSRF 金鑰在正式機由 `JWT_SECRET` 導出(HMAC 加用途標籤),各實例一致,不用新增機密。
- 動態註冊保護:沒有任何授權的用戶端達 500 個就拒絕新註冊(429);每次註冊順便清掉建立超過 24 小時、沒有授權也沒有未過期授權碼的用戶端(一次最多 100 筆)。
- 同意頁防釣魚:最上方顯示「同意後會導向」的網域,用戶端名稱旁標示「未驗證的應用程式,自行註冊」(本機轉址標示本機應用程式);管理員按同意要勾選確認,後端驗證 `admin_confirm`(沒帶回 400)。

### 變更

- **`/mcp` 只認 OAuth access token**:`evoleap login` 的 CLI 權杖(`evc_…`)不能再打 `/mcp`(401 `invalid_token`);原本用 CLI 權杖直連 `/mcp` 的要改走 OAuth。`evoleap mcp`(stdio)走 REST,不受影響。
- 內部設定欄位 `LocalMCP` 改名 `MCP`(只影響程式內部與測試)。

### 已知限制

- 部署仍是 `--max-instances=2`:製片專案的記憶體副本、Git 練習場、MCP 用戶端名稱只在單一實例的記憶體,寫回是整份覆蓋,兩個實例同時改同一專案會互相覆蓋;限流各實例各算。製片工具開著時建議最大實例數設 1(尚未設定,由使用者決定)。
- 素材 `js` 未沙盒(ISS-45),製片工具在正式機生效後管理員寫的素材 js 在正式環境執行。
- 用戶端名稱由註冊者自填,防釣魚只靠同意頁標示與管理員勾選;註冊名額可能被占滿到 24 小時後清理。
- 新增測試只用 SQLite 驗證;同意頁畫面沒有驗證。部署後要用 `schema_check` 確認 OAuth 資料表。

## [0.107.3] - 2026-12-23

全專案安全稽核中確定的小修、依賴全面升級。**沒有資料庫結構變更,沒有不相容變更。測試死鎖已由 0.107.1/0.107.2 修正,本版不再處理。**

### 修正

- 製片專案存檔:刪除專案與切換目前專案的寫入失敗會重試(有上限);讀到壞 JSON 的專案保留資料庫原資料、只放記憶體,不再被下次存檔覆蓋;關機時失敗的批次補寫一次;過時註解與 MCP 工具說明改為「專案存資料庫、記憶體為工作副本」。
- 改密碼後其他裝置的登入立即失效(目前連線重新簽發,不會被登出);驗證目前密碼加上以帳號為單位的限流(沿用既有限流器,429)。
- 全站安全標頭:`X-Content-Type-Options: nosniff`、`Referrer-Policy`、`Permissions-Policy`(關閉相機、麥克風、定位)、`X-Frame-Options: SAMEORIGIN` 與 `frame-ancestors 'self'`;HTTPS 才送 HSTS(一年,不含子網域)。`/connect/mcp`、`/practice/git` 維持自己設定的更嚴格標頭。
- 路徑或查詢參數含非法 UTF-8 時回 400(原本 500)。
- life-tools 的飲料點單、抽籤、清單素材(14 個 `script.js`)把學員輸入跳脫後才寫進頁面。

### 依賴

- Go 工具鏈與基底映像升到 1.26.12(標準函式庫 26 個已知漏洞清零,漏洞掃描 0 個);`go get -u` 升級全部依賴(`pgx` 5.13、`google.golang.org/api` 0.319、`x/net` 0.64、`modernc.org/sqlite` 1.64 等)。
- 前端:`vite` 8.4.5(修正開發伺服器遠端執行程式的嚴重漏洞)、`vitest` 5.1、`typescript` 7.1、`three` 0.188、`react-router-dom` 7.18.8、`@playwright/test` 1.66 等;依賴漏洞掃描 0 個。

### 已知限制

- 未處理:管理員帳號可自設密碼並以 Email+密碼登入(稽核項目,待政策決定);製片專案素材 HTML 未淨化(遠端 MCP 目前未啟用);專案庫多實例並存時缺版本比對(需先確認 Cloud Run 實例數);全站尚無完整 CSP(browser 演員需要 `unsafe-eval`)。
- 正式建置的主程式碼塊增為 564KB(超過 500KB 警告線),原因待查。
- `three` 0.188 以 `print3d` 1.1、1.2 實際畫面驗證,`print3d` 2.1 與其他 3D 演員的課程頁尚未目視。

## [0.107.2] - 2026-12-23

修正 v0.107.1 新增的單元測試 `TestLiveFlushGivesUpWhenDatabaseClosed` 時序不穩定(同一個 commit 在 CI 一次過、一次不過,導致 main 的 Test 隨機失敗)。建立改動時可能已排了一次背景寫回,與測試自己呼叫的 `flush()` 各算一次嘗試(最多 3 次),所以不能只看計時器。**只改測試,正式程式與行為完全不變,沒有資料庫結構變更。**

### 修正

- 一般錯誤仍重試的斷言,改成「已經重試過(寫入超過 1 次)或還有重試排著(計時器或待寫清單)」任一成立;資料庫已關閉類錯誤的斷言維持「沒有計時器、待寫清單為空」,並在每輪結束呼叫 `stop()`。本機重複執行 300 次都通過。

## [0.107.1] - 2026-12-23

修正 v0.107.0 被 CI 擋下、沒有部署成功:Postgres 版 API 測試(`TestLiveSceneReadWrite`)發生死鎖。製片專案的背景寫回(去抖計時器與失敗後的 5 秒重試)在測試的 Server 結束後仍在跑,撞上下一個測試的 `DROP SCHEMA public CASCADE`;資料庫關閉後寫回對任何錯誤都重試,日誌每 5 秒出現一次「database is closed」。**沒有資料庫結構變更,正式環境行為不變**(去抖寫回、失敗重試、關機先寫回)。

### 修正

- 寫回可以停止:`liveScripts.stop()` / `Server.StopLive()` 先寫完待寫的改動,之後不再排任何計時器(含失敗重試),可重複呼叫。
- 寫回遇到「資料庫已關閉」或請求已取消(`sql.ErrConnDone`、`context.Canceled`、訊息含 `database is closed`)直接放棄,不再重試;一般錯誤仍最多重試 3 次。
- 測試輔助 `openTestStore` 在關閉資料庫前停掉所有用到這個 Store 的 Server 的背景寫回(只在測試用的 `newServerHook` 登記,正式環境不用)。
- 新增 `livestop_test.go`:兩個不需資料庫的單元測試(停止後先寫完且不再排程、資料庫已關閉不重試、一般錯誤仍重試)。

### 已知限制

- 這個修正在本機只用 SQLite 驗證,Postgres 上是否消除死鎖要看 CI 結果。其餘已知限制同 0.107.0。

## [0.107.0] - 2026-12-23

影片編輯器(製片)的專案存入資料庫、即時腳本工具併入後端 MCP、3D 演員與編輯器 pose 表單、git 演員新增 `revert`、三個新封面與 tripace 貼文課的示範網頁。**有資料庫結構變更:新增三張資料表**(`live_projects`、`live_project_assets`、`live_user_state`,部署時由 AutoMigrate 建立,不改既有資料表)。沒有不相容變更。

### 新增

- 製片專案存入資料庫:一位使用者可有多個專案(建立、切換、改名、刪除),記憶體仍是工作副本,改動去抖合併後寫回,建立、切換、刪除馬上寫;資料庫讀取失敗時先放記憶體、每 3 秒重試,成功就把開著的編輯器頁面搬過去;刪除是軟刪除;關機時先寫回再結束。所有存取都帶 `user_id`,別人的專案一律回找不到。
- 影片設定(專案檔:風格、對象、品牌、備註)與風格選擇(11 種風格,含 `lowpoly`)、專案切換器、風格挑選器。
- 即時腳本工具的定義與執行搬到 `server/internal/livetools`,遠端 MCP(`/mcp`)直接提供(只有管理員看得到,受 `LiveTools` 開關控制,Cloud Run 預設不開);`evoleap mcp`(stdio)改用同一份工具;`/mcp` 請求上限放寬到 640KB,`/mcp` 也接受 `evoleap login` 的 CLI 權杖。
- 會員可在「帳號」設定或更換密碼(`PUT /api/me/password`,Google 帳號也可以;已有密碼時要填目前密碼)。
- `object-3d` 演員(3D 物件,姿態 `pose`:旋轉、位置、縮放、顏色、鏡頭、緩動),編輯器屬性面板新增「3D 姿態」欄位表單(留空沿用上一步,灰字顯示沿用值);步驟種類標籤改用舞台算出的結果,不再取第一個欄位。
- git 演員(`fc2-git` 與 editor 共用核心)新增 `revert` 動作:editor 開放 `revert`,圖上用橘色點;revert 不會選到還原 commit,也不會重複還原同一個 commit(`Commit.reverts` 選填欄位記錄還原的目標)。
- 課程封面:`software/2.4`、`launch/2.1`、`kids/0.1`(童趣風)。
- tripace 貼文課(`profit/1.15-ai`)用的擬真示範網頁:`tp-consent`、`tp-photos-1/2`、`tp-editor-1/2/3`。

### 修正

- 氣炸鍋 3D:內襯與牆身蓋隨爆炸位移。
- 編輯器:顏色選擇器選完才存一版;狀態字樣與標籤修正。

### 已知限制

- 審查指出、尚未修的項目:沒有密碼的帳號設密碼免重新驗證且不讓其他登入失效;`/mcp` 接受 CLI 權杖繞過 OAuth 同意與撤銷(公開 `/mcp` 前必須處理);寫回共用單一逾時、刪除與目前專案寫入失敗不重試;素材 `js` 未沙盒且會存進資料庫;pose 表單只填一軸時其他軸被寫成沿用值;軟刪除的專案不會清除;每次存檔重寫全部素材。(記在 omixor ISS-45)
- `Test` 在 Windows 上有既有失敗(與這批改動無關):`internal/store` 測試 TempDir 清理因 SQLite 檔案被占用;`meeting.test.ts`、`migrateAiFloat` 的 `--json`、`lazy.test.ts`、`stageToolbar` 的失敗是路徑格式(`/C:/...`)與載入逾時。
- 沒有做畫面驗證:編輯器、三個封面、示範網頁都沒有實際在瀏覽器看過。

## [0.106.0] - 2026-12-23

後端穩定性修正、腳本靜態檢查工具、互動場景「進場啟動流程」(第一期)與手動課程 e2e。**沒有資料庫結構變更。** 新腳本欄位 `scenes[].entry` 為選填,舊腳本載入時自動遷移,行為不變。

### 新增

- 腳本靜態檢查工具:套件 `server/internal/scriptcheck/`(規則一檔一條、標籤切換面向:interactive、structure、narration,voice/timing/i18n 為骨架)、指令列 `evoleap script check`(`-path/-file/-all/-draft/-tags/-skip-tags/-rules/-severity/-json/-list`,有 error 結束碼為 1),以及管理員專用 API `POST /api/admin/script-check`、`GET /api/admin/script-check/rules`。
- 互動場景進場啟動流程(第一期):`scenes[].entry = {flow, target}`(`flow` 沿用 `initial` 動作並新增 `show`、`focus`;`target` 為「演員:目標」、`css:選擇器`或陣列);載入時 `normalizeEntry()` 自動遷移舊場景;每次進場(播放、拖進度、重播、下一段、返回)重跑 `flow`,最多等 1.5 秒讓目標出現,提示只圈 `target`;找不到目標時舞台標 `data-entry="missing"`、發 `entry-target-missing` 事件,草稿與管理員頁顯示橫幅,學員頁退回舊行為。ai-assistant 宣告 `attendTargets`(`ask:<id>`、`fab`、`prompt`、`send`)。
- 腳本檢查新增互動規則:`interact-entry-missing`、`interact-entry-target-unknown`、`interact-entry-flow-last`(error);`interact-entry-legacy`、`interact-entry-no-reset`(warn)。
- 手動 e2e `@course`(`web/e2e/course-interactive.spec.ts`):預設不執行,`COURSE=launch/0-3 npm run e2e:course` 指定課程,`COURSE_BASE` 指定伺服器。**目前進場判斷尚未調準,結果僅供參考。**

### 修正

- 課程頁快取:不存在的課改用獨立短 TTL 負面快取(上限 256),真課程滿了淘汰最舊;資料庫讀取失敗沿用 10 分鐘內舊快照並記 log;同頁併發以 singleflight 合併;主題頁各課並行讀(最多 3),單課失敗略過。
- 伺服器加 `ReadHeaderTimeout`/`IdleTimeout` 與 SIGTERM/SIGINT 優雅關閉(不設 `WriteTimeout`,串流不被切斷);沒有英文版的 `/en` 頁回 404;課程頁渲染失敗與沿用舊資料補 log。
- 語言包重建期間被 clear 不再寫回舊包;發布腳本版本號撞鍵轉 409;草稿列表已發布 hash 改批次查詢。
- 3 個 3D 列印演員補 `destroy` 清除 document/window 監聽;播放器 `destroy` 清除計時器與 mediaSession 處理器。
- 課程列表:空清單顯示空狀態(不再是讀取失敗)、標題與 AI 面板、舞台、宣傳片的寫死中文改走翻譯;互動課程載入時顯示載入畫面;補 `invalid_name`、`not_found` 中文鍵。

### 素材

- 示範網頁 `fs1-2a-install`(「安裝說明」,用於 software 1.7-ai)改成官方說明文件的樣子:頂部列、側邊目錄、終端機式指令區、方案卡與付款欄位(假資料);`data-set`/`data-k`/`data-if` 規則不變,腳本選取器照舊。
- 自動更新粉絲專頁課(profit 1.6-ai)用的素材 `fs26-3a-fb`、`fs26-3a-post` 從 `full-course/site/` 搬到 `fb-autopost/site/`(素材以名稱解析,腳本不用改)。舊版素材 `fs26-3a-post`(已被 `fs26-3a-fb` 取代,沒有腳本使用)一併刪除。

### 文件

- `live/README.md`(clickAt、hotspots、演員總表)、`FLAT-STAGE-DESIGN.md`(§7.9 進場啟動流程)、ai-assistant `INTERFACE.md`、`internal/scriptcheck/README.md`。

### 已知限制

- 腳本檢查只查「有沒有宣告提示」,不查進場時真的圈得到;`launch/0.3` 部分場景進場是否出現呼吸提示尚待用 `entry` 驗證。第三期(editor、browser、claude-desktop 的 `attendTargets`)與第四期(逐課補 `entry`)未做。
- 審查殘留小項:存草稿的版本撞鍵仍為 500、`known` 淘汰可能擠掉真課程、AI 面板翻譯只在載入時讀一次、主題頁子課讀取無整體逾時。

## [0.105.1] - 2026-12-22

修正 v0.105.0 被 CI 端對端測試擋下、沒有部署成功:claude-desktop 的 `user` 事件(學員送出的訊息泡泡)在任何情況下都被跳過,課程裡 Claude 對話區看不到學員的提問(`actor.ts` 誤用 `meetCase` 判斷,應為 `isMeetKind`)。會議開著時 `user`/`say` 的分流不變。失敗的測試:`navigation.spec.ts`「靜態演員:互動時影片停止…回答後收起」與「把演員推到主畫面:直接在 Claude 上選指令與按允許」。v0.105.0 沒有部署成功,內容以本版為準。沒有資料庫結構變更。

## [0.105.0] - 2026-12-22

即時教學畫面新增「Claude 會議」畫面與多角色配音,舞台加入停靠規則,錄影程式補上多角色音軌。**沒有資料庫結構變更。** 行為變更:ai-assistant 的 Claude 視窗預設改為淺色(不再跟隨系統深色),要深色的腳本需寫 `ai.dark: true`。

### 新增

- claude-desktop 新增會議畫面(`meeting.ts`/`meeting.css`/`icons.ts`):逐字稿、會議聊天、問答、選項、文件、白板、簡報、會議頁、儀表板、會議清單與真實側欄(含「更多」選單);動作 `meet`、`meetSide`、`transcript`、`meetChat`、`meetNotice`、`meetAnswer`、`meetPick`、`meetWork`、`meetDoc`、`meetBoard`、`meetSlides`、`meetPage`、`meetDash`、`meetHome`、`meetList`、`meetAdd`、`sideMore`、`meetFocus`;視窗窄時自動收合非顯示的一側。
- 新演員 `meet-call`(視訊會議視窗):頭像磚、說話者框、Claude 狀態 `idle`/`hear`/`think`(扭動、思考、說話連貫動畫)與依角色聲音強弱的形體泛光(只由角色台詞驅動,旁白不驅動)。
- ai-assistant 成為唯一的 Claude 演員:會議畫面走 `ai.meeting`;停靠時填滿版位且不需 `aiOpen`。
- 多角色配音:`voice.speakers` 為各演員設定聲音與口吻;`demo[].do` 的 `{on, say}` 角色台詞接在旁白之後(+200ms);`voice.mjs` 逐句錄製、`record-live.mjs` 把旁白與角色台詞混成音軌(`recordAudio.mjs`);互動 demo 路徑也帶入聲音強度。
- 舞台停靠規則:整個演員在 base,或在 dock/rail/overlay/full 且可見才算停靠;工具列按鈕停靠時轉綠並顯示勾號(「停靠中」),優先順序 停靠 > 開啟 > 注意;`stage.ts` 寫 `data-place-slot`。

### 修正

- 工具列永遠在演員之上、特效層之下(`.st-cast` 獨立堆疊層,`stageZ.test.ts`)。
- 工具列按鈕被誤判為「鎖定」而樣式像停用:`pressActorOf` 修正。
- 舞台重播 layout 步驟不再重新淡入(重播由明確旗標 `replay` 標記,`ms:0` 的真實 layout 仍有淡化)。
- `flattenDemos` 台詞後移時保留撰寫順序,錄影與播放的動作順序一致。
- 沒有配音的旁白,角色台詞排程改用字幕長度,不再與字幕重疊。
- 錄影只錄部分範圍時,範圍外缺的角色 clip 只警告不中止。
- `demoSpeakerLines`:沒寫 `on` 的 `say` 只在 cast 有兩位以上配音演員時才視為違規;`check-script-interface` 與 `voice.mjs` 規則一致。
- CI:端對端 `@slow` 測試拆到獨立分片並加 `--pass-with-no-tests`(空分片不失敗)。

### 文件

- 更新 `live/README.md`、`FLAT-STAGE-DESIGN.md`(停靠、層級、外觀即行為)與 ai-assistant、claude-desktop、meet-call 的 `INTERFACE.md`。

## [0.104.1] - 2026-12-22

修正 v0.104.0 被 CI 端對端測試擋下、沒有部署成功:`seo.spec.ts`「每個預先產生的頁面與資料庫裡的單課頁」把 sitemap 裡的英文課程總覽 `/en/courses/<課>` 當成不存在的頁面;現在對應到中文的 `/courses/<課>`。只改測試,沒有程式與資料庫變更。v0.104.0 沒有部署成功,內容以本版為準。

## [0.104.0] - 2026-12-22

課程頁、主題頁、單課頁是否存在,改由資料庫決定(請求時讀資料庫,沿用 1 分鐘快取):新增課程或主題只寫資料庫,不用改程式、不用重新部署。修正新課程 `tech-news` 已發布卻整門 404(科技新知 1.2、氣炸鍋 2.1 打不開)。**沒有資料庫結構變更**;build 產物有變(見下)。

### 變更

- `/topics/<主題>`、`/courses/<課>`、`/en/courses/<課>`、`/courses/<課>/<課號>` 只看網址形狀,由 server 問資料庫;沒有主題的課、未發布主題、`overview=false` 的課、不存在的單課一律 404。網址形狀不符(亂碼、過長)不查資料庫;快取與已知課數上限 512。
- 主題頁的課程清單改讀資料庫;`overview=false` 的課自動附 Course 結構化資料(取代寫死的 `courseLd`)。章節頁 `/courses/<課>/topic-<單元>` 改成通用,只在該單元沒有單課時存在。
- sitemap 的主題頁、課程總覽(含英文)、單課由資料庫產生(`sitemapCatalog`),草稿主題照舊排除。
- 少數特例(單課版型 staged/kids/launch、sitemap 優先度)集中在 `courseTraitsByID`,沒列的課用 topic 版型。
- 資料庫讀不到時:舊網址轉址只有讀過、確定存在的課才回 503,其餘照轉址表暫時轉址。
- build(`seo.mjs`、`build.ts`)不再逐課產頁,只輸出 4 份通用樣板(`dist/course-shells/` 的 topic、overview、overview-en、lesson)與站名網址;`coursePages.ts` 只剩網址形狀判斷,`COURSE_PAGES`、`LESSON_ROUTES` 等靜態清單移除。
- 前端新增 `dbCourseRoutes`:`/topics/:topic`、`/courses/:course`、`/courses/:course/:lesson`(排在固定路由之後);沒有主題的課仍只有管理員進得去。
- 測試:改寫 `courseseo_test.go`、`drafttopics_test.go`、`pages.test.ts`、e2e 的 `support.ts`/`seo.spec.ts`/`navigation.spec.ts`;新增「資料庫新增主題與課即有頁面且進 sitemap」「快取上限」測試。

### 已知限制

- 規劃中章節(只有 `advanced`)的前端路由仍寫在 `catalog.ts`。
- 整門課想 noindex 但主題已發布,目前沒有標記方式;`profit` 主題已發布,頁面會公開。

## [0.103.2] - 2026-12-22

修正端對端測試:「全部課程:側欄主題與熱門標籤」在 CI 的暫存資料課程太少、熱門標籤一顆也沒有時會等不到按鈕而逾時,擋住部署;現在沒有標籤時略過標籤那一段。只改測試,沒有程式與資料庫變更。v0.103.0、v0.103.1 都沒有部署成功,內容以本版為準。

## [0.103.1] - 2026-12-22

修正 v0.103.0 的部署:影片編輯器的演員目錄用 `?raw` 載入 `live/README.md`,內部說明文字被打進公開檔案,e2e 的「公開打包檔不含內部內容」擋下部署。現在 `live/README.md` 歸入內部打包區(`assets/internal/`,只有管理員能下載)。v0.103.0 沒有部署成功,內容以本版為準;沒有資料庫結構變更。

## [0.103.0] - 2026-12-22

影片編輯器原型(會員空間,僅管理員)、`svg` 演員、MCP 即時腳本工具擴充、氣炸鍋 3D 演員改版、科技新知 1.2 封面。**沒有不相容變更**;**有資料庫結構變更**(新增 `studio_blobs` 表,伺服器啟動時自動建立,沒有手寫 migration)。部署後要接著發布對應的腳本草稿(科技新知 1.2)。

### 新增

- 影片編輯器 `/member/editor`(登入、懶載入;後端目前只開給管理員,一般會員看到「尚未開放」,分頁列也不顯示):預覽播放器、圖層時間軸(章節軌、旁白軌、場景軌、拖曳重排、調長度、右鍵選單、快捷鍵)、角色預覽(演員清單、動作編輯、載回編輯)、場景與異動頁籤、腳本錯誤白話提示;素材庫、旁白、轉場、AI·MCP、匯出五個介面是模擬,預設隱藏。
- `svg` 演員:白名單形狀、受限 CSS、`define`/`draw`/`undraw`、`onClick`;有運算預算、保留名稱、parent 成環、`transition` 等檢查。
- MCP 即時腳本工具:`get_live_timeline`、`seek_live`、`play_live`、`pause_live`、`select_live_step`、`move_live_step`、`duplicate_live_step`、`set_live_step_ms`、`list_actors`、`list_live_scenes`、`get_live_scene`、`add_live_scene`、`set_live_scene`;`screenshot_live` 多了 `scope`(目前只支援 `svg`)。對應 API 在 `/api/live-script/…`,場景局部讀寫有內容雜湊防覆蓋。
- 研發基地:omixor 題材時間軸頁;資料不放進公開 repo,改由 `GET/PUT /api/studio/omixor-topics`(僅管理員)載入,新表 `studio_blobs`,上傳指令 `evoleap omixor-topics push`(不加 `-api` 會寫到正式機)。
- 氣炸鍋 3D 演員:剖面可看內襯與側邊風道、5 條彎肋條的海星底盤與氣旋、兩種底盤食物同高(平底改成較厚的平盤)、熱氣路徑依粗略氣流模擬調整;氣流粒子只在剖面開啟時更新;`page`/`bare` 讓課程用全互動一個場景。
- 科技新知 1.2 封面。

### 變更

- 即時腳本的空腳本預設改成一塊空白的 `svg` 畫板(原本是空白瀏覽器)。
- `liveScript.ts` 從 `studio/live/` 搬到 `live/`。

### 修正

- 即時腳本推播通道:control、capture 與腳本版本不再互相擠掉;頁面回報的時間表另存,不再塞進每個回應;複製互動點時 id 會改成 `<id>-copy`。
- 載入失敗時 `get_live_timeline` 立刻回傳載入錯誤。

### 已知問題

- `set_live_asset` 的 `js` 會在管理員同源頁面執行,目前只有警語,尚未改成沙盒或拒絕。
- 影片編輯器的畫面、時間軸互動、氣炸鍋新幾何與粒子動態都沒有做視覺驗證。
- 在 Windows 上跑測試有既有失敗,與本版異動無關(已用乾淨的 HEAD 對照):`go test ./...` 因 SQLite 暫存檔無法刪除(清理階段);vitest 的 `LessonRoute`、`lazy` 因動態載入超過 5 秒預設逾時,`migrateAiFloat` 的 `--json` 因 `new URL(...).pathname` 在 Windows 得到 `/C:/...`。

## [0.102.0] - 2026-12-22

瀏覽器外框與架構圖改用共用元件、MCP 說明併到浮動工具列、software 2.5 新封面。**有不相容變更**(見下);沒有資料庫結構變更。部署後要接著發布對應的腳本草稿。

### 不相容變更

- 移除 `workspace` 演員,改用 `finder`。正式站已發布的 software 1.4 還在用它,部署後要立刻發布 1.4 的草稿。
- 新草稿用到的新欄位與素材(`finder` 的 `pathBar`、`editor` 的 `bug`、`fc3-table` 的 `aligned`、網頁素材 `fs26-3a-fb`),舊版程式不認得:先部署、再發布(software 1.1、profit 1.6)。

### 新增

- `browser`:外框模式 `openBrowserShell`,有瀏覽器視窗的演員共用;動作 `probe`。
- 架構圖:`fc3-flow` 組合 `arch-map` 的共用畫面(`launch` 1.3、1.4 外觀改變,腳本不用改)。
- `finder` 常駐路徑列 `pathBar`;`editor` 找錯玩法 `props.bug`;`fc3-table` 的 `aligned`。
- 新演員 `iphone-screen`、`ipad-screen`;`device` 的 Mac、iPhone、iPad 外框改用它們與 `mac-screen`。
- 網頁素材 `fs26-3a-fb`(擬真粉絲專頁與開發者後台)。
- software 2.5 封面;封面共用的吉祥物 `coverArt/SkillBuddy`。

### 變更

- MCP 圖示在有浮動工具列時併入工具列;各課點開是同一個說明視窗,練習場狀態與重置也放在裡面。

### 修正

- 互動場景的播放鈕在舞台尚未掛上時不再造成頁面卡住。

## [0.101.0] - 2026-12-21

舞台排版規則、元件拆成頂層演員、software 1.1 / 1.2 封面。**有不相容變更**(見下);沒有資料庫結構變更。部署後要接著發布對應的腳本草稿。

### 不相容變更

- `then-now`:移除內建的「對 AI 說」面板與「下一步」按鈕,連同 `write.viaAi`、`write.cues`、`text.pressNext`、`text.noteDone` 的 `{next}`。「現在」改由舞台上的 `ai-assistant` 演出,`tell` 一定要寫 `want`。舊版 `l0/0.intro` 腳本在這版會載入失敗,要發布新草稿。
- 新草稿使用的 `ai-assistant` `props.place: "side"` 等新欄位,舊版程式不認得:先部署、再發布。

### 新增

- 舞台:`stage.place` 讓互動點指定初始排版;`layout.beside` 並排(預設仍是浮動);右側有浮動面板時主畫面往左讓;版位出現與消失淡入淡出;工具演員當基底時按鈕呈綠色、不可關閉;回應步驟 `afterPrev`。
- 演員 opt-in 能力:`browser` 的 `stageCues`、`followPreview`;`fc1-terminal` 的 `commands`;`then-now` 的 `externalPreview`;`ai-assistant` 的 `autoApply`、`follow`、`place` 角落與 `side`;`finder` 的 `sidebar`、`titles`。
- software 1.1、1.2 課程封面。

### 修正

- 浮動的 AI 面板不再蓋住工具面板;藏起來的面板不再收到點擊。
- 示範送出時游標點送出按鈕。
- `finder` 字級設上限。
- 示範重播不再重演已完成步驟的派送結果。

## [0.100.1] - 2026-12-21

修正 v0.100.0 部署的 e2e 失敗與刪課 500;沒有破壞性變更、沒有資料庫結構變更。

### 修正

- 本機管理員旗標:`-open-studio` 啟動時 `/api/me` 不再把訪客當管理員,要同時加 `-open-me` 才會(修正 v0.100.0 e2e 因訪客被當管理員全數失敗)。
- SQLite 並行寫入 `database is locked`(造成刪課回 500):連線加 `busy_timeout(5000)` 與 `_txlock=immediate`。
- 轉換工具 `migrateAiFloat`:支援頂層影片段(補 `ms:0` layout 步驟),`toolOpen`/`toolClose` 補 `ms:400`。
- 清理殘留:移除 `af-pressing` 死碼、伺服器註解更新;e2e 的 webServer 日誌接出,失敗時查得到原因。

### 開發者注意

- 本機用 `-open-studio` 要看草稿/未公開的課時,需同時加 `-open-me`(`.claude/launch.json` 已調整)。

## [0.100.0] - 2026-12-21

**ai-float 演員整個移除**(破壞性)。顯示歸舞台、單演員動作直達、流程歸 `ai-assistant`、展示員可換。沒有資料庫結構變更。

### 破壞性變更

- 演員 `ai-float` 移除,不留相容層。替代:`ai-assistant`(AI 助手流程)+ 舞台工具列 + `stage.with` / `stage.operable`。舊腳本載入時會明確報 `removed-actor`。
- `devtools` 演員併入 `browser`,改用 `region: "devtools"`(`actors/browser/devtools/`)。
- 舊 `ai-float` 的動作與 props(`base`、`spot`、`shell` 步驟、內部聚光層等)不再支援;聚光改用舞台的 `spotlight`。
- 事件 `ai:state`、`base:ask` 改由演員宣告的 `listens` 轉發。
- 工具列由舞台提供:`layout.toolbar`、`stage.operable`(`web/src/live/stageToolbar.ts`、`stageLayout.ts`、`stageUnits.ts`、`stagePanels.ts`、`stageRegistry.ts`、`stageBridge.ts`)。
- 介面檢查(`check-script-interface.mjs`、`lib/interfaceLists.mjs`)新增規則;舊寫法會報錯。

### 新增

- `ai-assistant`、`player` 演員;`aiActors.ts`;TTS 旁白與備援(`ttsNarrator.ts`、`ttsFallback.ts`)。
- 遷移工具 `web/scripts/migrate-ai-float.mjs`(`lib/migrateAiFloat.mjs`)。設計文件 `AI-ASSISTANT-DESIGN.md`。

### 已知

- 尚未遷移的腳本(約 50 份)載入時會明確報錯;**發版/部署前要先用遷移工具統一轉換**。
- 尚未做畫面驗證(單元測試、tsc、go build/test 皆通過)。

## [0.99.10] - 2026-12-20

互動課播放修正、`browser` 演員支援多區域、新增 `ipad`/`device` 演員、`db pull` 同步開放時間。沒有資料庫結構變更;唯一移除的是未被任何腳本使用的演員 `stage-flow`。

### 新增

- `browser` 演員 `props.region`(page/tabs/devtools/console,腳本載入時改寫成既有演員)與 `props.regions`(同畫面同時開多個區域,例如網頁加開發者工具;動作用 `in` 指定區域)。沒寫的腳本行為不變。`web/src/live/browserRegions.ts`、`web/src/live/actors/browser/regions.ts`,介面檢查同步支援。
- 新演員 `ipad`(平板外框)、`device`(依寬度切 mac/ipad/iphone 外框),共用 `web/src/live/wrapActor.ts`。
- 場景板(`SceneBoard`)合併同一堂課所有互動點。
- `skill-agent/INTERFACE.md`。

### 變更

- 播放:相連互動場景按「下一段」時,舞台改成新場景的開場畫面(原本停在上一段)。
- 主題圖示在所有寬度都放標題列;舞台上緣讓到標題列下緣(`--head-bottom`),標題列元件不再與舞台重疊;移除多掛的右上角主題膠囊。
- `24-know` 封面標籤改為「Agent Skill」。
- `db pull`:一併同步課程開放時間(`openedAt`),以正式機的值為準。
- AI 浮動輸入框:有待送出提示時的引導提示。
- `live/README.md`:更新舊「帶著做」與新互動模式的說明;補 `browser` 用量統計。

### 修正

- `device` 量不到寬度時不再退回視窗寬度,離開頁面時清除 ResizeObserver;`wrapInterrupts` 在 `inner` 非物件時不再丟 TypeError。

### 移除

- 演員 `stage-flow`(v0.99.7 新增,沒有任何已發布或草稿腳本使用)。

## [0.99.9] - 2026-12-19

新增課程封面:claude-code/24-know「什麼是技能(Skill)」。

### 新增

- `web/src/courses/covers/claude-code/24-know.tsx`(+ `.module.css`):skill-agent 吉祥物頭頂插入技能卡片(繪圖、行銷、剪輯、財經、待辦),標題「你的AI同一套做法每次都要重講嗎？」。純 SVG/CSS,遵守 `prefers-reduced-motion`。

## [0.99.8] - 2026-12-19

修正 0.99.7 e2e 失敗:主題圖示搬進標題列後,桌機也蓋住舞台左上角(例如瀏覽器演員的「手機」鈕)。

### 修正

- 互動播放頁的主題圖示(`.headTopic`)只在手機直拿(寬度 ≤ 600px)放進標題列;桌機與平板回到右上角的 `.topPill`。

## [0.99.7] - 2026-12-19

互動課(24-know 等)的播放邏輯重構:互動模式狀態機、場景(`scenes`)、觀看/觸發操作分類。沒有資料庫結構變更;沒有移除或改名的既有公開符號(新增與擴充都向下相容)。

### 新增

- 播放狀態機 `studio/interactive/playMode.ts`(純函式 `reduce`)與 `usePlayMode.ts`:模式(自動播放/互動模式)與階段(`auto`/`waiting`/`interacting`)分開,互動模式是最高層;進入互動時語音不停、播到場景結尾才暫停;`data-phase`、`data-mode` 是各子系統唯一的狀態來源。通用測試 `playMode.test.ts`。
- 場景(腳本欄位 `scenes`,寫在有 `demo` 的互動點上):`id/title/from/to/interact/initial/trigger`;`initial` 是開場狀態,`trigger` 是第一個讓旁白接著播的按鈕;沒寫的檢查工具(`check-script-interface.mjs`)給警告。管理用場景控制條 `SceneBoard`(`?scenes=1` 或 `?draft=1`,可收合、可縮成小圖示,狀態記在 localStorage)。
- 觀看類/觸發類操作分類:演員宣告 `pressClass(name)`(`'view'|'advance'`),沒宣告一律 advance;觀看類播放中可做、不暫停、不進互動,學員的覆蓋只在同一個腳本畫面期間有效;觸發類播放中無效,播放模式一律不能按(顯示成停用 `data-press-locked`)。純函式 `pressClass.ts`。腳本該開、學員沒開的切換元素出現綠色呼吸燈(`data-script-here`)。
- `liveSurface.takeOver(元素, { view: true })`:只換觀看項目,不暫停、不接手。
- 互動控制器:播放/暫停(段尾與播完換重播,重播場景回到場景開頭)、下一段(直接播放)、離開互動;桌機是升起的膠囊,手機放進底下播放工具列,同一份元件。互動中不顯示進度條。
- 新演員 `skill-agent`、`stage-flow`。

### 變更

- 互動中所有互動(演員、自由操作、AI 面板)都不能暫停旁白(頁面統一包一層播放器)。
- 舞台游標遇到腳本要開、而學員已經開著的切換元素時跳過。
- AI 浮動輸入框有東西可挑時游標是手形,提示圈圈整個輸入框。
- 音量鈕移到右側;`scene.resume` 字串改為「離開互動」,新增 `scene.next`「下一段」。
- 一般 live 課(沒有 AI 浮動面板)維持「隨時可點」,不套用觀看/觸發分類。

### 已知限制

- 編輯器一般檔案分頁走示範時間線的 `tab:`,不經過 `pressClass`,綠點與覆蓋規則對它尚未生效。
- 互動中示範用的「跳到段落、快進」幾處暫停,仍與時間線凍結邏輯綁在一起。

## [0.99.6] - 2026-12-18

`print3d-layers`(print3d 1-1)可操作時套用 1-2 的風格。沒有資料庫結構變更,沒有移除或改名的公開符號。

### 變更

- `print3d-layers` 可操作時(手機與桌面同一套):修改面板浮在 3D 底上(印表機縮進上方剩下的空間)、進度標籤收成畫板內上方的下拉、「收起/調整」放進舞台的下方浮動工具列、純白底沒有格線。看影片播放時版面不變。

## [0.99.5] - 2026-12-18

`print3d-layers` 支援乾淨舞台(print3d 1-1 改為乾淨舞台用)。沒有資料庫結構變更,沒有移除或改名的公開符號。

### 變更

- `print3d-layers` 在乾淨舞台(`stage: "flat"`)裡自己量安全區,用 CSS `scale` 縮成設計寬度(橫向 1920、直向 860),大小與位置不再受舞台行內 place 影響;不在乾淨舞台裡行為不變。

## [0.99.4] - 2026-12-18

print3d 第一次列印(1-2)改成乾淨舞台的手機風格,並新增舞台層級的「下方浮動工具列」。沒有資料庫結構變更,沒有移除或改名的公開符號。

### 新增

- 舞台層級的下方浮動工具列(`[data-fs-dock]`,`live/flatStage.ts` 的 `dockHost`):固定在播放列上方的一條膠囊,沒有按鈕時隱藏;「恢復播放」「繼續」放進這裡,演員也能把自己的按鈕放進來(不必各自畫工具列、各自量播放列位置)。
- `print3d-nametag` 可操作時(手機與桌面同一套風格):修改面板是浮在 3D 底上的框(不擠壓底)、進度標籤收成畫板內上方的下拉、工具列有「收起/調整」與「列印機」(任何分頁都能開關);列印分頁裝料點線材捲、選檔點左上角檔案夾、開始點印表機螢幕(3D 部件泛光並往外擴波動),「再印一次」在右下,進度只剩工具列上方一條。看影片播放時版面不變。
- 手機版載入中:網頁一打開(index.html)、下載頁面程式、讀腳本三段都用同一組呼吸圓點,不再空白或跳「載入中」。

### 變更

- 互動點提示圈(`attend.css`)改成持續往外擴的波動(同吊牌課「下一步」)。
- `print3d-nametag` 手機縮放改用 CSS `scale`(舞台量游標與說明位置認這個),取代 `zoom`。
- `print3d-layers` 的 3D 列印機:部件可標示發光並隨時間泛光、波動圈、輸出部件在畫布上的範圍(`partBox`);原本不給 `pulse`/`wave` 的呼叫端行為不變。

### 修正

- 手機直式拉條拖不動:整頁固定用的 `touchmove` 攔截會擋住 iOS Safari 的拉條,手指在拉條上改為放行;並避免拖動時被動畫值蓋回去。

## [0.99.3] - 2026-12-18

手機版乾淨舞台的浮動工具列。沒有資料庫結構變更,沒有移除或改名的公開符號。

### 變更

- `ai-float`(flat 舞台)手機寬度(視窗 ≤ 664px)不再為右側工具列保留安全區:基底撐滿、工具列浮在基底上;AI 面板與浮動工具仍排在工具列左邊;停靠的工具寬度等於基底寬度(停靠區不再扣工具列)。桌面版與 `safeArea.reserve.tools: "none"` 行為不變。

## [0.99.2] - 2026-12-18

CLI 可以重設課的開放時間。沒有資料庫結構變更,沒有移除或改名的公開符號。

### 新增

- `evoleap lesson set -course ID -lesson ID -opened-at now|RFC3339`:重設已開放(open)的課的開放時間(首頁「近 7 天開放」排序用它);伺服器 lesson PATCH 新增選用欄位 `openedAt`,課不是 open 或格式錯誤會拒絕。

## [0.99.1] - 2026-12-18

修正 0.99.0 上線後在手機(iOS Safari)發現的 ai-float 問題。沒有資料庫結構變更,沒有移除或改名的公開符號。

### 修正

- 手機 Safari 看不到浮動工具列:工具列畫在 `.af-wrap` 右緣外的保留條,原本靠 `overflow-clip-margin` 露出來,Safari 不支援;`.af-wrap` 改 `overflow: visible`、`.af-base` 改 `clip-path: inset(-4em)`,不再使用 `overflow-clip-margin`。
- 手機窄版:停靠的 VS Code 不再為了讓出 AI 面板高度而被縮小(0.99.0 的行為),AI 面板改為浮在上層。

### 變更

- 手機窄版(容器 ≤ 640px)AI 面板改為近滿高、四角圓角、離底 0.5em;AI 開著時由最近一步的種類自動往右滑出、滑回(純函式 `awayAt`、`panelPose`,時間表 `durationOf` 與桌機相同,桌機的面板行為不變)。

## [0.99.0] - 2026-12-18

launch 0.3「AI 幫你把關」改用 VS Code 浮動演員與 Mac 基底,浮動工具可停靠在基底、虛擬滑鼠有游標型式,瀏覽器不再自動變手機外觀。沒有資料庫結構變更。**不相容變更**:移除 ai-float 的 `avoid`(`props.avoid`、`tools[].avoid`)與瀏覽器演員在窄螢幕自動變手機外觀。

### 不相容變更

- ai-float 移除 `avoid`、`tools[].avoid`(`shrink`):浮動面板只浮在基底上方、不推擠基底;腳本仍寫 `avoid` 會被 `check-script-interface` 報 unknown-prop。正式機的 `l0/0.intro`、`vibe-coding/fc-3.2-ai` 的 `avoid` 已在草稿移除,**部署前要發布那兩份草稿**。
- browser 演員不再在窄螢幕自動畫成手機(移除 `as-phone`、`pf-phone`);要手機外觀改用新演員 `phone-frame` 包覆。受影響的腳本見 ISS-39(`l0/0.0-tools`、`launch/0.1`、`full-course/27.4-ai` 已發布;`l0/0.2-site`、`claude-code/11-ai`、`launch/2.4`、`launch/2.6`、`software/1.7-ai` 為草稿)。

### 新增

- ai-float:工具可停靠在基底展示區(`tools[].dock`、動作 `toolDock`/`toolFloat`,位置與寬高一起過渡);停靠中的工具列圖示標色且不可點;AI 面板與停靠的工具共存;`asks.*.result` 可寫 `{ "tool": … }`;手機窄版面板約 38% 高、停靠區讓出面板高度。
- editor:`look: "vscode"` 加 `props.git`——檔案總管、原始檔控制(暫存/變更、提交)、Git 圖表、終端機(`git status` 等);窄版(<400px)縮側欄;commit 後終端機舊輸出變淡。git 邏輯與 fc2-git 共用 `fc2-git/core.ts`。
- mac-screen:桌面瀏覽器視窗(`browse`、`closeWindow`,內嵌 `browser` 的 `chrome: false`)、手機版視窗層級修正、內部字級上限;browser 新增 `chrome` 欄位。
- 新演員 `phone-frame`:包覆另一位演員畫成手機外觀。
- 虛擬滑鼠游標型式(`CursorShape`:箭頭、輸入、手指、抓取),各演員的 `cursor()` 依目標給型式。
- flat 舞台統一替右側浮動工具列保留空間(`safeArea.reserve.tools`)。
- 腳本旁白工具:`voice.mjs --draft --batch` 可批次錄製草稿腳本,草稿模式印出 `draft-push` 上傳指令。
- 首頁卡片下方文字改為描述優先、草稿標籤;launch 0.3 封面;三個新聞示意頁(`news-uber-dr`、`news-uber-hunton`、`news-claude-map`)。

### 變更

- 字幕層級高於演員層(`.vp-caption` z-index 2);mac-screen 演員自成層疊情境。
- 互動模式的呼吸光圈略過已停靠的工具鈕。

## [0.98.0] - 2026-12-18

單課頁拿掉上一課、下一課,Claude Code 的課改用一般課程頁,並修正 0.96.0、0.97.0 在 CI 上變紅的端對端測試。沒有資料庫結構變更;沒有對外的公開符號變更(移除的是站內元件與介面文字)。

### 變更

- 所有課程的單課頁不再有上一課、下一課(桌面播放器控制列、手機底部工具列、頁尾連結);`LessonGate` 的 `children` 只收到這一課。
- Claude Code 的單課改走一般課程頁(`CourseLessonGate`),移除專屬的 `ClaudeCodeLessonPage` 與 `TOPIC_SCENES['claude-code']`;總覽頁的舊錨點轉址(`#remote`、`#fork`)改成所有課共用(`OverviewWithAnchors`)。

### 移除

- 介面文字 `prev`、`next`、`courseMapNext`、`pager`、`prevLesson`、`nextLesson`(中、英)。

### 修正

- 端對端測試:上下課斷言改為不存在;舊影片錨點測試不再找已移除的 `#fork` 區塊;直式測試不再要求 `LivePlayer` 的 `data-aspect`;一般課頁不檢查「資料庫的一句話」。

## [0.97.0] - 2026-12-18

`evoleap script outline`:唯讀的腳本大綱。沒有資料庫結構變更,沒有移除或改名的公開符號,既有指令行為不變。

### 新增

- CLI `evoleap script outline (-path 路徑 [-draft] | -id 腳本ID | -file 本機檔) [-n 旁白字數] [-json]`:一步一行列出索引、`id`、動作欄位、毫秒數、旁白前幾個字,另有 `cast`(演員與是否隱藏)與 `phases`;檢查點的 demo 項目縮排列出(編號如 `16.5`);`options`、`skip`、`interact` 顯示分支數與共幾步。大小約為整份腳本的五分之一(`launch/0.3`、`launch/1.2` 實測 19%、20%)。
- 動作欄位依 JSON 出現的順序列出;巢狀的 `do[]`、`props` 等只標 `[…]`/`{…}`,要看內容仍需整份取出(局部讀取見 ISS-38.2)。

## [0.96.0] - 2026-12-18

claude-code 的課直接進播放器、開發站預設開草稿、fc2-git 卡片外框。沒有資料庫結構變更。**不相容變更**:移除演員 `fc6-flow`、`loop-cycle`(沒有已發布腳本使用才移除,舊腳本若引用會載入失敗)。

### 新增

- 開發站(`import.meta.env.DEV`):課程有草稿時預設開草稿,`?draft=0` 回到已發布,`?draft=1` 強制看草稿;`draftHref(href, false)` 在開發站寫 `draft=0`,正式建置仍是拿掉參數。
- `fc2-git` 的 `look: "card"`:外框置中、最寬 64em,寬度模式同瀏覽器卡片。
- 伺服器:只有草稿的腳本,課不是 open 時可以先掛上(`lesson set -script`),課要開放前仍須發布腳本。

### 變更

- claude-code 的課不再有獨立的封面頁(`ClaudeCodeLessonPage`),和其他課程一樣直接進播放器(`TopicScenePage`,互動點一律 static)。
- `claude-desktop` 可操作卡片的輸入框滑鼠游標改成文字游標(展示卡不變)。
- `vibe-coding` 的 `sw12-finder`、`sw12-get`、`sw12-official` 由 html 改成 tsx 元件。

### 移除

- 演員 `fc6-flow`、`loop-cycle`;`ClaudeCodeLessonPage`;`topics.ts` 的 `CLAUDE_CODE_EXTRAS`、`scenarioAnchor`。

## [0.95.0] - 2026-12-18

乾淨舞台自動判斷、浮動 AI 的 Mac 基底與工具列版面、擬真 Finder、課程載入畫面。沒有資料庫結構變更,沒有移除或改名的公開符號。**行為變更**見下方「變更」前兩項(部署後,沒寫 `stage` 的已發布腳本中約 130 份會自動改走乾淨舞台,明寫 `"stage": "scaled"` 可保持縮放舞台)。

### 新增

- 演員 `mac-screen`:擬真 macOS 桌面(選單列、Dock、桌面圖示、桌布),窄畫面(≤640px)轉成手機畫面;`ai-float` 沒指定基底時預設用它。
- `ai-float`:`place`(right/center)、`sessions`(左側 session 清單)、資料夾圖示、細捲軸;`toolbar: "used"` 在工具面板開著時也顯示工具列,工具列藏起來時仍佔位(基底不再突然縮窄)。
- `finder` 演員改成擬真 macOS Finder(側欄、工具列、欄位、斑馬紋、檔案類型圖示);新增選用 props `sidebar`、`view`、`theme`,舊腳本行為不變。
- 課程載入畫面 `LessonLoading`(迷你播放器骨架加動畫);管理員的 `StageBadges`(舞台種類與 AI 版本標籤);profit 1.12-ai 封面;devtools 當浮動工具。
- `/record` 與 `record:live` 能錄課程腳本(合併互動點 demo,乾淨舞台以 1280×720、像素密度 1.5 輸出 1920×1080)。

### 變更

- `usesFlatStage`:沒寫 `stage` 時,用 `ai-float` 的腳本、有互動點(live/demo/interact/cue)或自帶互動(頁面演員、整課 `look: card`)的腳本自動走乾淨舞台;`stage: "scaled"` 例外。
- 乾淨舞台的 `callout` 不再畫圈選與說明框,改用共通的霧化穿透(`kit.spotlightLayer`);演員自己畫標示的不受影響。
- 乾淨舞台:全螢幕字卡不再蓋住播放控制列(`.fs-safe` 建立堆疊脈絡)。
- 直式(portrait)錄影一律用縮放舞台,`RecordPage` 與 `record-live.mjs` 判斷一致。

## [0.94.1] - 2026-12-17

0.94.0 的部署被 CI 的端對端測試擋下,沒有上線;這一版只修測試,內容同 0.94.0。沒有不相容變更。

### 修正

- 端對端測試:手機直拿的底部工具列已經不放上一課、下一課,`navigation.spec.ts` 手機版改從課程總覽進下一課並確認沒有「下一課」連結,`portrait-drawer.spec.ts` 改成確認沒有上下課、有倍速鈕。

## [0.94.0] - 2026-12-17

手機播放器、浮動 AI 工具列的版面修正,以及本機開發站改讀正式機腳本。沒有資料庫結構變更,沒有不相容的介面變更。

### 變更

- 開發站(vite)的 `/api/scripts/` 與 `/api/admin/script-drafts` 轉發到 evoleap.io(`DRAFT_API` 可改),帶 `evoleap login` 的 token、不帶本機 cookie;腳本一律加 `draft=1`(有草稿就是草稿)。啟動時沒有 token 就不轉發、改讀本機並印警告。只影響開發,不影響正式環境。
- 手機直拿的播放器:底部工具列拿掉上一課、下一課,倍速與字幕鈕從右上角移到底部(倍速清單往上展開)。
- `ai-float`:窄畫面(底部抽屜)的 `avoid: "shrink"` 不再縮小基底,面板浮在上面(原本會把手機畫面擠壞);工具列展開時基底(含 `then-now`、瀏覽器、env-tabs、廣告後台)不再往左讓位,只看收合時的寬度;VS Code 工具面板的關閉鈕放進面板右上角。

## [0.93.1] - 2026-12-17

0.93.0 的部署被 CI 測試擋下,沒有上線;這一版只修測試,內容同 0.93.0。沒有不相容變更。

### 修正

- 端對端測試:`/record` 列為內部頁(不進 sitemap、加 noindex 的檢查),並從「每頁要有 h1」的清單拿掉(它是錄影用的頁面,沒有 h1)。
- 測試用資料庫範本補上 `tech-news/multi-session.json`(研發基地「AI 工具技巧」頁讀的腳本路徑)。
- `trellis-reel` 逐像素算畫面的單元測試:逾時放寬到 30 秒、每格上限放寬到 200 毫秒,避免 CI 慢機器誤判。

## [0.93.0] - 2026-12-17

software 1.1(以前、後來、現在)與 launch 1.1(部署到 GitHub Pages)改版用到的畫面元件,以及宣傳影片錄影工具搬家。沒有資料庫結構變更。有不相容變更(見「不相容變更」)。

### 新增

- 乾淨舞台:腳本頂層 `"stage": "flat"`(可帶 `safeArea`),畫面不縮放、依安全區排版(`web/src/live/flatStage.*`)。
- `ai-float`:獨立浮動工具(`tools[].actor` 掛另一位演員,例如 VS Code 風格的 `editor`;`sync`、`show`、`panelShow`、`avoid`)、動作 `tool`、`toolOpen`、`toolClose`、`aiLook`;`props.avoid: "shrink"`(面板開著時基底讓位);工具列按鈕平時不填色,開啟時才填色。
- `claude-desktop`:`chat: true` 與 `chatMode` 動作(同一個視窗就地切換 Chat 分頁);`edit` 只畫一列摘要(檔名與增減行數)。
- `editor`:`look: "vscode"`、動作 `write`、`play`、`run`、底部終端機、存檔與打開按鈕。
- `browser`:`contentMaxWidth`(視窗內網頁內容欄限寬)、`maxWidth`(視窗限寬並靠左)。
- `then-now`:內容全由腳本 props 傳入(`content.ts`);`write.editor: "tool"`;預覽可設 `maxWidth`、`contentMaxWidth`。
- `kit.spotlightLayer`:灰色半透明遮罩加霧化漸層的穿透區。
- `arch-map` 演員(架構圖動畫,單一物件有大小上限、整張圖有最大寬度)。
- 腳本介面檢查 `web/scripts/check-script-interface.mjs`、各演員 `INTERFACE.md` 與 `INTERFACE-POLICY.md`。
- 錄影、旁白、混音工具加 `--draft`(讀伺服器上的草稿,沒有草稿的檔照已發布版本)。
- evoleap CLI:找不到(HTTP 404)時結束碼 4。

### 變更

- 宣傳影片錄影改走 `/record`(`web/src/record/`,原本在研發基地裡的 promo 演員與頁面搬過來);`/record` 列為內部頁(未登入導去登入、加 noindex)。
- AI 自己測試的畫面:黑色一般箭頭、灰色圓暈,不再用紫色箭頭與框線。
- 互動模式的段落銜接按鈕(「下一步:後來」「下一步:現在」)移除。

### 不相容變更

- `claude-chat` 演員移除;`ai.actor`、`looks[].actor` 選項移除(聊天版改寫 `ai.looks` 的 `chat: true`)。
- `then-now` 不再有預設內容:`shop`、`asks`、AI 步驟等都要由腳本 props 提供(缺了載入時報錯);`sample.ts` 的課程文字、`signupCode.ts` 移除。
- 研發基地的宣傳影片頁(`PromoPage`)與 `studio/promo/actors/*` 移除,內容在 `web/src/record/`。

### 注意事項

- 用到上述新欄位的腳本要在部署這一版之後才能發布(software 1.1 的 `l0/0.intro.json`、launch 1.1 草稿)。
- launch 1.1 草稿新增與改過的旁白還沒有語音。

## [0.92.0] - 2026-12-17

腳本草稿改用 script id 操作,以及 launch 互動版用的示範網頁。沒有資料庫結構變更、沒有不相容變更(路徑版 API 與 `-path` 照舊可用)。

### 新增

- `script drafts` 與草稿儲存的回應每筆帶 `scriptId`、`title`(旁白、音軌清單的草稿帶主腳本的 id)。
- `GET`、`DELETE /api/admin/script-drafts/by-id/{scriptId}`;`POST /api/admin/script-publish` 接 `ids`(可與 `paths` 並用,重複的只發布一次)。
- CLI:`script draft-get -id`、`script draft-drop -id`、`script publish -id 腳本ID[,腳本ID…]`;`-id` 與 `-path` 擇一。只有旁白或音軌清單有草稿時,依 id 一樣找得到;依 id 丟棄會連旁白、音軌清單的草稿一起丟。
- 示範網頁 `gh404b`、`lx13-buy`(買網域)、`lx14-dns`(DNS 紀錄)、`lx15-connect`(把網域接到網站),給 launch 1.2、1.5、1.6、1.7 的互動版用。

### 注意事項

- 路徑開頭是 `by-id/` 的腳本,草稿的取得與丟棄不能再用路徑版(會被當成 script id)。
- 後端要先部署這一版,CLI 的 `-id` 才能用在正式機。

## [0.91.0] - 2026-12-16

software 1.2(安裝 AI 程式助手)改成可互動的版本,以及配合它的播放器調整。

### 新增

- 示範項目 `watch`:互動模式裡這一段照腳本播,播完再交給學員。
- `env-tabs` 的 `props.bar: false`(不排分頁列)、`ai-float` 的 `props.toolbar: "used"`(工具列等用到才出現)。
- 示範網頁 `sw12-get`(搜尋、下載、登入)、`sw12-finder`(家目錄與下載資料夾)。

### 變更

- 段落進度列加寬。
- 看草稿時不再顯示「正在看草稿」文字;手機上標題列讓出草稿切換的寬度。
- 播完只剩上一課、下一課時,不再畫外層底板與陰影。

### 注意事項

- 用到 `watch`、`bar`、`toolbar` 的腳本要在部署這一版之後才能發布。

## [0.90.0] - 2026-12-16

浮動 AI 外框與互動模式的共通行為,投放廣告課的廣告後台模擬,以及單課頁的草稿切換。

### 新增

- 演員 `ai-float`:基底鋪滿畫面,AI 介面與終端機浮在上面;演員 `ads-console`:教學用的廣告後台模擬。
- 互動模式:互動點的呼吸波紋、自動播放時的示範游標、腳本 `phases` 段落進度(切段不重置);見 `web/src/live/README.md` 2A.8。
- 單課頁給管理員的「已發布 / 草稿」切換;只有草稿的課直接看草稿。
- 首頁主題卡片列出單元;管理員的課程清單多列規劃中的課;「如何獲利」歸在上線分類。

### 變更

- 網頁元件(瀏覽器外框、後台、終端機、Claude 畫面等)字級上限 16px。
- 切到互動模式時一律播到下一個互動點;示範的終端機打字加快。
- 註冊示範頁不再顯示步驟指示列。

### 修正

- Claude 畫面輸出時自動捲到最新;拖時間軸時不再被拉回。

### 注意事項

- 用到 `ai-float`、`phases` 的腳本要在部署這一版之後才能發布。

## [0.89.0] - 2026-12-16

主題可以控制發佈:未發佈的主題與底下的課只有管理員看得到。部署時課程同步工作會加上 `topics.draft` 欄位,既有主題維持已發佈,只有「如何獲利」改成未發佈(取代前端寫死的不收錄)。

### 新增

- `evoleap topic set -topic ID -published true|false`;`topic list|show` 顯示 `published`;匯出與 `init` 帶著這個狀態。
- 未發佈主題的公開主題、課程清單、課程地圖、主題頁、腳本、觀看次數排除或回 404,SEO 頁面 404、不進 sitemap;管理員的 API 回應帶 `"draft": true`。已發佈的課共用其中的腳本時,照引用它的那一課把關。

### 變更

- `topic create` 建出來的主題是未發佈。

### 修正

- 課程清單載入完成時左側欄不再消失:課程地圖全部讀完(最多等 4 秒)才把佔位換成卡片。
- 課程清單左側的主題名稱超過一行時用省略號。

### 注意事項

- 有未發佈主題時不要退版到 0.88.x 以前:舊版把它們當成已發佈。一定要退的話,先把底下的課改成草稿(`lesson set -status draft`)。
- 部署後重新建置 `evoleap` CLI:舊版的 `db pull` 會丟掉 `draft` 欄位。
- 收回發佈後,瀏覽器快取的舊 API 回應與腳本最多還會用 5 分鐘。

## [0.88.1] - 2026-12-16

### 修正

- 0.88.0 的映像建置失敗、沒有部署:Dockerfile 在跑 `go test` 前沒有複製轉址表與共用案例。0.88.0 的內容隨本版上線。

## [0.88.0] - 2026-12-16

首頁改成課程清單、清單版面改版、單課可設搜尋標題、舊網址改用轉址表並記錄改號歷史。部署時課程同步工作會加上 `lessons.seo_title` 欄位與 `lesson_url_history` 資料表,並用改課紀錄回填歷史。

### 變更(破壞性)

- 首頁 `/` 改成全部課程清單,原本的首頁改為「主題課程」;導覽列只剩主題課程。
- 舊網址改由 `web/src/content/redirects.json` 決定目的地:指向未發佈課的舊網址改到階段頁或課程頁;移除的頁面(`/proposal`、刪掉的課)回 410。`legacyCourseTarget` 與 `starterredirect.go` 移除。
- 後端 `LessonFile` 改名 `ScriptFile`。

### 新增

- 課程清單:單堂課海報封面、左側主題欄、熱門標籤、主題圖示、觀看次數、載入佔位卡、返回時回到原位置。
- 單課頁右上角的課程主題膠囊;AI 語音頭像移到播放器左側。
- 單課 `seoTitle` 欄位,指令列 `lesson set -seo-title`。
- 改課號、刪課時記錄舊網址,舊網址自動轉到新網址(301)或課程頁。
- `/api/topics/views` 多 `lessons`(單課觀看數)。
- live 演員 `bill-method`(訂閱收費畫面)。

## [0.87.0] - 2026-12-15

腳本檔改成只走新表(scripts、script_versions、script_tracks、lesson_scripts、collections、collection_scripts、script_aliases),程式碼不再讀寫、不再建立舊表 `lesson_files`、`studio_files`、`script_drafts`(舊表留在資料庫,穩定後手動刪除)。上線前已備份正式站(Cloud SQL 手動備份與腳本匯出)並用 v0.86.1 指令列對帳(`script migrate-check` 差異 0)。新版沒有回退到舊表的程式,出問題只能部署舊版並還原備份,切換後的新修改會失去。部署時先讓單一實例起來(啟動會替新欄位做一次性回填),再放量。

### 變更(破壞性)

- 移除研發基地(`studio_files`):沒有掛到任何課的腳本就是「未歸屬腳本」;課或單元被刪、換掉簡介影片時,腳本保留、只解除與課的關聯。
- `/api/admin/script-export` 不再有 `source` 欄位與 `?source=` 參數,有沒有歸屬看 `courseId` 是否為空;備份目錄與 index.json 的 `studio/` 改為 `unowned/`(舊備份的 `studio/` 仍讀得進來,視為未歸屬)。
- `script list -owners` 的 `source` 欄位改成 `owned`(布林);`db pull` 輸出的 `lessonFiles`/`studioFiles` 改成 `ownedFiles`/`unownedFiles`;`init`、`db pull` 會回報略過的孤兒旁白與重複路徑。
- 移除 `script migrate`、`migrate-check`、`model-reset` 與對應的管理 API;舊版指令列不能對新版伺服器使用。

### 修正與改進

- 已發布版本的旁白/音軌只增不改;只有草稿的腳本第一次發布時 script id、版本歷史、課關聯都保留;旁白可以先於主腳本上傳(主腳本只有草稿時存成草稿的軌),完全沒有主腳本的孤兒旁白才拒絕。
- 啟動時對 v0.86.1 遷移出的草稿做一次性、可重複執行的回填(`is_draft_main`、`base_hash`),讓草稿看得到、丟得掉、發布不被當成過期。
- 課程簡介影片的草稿可存可發布;旁白檔的歸屬跟著主腳本;舊格式備份同一路徑在兩處時以有歸屬的為準。
- 取單一腳本檔的資料庫查詢從二十幾個降到約 5 個;課改名、刪課時草稿指定的目標同步更新或清除。
- CI 在 Postgres 上跑腳本相關測試。

## [0.86.1] - 2026-12-15

沒有資料庫結構變更、沒有破壞性變更。0.86.0 的部署因 e2e(「全部課程」清單應有 7 張卡片,收到 9 張)沒過而中止,沒有上線;這一版修好並一起發佈 0.86.0 的全部內容(見下一節)。

### 修正

- 課程清單 API 只在「登入的管理員」才多列整門都先不公開、沒有主題的課;本機 `-open-studio` 不再把所有訪客當管理員(0.86.0 讓 e2e 的訪客拿到管理員的清單)。測試改成管理員要登入、`-open-studio` 的訪客仍是訪客。

## [0.86.0] - 2026-12-15

資料庫有新增 7 張資料表(`scripts` 等,見下),啟動時自動建立,不改任何既有表、讀寫與播放器行為,不需手動遷移;資料轉進新表要手動執行 `evoleap script migrate`(部署不會自動轉)。沒有破壞性變更。

### 新增

- 管理員可在課程清單與課程總覽逐堂預覽草稿課:清單多列整門課都先不公開的課(例如研發素材,卡片標草稿課數)、總覽多列先不公開的單元(標「先不公開」)、草稿課連到 `?draft=1` 播放草稿腳本;一般人與未登入者的清單與頁面不變(`GET /api/courses` 管理員不快取,不進 sitemap)。 登入的管理員的清單也列出沒有主題的課(研發素材、獲利等,歸在「尚未分類(僅管理員可見)」),卡片的「已開放 N 課」與「草稿 M 課」分開標。
- 腳本 ID 化階段 1 步驟 1(DOC-37、DOC-38):新增 `scripts`、`script_versions`、`script_tracks`、`lesson_scripts`、`collections`、`collection_scripts`、`script_aliases` 七張新表(啟動時只建表);`evoleap script migrate` 把現有腳本、草稿、旁白、課關聯轉進新表(冪等)、`script migrate-check` 唯讀對帳、`script model-reset` 清空新表;不改任何讀寫行為,舊表與播放器不變。


## [0.85.0] - 2026-12-15

資料庫有新增欄位:`lesson_files`、`studio_files` 各加 `script_id`(含唯一索引),伺服器啟動時自動補發,可重複執行,不需手動遷移。有行為變更:依路徑刪除腳本(`DELETE /api/admin/scripts/{path}`、`evoleap script delete -path`)在課程與研發基地各有一份時改成拒絕,不再兩份一起刪;Go 的 `store.DeleteScript` 多一個 `force` 參數。

### 新增

- 每一份腳本檔(`lesson_files`、`studio_files`)有自己的唯一 `script_id`(啟動時補發,匯出/匯入/備份保留;`script list -owners` 多回 `scriptId`);`evoleap script delete -id <scriptId> [-force]`(`DELETE /api/admin/scripts/by-id/{scriptId}`)精確刪那一份,依路徑刪在課程與研發基地各有一份時改成拒絕並列出兩個 id,不再兩份一起刪;刪課程擁有、且主腳本還在用的 `.voice.json`/`.mix.json` 要 `force`。主鍵仍是 path(過渡期)。

### 變更

- 隱私權政策(中英文)補上 Google Ads 廣告成效追蹤說明(註冊成功 `sign_up` 事件、cookie、退出方式),最後更新日期改為 2026-12-15。
- 研發基地移除「開發 → 直式舞台」頁(`/studio/portrait`,文字已存 omixor DOC-28);「開發」頁籤預設頁改為演員互動。直式舞台本身(`live/`、播放器、課程腳本)不變。

## [0.84.0] - 2026-12-15

沒有資料庫變更、沒有破壞性變更。

### 新增

- 註冊成功時送出 GA4 事件 `sign_up`(`method` 是 `password` 或 `google`),給 Google Ads 的「註冊」轉換匯入;只在設定了 GA4 評估 ID 的正式站送出,不帶個人資料。Google 登入只在帳號剛建立(2 分鐘內)時才算註冊。
- 全課程已全部搬進主題課程,移除只為它存在的實體檔(`full-course-removed.json`、研發基地的 `data/full-course.json`、`fullCourse.ts` 與測試);`full-course/site/` 示範網頁仍被 profit、launch、software 的腳本使用,保留。

## [0.83.1] - 2026-12-15

沒有資料庫變更、沒有破壞性變更。0.83.0 的部署因 CI 的 Go 測試(`TestLocalImport`,Postgres)沒過而中止,沒有上線;這一版修好並一起發佈 0.83.0 的全部內容(見下一節)。

### 修正

- `store.LocalDB.Backup`:資料庫是 Postgres 卻拿到 SQLite 設定時,不再送出 SQLite 的 `VACUUM INTO`(在 Postgres 會得到 `syntax error at or near "INTO"`),改成直接回錯誤;`TestLocalImport` 有 `TEST_DATABASE_URL` 時改走 `pg_dump`(容器名可用 `TEST_PG_CONTAINER` 指定),CI 的 Postgres 不再失敗。

## [0.83.0] - 2026-12-15

沒有資料庫結構變更。後端有安全修正。腳本路徑改了(研發基地的腳本不再放在 `lab/` 底下),腳本在資料庫,部署不會自動寫入:新路徑要先用 `evoleap script push` 放進正式機(正式機已有,舊的 `lab/` 檔還留著,不影響)。研發基地的資料檔(`web/src/content/live/data/`)已沒有頁面讀它,不必推。

### 不相容變更

- 移除訂閱制:課程與課的 `access` 只接受 `free`、`login-free`(CLI 與管理 API 不再接受 `subscription`);課程資料的 `tier` 欄位、API 的 `subscription_required` 錯誤、模擬身分「已訂閱」拿掉。資料庫裡其他值的舊資料只給管理員看;`courses.tier` 欄位保留不用。
- CLI 登入的核准(`POST /api/cli-auth/{id}/approve`)只認網站登入的 cookie,用 CLI token 核准回 401 `site_login_required`。
- `POST /api/cli-auth/start`、`exchange` 的本文上限 8 KB;瀏覽器練習場的一行指令上限 500 個字。超過回 400。
- 測試資料從 `server/internal/store/fixture/` 搬到 `server/internal/store/storetest/fixture/`(Go 套件路徑、`server -seed` 的目錄、Dockerfile 的 COPY 一起換)。
- 研發基地移除已搬到 omixor 文件庫(DOC-20–35)的頁面:研究文章 /docs/*(只留即時教學畫面規格)、即時教學影像(`/studio/visuals`)、演員互動構想頁(`/studio/actor-interaction`,演員展示在 `/studio/actor-interaction/showcase`)、AI 自動化情境(`/studio/ai-scenarios`,資料檔 `data/ai-scenarios.json` 一併移除)與「構想」分頁。全環節課程清單的資料檔(`data/full-course.json`)清空,逐堂記錄在 `scripts/full-course-removed.json`。
- 研發基地移除大綱與提案頁:`/studio/ai-tools`、`life-tools`、`l1-ideas`、`vibe-coding`、`ai-agent/fields`、`ai-agent/structure`、`ai-agent/cover`、`advanced`、`kids-family`、`kids-web`、`web-basics`、`print3d-lesson`;`/studio` 改導向 `/studio/docs`。各堂試做的網址(例如 `/studio/vibe-coding/4-1`、`/studio/kids-web/xray`)照舊。
- 移除課程編排工具(`/materials/course-map` 與開發站的 `/__studio/course-map`)、舊版宣傳影片錄製工具(`npm run record`、`src/studio/recorder/`)、演員 `dom-tree`。
- `browser` 演員一定要寫 `props.site`(以前沒寫就用第一個版本);網頁版本在 `load` 時才下載,不經舞台直接呼叫 `init` 的程式要先呼叫 `load`。

### 修正

- CI 的 `TestLocalImport` 在 Postgres 上失敗(`VACUUM INTO` 語法錯誤):測試用 SQLite 的本機資料庫設定去備份 Postgres。測試改成跟 `TEST_DATABASE_URL` 同種(用 pg_dump 或 `TEST_PG_CONTAINER` 容器),`Store.Backup` 在設定與連線資料庫種類不一致時直接回錯誤、不執行 SQL。
- 播放器:修 Safari 旁白無聲、游標位置與旁白間隔、整段錄音切割。
- E2E:先不公開的「如何獲利」頁(`/courses/profit`、`/en/courses/profit`、`/topics/profit`)列入「不收錄」的檢查;`/studio/nope` 不再期待 404(管理員拿到研發基地 HTML,見上方「新增」)。
- 安全:登入後的導向路徑(`safeNextPath`)擋掉夾控制字元、或解析後變成 `//` 開頭的路徑。
- 安全:開發站的研發基地把關擋掉大小寫、百分比編碼、多餘斜線與 `/@fs/` 絕對路徑的繞法;dev server 的 `server.fs.deny` 加上本機資料庫、金鑰與研發基地 token。
- 安全:`.dockerignore` 排除本機資料庫、金鑰、錄影與本機限定的靜態檔;測試 workflow 的 token 改為唯讀(`contents: read`)。
- 播放器:時間不再倒退(從練習點接著播不會馬上又停在同一點);銷毀時移除全域的監聽;章節卡的長副標在直式手機不再超出畫面。
- 帶著做的互動點:拖曳或接續進度掛在中段時,前面的動作一次補齊;示範之後的測驗能換上畫面,從示範做完的樣子開始。
- 首頁階段名稱重複時的 React key。

### 新增

- CLI `evoleap script delete -path 路徑`(`DELETE /api/admin/scripts/{path}`):刪已發布的腳本;還有課或課程簡介影片在用時拒絕。
- 有主幹架構圖的場景(`env-tabs` 的 `props.stages`):架構圖走到哪一步,AI 分頁的任務選單與對話、終端機跟著換;`props.runs`、終端機命令列挑指令、任務的 `then`;規則見 `web/src/live/README.md`「主幹架構圖」。
- 示範寫了 `cue` 的互動點,控制列可切「自動播放/互動」。
- `env-tabs` 的訊息分頁(`"view": "chat"`,手機聊天)與畫板(`"look": "board"`)。
- `browser` 演員:`look: "board"`,網頁素材可宣告 `data-bw-signal`、`data-bw-press`、`data-bw-url`、`data-bw-outside`、`data-bw-stage`。
- 演員 `agent-loop`(AI 助理怎麼呼叫工具)、`fc6-flow`(節點與連線的流程圖解)。
- 課程示範網頁素材:`content/live/` 的各課 `site/`(含 `ai-tips`、`fb-autopost`、`life-tools`、`full-course`),大多是 React 元件。
- 沒有預先產生 HTML 的 `/studio/…` 網址,管理員(含本機 `-open-studio`)拿到研發基地首頁的 HTML,由前端路由決定(不認得就顯示找不到頁面);沒登入導向登入頁、不是管理員回 404,和有預先產生 HTML 的內部頁一樣。
- 本機固定用 Postgres(`server/.env` 的 `DATABASE_URL`);`evoleap db pull` 改經本機後端匯入(`POST` 匯入端點只在本機、資料庫也在本機時開放,Cloud Run 上不存在)。
- 示範網頁遠端模組試作(`npm run site:module`,只有開發模式會載入,正式站不多發請求)。
- 研發基地:3D 列印宣傳片(放大操作畫面、滑鼠操作動畫、結尾追蹤提示)。
- 「如何獲利」(`profit`)主題頁 `/topics/profit` 與課程頁路由 `/courses/profit`(還沒上正式站:noindex、不進 sitemap)。
- L2 大綱加單元 6 的「讓 AI 連上瀏覽器開發者工具」、單元 15「串接 Facebook App 自動發文」(含 15.1–15.3 試做頁路由),課程地圖同步。
- 研發基地「錄 Reel」(`/materials/reel`,只有本機開發站):貼宣傳片預覽網址或腳本路徑,錄成直式 mp4。
- `scripts/course-inventory.py`:產生課程清單(唯讀);evoleap CLI 用環境變數 `EVOLEAP_CLI`,沒設就用 PATH 上的。已融入正式課的堂記在 `scripts/full-course-removed.json`。
- iOS App(`ios/`,SwiftUI,0.1.0):課程列表、課程地圖,課頁內嵌網站;用 xcodegen 產生專案,不進映像建置。

### 變更

- 網頁素材全部改成用到才下載(`browser` 演員的主包由約 2.3 MB 降到約 0.25 MB,換成很多小檔)。
- 研發基地試做用的網頁素材從 `content/live/lab/site/` 併到各課的 `site/`,跟其他課一樣放在公開的靜態檔裡(以前只有管理員下載得到)。
- 研發基地的腳本路徑移出 `lab/`(`actors/`、`demo/`、`book/`、`fable/`、`scenes/`、`kids-trial/`、`vibe-coding/trial/` 等)。
- 網頁怎麼運作 0.1–3.4 都用靜態版面(原本只有 1.1、1.2)。
- launch 2.8 不再自動開始互動。
- `claude-desktop` 輸入框沒有內容時不顯示送出鈕。
- 本機開發伺服器(Vite dev)看課不擋登入;正式建置不變。
- L2 大綱移除「讀懂 AI 產生的程式碼」一課,調整部分單元時數。
- `.gitignore` 忽略 `.claude/scheduled_tasks.lock`(移出版控)、`.claude/worktrees/` 與 `__pycache__/`。

### 移除

- 研發基地 `print3d-video` 的腳本、參考 JSON 與試聽語音。

## [0.82.0] - 2026-12-14

沒有資料庫結構變更、沒有後端變更。launch 2.1「建立帳號與專案」需要這批程式才能播(課程腳本與旁白清單在資料庫)。

### 新增

- launch 2.1 用到的播放器功能:`env-tabs` 分頁、AI 手動任務、`browser` 演員的示範網站可用 React 元件(`scripts/site-to-react.mjs` 從 `index.html` 轉成)、順序互動模式;示範網頁 `lp23-signup`。

## [0.81.0] - 2026-12-11

沒有資料庫結構變更、沒有後端變更。launch 0.2 的 live 版腳本(在資料庫,正式機已更新)需要這批程式才能播。

### 新增

- 演員 `launch-plan`、`launch-pick`(launch 0.2「上線前要想清楚的事」的 live 版):`launch-plan` 讓學員把菜單頁、訂購單放到靜態託管或伺服器,訂購單在伺服器時再選資料存自己的電腦或雲端資料庫,請客人試用看結果;`launch-pick` 做另外兩個選擇(免費網址或自己的網域、寄信金鑰放程式裡或伺服器設定),看請求走過哪幾站。演員用到時才下載,不用另外登記;說明在 `web/src/live/README.md` 演員表。腳本在資料庫,正式機的 launch 0.2 需要這批程式才能播。

## [0.80.0] - 2026-12-11

沒有資料庫結構變更。後端放寬一條規則,舊的呼叫方式都不變。軟體課 3.2「換風格、把細節做細緻」的預覽網頁需要這批程式(該課腳本與旁白在資料庫,隨這個版本更新並開放)。

### 變更

- 一份腳本可以讓別一課共用:`lesson set -script 路徑` 以前只能指向屬於這一課的檔,現在可以指向任何一課擁有的腳本(軟體課 3.3 直接用 launch 1.1 的),照擁有它的那一課的狀態與權限把關;擁有者改名、搬走、刪除時,共用的那一課要自己處理。不屬於任何一課的檔(簡介影片、研發基地)仍然擋下。

### 新增

- 軟體課 3.2 的預覽網頁:`fc5-2-style`(換風格後)、`fc5-2-polish`(第一次細緻化)、`fc5-2-refined`(指正後)。

## [0.79.0] - 2026-12-11

沒有資料庫結構變更、沒有後端變更。軟體課 3.1「用 AI 做出個人介紹頁」的 live 版需要這批程式才能播(該課腳本與旁白在資料庫,隨這個版本更新並開放)。

### 變更

- 有示範(`demo`)的 live 互動點,播完一律留在可操作的畫面,不再收回影片舞台;腳本不用也不能再用 `keep` 控制(寫了不會報錯,只是沒作用)。launch 1.2、onagent 1.2、序章的 `fix` 播完的行為跟著變。
- 登入提示(課程播完浮出的那條):改成卡片,一句說明加深色「登入」按鈕;手機直式的 live 畫面播完不再浮出,免得蓋住輸入框。說明句文案改成完整一句(中英文)。

### 新增

- claude-desktop 的 `try`(學員接手的任務流程)可以用 `todos` 步驟(待辦清單)。
- 軟體課 3.1 的預覽用靜態頁 `fc5-1-empty`。

## [0.78.0] - 2026-12-09

沒有資料庫結構變更。後端 API 與 CLI 各加一個欄位,舊的呼叫方式都不變。

### 新增

- 課可以換單元:`PATCH /api/admin/courses/{id}/lessons/{lesson}` 多一個 `unit` 欄位,`evoleap lesson set -unit 單元`;課排進新單元裡課號比它大的第一課前面(沒有就排最後),後面的課位置順延。找不到單元會擋下。課號改號(`lesson rename`)之後單元位置不對時,用它搬,不用刪掉重建(重建會丟掉英文譯文與進度)。

## [0.77.0] - 2026-12-09

沒有資料庫結構變更、沒有後端變更。launch 1.1「部署到 GitHub Pages」的 live 版腳本與旁白清單需要這批程式才能播(該課腳本在資料庫,正式機尚未更新)。

### 新增

- `env-tabs` 演員(`live/actors/env-tabs/`):一般網頁排版、上方一排分頁,每個分頁可以是 AI(claude-desktop,可帶 `try` 讓學員接手)、終端機(`view:"terminal"`,只展示)或瀏覽器(`view:"browser"`,學員能直接捲動、點擊);示範時依步驟的 `env` 自動切分頁。
- `gh404` 網站頁(`content/live/launch/site/gh404/`):「這裡還沒有網站」,GitHub Pages 部署前的公開網址分頁用。
- `Actor.bare`:頁面演員自己畫卡片時,靜態版不再外加一層框。
- `claude-desktop` 任務選單的 `try.blank`:輸入框一開始是空的。

### 變更

- 任務送出後(示範與學員自己按)輸入框一律清空;原本會留著剛送出的那一句。
- `webSize`:量安全區與返回鈕決定頂端讓開的距離,改善 iPhone 上標題列蓋住內容;當一般網頁排版(`data-flow`)的演員不再另外算讓開的距離。
- live 的課拿掉鏡頭放大時,保留演員自己的 `focus` 動作(如 dom-tree),並處理所有巢狀步驟。
- 手機版 `.A-env-tabs` 比照其他面板演員:字幕貼底、面板填滿。
- launch 的 `autoStart` 加上 1.1、2.8。
- `browser` 演員匯出 `BrowserKind` 型別。

## [0.76.0] - 2026-12-06

沒有資料庫結構變更、沒有後端變更。軟體課 1.4 的 live 版腳本與旁白清單需要這批程式才能播(1.4 的新腳本在正式機還是草稿,尚未發布)。

### 新增

- `workspace` 演員:Finder 加 AI 助手(`live/actors/workspace/`),給「認識專案」這類帶著做的課;路徑列在 Finder 視窗底部,列與路徑段的點選會發出 `ws:open:/路徑`、`ws:select:/路徑`;條件 `exists:`、`!exists:`、`cwd:`。
- 共用的 AI 選項執行器 `live/aiAsks.ts`(`AiAsk`、`askRelevant`、`mountAsks`),`devtools` 與 `workspace` 共用。
- 研發基地 `/studio/elephant-lesson`:大象學習課的試作小段(`elephant-seeds` 演員,試作中,畫面還是舊版造型)。
- Blender 大象模型腳本 `web/tools/elephant-blender/`(研發用,不進網站)。

### 變更

- `devtools` 演員改用共用的 AI 選項執行器;`asks.when` 寫錯時的錯誤訊息會標出是哪個演員。
- AI 示範的步驟執行時出錯,視為做不了(AI 說明後停住),不再讓 AI 圖示卡在忙碌。
- `ask:` 小任務的判斷改為所有演員共用(`reached`)。

### 移除

- 播放列的「提示詞」複製鈕與面板,連同 `course.prompts`、`promptsOf`、播放器 i18n 的 `prompts`、`closePrompts`、`copy`、`copied`、`copyFailed`。

## [0.75.0] - 2026-12-06

沒有資料庫結構變更。軟體課 2.5 的新版腳本與旁白清單需要這批程式才能播(2.5 在正式機仍是草稿)。

### 新增

- `devtools` 演員的練習面板(`props.play`):AI 助手分頁、Console 可以打字(`run`)、Styles 顯示被蓋過的宣告(`fix: "css"` 的範例)、`reset` 回到起始畫面、`pane`/`chat` 動作;寬畫面時 AI 與瀏覽器並排。
- 共用的 AI 助手分頁 `live/aiPane.ts`(`fc2-git`、`devtools` 共用)。
- 課程自己的 AI 選項只列目前情境相關的:`devtools` 的 `asks[].when`、`id`;`fc2-git` 沒東西可存就不列「存檔」等;`aiDock` 的 `ask` 可以給函式,空清單有說明文字。
- 帶著做的課:小任務 `try.until` 支援 `ask:<選項代號或那句話>`、`mark: "ai-button"` 框起播放列的 AI 圖示。
- 演員可宣告 `interrupts(step)`:單純點選觀看(切分頁、選取、展開、看細節)不停影片,產生新畫面或文字的才停(`freePress`、`StaticActor` 接上)。
- 後端 `software-2.5` 瀏覽器練習場與 MCP 工具:`browser_console`、`browser_elements`、`browser_network`、`browser_eval`、`browser_styles`、`browser_fix`(`target: js|css`)、`browser_reload`;`reset_playground` 沿用。

### 變更

- **發話一律從播放列(或手機工具列)的 AI 圖示發出**:演員畫面上的對話輸入框改成只提示,不能點開選單(0.74.0 的「點對話輸入框打開選單」移除)。
- 帶著做的瀏覽器課:學員玩過之後按播放,畫面回到目前這段說明的樣子;自動接著播不還原。
- 帶著做的課的舞台底色與裁切在網頁排版的演員上拿掉,視窗陰影不再被切掉。

### 修正

- launch 0.3 登入後,點 AI 選項的切分頁與對話不再被後端丟掉(分頁、對話類步驟在瀏覽器裡演,其餘才送練習場)。
- 小任務判斷遇到推不出的狀態當作還沒做到,不讓畫面當掉;`asks.when` 寫錯載入就報錯。
- Elements 的展開箭頭不再是按鈕套按鈕(鍵盤改用左右方向鍵)。

## [0.74.0] - 2026-12-05

沒有資料庫結構變更。launch 0.3 與軟體課 2.4 的新版腳本需要這批程式才能播。

### 新增

- `fc2-git` 的「AI 助手」分頁(`props.assistant`,內嵌 `claude-desktop` 的通用樣式 `plain`)與 `chat` 動作。
- 課程自己的 AI 選項(`props.asks`):選的話、執行的指令與輸出、回覆演在 AI 助手的對話裡;點對話輸入框打開選單。
- 桌機寬畫面的 AI 助手課,畫面分頁並排工作區與儲存庫。

### 變更

- **帶著做的 git 課不再放說明卡片與上方提示條**(「重置」「略過這段」「下一步」一併移除),要看的字放在旁白或演員上,停下來時按播放繼續。
- 接播或拖時間軸會中止 AI 示範;往回拖一律重演分頁、終端機與對話;自動接播會等 AI 回完話。

### 修正

- 同一格畫面連演多步時,後一步看得到前一步的結果;接著練習場時分頁類步驟照常演。
- 沒有東西可存時 AI 不再說已 commit;示範中操作做不了會照實說明。

## [0.73.1] - 2026-12-05

沒有資料庫結構變更。

### 變更

- 課程清單不再標「試看」;需要登入的課仍標鎖頭,「規劃中」「草稿」照舊。

## [0.73.0] - 2026-12-05

沒有資料庫結構變更。**移除演員 `claude-modes`**:用到它的腳本(軟體課 2.1)要在部署後改推新版(`claude-desktop` + `props.try`)。

### 新增

- `claude-desktop` 的 `look: "card"`:手機是 iOS 版 Claude 的樣子、桌機是 macOS 版;`props.try` 讓學員接手(模式選單、挑任務、送出、確認卡)。
- 自由操作的共通方法 `live/liveSurface.ts`(`markLive`、`takeOver`、`watchSurface`)。

### 變更

- 播放中只有操作真的讓畫面內容改變才暫停;開合 Claude 的選單、點沒有作用的地方、捲不動的滑動不打斷。
- 整課都是 `look: "card"` 的舞台在有自由操作的播放器上不蓋手勢層。
- 沒開可操作功能的 card 課,輸入框不再看起來像能按。

### 修正

- 播放中點擊落在手勢層時,一般畫面(非 shadow DOM)收得到點擊。
- 對話捲動後,圈選框、虛擬游標與鏡頭目標的位置正確。
- 操作示範網頁時捲到的位置不會被講解蓋回去;點到本來就在原位的頁內連結不打斷。

## [0.72.0] - 2026-12-05

沒有資料庫結構變更。軟體課在正式站要改課號(從 1.1 順排,用 `evoleap lesson rename`),部署本身不改資料:起步舊網址在改號後 301 到新網址,其他舊課號的網址會指到別的課或找不到。2.1「認識 Claude 的模式」需要本版的 `claude-modes` 演員才能播。

### 新增

- 切換頁籤:演員表寫 `tab` 的兩位以上演員(`look: "card"`、同一個位置)上方出現頁籤,學員點了暫停影片看另一個畫面(`stage.peek`)。
- 演員 `claude-modes`:擬真的 Claude(手機是 iOS 樣式、桌機是 macOS 樣式),學員在真的位置切模式、挑任務、送出、回答確認,比較四種模式。
- `claude-desktop` 支援 `props.look: "card"`;工具步驟可寫 `"tone": "err"` 表示失敗。
- 起步舊網址 `/courses/software/intro`、`/0`–`/3` 轉到 `/1-1`–`/1-5`。

### 變更

- 整課都是 `look: "card"` 的腳本一樣算自帶互動,接得到自由操作。
- 首頁、展示頁、主題頁的序章連結與起步各課的互動點、提示詞改認腳本路徑,課號重排後仍對得上。

### 修正

- `fc1-terminal`:密碼提示停在等輸入,下一個動作之前不再先冒出新的提示字元。

## [0.71.0] - 2026-12-04

沒有資料庫變更、沒有破壞性變更(舊腳本照舊呈現)。注意:課程腳本在資料庫裡,部署不會更新;launch 0.1 要把新版腳本推上正式機,下面的呈現才會出現在那一課。

### 新增

- 網頁大小呈現(演員 `props.look: "card"`,`web/src/live/webSize.ts`):`fc1-terminal`、`net-trip`(上下排,本機／雲端頁籤、送出)、`chat`、`browser`。`browser` 手機畫成手機(`live/phoneFrame.ts`)、桌機畫瀏覽器視窗,網頁照螢幕寬度排版,可直接滑動、點擊。
- 自由操作:影片舞台上的互動畫面播放中也能點,下方「恢復播放」膠囊回到講解(`studio/interactive/freePress.ts`、`courses/ResumeButton.tsx`,互動課頁與 `LivePlayer`);演員表可寫 `"free": true`。
- 整課都是 `look: "card"` 的互動課頁沒有中央大播放鍵;還沒開播時是「開始播放」膠囊,互動點的「繼續」與略過也在同一顆膠囊。
- 示範網站 `content/live/launch/site/lv1`。

### 變更

- 舞台的 `callout` 不再把其他地方變暗:圈選掛在目標元素本身(`live/mark.ts`,和帶著做的課共用)。
- `useIdlePress` 併入 `freePress.ts`。

### 修正

- 手機直拿時,示範網頁(Shadow DOM)裡的內容滑不動。

## [0.70.1] - 2026-12-04

沒有資料庫變更、沒有破壞性變更。

### 變更

- 單課按「回課程地圖」時捲到剛才那一課(網址帶 `#lesson-課號`,該課所在單元收合著會先展開);`#stage-…` 單元連結照舊對齊頂端。
- 播放器控制列的 MCP 圖示只在接了 MCP 的課(有練習場)出現。
- 課程清單的 MCP 標籤圖示由插頭改成空心星芒(`courses/McpIcon.tsx`)。

## [0.70.0] - 2026-12-03

沒有資料庫變更、沒有破壞性變更。注意:`gitCourseFiles`(課程 0.3 練習場的起始檔案)多了 `bin/app`,正式機的 `launch/0.3.json` 腳本演員 `work` 要同步加上(已推草稿),否則網頁比對起始狀態不一致、不會連上練習場。0.69.0 沒有打過 tag,從 v0.68.0 起算的變更都含在這版。

### 新增

- 共通的 AI 對話框 `web/src/live/aiDock.ts`(演員只給選項與選了之後的處理,開關、選單、回覆、事件都在共通這邊;用法見 `live/README.md`「AI 對話框」)。頁面改用 `course-ai-toggle`、`course-ai-state` 事件,有 `.ai-dock` 就顯示 AI 圖示;打開時先暫停播放,選了之後選單收合 0.45 秒才動工作區。
- `fc2-git` 的 `drop` 動作與儲存庫分頁最新 commit 的「撤銷」按鈕(像 `git reset --soft HEAD~1`:檔案放回暫存區、存進版控的規則退回);練習場後端 `gitsandbox` 同步支援(`drop` 操作,新 commit 編號把撤銷掉的算進去,和演員一致)。
- 工作區有異動時捲動到該檔;終端機字體至少 16px(避免 iOS Safari 自動放大)。
- 帶著做的課的圈選框改成掛在目標元素上(`data-guide-mark`,樣式在 `GuideLayer.module.css`,任何演員都能用),不再疊一層,AI 對話框永遠在它上面。
- MCP 狀態按鈕(`McpStatusButton`、`useMcpLink`);研發基地 3D 列印宣傳片演員 `print3d-promo`。

### 變更

- 手機直式整頁固定(只在手機直式啟用)、播放條隱藏時也能拖曳進度、顯示區填滿畫面只留字幕空間。
- 移除舊的 3D 列印宣傳片錄製腳本(`studio/promo/print3d-video/`),改走標準的 `record:live` 流程。
- 課程 0.3 練習場起始檔案多 `bin/app`(見上)。

## [0.69.0] - 2026-12-02

沒有資料庫變更、沒有破壞性變更(遠端 MCP 改名 `evoleap-git` → `evoleap`:舊名字加過的人要在 Claude Code 移除再重加)。新增公開的 `GET /api/mcp/status`。

### 新增

- `fc2-git` 演員的腳本動作 `term`(切到終端機分頁、打一行唯讀指令並印出輸出,只放 `git status`、`git log`、`git check-ignore`、`ls`、`cat`)與 `pane`(切回畫面或終端機);終端機多支援 `git status --short`、`git check-ignore -v`、`git log -- <檔>`。「從做好到上線」0.3 的草稿用它在終端機示範 `git status` 等指令。
- 互動點的選項 `hideTitle: true`:標題不顯示在畫面上(只留給螢幕閱讀器),用在不想顯示標題的互動畫面(目前只套用在靜態演員的提示標題)。
- 課程 Git 互動區上方的「也可以用你的 Claude 操作」膠囊加上 MCP 圖示,登入前的膠囊整顆可點(去登入)。

### 修正

- 帶著做的 git 課(「從做好到上線」0.3 草稿)往回拖時間軸時,終端機分頁和裡面的指令不會跟著回去(停在後面的畫面、拖來拖去指令還會重複);改成終端機這一層(`term`、`pane`)只看播放位置,往回拖會清掉重演,學員自己操作的結果仍保留。

### 變更

- 遠端 MCP 的名稱從 `evoleap-git` 改成 `evoleap`(伺服器名稱與標題,課程頁教的 `claude mcp add --transport http evoleap …` 和授權時選的名字也跟著改),之後其他課程也用同一個連接器。已經用舊名字加過的人,在 Claude Code 移除舊的再照課程頁重加一次。
- 新增 `GET /api/mcp/status`(不用登入,回 `{"mcp": true|false}`):這個站有沒有開遠端 MCP。課程清單依它決定要不要標「MCP」,Cloud Run 上沒開就維持「互動」。
- 課程清單:接了 MCP 的課(目前是「從做好到上線」0.3,且這個站有開遠端 MCP 時)右側標籤從「互動」改成「MCP」,圖示是插頭;哪幾課接 MCP 記在 `web/src/courses/mcpLessons.ts`(新增接 MCP 的課時要和伺服器的 `gitScenes` 一起加)。

## [0.68.0] - 2026-12-02

沒有破壞性變更。資料庫多三張表(OAuth 用的 `oauth_clients`、`oauth_codes`、`oauth_grants`),伺服器啟動時自動建立,不用手動轉換;既有資料不動。遠端 MCP 與它的 OAuth 只在本機啟用,Cloud Run 上回 404。

### 變更

- `/api/cli-auth/start` 接受的回呼網址(`deploy-cloudrun.yml` 的 `CLI_AUTH_REDIRECT_ALLOWLIST`)多兩項,給 omixor 的網頁登入用:`https://omixor.io/api/auth/web/evoleap/callback` 與測試機 `https://omixor-tst.e-gps.tw/api/auth/web/evoleap/callback`。程式沒改,仍是逐字比對。

### 新增

- 即時腳本(管理員):`evoleap mcp`(stdio MCP)讓 AI 工具改一份臨時腳本,研發基地 `/studio/live-script` 即時照著演並回報載入結果;API 在 `/api/live-script`。臨時腳本只放伺服器記憶體,正式站多台執行個體不共用,主要給本機開發用。

- onagent 課切成兩課(1.1 範例、1.2 工具與做法);onagent 與「從做好到上線」0.3 打開就是互動畫面、旁白同步,互動時元件和播放時一樣大;git 練習面板改用點選忽略、字放大。
- git 練習場 `/practice/git`(原型,登入會員):遠端 MCP `/mcp` 用 OAuth 授權(僅本機,Cloud Run 上關閉),AI 工具模擬 git,頁面用 `fc2-git` 即時演出;不碰電腦上的檔案。管理員的 `evoleap mcp` 照舊。
- 「從做好到上線」0.3 多一段自己操作 Git:新增檔案、`.gitignore`、`git add`、`git commit`(`fc2-git` 的 `play`)。
- Git 練習面板多「畫面／終端機」切換(`fc2-git` 的 `terminal: true`,0.3 的互動區):模擬終端機可打 `git status`、`add`、`commit -m`、`restore --staged`、`log`、`check-ignore`、`echo … >> .gitignore`、`cat`、`ls`,輸出照真的 git(英文),和畫面共用同一份狀態,AI 工具的操作也會印出來。

### 修正

- E2E:`/connect`、`/practice` 的頁面算內部頁(不進 sitemap、noindex),SEO 測試不再誤判;展示頁播放版面的測試改成重複量到排好為止,CI 較慢時不會量到一半。上一次推送(76d83e7)的測試因為這兩個沒過,所以沒有部署,這一版一起發佈。

## [0.67.4] - 2026-12-02

沒有資料庫變更、沒有破壞性變更。

### 變更

- 課程頁的單課清單與全部課程頁的課程卡:「規劃中」「草稿」「開放 N 課」的標籤和標題同一行、靠右(原本在標題下面或上面一列);標題太長時只有標題換行。

## [0.67.3] - 2026-12-02

沒有資料庫變更、沒有破壞性變更。0.67.2 的 E2E 有一個測試(展示頁播放後的版面)沒過,沒有部署;這一版修好並一起發佈 0.67.2 的內容。

### 修正

- 直式舞台加寬(`fillWidth`)之後,改成明確請播放器重新縮放(`shell.refit()`),不再讓播放器觀察舞台內容的尺寸;後者會讓首頁展示頁的播放版面測試不過。

## [0.67.2] - 2026-12-02

沒有資料庫變更、沒有破壞性變更。

### 修正

- 3D 列印單元 2 的課(手機直拿):畫面比 9:16 寬、舞台兩側留空白時,舞台往兩側加寬(`fillWidth`),演員和工作區跟著變寬;比 9:16 窄的手機不變。播放器多觀察舞台自己的尺寸變化。

## [0.67.1] - 2026-12-02

沒有資料庫變更、沒有破壞性變更。部署流程改成建置與測試並行,第一次部署請看建置與部署兩個工作有沒有正常完成。

### 變更

- 3D 列印「設計」畫面(手機直式):視角四顆按鈕合併成一個下拉;匯出與視角同一排;選形狀移到調整區正上方,復原、重做、重新開始放進調整區;屬性面板下方的空位縮小、工作區加大;底部格子鋪滿整個顯示空間;視角選了沒被接受時選單會回到實際視角。
- 部署流程:建置映像與測試同時進行(測試沒過仍不會部署);E2E 從 4 份改成 6 份,讓最慢的一份縮短。

## [0.67.0] - 2026-12-02

**有資料庫變更**(`lessons.opened_at`,可為空);部署前先備份正式站資料庫。部署後 `print3d` 2.1 的腳本(已是草稿)還要配音才能公開。

### 新增

- **有資料庫變更:`lessons` 加 `opened_at`(可為空),啟動時自動加欄位並回填(從 `course_changes` 找第一次開放的時間,找不到的留空);部署前先備份。** 課第一次變成 open 時記下開放時間(之後改回草稿再開不變);課程地圖每一課多 `openedAt`;`GET /api/topics/views` 多回 `opened`(主題 id → 底下已開放的課最近一次開放時間)。首頁與全部課程頁的「新課先排」改讀它(開放不到 14 天),移除手寫的 `NEW_TOPICS`。
- 3D 列印 2.1「邊數越多越圓」(草稿,多邊形杯墊,範本):`print3d-design` 新增 `print: "coaster"`,多「列印」分頁(列印前檢查提示、裝料→選檔→開始→取件,沿用印表機畫面),邊數可拉到 64;3D 列印單元 2 的課打開就是互動畫面、旁白同步。

## [0.66.1] - 2026-12-02

沒有資料庫變更。

### 修正

- 主題頁的課程卡(從課程列出的等級卡,例如 onagent、AI Agent)沒有帶課程清單,有開放的課也一律標「規劃中」;現在有開放的課會標「已開放 N 課」。

## [0.66.0] - 2026-12-02

沒有資料庫結構變更。正式站資料庫還沒有 onagent 課,在建立前 `/courses/onagent` 回 404,不影響其他頁。

### 新增

- onagent 課切成兩課(1.1 範例、1.2 工具與做法);onagent 打開就是互動畫面、旁白同步,互動時元件和播放時一樣大。
- 首頁分類標籤(膠囊狀、帶圖示):全部、做軟體、上線與變現、親子動手做、工具與資料;選到的分類記在網址 `?cat=`。
- 新課「用 onagent 做 Agent 應用」(草稿,打造 AI 互動軟體・初階)`/courses/onagent`,第 1.1 課「看懂沙龍預約助理」與舞台演員 `salon-agent`(沙龍預約的模擬畫面)。

## [0.65.0] - 2026-12-01

沒有資料庫變更。上線後要重新推 `print3d/1.2.json`(先部署再推)。

### 變更

- 3D 列印吊牌的存檔、選檔改用畫面裡的虛擬檔案夾,不再下載或開啟裝置上的檔案,可以自己取檔名、存很多個;吊牌不再匯出 STL(造形工具照舊)。

## [0.64.0] - 2026-12-01

沒有資料庫變更。

### 新增

- 3D 列印吊牌讓學員練習存檔讀檔:做吊牌時存成 STL,列印時選這個檔打開;造形工具也可匯出 STL(mm、Z 朝上、封閉網格)。
- 3D 列印腳本播放中的操作有虛擬滑鼠:移到按鈕上點一下,畫面才開始變。
- 舞台演員 `print3d-nametag`:兒童 3D 列印 1.2「第一次列印」的名牌吊飾(打名字、檢查、切片、列印、取件)。
- 舞台演員 `print3d-design`:入門 3D 建模軟體的樣子(選形狀、拉尺寸、挖空、縮放、尺寸線、視角、線框、復原),供兒童 3D 列印課的互動腳本使用。
- 舞台演員 `mangrove-mudflat`:環境教育「清疏水筆仔」的泥灘(往上拖拔小苗、招潮蟹回來、保留區不能拔);研發基地試做頁 `/studio/mangrove-lesson`。

### 修正

- 3D 列印課停在互動點(換層高)時,面板上方的分頁按不了。

## [0.63.1] - 2026-11-30

沒有資料庫變更。

### 變更

- 3D 列印課講解部位時,標示直接釘在 3D 部件上(部件變色、引線、文字),不再畫平面的框和讓畫面變暗。演員介面多了選用的 `callout`,讓演員自己畫標示。
- 3D 列印課播放中控制列一直顯示、字幕墊高;點畫面空白處不再暫停,用播放條的按鈕。

### 修正

- 3D 列印課播放中拖不動印表機、點面板沒有反應(0.63.0 的「播放中點面板」實際上無效)。

## [0.63.0] - 2026-11-30

沒有資料庫變更。3D 列印第 1 課的新版腳本要這版以上才能播;旁白語音清單另外用 evoleap script push 上傳。

### 新增

- 3D 列印課第 1 課的部位操作:認識部位、移動三個方向、送料換色、加熱(`print3d-layers` 演員的新動作與面板分頁);整課寫成示範時間線時,隨時可以動手,影片暫停、按播放回到講解。**新版第 1 課腳本要這版以上才能播**。
- 3D 列印課沒在播放時也能直接操作印表機和面板(開播前、暫停時);按播放回到講解的畫面。
- `print3d-layers` 的移動操作改用滑桿;`jog` 可以指定位置(例如 `x=12`)。舞台的 `react` 多了 `fromFrame` 選項(從畫面目前的狀態演起)。

### 變更

- 3D 列印課的互動畫面不畫外層卡片、不放中央大播放鍵;場景鋪淡格線。
- 右側面板改清玻璃樣式(不模糊、不加底色),按鈕和分頁用膠囊形;四個層高選項排 2×2。

### 修正

- 3D 畫面上的噴頭、熱床點下去會選到 Y 軸滑軌。

## [0.62.0] - 2026-11-29

0.61.0 的部署因 CI 的 e2e 失敗沒有上線,這一版包含 0.61.0 的全部內容(見下一節),再加上下面的改動;資料庫轉換同 0.61.0(伺服器啟動時自動跑,部署前先備份)。部署成功後,要用 `evoleap lesson rename` 把「Vibe Coding 入門」單元的課號重排(4.3→4.1 …),重排前 29 堂草稿課沿用正式機現在的課號。

### 變更

- 課程清單(課程總覽頁與主題頁的課程地圖)每一列不再顯示第幾課,直接用課名當標題;播放圖示滑過去不再變色,圖示改用絕對定位置中;手機寬度(640px 以下)圖示垂直置中在「課名加一句話」那一塊。
- e2e:訪客紀錄的請求檢查加上 `lang`;清單的列改用課名完整比對找(原本用課號文字)。
- `fc2-git` 演員的線圖字級跟著舞台寬度縮放。

### 新增

- `fc3-table` 演員與 22 個網頁素材(`vibe-coding/site/fc*`):給 29 堂「用 AI 完成」草稿課的腳本使用。這 29 份腳本與新單元「環境與工具」(`env-tools`,現在的 4.3–6.3 六課)已用 evoleap CLI 寫進正式機(課程資料,不在這個版本的程式裡);29 堂都是草稿,只有管理員看得到。

## [0.61.0] - 2026-11-28

(沒有上線:部署因 e2e 失敗中止,內容併入 0.62.0。)每一課有固定的 key,追蹤紀錄改記 `lesson:<key>` 並另外記語言。**有資料庫轉換**:伺服器啟動時自動跑(可重複執行,Postgres 先鎖表再 `ALTER TABLE`):課補上 key、進度表主鍵加上 `lang`、舊格式的追蹤紀錄換成 key。部署前先備份資料庫;部署期間還在服務的舊版本存進度會失敗(主鍵變了,前端靜默略過,只是那段時間沒存到)。

### 新增

- 課的唯一 key(`lessons.lesson_key`,例如 `ls5e1c2cc2b2`):新增課時產生、永遠不變,改課號、換腳本都不影響;課程地圖 API 的每一課帶 `key`,匯出與 `evoleap db pull` 也帶著。
- 語言紀錄:中文版、英文版共用同一個 key,進度、兒童上課紀錄、訪客觀看另外記 `lang`(`zh-Hant`、`en`;沒帶的舊版前端當中文,不認得的語言回 400);進度分語言記。
- `evoleap lesson rename -course ID -lesson ID -to 新課號`:改課號;腳本歸屬、草稿、英文譯文(含原文與修改歷史)一起搬,播放進度不受影響。開放中的課改了舊網址會失效,沒有轉址。
- `evoleap db pull`:本機以正式機為準,唯讀讀出課程資訊與全部腳本,舊的 SQLite 檔改名備份後寫進新檔。
- 在真的 Postgres 上測進度表轉換的測試(`PG_TEST_DSN`,沒設就略過)。

### 變更

- 追蹤紀錄的課從 `live:<腳本>`、`kids:<腳本>` 改成 `lesson:<key>`:播放器仍送舊格式,伺服器寫入與讀取時換成 key;舊紀錄啟動時一次轉好,同一人新舊都有時留新的;對不到任何一課的(首頁導覽、簡介影片)照原樣。
- 進度表(`progress`、`child_progress`)主鍵加上 `lang`;`child_lessons`、`guest_views` 多一個 `lang` 欄位;舊資料都標成中文。
- 首頁主題卡片的觀看次數、後台各課統計與課名對照都認 `lesson:<key>`;後台統計同一人同一課的各語言版只算一次(留看得最完整的那版)。
- 兒童模式:任何一個語言版看完都算看完。
- 切換語言時,舊播放器最後一次存檔記在它自己的語言,不會寫進新語言的進度。
- 隱私權政策(中英文)加註紀錄包含看的是哪個語言版,更新日改為 2026-11-28。

### 移除

- 0.60.1 的網頁 App 設定(`manifest.webmanifest` 與相關 meta):不做加到主畫面的獨立視窗。

## [0.60.1] - 2026-11-28

### 新增

- 網頁 App 設定(`manifest.webmanifest` 與相關 meta):在手機、平板「加入主畫面」後以獨立視窗開啟,沒有瀏覽器的網址列與分頁列。

## [0.60.0] - 2026-11-28

首頁與兒童版介面改版,3D 列印機改用 Three.js。沒有資料庫變更;第 0 課要另外發布腳本 `vibe-coding/4.2.json`、兒童 4-1 要發布 `kids/4.1.json`、`kids/4.1-cards.json` 才會看到內容改動。

### 變更

- 首頁參照主題頁改版;卡片按鈕依目的地寫「主題課程」或「課程地圖」,進頁面停在最上方。
- 兒童版控制列改成圖示膠囊底座;旁白念完才往下一句;腳本可寫 `promptOnce`,互動題目只念第一次。
- 3D 列印機改用 Three.js,可拖曳轉動視角(只有用到時才下載)。
- Claude 示範畫面的權限模式名稱改為 `Manual`。

### 新增

- 尺寸演員 `box-size` 與研發基地試看頁。
- 第 0 課下載段落用的三款程式助手示意頁面素材。

## [0.59.0] - 2026-11-28

序章互動示範改版,所有互動課移除右側清單欄。部署後要另外發布序章的腳本與旁白清單(`l0/0.intro.json`、`l0/0.intro.voice.json`);舊版腳本在新版上仍可播。

### 不相容變更

- 互動課不再有側欄:沒有章節與步驟清單、互動點清單;上一課、下一課、提示詞、靜音改在播放器控制列(手機是底部圖示工具列)。重新作答要把播放條拖回互動點之前。
- 腳本的 `sidebar` 欄位不再使用。序章的新示範清單(`demo`)要這版以上才能播。

### 變更

- 序章示範:旁白主導的循序清單併入整課時間軸;點別段暫停、點回續播;手寫示範加入回頭修改;「後來」改為對話式 AI。
- 字幕分短句;旁白播放時左下角有語音動畫(腳本旁白清單有音量資料時跟著跳)。
- `voice.mjs` 收示範台詞並算每段音量。
- 移除研發基地的序章 B 版試做頁。

### 其他(0.58.1 之後)

- 3D 列印課的課程路由與試看頁(資料庫還沒有這門課)、虛擬 Agent 開發介面與宣傳短片演員(研發基地)。
- 主題頁等級卡只寫已開放幾課;課程總覽的簡介影片放進「開始學習」框。

### 新增

- 腳本草稿與發布：資料表 `script_drafts`（部署時自動建表）、`/api/admin/script-drafts`、`/api/admin/script-publish`、`evoleap script drafts|draft-push|draft-get|draft-drop|publish`；管理員在頁面網址加 `?draft=1` 預覽草稿。`script push` 行為不變。

## [0.58.1] - 2026-11-27

序章手機版版面與測試橋段、播放中的返回按鈕修正;序章新版互動改看腳本內容判斷,部署後腳本改回原始檔名 `l0/0.intro.json`。

### 變更

- 手機直拿的序章:做法與「繼續看」按鈕移到最下面,互動時不放重複的題目卡與倍速、字幕鈕,內容頂到最上面。
- 「人工點擊測試」改名「人工測試」。
- 序章用不用新版互動看腳本裡有沒有當一般網頁操作的演員,不看檔名;判斷用的讀取失敗時會重試。

### 修正

- 手機上測試清單與網頁預覽自動捲到正在測的地方。
- 播放中「← 課程地圖」「← 課程」不再跟著控制列淡出,觸控裝置一下就能按。

## [0.58.0] - 2026-11-27

序章換成互動版(B 版),`/topics/software` 加上特色介紹、導覽影片與互動展示。部署後要另外更新正式站的腳本與主題頁區塊(見下方)。

### 新增

- 序章 B 版:`then-now` 演員改為「以前自己寫、後來用框架、現在 AI Agent」三種做法,含單元測試與畫面測試;新演員 `loop-cycle`、`picture-card`;演員可當一般網頁操作(`page`、`press`、`auto`、`controls`)。課的腳本指向 `l0/0.intro-b.json` 時才走靜態互動,指向舊腳本時照舊。
- 主題頁區塊種類 `features`(圖文交錯),變體 `intro-demo` 是序章互動展示;課程數字、導覽影片(課程的簡介影片)、頁尾行動卡。
- 主題頁區塊與項目支援譯文(`page_section`、`page_block`),`GET /api/topics/{id}/page?lang=en`。

### 變更

- 播放器與互動展示在主題頁用到才下載;`LivePlayer` 新增 `onSettled`。

### 部署後的內容更新

- 上傳 `l0/0.intro-b.json`、`l0/0.intro-b.voice.json`,把 `software` 的 `0.intro` 指到它(5 分鐘)。
- 上傳 `guide/software-tour.json`,設為 `software` 的簡介影片。
- `software` 主題頁新增 `features` 區塊。

## [0.57.0] - 2026-11-27

`/topics/software`、`/topics/ai-apps` 改由同一個頁面照資料庫區塊畫,畫面和之前相同。

### 不相容變更

- 主題頁的大標、等級卡、中階課介紹改讀資料庫,前端不再有複本。沒有區塊的主題頁顯示「無法讀取」:部署這版前要先匯入區塊(正式站已匯入),新環境用 `gcs.mjs init` 復原。

### 變更

- 插圖代號不認得時用預設插圖;研發基地 L4 頁的先備條件讀資料庫。
- 研發基地(`/studio`)的項目不再測試;學員在用的 `studio/interactive`、`studio/practice` 與權限把關照測。

## [0.56.0] - 2026-11-27

主題頁區塊的後端。網站畫面不變:主題頁的前端下一版才改用區塊;上那一版之前要先把文案匯入正式站。

### 新增

- 資料表 `topic_sections`、`topic_blocks`(區塊種類 `hero`、`levels`、`cards`、`lists`、`units`),部署時自動建表。
- 公開 `GET /api/topics/{id}/page`;管理 API 與 `evoleap topic section-add|section-set|section-delete|section-order|block-add|block-set|block-delete|block-order`。寫入時檢查插圖與樣式代號、必填欄位,以及指向的課程、單元是否存在。
- 課程資訊匯出與 `init` 包含主題頁區塊。

### 變更

- `/topics/ai-apps` 搜尋引擎結構化資料裡的 AI Agent 課程描述,改讀資料庫 `ai-agent` 課程的 `description`(空的用 `summary`)。

## [0.55.0] - 2026-11-27

主題內容從整包 JSON 改成結構化儲存。部署時自動轉換,不用手動改資料;`GET /api/topics` 格式不變。部署期間(同步工作跑完到新版上線)不要改主題。

### 不相容變更

- 資料庫:主題內容改存 `topics` 的新欄位、`topic_items`、`topic_preview_sections`。舊的 `topics.content` 保留供退版(轉換後的修改舊版看不到),下一版移除。
- 主題翻譯改成逐欄、逐項:`i18n` 的 `topic` 種類不再有 `content` 欄位,改翻 `lede`、`tag`、`intro` 等欄位,以及新種類 `topic_item`、`topic_section`。
- `topic set -content-file` 拒絕不認得的鍵、超長的值,以及指向不存在課的 `start.path`。
- 當主題「開始第一課」的課不能直接刪。

### 新增

- `evoleap topic create|delete|order|item-add|item-set|item-delete|item-order` 與對應的管理 API。
- 課程資訊匯出(GCS 備份)帶清單項目 id,復原後譯文仍對得上。

### 內部

- 測試假資料從三個 JSON 檔改寫在 `server/internal/store/fixture/fixture.go`,內容換成假字。

## [0.54.1] - 2026-11-26

沒有不相容變更。0.54.0 沒有部署成功,這版連同 0.54.0 的內容一起發布。

### 修正

- 後台觀看紀錄顯示資料庫的課名(「課程名稱 · 課號 課名」),對不到才顯示原本的代號。
- 兩個依賴時序的 e2e 測試(0.54.0 的部署因此被跳過)。

## [0.54.0] - 2026-11-26

移除前端與資料庫重複的清單:首頁、主題頁、課程清單改讀資料庫。部署前不需要改正式資料。

### 不相容變更

- **首頁、展示頁、主題頁、全部課程依賴 API**:主題名稱與卡片內容、課程、單元、課的名稱、順序、狀態改讀資料庫,沒有靜態備援(讀取中顯示佔位,讀不到顯示「無法讀取」)。`/topics/*`、`/courses` 的 `<head>` 由 server 讀資料庫組出,讀不到回 `503`。
- **英文介面顯示資料庫譯文**:這些頁帶 `?lang=en`;主題的卡片內文(`topics.content`)還沒有英文,會中英混雜。
- 移除 `content/softwareOutline.ts`、`content/launchCourse.ts`;研發基地的網頁、兒童大綱資料搬到 `studio/proposal/`。

### 新增

- 資料庫新增的主題會出現在首頁。
- `evoleap topic set` 檢查 `content` 的欄位型別;前端略過型別不對的欄位,不讓整頁壞掉。

### 修正

- 隱藏單元不列在 `/topics/ai-apps`;隱藏單元的規劃章節頁 `noindex`。
- 進階課章節連結依單元 id;刪掉的單元顯示找不到。
- 資料還沒到時不把分頁標題改成首頁標題;錨點只捲一次。
- 階段已有開放課時,等級卡不再標「規劃中」。

### 已知缺口

- 進階課章節網址清單仍寫在前端(單元 1–4),新增單元要改前端。
- 研發基地課程編排頁任一門課讀不到會停在讀取中。
- 主題頁路由寫在程式裡,改資料庫的 `path` 不會搬路由。
- 版面與英文畫面沒有人工檢查過。

## [0.53.0] - 2026-11-26

腳本與英文譯文也以線上資料庫為唯一來源;repo 不再存腳本。

### 不相容變更

- **移除 repo 腳本**:`web/src/content/live/` 的 243 個腳本 JSON 刪除(刪除前與線上逐一比對一致)。部署與啟動不再從目錄補腳本:`cmd/server`、`cmd/sync` 的 `-live` 參數、Dockerfile 的兩處 COPY 移除。新站只能用 `node server/backup/gcs.mjs init` 復原。
- **移除 `server/internal/store/i18n_en.json`**:執行期不再退回內嵌英文;資料庫沒有譯文就顯示中文。
- **英文課程總覽需要資料庫**:`/en/courses/<課程>` 的 `<head>` 由 server 讀譯文產生,讀不到回 `503`、沒有這門課回 `404`;課名沒有已發布英文的課顯示中文並 `noindex`。
- **腳本工具改用 API**:`voice`、`mix`、`record-live`、canvas 預設從 `https://evoleap.io` 取腳本(`--api` 換伺服器、`--dir` 讀本機草稿);`voice`、`mix` 要加 `--push` 才寫回線上。
- `gcs.mjs restore` 預設輸出改到 `web/recordings/live-restore`;`server -seed` 目錄要含 `i18n_en.json` 與 `live/`。

### 新增

- `evoleap script list [-owners]`。
- 英文課程總覽的結構化資料(Course、麵包屑、不分階段的課另有 ItemList)。

### 修正

- 英文搜尋標題、描述沒翻時退回英文課名與簡介,不再放中文。
- 翻譯讀不到時中文課程頁照常回應,只有英文頁回 `503`;sitemap 只略過英文網址。
- `voice` 一次處理多份腳本時看得到剛產生的旁白清單;暫存清單比線上舊時不覆蓋。

### 其他

- 測試改用手造的小腳本與假譯文(`server/internal/store/fixture/`)。

### 已知缺口

- 真實腳本不再有自動檢查(能否演完、互動點定位、旁白字幕寬度、課頁指到的腳本是否存在)。
- git 不再保存腳本的新歷史,改完要執行 `gcs.mjs export`;GCS 舊版本只留 30 天。
- 實際語音合成、`mix --publish` 整條流程、`gcs.mjs restore` 與 `init`、Docker build、Postgres 沒有在本機測過。

## [0.52.0] - 2026-11-26

主題、課程與腳本改以資料庫為唯一來源;課程頁的 SEO 與單課路由改成依資料庫即時產生。

### 不相容變更

- **種子檔移除**:`server/internal/store/courses_seed.json`、`topics_seed.json` 刪除。部署與後端啟動不再寫入主題、課程、單元、課與英文初稿;空資料庫要手動執行 `node server/backup/gcs.mjs init`。同步工作(`cmd/sync`)只建表、把缺少的腳本檔補進研發基地、重算翻譯登記表。
- **`store` 套件**:`SeedCourses` 改為 `Seed(ctx, topicsJSON, coursesJSON)`(只給測試資料用);`SyncCourses` 只回傳 `error`;移除 `Open`、`SyncLessonFiles`(測試改用 `storetest.Open` 與 `fixture`)。
- **課程頁需要資料庫**:課程總覽、單課、規劃中章節頁的 `<head>` 由 server 讀資料庫產生,沒有靜態備援:讀不到回 `503`(含 `Retry-After`),資料庫沒有回 `404`。課程資料快取 1 分鐘,過期後讀不到不沿用舊資料。
- **sitemap 與收錄**:只列開放、有腳本且單元未隱藏的課;還沒開放或沒有腳本的課頁標 `noindex`。
- **移除 `server/backup/export.ps1`**:備份改用 `node server/backup/gcs.mjs`(Mac、Linux、CI;不支援 Windows)。

### 新增

- **課程結構的管理指令與 API**:`evoleap course create|delete|order|outline`、`unit add|set|delete`、`lesson add|delete`。刪掉的課,腳本移到研發基地、譯文刪除(舊值留在翻譯歷史)。新增課號會檢查網址撞名與欄位長度。
- **單課頁動態路由**:CLI 新增的課不用重新 build 就打得開;有手寫內容的課照用,沒有的用該課程的通用版型。新增 `GET /api/seo/page`。
- **GCS 備份與手動初始化**:`gcs.mjs export|restore|init`;課程資訊(含英文譯文)與腳本一起備份。新增 `GET /api/admin/catalog-export`、`POST /api/admin/init`(只接受空資料庫)、`evoleap catalog init`。
- `server -seed <目錄>`:用固定測試資料初始化(只給測試)。

### 修正

- 換掉或拿掉課程簡介影片時,舊檔移回研發基地;旁白與音軌清單跟著主腳本走。
- 隱藏單元的課不再出現在課程總覽頁的結構化資料。

### 其他

- 測試資料換成小型的行為測試資料(`server/internal/store/fixture/`),移除前端手寫清單與正式課程資料的比對。

### 已知缺口

- 首頁與 `/topics/software` 的等級卡片仍用前端清單,新增的軟體課不會出現在卡片上;新增整門課仍要部署。
- 靜態 `/en` 頁仍在建置時讀 `i18n_en.json`。
- `gcs.mjs export`、`init` 的新版流程沒有對實際後端跑過;`catalog-export` 部署後才能用,第一次部署後要執行一次 `export`。
- Postgres 與 Docker build 沒有在本機測過。

## [0.51.0] - 2026-11-25

沒有不相容變更：對外的 API 與頁面回應內容不變（`?lang=en`、`/en` 逐欄與舊版一致）。

### 新增

- **課程資訊的翻譯進資料庫（通用欄位表）**：英文翻譯從內嵌的 `i18n_en.json` 搬進資料庫，原表（課程、單元、課、主題）仍只存繁體中文原文。新增四張表：`i18n_sources`（可翻譯欄位的登記表，副本，以原表為準）、`i18n_translations`（譯文，一個欄位一列，附狀態、翻譯時的原文雜湊、來源）、`i18n_translation_history`（只新增的異動紀錄）、`i18n_languages`（語言、回退語言、是否公開）。原文改過、雜湊不同就是「過時」，舊譯文仍顯示。課程同步工作把 `i18n_en.json` 當初稿種子補進資料庫（published、來源 import、**只補缺不覆蓋**），上線後以資料庫為準；資料庫一列英文都沒有時退回內嵌種子，部署順序不會讓英文消失。後端讀取改成由資料庫組語言包（記憶體快取 30 秒，寫入時失效）。
- **`evoleap i18n` 指令與管理 API**：`list`、`get`、`set`、`missing`（`GET/PUT /api/admin/i18n*`，只有管理員）。`set` 預設是草稿，要上線加 `-status published`；寫入會記異動紀錄，值頭尾空白會去掉。
- **腳本備份匯出**：唯讀的 `GET /api/admin/script-export` 與 `evoleap backup export`，加上上傳腳本 `server/backup/export.ps1`，把 `lesson_files`、`studio_files`（含旁白清單與音軌清單）備份到 `gs://evoleap-backup`（只當備份副本，資料庫與網站讀取方式不變）。只上傳內容有變的檔，對照表放 `server/backup/gcs-manifest.json`；說明見 `server/backup/README.md`。只在本機後端對測試前綴實測過，正式站要先部署這版、再重新 `evoleap login` 才能跑。

### 已知缺口

- 預先產生的 7 個靜態英文頁（`web/src/seo/enPages.ts`）仍在建置時讀 `i18n_en.json`，改資料庫的譯文不會更新它們，需要之後的重產機制。
- 新資料表只在 SQLite 測過，Postgres 沒實跑過；第一次部署由課程同步工作建表並匯入。

## [0.50.1] - 2026-11-25

v0.49.0、v0.50.0 的 e2e 都沒過（Deploy 被跳過，正式站停在 0.48.2）；內容以 0.50.0 的條目為準，這版只修讓測試通過的問題。

### 修正

- **公開課的 `browser` 演員被打包成內部檔案，一般訪客載不到**：0.49.0 把網頁運作知識 1.3–3.4 的腳本搬進公開的 `content/live/web/`，但它們用的 20 個網頁素材（`lt-web-*`）還留在 `content/live/lab/site/`，`browser` 演員因此被判成內部 chunk（`assets/internal/`），非管理員下載會 404，序章三課跟著播不動。素材搬到 `content/live/web/site/`。
- **序章 B 版頁面有兩個 `<h1>`**：「現在」的模擬網頁預覽裡用了真的 `<h1>`，改成 `<p>`。
- **e2e 對齊現況**：手機窄視窗導覽只顯示等級代號；直式靜態版面在互動點刻意隱藏課程資訊。測試改成符合這兩個設計（「抽屜不展開」的斷言保留）。

## [0.50.0] - 2026-11-25

研發基地的試做與共用播放器的調整；已上架課程的內容與腳本沒有變動，沒有不相容變更。

### 新增

- **序章 B 版開場互動試做**（`/studio/software-intro-b`，腳本 `content/live/lab/l0/intro-b.json`，演員 `live/actors/then-now/`）：播放一開始（第 0 秒）就是互動介面、不用字卡，字卡上的資訊併進旁白；公開的 `/courses/software/intro`（A 版）沒有動。B 版沒有老師登場，也還沒有 A 版的後兩題選擇與配音。
- **播放器邊播邊互動**：互動點支援 `"live": true`（不暫停、手勢層讓路、控制列常駐），互動檢查點新增 `until.spot`；手機直式的靜態版面有調整。
- **TRELLIS.2 介紹片**（直式宣傳片，研發基地試做，腳本 `content/live/promo/trellis-reel.json`，演員 `studio/promo/actors/trellis-reel/`）：從遊戲素材生成講到原理（迷霧凝聚、解碼成 O-Voxel、方格轉網格並整理成貼圖的由上到下掃描動畫），共 9 段，結尾是 evoleap 追蹤畫面；開頭 GLB 卡下方用中文標示 PBR 四項。3D 示意用 Poly Haven CC0 的大理石半身像，致謝在該目錄 `assets/ATTRIBUTION.md`。旁白為 Gemini TTS（Charon，新聞語氣），語音檔 `trellis-reel.voice.json`，各段時長依音檔秒數對齊，全片約 76 秒。

### 變更

- **共用播放器的浮動控制列改成無外框**：會影響所有課程的控制列樣式。

## [0.49.0] - 2026-11-25

### 新增

- **首頁主題顯示觀看次數,並依次數排序**:新增公開 API `GET /api/topics/views`(每個主題底下已開放的課,訪客打開不含爬蟲、加會員有播放進度的課;草稿與規劃中的課不算;快取 5 分鐘)。首頁的主題卡片(含「做出自己的軟體」大區塊)標題列右側顯示眼睛圖示加次數,英文有單複數;首頁的上線、兒童課卡片與全部課程頁的主題依次數由多到少排列(次數一樣照原順序)。訪客紀錄只保存 180 天,所以是最近約 180 天的數字。
- **網頁運作知識 1.3–3.4 進課程(草稿)**:12 堂腳本從 `content/live/lab/web/` 搬到 `content/live/web/`,課程種子改成草稿並掛上腳本(只有管理員看得到),補課程頁網址;2.4、3.1 的一句話補長到 20 字以上(英文同步)。另帶 20 個網頁素材(`lab/site/lt-web-*`)。

### 變更

- **已上架課程的研發基地頁移除**:兒童網頁課 0.1–0.3 的 4 個試做頁(連同積木定義與樣式)與 L0「AI 工具介紹」整頁(`/studio/tools`,5 課全部上架)、基地頁籤與首頁卡片;相關連結改指向公開課程頁或 `/studio/ai-tools`。
- Go 測試原本拿 `web` 當「沒有草稿的課」,改用 `claude-code`;規劃中不能上傳腳本的案例改用 `web 4.1`。

## [0.48.2] - 2026-11-24

v0.48.1 的部署在 Docker 建置失敗(沒有發佈到正式機;`Test` 通過);內容與 0.48.1 相同,只修建置。

### 修正

- **Docker 前端建置找不到英文翻譯檔**:`seo/enPages.ts` 讀 `server/internal/store/i18n_en.json`,但 Dockerfile 的前端階段只複製了 `courses_seed.json`,`tsc -b` 報 TS2307。補一行 `COPY`。(CI 的 `Test` 在完整 repo 上跑所以沒發現;之後新增前端 build 會讀的後端檔案,Dockerfile 也要一起加。)

## [0.48.1] - 2026-11-24

v0.48.0 的部署在 e2e 失敗(沒有發佈到正式機);內容與 0.48.0 相同,只修下面兩處。

### 修正

- **`/en/courses` 的 `<title>` 在頁面載入後變回中文**:全部課程頁讀的是中文常數,改成依語言的字典(`i18n/zh|en/courses.ts` 的 `list.seoTitle`)。
- **e2e 清單過時**:導覽測試還列著已移除的 `/studio/ops-course`、`/studio/extensions`、`/studio/live-script-mcp`;`seo.spec.ts` 對 sitemap 每個網址都要求 `<html lang="zh-Hant">`,現在 `/en/...` 的英文頁預期 `en`。

## [0.48.0] - 2026-11-24

### 新增

- **課程資訊英文版(`/en/...`)**:後端依 `?lang=en` 覆蓋課程、單元、單課、主題的英文(`store/i18n_en.json`,不改資料庫結構);前端路由 `basename="/en"`,切換語言整頁換網址。`/en/courses` 與各課程總覽有預先產生的英文頁(`<html lang="en">`、canonical、hreflang),`/sitemap.xml` 帶 `xhtml:link` 替代語言;沒有英文頁的 `/en/...` 回中文頁並標 `noindex`,結尾斜線導到標準網址。
- **研發基地「數學與創客」課程分頁**:「切披薩:分數」、「圍籬與面積」、「分食物:公平嗎」(`/studio/math-share`)三個數學試作,以及「3D 列印」編輯工具(`/studio/print3d`):形狀(方塊、多邊形柱、函數花瓶、扭轉柱、球、錐台、星形柱)、挖空壁厚、整體縮放、復原重做、範例、視角、線框、懸空標示、列印時間粗估、STL 與 OBJ 下載。

### 變更

- **3D 列印頁與分食物頁改成現代扁平介面**。
- **基地分頁群組**:目前所在的群組自動展開,同組其他頁才選得到。
- **課程地圖與課程清單的記憶體快取依語言分開**,切換語言後課程名稱會重讀。

### 移除

- **研發基地 8 個構想頁**(OpsCourse、Mcp、LiveScriptMcp、Member、NewsFeed、Extensions、Resources 與 `opsCourse.ts`):內容已搬進 oveleap 文件庫 DOC-4 至 DOC-11;「構想」分頁只剩 `/studio/kids-family`。

## [0.47.0] - 2026-11-24

### 新增

- **「從做好到上線」開放 1.3–1.7**:HTTPS 與快取、網域是什麼怎麼挑、買網域、DNS 紀錄入門、把網域接到網站(種子狀態從草稿改成開放;2.x 仍是草稿)。正式機已先用 `evoleap lesson set` 與 `script push` 開放並更新,這次提交讓種子與正式機一致,下次部署不會改回草稿。

### 變更

- **1.3–1.7 腳本審查後的小修**:1.3 的快取期限說明(期限由主機給、更新後重新整理就看得到新版)與學會卡片;1.5 的隱私保護節點文字與「上一課查到的價格」;1.6 補 dig 輸出的 `IN` 欄與 MX 優先順序;1.7 的 `check-domain.sh` 預覽與 edit 一致。改到旁白的 5 句用批次重錄(1.3 三句、1.6 兩句),1.3、1.5、1.6 的章節混音重新合成。

## [0.46.2] - 2026-11-24

### 變更

- **CLI 登入的回呼白名單多一項**:`https://mac-mini.tail2ee365.ts.net/oauth/evoleap/callback`(`deploy-cloudrun.yml`)。多個網址用逗號分隔,所以 `--update-env-vars` 改用 `^|^` 當變數分隔符,值裡的逗號才不會被 gcloud 拆開。

## [0.46.1] - 2026-11-24

v0.46.0 的部署在 Docker 建置階段失敗(沒有發佈到正式機);內容與 0.46.0 相同,只修測試。

### 修正

- **`TestIntroScriptFile` 在 Docker 建置失敗**:建置後端時只有 `server/`,沒有 `web/src/content/live`,這個測試沒先判斷腳本目錄存在(`TestLessonFileGateFollowsData` 有),`go test ./...` 因此失敗、映像檔沒建起來。現在目錄不存在就略過。

## [0.46.0] - 2026-11-24

「AI 工具介紹」「AI 工具入門」「Vibe Coding 入門」三門課合併成一門「做出自己的軟體」（`software`），原本的三門課是它的三個階段（起步、零基礎、基礎；零基礎先不公開）。課號、單課腳本、存取方式都沒變。

### 新增（CLI 登入）

- **`/api/cli-auth/start` 可接受設定檔列出的 https 回呼網址**：環境變數 `CLI_AUTH_REDIRECT_ALLOWLIST`（逗號分隔、完整網址逐字比對；只收 https，不收帳號密碼與 `#`，不做前綴／萬用字元／子網域比對，大小寫與結尾斜線不正規化；設定寫錯會讓伺服器啟動失敗）。預設為空，行為與以前完全相同。`deploy-cloudrun.yml` 設為 `https://omixor.io/oauth/evoleap/callback`（omixor 的 OAuth 同意流程用）。驗證碼本來就綁定 session id，A 回呼的驗證碼換不到 B 的 token，且只能換一次。核准頁（`GET /api/cli-auth/{id}` 多回 `host`）顯示名稱與回呼主機；名稱去掉控制字元、上限 60 → 80 字。

### 不相容變更

- **課程 id 與網址**：資料庫的課程 `tools`、`ai-tools`、`vibe-coding-basics` 併成一門課 `software`，三門課是它的三個單元（單元 id 與舊課程 id 相同）。`/courses/software` 是課程頁（每個階段一組課，`#stage-<階段>` 指到該階段），單課網址 `/courses/software/<課號>`（`0.0` → `/0`、`1.0` → `/1-0`、`5.2` → `/5-2`）。
- **舊網址 301 轉址**（`server/cmd/server/static.go` 的 `legacyCourseRedirects`；前端另有同樣的 `Navigate` 路由，給站內舊連結）：`/courses/tools` → `/courses/software#stage-tools`、`/courses/ai-tools` → `…#stage-ai-tools`、`/courses/vibe-coding` → `…#stage-vibe-coding-basics`；`/courses/<tools|ai-tools|vibe-coding>/<slug>` → `/courses/software/<slug>`（slug 沒變）。sitemap 只列新網址。
- **「網頁怎麼運作」「從做好到上線」「Claude Code 工作術」搬到 `/courses/<課程>`，共用課程總覽頁**：不再有 `/topics/web`、`/topics/launch`、`/topics/claude-code` 這三個主題頁（`WebTopicPage`、`LaunchTopicPage`、`ClaudeCodeTopicPage`、`TopicCourseMap` 刪除），課程總覽改成和「做出自己的軟體」同一個 `CourseOverviewPage`（單元一組、課程內容清單照資料庫課程地圖 `GET /api/courses/<id>/map`；`#map` 仍可定位到清單）。catalog 的 `Course` 多了 `pagePaths`（課號 → 課頁網址，課頁在別處產生）、`seoTitle`、`description`、`art`。課頁網址：`/courses/web/<課號>`（`0.1` → `/0-1`）、`/courses/launch/<課號>`、`/courses/claude-code/<情境序號 1–7>`（有示範影片的情境才有頁面，規劃中的沒有連結）。Claude Code 的每個情境改成單課頁（`home/ClaudeCodeLessonPage.tsx`，影片仍不記進度）；影片錨點 `#fork`、`#remote` 搬到課頁的影片區塊。麵包屑：這三門課的主題就是課程自己，所以總覽頁的麵包屑接「全部課程」，不連回自己；全部課程頁也改成一般課程卡片（網頁、上線、Claude Code 不再是「獨立主題」卡片）。
- **舊網址 301 轉址**（`static.go` 的 `legacyTopicRedirects`，前端 `legacyCourseRoutes` 同樣轉址，查詢字串保留）：`/topics/web` → `/courses/web`、`/topics/web/<課號>` → `/courses/web/<課號>`、`/topics/launch`、`/topics/launch/<課號>` 同樣、`/topics/claude-code` → `/courses/claude-code`，帶舊影片錨點的（`/topics/claude-code#remote`）前端再轉到 `/courses/claude-code/2#remote`（`#fork` → `/1#fork`），其他錨點留在總覽頁。sitemap 只列新網址。後台「從首頁進來的路徑」仍認得舊的 `page:/topics/…` 紀錄（標「舊網址」）。刪掉只有舊頁面用的文案（`home.web`、`home.launch`、`home.claudeCode`、`home.aboutCourse`、`courses.list.demoVideosN/viewScenarios`）與樣式。
- **部署時清掉舊課程**：課程同步（`SyncCourses`）在腳本檔都改掛到 `software` 之後，刪除 `tools`、`ai-tools`、`vibe-coding-basics` 三門課的課、單元與課程本身；還掛在舊課程底下沒人認領的腳本檔帶著內容移到研發基地。腳本內容（含用 `evoleap script push` 改過的）、學員進度（用腳本路徑當鍵）都不受影響。
- **CLI 改用 `-course software`**：`evoleap course show/set`、`lesson set`、`script push -course … -lesson …` 的課程 id 用 `software`（舊的三個 id 部署後就不存在了）。vibe-coding-basics 原本的 `tier: basic` 沒有帶到 `software`（只有存著、沒有任何地方用它判斷權限）。

- **AI Agent 中階課沒有自己的頁面**：`/courses/ai-agent` 與底下章節 301 到 `/topics/ai-apps`（`static.go`、前端 `legacyCourseRoutes`）；介紹搬到 `home/AiAgentIntro`，`Course.customOverview`、`AiAgentCoursePage` 移除。
- **兒童課搬到 `/courses/kids`**：`/topics/kids` 與底下單課頁 301 到 `/courses/kids`、`/courses/kids/<課號>`，保留查詢字串。
- **移除單課頁的「預覽大綱」模擬播放器**：`LessonPage`、`MockPlayer`、`lessonTiming` 刪除，影片分頁、`?video=`、▶ 跳轉鈕、跨影片左右鍵一併移除；沒有腳本的課改顯示規劃中的章節頁。
- **移除研發基地「待辦」頁籤**（`/studio/todo`）。
- **部署注意（順序）**：先部署新版（只加欄位與新表），再跑課程同步（`cmd/sync`）。同步前 `GET /api/courses` 與 `GET /api/topics` 是空的，「全部課程」頁會暫時空白；同步後舊三門課清掉（見上）。正式機用 CLI 改過、與種子不同的值（含課程的主題、總覽設定）會被種子蓋掉。CLI 的 `course set` 旗標 `-topic`、`-topic-slogan`、`-topic-path` 已改為 `-topic-id`、`-overview`；主題的標語、網址改用 `evoleap topic set`。

### 新增

- **課程資訊欄位**：課程總覽頁與全部課程頁顯示的內容改由資料庫提供（前端怎麼讀見「變更」）。`courses` 新增 `summary`（簡介）、`about`（說明段落，空行分隔）、`seo_title`、`description`、`art`（插圖樣式）、`intro_script`（簡介影片腳本）；`course_units` 新增 `label`（簡短名稱）、`hidden`（先不公開，預設 false）。資料庫欄位由 AutoMigrate 自動新增，不需要手動遷移。種子（`courses_seed.json`）新增 `summary`、`about[]`、`seoTitle`、`description`、`art`、`introScript` 與單元的 `label`、`hidden`，已填入目前前端的文案；`GET /api/courses/{id}/map` 回傳這些欄位（空的省略）；`PATCH /api/admin/courses/{id}` 與 `evoleap course set` 可改（`-summary -about -seo-title -description -art -intro-script`），規則不合時整筆不改（`validateCourseInfo`）。
- **主題（`topics` 表）與 `GET /api/topics`**：主題資料（首頁卡片、主題頁、全部課程頁的分組）改存資料庫，種子 `topics_seed.json` 有 8 個主題。`GET /api/topics` 公開；`GET /api/admin/topics`、`PATCH /api/admin/topics/{id}` 給管理員；CLI 新增 `evoleap topic list|show|set`。`courses` 另新增 `topic_id`（所屬主題）、`overview`（總覽頁是否就是課程頁）、`position`（排序）；`evoleap course set` 新增 `-topic-id`、`-overview`。更新規則：主題 path 拒絕反斜線與控制字元、about 段落去除前後空白，並更正主題更新的大小訊息。
- **`GET /api/courses`（公開）**：回傳全部課程與所屬主題，「全部課程」頁依它分組。目前**前端只有「全部課程」頁改讀它**；首頁、主題頁、SEO 靜態頁仍讀前端內建的主題資料，尚未改讀 `GET /api/topics`。
- **共用單課把關 `LessonGate`**（`courses/LessonGate.tsx`）：取代 `TopicLessonGate`、`AccessLessonGate`、`DraftLessonGate`；網頁與上線的單課頁合併為 `TopicScenePage`。共用函式 `lessonDisplay`（課名、標籤、分頁標題、kicker）與 `safeDecodeURIComponent`（`site/safeDecode.ts`）。
- **主題頁「AI 應用」多一個 AI Agent 介紹區塊**（`home/AiAgentIntro.tsx`）。
- **課程簡介影片**：種子 `introScript` 指到的腳本屬於這門課（`lesson_files`，課號空白），不受上課時段把關、任何訪客都拿得到；兒童課的 `guide/kids.json` 從 0.1 的 `files` 移到兒童課的 `introScript`（取得規則不變：免登入）。

### 變更

- **課程總覽頁與課程列表的內容全部改讀資料庫**（ISS-16.7）：`/courses/<課程>` 的標題（文件標題用 `seoTitle`，沒有就課名）、簡介、說明段落（新的「課程說明」區塊）、插圖（沒設定用預設）、單元與每一課都來自 `GET /api/courses/{id}/map`，`CourseOverviewPage` 只剩一條畫法（原本的 `stages`、`pagePaths`、只有主題三條分支刪掉；版面邏輯抽到 `courses/overviewModel.ts` 並有測試）：每個單元一組、標題是「簡短名稱・標題」（單元 `label`，例如「起步・AI 工具介紹」）、每個單元都有 `#stage-<單元 id>` 錨點、`hidden` 的單元不列；公開單元底下都沒有課（進階）時單元列成規劃中的項目；課程有 `introScript` 時頁面上方多一個「課程簡介」小播放器（不記進度；目前只有兒童課設定，兒童課仍用自己的頁面）。課的連結改看資料：有腳本而且開放（管理員另有草稿）才連到 `/courses/<課程>/<課號>`（`lessonUrl`，網址和原本完全一樣）。`/courses` 的卡片課名、簡介、存取方式、階段名稱、已開放課數、首頁階梯的階段名稱同樣讀地圖的單元。
- **前端刪掉重複的課程資料**：catalog 的 `Course.pagePaths`、`summary`、`seoTitle`、`description`、`art`，`LAUNCH_PITCH`、`WEB_TOPIC.intro`，課程總覽用的階段、插圖判斷；暫時的「種子 ↔ 前端課程資訊」橋接測試（`courseMap.test.ts`）一併刪除，改成檢查種子本身的欄位規則，以及 `levels.ts`、catalog 課名和種子一致。階段名稱與先不公開（單課頁的上一課、下一課、noindex 用）改由種子的單元 `label`、`hidden` 決定（`content/courseSeed.ts`）。
- **SEO 靜態頁讀種子**：build 時沒有 API，課程總覽頁的搜尋標題（`seoTitle`，沒有就課名）、描述、麵包屑課名、課程清單（`ItemList`，有腳本的課帶課頁網址）都讀 `server/internal/store/courses_seed.json`（資料庫就是從它同步的），先不公開單元底下的課 noindex；執行時畫面讀 API，是同一份資料。前端 build 要能讀到這個檔（Dockerfile 已複製）。「做出自己的軟體」主題頁（`/topics/software`）的搜尋標題改成「做出自己的軟體課程地圖：不會寫程式也能用 AI 打造軟體」，避免和課程總覽頁（種子的 `seoTitle`）重複。

- 種子對齊正式機：每門課前五課免費預覽（做出自己的軟體是每個階段各前五課；網頁、兒童、上線課是整門課依順序的前五課），其他課登入後免費；兒童課 3.1–3.5 開放（4.x 仍是規劃中）。前端文案與測試（courseMap.test.ts 檢查種子的免費課與兒童課頁面）、e2e 跟著對齊。
- 課程頁、首頁課程順序、主題頁、課程列表、會員課程清單、SEO、研發基地課程編排都改成一門課的三個階段；零基礎階段的各課網址仍打得開（noindex）、不列在清單與 sitemap。
- 「第一堂正課沒有廣告」改成整門課只有 0.0（原本零基礎、基礎的第一課也是各自課程的第一堂）；也就是軟體課整門只有 0.0 免廣告，其餘每課都有廣告。
- **軟體課單課頁路由由種子產生**：種子的每一課都有路由，課狀態為 `open` 或 `draft` 且有腳本才顯示課，其餘顯示規劃中章節頁；CLI 改課狀態不用重新 build。SEO 標題從「第 N 課 課名」改成「課名｜做出自己的軟體」。
- **所有課的標題規則統一**：畫面標題只放課名，分頁標題一律「課名｜課程名稱」，上一課／下一課連結文字用標籤（第 N 課）；課名改讀課程地圖（`useLessonTitle`）或種子。課程標籤「免費預覽」改稱「試看」。
- **Claude Code 工作術改成「課程總覽加一個情境一頁」**（`/courses/claude-code/<N>`）：舊錨點 `#fork`、`#remote` 轉到對應的情境頁。
- **兒童模式的家長面板移到 `/courses/kids`**；「全部課程」頁卡片連結依資料庫 `overview` 欄位。
- **課程同步容忍主題移除**：種子移除某主題、但仍有種子以外的課程引用它時，改成警告（log）並保留該主題，不再整批同步失敗。
- 後台 `AdminPage` 的來源名稱對照加入新網址。

### 修正

- 壞掉的百分比編碼網址（例如 `#%E0%A4%A`）不再讓頁面白屏（`safeDecodeURIComponent`）。
- 舊網址 `/courses/tools`、`/courses/ai-tools`、`/courses/vibe-coding` 的前端轉址補上查詢字串與錨點；`/topics/claude-code#scenarios` 轉址改成 `#map`。

### 測試

- 刪除 `e2e/lesson.spec.ts`（模擬播放器已移除）；新增 `e2e/software-course.spec.ts`，以及 `CourseOverviewPage`、`CourseListPage`、`legacyRoutes`、`overviewModel`、`lessonDisplay`、`safeDecode`、後端 topics（`topics_test.go`、`topics_prune_test.go`）相關測試。

## [0.45.0] - 2026-11-21

網站載入加速（Lighthouse 手機版）：伺服器 gzip、演員改成用到才下載、修手機版面位移；研發基地新增兒童繪本與英文跟讀試做。沒有資料表或 API 變動。

### 不相容變更

- **`live/actors` 的 `ACTORS` 一開始是空的**：演員不再靜態打包，改由 `live/actors/lazy.ts` 的 `ensureActors(名稱)` 依腳本的 cast 下載並登記（`stage.load` 會先呼叫）。直接查 `ACTORS` 的程式要先 `await ensureActors(...)`；`LAZY` 對照表拿掉，新增演員只要建 `actors/<名稱>/actor.ts`（資料夾名稱 = 演員 name）。

### 新增

- **伺服器 gzip**（`server/cmd/server/gzip.go`）：前端的 JS、CSS、HTML、SVG、JSON 等文字檔啟動時先壓好，瀏覽器支援就送壓縮版（`Content-Encoding: gzip`、`Vary: Accept-Encoding`，Range 請求送原檔，頁面的壓縮版用另一個 ETag）；請求當下才產生的頁面用較快的等級。模擬手機慢速 4G：傳輸量 1,590 → 485 KB、LCP 7.8 → 2.8 秒。
- **研發基地「開發 › 兒童繪本」**（`/studio/picture-book`）：
  - 《波波今天不想洗澡》（`lab/book/bobo-bath.json`）：新演員 `bobo`（小熊波波，公園、餐桌、浴室、臥室，身上的泥巴、沙、牙齒、泡泡都是狀態），全用動畫不用字卡；旁白大姊姊聲音，波波的台詞有自己的聲音。
  - *My Favorite Foods* 英文跟讀（`lab/read-along/u8-foods.json`）：新演員 `read-along`（餐桌一次放一個時段、太陽月亮與天空轉場、逐字螢光筆），對齊使用者上傳的原始錄音；錄音放在 `web/public/local/`（只在本機，不進版控）。
- **角色配音**（`voice.mjs`、`stage.ts`）：腳本 `voice.speakers` 指定演員的聲音，那位演員的 `say` 另外錄音，舞台在台詞那一步播、延長到念完，旁白不會和台詞疊在一起；台詞與旁白同文字、同一步兩者都有、多位演員沒寫 `on` 時報錯。
- 語音清單與錄影支援網站自己的音檔（路徑 `/` 開頭）。

### 修正

- **手機版課程頁的版面位移**（CLS 0.31 → 0）：步驟清單載好之前，先不顯示下一課與登入提示。
- `stage.load` 等演員下載時又有新的 load，舊的不再蓋掉新的。
- 演員展示頁名單去重。
- 直式位置：`claude-code/remote.json` 開場人物、`vibe-coding/4.2.json` 拒絕／允許兩台電腦與 Lena、`launch/1.5.json`（草稿）的人物。

## [0.44.0] - 2026-11-17

Claude Code 工作術 0.2「出門了，想用手機接著做」開放（示範影片含旁白）；主題頁每段影片有錨點；新增手機版 Claude 演員與桌面版右側窗欄；新的遠端使用宣傳片。沒有資料表或 API 變動，沒有移除公開符號。

### 新增

- **Claude Code 工作術 0.2「出門了，想用手機接著做」**（`claude-code/remote.json`、`remote.voice.json`）：開場用人物動畫（不用字卡），在電腦上交代任務、打開右側窗欄按 Remote Control、在手機上接著做（看進度、按允許），最後講注意事項；約 2 分鐘，旁白逐句錄。種子把 0.2 設成開放並掛上腳本。
  - **正式機部署時自動生效**：部署的同步以種子為準（0.43.0 起），0.2 會變開放；`remote.json` 與 `remote.voice.json` 正式機還沒有，同步會從檔案讀進來，不需要先 `script push`。
- **Claude Code 工作術頁每段影片有錨點**：網址加 `#remote`、`#fork`（影片腳本檔名）就定位到那一段並展開播放器，標題旁有 `#` 連結；新增 e2e（錨點取自頁面上有影片的列）。
- **claude-desktop 演員新增右側窗欄**（新版桌面版）：`panel` 動作按標題列圖示打開窗欄（Environment、Context、Changes、背景工作），`remote` 動作按 Environment 裡的 Remote Control 那一列（Off 變綠色 On）；沒用到這兩個動作的腳本畫面不變。
- **新增演員 `claude-mobile`**（iPhone 樣式的 Claude 手機版，遠端控制中的 session）：`user`、`thinking`、`say`、`tool`、`ask`（需要允許的操作）、`allow`（手指點允許／拒絕）。
- **宣傳片 `promo/claude-code-remote-reel`**（直式 FB Reels，約 30 秒）：辦公室電腦上的 session，在家用手機遠端接著操作；新演員 `remote-reel`（研發基地專用，內容在安全區 x 70–940、y 250–1500 內）。結尾前的 `guide` 畫面從下方拉出 evoleap 網頁預覽（示意動畫，不是真的連結）。
  - 旁白前 6 句整段一次錄、依停頓切句（逐句語音辨識核對過），結尾「追蹤 evoleap 粉絲團」單獨錄（腳本 `voice.solo`，可給別支影片沿用）；各段長度等於該句語音長度，`remote-reel` 的 `drawFit` 讓動畫等比例加快在段落內演完。
- **`voice.mjs --whole` 支援 `voice.solo`**：列出的句子不放進整段一次錄，各自單獨錄。整段錄的音檔檔名加上內容雜湊：同名覆蓋會被 `immutable` 的長期快取吃掉，聽到舊的切法。
- **開發伺服器**：帶本機研發基地 token 的 `/api/scripts/*.json` 直接讀 `src/content/live` 的檔（錄影不需要管理員登入；不存在的腳本回 404，旁白與章節音軌清單回 `null`）；只在 `npm run dev`，不影響正式環境。

### 變更

- 研發基地宣傳影片頁的腳本清單改成下拉選單（`studio/materials/PromoPage.tsx`），選項帶標題與長度。
- 移除宣傳片腳本 `promo/claude-code-sessions-message.json`（正式機研發基地的那份還在，同步不會刪）。

## [0.43.0] - 2026-11-17

課程結構改以種子為準（部署時的同步會蓋回種子、刪掉種子已經沒有的課）、新增 `evoleap course set`；種子照正式機狀態並套用全站規則（依課程順序前五課預覽、其餘登入後免費）；「AI 工具介紹」插入新的第 0 課、原本的第 0–2 課成為第 1–3 課；首頁、課程頁與法律頁文案跟著更新。沒有資料表變動；有行為變更（部署後會刪課、蓋回欄位）與前端符號移除，見下。

### 變更

- **課程結構以種子為準**（`server/internal/store/courses.go`、`lessons.go`、`lessonfiles.go`、`store.go`）：課程同步（部署時的 `cmd/sync`、本機後端啟動）不再只補新的。種子有的課程（名稱、存取方式、方案）、單元與課（課名、說明、狀態、存取方式、時間、腳本、順序、所屬單元）已經在資料庫的會用種子的內容更新；種子裡的課程中種子已經沒有的單元與課會被**刪除**（種子沒有的課程整門不動）。腳本檔屬於哪一課也照種子：已經在 `lesson_files` 的改掛到種子寫的那一課，種子不再指定的移到 `studio_files`（帶著資料庫裡的內容）。**腳本內容仍以資料庫為準**：已經在資料庫的檔內容不會被檔案蓋掉（`evoleap script push` 的修改保留），只有新的檔讀檔案內容。整個同步在同一個交易裡。
  - **正式機下次部署會發生**：用 `evoleap lesson set` 改過、和種子不同的欄位會被蓋回種子的內容；這次種子的工具課重新編號（新的 0.0「準備工具」已開放、舊的 0.0–0.2 變成 0.1–0.3）會照種子換內容，`vibe-coding-basics` 4.1、4.2、4.4、5.1 會從資料庫刪除，它們不再被指定的腳本檔移到研發基地的腳本。`vibe-coding-basics`、`ai-agent`、`advanced` 的課程存取方式從訂閱改成登入後免費（全站規則：依課程順序前五課免費預覽，其餘登入後可看）；兒童課 4.1–4.5 照正式機是規劃中，種子不再掛腳本，腳本檔移到研發基地。
- **新增 `evoleap course set -course ID [-access free|login-free|subscription] [-title 文字]`**（`cmd/evoleap`、`PATCH /api/admin/courses/{id}`、`store.UpdateCourse`）：改一門課自己的存取方式或課名，只有管理員能改，記一筆 `course.update` 修改紀錄；沒寫 `access` 的課跟著課程變。種子有的課程下次部署會被種子蓋回去，CLI 在 stderr 提醒。
- `evoleap lesson set` 成功後在 stderr 提醒下次部署會用種子蓋掉改的欄位；`evoleap script push -course -lesson` 提醒檔案屬於哪一課以種子為準。
- **全站存取規則文案**：依課程順序前五課不用登入就能「預覽」，其餘課程登入後免費；畫面標籤由「免費預覽」改成「預覽」；`vibe-coding-basics`、`ai-agent`、`advanced` 不再是訂閱課程（種子 `access` 改 `login-free`，`tier` 保留）。服務條款與隱私權政策的相關描述同步更新（`legal/updated.ts` 兩份日期都改成 2026-11-17）。
- **「AI 工具介紹」新增第 0 課「準備工具：安裝 AI 程式助手並設定權限」**（腳本 `vibe-coding/4.2.json`，已開放）：原本的 0.0–0.2 成為 0.1–0.3（網址 `/courses/tools/1`–`3`，腳本檔名不變）；`vibe-coding-basics` 的 4.1、4.2、4.4、5.1 拿掉（`l2Outline.ts` 的 `L2_DROPPED`）。**使用者的舊進度不遷移**（進度以課號為鍵，重新編號後會對到別的課）。
- **兒童課 4.1–4.5 照正式機是規劃中**：種子不再掛腳本（規劃中的課不能掛腳本），腳本檔移到研發基地；前端的課程頁與家長說明保留，上架時改種子成 `draft` 並加回 `script`。
- **先不公開的等級**（`levels.ts` 的 `hidden`、`catalog.ts` 的 `Course.hidden`）：目前是「AI 工具入門」；首頁、課程地圖、全部課程、sitemap 都不列，網址打得開但 `noindex`。
- **首頁**：「第 2 課就能做出這個網站」的範例區塊換成「你會學到什麼」（`SOFTWARE_TOPIC.learn`），移除 `bakery-site.jpg` 的引用（檔案還在，沒有地方用到）；課程總覽頁對只規劃到單元的課程（進階）把單元當規劃中項目列出。
- **移除的前端符號**：`PlannedPages.tsx` 的 `ChapterList`、`PlannedCourseOverviewPage`（課程總覽一律是 `CourseOverviewPage`）；`web/src/content/access.ts` 沿用 0.42.0 的移除。
- 測試：e2e 的 tools 課號、標籤（「預覽」）、先不公開的課程與兒童課 4.x 狀態同步調整；新增 Go 測試 `seedsync_test.go`（種子為準的同步、檔案移轉、不重複）。

## [0.42.2] - 2026-11-17

兒童課單元 3（JavaScript：讓網頁動起來，3.1–3.5）開放；SEO 的開放資訊（頁面結構化資料的課程連結）也改由資料庫決定。沒有資料表或 API 變動；移除前端符號 `KIDS_RELEASED_LESSONS`。

### 變更

- **兒童課 3.1–3.5 開放**：種子 `courses_seed.json` 的狀態從草稿改成開放；4.1 起仍是草稿。測試與 e2e 裡「3.1 是草稿」的斷言改成 4.1。
  - **正式機已改好**：`evoleap script push` 推了 `kids/3.*` 的 11 支腳本與 11 份語音清單（逐一比對與本機一致），再用 `evoleap lesson set -course kids -lesson 3.x -status open` 開放 5 課；訪客的課程地圖看到 3.1–3.5 是開放（腳本要登入，回 401），4.1 仍是規劃中。種子只補新的課，既有課的狀態不會被種子改。
- **SEO 的開放資訊由資料庫決定**：主題頁（兒童、網頁怎麼運作）結構化資料（JSON-LD）的課程清單，原本由前端寫死的清單決定哪些課附課程頁網址。現在 build 只在有課程頁的課上標 `evoleapLesson: {course, id, url}`（`seo/pages.ts` 的 `lessonLink`），`server/cmd/server/seo_ld.go` 在回傳頁面時依資料庫：已開放的課把 url 寫成 `ListItem.url`，標記一律拿掉；沒接資料庫或查不到時都不附。已開放的課的查詢（`cachedOpenLessons`）與 sitemap 共用，程序內快取 1 分鐘，查詢失敗用上一次的結果。
  - **移除的符號**：`KIDS_RELEASED_LESSONS`（`content/kidsCourse.ts`）、`LAUNCH_OPEN_LESSONS`（`content/launchCourse.ts`，只剩測試在用）；`courseMap.test.ts` 不再比對它們，也不再用寫死的課號斷言種子的開放／草稿狀態。
  - **改名**（名稱誤導：它們只表示「這一課有頁面」，不表示開放）：`KIDS_OPEN_LESSONS` → `KIDS_LESSON_PAGES`、`WEB_OPEN_LESSONS` → `WEB_LESSON_PAGES`；網頁課的測試改成和「有腳本的課」比，不再和「開放的課」比（`seo/pages.ts` 內的頁面中繼資料清單同時改名為 `KIDS_LESSON_METAS`、`WEB_LESSON_METAS`）。
  - 新增 Go 測試（`seo_ld_test.go`）與 e2e（`seo.spec.ts`：兒童、網頁主題頁的課程連結依課程地圖 API）。

## [0.42.1] - 2026-11-17

修正 0.42.0 的部署失敗（0.42.0 沒有部署成功），並替「動手試試」加上功能旗標。沒有資料表或 API 變動。

### 修正

- **Docker 前端建置失敗**：0.42.0 把 Dockerfile 複製 `courses_seed.json` 的那行拿掉，但前端 build 的 `tsc -b` 會型別檢查 `courseMap.test.ts`（它讀這份種子），Docker 裡找不到檔案就失敗。加回複製，註解說明用途（執行時的程式不讀種子）。

### 新增

- **功能旗標**（`web/src/site/features.ts`，`useFeature`）：「動手試試」按鈕預設在正式站關閉（本機開發預設開）。全站開：建置時設 `VITE_FEATURES=practice`（Dockerfile 的 build arg、部署的 GitHub 變數 `FEATURES`，沒設就是關）；個別測試：網址加 `?feature=practice`（記在瀏覽器的 localStorage），`?feature=-practice` 關掉。新增 e2e `practice.spec.ts`。

### 部署注意

要讓正式站出現「動手試試」，除了把 `l0/0.0-tools.json` 用 `evoleap script push` 推上去（腳本要有 `practice` 欄位），還要打開功能旗標（GitHub 變數 `FEATURES=practice` 後重新部署，或用網址參數個別測試）。

## [0.42.0] - 2026-11-17

依順序前五課免登入、課程與腳本只讀資料庫（移除種子回退）、sitemap 改由資料庫產生；宣傳片「Claude Code 跨 session 通訊」、claude-desktop 傳訊息動作、第 0 課開頭情境動畫、播放中「動手試試」練習、單元 3 語音。沒有資料表或公開 API 的變動；有行為變更與內部符號移除（見「變更」）。

### 變更

- **單課存取規則：每門課依課程順序的前五課不用登入**（原本前兩課）：`courses_seed.json` 把 17 課的 `access` 設成 `free`（tools 0.1、0.2；ai-tools 1.2、2.1、2.2；vibe-coding-basics 4.3、4.4、5.1；web 1.1–1.3；kids 0.3、1.1、1.2；launch 0.3、1.1、1.2）。其中 vibe-coding-basics 4.3 從 `login-free` 改成 `free`；ai-tools 1.2／2.1／2.2、vibe-coding-basics 4.3／4.4／5.1、web 1.3 目前是規劃中，開放後對訪客就是免費預覽。`claude-code`（整門課免費）沒有動。
  - **移除的符號**：`web/src/content/access.ts`（`FREE_LESSON_COUNT`、`isFreeByOrder`；前端已不做存取判斷，只有測試在用）。
- **課程與腳本只讀資料庫，沒有種子回退**：移除 `store.SeedLessonFile` 與 `api.Config.ScriptsDir`；後端沒接資料庫（Cloud Run 沒設 `DATABASE_URL`）時，`/api/scripts/*` 回 503（選用的 `.voice.json`、`.mix.json` 仍回 `null`），原本會照內嵌種子提供免登入的課。啟動訊息與註解已說明。`cmd/server` 的 `staticHandler` 移除，改用 `distFS` 加 `newStaticHandler`。
- **sitemap.xml 由後端依資料庫產生**（`server/cmd/server/sitemap.go`）：前端 build 不再讀種子，只輸出 `dist/sitemap-pages.json`（可收錄的頁面清單，課頁標著是哪一課）；`/sitemap.xml` 依資料庫每一課的 `status`，只收錄已開放（open）的課，程序內快取 1 分鐘，資料庫查不到時用上一次的結果。`sitemap-pages.json` 不對外提供（404）。開發站（Vite）不再提供 `/sitemap.xml`。新增 `store.OpenLessonKeys`。Dockerfile 前端 build 不再複製種子。
- **測試依資料判斷**：新增 `TestLessonFileGateFollowsData`（每個腳本檔，訪客拿到的回應由資料庫裡那一課的狀態與存取方式決定）、`TestSitemapFollowsDatabase`；e2e 的課程清單標示（免費預覽、登入後學習、規劃中）、課程頁登入視窗、sitemap 課頁都改成讀課程地圖 API，不寫死課號或「前幾課」。移除各測試裡讀種子比對存取設定的斷言。

### 新增

- **宣傳片 `promo/claude-code-sessions-reel`**（直式 FB Reels，約 30 秒，語音整段一次錄再依停頓切句）：開場、痛點、擬真的 session 傳訊與回覆（切換 session 時先拉遠鏡頭）、三種用法、追蹤粉絲團（箭頭指向 Reels 左下角的粉絲團頭像）；新演員 `sessions-reel`（研發基地專用）。
- **claude-desktop 動作 `tell`**：跨 session 傳訊息（傳出端 `Messaged @X`、收到端 `Received a message`，可展開內容）；新目標 `sent`、`inbox`。
- **第 0 課開頭情境動畫**：新演員 `file-ai`（延遲載入），`l0/0.0-tools.json` 前 6 張字卡換成情境，旁白不變。
- **播放中「動手試試」**：腳本欄位 `practice`；互動版播放頁右上角打開靜態的 claude-desktop，學員按標籤按鈕練習（新增 session、Fork、權限模式、請 AI 建立檔案並允許或拒絕）；模擬環境，目前只有第 0 課有。
- **語音產生選項**（`scripts/voice.mjs`）：`trim`（腳本 `voice` 欄位，修掉每段頭尾靜音；沒寫的腳本雜湊不變）、`--whole`（整份旁白一次合成，依句間停頓切回一句一個音檔，以逐句長度為預期值挑切點）。
- **兒童課單元 3** 旁白潤稿，並產生語音清單。

### 部署注意

課程資料以資料庫為準，種子與同步只補新的，不會覆蓋既有的課與腳本：

1. **存取設定**：上面 17 課在正式機已用 `evoleap lesson set -course <課程> -lesson <課號> -access free` 改好並驗證（未登入讀 `l0/0.1-project`、`launch/0.3`、`1.1`、`1.2`、`kids/0.3`、`1.1`、`1.2` 回 200，`kids/1.3` 回 401）。新環境與本機資料庫要自己改（種子只對新建的資料庫有效）。
2. **腳本**：部署後用 `evoleap script push` 更新 `l0/0.0-tools.json`（要和新前端一起，新演員在前端程式碼裡），並推 `promo/claude-code-sessions-reel.json` 與 `.voice.json`、`kids/3.*` 的 `.voice.json`。
3. **後端必須接資料庫**：沒設 `DATABASE_URL` 時課程地圖與課程腳本都不提供。

## [0.41.0] - 2026-11-14

課程資訊（清單、單課頁登入判斷、開放狀態與課數）只讀資料庫，不再用前端資料備援；課程清單改成共用元件；種子照正式機的狀態；canvas MCP 逾時；CI 分片；研發基地試聽語音頁與兩支宣傳片。沒有 API 或資料表變動。

### 變更

- **課程資訊不做前端備援**：讀取中顯示佔位卡、讀不到顯示「無法讀取課程資訊」（`courses/LessonGroup.tsx` 的 `LessonListStatus`），不再用前端寫死的課程資料頂替。範圍：網頁怎麼運作、從做好到上線、兒童版的課程地圖與單課頁；課程總覽（課數、時長、開始學習在讀到後才顯示）；所有 `/courses/...` 單課頁的登入判斷（只看每一課的 `access`，資料庫沒有的課顯示規劃中）；首頁等級、課程列表與軟體課程地圖頁等級卡片的「已開放」與課數（讀不到時不標）；會員空間「課程」分頁（任一門地圖讀不到就是讀取失敗）；兒童模式的進度與這週的課（讀不到顯示無法讀取）。
  - **移除的符號**：`requiresLogin`（`catalog.ts`）、`webNeedsLogin`、`launchNeedsLogin`、`kidsNeedsLogin`，以及 `kidsProgressOf` 的預設開放清單（現在要傳入）、`CourseMapUnits` 與 `TopicCourseMap` 的 `fallback` 參數。前端的 `*_OPEN_LESSONS`、`KIDS_RELEASED_LESSONS` 只剩路由、SEO 與 sitemap（建置時產生）用，畫面不用。
- **課程清單共用元件**（`courses/LessonGroup.tsx`）：課程總覽、網頁怎麼運作、從做好到上線用同一種列（播放圖示、課號與課名、一句話、免費預覽／鎖頭／規劃中／草稿、「互動」、時長），單元可收合；規劃中的列不連結也沒有 hover。兒童版維持原畫法。
- **課程地圖快取與共用請求**（`content/courseMap.ts`）：`useCourseMap` 依課程與登入的人記住讀過的地圖並在背景更新，換課不再先空白；同一份地圖同時讀只打一次 API；新增 `useCourseMaps`（首頁、課程列表、等級卡片一次讀多門課）。
- **種子照正式機的狀態**（`courses_seed.json`）：兒童 2.1–2.5 改開放；從做好到上線 1.3–1.7 改草稿（訪客看不到草稿與規劃中的差別，這是依「有腳本、訪客看不到」的推測）；前端清單、`courseMap.test.ts`、`seo/pages.test.ts` 同步（兒童 2.1–2.5 進 sitemap、launch 1.3–1.7 離開）。
  - **正式機不受影響**：課程同步只補新的，不改資料庫裡已有的課。

### 新增

- **canvas MCP 逾時**（`scripts/canvas/queue.mjs`）：每個呼叫 120 秒逾時（`CANVAS_TIMEOUT_MS` 可改），逾時的呼叫標為已取消並重設瀏覽器（只終止 chrome 子程序），不再讓後面的呼叫永遠排隊。
- **研發基地「試聽語音」**（`/materials/voice-samples`、`vite.config.ts` 的 `voiceSamples()`）：列出 `web/recordings/voice-samples/` 的 mp3 並附播放器與語音產生指引（只在本機開發站，檔案不進 git）；`voice.mjs` 新增 `news`（科技新聞播報）語氣設定。
- **宣傳片**：Archify（Charon）、「文組也能用 AI 寫工具」（Sulafat，另有上集、下集兩個拆分版），演員 `archify-reel`、`ai-tools-reel`。
- **e2e**：課程清單讀取中與讀不到（四種清單與單課頁）。

### CI

- **Go 與前端檢查和 e2e 並行，e2e 切成 4 份**（`.github/workflows/test.yml`）：工作 `checks`、`e2e (1)`–`e2e (4)`；GitHub 上的檢查名稱從 `test` 改了，若分支保護指定必要檢查要同步改。部署流程的 `needs: test` 不用改。

### 修正

- 試聽語音的開發中介層遇到壞掉的網址編碼回 404（原本會丟出未處理的例外）。
- `npm run build` 的 SEO 檢查：`/materials/voice-samples` 補上 SEO 資料。

### 已知問題

- 單課頁第一次進入（還沒有快取）時，讀取中的佔位和真正的頁面各用一個 `SiteLayout`，頁首會閃一下。
- 本機資料庫的課程狀態和種子不一致（兒童版只有 3 課開放）：資料庫以現有資料為準，要對齊用 `evoleap lesson set`。
- 沒有為 `LessonGroup`、`TopicCourseMap` 寫直接的單元測試（e2e 間接涵蓋）。


## [0.40.1] - 2026-11-13

修正 0.40.0 部署被端對端測試擋下的問題。沒有 API 或資料表變動。

### 修正

- **辦公室場景的預覽網頁不再多出 `<h1>`**（`live/actors/manual-office/actor.ts`、`actor.css`）：預覽網頁的店名標題改用 `[data-h1]`（和 `browser` 演員相同），課程頁只剩一個 `<h1>`。`/showcase`、`/courses/tools/intro` 的「開啟無錯誤」測試恢復通過（0.40.0 的已知問題第一項）。

## [0.40.0] - 2026-11-13

單課存取規則改成「每門課依順序的前兩課不用登入、第三課登入後免費」，辦公室場景的背景可以依視窗比例填滿並有直式構圖，序章換成新的辦公室場景，Vibe Coding 入門 4.2（草稿）與語音。沒有破壞性的 API 變更；沒有資料表變動。

### 變更

- **單課存取規則**（`web/src/content/access.ts`、`server/internal/store/courses_seed.json`）：每門課依課程順序的前兩課不用登入就能看（免費預覽），第三課起要登入（第三課登入後免費），第四課起維持原設定。種子資料新增的設定：`tools` 0.0、`ai-tools` 1.0／1.1、`vibe-coding-basics` 4.1／4.2、`web` 0.2、`kids` 0.2、`launch` 0.2 改成 `free`；`vibe-coding-basics` 4.3 改成 `login-free`（原本是訂閱）。前端備援與課程地圖標籤（`requiresLogin`、`webNeedsLogin`、`kidsNeedsLogin`、`launchNeedsLogin`）都用同一個 `isFreeByOrder`。`claude-code`（整門課預設免費）沒有改。
  - **正式機要另外改**：課程同步只補新的，不會改資料庫裡已有的課，所以這次的 9 處已用 `evoleap lesson set -access` 在正式機直接改好並驗證（未登入讀 `kids/0.2`、`web/0.2`、`launch/0.2`、`l0/0.0` 回 200，`kids/0.3`、`launch/0.3`、`l0/0.1` 回 401）。「AI 工具介紹」「AI 工具入門」的登入畫面寫在前端（`catalog.ts`），部署這一版之後才和資料庫一致。
- **辦公室場景的背景畫到舞台外**（`live/art/office.ts`、`office.css`、`fx/finish.css`）：房間、桌子、人的身體往舞台外延伸 2400px（漸層改用固定座標，舞台內的樣子不變），膠囊版面不再把場景裁成 1920×1080，調色與暗角也畫到舞台外；視窗比 16:9 寬、窄、高時兩側與上下都是房間，不再露出底色。
- **辦公室場景的直式構圖**（`.live-stage.portrait`）：不重畫場景，把 1920×1080 的房間框住螢幕與人的範圍、置中放大（`manual-office`、`agent-office` 各一組倍率）；手機直拿時開場「人在電腦前打字」填滿播放窗。
- 「兒童課播放器上方狀態區塊」等已在 0.38.0；研發基地兒童課說明頁更新存取規則的文字。

### 新增

- **序章換成新的辦公室場景**（公司電腦，`61e040e`）：新演員 `manual-office`（手寫時代）與 `agent-office`（AI 代理人），`0.intro` 第 1–3 章換成手寫時代、第 6 章換成 AI 代理人，補齊旁白語音與章節音軌；演員改成用到才載入（播放器共用區塊 617 → 536 kB）；畫布 MCP（`web/scripts/canvas-mcp.mjs`）與 `web/art/` 的 Blender 純腳本實驗。
- **Vibe Coding 入門 4.2「安裝、登入與權限」（草稿）**（公司電腦，`50d6511`）：即時教學腳本 `vibe-coding/4.2.json`（70 步）、新演員 `desk`（寫實的「你自己的電腦」）、草稿課的課程目錄支援（`lesson.draft`，草稿不算已開放）；本版補上旁白語音 `vibe-coding/4.2.voice.json`（54 段、339 秒）。
- **「從做好到上線」2.1 的旁白語音**（`launch/2.1.voice.json`，39 段補錄，約 306 秒）。
- **Blender 場景腳本相容 5.x**（`web/art/blender/robot-office/build_scene.py`）：合成節點依版本分支，5.2.3 實測可渲染；4.x 的寫法保留（沒有重新驗證）。

### 已知問題（下一版處理）

- 端對端的 `/showcase`、`/courses/tools/intro` 兩個「開啟無錯誤」測試失敗：辦公室場景裡預覽網頁的 `<h1>`（「小森烘焙」）被 `locator('h1').first()` 抓到，而它是隱藏的（`61e040e` 起就有）。
- `0.intro` 約 59 秒處沒有語音（還在查，章節音軌與腳本時間軸可能對不上，需要重新執行 mix 確認）。

## [0.39.0] - 2026-11-13

網站英文版介面：整個網站的介面可以在繁中與英文之間切換，課程內容維持中文。新增 `users.locale` 欄位（AutoMigrate 自動建立）；沒有破壞性的 API 變更。

### 新增

- **網站英文版介面**（`web/src/i18n/`）：整個網站的介面有繁中、英文兩種，同一個網址用頁首的切換鈕換語言；課程內容（課名、教學畫面、旁白、字幕）維持中文；法律頁（服務條款、隱私權政策、退款政策）有英文版，標註以中文版為準。
  - 字典：`i18n/zh/` 是基準，`i18n/en/` 的型別必須和它一樣（漏翻或多一個鍵 tsc 會報錯）；英文字典另外打包、切到英文才下載；元件用 `useT()`，React 以外的程式（API 錯誤、模組層級的標籤）用 `i18n/current.ts` 的 `messages()`。
  - 語言的決定順序：會員帳號存的偏好 > 這個瀏覽器記的選擇（`site:locale`）> 瀏覽器語言（中文用繁中，其他用英文）。語言與字典一起換；連按切換時，慢的舊回應不會蓋掉最後的選擇；存進帳號的請求依序送出。
  - 伺服器：`users` 新增 `locale` 欄位（AutoMigrate 自動建立）；`PATCH /api/me` 可帶 `locale`（`zh-Hant`、`en`，其他回 400 `invalid_locale`），名稱與語言在同一個 UPDATE 裡寫入（`store.UpdateUserProfile`）；伺服器的錯誤用錯誤代碼對應成目前語言（`i18n/errorText.ts`）；`kids_closed` 的回應多一個 `next`（下一堂時段）。
  - 沒有破壞性的 API 變更。研發基地（`/studio`）、管理後台維持中文。

## [0.38.0] - 2026-11-12

兒童課單元 2 的語音、兒童課播放器拿掉上方狀態區塊、研發基地「即時腳本 MCP」構想頁。沒有破壞性變更；沒有資料表或 API 變動。

### 新增

- **兒童課單元 2 的語音**（`content/live/kids/2.1`–`2.5` 與各課「做做看」腳本的 `.voice.json`，共 10 份、95 段）：兒童版語氣；2.1–2.5 在正式機仍是草稿。
- **研發基地「即時腳本 MCP」頁**（`studio/proposal/LiveScriptMcpPage.tsx`，`/studio/live-script-mcp`）。
- 「從做好到上線」2.1 的試做語音（`content/live/launch/2.1.voice.json`，只有開頭 2 段，整課語音之後補）。

### 變更

- **兒童課播放器上方的狀態區塊拿掉**（`kids/KidsPlayer.tsx`）：播放、暫停、看完時不再顯示「👀 章節名／先看，等一下換你動手」「🎉 看完了！」，只在停下來等孩子點的題目（與集星星）出現時才顯示；空的時候保留高度（看不見），題目出現時舞台不會跳動。

## [0.37.0] - 2026-11-12

要登入的課改用小的登入視窗，不轉頁。沒有破壞性變更；沒有資料表或 API 變動。

### 變更

- **要登入的課改用小的登入視窗，不轉頁**（`auth/LoginDialog.tsx`、`courses/LoginGate.tsx`）：訪客打開要登入才能看的單課頁（「登入後免費」的課程、兒童課、網頁課、從做好到上線第二課以後），原頁面上直接彈出登入視窗（Google、Email 登入與註冊都在裡面），登入成功後同一個網址換成課程內容。Esc、✕、點視窗外可以關，關掉後頁面上的「登入或註冊」再打開（仍是連到 `/login?next=` 的連結）。用原生 `<dialog>`，視窗裡標題是 h2；有滑鼠的裝置一打開停在 Email 欄；在輸入框拖曳選取到視窗外放開不會誤關。其他要登入的地方（會員空間、播放器載不到腳本的登入連結）暫時仍轉到登入頁。`AuthForm` 從 `LoginPage.tsx` 匯出，新增 `subtitle`、`titleAs`。
- **訪客紀錄**：視窗裡登入失敗的訊息（`fail:…`）與 Google 登入程式載入失敗（`google:…`）記成「門檻」那筆（`gate:<網址>`）的備註；門檻那筆的載入時間照舊不記。
- 相關端對端測試（`auth.spec.ts`、`guest-activity.spec.ts`）改成在視窗裡操作，新增視窗的測試（關閉與重開、登入失敗、拖曳不誤關、註冊、焦點）。

## [0.36.1] - 2026-11-11

修正 0.36.0 部署失敗：CI 的端對端測試清單（`e2e/navigation.spec.ts`）會自動加入 sitemap 裡的網址，1.1 開放後 `/topics/kids/1-1` 同時在 sitemap 和手寫清單裡，Playwright 因「測試標題重複」整批不執行，Test 與部署都失敗。0.36.0 沒有部署成功，內容同 0.36.0。

### 修正

- `e2e/navigation.spec.ts`：頁面清單去掉重複的網址（`new Set(PAGES)`），之後課程開放進 sitemap 不會再撞名。

## [0.36.0] - 2026-11-11

兒童課單元 1「HTML：用積木蓋網頁」1.1–1.5 開放（正式機已用 `evoleap` 開放，這一版讓前端跟上），兒童模式改成照資料庫決定哪些課已開放，另有兒童課 FB Reels 宣傳片與語音「展示版」設定。沒有破壞性變更；沒有資料表變動。

### 新增

- **單元 1 的語音**（`content/live/kids/1.1`–`1.5` 與各課「做做看」腳本的 `.voice.json`，共 10 份）：兒童版語氣（Sulafat），單元 1 五課都有旁白了。
- **兒童課 FB Reels 宣傳片**（`content/live/promo/kids-free-reel.json`、`kids-free-reel-short.json`，演員 `kid-reel`、`kid-reel-cards`）：完整版約 58 秒、短版約 35 秒；書桌鏡頭的孩子改成穿黃橘色連帽衣的小孩；結尾卡不再提「第一課免費」。
- **語音「展示版」設定**（`scripts/voice.mjs`）：行銷展示影片用，聲音 Zephyr、語氣明亮、節奏較快；腳本寫 `"voice": {"profile": "showcase"}` 套用，試聽用 `--profile showcase`。`live/types.ts` 的 `voice.profile` 新增 `showcase`。短版宣傳片已套用。

### 變更

- **兒童模式的「已開放的課」改讀資料庫**（`kidsMode/progress.ts` 的 `loadKidsReleased`、`useKidsReleased`）：孩子的「這週的課」、課程頁的上鎖判斷、家長的課表都照課程地圖 API 裡狀態是開放的課；讀不到才用 `KIDS_RELEASED_LESSONS` 備援。之後用 `evoleap` 開新課，兒童模式不用重新部署就跟著開。修正：正式機用 `evoleap` 開了 1.1 之後，兒童模式仍因前端寫死的清單只有序章三課，孩子上完 0.3 就沒有下一課、1.1 顯示上鎖。
- **`KIDS_RELEASED_LESSONS` 補上 1.1–1.5**、`courses_seed.json` 的 1.1–1.5 改成開放（和正式機一致）：課程地圖備援、SEO 結構化資料附網址、課程頁進 sitemap。
- 相關測試（`seo/pages.test.ts`、`e2e/course-map.spec.ts`）改用 2.1 當草稿的例子。

## [0.35.0] - 2026-11-11

兒童模式（粗略版，打通整套流程）：家長在會員空間設定孩子與上課時段，開啟兒童模式後全站只剩兒童課，只在時段內打得開、照進度一課一課上；每個孩子的進度與上課紀錄分開存。另有模擬身分改放頭像選單、兒童課程地圖的使用說明影片、「從做好到上線」1.3–1.7 的語音。沒有破壞性的 API 變更；新增三張資料表（AutoMigrate 自動建立）。

### 新增

- **兒童模式**（`web/src/kidsMode/`、`server/internal/api/kids.go`、`server/internal/store/kids.go`）：
  - 會員空間新增「兒童」分頁（`member/KidsSection.tsx`，`/member/kids`）：每位家長最多 5 個孩子，可以設暱稱、emoji 頭像、每週最多 3 個上課時段（時間為列、星期為欄，09:00–23:00），以及每次上課多久（15–60 分鐘）。
  - 家長課表列出這週每一次上課的日期：上完的課記在看完時落在的那一次，最近的一次排第一個還沒看完的課；這週都過了就接下週的第一堂。
  - 開啟兒童模式後（伺服器發 HttpOnly cookie `evoleap_kids`），全站只剩兒童課程地圖頁：最上方是孩子的頭像與「這週的課」，正在上課的那一列有「開始上課」；導覽列、標語與課程介紹都不顯示，右上角換成孩子的膠囊頭像，按下可以離開兒童模式。
  - 伺服器把關（腳本 API）：兒童模式只給兒童課（403 `kids_only`），只在上課時段給（403 `kids_closed`，訊息附下一堂時間），還沒輪到的課也不給（403 `kids_locked`：只有看完的課與接下來那一課）；家長是管理員也一樣。兒童模式中不能新增、修改、刪除孩子或換孩子（403 `kids_parent_only`）。
  - 前端：時段外的課程頁顯示下一堂時間；還沒到的課顯示 🔒「這一課還沒到」；讀不到兒童模式狀態時沿用上一次的（不因連線失敗就離開）。
  - 時區固定台灣時間。
- **每個孩子分開的進度與上課紀錄**（`server/internal/store/childprogress.go`）：兒童模式時 `/api/progress` 讀寫孩子自己的進度，家長本人的 `progress` 不動；看完一課（播到最後 5 秒內）另外記一筆上課紀錄。新增資料表：
  - `children`（家長的孩子：暱稱、頭像、每週時段 JSON、每次分鐘數）
  - `child_progress`（每個孩子每一課的播放進度）
  - `child_lessons`（上課紀錄：哪一課、什麼時候看完）
- **兒童課程地圖的使用說明影片**（`content/live/guide/kids.json`，小型播放器，約 87 秒，還沒有語音）：示範家長設定、開啟兒童模式、孩子上課與離開。種子裡掛在 0.1 的 files 底下，和 0.1 一樣不用登入。
- **模擬身分新增「兒童模式」**：模擬一個正在上課的孩子，只改畫面。

### 變更

- **模擬身分改放頭像選單**（`auth/SimulationMenuItems.tsx`）：帳號選單（與兒童模式的膠囊）裡只有一個「開啟模擬／結束模擬」；開啟後預設是「管理員」（本人），在頁面底部的模擬膠囊選身分，膠囊右邊另有「結束模擬」。登出時一併結束模擬。移除會員空間帳號分頁的身分切換（`member/SimulationSwitch.tsx`）。`AuthContext` 新增 `simulating`、`openSimulation`、`closeSimulation`。
- **模擬其他身分時不顯示草稿課**（`content/courseMap.ts` 的 `hideDrafts`）：草稿只有管理員本人看得到，模擬訪客、會員時課程地圖照那個身分顯示規劃中。
- **兒童課的排課規則移到 `kidsMode/schedule.ts`**（研發基地的 `studio/proposal/kidsSchedule.ts` 改成轉接）；排課時段加到 23:00。
- **腳本載入被擋（403）時顯示伺服器的訊息**（`live/scripts.ts`）。
- **研發基地「兒童課家長模式」構想頁**更新已決定的規則。
- **「從做好到上線」1.3–1.7 的正式語音與章節音軌**（`content/live/launch/1.3`–`1.7` 的 `.voice.json`、`.mix.json`）：單元 1 七課都有旁白了。

### 已知問題（下一版處理）

- 伺服器查孩子時遇到資料庫錯誤，或家長登入過期時，兒童模式會失效（不是擋下）。
- 兒童模式存進度時沒有檢查時段與課號，送出播到結尾的進度就能解鎖下一課。
- 兒童模式下選用的 `.voice.json`、`.mix.json` 不存在時回 403（原本是 200 null）。
- 重新整理時，讀到兒童模式狀態前會先閃過一般網站。
- 免費課的公開快取加了 `Vary: Cookie`，共用快取幾乎不會命中。
- 上線前要先更新隱私權政策（兒童資料）。

## [0.34.0] - 2026-11-10

兒童課單元 1–4 共 20 課的腳本（草稿）與新演員、管理員的模擬身分、兒童課家長模式的排課畫面（試作）。沒有破壞性變更。

### 新增

- **會員空間：管理員模擬身分**（`member/SimulationSwitch.tsx`、`auth/SimulationBanner.tsx`、`auth/simulationRoles.ts`）：
  - 帳號分頁的膠囊可以切換管理員（本人）、訪客、註冊未訂閱、已訂閱。切換後全站畫面照那個身分顯示，例如廣告、研發基地入口。
  - 模擬中每一頁底部有浮動膠囊，可以換身分或結束模擬。
  - 模擬的身分存在 sessionStorage，重新整理保留、關掉分頁回到本人。
  - `AuthContext` 新增 `real`（真實的登入狀態，會員空間用）、`simulation`、`setSimulation`；原本的欄位不變。
  - 只改這個瀏覽器的畫面，伺服器仍把你當管理員。
- **兒童課單元 1–4 共 20 課的腳本**（`content/live/kids/1.1`–`4.5` 與子腳本）：
  - 種子裡 1.1–4.5 從規劃中改成草稿，只有管理員看得到，還沒有語音。
  - `KIDS_OPEN_LESSONS` 加上這 20 課的課程頁與給家長的話。
  - 新增 `KIDS_RELEASED_LESSONS`（已開放的課，和種子的 open 一致，由 `content/courseMap.test.ts` 檢查），用在「已開放幾課」、課程地圖的備援資料，以及結構化資料要不要附網址。草稿的課不附網址、不進 sitemap，沒有 noindex。
- **兒童課的新演員**（`live/actors/lt8-kid-page`、`lt9-wear`、`lt10-magic`、`lt11-helper`，說明見 `live/README.md` 的演員表）：
  - 內容積木。
  - 換裝名片（顏色、大小、留白、排法）。
  - 機關積木（什麼時候 → 就做什麼）。
  - 模擬的 AI 小幫手與描述卡。
- **研發基地：兒童課家長模式的排課畫面（試作）**（`studio/proposal/KidsSchedulePlanner.tsx`，規則在 `kidsSchedule.ts`）：
  - 列出一週七天的時段，點選排入，每週最多 3 堂；排滿後其他時段不能選。
  - 有廣告位置示意。
  - 只在畫面上操作，不存資料庫。

### 修正

- **lt11 的卡片沒有做到也給星星**：卡片要改的東西還不在網頁上時，改動會被略過，但星星和「做好了」照給。
  - 現在照當時的網頁推算，沒有做到的卡片不給星星。
  - 點的卡片都沒有改到網頁時，小幫手說找不到要改的地方。
  - 腳本自己寫好困惑回覆的卡片，照用作者寫的回覆。
- **lt8 的積木盒（`tools`）可以放清單、圖片、連結**：放了這些種類，孩子一點播放器就會當掉。現在只能放 h1、h2、p，寫錯的腳本在載入時就報錯。
- **兒童課腳本測試**（`content/kidsScripts.test.ts`）：
  - 每個可點區都要能從孩子能點的那時的狀態推算。要先做別的事才點得到的可點區，在 `NEEDS_FIRST` 逐一列出並寫明原因。
  - 原本只要從前面任何一個狀態推算得過就算通過，會漏掉孩子先點某一區就出錯的情況。
- **課程地圖 E2E**（`e2e/course-map.spec.ts`）：
  - 訪客視角改到照正式設定跑的 server 檢查。
  - 管理員看到草稿的檢查改成等 API 回應再看。原本前端內建的備援資料就已經畫出草稿，沒有真的測到伺服器。
- 研發基地的兒童課大綱：演員狀態改成現有，1.1 起的試做連到草稿課程頁。

### 上線後

- 正式資料庫已經有 1.1–4.5，狀態是規劃中。種子只補資料庫沒有的資料，所以要改成草稿得用 CLI，例如 `evoleap lesson set -course kids -lesson 1.1 -status draft -script kids/1.1.json`。腳本檔案部署時會寫進資料庫。

### 已知問題

- **兒童課地圖的備援資料把 1.1 起的課標成草稿**（`home/KidsTopicPage.tsx`）：訪客在地圖 API 回應前，或讀不到地圖時，會看到這些課的「草稿」連結。點進去是「這一課還沒開放」。
- **「從做好到上線」1.3–1.7 的狀態**：正式資料庫裡還是草稿，前端的 `LAUNCH_OPEN_LESSONS` 和 sitemap 已經把它們當成開放。

## [0.33.0] - 2026-11-10

「從做好到上線」單元 1 上架，1.1、1.2 有正式語音與章節音軌；研發基地加入 Fable 試作與宣傳片演員。沒有破壞性變更。

### 變更

- **「從做好到上線」單元 1（1.1–1.7）上架**：`courses_seed.json` 的狀態從草稿改成開放（登入後學習），`content/launchCourse.ts` 的 `LAUNCH_OPEN_LESSONS` 同步；主題頁說明改成「序章與單元 1 開放中」。單元 2 仍是草稿。正式資料庫已有這幾課，種子不會更新，要用 `evoleap lesson set -course launch -lesson <課號> -status open` 改。
- **1.1、1.2 的正式語音與章節音軌**（`content/live/launch/1.1`、`1.2` 的 `.voice.json`、`.mix.json`）：用 Gemini 批次模式產生。1.3–1.7 的語音還在產生，之後補上；沒有語音前播放沒有旁白。
- **研發基地**：Fable 試作（`/studio/fable-trial`，演員 fable-sky、fable-world、fable-scene）、場景頁、小管家宣傳片演員（kid-hub、kid-life、kid-day-scene）、兒童課家長模式構想頁；演員只在研發基地登記，不進公開頁面的 JS。

### 修正

- `scripts/mix.mjs` 在 Windows 上叫不起 vite（`npx` 是 `npx.cmd`，要透過 shell），結束時也收不掉子程序（沒有行程群組）；改成 Windows 用 shell 啟動、`taskkill /T` 結束。

## [0.32.2] - 2026-11-10

修正手機（iOS Safari）上頁首帳號選單的「會員空間」與「登出」點了沒反應。沒有破壞性變更。

### 修正

- 帳號選單（`web/src/auth/UserMenu.tsx`）原本在失去焦點時關閉，但 iOS／macOS Safari 點按鈕和連結不會把焦點移過去，選項會先失焦、選單在點擊生效前就關了。改成只有焦點移到選單外的元素時才關閉（點選單外面仍由 pointerdown 處理）。

## [0.32.1] - 2026-11-10

修正 v0.32.0 部署前的 E2E 測試失敗（v0.32.0 因此沒有部署上線）。沒有破壞性變更。

### 修正

- E2E 的內部頁清單（`web/e2e/support.ts` 的 `INTERNAL_PREFIXES`）加上 `/member`：會員空間是 noindex、不進 sitemap 的頁面，SEO 檢查原本把它當成公開頁而失敗。

## [0.32.0] - 2026-11-10

新增會員空間（`/member`）：會員看自己的帳號資料、改顯示名稱，並列出上過的課程與進度，點進去接著上。沒有破壞性變更。

### 新增

- **會員空間**（`web/src/member/`）：分成「帳號」（`/member`）與「課程」（`/member/courses`）兩個分頁，分頁清單在 `member/sections.ts`，之後加功能時在這裡加一筆；SEO 資料跟著產生，一律 noindex。頁首帳號選單多了「會員空間」。
  - 帳號：Email、登入方式（Google 或 Email 與密碼）、加入日期，可以改顯示名稱，也可以登出。
  - 課程：照播放進度（`GET /api/progress`）列出上過的課程，一門課一張可點的卡片，顯示最近看的那一課、進度、上過與看完幾課，點進去接著上；剩不到 5 秒算看完（和播放器的續播規則一致）。上線課、網頁課、兒童課以資料庫課程地圖的腳本對照進度，改了腳本路徑也對得上；改回規劃中的課不列，管理員看到的草稿課標上「草稿」。
  - 沒登入打開會導去登入頁，登入後回來；在會員空間登出回首頁；登入過期（API 回 401）導去登入頁；啟動時確認登入狀態失敗則顯示提示讓人重新整理，不直接導頁。
- **改顯示名稱 API**：`PATCH /api/me`（目前只有 `name`），只接受網站登入的 cookie，evoleap CLI 的 token 不能改帳號資料。`GET /api/me` 等回傳的使用者多了 `google`（帳號綁定 Google 登入）。
- `AuthContext` 新增 `sessionExpired()` 與 `expired`：API 回 401 時把狀態設回訪客，頁面可以分辨是登入過期還是自己登出。
- 頁首帳號選單可以用上下鍵、Home、End 在項目之間移動。

### 變更

- **顯示名稱的檢查**（註冊與改名共用，`api/auth.go` 的 `nameProblem`，前端 `member/name.ts`）：除了長度上限 50 字，也不接受換行、tab 等控制字元與零寬、方向控制等格式字元，而且至少要有一個看得見的字。Google 登入帶進來的名稱沒有改。

### 已知問題

- 會員空間「課程」分頁只認得有對照的課（`member/lessonIndex.ts`）；新增有播放器的課程時要在這裡加上對應，否則上過也不會列出。

## [0.31.0] - 2026-11-10

公開頁面的 JS 拆開，用到才下載：首頁、課程地圖只下載主程式，舞台引擎與演員、法務頁、管理後台都不再放進主程式。首頁要下載的 JS 從 1035 KB（gzip 307 KB）降到約 482 KB（gzip 約 160 KB），CSS 從 221 KB 降到約 59 KB。沒有破壞性變更。

### 變更

- **用到才下載**（`web/src/site/lazyPage.tsx`）：課程頁（零基礎、網頁怎麼運作、從做好到上線、兒童課）、展示頁，與 Claude Code 主題頁的示範影片播放器，進到時才下載舞台引擎與演員；隱私權政策、服務條款、退款政策打開時才下載。
- **下載中與下載失敗的畫面**：下載中稍等一下才顯示「載入中…」，下載很快時不會閃一下。下載失敗（多半是剛部署新版，舊版的檔案已經不在）會自動重新整理一次；短時間內又失敗就顯示說明和「重新整理」按鈕，不會整個網站變空白。
- **管理後台不進公開主程式**：舊網址 `/admin` 的轉址直接寫在 `admin/routes.tsx`，不再 import `AdminPage`（移除 `AdminRedirect`）。
- 零基礎互動課的互動點（`INTERACTIVE_LESSONS`）從 `courses/routes.tsx` 移到 `courses/InteractiveLessonPage.tsx`，跟著上課頁用到才下載；`InteractiveLessonPage` 不再收 `prepare`，改依課號自己決定。
- 展示頁網址 `SHOWCASE_PATH` 移到 `home/paths.ts`，路由不用先下載展示頁。
- 更新 `web/src/live/README.md` 的打包與互動點說明。

### 已知問題

- 課程頁仍會一起下載全部演員（約 391 KB，CSS 約 102 KB），還沒有依腳本只載入用到的演員。
- 沒有檢查擋住之後又把舞台引擎靜態 import 回公開頁面。
- Claude Code 主題頁第一次展開示範影片時，先顯示「載入中」，播放器下載完才出現，版面會跳一下。

## [0.30.0] - 2026-11-10

新增管理員改課程資料的 CLI `evoleap`（仿照 tripace 的 tripace-cli）與資料庫結構檢查（仿照 tripace 的 schema-check）；課程資料改成以資料庫為準，種子只補資料庫還沒有的。沒有破壞性變更。

### 新增

- **課程 CLI `evoleap`**（`server/cmd/evoleap`）：一律走 API，不直連資料庫。指令是「資源 動作」、輸出 JSON：`login`、`logout`、`whoami`、`course list|show`、`lesson set`、`script get|push`、`change list`、`token list|revoke`、`schema check`；全域旗標 `-api`（預設 `https://evoleap.io`）。
- **CLI 登入**（`/api/cli-auth/*`，核准頁 `/login/cli`）：瀏覽器核准，只有管理員能核准。核准時產生一次性的驗證碼，只放在導回 CLI 本機網址的網址上，CLI 要用 id 加驗證碼才換得到 token（別人自己發起登入、騙管理員按核准也拿不到）；token 在 CLI 換的那一刻才發，只能換一次；發起登入依來源 IP 限流，過期的登入要求會清掉。
- **CLI token**（`cli_tokens`）：不是網站登入的 JWT，而是資料庫裡的隨機字串（`evc_` 開頭，只存雜湊），有效期 7 天、每次呼叫都查資料庫，所以可以撤銷：`evoleap logout` 會在伺服器撤銷，`evoleap token list|revoke`（`/api/admin/cli-tokens`）管理所有 CLI 登入；使用者的登入全部失效時也跟著失效。`Authorization: Bearer` 只接受這種 token。本機依主機分開存在使用者設定目錄（權限 0600）。
- **管理員改課程資料**（全部只給管理員，每次修改記在 `course_changes`）：`/api/admin/courses`、`/api/admin/courses/{id}`、`PATCH /api/admin/courses/{id}/lessons/{lesson}`、`PUT /api/admin/scripts/{path}`、`/api/admin/course-changes`。改一課與種子共用同一套規則檢查；指定腳本時要已經上傳、而且屬於這一課；規劃中的課不能上傳腳本（要先改成草稿）。
- **資料庫結構檢查**：`GET /api/admin/schema-check`、`evoleap schema check` 與研發基地「會員」標籤的面板，比對資料表定義和資料庫實際的欄位、主鍵，並列出遺留表（AutoMigrate 不會處理欄位改名、刪欄位、改主鍵，也不會刪表）。資料表定義集中在 `store/schema_check.go` 的 `models()`，AutoMigrate 也用同一份。

### 變更

- **課程資料以資料庫為準**：種子同步（部署時的課程同步工作、本機後端啟動時）只補資料庫還沒有的課程、單元、課與腳本檔，已經有的內容不動；只有結構（順序、課屬於哪個單元）照種子。改已經有的課用 `evoleap` CLI。本機要整份換成種子的內容，刪掉 `server/shuttle.db` 再啟動。
- 已經被管理員搬到某一課底下的研發基地腳本，同步時不再補回研發基地。
- 更新 README（課程資料庫、課程 CLI、部署）、workflow、Dockerfile 與相關註解的說明。

### 已知問題

- 種子把腳本檔改掛到別的課時不會套用（資料庫裡還是原本那一課，權限照原本那一課判斷），要用 `evoleap script push -course -lesson` 搬。
- 課程與單元的名稱、存取方式，CLI 還不能改，種子也不會覆蓋已經有的。
- 本機開發時 `/api/scripts` 直接讀磁碟上的檔案（改腳本不用重啟），所以在本機 `evoleap script push` 看不出效果。
- 用 CLI 改了課的開放狀態後，sitemap 要等種子也改了、下次部署才會跟上（sitemap 是建置時讀種子）。
- 本機資料庫有舊的欄位與遺留表（`course_units.metaphor`、`courses.paddle_price_id`、`courses.on_sale`、訂閱相關的表），結構檢查會列出來；正式資料庫還沒檢查。
- 沒有做裝置代碼登入（`--device`）。

## [0.29.0] - 2026-11-10

課程資料與腳本改由資料庫提供：所有課程寫進資料庫，腳本不再打包進前端，由伺服器依每一課的狀態把關；課程資料改在部署時以 Cloud Run Job 寫入，也可以從 dev 分支手動同步、不用打 tag。沒有破壞性變更（研發基地內部的 registerScripts、scriptPaths 換成 useScriptPaths，不影響公開頁面）。

### 新增

- **9 門課都在資料庫**（`courses_seed.json`）：AI 工具介紹、AI 工具入門、Vibe Coding 入門、AI Agent 整合應用、進階 AI Agent 應用、Claude Code 工作術也有單元與每一課。`lessons` 多了 `minutes`（學習時間）與 `files`（子腳本、開場、試做等附屬檔）。
- **腳本由 API 提供**（`GET /api/scripts/{path}`，`server/internal/api/scripts.go`）：每一課的腳本、旁白清單、章節音軌清單存在 `lesson_files`（一個檔一列，記著屬於哪一課），研發基地的存在 `studio_files`。免費預覽誰都拿得到、登入後免費要登入、訂閱課程暫不給、草稿與研發基地的只給管理員（其他人當作不存在）；選用的旁白與章節音軌清單沒有時回 `null`。`GET /api/scripts` 列出所有腳本路徑（只給管理員）。沒接資料庫時照內嵌的種子直接讀檔，免登入的課照常能播。
- **課程同步工作**（`server/cmd/sync`，Dockerfile 的 `course-sync` 目標）：部署時以 Cloud Run Job `shuttle-course-sync` 寫入課程資料，寫入失敗就不部署網站；`sync-courses.yml` 可從 `dev` 分支手動執行，只跑課程相關的測試與 build 小 image。兩個 workflow 共用 `.github/scripts/run-course-sync.sh`。
- 主題課程的單課頁共用 `home/TopicLessonGate.tsx`：網頁怎麼運作、給孩子的網頁程式也和從做好到上線一樣，能不能上、播哪個腳本、要不要登入都照資料庫。
- 播放器載不到要登入的腳本時顯示「這一課要登入才能觀看」與登入連結（`live/ScriptError.tsx`）。

### 變更

- **腳本不再打包進前端**（`live/scripts.ts` 改向 API 取）：草稿與研發基地的腳本不會出現在公開的 JS。研發基地的腳本清單改由 API 讀（`useScriptPaths`），刪除 `promoScripts.ts`。
- AI 工具介紹、AI 工具入門的課程總覽讀課程地圖 API（每一課的一句話、時間、開放與否）；讀到之前不顯示每課的說明，免得文字跳動。
- `tools` 的存取方式改成 `login-free`（序章 0.intro 免費預覽），和前端的規則一致。
- sitemap 只列已開放的課（`seo/build.ts` 在建置時讀種子）；草稿與規劃中的課頁面仍可收錄，只是不列入。Docker 建置前端時一併複製種子。
- Cloud Run 上的網站伺服器不再寫課程資料（只讀）；本機的後端啟動時照舊寫入，改既有腳本不用重啟（直接讀磁碟上的檔案，把關照資料庫）。
- 更新 README（課程資料庫、研發基地的權限、部署、AdSense 的 repo 變數）、`live/README.md` 與相關註解；研發基地待辦拿掉已解決的「同時啟動兩台伺服器時，同步課程資料會失敗」。

### 已知問題

- 兩個 workflow 共用一個執行序，排隊中的部署可能被之後排隊的手動同步取消。
- 課程總覽的「免費預覽／鎖頭」標籤沒有限定登入後免費的課程（目前只用在兩門登入後免費的課，不會出錯）。
- 每讀一個腳本要查三次資料庫。
- 手動同步每次在 Artifact Registry 留一個 `shuttle-course-sync` image，還沒設定清除規則。
- `wip/full-course-lab` 分支仍用舊的 `registerScripts`，下次 rebase 到 main 要改。

## [0.28.0] - 2026-11-10

課程頁可以放 Google AdSense 廣告（要設定編號才會出現）；「從做好到上線」單元 1、2 的 16 課草稿進來（只有管理員看得到）；修掉 iPhone Safari 重新整理後再播放偶爾有兩個聲音疊在一起。沒有破壞性變更。

### 新增

- **課程頁廣告**（`site/AdSlot.tsx`、`courses/LessonAd.tsx`、規則在 `courses/lessonAds.ts`）：手動廣告單元，放在互動課程頁側欄底部（桌機要打開側欄）與一般課程頁「上一課／下一課」上方。序章與第 0 課沒有廣告；只有登入、不是管理員、沒有訂閱的人看得到；確認登入狀態前與看不到廣告的人都不載入 AdSense。要在建置時設 `VITE_ADSENSE_CLIENT`、`VITE_ADSENSE_SLOT`（CI 讀 repo 變數 `ADSENSE_CLIENT`、`ADSENSE_SLOT`）才會啟用，沒設就不載入；AdSense 後台的自動廣告要保持關閉。開發環境沒設定時顯示灰框。
- **AdSense 網站驗證**：每一頁的 `<head>` 有 `google-adsense-account` meta 標籤（只宣告帳號，不載入廣告程式），網站根目錄有 `ads.txt`。
- 使用者資料多了選填的 `subscribed` 欄位（訂閱者不看廣告）；後端還沒有回傳，要等訂閱功能合併。
- 隱私權政策新增「廣告」一節。
- **「從做好到上線」單元 1（1.1–1.7）、單元 2（2.1–2.9）草稿**（`content/live/launch/*.json`）：課程紀錄的狀態從規劃中改成草稿，只有管理員看得到並能播放，其他人仍看到規劃中；還沒有語音。`content/launchScripts.test.ts` 檢查腳本。
- 研發基地「從上線到維運」課程提案頁 `/studio/ops-course`（內部頁，不收錄）。

### 變更

- 課程地圖與課程總覽的「登入後學習」標籤改成單色鎖頭圖示（`site/LockIcon.tsx`，螢幕閱讀器讀作「登入後學習」）。
- `.gitignore` 拿掉 `/mac/`、`/ops/`、`/claude-go/`：這三個本機工具已搬出專案目錄。

### 修正

- **iPhone Safari 重新整理後再播放，偶爾有兩個聲音疊在一起**（`live/narration.ts`）：按播放時為了取得播放權限，兩個音訊元素都會靜音播一下再停；iOS Safari 偶爾沒有真的停下，取消靜音後下一段音檔就從頭疊在目前這段上，按暫停也停不掉。現在預載下一段的元素一直保持靜音，輪到它播時才設定音量；按暫停時兩個元素都停。

### 已知問題

- 16 課草稿的頁面仍會產生公開 HTML、列入 sitemap、沒有 noindex，訪客點進去只看到「還沒開放」。
- 隱私權政策新增廣告一節，但「最後更新」日期還是 2026-11-09；「只有這些頁面會連線到 AdSense」與實際不符（換頁不會整頁重載，載入後的 AdSense 程式會留在頁面上）。
- 廣告：使用者在 AdSense 程式第一次載入完成前就換課，舊廣告位可能把廣告填到新的廣告位，新的廣告位被誤判成被擋而收起來。第 0 課以物件相同判斷，不是比對 id。
- 標成訂閱的課程目前沒有任何把關（訂閱功能在 `feat/subscription`，還沒合併）。
- 鎖頭圖示相關的 E2E 改了但還沒跑過。

## [0.27.0] - 2026-11-09

新主題「從做好到上線」開放序章三課並放上首頁；課程紀錄可以控制一堂課是草稿還是公開。沒有破壞性變更。

### 新增

- **主題「從做好到上線」**（`/topics/launch`，`home/LaunchTopicPage.tsx`，大綱在 `content/launchCourse.ts`）：序章加 5 個單元的課程地圖，首頁卡片放在「做出自己的軟體」下方，全部課程清單也列出。序章開放：0.1「本機與網路上」免費預覽，0.2「上線前要想清楚的事」、0.3「哪些檔案絕不能 commit：.gitignore」登入後學習，都有正式語音；單元 1 之後規劃中。
- **課程頁**（`home/LaunchLessonPage.tsx`）：能不能上、播哪個腳本看課程地圖 API 回傳的 `status` 與 `script`；讀不到 API 時提示重新載入，不說成還沒開放。
- **課程紀錄的草稿閘口**：`lessons` 表多了 `script` 欄位（腳本路徑，暫時放這裡）與 `draft` 狀態。草稿只有管理員看得到狀態與腳本，其他人看到規劃中、拿不到路徑；種子資料檢查狀態值，規劃中的課不能有腳本。目前沒有課是草稿。
- 演員 `fc1-terminal`、`fc2-git`、`fc3-flow`（序章腳本用到）。

### 變更

- **課程地圖 API 的快取真的生效**：`writeJSON` 以前一律蓋成 `no-store`，`public, max-age=60` 從來沒作用；現在 handler 設了 `Cache-Control` 就照它的。沒有草稿的課程地圖會快取 60 秒，有草稿的一律不快取（內容依看的人不同）。
- 首頁主題卡片可以列痛點（`pains`），「學完你會」的標題可以自訂（`learnTitle`）。
- `.claude/launch.json` 不進版控（每台電腦的路徑與旗標不同）。

### 已知問題

- 序章還沒有章節音軌（`.mix.json`），手機上是逐句換音檔播放。
- 課程頁要等課程地圖 API 回應才畫面；API 故障時連免費預覽的 0.1 也看不到。
- E2E 只把序章三課拖到結尾，沒有實際回答檢查點；畫面主要在桌機看過。

## [0.26.0] - 2026-11-09

首頁不放影片預覽，兩支影片搬到獨立的展示頁 `/showcase`（站內沒有連結）；後端啟動時自動讀 `server/.env`。

### 新增

- **展示頁 `/showcase`**（`home/ShowcasePage.tsx`，頁面標題「課程展示」）：做出自己的軟體的序章播放器（可放大／縮小），以及給孩子的網頁程式第一課試做（捲到附近才載入，左欄是課程環節）。站內沒有任何連結連過去；和其他公開頁一樣列入 sitemap（優先度 0.3）。打開記一筆 `page:/showcase`，按下播放另外記 `home:`。
- **後端自動讀 `server/.env`**（`cmd/server/dotenv.go`）：新參數 `-env`（預設 `.env`），只補上還沒設定的環境變數，shell 給的值優先；`-env=` 不讀；Cloud Run 上不讀。E2E 啟動伺服器時加 `-env=`，和 CI 一樣用乾淨的環境。
- 研發基地待辦新增「行銷」分組：展示頁還沒有入口，要決定怎麼用。

### 變更

- **首頁不放影片**：拿掉「做出自己的軟體」的展示播放器與「給孩子的網頁程式」的預覽播放器；主打主題卡片只剩文字，兒童課卡片改成列出「你會做出」。首頁不再產生 `home:` 紀錄。
- 播放器的樣式留在 `HomePage.module.css`，由展示頁共用；有播放器時才分左右兩欄（`.featuredMain:has(.player)`）。`ThemeCard` 改成從 `HomePage.tsx` 匯出。
- 後台「首頁展示」改名「展示影片」（`home:` 紀錄以前來自首頁、之後來自展示頁）；從首頁進來的路徑裡 `/showcase` 顯示成「展示頁」。
- 隱私權政策：記錄的頁面加上展示頁，「首頁的展示影片」改成「展示頁的影片」；最後更新日期改成 2026-11-09。
- E2E：首頁改成檢查沒有播放器；展示影片放大／縮小與「按下播放才記」的測試改到展示頁；新增「首頁沒有連到展示頁」。

### 已知問題

- 展示頁沿用 `home:` 前綴，後台分不出一筆展示影片紀錄是 2026-11-09 前在首頁、還是之後在展示頁播放的（只能看時間）。

## [0.25.0] - 2026-11-09

後台可以看每個訪客在首頁停留多久，整頁統計可依 30 分鐘、12 小時、1 天、7 天篩選；手機版首頁「第 2 課就能做出這個網站」預設收起。

### 新增

- **後台時間篩選**：研發基地「會員」頁上方的「全部／30 分鐘／12 小時／1 天／7 天」，整頁的統計都只算這段時間內的資料（數字卡、各課概況、訪客漏斗、首頁路徑、沒播放的造訪、會員列表）。API `GET /api/admin/overview`、`GET /api/admin/users` 新增 `?range=30m|12h|1d|7d`，沒有或不認得的值是全部（`api.adminSince`）。選了時間範圍時「會員數」改成「新會員」（這段時間內註冊的）；會員列表只列這段時間內註冊或有播放的會員。
- **每個訪客在首頁停留多久**（後台訪客漏斗）：一個訪客一列，列出最後造訪、訪客代號前 8 碼、裝置／來源、打開首頁幾次、停留合計、最長一次、捲到最深的百分比；停留時間是頁面在前景的時間，不含爬蟲，最近來過的在前，最多 50 人（`overview` 的 `guestStats.homeStays`，`store.HomeStay`）。
- **手機版首頁**（寬度 820px 以下）：「第 2 課就能做出這個網站」預設收起，卡片下緣是展開條，展開後內容出現在上方、展開條變成「收起」；收起後展開條捲回畫面中。桌機不變。

### 變更

- `store.AdminOverview`、`store.AdminUsers` 多了 `since time.Time` 參數（零值是全部）。
- 換篩選時保留舊資料與篩選按鈕；重新載入失敗時在篩選旁顯示錯誤，不換成錯誤畫面。

### 修正

- 時間篩選的起點一律轉成 UTC 再查詢：SQLite 的時間存成文字、比對是比字串，起點用本地時區（例如 +08:00）時會少算最近 8 小時。正式環境的 Postgres 不受影響。

### 已知問題

- 首頁停留時間來自每 10 秒的心跳與 30 秒的回報，很快就離開的訪客可能記成 0 秒。
- 會員只有播放進度，沒有首頁停留時間（首頁停留只記訪客）。

## [0.24.0] - 2026-11-08

訪客打開登入／註冊頁也記錄：從哪一課被帶過來、登入失敗的訊息、Google 登入按鈕的載入時間，以及最後有沒有登入或註冊成功；後台訪客漏斗多了「登入／註冊頁」一區。

### 新增

- **登入頁的訪客紀錄**（`page:/login`，`auth/LoginPage.tsx`）：記下登入後要回到哪裡（`next:<網址>`）、登入或註冊失敗時看到的訊息（`fail:<訊息>`，不記輸入的內容）、Google 登入按鈕從打開登入頁到畫好的時間或載入失敗的原因。
- **登入或註冊成功**由伺服器記：Email 登入、Email 註冊、Google 登入成功時，在這位訪客最近 6 小時內的登入頁紀錄記下結果（`guest_views` 新增 `outcome` 欄位，AutoMigrate 自動加上；`store.NoteGuestLogin`）。只記結果，不記帳號。
- **後台「登入／註冊頁」**：打開次數與成功率、結果（Email 登入／註冊、Google 登入、試過但失敗、沒有登入就離開）、登入後要去哪裡、看到的錯誤訊息、Google 按鈕的平均載入時間與失敗原因；「從首頁進來的路徑」裡登入頁顯示成一站。
- `guestActivity.ts`：`GuestTracker` 與 `useGuestView` 的回傳值多了 `note(event)`（記一件頁面自己的事並馬上送出）。

### 變更

- 隱私權政策補上登入頁的紀錄（next、錯誤訊息、Google 按鈕載入時間、有沒有登入或註冊成功）。
- 後台的毫秒／秒格式化合併成 `formatMs`。

### 已知問題

- 登入成功時先記訪客結果才發 session，資料庫慢時登入會多等一下。
- 訪客登入頁紀錄的更新時間與新帳號的建立時間在同一秒，有資料庫權限的人可以用時間對上。
- Google 按鈕的計時假設按鈕是 iframe，本機沒有 Google 登入設定無法驗證；偵測不到時只記成「20 秒內沒有偵測到畫好」，不顯示錯誤。

## [0.23.0] - 2026-11-08

互動課程頁的播放器重新排版：側欄與控制項浮在舞台上、預設收合，手機直拿改成上方 4:5 播放窗加下方步驟清單，直橫切換搭配全螢幕與手機轉向；網頁怎麼運作的課程地圖改從資料庫讀；L2 基礎 4.1～4.3 試做頁。

**破壞性變更：**
- 課程地圖 API `GET /api/courses/{id}/map` 的單元欄位 `metaphor` 改名為 `subtitle`；`store.MapUnit.Metaphor`、`unitRow.Metaphor`、`unitSeed.Metaphor` 改成 `Subtitle`（種子 `courses_seed.json` 的 `metaphor` 改成 `subtitle`），前端 `content/courseMap.ts` 的 `MapUnit.metaphor` 改成 `subtitle`。
- 兒童課課程地圖的 E2E `kids-map.spec.ts` 拿掉，改成兩門課共用的 `course-map.spec.ts`。

### 新增

- **控制面板**（`studio/interactive/ControlPanel.tsx`）：左上角標題列、右上角的章節膠囊（側欄收合時顯示目前章節，點了打開）、播放器的控制列當成一組，播放中一段時間沒動作一起淡出；滑鼠指著時不收起（外殼新增 `Shell.holdControls`）。
- **手機版播放器**（直拿或橫放的觸控裝置）：播放／暫停只在畫面中間；控制列沒有底色，只剩時間軸；時間與全螢幕鈕在時間軸上方左右兩側；倍速與字幕鈕在右上角（`RateMenu`、`CaptionToggle`）；控制項統一白字、半透明深色底；課程進度用下方抽屜（橫放時往上拉把手打開，停在互動點時自動打開）。
- **手機直拿版面**：上方 4:5 播放窗（直式畫布壓成 1080×1350，裁在播放窗裡），字幕在播放窗下方、時間軸貼齊播放窗下緣；下方是課程名稱、可以捲動的步驟清單（滑鼠也能拖曳捲動）、互動點入口、下一課與登入提示。
- **直橫切換**：手機直拿按全螢幕換成橫式舞台（能鎖定方向的瀏覽器轉成橫向），縮小或把手機轉回直的就回到直式；手機橫放時全螢幕鈕是「縮小」，請手機轉回直的。
- **網頁怎麼運作的課程地圖從資料庫讀**（`/topics/web#map`），和兒童課共用 `home/CourseMapUnits.tsx`；單元多了 `subtitle`（這個單元回答的問題）。
- **L2 基礎 4.1～4.3 試做頁**（`/studio/vibe-coding/4-1`～`4-3`，研發頁有「看試做」連結）：AI 程式助手的三種形式、安裝登入與權限、請 AI 程式助手安裝 Node.js；L2 大綱把 Node.js 安裝移到 4.3，原本的 4.3 順延成 4.4。
- **編輯器演員**：`files` 登場設定，動作 `paste`、`suggest`（灰色的 AI 補全建議）、`accept`，目標 `ghost`。
- E2E 可以用 `E2E_PORT` 換一組埠（和其他 session 同時跑時用）。

### 變更

- 互動課程頁的側欄浮在舞台上、預設收合（橫式在右側、直式在下方），舞台、控制列、字幕與大播放鍵不再讓出空間；回答互動點後側欄收起。
- 播放中控制列自動淡出的時間從 2.6 秒改成 4.5 秒（所有播放器）。
- 外殼縮放照舞台內容實際的大小（外層可以用 CSS 改變直式畫布的高度）。

### 修正

- 停在互動點時抽屜沒有自動打開（判斷是不是新的互動點時，上一個互動點已經被換掉）。
- 步驟清單自動捲到目前這一步時不再連外層一起捲（手機抽屜打開時播放器會被捲走再彈回來）。

### 已知問題

- 手機直拿時，推到主畫面（`interaction="stage"`）的選項卡片位置仍照 1920 高的畫布計算，可能偏掉。
- 手機橫放時無法進入瀏覽器全螢幕（照設計，全螢幕鈕是「縮小」）。
- 互動課程頁的手機版 CSS 是一層層覆蓋上去的，之後要整理成桌機、手機橫放、手機直拿各一區。

## [0.22.0] - 2026-11-08

首頁與課程地圖加入訪客追蹤，後台看得到「從首頁進來的路徑」；訪客紀錄改成定時回報，離開到別的網站時最多只掉 10 秒的資料。

### 新增

- **首頁與課程地圖的訪客紀錄**（`PageView`，`courses/guestActivity.ts`）：訪客打開首頁或各主題的課程地圖時記一筆 `page:<網址>`，有停留時間與足跡，沒有播放器。
- **後台「從首頁進來的路徑」**：同一位訪客的紀錄依時間串成一次次造訪（相隔超過 30 分鐘算另一次），只看第一站是首頁的，列出最常見的 20 條路徑、次數與其中有播放的次數；最後一站標出是關掉頁面（離開網站），還是去了沒有記錄的頁面（例如 /login）。
- `guestActivity.ts` 新增 `PAGE_PREFIX`、`isPage`、`HEARTBEAT_MS`、`MAX_IDLE_BEAT_MS`、`PageView`；伺服器新增 `store.PagePrefix`，後台總覽多了 `homePaths`、`homeVisits`。

### 變更

- **定時回報**：有新的足跡或播放時每 10 秒回報一次（原本只在累計 30 秒播放、暫停、切走、離開時回報）。只是頁面開著時，間隔從 10 秒逐次加倍到 5 分鐘。
- 首頁、課程地圖的紀錄不算進各課概況、漏斗與裝置／來源分布；總訪客數則包含只逛過首頁的人，部署後會比之前多。
- 頁面載入時間：一進網站的那一頁上的紀錄都從瀏覽器開始載入頁面算起（首頁的展示影片也是），換頁之後才從換頁時算起。
- 隱私權政策補上打開首頁、課程地圖也會記錄。

### 修正

- 離開到別的網站（或關掉分頁）時，離開那一刻補送的資料不一定送到，之前可能整段播放與足跡都沒記到；現在最多只掉最後 10 秒。

## [0.21.0] - 2026-11-08

兒童課會員記住看到哪一段、下次接著看；訪客追蹤加上漏斗（打開 → 載入完成 → 有播放）與沒播放的造訪足跡，用來找出「進到頁面卻沒有播放」的原因。

**破壞性變更：**
- `store.OpenGuestView` 多一個參數 `GuestMeta`（裝置類型、進站來源）。
- `store.SetGuestWatched` 改名為 `store.ReportGuestView`，參數改成 `GuestReport`（播放時間、前景時間、載入時間、載入錯誤、足跡）。
- `courses/guestActivity.ts` 的 `startGuestView` 回傳 `GuestTracker`（仍可直接呼叫停止記錄，另有 `ready()`、`fail()`）；`useGuestView` 回傳 `{ ready, fail }`。

### 新增

- **兒童課的會員播放進度**（`kids/resume.ts`）：正式課程頁存到伺服器（`kids:<腳本>`），打開時停在上次那一段的開頭（不自動播），之前的題目當作走過；位置換算成沒有回答的時間軸存，回答插進去的回應不影響。播放時每 10 秒、暫停、停在題目、看完、離開時存。
- **訪客漏斗**：訪客紀錄多記裝置類型（由 User-Agent 分類，爬蟲標成 bot，不存原始字串）、進站來源（只存網域）、播放器載入時間或載入錯誤、頁面在前景的時間；看到登入門檻也記一筆（`gate:<網址>`）。
- **訪客足跡**：每次造訪記下最多 40 件事（載入完成／失敗、按了哪個按鈕或站內連結、點到畫面、捲動、切分頁、開始／暫停播放、離開到哪一頁或關掉頁面），不記輸入的文字。
- **後台「訪客漏斗」**（研發基地「會員」）：漏斗條、裝置／來源／沒播放停留時間／載入錯誤分類、各課載入率與播放率、最近 30 筆沒播放的造訪足跡、各登入門檻被看到幾次。

### 變更

- 隱私權政策補上新增的訪客資料（裝置類型、來源網域、載入結果、停留時間、瀏覽足跡），更新日期 2026-11-08。
- `guest_views` 資料表新增 `device`、`source`、`ready_ms`、`load_error`、`visible_ms`、`events` 欄位（AutoMigrate 自動加上，舊紀錄不進漏斗）。

### 已知問題（code review 找到，尚未修正）

- 分頁在背景很久後回來，第一次計時會把最多約 60 秒的背景時間算成前景停留。
- 後台總覽每次讀出全部訪客紀錄連同足跡，訪客量大時會變慢。
- 兒童課中途的執行錯誤也記成載入失敗；爬蟲判斷規則偏寬（例如 CUBOT 手機）、iPad 記成桌機；從瀏覽器快取返回後足跡停在「關掉頁面」；站內換頁後的進站來源沿用落地頁的來源。

## [0.20.1] - 2026-11-08

修正 v0.20.0 的 E2E 測試失敗（部署因此沒有執行）。

### 修正

- 靜態互動時，右側導覽不再重複列出已經畫在演員身上的選項（有 `target` 的，或放進 `stage.choices` 那一區的）；不在演員身上的選項（如「看完了，繼續」）照樣顯示在導覽。

## [0.20.0] - 2026-11-08

網頁怎麼運作 1.1「元素與標籤」、1.2「DOM 樹：元素包著元素」上架，網頁怎麼運作四課都有旁白語音與章節音軌；互動腳本（演員觸發式回應）、舞台一步移動多位演員；kid-tree 補上拆標籤、包容器等成人課動作，1.1 全程改用它；開場招呼改成一對一口吻；語音產生支援 Gemini 批次模式；修正進度條拖曳卡住、拖到 0:00 後按播放沒反應。

**破壞性變更：**
- 互動點的 `stage.beside`、`stage.besideAct` 與 `stage.toggles[].node` 拿掉，改用互動腳本 `interact`（`cast`、`spots`，見 `web/src/live/README.md` 第 2A.7 節）；`stage.toggles` 只留給推到主畫面（`ActorPush`）。
- `studio/interactive/scene.ts` 拿掉 `classInPage`（播放器不再直接改演員網頁的 class，改由演員的步驟演出）。
- `studio/interactive/portrait.ts` 拿掉 `withAspect`：播放器的「橫/直」切換鈕拿掉了，方向只看裝置（網址 `?aspect=` 仍可指定）。
- 網頁怎麼運作 0.2 改成登入後才能看（只有 0.1 免登入）。
- 研發基地的 `/studio/web-basics/1-1`、`/1-2` 試做頁拿掉，改成正式課程頁 `/topics/web/1-1`、`/1-2`；腳本從 `content/live/lab/web/` 搬到 `content/live/web/`。

### 新增

- **網頁怎麼運作 1.1、1.2 上架**（`/topics/web/1-1`、`/1-2`，要登入）：互動用靜態做法。1.1「點點看」：點網頁上的元素顯示框、結構圖對應的節點亮起來（開著幾個框亮幾個），點結構圖上的節點把網頁上的元素藏起來；按「看完了，繼續」直接回到主腳本。1.2「拖拖看」：中間是網頁、側欄是 DOM 樹，在樹上拖節點完成任務，網頁跟著重畫。
- **網頁怎麼運作的語音**：四課的旁白（含互動點的選項回應與示範）都產生了語音並合成章節音軌（`web/*.voice.json`、`*.mix.json`）。
- **互動腳本**（`interact`，README 第 2A.7 節）：學員操作時演員怎麼回應寫在腳本裡。`cast` 是互動時出場的演員（第一位在中間、第二位在旁邊的側欄卡片），`spots` 是觸發點（點了演哪些步驟，第偶數次點演 `again` 收回），`until.picked` 與 `done` 是結束條件與結束前的回應。回應用觸發的方式演：不重新載入、沒有互動時間軸，同一位演員被打斷時上一段直接跳到結果。
- **舞台**：`react(steps)`／`reactAt(id, ms)` 讓演員從目前的狀態演一段回應；`move` 可以一步移動好幾位演員（`{ "move": { "web": "left", "tree": "right" } }`，同一段時間一起滑過去），1.1 開場網頁在中間、結構圖從網頁後面往兩旁分開。
- **kid-tree 成人版動作**：`anatomy`（拆開標示開頭標籤／內容／結尾標籤，容器多一列結尾標籤）、`wrap`／`unwrap`（相鄰節點包進新容器、拆掉容器）、`fade`（節點標成藏起來）、`mark`（節點亮起來，可以同時好幾個）；目標多了 `open:id`、`text:id`、`close:id`；`only: "tree"`／`"page"` 只顯示樹或網頁，外框和瀏覽器演員一樣。尺寸改成跟著 `--u` 的設計像素，靜態舞台上照正常字體重新排版。
- **靜態互動**：`stage.split` 把同一位演員分成網頁與側欄的樹兩張卡片（1.2）；題目放在右側導覽，不放在舞台上；互動點可以寫 `"skip": false` 不要略過鈕；靜態互動不顯示「重新回答」，在導覽點回答過的互動點會回到互動點重新操作；回答後導覽切回「步驟」。
- **語音批次模式**：`npm run voice -- --batch …` 把缺的旁白整包送 Gemini Batch API（約一半價格），`--collect` 收結果寫回 `.voice.json`；`--dry-run` 只列出要送的段落。
- **宣傳片**：新演員 `fx`（品牌落定、AI 對話、程式碼差異、手繪圈選與箭頭、白閃與甩鏡轉場），章節卡 `"fx": "rise"`（標題逐字浮現、強調字畫上螢光筆），試做腳本 `promo/fx-reel.json`、`promo/teaser-rise.json`；研發基地文章「軟體與課程行銷手法」。
- **兒童課**：拖曳層抽成 `kids/DragLayer.tsx`，兒童版播放器與靜態互動共用。

### 變更

- **開場招呼**：老師 Lena 改說「嗨，我是 Lena。」（一對一，不說「大家好」）；起步序章、第 0–2 課、零基礎 1.0 的招呼語音與章節音軌已重新產生。一開始就在畫面上的演員，在老師退場與開頭章節卡之後才出場（網頁怎麼運作 0.1、0.2 原本老師被蓋住）。
- **旁白時間**：旁白比步驟長、最後一步是退場時，補的時間放在退場前面，演員講完才退場（每段旁白開始的時間不變）。
- **章節名稱**：導覽的章節拿掉開頭的「看：」「做：」。
- **播放器**：控制列浮在最上層，不再為它讓出空間；控制列出現時字幕不往上推；導覽區背景再白一點；瀏覽器演員的桌面版網頁貼齊視窗不留空隙。
- **dom-tree** 尺寸改成跟著 `--u` 的設計像素；1.1 改用 kid-tree 後已沒有課使用它。
- **合成章節音軌**（`scripts/mix.mjs`）：和播放器一樣展開沒回答的互動點（演示範）再排時間。

### 修正

- **進度條拖曳卡住**：放開滑鼠的事件沒收到時（例如在視窗外放開）一直停在拖曳中，進度條跟著滑鼠、按播放沒反應；現在 capture 掉了、滑鼠已放開或按到其他按鈕時都會結束拖曳。
- **指示框跑版**：聚光燈指向瀏覽器演員的網頁畫面（`viewport`）時，算進網頁畫面本身的縮放。
- **開場空畫面**：老師說完前就退場，舞台空了幾秒。
- **語音**：`npm run voice -- --all` 不再把 `.mix.json` 當成腳本。

## [0.19.1] - 2026-11-07

修正 0.19.0 部署失敗。

### 修正

- **部署建置失敗**：`web/src/content/courseMap.test.ts` 直接 import 伺服器的 `server/internal/store/courses_seed.json`，部署時 Docker 只複製 `web/` 來建置前端，`tsc -b` 找不到檔案而失敗。改成測試執行時用 `import.meta.glob` 讀取，並多一項檢查確認讀得到種子資料。

## [0.19.0] - 2026-11-07

網頁怎麼運作 1.1「元素與標籤」試做（新演員 dom-tree、靜態互動「點點看」）；兒童課的課程地圖改從課程資料庫讀取；首頁展示影片按下播放後記成「首頁展示」；Claude 演員可以切換介面語言；全部課程頁補上其他主題。

### 新增

- **網頁怎麼運作 1.1「元素與標籤」試做**（研發基地 `/studio/web-basics/1-1`，腳本 `content/live/lab/web/1.1.json`，還沒有語音）：分成「網頁由元素組成」「標籤把內容包起來」「有容器和沒有容器」「做：點點看」「學會」五段。示範網站在 `content/live/web/site/`：`el` 是基本頁；`el-card` 加上卡片容器；`el-x`、`el-card-x` 是透視版，每個元素外面有依種類上色的虛線框和標籤；`el-explore` 的框先藏起來，點了才出現。
- **演員 `dom-tree`**（元素結構圖）：容器畫成方框，上緣是開頭標籤、下緣是結尾標籤，子元素包在裡面；沒有子元素的元素一行寫完。動作有 `grow`、`focus`、`anatomy`（拆開標示開頭標籤／內容／結尾標籤）、`wrap`（把相鄰元素包進新容器）、`unwrap`；`props.look` 可選 `clean`（成人課，預設）或 `kids`（兒童課的粗黑框）。
- **互動點的「自由點」**（`Moment.stage.toggles`）：學員可以直接點演員網頁上的元素，由網頁自己的 script.js 決定顯示或隱藏什麼；點完按選項才往下。靜態互動與正式課程頁（推到主畫面）都支援，推到主畫面時離開互動點會把點過的還原。
- **課程資料庫**：新增 `courses`、`course_units`、`lessons` 三張表，以 `server/internal/store/courses_seed.json` 為準，每次啟動同步；公開 API `GET /api/courses/{id}/map` 回傳課程地圖（不用登入，沒接資料庫時回 503）。兒童課的課程地圖頁改從它讀取，讀到之前與讀不到時先用前端內建的同一份資料；`content/courseMap.test.ts` 檢查兩邊一致。
- **首頁展示紀錄**：未登入的人在首頁按下播放展示影片（做出自己的軟體的序章、兒童課預覽）時，記一筆訪客紀錄，課程名稱加上 `home:`（例如 `home:live:l0/0.intro.json`），和打開課程頁的紀錄分開；只打開首頁不記。研發基地「會員」標籤把這些列標成「首頁展示」，也不算進「有人學習的課」。隱私權政策同步更新。
- **Claude 演員的介面語言**：`props.lang` 選 `lang/<語言>.json`，目前有 `zh-TW`（預設）與 `en`；起步 0.0 的英文旁白試做改用 `lang: "en"`。
- **全部課程頁**：除了網頁怎麼運作，也列出給孩子的網頁程式（已開放幾課）與 Claude Code 工作術（幾支示範影片），還有其他內容時標「🌱 其他規劃中」。
- **研發基地**：課程頁的「定位」「設計依據」等背景資料改成可以收合（`Fold`，預設收起）；待辦新增「同時啟動兩台伺服器時，同步課程資料會失敗」。

### 變更

- **Claude 演員的確認提示**：選第 0 個選項，或選項文字含有這個語言的「拒絕」，就畫成拒絕。
- **開發伺服器**：不監看 `*.voice.json`、`*.mix.json`，產生語音時頁面不會一直重新載入。

### 已知問題

- 伺服器啟動時同步課程種子資料，會先刪掉有單元的課（目前是兒童課）的單元與課再重建；兩台伺服器同時啟動時，後面那台可能因主鍵重複啟動失敗（已列在研發基地待辦）。

## [0.18.0] - 2026-11-07

零基礎（AI 工具入門）1.0「訂購單」上架；每支課程影片開頭由老師 Lena 打招呼；對外的課程不再出現 L0–L2 這類研發代號，改用起步、零基礎、基礎；存取規則改成「序章免登入、第 0 課登入後免費、之後的課要訂閱」並更新說明與法律頁；訪客上課紀錄與研發基地的「會員」標籤。

**破壞性變更：**
- `claude-desktop` 演員拿掉 `props.user`（頭像字母）：側欄左下角的帳號固定是 evoleap 標誌與名稱，腳本裡的 `user` 會被忽略。
- 管理後台搬到研發基地的「會員」標籤 `/studio/members`，舊網址 `/admin` 轉到這裡。
- 課程的等級名稱（`catalog.ts` 的 `level`）從「L0 起步」「L1 零基礎」「L2 基礎」改成「起步」「零基礎」「基礎」；`ACCESS_LABEL` 的 `login-free`、`subscription` 改成不顯示標籤。
- 零基礎 1.0 原本規劃的兩支影片合成一支（`l1/1.0-order.json`，9 個步驟）。
- 首頁的展示影片不論有沒有登入都播序章、從頭開始，不再是第 0 課的靜態互動。
- 瀏覽器演員的桌面網頁在橫式也填滿視窗寬度（見下方「變更」），起步課程與宣傳影片的橫式畫面都會變。

### 新增

- **零基礎 1.0「訂購單：哪些資料要在送出前檢查」上架**（`/courses/ai-tools/1-0`，要登入）：老師開場與 9 個步驟做成一支即時教學影片，35 段旁白語音與 3 個章節音軌。示範網站 `content/live/l1/site/o1`–`o5`（加上訂購單 → 送出前檢查 → 店家規則 → 訂購摘要 → 手機去掉「-」）。
- **老師開場**（`live/teacher.ts`、`teacher.json`）：腳本頂層寫 `"teacher": { "say", "line" }`，載入時展開成老師 Lena 登場、共用的招呼「大家好，我是 Lena。」、這一課要做什麼、退場。起步序章、第 0–2 課、零基礎 1.0、網頁怎麼運作 0.1、0.2、Claude Code Fork 都加上了。`person` 演員新增 `look: "teacher"`（及肩短髮、眼鏡、深藍外套）。
- **瀏覽器演員 `fill`**：逐字把值填進表單欄位，填完觸發 `input`、`change`；示範網站的表單送出不會離開課程頁；網站素材可以放在各課程資料夾（`content/live/<課程>/site/<版本>/`）；網頁的 script.js 可以建立新元素。
- **下一章**：課程總覽最下方、最後一課的分頁連到同一主題的下一門課（起步 → 零基礎 → 基礎）。
- **換頁回到頁面最上方**（`site/ScrollToTop.tsx`）：站內點連結換頁時捲回頂端；上一頁／下一頁保留原本的位置，網址帶 `#錨點` 時照常捲到那裡。
- **訪客上課紀錄**：未登入的人打開一課與播放的時間，用隨機的訪客代號（HttpOnly cookie `evoleap_guest`）記下來，保存 180 天（`POST /api/guest/views`、`PUT /api/guest/views/{id}`，有限流；會員一律不記）。課程頁、互動課程頁、兒童課頁會記，研發頁與首頁的預覽不記。隱私權政策新增「訪客上課紀錄」一節。
- **研發基地「會員」標籤** `/studio/members`：會員與播放進度之外，加上訪客數、各課的訪客打開次數與播放時間；本機用 `-open-studio` 啟動時不檢查管理員。
- **研發基地構想「延伸課程」** `/studio/extensions`：課程段落可以接上其他主題的課，學員開課前自己選，或在段落中看到推薦。

### 變更

- **對外不出現 L0–L2**：課程影片的標題、章節卡、旁白（起步第 2 課結尾、宣傳影片）與課程資料的說明改用「起步課程」「下一門課」等；改到旁白的段落重做語音與章節音軌。宣傳影片拿掉「免費就能學」。
- **存取說明**：課程地圖與全部課程頁不再標「登入後免費」「訂閱專屬」；登入擋板、隱私權政策、服務條款改成「序章免登入、第 0 課登入後免費、之後的課程需訂閱」（服務條款更新日期 2026-11-07）。實際的擋板仍是整門課登入後可看，訂閱檢查還沒做。
- **規劃中**：還沒做好的課與課程一律標「🌱 規劃中」並靠右（課程地圖、全部課程、課程總覽、規劃中的章節頁、AI Agent 課程頁）；課程總覽不再寫「N 個步驟」。
- **有影片的課都用滿版播放器**（`InteractiveLessonPage`）；滿版播放器下方的上一課／下一課／下一章改成按鈕。
- **首頁「做出自己的軟體」**：播放後播放器和卡片同寬放在最上面，標題、標語與按鈕移到下面；卡片上的課程順序顯示「起步 → 零基礎 → 基礎」。
- **課程地圖**：等級卡片拿掉「Level N」字樣。
- **手機頁首**：標誌、導覽連結、切換鈕、帳號排成同一列，帳號在最右邊；320px 寬也放得下。
- **Claude 演員**：側欄左下角的帳號改成 evoleap 標誌與名稱。
- **瀏覽器演員的桌面網頁一律填滿視窗寬度**（`live/actors/browser/actor.ts` 的 `dimsIn`）：0.17.2 只在比 1280×800 瘦長的視窗（直式舞台）拉長網頁高度，橫式維持 1280×800，網頁縮放後左右兩側留灰邊，內容看起來比視窗小。現在桌面寬度的網頁寬度固定 1280（版面與 `@media` 判斷不變），高度跟著視窗比例：瘦長的視窗高度拉長，比 1280×800 扁寬的視窗高度變矮，網頁剛好和視窗一樣寬、字也跟著放大（例如橫式課程頁約從 1.07 倍放大到 1.34 倍）。代價是同一個捲動位置看得到的內容變少；已逐格檢查起步序章、第 2 課、零基礎 1.0 與宣傳影片，鏡頭、聚光燈、滑鼠指到的網頁元素都還在畫面內。手機、平板仍是固定的裝置尺寸。
- **語音腳本**（`scripts/voice.mjs`）：同一個資料夾的其他腳本已經有同一段音檔（例如共用的招呼語）時直接沿用，不再重新合成、覆蓋雲端的音檔；`scripts/mix.mjs` 合成章節音軌時也展開老師開場。

### 修正

- **瀏覽器演員的捲動位置不受網頁的平滑捲動影響**：示範網站的 `html { scroll-behavior: smooth }` 會套到演員的捲動容器，演員逐格設定的捲動位置因此落後；逐格輸出（錄影、`renderAt`）時更會停在頁首不動。演員現在連同動畫、轉場一起關掉頁面的平滑捲動，捲動位置只由時間決定。
- 共用的招呼語先前在起步四支影片各自產生、互相覆蓋，語音清單記的長度（1.84–2.12 秒）和雲端實際的音檔不一致；已統一成實際長度，並重做章節音軌。

### 測試

- 單元測試：`teacher.test.ts`（老師開場的展開）、`guestActivity.test.ts`；`net-trip`、網頁運作 0.2 的腳本測試略過開場老師的動作；即時教學腳本測試涵蓋 1.0。
- E2E：首頁展示改成檢查序章從頭播放與放大後的版面（拿掉第 0 課靜態互動的測試）；新增 `guest-activity.spec.ts`；研發基地頁面清單加上延伸課程。

## [0.17.2] - 2026-11-07

修正直式舞台上，瀏覽器演員的桌面版網頁沒有填滿視窗。

**破壞性變更：** 無。腳本格式不變；橫式畫面不變。

### 修正

- **瀏覽器演員（`live/actors/browser/actor.ts`）在直式舞台的網頁大小**：網頁原本固定用 1280×800（桌面）縮放進視窗，直式舞台的視窗是瘦長的，網頁只佔中間約四成高，上下各一大片灰色（例如 L0 第 2 課「小互動：手機版選單」）。現在桌面寬度在比 1280×800 瘦長的視窗裡，寬度維持 1280（`@media` 判斷不變），高度跟著視窗比例拉長填滿；切換寬度的過渡照樣平順。橫式維持 800 高，手機（390×780）、平板（768×1024）仍是固定的裝置尺寸。
- 研發基地「直式舞台」頁與 `live/README.md` 的逐演員觀察，註明 browser 的這一點已處理。

## [0.17.1] - 2026-11-07

「做出自己的軟體」第 2 課補齊旁白語音與章節音軌。

**破壞性變更：** 無。只改課程的語音資料，程式與腳本格式沒有變。

### 變更

- **L0 第 2 課（`l0/0.2-site.json`）旁白補齊**：原本只做了開頭 10 段，補上其餘 36 段，46 段都有語音（共約 281 秒），音檔已上傳 `shuttle-voice`。
- **L0 第 2 課章節音軌**：新增 `l0/0.2-site.mix.json`，依 4 個練習點切成 5 個章節（共約 357 秒），章節音檔已上傳；手機上不再逐句載入旁白。

### 更正

- 0.17.0 的「已知缺口」寫兒童課 0.3 還沒有語音、也還沒放上公開課程地圖，與實際不符：0.17.0 已經帶著 0.3 的語音（主腳本與兩個子腳本），也已在 `/topics/kids/0-3` 開放。

## [0.17.0] - 2026-11-07

手機直拿時所有影片自動改用直式舞台（9:16），兒童課也一樣；新增「調度」：幾位演員共用同一塊位置、輪流到前景，課程腳本兩種方向都用；研發基地頁籤重新分成課程、開發、構想；兒童課 0.3「網頁是一封信」試做。

**破壞性變更：** 無公開網址移除，腳本格式只有新增欄位。行為上的改變：
- 手機直拿（視窗 ≤600px 且直拿）時，互動課程頁、首頁嵌入播放器、一般課程頁的 LivePlayer、兒童課都改用直式舞台；網址 `?aspect=portrait|landscape` 可以指定方向。
- 序章、L0 第 0–2 課、網頁課 0.2 的演員改成疊在同一塊位置輪流到前景（原本是左右並排），橫式時間軸也因輪替預留時間變長一點。
- 舞台上的文字預設不能選取，暫停時也不行；腳本寫 `"selectable": true` 才開放（原本暫停時都能選取）。

**已知缺口：** 大人課的演員還沒有直式樣態（直式下留白多、字偏小）；平板直拿（>600px）仍是橫式舞台；兒童課 0.3 還沒有語音、也還沒放上公開的課程地圖；互動模式時腳本會干擾孩子操作（已記在研發基地待辦）。

### 新增

- **調度**（`live/blocking.ts`，有單元測試）：腳本頂層 `"blocking": { "cast": [...], "shot": "depth" }`，幾位演員共用一塊位置、輪流到前景。構圖 `depth`（縱深：後景縮小、變暗、失焦，從前景後方露出一截）、`pip`（子母畫面）、`single`（單人鏡頭）；轉場預設 `rack`（轉焦，約 0.9 秒），`"transition": "cut"` 直接切。預設由動作的演員自動到前景，步驟可寫 `foreground` 手動指定；可以只寫一個方向（`{ "portrait": { … } }`）；退場的演員排到最後，一份設定涵蓋好幾段場景。輪替和鏡頭一樣在動作開始前到位；鏡頭、聚光燈、虛擬滑鼠量位置時把調度的縮放與位移算進去。用詞對齊電影用語（blocking、cast、shot、foreground、mark、cue）。
- **手機直拿自動直式**（`site/useAutoAspect.ts`）：互動課程頁（「橫/直」切換鈕在手機上選橫式會寫成 `?aspect=landscape`）、首頁嵌入播放器（9:16）、LivePlayer（外框改 9:16，轉向時從原本的時間接著播）、兒童課 KidsPlayer（舞台尺寸依方向；轉向時重建，原本在播就接著播，在子腳本裡回到入口）。
- **兒童演員的直式版面**：`kid-web` 在直的外框裡加寬、分開時改成網頁在上、積木在下；`kid-tree` 改成網頁在上、樹在下（`kit.tallWatch` 判斷外框是不是直的，大小改變才重算）。
- **兒童課 0.3「網頁是一封信」試做** `/studio/kids-web/0-3/live`：新演員 `kid-mail`（瀏覽器、伺服器與來回的信封：打網址、寄信、寄回、畫出網頁、改字、重新整理、回答），主腳本與兩個子腳本。
- **選取文字**：步驟寫 `"selectable": true` 從那一步開始可以選取舞台上的文字（暫停時），`false` 關掉。
- **研發基地「開發 → 直式舞台」** `/studio/portrait`：直式與調度的現況、逐演員觀察、已知缺口，內含試做播放器（直式示範、調度試做、序章、第 0 課，可切換橫/直）；試做腳本 `lab/blocking-demo.json`。
- **研究文章「HyperFrames 效果清單」** `/docs/research/hyperframes`。
- **研發基地待辦**：兒童課「互動模式時腳本會干擾操作」，要設計腳本與互動的關係。

### 變更

- **課程腳本加上調度**：序章（七位演員、五段場景共用）、L0 第 0 課（claude、finder）、第 1 課（claude、finder）、第 2 課（claude、browser）、網頁課 0.2（editor、web），兩種方向都用，參與的演員都放在 `window`；序章拿掉兩個用不到的 `move`。序章的章節音軌依新時間軸重新合成並上傳（第 0、1 課的旁白間隔沒變，不用重做）。
- **其他腳本補直式位置**：Fork 示範、網頁課 0.1、L1 開場、兒童課 0.1、0.2、X 光眼鏡；兒童課的直式位置避開上方指引與下方大按鈕。
- **兒童課頁面的段落**：手機、平板也收在右上角（「給家長」旁的「☰ 段落」，按了在右上角打開）；兒童播放器沒有外部段落選單時（首頁、試做頁），窄螢幕在控制列多一顆「☰ 段落」按鈕。
- **研發基地頁籤**：一級頁籤改成總覽、待辦、課程、開發、構想、文件、工具。課程裡「做出自己的軟體」L0–L4 收成群組（預設收合，所在的那一課照樣顯示），後面接 AI 工具技巧、兒童網頁課、網頁運作知識；新的「開發」放即時教學影像、演員互動、直式舞台；構想只留課程 MCP、會員空間、資源系統、科技新知動態牆。總覽卡片也照這樣分組。
- **首頁的靜態互動展示**：只有一位演員的靜態舞台不帶調度設定（`studio/interactive/scene.ts`）。

### 測試

- 單元測試：`blocking.test.ts`（構圖、自動前景、手動指定、出場退場、方向、轉場、連續輪替不跳）、`portrait.test.ts`（依裝置方向判斷）、`scene.test.ts`（靜態舞台不帶調度）、兒童課腳本測試加上 `kid-mail`。
- E2E：手機預設直式，測右側側欄的測試改用 `?aspect=landscape`（`e2e/support.ts` 的 `landscape`、`ensureLandscape`）；新增手機直拿自動直式、寬視窗維持橫式、LivePlayer 直式、調度試做、兒童課段落在右上角、研發基地頁籤位置與群組收合的測試。

## [0.16.0] - 2026-11-06

「網頁怎麼運作」從研發基地的構想變成正式課程，序章兩課開放、不用登入就能看；「做出自己的軟體」改成只有序章不用登入，其他課都要登入；首頁卡片的標籤重新整理。

**破壞性變更：** 無公開網址移除。行為上的改變：「做出自己的軟體」的第 0 課起（`/courses/tools/0` 等）原本不用登入，現在要登入才能看。研發基地（內部頁面）的 `/studio/web-basics/0-1`、`0-2`、`0-3` 移除：0.1、0.2 改到正式課程 `/topics/web/0-1`、`/topics/web/0-2`，0.3 開發者工具改為 5.1，在 `/studio/web-basics/5-1`；腳本 `lab/web/0.1.json`、`0.2.json` 搬到 `web/0.1.json`、`web/0.2.json`，`lab/web/0.3.json` 改名為 `lab/web/5.1.json`。

**已知缺口：** 網頁怎麼運作的序章還沒有語音，只有字幕；單元 1–5 都是規劃中。沒登入的訪客在首頁看到的展示是序章，從 0:00 開始，按播放前畫面是空的。

### 新增

- **主題「網頁怎麼運作」** `/topics/web`：AI 時代的網頁基礎課，不教語法，教網頁怎麼運作與正確的名詞。主題頁有課程說明與課程地圖（序章與 5 個單元，共 25 課），序章 0.1「輸入網址之後發生的事」、0.2「HTML、CSS、JavaScript 的分工」可以上（`/topics/web/0-1`、`/topics/web/0-2`），其他課標「規劃中」。登入後免費：序章不用登入，之後開放的課要登入。課程資料在 `content/webCourse.ts`。
- **首頁「網頁怎麼運作」卡片**：主色標籤「AI 寫程式，我還需要知道什麼？」、一段說明與「學完你會」三點，以及「開始第一課」「課程地圖」。
- **全部課程頁**：新增「網頁怎麼運作」一區，標「登入後免費」與已開放的課數。
- **SEO**：主題頁與兩堂課的標題、描述、結構化資料，並加進 sitemap。
- **課程總覽的存取標籤**：「做出自己的軟體」沒登入時，課程內容清單在右側標「免費預覽」（序章）或「登入後學習」。

### 變更

- **「做出自己的軟體」只有序章不用登入**：L0 改為登入後免費，第 0 課起都要登入；課程頁的登入說明改為「序章可以直接預覽，其他課登入後就能觀看」。
- **首頁「做出自己的軟體」**：「開始第一課」不論有沒有登入都連到序章；展示播放器沒登入時播序章，登入後播有互動的第 0 課（確認登入狀態後才放播放器）。
- **課程總覽的「開始學習」**：沒登入時先連到不用登入就能看的課。
- **首頁卡片的標籤**：不再標「開放中」；規劃中的主題在標題右邊標小樹苗「規劃中」（和兒童課課程地圖一樣）。
- **課程地圖的狀態標籤**（網頁課與兒童課）：確認登入狀態前先不標已開放的課，已登入的人不會閃過「登入後學習」。
- **研發基地「網頁運作知識」**：課程說明改寫成「語法交給 AI，看懂原理才能跟 AI 說清楚」；「打開開發者工具」移到單元 5（5.1，仍是試做）；定位改為獨立主題、登入後免費，規模改為 25 課，刪除已決定的「放在哪個主題」「收費方式」。

### 測試

- E2E 新增 `loginAsNewStudent`，開第 0 課起的測試先登入；新增網頁怎麼運作的首頁卡片、主題頁與序章不用登入的測試，以及總覽頁存取標籤與「開始學習」連到序章的檢查。

## [0.15.0] - 2026-11-06

主題「給孩子的網頁程式」改為開放中：開放第二課「網頁是一棵樹」（登入後學習），課程頁改成整個視窗都是播放器，大綱改成「教概念與正確的名詞，AI 放到單元 4」；研發基地新增大人的「網頁運作知識」構想與序章三課試做。

**破壞性變更：** 無。網址都沒有移除；研發基地原本的 0.2「戴上 X 光眼鏡」試做（`/studio/kids-web/0-2/live`）改放「網頁是一棵樹」，X 光眼鏡移到 `/studio/kids-web/xray`（內部頁面），腳本改名為 `kids/xray.json`、`kids/xray-edit.json`。

**已知缺口：** 0.1、0.2 都還沒找孩子試上；首頁的預覽仍用兒童版播放器（大人版播放器還不支援子腳本，已記在研發基地的待擴充清單）；X 光眼鏡草稿沒有語音、仍寫著 HTML 標籤名稱；網頁運作知識的試做還沒有語音。舞台與腳本引擎沒有改。

### 新增

- **兒童課 0.2「網頁是一棵樹」** `/topics/kids/0-2`：瀏覽器先把積木排成一棵左右展開的樹，小畫家照著樹一個一個節點畫出網頁，分出「同一層」與「下一層（裡面）」；孩子拖動樹上的節點，看網頁照新的樹重畫，完成三個任務。附正式語音。
- **演員 `kid-tree`**：可愛版的樹狀圖與同步畫出的網頁。動作 `grow`、`draw`（可分段）、`put`（搬節點）、`inspect`、`check`；樹枝依繪製順序長出，節點先長在樹上、網頁的那一塊再彈出來；搬動後節點與網頁都會滑到新位置。
- **兒童版播放器拖曳**：子腳本寫 `interact.drag`，依演員狀態算出可以拖的東西與放的位置（`kids/drag.ts`）；拖的時候整個節點跟著指標走，最近的位置顯示「放這裡」的空位，完成任務時念對應的話。
- **網頁運作知識（研發基地，大人版構想）** `/studio/web-basics`：不教語法、教網頁怎麼運作與正確的名詞，序章與 5 個單元約 22 課（暫定）。序章三課有試做：
  - 0.1「輸入網址之後發生的事」：新演員 `net-trip`，瀏覽器、DNS、伺服器之間用信件演出查 IP、請求、回應與畫出畫面，也能演 404、查無網域與伺服器關機。
  - 0.2「HTML、CSS、JavaScript 的分工」：同一個網頁的三個版本（`l0/site/web-html`、`web-css`、`web-js`）。
  - 0.3「打開開發者工具」：新演員 `devtools`，Elements（選取工具、展開收合、樣式）、Console、Network（重新整理時逐筆出現的請求與細節）。
- **研發用時間軸**：試做頁的播放器下方可以拉到任何時間點，原本在播放就繼續播。

### 變更

- **主題「給孩子的網頁程式」改為開放中**：首頁卡片標「開放中」並改成實線外框，「你會做出」移到卡片下方橫跨整張卡片、三項編號排成一列；課程地圖頁同樣標「開放中」；SEO 描述改為「課程陸續開放中」。
- **課程地圖的狀態標籤**：登入前是「免費預覽」「登入後學習」，登入後已開放的課顯示「開始學習」，其他是「規劃中」；不用箭頭。
- **兒童課的課程頁改成整個視窗都是播放器**（參考一般版的互動課程頁）：沒有網站標頭與頁尾，舞台撐滿；「← 課程地圖」浮在左上角，「給家長」與「☰ 段落」浮在右上角（段落一開始收起，按了才打開），題目、字幕與控制列都浮在舞台上，按鈕放大給孩子用。
- **兒童課大綱**：整門課改成教運作概念、正確的名詞與把目標說清楚，不教語法；保留單元「HTML：用積木蓋網頁」「CSS：幫網頁換衣服」「JavaScript：讓網頁動起來」，單元 4 改成「請 AI 幫忙做」，每課列出要學會的名詞，共 23 課。
- **兒童課 0.1 改用中文名稱**：積木與說明不再出現 HTML 標籤名稱，改用「標題、圖片、文字、按鈕」與圖示；語音一併重新產生。
- **兒童版播放器**：字幕依標點切成小句，一次最多約 14 個字；說明框外框位置改成直接計算；拖曳開始後不再出現提示，拖曳題的提示改為「按住拉動這裡」；iPhone 等不能把元素放到全螢幕的瀏覽器改用蓋滿視窗的頁內全螢幕。
- **兒童版語音工具**：`scripts/voice.mjs` 也收錄子腳本拖曳完成時念的話與互動題目。
- **研發基地兒童網頁課**：定位、設計原則、元件與待決定事項依新方向改寫，大綱頁顯示每課的名詞；待擴充清單更新拖曳現況，並新增「大人版播放器也要支援子腳本」。

### 修正

- **演員動作不能和舞台撞名**：`kid-tree` 的搬動動作原本叫 `move`，被舞台當成自己的 `move` 而報「演員表裡沒有 img」，改名為 `put`，並加上檢查所有演員動作不和舞台撞名的測試。
- **兒童課 0.2 最後一個節點的網頁先畫出來**：網頁那一塊改依節點長出的時間排，一律比樹晚一點出現。

## [0.14.1] - 2026-11-06

修正 0.14.0 部署前 e2e 測試沒過，網站程式沒有變動。

**破壞性變更：** 無。

### 修正

- **首頁的 e2e 測試**：首頁多了兒童主題的卡片，也有「開始第一課」「課程地圖」，原本在整頁找這兩個連結的測試會找到兩個而失敗（0.14.0 因此沒有部署）。改成限定在「做出自己的軟體」的卡片裡找，並檢查兒童卡片的兩個連結分別連到 `/topics/kids/0-1` 與 `/topics/kids#map`。

## [0.14.0] - 2026-11-06

新增主題「給孩子的網頁程式」：首頁卡片附課程預覽、公開的課程地圖 `/topics/kids` 與第一課 `/topics/kids/0-1`，用兒童版播放器與正式語音上課；L1 改為登入後才能觀看，研發基地的文件改為獨立標籤。

**破壞性變更：** 無。網址都沒有移除；研發基地的 `/studio#docs` 錨點不再有作用（改為 `/studio/docs`，內部頁面）。

**已知缺口：** 兒童課只有 0.1 可以上，其他課規劃中；0.1 還沒找孩子試上，全課約 3–4 分鐘，比 5–8 分鐘的目標短；手機上積木與點擊區偏小；念到一半暫停再播放，那一句不會接著念。舞台與腳本引擎沒有改，答錯再試、子腳本、說明框都做在兒童版播放器裡（研發基地 `/studio/kids-web/0-1/live` 列出需要擴充的地方）。

### 新增

- **主題「給孩子的網頁程式」**：給 9 歲左右的孩子，用積木認識 HTML、CSS、JavaScript，不用打程式碼。
  - 首頁在「更多主題課程」上方單獨一張卡片：左欄是步驟、可以點著跳段的「課程環節」（標示可互動的環節）、你會做出，以及「開始第一課」「課程地圖」按鈕；右欄是 0.1 的課程預覽，捲到附近才載入。
  - 課程地圖 `/topics/kids`：依單元列出每一課與「學會」，0.1 標「免費預覽」，其他標「規劃中」；之後開放的課要登入（標「登入後可上」）。課程大綱在 `content/kidsCourse.ts`，研發基地的大綱頁共用同一份。
  - 第一課「翻到網頁的背面」`/topics/kids/0-1`：全頁互動播放器，下方附給家長的說明。兩頁都有 SEO 資料並列入 sitemap。
- **兒童版播放器** `web/src/kids/KidsPlayer.tsx`：大按鈕、整句大字幕、固定高度的上方指引、段落泡泡；題目一定要回答，選項是疊在網頁和積木上的大按鈕，答錯會搖一搖再問一次；停太久出現提示（題目不指向答案）；說明框（步驟的 `guide`）畫在舞台外面、字級固定並自動找位置；主腳本的 checkpoint 寫 `sub` 可以進入子腳本自由互動（`interact.spots`、`until`、`done`），進出有轉場，集到的星星顯示在上方。另有給首頁用的小按鈕版（`size="compact"`、`freeJump`）與全頁版（`layout="page"`）。
- **演員 `kid-web`**：卡通網頁與積木的翻面、亮起對應的積木（可帶虛擬滑鼠示範點擊）、回答對錯。
- **兒童版語音**：`scripts/voice.mjs` 新增兒童版設定（對 9 歲孩子說話、活潑一點），`kids/` 底下的腳本自動套用，也會收錄互動裡的回應、題目與互動指引；0.1 共 35 段語音，播放器用實際長度排時間並播放音檔，沒有語音的句子才用瀏覽器語音。
- **研發基地兒童網頁課**：大綱 `/studio/kids-web`、0.1 的 React 試做與 live 試做（列出需要擴充舞台與腳本引擎的地方）。

### 變更

- **首頁**：「接下來的主題」改名為「更多主題課程」，規劃中主題的卡片改由同一個元件產生，內容不變。
- **登入擋板改為通用元件**：「登入後免費」的課程與兒童課第二課以後共用，顯示的文字與行為不變。
- **研發基地總覽列出各課狀態**：各等級的「現況」預設收合，只顯示一句話摘要，展開後看細項，「下一步」也預設收合，只顯示項數；L0、L1、生活小工具、L2 另外列出每一課的製作狀態與腳本完成數；原本獨立的「L3 進度明細」併進 L3 的現況。
- **登入檢查失敗的處理**：啟動時的登入檢查失敗（API 或網路錯誤）時，「登入後免費」的課程顯示重新整理，不會要已登入的會員再登入一次。
- **課程的待決定移到研發基地總覽**：L0、L1、生活小工具、L2、L4 課程頁拿掉「待決定」區塊，改放在總覽各等級的卡片裡，預設收合；「待決定（跨等級摘要）」的內容併入各等級後移除。構想頁的待決定不變。
- **研發基地的「文件」改為獨立標籤** `/studio/docs`：標籤從總覽的錨點 `/studio#docs` 改連到這一頁（舊錨點不轉址），文件清單從總覽移過來。文章頁改用研發基地的版面與配色，第二排標籤列出每一份文件；文章網址維持 `/docs/*`。「工具」頁拿掉只有連結的「即時教學畫面」與舊版「宣傳影片錄製工具」卡片，兩者的說明都在「文件」裡。
- **研發基地的研究連結集中到「文件」**：總覽、L0–L2 與進階課程頁拿掉「參考研究」區塊，這些文章都在「文件」頁的清單裡。
- **Claude Code 工作術的影片收合後保留位置**：第一次展開才載入播放器，之後只切換顯示與隱藏；收合影片列或整組情境時會暫停，再展開停在原來的位置，按播放接著看。
- **付費模式定為訂閱制**：法律頁的條文維持不變，收費頁與後端之後要改成訂閱，對齊前不開放付款；研發基地待辦同步更新。
- **L2 定為訂閱專屬**：課程存取新增 `subscription`，L2「Vibe Coding 入門」從尚未決定改為「訂閱專屬」，課程地圖與全部課程頁顯示這個標籤；研發基地的文案與待辦同步更新。訂閱功能還沒有實作，L2 也還沒有課程內容，目前只有標示。服務條款的「部分進階課程」改為「部分課程」。
- **L1 改為登入後才能觀看**：「登入後免費」的課程（目前只有 L1「AI 工具入門」），未登入打開單課頁時只看到課名與登入按鈕，登入後回到同一課；課程總覽仍然公開。限制只在畫面上，課程資料仍在公開的 bundle 裡。服務條款與隱私權政策同步說明哪些課程要登入。
- **首頁「課程地圖」按鈕**：直接連到主題頁的地圖段落（`/topics/software#map`），和頁尾、登入頁的同名連結一致。

## [0.13.0] - 2026-11-05

新增全部課程頁、Claude Code 工作術主題與退款政策；隱私權政策與服務條款加入 Paddle 與訂閱制條文。

**破壞性變更：** 無。

**已知缺口：** 法律頁描述的訂閱制尚未實作，收費頁與 Paddle 後端不在這個版本內，對齊前不開放付款（見 `/studio/todo`）。L1 的「登入後免費」目前只是標籤，沒登入仍可打開課程頁。

### 新增

- **全部課程** `/courses`：依主題列出每一門課，標示存取方式與「已開放 N 課」或「規劃中」，有 SEO 資料與結構化資料。這個網址原本回 404。
- **主題「Claude Code 工作術」** `/topics/claude-code`：列出 7 個使用情境與會用到的功能，不分等級；「拿不定主意，想同時試好幾版」可以展開看 Fork 示範影片（`content/live/claude-code/fork.json`），第一次展開才載入播放器。首頁規劃中主題多一張卡片，主題資料新增 `icon` 與 `scenarios`，`outcomes` 改為選填。
- **退款政策** `/refund`：取消方式、付款日起 14 天內可申請全額退款的條件，以及由 Paddle 處理訂單與退款。頁尾加上連結。
- **研發基地「待辦」頁籤** `/studio/todo`：列出還沒決定或還沒處理的事，包括付費模式、L2 的存取方式、條款與程式不一致等。

### 變更

- **隱私權政策與服務條款**：加入 Paddle 與付費訂閱的條文（交易主體、自動續訂、取消、扣款失敗、價格調整、訂閱紀錄的保存），拿掉「課程都是免費」與「目前沒有付費功能」的說法，最後更新日期改為 2026-11-05。
- **課程存取**：L1「AI 工具入門」從免費改為登入後免費，L2「Vibe Coding 入門」從登入後免費改為尚未決定（不顯示價格標籤）；研發基地的文案同步更新。
- **導覽**：頁首移除「課程地圖」，新增「全部課程」；首頁按鈕「看全部課程」改為「課程地圖」，連到的頁面不變。頁尾的課程地圖連結保留。

### 文件

- README 補上 `/courses`、`/refund` 與先前漏列的 `/topics/*`。

## [0.12.0] - 2026-11-05

### 新增

- **演員互動構想** `/studio/actor-interaction`：記錄在互動階段讓學員真的點演員畫面的想法，包含靜態互動與互動時的播放時間線安排；腳本與互動的架構之後再設計。
- **靜態展示的互動層**：演員用 `hotspots(state)` 宣告目前可以點什麼，靜態展示量出位置後疊上真實按鈕，可以直接點演員畫面、在畫面上打字。沒有改腳本格式，互動課程也還沒接上。
- **演員的區塊顯示控制**：演員用 `parts` 宣告可關掉的區塊，腳本用演員表的 `parts` 或舞台動作 `{ "parts": "代號", "set": { … } }` 控制，名稱打錯時載入就報錯。
- **演員展示頁** `/studio/actor-interaction/showcase`（在構想「演員互動」底下）：動態展示在播放器裡照示範腳本（`content/live/lab/actors/`）播放；靜態展示只有舞台，按操作按鈕或輸入 JSON 才演出動作，可復原與重設。兩種都能勾選區塊並產生可貼進腳本的設定。
- **`claude-desktop` 多個 session**：新增 `newSession`、`session`、`menu`、`fork`、`state` 動作與 `"in"` 背景欄位，側欄有狀態燈、⋯ 選單與巢狀 session。
- **宣傳影片 `promo/multi-session.json`**：示範用不同 session 同時處理同一個專案的不同工作，包含 Fork。舞台版放在構想頁「AI 工具技巧」（`/studio/ai-tips`）。
- 研發基地新增兩個跨等級構想頁：
  - 「資源與角色系統」（`/studio/resources`）：用小葉片開啟部分課程、上完課獲得進化膠囊；生命之鹿所到之處掉落小葉片，購買課程也贈送；學員可培養自己的物種，用膠囊進化；花小葉片開啟的「軟體新功能開箱」課程。
  - 「科技新知動態牆」（`/studio/news-feed`）：類似社群網站的動態牆，每則新知可用舞台系統演繹。

### 變更

- **研發基地**：「課程研發」改名為「研發基地」，網址 `/proposal` 改為 `/studio`（舊網址不轉址）。
- **研發基地限管理員**：`/studio`、`/materials`、`/docs` 由 Go server 檢查權限（條件與管理後台相同），未登入導向登入頁，一般會員回 404。內部內容拆成獨立 chunk（`assets/internal/`），同樣限管理員下載；公開頁面誤引用內部模組時 build 會失敗。dev server 用同樣的條件檢查（可用 `DEV_OPEN_STUDIO=1` 略過），錄影帶本機 token 通過。
- **AI Agent 課程頁**：拿掉「閱讀課程目標」與「課程文件」區塊，這些文件現在只有管理員能看。頁尾的研發基地入口只顯示給管理員。
- **移除構想頁「互動場景：L0 對 Claude 下指令」**（`/studio/interactive/l0-claude`）：腳本保留，「把演員推到主畫面」還在使用。
- **靜態演員試做** `/studio/actor-interaction/static`（在構想「演員互動」底下）：播到互動點影片停止，靜態時有自己的舞台（不縮放、沒有鏡頭，只有這位演員），依舞台大小調整單位並收合區塊；互動點用 `stage.zone` 傳入互動區，不在互動區且演員宣告可收合的區塊（`claude-desktop` 的左側欄）在舞台窄時收合。學員直接操作演員，詢問框只用在沒有演員可以操作的互動點。
- **「互動教學場景」與「把演員推到主畫面」移到構想「演員互動」底下**：網址 `/studio/interactive` 改為 `/studio/actor-interaction/scene`，`/studio/interactive/l0-claude-stage` 改為 `/studio/actor-interaction/push`（舊網址不轉址）。
- **首頁標題**：改為「善用 AI，把時間用在真正想做的事」。
- **首頁展示改為靜態互動**：主打卡片的播放器改用第 0 課的互動版，一開始停在第一個互動點前 15 秒，按播放後很快就輪到學員，演員畫在舞台外（跟著播放器大小重新排版），直接在演員身上回答後接著演；控制列和課程頁一樣是浮動膠囊。一開始不放大，開始播放才在頁面內往左下放大（之後靜態互動與播放都一樣大），左欄變窄、只留主題名稱、標語與按鈕；按「縮小播放器」會往右上角縮回並暫停，再開始播放又放大。這個播放器不記進度、不提供全螢幕。
- **主題「做出自己的軟體」的說明**：首頁卡片、課程地圖頁與搜尋描述加入「線上互動課程，學習透過對話，打造真的能上線的軟體」。
- **「互動」標籤**：課程總覽的圖示從程式碼符號改為游標點擊，互動課程頁側欄的「互動」標籤與分頁也用同一個圖示。
- **暗色改為全站共用**：每一頁的頁首都有亮色／暗色切換鈕，都讀同一個 `localStorage`（`site:theme`）設定，換頁不再閃回亮色。`SiteLayout` 在 `<html>` 設 `data-site-theme`，讓整頁底色與捲軸跟著主題；離開學員頁（例如 `/proposal`）時拿掉。`SiteLayout` 移除 `themeToggle` prop。
- **AI Agent 課程名稱**：完整課名改為「打造你的第一個 AI Agent 整合應用」，頁面上方的標籤從「VIBE CODING 實戰」改為「AI Agent 實戰」（課程研發頁、課程目標頁與課程編排資料一併更新）。

### 修正

- 課程總覽與課程地圖的插圖底色、時間軸改和 `--site-surface` 混色（原本寫死 `#ffffff`），暗色下不會變成一片白。
- 播放器封面改成黑底配葉綠與暖棕的光暈；登入頁、使用者選單、課程地圖卡片的陰影改成中性色，不再帶舊的青綠色調。
- 使用者選單移除用不到、且是舊配色的 `var()` 後備色。

## [0.11.0] - 2026-11-04

網站品牌改為 evoleap：鹿角標誌、葉綠配色、網站名稱統一成 evoleap（Google OAuth 品牌驗證要求首頁名稱與應用程式名稱一致）。另加首頁暗色試做與課程研發的「AI 工具技巧」構想頁。

**破壞性變更：** 無公開 API 變動。`SITE_NAME` 從「Vibe Coding 實戰」改為 `evoleap`，頁面標題、頁尾、`og:site_name` 與結構化資料的網站名稱隨之改變。

### 變更

- **evoleap 品牌標誌**：符號是兩支在底部交叉的鹿角（鹿角每年重新長、越長越大是 evolve，鹿以跳躍出名是 leap），後面那支稍微壓窄、抬高、轉一點角度，做出繞中心軸旋轉的立體感；交疊處用 mask 挖出透明的縫。單色墨綠黑 `#10231f`，深色底用 `#e9f5f2`；favicon 線條加粗，並跟著瀏覽器深色模式換色。字標為 Sora SemiBold 轉成的路徑。頁首換成新標誌（副標保留，手機版隱藏），favicon、`apple-touch-icon.png` 一併更新。
- **網站名稱改為 evoleap**：`SITE_NAME`、`index.html` 的 `<title>`（「evoleap：從零開始的 AI 課程地圖」）、宣傳片腳本的小標與旁白。分享圖 `og-default.png` 拿掉「Vibe Coding 實戰」，改以副標當大標題，並換成葉綠色調。AI Agent 課程的完整課名暫時保留。
- **全站配色改為葉綠**：中性的紙白底（`#f7f6f1`）、近黑文字，主色是葉綠，點綴是暖棕（`--site-highlight` `#9a6238`）。綠色分三種用法：`--site-accent`（`#7ab929`，不放字的強調線、外框、插圖）、新增的 `--site-accent-solid`（`#4a8217`，按鈕與標籤等有字的綠底，配白字）、`--site-accent-strong`（`#447a14`，當文字色的綠）。原本拿主色當文字色的地方改用 `--site-accent-strong`；hero 光暈從 20–22% 降到 6%；原本寫死藍紫漸層的標籤改用主色；課程地圖的等級圓圈每升一級深一點；課程地圖插圖（`LevelArt`）、播放器封面、登入頁與使用者選單的顏色一併更新。課程研發用的 `/proposal` 與課程內的示範畫面不受影響。

### 新增

- **首頁暗色試做**：首頁頁首加亮色／暗色切換鈕，選擇存在 `localStorage`（`site:theme`）。暗色是近純黑底配亮葉綠（`.site.dark` 的 token），標誌換成深色底版本。其他頁面暫時一律亮色。
- `web/public/brand/`：淺色底與深色底用的標誌和符號（SVG＋PNG）；`apple-touch-icon.png`。
- 課程研發的「AI 工具技巧」構想頁（`/proposal/ai-tips`）：換裝置接著做、分岔試多種想法等技巧，以及暫不開成首頁主題的評估。

## [0.10.0] - 2026-11-04

正式站啟用會員登入與管理後台：連接獨立的 `evoleap` 資料庫，加上帳號佔用防護、限流與 Postgres 測試。部署後才會生效。

**破壞性變更：** 無公開 API 變動。行為變更：密碼帳號第一次用 Google 登入後，原本的密碼會失效；登入 cookie 改名，已登入的人要重新登入（正式站先前沒有啟用登入，不受影響）。

### 變更

- **綁定 Google 時一律清掉舊密碼，並讓綁定前的登入 cookie 失效**（原本只有管理員白名單的 Email 會清）。密碼註冊不驗證 Email 所有權，這樣才能擋掉先用別人的 Email 註冊、等本人綁定後繼續登入的帳號佔用。`users` 新增 `sessions_valid_after` 欄位。
- 登入 cookie 改名為 `evoleap_session`。
- 隱私權政策與服務條款填入營運者與聯絡信箱；服務條款移除管轄法院的約定，保留準據法；改為說明所有課程免費、不需登入也能觀看，登入後記錄播放進度。
- Postgres 每個行程最多 3 條連線（與其他服務共用小型 Cloud SQL 實例）。

### 新增

- **部署啟用登入**：`deploy-cloudrun.yml` 連接 Cloud SQL，並引用 `EVOLEAP_DATABASE_URL`、`EVOLEAP_JWT_SECRET`、`EVOLEAP_GOOGLE_OAUTH_CLIENT_ID`、`EVOLEAP_ADMIN_BOOTSTRAP_EMAIL`。實例上的 `shuttle` 資料庫是 tripace 的正式資料，這裡用 `evoleap`／`evoleap_app`。
- `scripts/set-google-oauth-client-id.sh`：把 Google OAuth 用戶端 ID 寫入 Secret Manager 並開放 Cloud Run 讀取。
- 正式環境的登入與註冊限流：每個來源 IP 每分鐘 30 次，同一個 Email 每分鐘 10 次登入，超過回 429。限流狀態存在各實例的記憶體裡。
- CI 的 Go API 測試多跑一次 Postgres（`TEST_DATABASE_URL`）；Google 登入流程的 handler 測試。

### 修正

- 管理後台的內容貼齊視窗左邊，改為和頁首相同的置中容器。
- Google 回傳未驗證的 Email 時回 500，改為 403 並說明原因。
- 同時送出 Google 登入造成唯一索引衝突時回 500，改為重試。
- Email 超過 254 字、名稱含 NUL 或 Google 名稱過長，在 Postgres 上回 500；改為 400 或截斷。

### 已知限制與部署前後要做

- 第一次部署才會實際驗證正式資料庫的連線與建表；限流取得的來源 IP 也要在 Cloud Run 上確認。
- 正式站是全新的資料庫，管理員要先用 Google 登入一次才有帳號。
- OAuth 用戶端的 JavaScript 來源要有 `https://evoleap.io`，同意畫面要發布。
- 部署成功後移除部署帳號上舊 repo `tim72117/shuttle` 的授權。
- `shuttle.tools` 尚未 301 轉址；`og-default.png` 仍是舊網域。

## [0.9.1] - 2026-11-04

網站網域從 `shuttle.tools` 改為 `evoleap.io`；GitHub repo 改名為 `tim72117/evoleap`。

### 變更

- **網域改為 `evoleap.io`**：`SITE_ORIGIN`（canonical、og:url、sitemap、robots 的 Sitemap）、頁面描述、隱私權政策與服務條款的網站名稱、`e2e/support.ts` 的 `ORIGIN`、og 圖的 HTML 範本、宣傳片結尾卡與旁白、README。Cloud Run `shuttle-server` 新增 `evoleap.io` 的 domain mapping；`shuttle.tools` 的對應保留，兩個網域暫時都指向同一個服務（尚未加 301 轉址）。
- **repo 改名為 `tim72117/evoleap`**：Go module 路徑改為 `github.com/tim72117/evoleap`；GCP 的 provider `github-provider-vibing` 改為只允許新 repo，部署帳號新增新 repo 的 `workloadIdentityUser` 綁定。Cloud Run 服務、映像與 `SHUTTLE_` 機密前綴的名稱不變。

### 修正

- `e2e/seo.spec.ts` 的 `og:image` 與 robots.txt 檢查還寫死舊網域，導致 Test 失敗；改用 `ORIGIN`。

### 已知限制與部署前後要做

- 這個版本是改名後第一次部署，會同時驗證新的 GCP 授權；成功後要移除部署帳號上舊 repo `tim72117/shuttle` 的綁定。
- `public/og-default.png` 仍是舊圖（寫著 shuttle.tools），尚未重新輸出，社群分享預覽會顯示舊網域。
- Google 登入：OAuth 用戶端的「已授權的 JavaScript 來源」要加上 `https://evoleap.io`。
- Cookie 依網域，在舊網域登入的會員換到新網域要重新登入（帳號與進度不受影響）。
- 舊網域尚未轉址到新網域，搜尋引擎可能視為重複內容；Search Console 要另外加新網域。
- 宣傳片結尾旁白文字已改，錄製前要重跑 `npm run voice`。
- Google Ads 最終網址（活動目前暫停）尚未更換。

## [0.9.0] - 2026-11-04

第 2 課改成互動版、新增宣傳影片框架與擬真筆電演員、舞台支援直式（9:16）與手機底部抽屜側欄。

### 新增

- **第 2 課互動版**（`studio/interactive/l0-0.2.ts`，登記在 `INTERACTIVE_LESSONS`）：「響應式設計」互動點，學員選手機／平板／桌面，瀏覽器演員依裝置寬度重新排版並說明，選項最後還原成桌面寬度。
- **宣傳影片框架**：`/materials/promo`（`PromoPage`，內部頁、noindex）播放 `content/live/promo/` 的腳本，提供 `window.__promo.renderAt(ms)` 逐格掛鉤；`npm run record:live -- promo/xxx.json [--aspect portrait] [--from/--to 毫秒]` 逐格截圖，ffmpeg 合成 1080p mp4（有旁白語音時混入音軌）與 `.srt`。附 `0.promo-intro.json`（約 50 秒骨架）與 `portrait-demo.json`。
- **`macbook` 演員**（`live/actors/macbook/`）：純 CSS 3D 的擬真筆電，動作 `open`／`close`／`wake`／`sleep`／`type`／`tilt`，目標 `screen`／`keyboard`／`trackpad`／`lid`／`window`／`key:x`；示範腳本 `content/live/lab/macbook-demo.json`。
- **直式舞台（原型）**：`createStage(root, { aspect: 'portrait' })` 為 1080×1920；`place` 與 `move.to` 可寫成 `{ landscape, portrait }`，語意名稱（left／right／center／window／full）在直式自動換算（`live/place.ts`）；鏡頭安全線依方向決定（橫式 68%、直式 84%）；橫式輸出與原本逐像素相同。`live/README.md` 新增「直式舞台(原型)」與逐演員觀察表。
- **直式互動課程頁**：任何互動課程加 `?aspect=portrait`（`studio/interactive/portrait.ts`）。視窗 ≤820px 時側欄變成底部抽屜（收合把手、展開 55dvh；播到互動點自動展開並只顯示提問，回答後收合）；工具列新增「橫/直」切換鈕。序章 `0.intro.json` 補了直式位置。
- 手機版播放條放在畫面最底部（`InteractiveScenePage.module.css`）。

### 變更

- 首頁預覽、課程頁的測試與文件配合第 2 課互動版調整（`e2e/live-lesson.spec.ts` 改測章節按鈕，`e2e/auth.spec.ts` 的 next 登入測試改用 `/courses/ai-tools/3-3`）。
- `ActorPush` 新增 `aspect`、`inDrawer`。

### 已知限制

- 直式只有序章有專屬位置；第 0、1、2 課沿用橫式位置，版面不佳（0.0 的 claude 視窗幾乎空白）。各演員在直式槽的問題記在 `live/README.md` 觀察表，演員層級的直式樣態尚未做。
- 手機直式時演員縮到約 0.36 倍，字偏小。
- 直式互動頁的 e2e（`portrait-drawer.spec.ts`）已寫但發版前尚未執行；也未跑完整 build 與全部 e2e。
- 第 2 課只有前 10 句旁白有語音（共 46 句），尚無章節音軌。
- 宣傳影片腳本為骨架，長度與用的示範網站（v3 顯示 NT$ 價格）待定。

## [0.8.0] - 2026-11-04

序章改成互動課程並有完整旁白、課程研發頁直接播放各課的即時教學畫面（移除內部預覽頁）、新增管理後台。

### 新增

- **管理後台** `/admin`（noindex）與唯讀 API `/api/admin/*`（`me`、`overview`、`users`、`users/{id}/progress`）：會員列表、各課學習人數／看完人數／平均進度。管理員 = 一般會員 + Email 在環境變數 `ADMIN_BOOTSTRAP_EMAIL` 的白名單內（沿用 tripace），而且必須用 Google 登入（Email 經驗證）。未設定白名單時沒有任何人是管理員。
- **序章互動版**（`/courses/tools/intro`）：兩份腳本合併成 `l0/0.intro.json`，三個「選一選、想一想」的互動點（`studio/interactive/l0-intro.ts`），每個都有「先看示範」。序章 43 句旁白全部產生語音（約 263 秒）並合成章節音軌（`0.intro.mix.json`）。
- **課程研發頁直接播放即時教學畫面**（`LiveVideoPreview`）：各課「影片切分」的影片、序章步驟 1 的試做畫面都有播放器（有旁白語音，不記播放進度）；`drafts` 新增選用的 `step`，試做畫面放在對應步驟底下。`LivePlayer` 新增 `saveProgress`。
- `npm run dev:tailscale`：只綁在這台的 Tailscale IP，讓手機連開發環境；`vite.config.ts` 新增 `DEV_HOST`、`allowedHosts: ['.ts.net']`。

### 變更

- **移除內部預覽頁** `/proposal/visuals/preview`（及 `window.__livePreview` 逐時間點截圖的做法）：播放已搬到課程研發頁。相關連結、導覽、SEO 與 e2e 登記一併移除，`live/README.md` 2.6 改寫。
- **首頁主打課程不含序章**：序章有了即時教學畫面後，主打仍是第 0 課。
- **Google 登入綁定既有帳號**：只對管理員白名單的 Email 清掉既有密碼（可能是別人搶先密碼註冊的），一般會員不清；Email 已綁另一個 Google 帳號時不覆蓋，回 409（`ErrGoogleConflict`）。`UpsertGoogleUser` 新增 `clearPassword` 參數。
- **`mix.mjs` 量測音檔長度改為解碼後數樣本**：舊方法（ffmpeg 進度列的 time=）每個音檔平均少算約 5 毫秒，長章節會累積成幾百毫秒。序章用新方法；已發布的 0.0、0.1 章節音軌用舊方法做的，章節尾端最多晚約 60 毫秒，尚未重做。

### 修正

- 後台「平均進度」把不知道總長（durationMs 為 0）的紀錄算進分母，會低估。
- `e2e/support.ts` 的內部頁前綴漏了 `/admin`。

### 已知限制

- 管理權限依附在 30 天的無狀態登入 cookie：搶註冊者在管理員綁定 Google 之前拿到的 cookie 不會失效，綁定後仍會通過管理員檢查。部署後台前，先確認白名單的 Email 已經自己註冊並用 Google 登入過（見 README「管理後台」）。

## [0.7.0] - 2026-11-03

旁白改用「章節音軌」播放:把連續的旁白合成一個音檔,手機上整章只用一個 `<audio>`,不再每句換一次音檔。

### 新增

- **章節音軌**（`web/scripts/mix.mjs`、`npm run mix`）：用 Playwright 在 Chrome 裡跑舞台排時間，取得每段旁白的開始時間與練習點，以練習點切章節，用 ffmpeg 依時間把旁白接成一個 mp3（間隔補靜音）；`--publish` 上傳到 `gs://shuttle-voice/mix/` 並寫出 `<名稱>.mix.json`。L0 第 0、1 課已合成並上傳。
- **旁白計畫**（`web/src/live/mixPlan.ts`）：`planNarration`、`narrationClips`、`rangeAt`。把目前時間軸的旁白對到章節音軌，連續的旁白併成一段範圍；互動分支新寫的旁白（沒有語音）只有字幕，回到主線的旁白接著用章節音軌。章節音軌對不上（旁白文字、語音檔或間隔改了）時自動退回逐句播放。
- `scripts.ts` 新增 `loadMix`，`ScriptVoice` 新增 `files`；`Clip` 新增選用的 `from`（音檔裡的起點）。

### 變更

- `LivePlayer`、`InteractiveScenePage` 改用 `narrationClips` 組旁白，沒有章節音軌的課程行為不變。

### 修正

- 先前 0.6.1、0.6.2 修的是手機上旁白斷斷續續（音檔當主時鐘、預載預設關閉）；這版讓整章只換一次音檔，從根本上減少換檔造成的卡頓。實機（iOS）效果仍待實測。

## [0.6.2] - 2026-11-03

修正 0.6.1 部署失敗。

### 修正

- **旁白音檔預載預設關閉**（`web/src/live/narration.ts`）：0.6.1 的 Blob 預載會 `fetch` 存放音檔的 GCS bucket，而 bucket 沒有設 CORS，每段音檔都被瀏覽器擋下並在主控台報錯，導致 CI 的「開啟無錯誤」與課程頁 e2e 失敗、部署中止（線上使用者也會看到這些錯誤與多餘的請求）。現在需在 bucket 設好 CORS 後，以建置變數 `VITE_VOICE_BLOB=1` 開啟（見 `web/.env.example`）；關閉時仍直接用網址播放，音檔當主時鐘的修正不受影響。

## [0.6.1] - 2026-11-03

修正手機播放旁白時音訊斷斷續續。

### 修正

- **旁白音訊斷斷續續**（`web/src/live/narration.ts`、`shell.ts`）：原本時間軸自己走，音檔落後超過 0.35 秒就強制 seek；手機上載入慢、seek 本身比 0.35 秒慢，會一直重複跳轉，聽起來是播一下被切掉再播。現在播旁白時以音檔的 `currentTime` 為主時鐘（`narration.clock()`），音檔卡住時時間軸與字幕跟著停，並移除偏差校正；時間軸不會往回走。
- 旁白音檔預先抓成 Blob 放在記憶體（目前段落往後 3 段，其餘釋放，失敗 5 秒後重試），抓不到時退回直接用網址。注意：存放音檔的 GCS bucket 目前沒有 CORS，線上 `fetch` 會被擋，預載暫時不會生效，只有主時鐘的部分有效。

## [0.6.0] - 2026-11-03

首頁改為多主題；L0 第 0、1 課改成互動課程：整個視窗都是舞台，學員直接操作演員，回答會變成時間軸的一部分。

### 新增

- **互動課程**（`web/src/studio/interactive/`、`web/src/courses/InteractiveLessonPage.tsx`）：浮動的膠囊播放條、右側的課程章節與步驟（含提示詞複製、上一課下一課、登入入口）。播到互動點會暫停，舞台推近目標，學員在 Claude 的輸入框選指令、按它的允許或拒絕；沒回答就演原本的示範。用課程原本的腳本與語音，選項分支的新旁白目前只有字幕。規格見 `web/src/live/README.md` 2A.6。
- **互動場景試做頁**（`/proposal/interactive`、`/proposal/interactive/l0-claude`、`/proposal/interactive/l0-claude-stage`）。
- **多主題首頁**：首頁先列主題，「做出自己的軟體」可直接播放第 0 課並展示成品；主題頁 `/topics/software`、`/topics/ai-apps`。舊的 `/#map`、`/#level-*` 會導到主題頁。
- **序章** `/courses/tools/intro` 與 `lessonLabel`（有 `label` 的課顯示「序章」，其他顯示「第 N 課」）。
- **主題頁的 SEO**：各自的標題、描述與課程清單（JSON-LD `ItemList`）；sitemap 加上首頁與主題頁的優先度；課程與單課的麵包屑掛在所屬主題底下。
- **課程編排工具**（`/materials/course-map`）：拖曳段落與課程，經開發伺服器即時存成 `course-map.json`。
- 課程研發頁的各課知識點；L1「生活小工具」與構想區、各課開場腳本與預覽；L2 單元 14「寫出好維護的程式」的大綱。
- 演員 `chat`、`person`、`notes`、`editor`。
- `mountShell` 新增 `layout: "capsule"`、`toolbar`、`onStop`；`Stage` 新增 `element(ref)`；`LivePlayer` 新增 `poster`；`kit` 新增 `splitCaption`；`npm run voice` 新增 `--limit`；L0 第 2 課前 10 段旁白語音。

### 變更

- **`/courses/tools/0`、`/courses/tools/1` 改為互動版**，不再使用一般課程頁（由 `web/src/courses/routes.tsx` 的 `INTERACTIVE_LESSONS` 決定）。
- **字幕改成單行**：每條最多約 24 個字，優先在標點斷開，所有課程都套用。
- 課程地圖連結改到 `/topics/software#map`；頁尾移除 `shuttle.tools` 文字。

### 修正

- 序章在課程地圖與 SEO 顯示成「第 intro 課」。
- 文件頁的 README 工作副本為 CRLF 換行時，頁面出現兩個 `h1`。

### 已知問題

- 互動課程在手機直向時，提問文字與選項太小，難以作答。
- 互動課程的播放進度只存時間、不存回答，且和首頁預覽共用同一份紀錄，回來時位置可能對不上內容。
- 第 0、1 課的互動版還沒有本課目標、各步驟的文字說明與完成檢核。

## [0.5.0] - 2026-11-03

L0 第 2 課上線（一頁式網站）、新增瀏覽器演員；登入後才記住播放進度；課程研發頁改版（頁籤、文件區、CSS Module）；L3 改為規劃中。

### 不相容變更

- **`mountShell` 的 `resumeKey` 選項移除**（`web/src/live/shell.ts`），改成 `progress: { load, save }`：外殼只管「何時讀、何時存」，存在哪裡由外層決定；不傳就完全不記。用法見 `web/src/live/README.md`。
- **訪客不再記住播放進度**：以前存在瀏覽器 `localStorage`（`vp:t:*`），現在訪客不存，舊的紀錄會在課程頁載入時清掉；登入的會員改存到伺服器。

### 新增

- **L0 第 2 課**「提出需求：做出一頁式網站並精確調整」的即時教學畫面（`0.2-site.json`，約 6 分鐘、9 步、46 段旁白）與參考成品（`web/src/content/live/l0/site/` 的 `v1`–`v7`、`over`）。旁白語音尚未產生，先以字幕播放。
- **`browser` 演員**（`web/src/live/actors/browser/`）：仿瀏覽器視窗顯示網頁，動作有 `site`、`width`、`scroll`、`go`、`click`、`reload`；網頁放在 Shadow DOM，寬度由腳本指定（自行判斷 `@media` 的寬度條件），所以仍是時間的純函式，可拖曳、倒轉。
- **會員播放進度**：後端新增 `progress` 資料表與 `GET`／`PUT /api/progress`（未登入一律 401、位置不得大於總長）；前端登入後從上次看到的地方接著看，每 10 秒與暫停、離開頁面時存檔；訪客在課程頁看到「登入後會記住你看到哪裡」的提示。隱私權政策已同步說明。
- 課程研發：「會員空間」構想頁（`/proposal/member`）、兩層頁籤（一級：總覽／課程／構想／文件／工具；二級：各等級或各構想）、文件列表改成卡片。

### 變更

- **L3（AI Agent）改為規劃中**：課程地圖與課程目錄的狀態由已上架改為 `planned`；首頁主視覺的次要按鈕改連到第一個已有課程可看的等級。
- **課程研發頁全部改用 CSS Module**（`proposal.css`、`docs.css` → `*.module.css`），亮暗色畫面逐像素比對沒有變化；暗色模式的強調色按鈕與選中頁籤改用深色字（原本白字對比只有 2.1:1）。
- **Markdown 文件頁（`/docs/live`、`/docs/recorder`）與研究文章共用同一個版型**（麵包屑、標題與摘要、自動目錄、上下篇）；文件的標題與摘要併入文章登記表（新分類「工具與規格」）。
- `npm run voice`：中途失敗時，尚未處理的已快取段落也會保留在清單中。
- 旁白費用評估頁：0.2 由推估改為實測（1,237 字），整套約 US$7.3。
- L3 與 Hahow 脫鉤：提案頁、錄影工具、封面工具移除 Hahow 的連結與說明字樣。

### 修正

- 旁白：換段時舊音檔沒停而疊音；解鎖播放權限時蓋掉使用者剛按的靜音。
- 進度：已看完的課重新開啟又離開時，進度被寫成 0。
- E2E：`lesson.spec.ts` 原本針對 0.2（有多支未上架影片），0.2 上線後改用 `/courses/ai-tools/3-3`。

### 移除

- 未追蹤的舊錄影殘檔 `tools/video/mock/claude-code/`（終端機版模擬介面；其錄影工具已在 0.2.0 併入 studio）。

## [0.4.0] - 2026-11-03

即時教學畫面引擎整個改寫成 TypeScript，演員有了介面約束；鏡頭改成不閃動、先到位再演；L0 第 0、1 課的旁白語音全部產生。

### 新增

- **L0 旁白語音**：第 0 課 25 段、第 1 課 26 段全部產生並上傳 GCS（`0.0-tools.voice.json`、`0.1-project.voice.json`）。
- **鏡頭規劃**（`web/src/live/camera.ts`）：演員只說「要看哪裡」，由規劃器排出鏡頭點，姿態連續銜接，快速切換不會跳動；輸入、思考中、確認框一定看得到；舊的鏡頭點還沒停夠時，下一個會延後（最多 0.6 秒）。
- 演員在鏡頭到位後才開始演（鏡頭點前先預留 0.9 秒移動時間）。
- 研究文章「文字轉語音工具現況」（`/docs/research/tts-landscape`）。

### 變更

- **（不相容）引擎由 JS 改為 TypeScript**：`web/src/live/` 的 `kit.js`、`stage.js`、`shell.js`、`actors/*.js` 與各 `.d.ts` 移除，改為 `kit.ts`、`stage.ts`、`shell.ts`、`narration.ts`、`camera.ts`、`types.ts`、`actors/*.ts`。演員改用 `defineActor` 宣告，必須符合 `Actor` 介面（`name`、`kinds`、`duration`、`mount`，可選 `init`／`apply`／`cursor`／`autoFocus`／`cues`）；腳本步驟依演員區分型別。新增演員的寫法見 `web/src/live/README.md`。
- 開發時引擎程式一改就整頁重新載入（熱重載）。
- Claude 桌面版演員：「思考中」跟在最新內容之後，鏡頭跟著最新內容，不再因狀態列出現／消失而跳動。
- 範例資料夾名稱改為單一英文單字（`bakery`、`practice`），旁白才能正確發音；受影響的旁白已重新產生。
- `npm run voice`：每產生一段就寫入清單（中途失敗可接續）、顯示進度條。

### 修正

- 旁白：換段時舊音檔沒停而疊音；解鎖播放權限時蓋掉使用者剛按的靜音。
- `npm run voice`：中途失敗時清單會缺少尚未處理的已快取段落。
- README、課程研發頁中過時的 `.js` 檔名引用。

### 移除

- 未追蹤的舊錄影殘檔 `tools/video/mock/claude-code/`（終端機版模擬介面；其錄影工具已在 0.2.0 併入 studio）。

## [0.3.0] - 2026-11-02

即時教學畫面加上旁白語音：用 Gemini TTS 分段產生，放在 GCS，播放時跟著畫面同步；課程研發新增兩篇研究文章。

### 新增

- **旁白語音**
  - `npm run voice`（`web/scripts/voice.mjs`）：每段旁白送 Gemini TTS（`gemini-3.8-flash-tts`，聲音 Sulafat），轉成 MP3 上傳到 GCS `gs://shuttle-voice`（公開讀取、永久快取）；腳本旁的 `*.voice.json` 記錄每段的音檔與長度。旁白沒改就不重新產生；`--max-sec` 只產生開頭、`--sample` 試聽多種聲音。金鑰放 `web/.env.local`，只在本機用。
  - 播放器外殼新增分段旁白（`clips`）：跟著外殼時鐘同步拖曳、倍速、暫停與練習點；先載入下一段；按播放的當下取得播放權限（iOS）；有語音時顯示靜音按鈕。
  - 舞台用語音實際長度排時間，字幕在語音長度內依字數分配；讀不到語音時照常播放、只顯示字幕。
  - L0 第 0 課開頭 3 段旁白（試聽用）。
- 研究文章：「參考案例：video-shotcraft」（`/docs/research/video-shotcraft`，原在即時教學影像頁）、「旁白語音的費用評估」（`/docs/research/voice-cost`）。
- 課程研發：L0、L1 大綱的製作規劃與總覽頁「即時教學影像」卡片加上構想頁、預覽頁與參考案例的連結。

### 變更

- L0 第 0 課開場旁白與章節卡改成新的順序（認識 → 安裝登入 → 練習資料夾 → 第一個檔案）。
- 隱私權政策：說明旁白音檔放在 Google Cloud Storage（臺灣），播放時瀏覽器會向 storage.googleapis.com 下載。
- README：部署驗證改為 `tim72117/shuttle`，並寫明 repo 改名時要同步更新的 GCP 設定。

## [0.2.0] - 2026-11-02

課程影片改用「即時教學畫面」：不錄製影片，由腳本在課程頁即時畫出教學畫面；L0 第 0、1 課上線。

### 新增

- **即時教學畫面**（`web/src/live/`）：播放器外殼（章節、字幕、倍速、練習點自動暫停、全螢幕與手機橫放）、舞台（時間表、旁白、聚光燈、鏡頭、虛擬滑鼠）、演員 Claude 桌面版與 Finder。畫面是時間的純函式，可任意拖曳；規格見 `web/src/live/README.md`（站內 `/docs/live`）。
  - 演員一律用「操作式動作」（例如 Finder 的 `open`、`mkdir`、`rename`、`delete`、`select`／`drag`／`drop`），狀態由舞台以 `init`／`apply` 推算；腳本有錯時載入就報錯並指出第幾步。
  - 課程頁直接掛載（不用 iframe）；腳本在 `web/src/content/live/`，播到那裡就展開右側對應的步驟。
- **L0 第 0 課**（工具介紹）與**第 1 課**（專案與工作目錄）的即時教學畫面，各一支約 5 分鐘。
- 內部頁：工具總覽 `/materials`、即時教學畫面預覽 `/proposal/visuals/preview`、研究頁「用 MCP 連入課程」`/proposal/mcp`、「即時教學影像」`/proposal/visuals`；文件 `/docs/live`、`/docs/recorder`。
- 首頁 L0 卡片改為依課編號的清單，連到各課，並依實際開放的課顯示「第 0、1 課已開放」。
- 測試：即時教學畫面的 E2E（`e2e/live-lesson.spec.ts`）、腳本與課程資料一致性、kit 單元測試。
- Cloud Run 最大執行個體數設為 2（`deploy-cloudrun.yml`）。

### 變更

- **L0 課程設計**：第 0 課順序改為認識 → 安裝並登入（權限模式設為每次詢問）→ 建立練習資料夾 → 在練習資料夾第一次動手；第 0、1 課各合併成一支影片；0.1 依實測修正提示詞（基本檔案寫明 `index.html` 和 `styles.css`）與注意事項。
- 課程研發：製作方式改為「全部用即時教學畫面，不錄製」；各課製作狀態、L0 大綱橫幅依實際進度顯示；總覽頁內容改用清單呈現，文件列表併入總覽頁（`/proposal#docs`）。
- 尚未製作的影片顯示「預覽大綱」（原「模擬播放」）。
- 宣傳影片錄製工具移到 `web/src/studio/recorder/`（在 `web/` 執行 `npm run record`，輸出到不進版控的 `web/recordings/`）。
- 隱私權政策與服務條款：拿掉 YouTube 相關內容，資料存放地點改用白話描述；拿掉文末重複的相關文件連結。

### 移除

- YouTube 影片播放器與 `youtubeId` 欄位（課程影片只用即時教學畫面）。
- 募資影片腳本、分鏡文件與提案頁 `/proposal/ai-agent/video`；`tools/` 目錄（錄製工具已移入 `web/src/studio/recorder/`）。
- 文件列表頁 `/docs`（改在總覽頁 `/proposal#docs`；`/docs/*` 文件與文章網址不變）。
- 網站頁面上的「Hahow」字樣。

## [0.1.0] - 2026-10-30

第一個可部署版本：把原本的課程提案靜態頁與 Markdown 文件，改成 React 前端 + Go 後端的課程網站（shuttle.tools）。

### 新增

- **課程網站**（`web/`，React + Vite + TypeScript）
  - 首頁課程地圖：L0 起步 → L1 零基礎 → L2 基礎 → L3 中階 → L4 進階，每級一張圖卡（簡述、課程內容、存取方式）。
  - 課程頁 `/courses/*`：每門課的總覽、上課頁、規劃中章節頁；課程資料集中在 `web/src/content/`。
  - 上課頁：影片與操作步驟同一畫面；影片播到哪一步就展開哪一步，提示詞可一鍵複製；←／→ 切換步驟。尚未上傳 YouTube 影片的課以模擬播放器呈現。
  - 登入：Email＋密碼與 Google 登入（HttpOnly cookie）、登入頁 `/login`、使用者選單。伺服器沒有設定資料庫時自動停用。
  - 隱私權政策 `/privacy`、服務條款 `/terms`（營運者名稱、聯絡信箱、管轄法院待填）。
  - GA4（設定 `VITE_GA_MEASUREMENT_ID` 才載入；內部頁不送 page view）。
  - 課程研發工作區 `web/src/studio/`：課程提案 `/proposal/*`（依等級分章節，L0／L1 單課內容、L2 大綱含單元 9–13）、研究文章 `/docs/*`、封面工具 `/materials/*`。
- **SEO**：每個網址各自的 title、description、canonical、Open Graph、JSON-LD，build 時預先產生各頁 HTML、`sitemap.xml`、`robots.txt`；內部頁 noindex（meta 與 `X-Robots-Tag`）且不列入 sitemap。
- **後端**（`server/`，Go）：以 go:embed 提供前端 build（各頁 HTML、真正的 404、結尾斜線 301、資產長期快取）；`/api/*` 登入 API；資料庫正式環境 Cloud SQL Postgres、本機 SQLite；`-dist` 參數可直接提供磁碟上的 build。
- **測試**：Go 單元測試、vitest 單元測試（課程資料、網址、SEO 規則）、Playwright E2E（對正式 build 逐頁檢查 SEO、導覽、上課頁、登入流程）；`npm run check` 一次跑完。
- **CI/CD**：`.github/workflows/test.yml` 每次 push 跑完整測試；`deploy-cloudrun.yml` 打 `v*` tag 時先跑測試，通過才部署到 Cloud Run（`shuttle-server`，asia-east1）。
- `tools/video/`：募資影片錄製工具（由原本根目錄的 `video/` 搬入）。

### 移除

- 原本的靜態頁 `proposal/*.html`、`materials/*.html` 與根目錄的 Markdown 文件（內容已改寫為 `web/` 內的頁面）。
- 未使用的素材圖檔（`materials/*.png`）。
