# browser 介面規範

> 狀態:穩定    規範依據:`actor.ts` / `siteModules.ts`(行號以撰寫當時為準,2026-12-17)

## 1. 用途

仿瀏覽器視窗(或手機、畫板),顯示「網頁素材」(一個放在專案裡的小網頁),腳本可切換版本、換寬度、捲動、點擊、填表單、重新整理;可獨立當演員,也可當 env-tabs 的網頁分頁(`"view": "browser"`)。網頁內容全在素材檔裡,演員不含任何課程內容。

## 2. 使用概況

統計日 2026-12-17,本機資料庫 389 份腳本(含草稿),`stats.json`:

> 2026-12-19 另做過一次較寬的清查(只算有沒有出現,不分動作):已發布腳本有 55 份在 cast 或任何 props 位置(含 phone-frame 的 `props.actor`、env-tabs 分頁)出現 `browser`,草稿 18 份;別名 `env-tabs` 已發布 110、`devtools` 3、`ads-console` 1。下面的數字是 2026-12-17 依動作統計,兩者口徑不同,不能直接相減。

- 獨立當演員:31 份腳本(排除 tech-news 27 份),cast 47 項,步驟 379。
- 動作次數:click 200、site 72、fill 46、scroll 35、width 12、go 10、reload 4。用到的腳本份數(自行統計,去重):click 19、site 19、scroll 13、fill 10、reload 4、width 3、go 3。
- props 次數:`site` 47、`url` 43、`width` 33、`look` 1(`card`,1 份腳本)。cast 另有 `place`(47)、`hidden`(45)。
- 另外 env-tabs 的網頁分頁(約 211 個分頁,194 份腳本)也用 browser,動作寫 `env`;其用法統計見 `../env-tabs/INTERFACE.md`(click 約 1700、scroll 334、site 250、fill 71…)。獨立與 env-tabs 加總,browser 是使用面最廣的子畫面。
- 目標:`sel:*` 約 50 種、`section:*` 4、`addressbar` 2、`viewport` 4;其他目標沒出現。env-tabs 底下另有 `ws:section:*` 16 處。

## 3. props(登場設定)

| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| `site` | string | 無 | 是 | 穩定 | 一開始顯示的網頁版本代號;沒寫或找不到 init 丟錯(訊息列出有哪些版本) | `actor.ts:331-333` |
| `width` | `phone`/`tablet`/`desktop` | `desktop` | 否 | 穩定 | 起始寬度(390 / 768 / 1280 像素);其他值 init 丟錯 | `actor.ts:334-335`、`:262-266` |
| `url` | string | 空字串(2026-12-17 起;原本預設 bakery 路徑已移除,腳本自己寫) | 否 | 穩定 | 網址列文字;頁面裡有 `data-bw-url` 時以頁面為準 | `actor.ts:416`、`:470`、`:496` |
| `look` | `card`/`board` | 無(舊式視窗) | 否 | 穩定(`card`);實驗(`board`) | `card`:網頁照畫面寬度排版、學員可直接捲動點擊,窄畫面只做響應式排版(不自動變手機;要手機外觀用 phone-frame 包覆);`board`:不畫瀏覽器框,鋪淡格線畫布(架構圖用)。其他值 mount 丟錯。env-tabs 的網頁分頁固定傳 `card`(分頁寫 `look: "board"` 才是 board) | `actor.ts:408-415`、`../env-tabs/actor.ts:76-81` |
| `contentMaxWidth` | number(像素) | 無(滿寬) | 否 | 實驗 | 只對 `look: card`:網頁內容欄最大寬度,版面寬度超過它時 `.bw-body` 限寬並置中(視窗仍滿寬);窄畫面不受影響 |
| `fullWidth` | boolean | false | 否 | 實驗 | 只對 `look: card` 且 `width: desktop`:網頁版面寬度等於視窗實際寬度,不封頂 1280(寬視窗不留左右白邊;窄於 1280 行為不變);phone、tablet 維持裝置寬;沒寫維持 1280 上限(其他課不變)。與 `contentMaxWidth`、`maxWidth` 可並用 | `actor.ts` |
| `maxWidth` | number(像素,需 > 0) | 無(維持原行為) | 否 | 實驗 | 只對 `look: card`(非 board):瀏覽器視窗外框(`.bw-window`)最大寬度,超過時鎖在此寬度並靠左(margin-right:auto),窄畫面維持滿寬;以 class `has-max-w` 與 CSS 變數 `--bw-max-w` 實作,優先於 `fill` 的 `max-width:none`。與 `contentMaxWidth`(視窗裡網頁內容欄限寬)是兩件事。非正數 init 丟錯 | `actor.ts`、`actor.css` |
| `chrome` | boolean | `true` | 否 | 實驗 | `false` = 只畫「網頁內容區」:沒有視窗標題列、紅黃綠、分頁標籤、網址列,也沒有視窗外框(邊框、圓角、陰影、最大寬度、置中邊距)與卡片的內距,內容直接貼滿容器、捲動條在容器內側;給外面已經有視窗的地方嵌入用(例如 `mac-screen` 的桌面瀏覽器視窗,2026-12-18)。不是布林 → init 丟錯。以 class `no-chrome` 實作 | `actor.ts`、`actor.css` |
| `fill` | boolean | false | 否 | 實驗 | 只對 `look: card`:視窗不限最大寬度、填滿容器(`max-width:none`,共通 class `fill`);沒寫維持 64em 上限置中 | `actor.ts`、`actor.css` |

