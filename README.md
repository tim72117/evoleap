# Shuttle 課程網站

從零基礎開始的 AI 課程地圖（https://evoleap.io），以及研發基地用的內部工作區。

## 專案結構

```
web/                 前端（React + Vite + TypeScript）
  src/
    content/         讀資料庫課程資料的程式，與資料庫沒有欄位的手寫內容（主題、課程、單元、課以資料庫為準，見「課程資料庫」）
      courseMap.ts     課程地圖 API；courseList.ts 課程清單 API
      topics.ts        主題 API、主題頁路由網址、全部課程頁標題
      levels.ts        課程頁共用的型別與階段錨點
      topicPage.ts     主題頁區塊 API(GET /api/topics/{id}/page)
      catalog.ts       課程網址與路由（新增有課程頁的課在這裡登記）
      l0Lessons.ts     L0 單課內容：目標 → 步驟 → 提示詞、影片切分
      l1Lessons.ts     L1 單課內容
      l2Outline.ts     L2 章節大綱（尚未寫到步驟）
      lessonTypes.ts   單課資料型別
      live/            腳本用到的網頁素材（<課程>/site/<版本>/）；腳本 JSON 不在 repo，以線上資料庫為準（見「課程資料庫」）
    live/            即時教學畫面引擎（TypeScript）：舞台 stage.ts、播放器外殼 shell.ts、演員 actors/、鏡頭 camera.ts、動畫工具 kit.ts；規格見 src/live/README.md
    home/            首頁（主題，不放影片）/、主題頁（課程地圖）、展示頁 /showcase（兩支影片預覽，站內沒有連結）
    courses/         全部課程 /courses、課程頁 /courses/*：總覽、上課頁（即時教學畫面或預覽大綱＋步驟）、規劃中章節頁；播放進度（只有登入的會員才記）
    auth/            登入頁 /login、使用者選單、登入狀態
    admin/           管理後台元件，放在研發基地的「會員」標籤 /base/members（/admin 轉到這裡；只有白名單內的管理員，本機 -open-studio 不檢查；會員、播放進度與訪客上課紀錄，唯讀）
    legal/           隱私權政策 /privacy、服務條款 /terms、退款政策 /refund
    site/            共用版型、404、全站樣式、GA4、複製按鈕等
    seo/             每個網址的 SEO 資料（見下方「SEO」）
    studio/          研發基地（內部頁，限管理員，不列入搜尋）
      proposal/        文件、演員展示與試做頁等 /base/*（各課的即時教學畫面直接在研發基地頁播放）
      articles/        文件頁的共用版型與目錄資料
      docs/            Markdown 文件頁 /docs/*（即時教學畫面規格）；文件列表在總覽頁 /base#docs
      materials/       工具總覽 /materials、封面設計與裁切工具 /materials/*
    record/          宣傳影片錄影掛鉤頁 /record（無介面；?record=1 只顯示舞台並提供 window.__promo，給 scripts/record-live.mjs 用；只有管理員能開）與宣傳片專用演員 record/actors/、PromoPlayer.tsx
  scripts/seo.mjs    build 後產生各頁 HTML（課程頁只有樣板空位）、course-pages.json、sitemap-pages.json（可收錄的頁面清單）、robots.txt
  scripts/voice.mjs  npm run voice：用 Gemini TTS 產生旁白語音，上傳到 GCS gs://shuttle-voice（見 src/live/README.md「旁白語音」）
  scripts/record-live.mjs  npm run record:live -- tech-news/xxx.json：把即時教學畫面的宣傳影片腳本（資料庫的 tech-news/，科技新知課程）逐格錄成 1080p mp4 與 .srt，有旁白語音時混入音軌，輸出到 recordings/promo/（--from/--to 毫秒只錄一段）
  scripts/mix.mjs    npm run mix：把連續的旁白依時間軸合成章節音軌（手機播放不斷續），--publish 上傳到 gs://shuttle-voice/mix/
server/              後端（Go）：/api/*（含登入與播放進度）＋以 go:embed 提供前端
  cmd/server/          進入點、靜態檔與 SEO 頁面的伺服
  internal/api/        HTTP 端點
  internal/auth/       JWT、密碼雜湊、Google ID Token 驗證
  internal/store/      資料庫（正式與本機都用 Postgres；SQLite 只給測試）
Dockerfile           多階段建置：前端 build → Go 編譯 → distroless 映像
.github/workflows/   打 v* tag 時部署到 Cloud Run（shuttle-server，asia-east1）
```

## 本機開發

本機 port 用 5190／8190，避開其他專案常用的 5173–5179、8080–8082。

```bash
cd server && go run ./cmd/server         # API：http://127.0.0.1:8190（啟動時自動讀 server/.env；要有 DATABASE_URL 指向本機 Postgres，沒設定就不啟動）
cd web && npm install && npm run dev     # 前端：http://localhost:5190（/api 轉發到 8190）
```

本機一定要用 Postgres：把 `DATABASE_URL='postgres://…@127.0.0.1:<埠>/<庫>?sslmode=disable'` 寫進 `server/.env`（不進版控），伺服器啟動時自動讀；沒設定就不啟動，不會退回 SQLite。資料庫容器是 `evoleap-local-pg`（postgres:16-alpine、volume 同名、只綁 127.0.0.1），Docker 沒開時伺服器會啟動失敗。

要用 Tailscale 上的其他裝置（例如手機）連開發環境：先啟動 Tailscale，前端改用 `npm run dev:tailscale`（只綁在這台的 Tailscale IP，不開放區網），再用 `http://<Tailscale IP 或 MagicDNS 名稱>:5190` 開啟。後端不用改，`/api` 由前端的 dev server 轉發。

環境變數見 `server/.env.example`（資料庫、JWT、Google 登入、管理員白名單）與 `web/.env.example`（GA4、產生旁白語音用的 `GEMINI_API_KEY`；金鑰寫在不進版控的 `web/.env.local`）。

## 管理後台

- 在研發基地的「會員」標籤 `/base/members`（舊網址 `/admin` 轉到這裡），API 在 `/api/admin/*`：`me`、`overview`（會員數、訪客數、各課學習人數／看完人數／平均進度、訪客打開次數／人數／播放時間、每個訪客在首頁停留多久）、`users`（會員列表與進度概況）、`users/{id}/progress`（單一會員各課進度）。全部唯讀。`overview` 與 `users` 可加 `?range=30m|12h|1d|7d` 只算這段時間內的資料（沒有或不認得的值是全部；會員數改成這段時間內註冊的，會員列表只列這段時間內註冊或有播放的），後台頁面上方的篩選就是用這個。
- 管理員判定沿用 tripace：沒有獨立的管理員帳號，管理員就是「一般會員 + Email 在白名單內」。白名單是環境變數 `ADMIN_BOOTSTRAP_EMAIL`（可用逗號分隔多個，忽略大小寫），而且必須用 Google 登入（Email 經 Google 驗證）才算管理員，純密碼註冊的帳號不算（密碼註冊不驗證 Email 所有權，否則任何人都能搶註冊成管理員）；任何帳號第一次用 Google 登入綁定時，都會清掉原本的密碼，並讓綁定前發出的登入 cookie 失效，所以先用別人的 Email 註冊的人無法繼續登入（已經綁了另一個 Google 帳號的 Email 不會被別的 Google 帳號覆蓋，回 409）；未設定時沒有任何人是管理員（fail-closed）。每次請求都重新比對，移出白名單立即生效。
- 未登入回 401、已登入但不在白名單回 403；本機用 `-open-studio` 啟動時不檢查；要讓訪客也被當成管理員（看草稿與未公開的課）需再加 `-open-me`（和研發基地一起開放，Cloud Run 上拒絕啟動）。程式在 `server/internal/api/admin.go`、`server/internal/store/admin.go`、`web/src/admin/`。

## 課程資料庫