README 把 `card` 定為標準呈現(之後的新課一律用);獨立使用的腳本只有 1 份寫 `look`,其餘為舊式視窗,見第 8 節。

### 3.1 stageCues(opt-in,實驗)

`"stageCues": true` 讓獨立的 browser 接手「網頁步驟帶動課程流程」(`stageCues.ts`;沒寫時演員沒有 `signals`、`hear`,行為不變):

- 網頁換步驟(`data-bw-stage`)→ 發互動模式代號 `bw:cue`(= 步驟代號),並回報訊號 `web:stage`(別的演員寫 `cast.<代號>.listens` 聽)。
- 收到 `ai:state`(自己的 cast 寫 `"listens": "<AI 演員代號>"`)→ 點網頁裡 `data-bw-signal="ai-work|ai-ask|ai-stop"` 的元素,發代號 `<步驟>:<狀態>`。
- 別的演員要通知網頁:送 `{ "on": "<代號>", "click": "[data-bw-signal=\"名稱\"]" }`。學員接手中(畫面不照時間軸重畫)這種通知點擊仍會交給網頁;其他點擊照舊不蓋學員的畫面。

### 3.2 followPreview(opt-in,實驗)

`"followPreview": true` 加上 `"listens": "<來源代號>"`(來源是寫了 `bug.site` 的 `editor`,或寫了 `externalPreview: true` 的 `then-now`):browser 當它的預覽,由舞台另外排位(`follow.ts`)。

- `preview:page`(`{site}`)→ 顯示的版本以它為準,蓋過自己的 `site` 狀態(版本不存在就維持原本的)。
- `preview:probe`(`{at,state,part,who}` 或 `null`)→ 在自己上面畫測試游標、遮罩、✓/✗(共用 `live/probe.ts`、`probe.css`);`at` 是網頁裡 `data-v` 的名稱,`"bar"` 是網址列。
- 收到訊號後晚一拍重畫(不在舞台轉發的當下改畫面),拖進度條或匯出影片時可能慢一格。
- 可和 `stageCues` 並用(這兩種訊號以外的照舊交給 stageCues)。沒寫時沒有多出 `hear`,行為不變。

## 3A. region:一個名稱、切換區域(2026-12-19)

腳本的瀏覽器類畫面統一寫演員名稱 `browser`,用 `props.region` 選要開哪個區域;載入腳本時(`loadScript`,`browserRegions.ts`)改寫成實際演員,
舞台、互動點、錄製看到的都是下表右欄的實際演員,所以 DOM 類別 `A-<演員名>`、各演員的動作與目標、既有 CSS/e2e 都不變。

| `region` | 實際演員 | 用途 | 其餘 props |
|---|---|---|---|
| (不寫) / `page` | `browser` | 單純的網頁視窗(桌機畫瀏覽器視窗、手機畫手機) | 本檔第 3 節 |
| `tabs` | `env-tabs` | 分頁環境:每個分頁是網頁 / 終端機 / 對話 / 手機聊天(網頁分頁用的就是本演員的網頁視窗) | `env-tabs/INTERFACE.md` |
| `devtools` | `devtools`(實作在 `devtools/`,2026-12-20 起腳本不能直接寫這個名稱) | 被檢視的網頁加開發者工具面板(Elements / Console / Network);練習面板、AI 助手分頁 | `devtools/INTERFACE.md` |
| `console` | `ads-console` | Google Ads 後台頁,外面包一層瀏覽器視窗(沿用本演員的外框樣式) | `ads-console/model.ts` 的 props |

- 寫法:`{ "actor": "browser", "props": { "region": "tabs", "tabs": [ … ] } }`;`region` 拿掉後,其餘 props 原封交給實際演員。
- 內嵌的演員設定也一樣:phone-frame 等包覆演員的 props,裡面的 `browser + region` 都會改寫。
- `region` 只能選一個(不認得的值或陣列載入時報錯;檢查工具報 `bad-browser-region`)。一個畫面要同時有分頁和開發者工具,目前請用 `tabs` 分頁裡放 `devtools` 之外的內容、或另開一位演員。
- 舊名稱 `env-tabs`、`ads-console` 仍可直接寫(別名),行為與畫面不變;新腳本請寫 `browser + region`。。
- 下游程式若直接讀原始腳本(不經 `loadScript`,例如 `server/cmd/evoleap/scriptoutline.go`),看到的演員名稱是 `browser`,不是實際演員。

## 3B. regions:同一畫面同時開多個區域(2026-12-19,第二階段,實驗)

`region`(單數)是「載入時換成別的演員」,一次只能一個;`regions`(複數)是 browser 本身由區域組成,**同時**開幾個,並排(窄的時候上下排)。
沒寫 `regions` 的 browser 完全照舊;`region` 的改寫、舊名稱別名都不變(`regions.ts` 只在有 `props.regions` 時才動作)。

```json
{ "actor": "browser", "props": { "regions": { "page": { "site": "shop", "url": "shop.example" }, "devtools": { "tab": "network", "open": true } }, "weights": { "page": 3, "devtools": 2 } } }
```

- `regions`:物件 `{ 區域: 該區域演員的 props }`,或陣列 `["page","devtools"]`(都用預設 props)。區域名稱同第 3A 節:`page`(browser)、`tabs`(env-tabs)、`devtools`、`console`(ads-console);devtools 預設 `look: "panel"`(只畫面板,網頁由 `page` 區域畫)。
- `layout`:`auto`(預設,容器寬 ≤ 760px 上下排)、`row`、`column`;`weights`:`{ 區域: 大小比重 }`(預設 page 3、其他 2)。
- 有 `regions` 時,網頁的 props(site、width…)要寫進 `regions.page`;最上層只認 `regions`、`layout`、`weights`。
- 動作:**沒有 `in` 的動作(site、click、fill…)一律是 page 區域的**(所以沒有 page 區域時所有動作都要寫 `in`);動別的區域:`{ "in": "devtools", "do": { "tab": "network" } }`(`do` 是該區域演員的動作;`ms`、`narration` 等共通欄位寫外層)。
- 目標:page 區域原樣(`sel:…`、`window`);其他區域寫 `<區域>/<目標>`,例如 `devtools/panel`、`devtools/tab:network`。
- 整合:動作時間、滑鼠(cursor)、鏡頭建議(autoFocus/cues)、互動點(hotspots)、interrupts、pressClass、press 全部轉給該區域的演員;狀態是各區域狀態的合集。
- 限制:`tabs`、`console` 本身是整個畫面(含自己的視窗外框),和 `page` 並排會有兩層視窗,目前建議只把 `page` + `devtools` 並用;其餘組合可用但版面沒調過。DOM 的根類別是 `A-browser-regions`(不是 `A-browser`),各區域格子裡才是各演員自己的 `A-<演員名>`。