- 一門課 `courses`（存取方式 `access`：`free`／`login-free`）→ 單元 `course_units` → 一堂課 `lessons`（`status`：`open`／`draft`／`planned`；`access` 空的就照這門課，只有例外才填，例如序章免費預覽；`script` 是課程頁要播的腳本、`files` 是這一課其他的腳本檔（子腳本、開場、試做）；`minutes` 是預估學習時間，0 代表還沒估）。草稿（`draft`）只有管理員看得到狀態與腳本，其他人看到的是規劃中。
- 網站上的 7 門課（做出自己的軟體〔課程 id `software`，起步、零基礎、基礎三個階段是它的三個單元〕、AI Agent 整合應用、進階 AI Agent 應用、網頁怎麼運作、給孩子的網頁程式、從做好到上線、Claude Code 工作術）都在資料庫。**主題、課程與腳本以資料庫為準**：部署與啟動都不寫課程資料(只有把舊格式的主題內容一次性拆進新欄位)；空資料庫由管理員執行 `node server/backup/gcs.mjs init`，從 GCS 備份手動初始化（見 `server/backup/README.md`）；課程、單元、課的新增、修改、刪除、排序用 `evoleap` CLI（`course create|set|delete|order|outline`、`unit add|set|delete`、`lesson add|set|delete`）。部署時執行一次同步工作（Cloud Run Job `shuttle-course-sync`，執行 `server/cmd/sync`；失敗就不部署網站），只建表、重算翻譯登記表（不寫腳本）；本機後端啟動時做同樣的事。repo 裡沒有課程種子檔；測試用手寫的小型資料 `server/internal/store/storetest/fixture/`（不是正式站內容的複本：每種行為放一兩課代表就好；e2e 以 `server -seed internal/store/storetest/fixture` 初始化，手造的範例腳本在 `fixture/live/`）。程式在 `server/internal/store/catalog.go`、`courses.go`、`lessons.go`。
- 主題（`topics` 表）：一門課屬於一個主題（`courses.topic_id`；`overview` 為假表示這門課沒有自己的總覽頁 `/courses/<id>`，例如 ai-agent）。主題有名稱、標語、主題頁網址（`path`）、搜尋標題與描述，首頁卡片與主題頁的內容拆在 `topics` 的欄位、`topic_items`(清單項目,一項一列)與 `topic_preview_sections`;API 仍組成 `content` 物件回傳(舊的 `topics.content` 欄位只供退版與尚未轉換的主題,下一版移除)。公開 `GET /api/topics`、`GET /api/courses`（全部課程頁依它分組）；管理員 `evoleap topic list|show|set|create|delete|order|item-add|item-set|item-delete|item-order`、`evoleap course set -topic-id -overview`。**主題發佈**:`evoleap topic set -topic ID -published true|false`,`topic create` 建出來的是未發佈,`topic list|show` 的 `published` 顯示狀態(`topics.draft` 欄位,部署同步不改它,匯出與 `init` 會帶著)。未發佈的主題與底下的課只有管理員看得到(`-open-studio` 也算):公開的主題、課程清單、課程地圖、主題頁、腳本、觀看次數排除或回 404,SEO 頁面 404、不進 sitemap(SEO 與 sitemap 最多慢 1 分鐘生效);管理員的 API 回應帶 `"draft": true`。收回發佈後,瀏覽器已快取的公開 API 回應與腳本最多還會用 5 分鐘。已發佈課程的課共用未發佈主題底下的腳本(含旁白、音軌清單)時,照引用它的那一課把關。有未發佈主題時不要把後端退回沒有這個功能的版本(舊版把它們當成已發佈);一定要退的話,先把底下的課都改成草稿(`lesson set -status draft`)。部署後要重新建置 `evoleap` CLI(舊版的 `db pull` 匯出會丟掉 `draft` 欄位)。改一項用 `item-set`(譯文標成過時);`set -content-file` 整份重寫時,某種類項目數不變就沿用 id,增刪過的種類裡改了字的項目譯文會刪掉。首次部署轉換期間(同步工作跑完到新版上線)不要改主題:舊版只寫 `content`,那次修改新版看不到。首頁、展示頁、主題頁、全部課程頁與主題頁的 SEO 都讀資料庫，前端沒有複本也沒有備援（讀取中顯示佔位，讀不到顯示「無法讀取課程資訊」）。主題 `content` 的鍵：`lede`、`learn`、`pains`、`flow`、`outcomes`、`scenarios`、`sample`、`preview`、`tag`、`intro`、`icon`、`open`、`start`、`learnTitle`（`web/src/content/topics.ts` 的 `TopicContent`）。其他鍵會被拒絕。
- 主題頁的區塊（`topic_sections`、`topic_blocks` 表）：`/topics/software`、`/topics/ai-apps` 由同一個頁面（`web/src/home/TopicPage.tsx`）照區塊由上到下畫，大標、等級卡、卡片格、分組條列、單元說明都在資料庫（種類 `hero`、`levels`、`cards`、`lists`、`units`、`features`，各欄位意思見 `server/internal/store/topicpage.go`）。區塊 id 就是頁面錨點；區塊的 `eyebrow`、`title`、`lead` 留空時用介面內建的標題（有英文），區塊裡的文字可以逐欄翻譯（`i18n set` 的 `page_section`、`page_block`，ref 是「主題id/區塊或項目 id」），沒翻的顯示中文。公開 `GET /api/topics/{id}/page[?lang=en]`；管理員 `evoleap topic section-add|section-set|section-delete|section-order|block-add|block-set|block-delete|block-order`（`topic show` 看 id）。匯出與 `init` 會帶上區塊。沒有區塊的主題頁顯示「無法讀取」，所以新環境要先有資料。新增一個主題頁另外要在前端加路由與 SEO 清單（`home/routes.tsx`、`seo/coursePages.ts`）。
- 單元的 `subtitle` 是課程地圖上單元標題下的小字（兒童課是比喻，網頁怎麼運作是這個單元回答的問題）。單元的 `label` 是簡短名稱（做出自己的軟體的階段：起步、零基礎、基礎，≤32 字，空的用 `title`）；`hidden` 為真代表先不公開：課程總覽、課程地圖、sitemap 不列這個單元，單元裡各課的網址仍打得開（noindex）。
- 課程資訊（課程總覽頁、課程列表要顯示的內容，前端讀這裡，不再自己寫一份；課程頁的搜尋標題、描述、先不公開的單元也由 server 請求時讀這裡，見下方「SEO」）存在 `courses`：`summary` 簡介（≤500 字）、`about` 說明段落（資料庫是一個文字欄位、段落以空行（兩個換行字元）隔開；種子與 API 是字串陣列，每段不能空、不能含空行）、`seoTitle` 搜尋結果標題（≤200）、`description` 搜尋結果描述（≤500）、`art` 插圖樣式（空的、`tools`、`chat`、`build`、`agent`、`advanced`）、`introScript` 課程簡介影片的腳本路徑（腳本路徑，`.json`，不能以 `lab/` 開頭、不能含 `..`、≤200；目前哪些課有簡介影片以資料庫為準）。`GET /api/courses/{id}/map` 的課程多這幾個欄位（空的省略），單元多 `label`、`hidden`。簡介影片的檔屬於這門課（課號是空的），任何訪客都拿得到、狀態視為 open、免費，不受兒童模式的上課時段與進度把關；一個檔只能是一課的檔或簡介影片，不能兩者都是。
- 課程資訊的翻譯（課程、單元、課、主題與主題頁區塊；目前只有英文 `en`）存在資料庫的通用欄位表，**以資料庫為準**：原表（`courses`、`course_units`、`lessons`、`topics`）只存繁體中文原文，是唯一真實來源。`i18n_sources` 是可翻譯欄位的登記表（原文索引，主鍵 `kind, ref, path`，附原文雜湊；由課程同步工作與改課程資料的 CLI 動作一併重算，原文被刪時軟刪除 `removed_at`；副本不參與顯示，可重建）；`i18n_translations` 是譯文（一個欄位一列，主鍵 `kind, ref, path, lang`，`status` 為 `draft`／`reviewed`／`published`，只有 `published` 會顯示；`source_hash` 是翻譯當時的原文雜湊，和登記表現在的不同就是過時，仍顯示舊譯文）；`i18n_translation_history` 每次異動一筆；`i18n_languages` 是語言（`en` 公開、回退到原文）。公開 API 的 `?lang=en` 由後端用已發布的譯文組成語言包（記憶體快取 30 秒、本行程寫入時立即失效）。程式裡沒有內嵌的譯文，也沒有備援：資料庫沒有已發布的譯文就顯示中文。改翻譯用 `evoleap i18n set`，譯文隨課程資訊備份到 GCS、由 `gcs.mjs init` 寫回（不含修改歷史）；測試用的假譯文寫在 `server/internal/store/storetest/fixture/fixture.go`。程式在 `server/internal/store/i18n.go`、`i18n_db.go`。
- 英文網址：`/en/courses`（課程清單）的標題與描述寫在前端（`web/src/seo/enPages.ts`，build 時產生）。課程總覽 `/en/courses/<課程>` 的 `<title>`、描述與結構化資料由 server 請求時讀資料庫的譯文（`server/cmd/server/courseseo.go`；瀏覽器端換頁讀 `GET /api/seo/page` 拿同一份），規則和中文課程頁相同：資料庫讀不到回 503 + `Retry-After`、沒有這門課 404、程序內快取 1 分鐘、不拿舊資料頂替。**課名有已發布的英文譯文才算有英文版**；其他沒翻的欄位保留中文。沒有英文版的課，`/en/courses/<課程>` 回中文頁並 noindex，中文頁不放 hreflang，`/sitemap.xml` 不列它的英文網址（sitemap 的這份清單和已開放的課一樣快取 1 分鐘，查詢失敗沿用上一次的結果）。其他 `/en/...` 頁回中文頁並 noindex。改譯文最多約 1 分鐘生效，不用重新部署。
- 每一課有固定的唯一 key（`lessons.lesson_key`，例如 `ls5e1c2cc2b2`；新增課時產生、永遠不變，改課號、換腳本都不影響；`GET /api/courses/{id}/map` 的每一課帶 `key`，匯出與 `db pull` 也帶著）。追蹤紀錄（會員進度 `progress`、兒童進度 `child_progress`、兒童上課紀錄 `child_lessons`、訪客觀看 `guest_views`）的課一律記成 `lesson:<key>`；播放器仍送舊格式 `live:<腳本>`、`kids:<腳本>`，伺服器寫入與讀取時換成 key（對不到任何一課的，例如首頁導覽與簡介影片，照原樣），舊紀錄在伺服器啟動時一次轉好（可重複執行）。中文版、英文版共用同一個 key，紀錄另外記語言 `lang`（`zh-Hant`、`en`；沒帶的當中文）：進度表主鍵是（人、課、語言），中英文版的進度分開記；後台統計同一人同一課的各語言版只算一次。Postgres 的轉換先鎖表再 `ALTER TABLE`，用真的 Postgres 測：`PG_TEST_DSN=… go test ./internal/store -run Postgres`（見 `postgres_test.go`）。
- 公開 API `GET /api/topics/views` 回傳每個主題的觀看次數（`{"views":{"web":23,…},"opened":{"print3d":"2026-12-01T09:54:37Z",…}}`，`opened` 是主題底下已開放的課最近一次開放的時間，開放不到 14 天的主題排最前面；首頁主題卡片顯示、並依次數排序首頁與全部課程頁的主題）：底下「已開放」的課，訪客打開（不含爬蟲）加上會員有播放進度的課；草稿、規劃中的課不算。訪客紀錄只保存 180 天，所以這是最近約 180 天的數字，不是累積；快取 5 分鐘。
- 公開 API `GET /api/courses/{id}/map` 回傳課程地圖（不用登入，登入功能沒開也能讀，只有沒接資料庫時回 503）。讀它的頁面：
  - 課程總覽頁（`web/src/courses/CourseOverviewPage.tsx` + 清單元件 `web/src/courses/LessonGroup.tsx`）：做出自己的軟體（`/courses/software`）、網頁怎麼運作（`/courses/web`）、從做好到上線（`/courses/launch`）、給孩子的網頁程式（`/courses/kids`，兒童模式中改顯示家長排好的本週課程）、Claude Code 工作術（`/courses/claude-code`）共用；只有一條畫法，版面邏輯在 `web/src/courses/overviewModel.ts`（標題、簡介、說明段落「課程說明」、插圖、簡介影片「課程簡介」〔`introScript`〕、單元一組且每個單元有 `#stage-<單元 id>` 錨點、先不公開的單元不列；整門課都沒有課〔進階〕時單元列成規劃中的項目；一課有腳本且開放（管理員另有草稿）才連到 `/courses/<課程>/<課號>`，小數點換成 `-`，只有做出自己的軟體的起步階段去掉 `0.`；軟體課現在從 1.1 起編號，起步舊網址 `intro`、`0`–`3` 301 到 `1-1`–`1-5`）；網頁、上線、兒童、Claude Code 的單課路由在 `web/src/home/routes.tsx`（`/courses/web/:lesson` 等），舊的 `/topics/web`、`/topics/launch`、`/topics/kids`、`/topics/claude-code` 與 `/courses/ai-agent`（AI Agent 沒有自己的頁面，介紹在主題頁 `/topics/ai-apps`）會 301 轉過來。**課程資訊不做前端備援**：讀取中顯示佔位卡，讀不到顯示「無法讀取課程資訊」。
  - 所有單課頁（含做出自己的軟體）：能不能上、播哪個腳本、要不要登入都照資料庫，共用同一個把關 `web/src/courses/LessonGate.tsx`；單課路由是參數化的 `/courses/<課程>/:lesson`（`web/src/courses/LessonRoute.tsx`），哪些課有頁面看資料庫，用 CLI 新增課不用重新 build 或部署；地圖裡沒有的課號顯示找不到頁面。版型照課程：有手寫內容的課沿用（提示詞、互動點、給家長的話、Claude Code 情境文字），沒有的用該課程的通用版型，還沒開放的顯示規劃中／還沒開放。新增「課程」仍要改前端並部署。
  - 所有課程的課程總覽（`/courses/...`）：每一課的一句話、時間、開放與否、免費預覽；所有 `/courses/...` 單課頁要不要登入也照每一課的 `access`（資料庫裡沒有的課顯示規劃中）。
  - 首頁、課程列表（`/courses`）、軟體課程地圖頁等級卡片的「已開放」與課數；會員空間「課程」分頁與兒童模式的進度、這週的課。讀不到時這些地方不標開放狀態或顯示讀取失敗，不用前端資料頂替。
- 還在前端的（資料庫沒有對應欄位）：首頁與全部課程頁的標題描述、Claude Code 各情境用到的功能與影片標題（`topics.ts`）；給家長的話（`kidsCourse.ts`）；網頁課用靜態版面的課號（`webCourse.ts`）；單課頁的步驟與提示詞（`l0Lessons.ts` 等，含它們自己的步驟標題）；研發基地的看／做／名詞大綱（`studio/proposal/kidsWeb.ts`、`webBasics.ts`）。開放與否一律看資料庫：單課存取、課程清單標示、`/sitemap.xml`、課程頁的標題、描述與結構化資料（`server/cmd/server/courseseo.go`）都是。
- 腳本檔：在資料庫的腳本資料表（`scripts`、`script_versions`、`script_tracks`、`lesson_scripts`、`script_aliases`…），掛在某一課底下的有歸屬，沒有掛的是未歸屬腳本，**線上資料庫是唯一來源**：repo 裡沒有腳本 JSON，部署與啟動都不從目錄補腳本。改腳本用 `evoleap script get`／`script push`，清單與歸屬用 `evoleap script list [-owners]`。備份在 GCS，只有新站用 `node server/backup/gcs.mjs init` 復原。本機工具（`voice`、`mix`、`record:live`、canvas）透過 CLI 向 `https://evoleap.io` 取腳本（`--api` 換伺服器、`--dir` 讀本機草稿），見 `web/src/live/README.md`。程式在 `server/internal/store/scriptbackend.go`、`web/scripts/lib/liveScripts.mjs`。
- `GET /api/scripts/{path}` 依所屬那一課把關：免費預覽誰都拿得到、登入後免費要登入（401）、其他不認得的存取方式（舊資料）只給管理員、草稿與規劃中的課只給管理員（其他人 404）；未歸屬的腳本只給管理員。`GET /api/scripts` 列出所有腳本路徑（只給管理員）。程式在 `server/internal/api/scripts.go`。本機開發也只讀資料庫（本機資料庫要有內容：用 `gcs.mjs init` 初始化空資料庫，或 `script push`）。沒接資料庫時沒有種子備援：腳本回 503（選用的旁白、章節音軌清單回 `null`）。
- `/sitemap.xml` 由後端依資料庫每一課的狀態即時產生（`server/cmd/server/sitemap.go`；前端 build 只輸出可收錄的頁面清單 `dist/sitemap-pages.json`，該檔不對外提供），只列已開放的課，所以用 CLI 改了開放狀態後最多 1 分鐘（程序內快取）就會跟上；草稿與規劃中的課頁面仍可收錄，只是不列入。先不公開（`hidden`）單元裡的課就算開放也不列入。課程總覽頁結構化資料的課程連結同樣依資料庫（`courseseo.go`）。

## 課程 CLI（`evoleap`）

管理員改正式環境的課程資料用 `server/cmd/evoleap`（仿照 tripace 的 `tripace-cli`）：一律走 HTTP API，不直連資料庫，權限、規則檢查與修改紀錄都在伺服器。