## 3C. 外框模式:別的演員掛 browser 當視窗外框(2026-12-21)

畫面上有瀏覽器視窗的演員不自己畫標題列,改呼叫 `openBrowserShell(元素, 規格)`(`actor.ts`,等於 `mount` 給只在程式裡用的 `props.shell`;腳本不能寫),自己的內容放進內容區。標記與字級在 `shell.ts`,樣式在 `actor.css`(`.A-browser.card.shell`)。

- 規格:`body`(內容 HTML)、`url`、`tab`(沒寫就沒有分頁標籤)、`reload`(重新整理鈕)、`extra`(列右邊的按鈕)。
- 回傳 `window`、`bar`、`view`、`url`、`tab`、`reload` 與 `fit()`(每次 render 呼叫,外框列在舞台上維持網頁大小字級)。
- 內容區的底色用 `--bw-page`;字型、顏色沿用呼叫端,外框列用 browser 自己的。
- 使用中:`devtools`、`ads-console`、`mac-screen`(分頁帶色塊)、`net-trip`(分頁轉圈、打字網址)、`kid-web`、`kid-tree`、`kid-mail`、`lt8-kid-page`、`lt9-wear`、`lt10-magic`、`lt11-helper`。`env-tabs`、`then-now` 本來就掛完整的 browser 演員。
- 不是瀏覽器、沒有改的:`editor`、`finder`、`claude-desktop`、`fc1-terminal`(各是桌面程式)、`desk`(資料夾視窗)、`agent-studio`(網頁製作工具的介面,網址列屬於它的預覽區)。

## 4. 動作(kinds / steps)

值的型別即動作的鍵。狀態都是穩定。對不上(版本不存在、寬度名稱錯誤、型別錯)時 `apply` 丟錯,載入時就指出第幾步。

| 動作 | 欄位 | 時間(ms) | 前置條件 | 錯誤行為 | 狀態 | 依據 |
|---|---|---|---|---|---|---|
| `site` | 版本代號字串 | 600(`look` 非 card 時新頁淡入前 250ms 由 0.15 淡到 1;card 不淡入) | 版本必須存在(且已 `load`) | 非字串或找不到 → 丟錯;成功後從頁首開始、清掉點擊、`loads+1`(等於重新載入) | 穩定 | `actor.ts:342-345`、`:283`、`:604` |
| `width` | `phone`/`tablet`/`desktop` | 1200(`inOutCubic` 插值) | 無 | 其他值 → 丟錯;不重新載入、不清點擊,只重新套用 `@media` | 穩定 | `actor.ts:346-349`、`:581-584` |
| `scroll` | 區塊 id 字串、`"top"`、`"bottom"` 或像素數字 | 1200 | 無 | 其他型別 → 丟錯;**id 找不到時當 0(捲到頁首),不報錯** | 穩定 | `actor.ts:350-353`、`:537-546`、`:657-663` |
| `go` | 區塊 id | 2100(0.8s 滑鼠點下,之後捲動 1.1s) | 導覽裡要有 `a[href="#id"]` 才有滑鼠動畫 | 非字串或空 → 丟錯;沒有那個連結只是滑鼠找不到目標,仍照 id 捲動 | 穩定 | `actor.ts:354-357`、`:390` |
| `click` | CSS 選擇器 | 1300(滑鼠 150 出發、800 點下,點下才生效) | 無 | 空字串 → 丟錯;**選擇器找不到只 `console.warn` 並略過**;取第一個符合的元素 | 穩定 | `actor.ts:358-361`、`:384`、`:624-629` |
| `fill` | `{ "選擇器": "值" }`(值皆字串,至少一欄) | 依內容:700 + 每欄(字數×90 + 350) 到最後再 +300(下拉選單、日期算 1 字) | 無 | 型別不對或空物件 → 丟錯;欄位找不到只 `console.warn` 略過;填完觸發 `input`、`change` | 穩定 | `actor.ts:362-366`、`:299-312`、`:630-641` |
| `reload` | `true` | 1000(蓋白 350ms 時還原頁面) | 無 | 回到剛載入的狀態:清點擊、`loads+1`(捲動位置 `scroll` 不重設) | 穩定 | `actor.ts:367-368`、`:574`、`:606` |

**`probe`(實驗,2026-12-21)**:在網頁上演一輪畫面測試。`{ "probe": { "items": [{ "at": "list", "ok": true }], "each": 900, "wait": 0, "who": "agent", "stopOnFail": false } }`:游標依序移到 `data-v="at"` 的元素(`"bar"` = 網址列),打 ✓/✗;時間 = `wait` + 項數 × `each`(預設 1000)。`who: "agent"` 加灰色遮罩。跑完停在第一個失敗那一項(全過就收掉),直到下一次 `probe`、`site`、`reload`、`click`、`fill`;下一輪的 `wait` 期間仍顯示上一輪的結果;`{ "probe": false }` 收掉。`items` 空、缺 `at`/`ok` → 丟錯;`at` 在網頁裡找不到只是不畫游標。

表單送出(submit)與頁內以外的連結一律不會離開頁面(`actor.ts:423-436`);要演「送出後重新整理」接著寫 `reload`。

共同:`hotspots` 把 `tab` 當成「重新整理」互動熱點(`actor.ts:326-328`)。`cursor` 只有 `click`、`fill`、`go` 有滑鼠(`actor.ts:383-392`);游標型式 `shape`:`fill` 的欄位是 `text`、`go` 的連結是 `pointer`,`click` 不確定目標種類所以不寫(箭頭)。`autoFocus`:`click`/`fill` 看被點元素(`sel:…`)、`site`/`width`/`reload` 看 `content`、其餘看 `viewport`(`actor.ts:377-381`);**放在 env-tabs 裡不生效**(env-tabs 的 `autoFocus` 固定 undefined)。

## 5. 目標(targets)

寫法 `代號:目標`;在 env-tabs 分頁裡是 `env-tabs代號:目標`(轉給目前顯示的網頁分頁)。依據 `actor.ts:672-713`。

| 目標 | 意義 |
|---|---|
| `window` | 瀏覽器框(`.bw-window`) |
| `tab` | 瀏覽器分頁標籤 |
| `addressbar` | 網址列 |
| `content` | 內容區(整塊,含留白) |
| `viewport` | 網頁畫面本身(`.bw-frame`) |
| `section:<id>` | 網頁裡某個 `id` 的元素(`getElementById`) |
| `sel:<css>` | 網頁裡符合選擇器的第一個元素(`querySelector`) |

`section:`、`sel:` 找不到元素、選擇器不合法、元素完全在畫面外,一律回 `null`(不報錯,聚光燈、鏡頭、滑鼠就沒有目標)。元素是用網頁畫面上的「看不見的替身」換算位置(`bw-proxy`,`actor.ts:686-712`),換算依「目前」捲動與縮放,所以**目標存在與否取決於那一格的捲動位置**。

## 6. 狀態與 init/apply