- 安裝：`cd server && go install ./cmd/evoleap`（或 `go run ./cmd/evoleap …`）。全域旗標 `-api`，預設 `https://evoleap.io`；本機是 `-api http://localhost:8190`。
- 登入：`evoleap login`。CLI 在本機 127.0.0.1 開臨時伺服器、打開瀏覽器到核准頁 `/login/cli?id=…`，**只有管理員能按核准**（`ADMIN_BOOTSTRAP_EMAIL` 且用 Google 登入）；核准時伺服器產生一次性的驗證碼，只放在導回 CLI 本機網址的那個網址上；CLI 要用 id 加這個驗證碼才換得到 token（10 分鐘內有效、只能換一次；網址上從不帶 token，回呼網址只接受本機）。所以就算有人自己發起登入、把核准頁的連結寄給管理員騙他按核准，也拿不到 token。發起登入的端點依來源 IP 限流。CLI 的 token 不是網站登入的 JWT，而是存在資料庫的隨機字串（`evc_` 開頭，資料庫只存雜湊，`cli_tokens` 表），**有效期 7 天、可以撤銷**：每次呼叫都查資料庫，撤銷後立刻失效；使用者的登入全部失效時（例如綁定 Google）也跟著失效。`Authorization: Bearer` 只接受這種 token。本機依 `-api` 的主機分開存在使用者設定目錄的 `evoleap/`（權限 0600）。本機開發時前端在 5190：`evoleap -api http://localhost:8190 login -console http://localhost:5190`。
- 指令（「資源 動作」，輸出 JSON）：
  - `evoleap whoami`；`evoleap logout`（先在伺服器撤銷這個 token，再刪本機的）
  - `evoleap token list`、`evoleap token revoke -id ID`：列出、撤銷還有效的 CLI 登入（例如遺失的電腦）
  - `evoleap course list`、`evoleap course show -course ID`（做出自己的軟體的課程 id 是 `software`，例如 `evoleap course show -course software`、`evoleap lesson set -course software -lesson 0.1 …`；舊的 `tools`、`ai-tools`、`vibe-coding-basics` 部署後就不存在了）
  - `evoleap course set -course ID [-access free|login-free] [-title …] [-summary …] [-about 段落||段落] [-seo-title …] [-description …] [-art tools|chat|build|agent|advanced] [-intro-script 路徑]`：改一門課自己的存取方式、課名與課程資訊（`-about` 的段落用 `||` 分隔；課程資訊的選項給空字串就清掉；`-intro-script` 指到的檔要先用 `script push` 上傳，設定時改掛到這門課；沒寫 `access` 的課跟著這門課）
  - `evoleap lesson set -course ID -lesson ID [-status open|draft|planned] [-access free|login-free|inherit] [-minutes N] [-title …] [-summary …] [-seo-title …] [-script 路徑]`(`-seo-title` 是單課頁的搜尋結果標題與大標,空字串清掉)（`-script` 要先用 `script push` 上傳到這一課）
  - `evoleap lesson rename -course ID -lesson ID -to 新課號`：改課號（網址跟著換；腳本歸屬、草稿、英文譯文含原文與修改歷史一起搬，播放進度不受影響；開放中的課舊網址會失效，沒有轉址）
  - `evoleap db pull [-to http://localhost:8190]`：本機以正式機為準。CLI 唯讀讀出正式機（`-api`）的課程資訊、全部腳本（含研發基地的）與腳本草稿，送給**本機後端**寫入（`POST /api/admin/local-import`），CLI 不直接連資料庫。本機後端要在跑；沒開 `-open-studio` 時要先 `evoleap -api http://localhost:8190 login -console http://localhost:5190`
    - 匯入端點只在本機開放：Cloud Run 上、或資料庫不在 `127.0.0.1`／`localhost`／`[::1]` 時不註冊（404）；需要管理員權限，只接受這台電腦直接送來的請求（不接受網頁跨頁送出）；`-to` 只能是本機網址
    - 寫之前後端先備份整個資料庫到 `server/local-backups/`（`-backup-dir` 可改；`pg_dump`，PATH 上沒有就用容器 `evoleap-local-pg` 裡的，`-pg-container` 可改），再在單一交易內寫入，不用重啟
    - 會換掉：主題（含主題頁內容）、課程、單元、課、腳本與腳本草稿、譯文。本機多出來的腳本與草稿會移除（輸出的 `localOnlyRemoved` 列出，內容在備份裡）
    - 不同步（保留本機的）：使用者、登入與 CLI token、OAuth、進度與觀看紀錄、兒童帳號、修改紀錄、譯文修改歷史、語言設定；課的開放時間 `opened_at` 沿用本機同一個 lesson key 的值
    - 還原：`docker exec -i evoleap-local-pg pg_restore --clean --if-exists -U <使用者> -d <資料庫> < server/local-backups/<檔名>.dump`
  - 課程結構的增刪排序：`course create|delete|order|outline`、`unit add|set|delete`、`lesson add|delete`（參數見 `evoleap` 不帶指令的說明）。開放中的課要先改成草稿或規劃中才能刪；刪掉的課，腳本解除歸屬、保留（變成未歸屬腳本）。課號不能改名。
  - `evoleap i18n list [-lang en] [-kind K] [-ref ID] [-status S] [-stale] [-n 500]`、`i18n get -kind K -ref ID -path P [-lang en]`、`i18n set -kind K -ref ID -path P [-lang en] (-value 文字 | -value-file 檔案) [-status draft|reviewed|published] [-origin human|ai|import] [-model M] [-reason 原因]`、`i18n missing [-lang en] [-kind K]`：課程資訊的譯文（`set` 預設 `draft`、`human`，要 `-status published` 才會顯示在網站上，每次寫入記一筆異動紀錄；`missing` 列出登記表有、還沒翻或過時的欄位；API 是 `/api/admin/i18n*`，只有管理員）
  - `evoleap script get -path 路徑 [-out 檔案]`、`evoleap script push -file 檔案 [-path 路徑] [-course ID -lesson ID]`、`evoleap script list [-owners]`、`evoleap script delete -id 腳本ID [-force]`（或 `-path 路徑`）：每一份腳本檔有自己的 script id（`sc` 加 10 個十六進位字元，`script list -owners` 的 `scriptId`；新增時發、`db pull`／備份匯出匯入都保留）。`-id` 精確刪那一份；`-path` 依路徑刪。還有課的 `script` 或課程簡介影片在用會拒絕；課程那份若是還在用的腳本的 `.voice.json`/`.mix.json` 要加 `-force`。API：`DELETE /api/admin/scripts/by-id/{scriptId}`、`DELETE /api/admin/scripts/{path}`（皆可加 `?force=1`）
  - 腳本資料表（DOC-37、DOC-38）：`scripts`、`script_versions`、`script_tracks`、`lesson_scripts`、`collections`、`collection_scripts`、`script_aliases`；腳本檔與草稿的讀寫一律走這幾張表（已發布版本不可變、草稿是獨立的草稿版本、旁白與音軌掛在已發布版本上），程式在 `server/internal/store/scriptmodel.go`、`scriptbackend.go`。舊的 `lesson_files`、`studio_files`、`script_drafts` 三張表程式不再建立、讀寫（資料留在資料庫裡，之後手動 DROP）
  - `evoleap change list [-n 20]`：最近的修改紀錄（誰、什麼時候、改了什麼）
  - `evoleap schema check`：資料庫結構檢查（仿照 tripace 的 schema-check）：程式的資料表定義和資料庫實際的欄位、主鍵是否一致，有沒有遺留表（AutoMigrate 不會處理欄位改名、刪欄位、改主鍵，也不會刪表）；有問題時結束碼 1。研發基地的「會員」標籤也有同樣的檢查（`GET /api/admin/schema-check`）。
- 伺服器端：登入在 `server/internal/api/cliauth.go`、`store/cliauth.go`；改課程資料在 `api/coursesadmin.go`、`store/coursesadmin.go`（全部經 `requireAdmin`，每次修改記在 `course_changes`）；核准頁是 `web/src/auth/CliAuthPage.tsx`。

## 即時腳本（MCP）

在 AI 工具（Claude Code 等）裡邊說邊改一份「臨時腳本」，研發基地的 `/base/live-script` 同時照著演，不用存檔、重新整理。