- state:`{ site, width, scroll, clicks[], loads }`(`actor.ts:236-244`)。`clicks` 是自上次載入後做過的 click/fill(選擇器字串或 fill 物件),render 時**依序重播**到頁面上;倒轉或頁面載入次數改變就整頁重新載入再重播(`actor.ts:615-642`)。所以畫面是時間的純函式,但**前提是網頁自己的 script.js 也是決定性的**(見第 8 節)。
- 網頁一律放在 Shadow DOM 裡;`script.js` 以 Shadow DOM 當作它的 `document` 執行,另有第二個參數 `evo`(`evo.mark(el)`／`evo.unmark(el)` 互動提示圈選、`evo.miniShow(容器, 選項)` 在網頁內演一小段真的演員,見 `miniShow.ts`;換頁與演員銷毀時自動清掉),執行失敗只 `console.warn`(`actor.ts:525-533`)。動畫、過場、平滑捲動都被強制關掉(`FREEZE`,`actor.ts:219`)。
- `card` 模式學員接手(`frame.dataset.held`)時 render 不蓋掉他的畫面,放開後重新載入回到講解畫面(`actor.ts:610-613`)。
- 暫態:`page`(目前載入的版本、已重播點擊數)、`scriptY`、`outside` 框外兩塊、`proxies`(`actor.ts:468-515`),不在 state。

### 網頁素材從哪載入(`load`)

演員的 `load: loadSites`(`actor.ts:322`、`:72-101`)在演出前執行:

1. 把整份腳本遞迴走一遍,**任何字串值**只要等於已知的版本代號就算用到(`props.site`、`{ "site": … }` 步驟、env-tabs 的 `tabs[].site`、其他演員帶的設定都算;只比對完整相等的字串,`actor.ts:72-79`)。
2. 內建素材:`src/content/live/<課程>/site/<版本>/` 底下 `index.html`(或 `index.tsx`,取代 `index.html`)、`styles.css`、可選 `script.js`(`actor.ts:56-57`、`:62-68`)。每個版本用 `import.meta.glob` 動態載入(用到才下載)。目前 524 個版本資料夾(450 個 `index.tsx`)。**版本代號跨課程不能重複**(`LOADERS` 以資料夾名稱為鍵,後者覆蓋前者,`actor.ts:59-69`)。
3. 遠端模組(試作,只在開發模式):`/local/site-modules/manifest.json` 清單有的用它(`modules` 釘版本寫在腳本最外層 `"modules": { "名稱": "版本" }`),抓不到、逾時 3 秒、格式不符一律退回內建版(`siteModules.ts:1-95`、`actor.ts:80-92`)。正式站沒有清單,不會多發請求。
4. 版本不存在:`init` 丟「找不到版本」(列出所有版本);版本存在但尚未載入:丟「還沒下載」(`actor.ts:333`)。
5. CSS 處理:`:root`/`html`→`.bw-doc`,`body`→`.bw-body`,`h1`→`[data-h1]`(HTML 的 `<h1>` 改成 `<div data-h1>`,`actor.ts:152-156`);`@media` 依「目前畫面寬度」自己判斷,**只支援 `min-width`/`max-width` 的 px 值用 `and` 連接**,其他條件(`prefers-reduced-motion`、`orientation`、`em` 單位等)載入時丟錯(`actor.ts:159-169`)。

網頁在素材裡可宣告「瀏覽器以外」的東西(只在 `card` 有作用,`actor.ts:32-36`、`:437-453`、`:468-510`、`:554`):

| 標記 | 意義 |
|---|---|
| `data-bw-signal="名稱"` | 收到同名通知(env-tabs 的 `et:signal`、`ai-work`/`ai-ask`/`ai-stop`)時被點一下 |
| `data-bw-press="名稱"` | 學員點了它 = 點同一個 slot 內 `data-t="名稱"` 的按鈕(例如 env-tabs 的 `et:pane:…`、`et:run:…`);找不到按鈕沒反應 |
| `data-bw-url="…"` | 網址列改顯示這個值(沒有就用 `props.url`) |
| `data-bw-outside="above"/"below"` | 這塊改畫在瀏覽器框上方/下方(鏡像,樣式同一份 `styles.css`) |
| `data-bw-stage="代號"` | 走到主幹哪一步,往外發 `bw:stage`(env-tabs 的 `props.stages` 用) |