- 後端：`server/internal/api/livescript.go`，管理員專用（網站登入的管理員或 `evoleap` 的 CLI token）。臨時腳本只放在伺服器的記憶體，每位管理員一份，重啟就沒了。API：`GET`／`PUT /api/live-script`、`POST /api/live-script/steps`、`PATCH`／`DELETE /api/live-script/steps/{n}`、`GET /api/live-script/events`（SSE 推播）、`POST /api/live-script/report`（頁面回報載入結果）。場景局部讀寫（`server/internal/api/livescene.go`，格式見 `web/src/live/README.md` 的「場景（scene）」）：`GET /api/live-script/scenes`（大綱）、`POST /api/live-script/scenes/{checkpoint}`（新增空場景）、`GET`／`PUT /api/live-script/scenes/{checkpoint}/{scene}`（讀／改單一場景，帶 `hash` 可防止蓋掉別人的修改）。場景預設是腳本最上層的「頂層 scenes」（通用場景，`from`／`to` 指 demo 項目 id，全腳本唯一，格式見 `web/src/live/README.md` 的「頂層 scenes（通用場景）」）：`GET`／`PUT /api/live-script/scenes/by-id/{scene}` 只靠場景 id 定位，回應的 `storage` 為 `top`（頂層）或 `step`（舊格式，互動點底下）；`POST /api/live-script/scenes` 預設新增頂層場景（`from`+`to` 或 `demo`，`storage:"step"` 或只寫 `checkpoint` 則建在互動點底下），舊路徑 `/scenes/{checkpoint}/{scene}` 仍可用。
- MCP：`evoleap mcp`（`server/cmd/evoleap/mcp.go`，stdio），工具有 `live_get_script`、`live_set_script`、`live_add_step`、`live_update_step`、`live_remove_step`、`live_list_scenes`、`live_get_scene`、`live_set_scene`、`live_add_scene`、`live_remove_scene`（預設只刪場景定義，`demo:true` 才連範圍內 demo 一起刪；回傳 `references` 列出殘留引用，不自動修改）、`live_wait_report`。寫入前會用腳本檢查器擋下這次新增的 error（見下方「寫入檢查」），靜態看不到的（狀態對不上、site 素材）頁面載入時才知道並回報；AI 用 `live_wait_report` 看結果，錯了照訊息修。
  - 專案指定與授權：沒有「目前專案」:作用在專案內容的 MCP 工具都要帶必填 `project`(專案 id,先用 `live_list_projects` 取得),轉成請求的 `?project=<id>`;`live_create_project`、`live_load_draft_script` 建立新專案但**不切換**編輯器畫面,回新 id(`open_live_project` 已移除);`live_rename_project`、`live_delete_project` 用 `id`,`live_save_draft_script` 用 `project`。改的專案不是編輯器畫面上顯示的那個時,編輯器會跳授權提示(只有寫入需要,效力為該頁面期間):沒開編輯器回 409 `page_not_open`(stdio 版自動重試約 8 秒)、使用者拒絕或 60 秒沒回應回 403 `not_authorized`(不重試)、需要頁面回報的動作(時間表、截圖、播放控制)專案沒在畫面上回 409 `project_not_displayed`;工具錯誤訊息會附上請 AI 轉告使用者的處理建議。
  - 局部讀寫(不用整份搬):`live_get_cast`／`live_get_ask`／`live_get_demo`(只讀,不更新版本;省略參數列摘要、給 actor/ask/id/from+to 回完整定義)、`live_set_cast`(深度合併,null 刪鍵,可新增演員;`remove` 刪演員會檢查 demo/do、layout、場景引用,`force` 強刪)、`live_set_ask`(`set` 深度合併／`definition` 整個取代／`remove`+`cleanup`;autoApply 要有 result)、`live_set_demo`(`id`+`set` 合併、`insert_after/before`+`item` 新增、`remove`+`fix_scenes` 刪除並移場景邊界;do 局部補丁未做)、`live_move_scene`(`after`/`before`/`index`,場景連同範圍內 demo 整塊搬,重疊或切開別的場景就拒絕)。REST 對應 `/api/live-script/cast|asks|demo`、`POST /api/live-script/scenes/by-id/{scene}/move`(`server/internal/api/livepart.go`)。
  - 寫入檢查:所有寫入即時腳本的路徑(`live_set_script`、步驟與場景工具、上述新工具)寫入前先跑腳本檢查器(`internal/scriptcheck`),只擋「這次寫入新增的 error」(比對寫入前後,舊有 error 與 warning 照寫、列在回應 `check.warnings`,舊有的標 `existing`),被擋回 400 `script_check_failed`(列規則、路徑、建議,不加版本、不推送);回應一律帶 `check:{errors,warnings}`;`skip_check:true`(MCP 參數或 REST query/body)略過並回 `check.skipped`。site 素材、載入時狀態等靜態看不到的仍靠 `live_wait_report`。CLI(`evoleap script …`)尚未提供這幾個局部工具。
- 從草稿載入、寫入草稿（**進行中**，後端 `server/internal/api/livedraft.go` 尚未完成，以下為契約）：把課程腳本草稿載進即時專案編輯，再只寫回草稿。`POST /api/live-projects/from-draft {path|id, source?, name?}` 建立即時專案並記住來源 `{path, scriptId, kind, baseHash}`；`POST /api/live-projects/{id}/save-draft {path?, force?}` 只寫草稿（不寫正式版本），載入後草稿被別人改過回 409 `draft_conflict`（`force` 可蓋過），頂層場景有錯回 400。MCP 工具 `live_load_draft_script`、`live_save_draft_script`。前端包裝 `web/src/member/editor/draftApi.ts`（`DraftSave.tsx`）。另有草稿的單一場景讀寫（不經即時專案）：`/api/admin/script-draft-scenes`（`server/internal/api/draftscene.go`，用 query `path` 或 `id` 指定草稿）。
- 頁面：`web/src/studio/live/LiveScriptPage.tsx`，用 SSE 訂閱，收到新版本就重新載入舞台、停在原本的位置附近；載入失敗時顯示錯誤，舞台留在上一個能演的版本。
- 綁帳號：`evoleap login` 用哪個帳號，就改那個帳號的臨時腳本；那個帳號要在瀏覽器打開並切在 `/base/live-script`（分頁藏起來會斷線），讀和改才收，否則回 `page_not_open`。
- 本機試用（前端 5190、後端 8190 要開著）：

  ```bash
  cd server && go install ./cmd/evoleap
  evoleap -api http://localhost:8190 login -console http://localhost:5190   # 以管理員核准
  claude mcp add evoleap -- evoleap -api http://localhost:8190 mcp
  ```

  打開 http://localhost:5190/studio/live-script，再在 Claude Code 裡說要演什麼。