## 7. 最小範例

```json
{
  "cast": {
    "web": { "actor": "browser", "props": { "site": "v1", "width": "desktop", "url": "https://example.com" }, "place": "window" }
  },
  "steps": [
    { "show": "web" },
    { "scroll": "faq", "focus": "web:section:faq", "narration": "往下看常見問題" },
    { "click": "summary", "focus": "web:sel:summary" },
    { "fill": { "#phone": "0912", "#slot": "evening" } },
    { "width": "phone" },
    { "site": "v2" }
  ]
}
```

## 8. 隱性依賴與危險點

1. **找不到就悄悄略過**:`click`、`fill` 的選擇器找不到只在主控台 `console.warn`(`actor.ts:629`、`:634`);`scroll`/`go` 的 id 不存在當成 0(捲到頁首,`actor.ts:542`);`section:`/`sel:` 目標找不到回 null。載入時的 apply 只驗型別,**不驗頁面裡有沒有那個元素**。素材改版後(改 id、class),腳本不報錯但畫面不動。
2. **`h1` 被改寫成 `[data-h1]`**:頁面 CSS、HTML 裡的 `h1` 被換掉(`actor.ts:152-156`),所以腳本寫 `sel:h1` 或 `click: "h1"` 會找不到;實際腳本寫 `sel:[data-h1]`(1 份)。這是靠改寫成立的隱性約定,文件(檔頭註解)沒寫。
3. **`@media` 條件受限**:素材 CSS 用了不支援的媒體條件,載入(或第一次 prepare)就丟錯(`actor.ts:164`);React 版(`index.tsx`)要在 `load` 階段先轉成 HTML,元件內不能用 state、effect(`actor.ts:6`、`:184-193`)。
4. **畫面是時間的純函式,但取決於素材的 script.js**:`click` 以重播實現,若 script.js 用 `setTimeout`/`setInterval`/`Date.now`,重播與倒轉結果會不同。現有素材已有這種寫法:`launch/site/dnsl-book/script.js:17`(計時器)、`launch/site/lp24-arch/script.js:68`、`:236`(`setTimeout`、`Date.now`、`matchMedia`)、`full-course/site/fs27-4a-gads/script.js:44`、`launch/site/lp27-secret/script.js`。`document.body`/`document.documentElement` 在 Shadow DOM 的 `document` 上沒有(`pageDoc` 代理 Shadow root),script.js 用了會在 `console.warn` 後整段中止(`actor.ts:455-461`、`:528-533`)。
5. **版本代號全域唯一、靠字串比對載入**:任何位置的字串值只要等於版本代號就觸發下載(`actor.ts:75`);版本代號與資料夾名稱相同,兩門課取同名後者覆蓋前者(`actor.ts:62-68`)。腳本裡的普通文字若恰好等於某版本代號(例如 `"v1"`)也會多下載一份(無害,但多一次請求)。
6. **(已處理,2026-12-17)** 原本含課程資訊的預設值:`url` 預設 bakery 路徑與分頁標題後備字串「小森烘焙」都已移除(沒寫就空白)。依賴它們的 5 份腳本(`claude-code/resume`(草稿)、`demo/blocking-demo`、`l0/0.2-site`、`l1/1.0-order`、`vibe-coding/4.2`)已在本機補上 `url`;標題後備只有 `l0/site/intro1`、`intro2` 兩個沒有 `<title>` 的版本會受影響,目前沒有腳本使用。
7. **`look` 沒寫是舊式視窗**:獨立使用的 31 份腳本只有 1 份寫 `look: "card"`;其他走舊式「縮放進視窗」的版面(`card` 才依螢幕寬度排版、`data-bw-*` 才有作用、學員才能接手,`actor.ts:408-415`、`:31-36`)。同一個素材在 card 與舊式下版面不同(寬度計算差異,`actor.ts:589-596`)。
8. **`width` 在 card 模式不是真正的寬度**:card 的寬度取畫面寬與裝置寬較小者(`phone` 最大 390、`tablet` 最大 768,桌面不設上限);桌面寬度不另外放寬。`@media` 條件用的是這個實際寬度。
9. **`reload`/`site` 不重設 `width`**;`reload` 不重設 `scroll`(`actor.ts:344`、`:368`)。`site` 換版本才回頁首。
10. **`data-bw-press` 依賴舞台的 DOM 結構**:用 `root.closest('.slot')?.querySelector('[data-t="…"]')` 找按鈕(`actor.ts:441`),且只處理真人點擊或轉送事件(`isTrusted`/`isForwarded`);腳本與素材改 slot 結構會悄悄失效。
11. **env-tabs 不用 browser 的 `autoFocus` 與 `hotspots`**:在 env-tabs 分頁裡 `click`/`fill` 沒有自動鏡頭。
12. **`siteModules`**:遠端模組網址必須在同源 `/local/site-modules/` 底下且副檔名 `.js`,否則改用內建版並警告(`siteModules.ts:36-43`)。