- 限制：正式環境 Cloud Run 可能有好幾台執行個體，記憶體不共用，MCP 和頁面可能連到不同台，所以目前是給本機開發用的。存成正式的腳本檔要另外用 `evoleap script push`。

## Git 練習場（MCP，原型）

登入的會員在自己的 AI 工具裡模擬操作 git，`/practice/git` 用演員 `fc2-git` 即時演出。只是伺服器記憶體裡的模擬（每個帳號一份、互相隔離，重啟就沒了），不碰任何檔案、不執行 git；同一帳號要切在該頁才能操作。

- 一般會員用**遠端 MCP**（本機預設開；正式機要設環境變數 `EVOLEAP_MCP_PUBLIC_URL=https://evoleap.io` 才開，部署檔 `deploy-cloudrun.yml` 已設，正式網址是 `https://evoleap.io/mcp`）：AI 工具新增遠端 MCP（HTTP），本機網址填 `http://localhost:5190/mcp`（dev server；直接用 Go server 是 `http://localhost:8190/mcp`，這時 `web/dist` 要是最新的 build），第一次使用時在瀏覽器登入並按同意。授權可以在 `/practice/git` 撤銷。
- OAuth（`server/internal/api/oauth.go`，MCP 端點 `mcp.go`）：動態註冊、authorization code + PKCE(S256)、refresh 輪替、撤銷；資料存資料庫（`oauth_clients`、`oauth_codes`、`oauth_grants`，連線時 AutoMigrate 建立），多實例共用。權杖只能用在 `/mcp`，而 `/mcp` 只認這種 OAuth 權杖（`evoleap login` 的 CLI 權杖不能打 `/mcp`，回 401）。預設只認本機位址的 Host；要開對外網址時用 `-mcp-public-url` 或環境變數 `EVOLEAP_MCP_PUBLIC_URL`（`https://主機[:埠]`，旗標優先；不能和 `-open-studio` 一起用），Host 與它完全相符才用它當 issuer／resource，其餘 Host 一律 403。Cloud Run 上只認這個設定值（連 localhost 也 403），沒設就不開 MCP（`/mcp`、`/oauth/`、`/.well-known/` 回 404）；同意頁的 CSRF 金鑰由 `JWT_SECRET` 導出，各實例一致。管理員的即時腳本（製片）工具在 Cloud Run 由 `EVOLEAP_LIVE_TOOLS=1` 開（本機預設開）。
- 正式機的已知限制：Git 練習場、即時腳本的記憶體工作副本、課頁位置回報與 MCP 用戶端名稱都只在單一實例的記憶體裡，而部署是 `--max-instances=2`，同一帳號的請求落在不同實例時會看到不一致（即時腳本的寫回是整份覆蓋，兩個實例同時改同一專案後寫的會蓋掉先寫的）；要避免就把最大實例數改成 1。限流也是每個實例各算。
- 管理員也可以照舊用 `evoleap mcp`（stdio，接法同上面的即時腳本；更新 CLI 後要重新 `go install` 並開新對話）。
- 工具：`git_status`、`git_log`、`git_create_file`、`git_edit_file`、`git_delete_file`、`git_add`、`git_unstage`、`git_restore`、`git_commit`、`git_ignore_add`、`git_branch`、`git_switch`、`git_merge`、`git_reset_playground`。兩種 MCP 的工具定義共用 `server/internal/gittools`。
- 後端 `server/internal/api/gitsandbox.go`（`GET /api/git-sandbox`、`POST /api/git-sandbox/ops`、`GET /api/git-sandbox/events`），stdio 版 `server/cmd/evoleap/mcpgit.go`。`gitRepo.apply` 照抄演員的 `apply`，改演員的動作語意時要一起改。
- 和真的 git 不同：只記檔案有無、不記內容（沒有合併衝突）、合併一定產生合併 commit、`.gitignore` 規則不分分支。

## 研發基地的權限

- `/base`、`/materials`、`/docs` 與打包內容 `/assets/internal/*` 只有管理員能取得（判定條件同上），由 Go server 檢查（`server/cmd/server/static.go`）。未登入開頁面導向 `/login?next=…`；其他沒有權限的請求回 404。
- 內部內容由 `web/src/App.tsx` 延遲載入 `src/studio/StudioApp.tsx`，輸出到 `assets/internal/`。`vite.config.ts` 在 build 時檢查內部模組沒有混進公開檔案；公開頁面只能 import `src/studio/interactive/`，其他 `src/studio/` 底下的模組會讓 build 失敗。內部頁的 SEO 資料在 `src/seo/internalPages.ts`；未歸屬的腳本（`lab/`）和課程腳本一樣由 `GET /api/scripts` 取得，只給管理員。
- dev server（5190）也會擋：向本機 Go server（8190）的 `/api/admin/me` 確認，未登入導向登入頁，其他沒有權限的情況顯示找不到頁面；Go server 沒開時一律擋下（`vite.config.ts` 的 `devStudioGate`）。本機要以管理員進入，Go server 要設定 `GOOGLE_OAUTH_CLIENT_ID` 與 `ADMIN_BOOTSTRAP_EMAIL`（寫在 `server/.env`，啟動時自動讀進來；已經在 shell 設定的值優先，`-env=` 不讀，E2E 就是這樣跑；Cloud Run 上不讀）；要略過檢查用 `DEV_OPEN_STUDIO=1 npm run dev`。`npm run record:live` 會帶本機 token（`node_modules/.cache/studio-dev-token`）通過，不用登入。直接跑 Go server 時，需要略過權限可加 `-open-studio`（Cloud Run 上會拒絕啟動）。
- E2E 開兩台 server：8198 加 `-open-studio` 測內部頁功能，8199 照正式設定測權限（`web/e2e/studio-access.spec.ts`）。管理員必須用 Google 登入，E2E 做不到，管理員可進入的部分由 Go 測試涵蓋。

## SEO