## 9. 異動紀錄

。畫面、動作、目標、DOM 類別 `A-devtools` 都不變。
- 2026-12-19:新增 `props.regions` 多區域模式(第 3B 節,`regions.ts`):同一畫面同時開 page + devtools 等區域,動作用 `in`/`do` 指向區域,目標用 `<區域>/<目標>`;舊寫法與 `region` 不受影響。
- 2026-12-19:新增 `props.region`(`page`/`tabs`/`devtools`/`console`):一個演員名稱切換區域,載入腳本時改寫成 `browser`/`env-tabs`/`devtools`/`ads-console`(第 3A 節);沒寫 region 的腳本完全不受影響。
- 2026-12-17:首次撰寫本規範(依程式現況,未改程式)。
- 2026-12-17:向下相容:`look: "card"` 畫成手機還是瀏覽器視窗,在 flat 舞台(腳本 `"stage": "flat"`)裡看安全區寬度(< 640px 是手機),不讀視窗大小;不在 flat 舞台裡仍是視窗短邊 < 600px。

## 機器可讀規範(給 check-script-interface.mjs)

```interface-spec
{
  "actor": "browser",
  "status": "stable",
  "props": { "site": "stable", "width": "stable", "url": "stable", "look": "stable", "fill": "experimental", "contentMaxWidth": "experimental", "fullWidth": "experimental", "maxWidth": "experimental", "chrome": "experimental", "stageCues": "experimental", "followPreview": "experimental", "regions": "experimental", "layout": "experimental", "weights": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": {
    "site": { "status": "stable", "fields": [] },
    "width": { "status": "stable", "fields": [] },
    "scroll": { "status": "stable", "fields": [] },
    "go": { "status": "stable", "fields": [] },
    "click": { "status": "stable", "fields": [] },
    "fill": { "status": "stable", "fields": [] },
    "reload": { "status": "stable", "fields": [] },
    "probe": { "status": "experimental", "fields": [] },
    "in": { "status": "experimental", "fields": ["do"] }
  },
  "targets": ["window", "tab", "addressbar", "content", "viewport", "section:*", "sel:*", "devtools/*", "tabs/*", "console/*"],
  "targetsOpen": false
}
```

| 2026-12-18 | — | **移除窄畫面自動變手機**(破壞性):`look: card` 不再在窄畫面(安全區 < 640px / 短邊 < 600px)自動套手機外框、動態島、9:41 狀態列、Home 指示條、「網頁至少 320 寬再縮放」的排版;窄畫面只做響應式排版,網頁依真實寬度排。手機外觀改由新演員 `phone-frame` 包覆(`props: { actor: "browser", props }`,動作寫成 `{ "inner": … }`)。`chrome: false` 同時不再需要排除手機分支。需要手機外框的腳本要先遷移再部署 |