- 課程相關頁面（主題頁 `/topics/<主題>`、課程總覽 `/courses/<課程>`、英文總覽 `/en/courses/<課程>`、單課 `/courses/<課程>/<課號>`、規劃中章節 `/courses/<課程>/topic-<單元>`）：**有哪些頁、`<title>`、description、noindex、JSON-LD 全部在請求時讀資料庫決定**，組法只在 `server/cmd/server/courseseo.go`。新增一門課或一個主題只要寫資料庫（發布主題後立即有頁面、進 sitemap），不用改程式、不用重新 build 或部署。build 只輸出站名網址 `dist/course-pages.json` 和每種頁面一份留好空位的 HTML 樣板（`dist/course-shells/`：topic、overview、overview-en、lesson），不含課程內容，也沒有備援：資料庫讀不到或沒接資料庫回 503 + `Retry-After`；資料庫沒有這個主題、這門課或這一課、課沒有主題、所屬主題未發布，一律回 404。讀資料庫的結果在程序內記 1 分鐘（有數量上限），過期後讀不到就回 503，不用舊資料。只用公開的課程地圖（草稿當成規劃中）。瀏覽器端換頁讀 `GET /api/seo/page?path=/courses/...` 拿同一份。少數課程的例外（單課頁版型 staged／kids／launch、sitemap 優先度）寫在 `courseseo.go` 的 `courseTraitsByID`，沒列的課用預設（版型 topic）。前端對應：`/topics/:topic`、`/courses/:course`、`/courses/:course/:lesson` 的通用路由讀資料庫畫面（`courses/routes.tsx` 的 `dbCourseRoutes`，版型同 Claude Code 工作術的單課頁）；`content/catalog.ts` 只留需要專屬畫面的課。規劃中章節（進階課）的路由仍在前端 `content/catalog.ts`。本機 `go run`（內嵌的佔位 build）沒有清單，要加 `-dist ../web/dist` 才看得到。
- 英文版的課程總覽 `/en/courses/<課程>` 同樣在請求時讀資料庫（譯文），有沒有英文版也看資料庫，見上方「英文網址」。
- 其他頁面的唯一來源：`web/src/seo/pages.ts`（公開頁）、`web/src/seo/internalPages.ts`（內部頁）。文章從 `src/studio/articles/registry.ts`／`src/studio/docs/registry.ts` 自動推導；新增其他頁面時在 `PAGES` 加一筆（漏了 build 會失敗並列出缺少的路由）。
- `npm run build` 最後一步 `node scripts/seo.mjs`：產生 `dist/<路由>/index.html`（title、description、canonical、og:*、twitter:*、JSON-LD；課程相關頁面只留空位）、`dist/404.html`、`course-pages.json`、`sitemap-pages.json`（可收錄的靜態頁面清單；課程相關頁面不在其中，由 server 依資料庫產生）、`robots.txt`。`/sitemap.xml` 由 Go server 即時產生：靜態頁加上依資料庫列出的主題頁、課程總覽（含英文版）與單課（只收錄已發布主題、已開放、且單元沒有先不公開的課，`server/cmd/server/sitemap.go`），開發時沒有；`/robots.txt` 開發時由 Vite 即時產生。
- 公開頁：`/`、`/topics/*`（做出自己的軟體、AI 互動軟體、兒童課）、`/courses`、`/courses/*`、`/privacy`、`/terms`、`/refund`。內部頁 `/docs*`、`/base*`、`/materials*`、`/record` 與 `/login`：noindex（meta + `X-Robots-Tag`）、不列入 sitemap。
- Go server（`server/cmd/server/static.go`）：頁面回傳對應的 HTML（`Cache-Control: no-cache` + ETag），未知路由回 404 + `404.html`，結尾斜線 301 到不帶斜線的網址，舊網址照轉址表 `web/src/content/redirects.json`（前端同一份；301、410，改課號的單課網址另查資料庫紀錄，見 `server/cmd/server/redirects.go`）；`/assets/*` 一年 immutable 快取。
- 預設分享圖 `web/public/og-default.png`（1200×630），原始檔 `web/scripts/og-image.html`。

## 部署

```bash
git tag -a v0.1.0 -m "..." && git push origin v0.1.0
```

- 打 `v*` tag 觸發 `.github/workflows/deploy-cloudrun.yml`：先跑完整測試（`test.yml`），通過才 build、執行課程同步工作（寫入課程資料），再部署到 Cloud Run。
- 只跑同步工作（建表、補腳本檔；不寫主題與課程）不用打 tag：在 GitHub Actions 選 `dev` 分支手動執行 `sync-courses.yml`（或 `gh workflow run sync-courses.yml --ref dev`；只能從 `dev` 分支執行，其他分支會直接失敗），用 `dev` 分支 build 課程同步工作的小 image（`shuttle-course-sync:<commit>`），只執行同步工作，不部署網站。課程結構與腳本內容以資料庫為準，用 `evoleap` CLI 改。新增課程頁（前端路由、SEO、課程內容）與程式的修改仍要打 tag 部署。兩個 workflow 共用 `.github/scripts/run-course-sync.sh`，也共用一個執行序，不會同時寫資料庫。
- GitHub repo secrets：`WIF_PROVIDER`、`WIF_SERVICE_ACCOUNT`（Workload Identity Federation，provider `github-provider-vibing` 只允許 `tim72117/evoleap`；repo 改名時要同步更新 provider 的 attribute condition 與 service account 的 workloadIdentityUser 綁定，否則部署會在驗證步驟失敗）；repo variable `GA_MEASUREMENT_ID`（選填，未設定不載入 GA）、`ADSENSE_CLIENT` 與 `ADSENSE_SLOT`（選填，兩個都設定才在課程頁放廣告；AdSense 後台的自動廣告要保持關閉）。
- 登入功能需要資料庫：Cloud Run 上沒有 `DATABASE_URL` 時伺服器自動停用登入，網站其他部分照常運作（課程只有免登入的課能播，課程地圖改用前端內建的資料）。
  - Cloud SQL：與 tripace 共用實例 `onagent-prod:asia-east1:onagent-db`，資料庫 `evoleap`、使用者 `evoleap_app`。實例上的 `shuttle`、`shuttle_app` 是 tripace 的正式資料，不可使用。
  - Secret Manager（專案 shuttle-045094509）：`EVOLEAP_DATABASE_URL`、`EVOLEAP_JWT_SECRET`、`EVOLEAP_GOOGLE_OAUTH_CLIENT_ID`、`EVOLEAP_ADMIN_BOOTSTRAP_EMAIL`，都要開放 Cloud Run 執行帳號讀取。deploy workflow 會引用這些機密，缺任何一個部署都會失敗。另有環境變數 `CLI_AUTH_REDIRECT_ALLOWLIST`（`/api/cli-auth/start` 除本機網址外接受的 https 回呼網址，逗號分隔、完整網址逐字比對，預設空）直接寫在 `deploy-cloudrun.yml` 的 `--update-env-vars`，目前有 omixor 的 `https://omixor.io/oauth/evoleap/callback` 與 `https://mac-mini.tail2ee365.ts.net/oauth/evoleap/callback`（多個用逗號，deploy 用 `^|^` 當變數分隔符）；要加新的回呼就改這一行。

## 測試

```bash
cd server && go test ./...     # Go：靜態頁面／SEO 路由、登入 API、播放進度 API
cd web && npm run check        # 型別檢查 → 單元測試（vitest）→ build → E2E（Playwright，對正式 build）
```

每次 push 都會在 GitHub Actions 跑同一套測試：Go 與前端檢查（`checks`）和 E2E 同時跑，E2E 切成 4 份（`e2e (1)`–`e2e (4)`）各用一台機器。
