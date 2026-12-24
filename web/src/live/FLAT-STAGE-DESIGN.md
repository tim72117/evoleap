# 乾淨無縮放的舞台(flat stage)設計與盤點

> **2026-12-21 提醒**:本文 §1~§6 是 2026-12-17~18 的調查與設計稿,當時的 `ai-float` 已於 2026-12-20 整個移除,改由 `actors/ai-assistant/`(AI 面板與流程)加舞台工具列(`stageToolbar.ts`、`.st-bar`)取代,現況見 §7.5~§7.8。文中 `ai-float/...` 的檔案路徑、行號、`.A-ai-float`、`--af-reserve` 等都是**歷史記錄**,那些檔案已不存在。

狀態:**設計稿,尚未實作**(歷史;§7 起已實作)。本文只做讀程式盤點與設計,沒有改任何程式、腳本或資料庫。
來源需求(使用者原話):「加入一個乾淨無縮放的舞台,指定一個顯示安全區,互動式的腳本統一用這個舞台」。
所有位置寫成 `檔案:行`,路徑相對於 `web/`(行號為 2026-12-17 工作目錄的內容,含他人未提交異動)。

---

## 1. 現況盤點:互動式課程有幾條渲染路徑

結論:**5 條路徑 + 2 個版面變體**。排版規則(尺寸、字級、留白、安全區)分散在 CSS、`webSize.ts`、`StaticActor.tsx`、各演員自己的程式裡,沒有一個共同的「可用矩形」。

### 1.1 入口(誰決定走哪條)

| 事實 | 位置 |
|---|---|
| 軟體課單課路由一律進 `InteractiveLessonPage` | `src/courses/routes.tsx:95` |
| 其他主題課(web/launch/print3d/onagent/profit)進 `TopicScenePage`,各主題 `interaction` 決定 `'static'`/`'stage'`/`undefined` | `src/home/TopicScenePage.tsx:36-74`、掛載 `:116-120` |
| 靜態互動 vs 推到主畫面:`interaction={selfContained ? 'static' : 'stage'}` | `src/courses/InteractiveLessonPage.tsx:147` |
| 「自帶互動」判斷 = 有 `page` 演員 或 整課每位演員 `look:'card'` | `src/courses/InteractiveLessonPage.tsx:67-70` |
| 前端加互動點的舊課(l0 的 0.0/0.1/0.2/intro)寫死在表裡,自帶互動時不套 | `src/courses/InteractiveLessonPage.tsx:28-33,73-75` |
| 自帶互動的課拿掉 camera 與 focus(`noZoom`) | `src/courses/InteractiveLessonPage.tsx:37-64` |
| 頁面層的 live 判斷(中央不放大播放鍵等)是另一份相同條件的重複實作 | `src/studio/interactive/InteractiveScenePage.tsx:799` |
| 影片式播放(不互動):`LivePlayer`、`PromoPlayer`、`GitPracticePage` 都直接 `mountShell` | `src/courses/LivePlayer.tsx:92`、`src/record/PromoPlayer.tsx:51`、`src/gitPractice/GitPracticePage.tsx:96` |

### 1.2 五條路徑

| 路徑 | 做法 | 尺寸/縮放 | 主要檔案與關鍵行 |
|---|---|---|---|
| **R1 縮放舞台(影片式)** | 外殼 `mountShell` 的 `.vp-canvas` 是固定 1920x1080(直式 1080x1920),用 `transform: translate(...) scale(s)` 等比縮放到容器;鏡頭 `.st-cam` 再做 transform;演員用 px 或 `--u`(18px,直式 24px)排版 | **縮放**,演員座標在 1920x1080 | `src/live/shell.ts:275-283`(fit)、`src/live/shell.css:33-34`(`.vp-canvas`)、`src/live/stage.css:3-25`(`.live-stage`、`--u:18px`、`.st-cam`)、`src/live/stage.ts:135`(`.st-cam`)、`:781`(鏡頭 transform)、`src/live/place.ts:12-39`(PLACES 位置表) |
| **R2 推到主畫面(interaction='stage')** | 互動點出現時把演員放進 `.pushLayer` 疊在縮放舞台上,選項是演員身上的按鈕 | **縮放**(仍是 R1 的畫布) | `src/studio/interactive/InteractiveScenePage.tsx:348-351`(pushLayer)、`:604`(pushed)、`src/studio/interactive/ActorPush.tsx`、CSS `InteractiveScenePage.module.css:716`(.pushLayer) |
| **R3 疊層靜態演員(interaction='static')** | 互動點出現時,在**舞台之外**另掛一個不縮放的 `StaticActor` 層(`.staticLayer` 絕對定位,`createStage(canvas)` 另建一個小舞台);底下縮放舞台以 `opacity:0` 藏起來;播放器控制列、字幕疊在上面 | **不縮放**(真實 CSS px),寬度上限來自腳本 `place.w`;`.staticRoot` 的 `--u` 用 `clamp(9px, 2.3cqw, 18px)`,`--actor-font:16px` | `src/studio/interactive/StaticActor.tsx:930-1021`(掛載、`maxWidth`、`placeOf`)、`:1178`(層 DOM)、`:1189-1191`(host/root)、`InteractiveScenePage.module.css:380-388`(.staticLayer)、`:402-409`(下方預留 104px、字幕)、`:416-419`(藏主舞台)、`:435-444`(container-type 與 `--u`、`--actor-font`)、`:446-455`(.staticHost) |
| **R4 整課網頁大小(allLive / look:'card')** | 舞台仍縮放,但每位演員 `props.look:'card'`:`webSize()` 把字級除掉縮放倍率(螢幕上維持 16~18px,上限 `MAX_PX=16`),頂端用量測的 `[data-page-back]` 底緣 + `safe-area-inset-top` + 64 讓開;舞台標 `root.dataset.allLive`,`freePress.ts` 把點空白轉給播放器;頁面標 `.liveLesson`(中央不放大播放鍵、膠囊鈕) | **縮放畫布 + 反向放大字級**(版面座標仍在 1920x1080 內) | `src/live/webSize.ts:11,32-37,42-76`、`src/live/stage.ts:358-365`(allLive、free)、`src/studio/interactive/freePress.ts:20-21,99-108,182`、`InteractiveScenePage.tsx:799`、`InteractiveScenePage.module.css:1496-1501`(.liveLesson) |
| **R5 嵌入小播放器(embed)** | 首頁展示用:16:9(直式 9:16)盒子,題目放盒子下方;`.embed .staticLayer {inset:0; padding:0}` | 盒內縮放舞台,疊層同 R3 | `InteractiveScenePage.tsx:765-794`、`InteractiveScenePage.module.css:21-33,80-93,422-432`、`src/home/ShowcasePage.tsx:63` |

### 1.3 兩個版面變體(掛在 R2~R4 上)

- **V1 手機直拿 `phoneBare`**:`compact = !embed && ((portrait && narrow(<=820)) || phoneLandscape)`,鋪滿並讓出底部固定工具列 `--tool-h: calc(56px + env(safe-area-inset-bottom))`,頂端 `top: env(safe-area-inset-top)`。`InteractiveScenePage.tsx:129-134`、`InteractiveScenePage.module.css:1264-1265,1271-1272,1305`。
- **V2 段落進度 `phased`**:腳本有 `phases` 時,舞台與 `.staticLayer` 的 `top` 改為 `var(--phase-bottom, 100px)`,PhaseBar 用 `getBoundingClientRect` 量標題列與右上角按鈕再寫 `--phase-top/--phase-bottom`。`InteractiveScenePage.module.css:1522-1537`、`src/studio/interactive/PhaseBar.tsx:13-29`、`PhaseBar.module.css:2-3`(寬 `min(880px,100%)`)。

### 1.4 各路徑如何決定「安全區」(逐項)

| 項目 | R1 縮放舞台 | R3 疊層靜態 | R4 allLive | 手機(V1) |
|---|---|---|---|---|
| 上方標題列 | 舞台無;播放頁 `.head` 絕對定位 `top:12px`(`InteractiveScenePage.module.css:154-168`) | `.staticLayer` `padding: 60px 24px 24px`(`:386`) | `webSize` 量返回鈕底緣+12 或 `safeTop()+64`(`webSize.ts:6,33-37`) | `.head` 同上,`.phoneBare` 整頁 `top: env(safe-area-inset-top)`(`:1264`) |
| 上方進度條 | 無 | `.phased .staticLayer {top: var(--phase-bottom,100px); padding-top:4px}`(`:1524-1530`) | `.phased .box {top:…}`(`:1523`);舞台縮放後 webSize 的 `floorY` 不知道進度條,兩套各自讓 | `.phased.phoneBare.staticOn .staticLayer.withRail {top:…}`(`:1525`) |
| 下方控制列 | 外殼畫在畫面下緣,鏡頭目標下緣最多 68%(README `2.1`) | `bottom: max(var(--vp-inset-bottom), 104px)`(`:402-404`) | `--bar-zone: 72px`;`.vp-float` 控制列(`shell.css:229-245`) | `--bar-zone: calc(60px + env(safe-area-inset-bottom))`、`--vp-inset-bottom`(`:838-846`) |
| 字幕 | `.vp-caption`(`shell.css:220-227,258-266`) | 互動時字幕固定 `bottom:66px !important`(`:405-409`) | 同 R1 | `--vp-inset-bottom` 避開播放條 |
| 左右工具欄 | 無 | `.staticRail` 絕對定位 left 8px、72px 寬;寬度預留常數 `RAIL_SPACE=84`、`RAIL_STACK_BELOW=700`(`StaticActor.tsx:35-36`、`InteractiveScenePage.module.css:464-473,514-532`);ai-float 時 `.staticLayer` 左右 padding 清 0(`:412`) | ai-float 的 `.af-bar` 右緣 `right:max(0.4em, env(safe-area-inset-right))`((已移除)`ai-float/actor.css:29`) | 同左,窄時按鈕列改橫排於卡片上方(`@container max-width:700px`) |
| 窄畫面抽屜 | — | ai-float 面板 `@container (max-width:640px)` 變底部抽屜、高 82%((已移除)`ai-float/actor.css:61-64`);env-tabs 同(`env-tabs/actor.css:53-55`) | 同 | 同 |
| `safe-area-inset-*` | `shell.css:29-30,245` 只有全螢幕時用 | 頁面只有底部的 `.modes`、`.bareBar`、`.momentPop`、`.resumeAt` 用(`:841,846,928-929,1045-1046,1264-1272,1500,1514`);**`.staticLayer` 本身沒有用 `env()`** | `webSize.ts:25` 用探針量 `safe-area-inset-top` | 見左 |
| `--af-reserve`(工具欄佔的寬) | — | `ai-float/actor.ts:272-281` 量 `bar.offsetWidth+14` 與 `document.documentElement.clientWidth`,寫成 `max(1em, calc(Npx + env(safe-area-inset-right)))`;(已移除)`ai-float/actor.css:20-23,45,51,62-63`、`env-tabs/actor.css:53,55`、`then-now/actor.css:276-278` 讀它 | 同 | 同 |

### 1.5 不一致與已知問題(給設計用的證據)

1. **窄畫面門檻不統一**:600(`InteractiveScenePage.module.css:1026,1136,1163…`)、640(ai-float container query (已移除)`ai-float/actor.css:60`、`:600` 在 css:600)、700(`RAIL_STACK_BELOW` `StaticActor.tsx:36`、`.modes` `css:1518`)、820(`useMedia('(max-width: 820px)')` `InteractiveScenePage.tsx:129`、css:54,838)、500 高(`phoneLandscape` `:131`)、播放器 compact 560(`shell.ts:283`)。
2. **演員自己量視窗**(違反「演員拿安全區矩形」):`browser/actor.ts:559`(`Math.min(window.innerWidth, window.innerHeight) < 600` 決定畫成手機)、`claude-desktop/actor.ts:621-624`(同樣 600 與 `innerWidth >= 900`)、`ai-float/actor.ts:276`(`documentElement.clientWidth`)、`webSize.ts:11`(`webFontPx` 用 `innerWidth`)。
3. **標題列/進度條的讓位有兩套**:R4 用 `webSize` 量返回鈕(`webSize.ts:33-37`),R3 用 CSS 固定 60px/`--phase-bottom`(`css:386,1524`);R4 的 PhaseBar 讓位只靠 `.phased .box {top}`,與 `webSize` 的 `paddingTop` 疊加。
4. **字級兩套**:R3 `--actor-font:16px`、`--u: clamp(9px,2.3cqw,18px)`(`css:439-444`);R4 `fontSize = min(webFontPx,16)/scale`(`webSize.ts:49`);旁邊的卡片 `--u:11px`(`css:594-597`)。
5. **R3 內仍有縮放**:`fixedSize`(3D 列印等)與 `matchVideo`+`selfPress` 的 `zoomed` 在 R3 內用 `transform: scale`(`StaticActor.tsx:962-1015`),所以「疊層=不縮放」並不完全成立。
6. **最大寬度**:R3 用腳本 `place.w`(如 window 1728、left 1100、right 620)當 `maxWidth`(`StaticActor.tsx:937-941`),跟影片版面綁在一起;`asPage` 時另用 `PAGE_WIDTH=640` 與 `matchVideoWidth`(`:33,951-961`)。
7. **ISS-37 全文本機讀不到**(omixor-local 連線失敗),僅能以 software 1.2 的修法 commit `43b2814`(v0.91.0)的改動推斷:`StaticActor.tsx` 新增 `watchRef`(互動模式中照腳本播的段落,`cue.watch`)、`ai-float` `props.toolbar:'used'`、`.af-bar[hidden]{display:none}`((已移除)`ai-float/actor.css` 末行)、`.et-views[hidden]{display:none}`(`env-tabs/actor.css`)、`PhaseBar` 寬度 520→880、手機草稿切換時標題讓位(`InteractiveScenePage.module.css:1060-1063`)。**需要使用者確認 ISS-37 原文,才能逐條對照本設計是否涵蓋。**

---

## 2. 互動式腳本清單(引用 `FLAT-STAGE-SCRIPTS.md`)

完整清單、課號對照、cue 代號、B 層 205 份總表在 `src/live/FLAT-STAGE-SCRIPTS.md`(資料來源:本機資料庫,已發布 434、草稿 119,去 voice/mix 後 389 份有 steps)。這裡只引用數字並補上「渲染路徑」對照。

| 層 | 份數 | 定義 | 渲染路徑(依程式判斷) |
|---|---|---|---|
| A 互動模式(demo 項目有 `cue`) | **10**(目前已發布且有 cue 只有 4 份;6 份僅草稿有 cue) | 控制列有「自動播放/互動」(`InteractiveScenePage.tsx:617`) | 全部是 R3:cast 只有 `env-tabs`/`ai-float`/`then-now`/`arch-map`,這些都宣告 `page`(`env-tabs/actor.ts:91-93`、`ai-float/actor.ts:31-33`、`then-now/actor.ts:273`)→ `hasPageActor` 為真 → `interaction='static'`(`InteractiveLessonPage.tsx:67,147`) |
| B live + demo、無 cue | **205**(env-tabs 192、ai-float>env-tabs 3、fc2-git 3、workspace 2、devtools 2、agent-loop 1、print3d-layers 1、then-now 1) | `checkpoint live:true` + `demo` | R3(上述演員都有 `page`/`selfPress`);`print3d-layers` 是 `fixedSize`(`print3d-layers/actor.ts:134`),R3 內自帶縮放(§1.5-5) |
| C 只有 `interact` | **3**(`life-tools/T1.2`、`T2.2` 未掛課;`web/1.1` 掛網頁怎麼運作 1.1) | 舊式 spots 互動點 | `web/1.1` 走 `TopicScenePage` web 主題(`WEB_STATIC_LESSONS` 才是 static,`TopicScenePage.tsx:63-66`);life-tools 兩份用絕對矩形、blocking、camera:auto,與 flat 衝突最大 |
| 非互動 | 171 | 兒童課、reel、actors 試看等 | R1(不受影響);兒童課走 KidsPlayer |

A 層 10 份(課號請以 `FLAT-STAGE-SCRIPTS.md` §2 為準):如何獲利 1.12-ai(`full-course/27.4-ai.json`)、做出自己的軟體 1.1(`l0/0.intro.json`)、從做好到上線 2.2(`launch/1.1.json`,草稿)、從做好到上線 1.1/軟體 3.3(`launch/1.2.json`,草稿)、1.3(`launch/1.5.json`)、1.4(`launch/1.6.json`)、1.5(`launch/1.7.json`)、2.1(`launch/2.3.json`)、2.3(`launch/2.7.json`,草稿)、軟體 1.2(`vibe-coding/4.2.json`)。

對設計的含意(已從盤點確認):
- A+B 共 215 份幾乎全是 `env-tabs`(192+9)或 `ai-float` 包 `env-tabs`/`ads-console`/`then-now`;**沒有任何互動式腳本把 `browser`/`claude-desktop` 當獨立演員**(`FLAT-STAGE-SCRIPTS.md` §3.1),所以 `browser/actor.ts:559`、`claude-desktop/actor.ts:621-624` 的視窗量測雖然違規,但在 env-tabs 內的實例才是主要影響面(env-tabs 內嵌它們)。
- `place` 只有 `window`/`full`/未寫(預設 window),A 層沒有 px 矩形、沒有 portrait;只有 `print3d/1.1`、`l0/0.intro-draft`(B 層)與 C 層 3 份用方向分寫/矩形 → `placeFlat()` 只要先支援關鍵字 `window`/`full`,矩形留待後續。
- `camera:"auto"` 在 A 層有 5 份(`l0/0.intro`、`launch/1.5`、`1.6`、`1.7`、`vibe-coding/4.2`);互動課頁本來就對自帶互動腳本套 `noZoom`(`InteractiveLessonPage.tsx:59`),flat 沿用即可。
- `phases`:A 層 8 份有(需要 PhaseBar 安全區);B 層 0 份。
- `stage.focus` 全是整個演員 key(沒有 `演員:目標`),flat 的對應(「該演員占滿安全區」)不需要處理子目標。
- 6 份腳本(`launch/1.1`、`1.2`、`1.5`、`1.6`、`1.7`、`2.7`)已發布版是 B 層、草稿是 A 層:發布草稿前後渲染路徑一樣(都是 R3),只差互動模式切換。
- `launch/1.2.json` 被 launch 1.1 與 software 3.3 共用,加欄位時兩課一起受影響。

程式端判定規則(供盤點檔對照):互動點 `live`/`demo`/`interact`(`scene.ts:25-27,102-116`);`cue`(`InteractiveScenePage.tsx:617`);自帶互動(`InteractiveLessonPage.tsx:67-70`)。宣告 `page`/`selfPress` 的演員目錄 23 個(`src/live/actors/*/actor.ts`)。

---

## 3. 設計:flat stage(網頁舞台)

### 3.1 目標與不變量

1. **完全不用 `transform: scale`**,以真實 CSS px 排版;容器是整個視窗內容區(`position: fixed; inset: 0`,目前 `.page` 已是如此,`InteractiveScenePage.module.css:12-14`)。
2. 舞台對演員只提供**一個「安全區矩形」**;所有頁面層元素(標題列、PhaseBar、控制列、字幕、工具欄、手機底部工具列、`env(safe-area-inset-*)`)**由舞台統一保留空間**,演員與課程頁都不再各自量測視窗。
3. 腳本只宣告「額外」的安全區需求(最大寬度、額外內距、是否要工具欄空間);沒寫就用舞台預設,所以既有腳本不用為了安全區改內容。
4. 框架與演員不得含課程個別資訊(INTERFACE-POLICY §7);安全區是舞台屬性,不是演員 props。
5. 舊影片式腳本(R1)完全不受影響。

### 3.2 DOM 與 CSS 變數(新增 `src/live/flatStage.css`/`flatStage.ts`,命名暫定)

```
.fs-root            position:fixed; inset:0                         ← 整個視窗內容區(取代 .page 的版面職責)
 ├ .fs-chrome       標題列、PhaseBar、右上角按鈕、控制列、字幕、工具欄(絕對定位,不佔 .fs-safe 的座標)
 └ .fs-safe         安全區矩形;container-type: size; container-name: fs
     └ .fs-cast     演員 slot(等同現在的 .staticLayer > .staticHost)
```

由 `.fs-root` 計算並提供(全是 CSS 自訂屬性,沒有 JS 量視窗):

| 變數 | 意義 | 預設來源 |
|---|---|---|
| `--fs-top` | 上緣保留 = `env(safe-area-inset-top)` + 標題列高 + (有 phases 時)進度列高 | 標題列高取代 `.staticLayer` 的 `60px`(`css:386`)與 `webSize` 的 `SAFE_TOP=64`(`webSize.ts:6`);進度列沿用 PhaseBar 量到的 `--phase-bottom`(`PhaseBar.tsx:21-23`)改名吸收 |
| `--fs-bottom` | 下緣保留 = 控制列區 + 字幕區 + `env(safe-area-inset-bottom)`;手機為 `--tool-h` | 取代 `max(var(--vp-inset-bottom),104px)`(`css:402-404`)、`--bar-zone`、`--tool-h`(`css:130,841,1264`) |
| `--fs-left` / `--fs-right` | 左右保留 = `env(safe-area-inset-left/right)` + 左側按鈕列(`.staticRail`,`RAIL_SPACE`)+ 右側工具欄(ai-float `--af-reserve`) | 見 3.5 |
| `--fs-max-w` | 內容最大寬(可由腳本覆寫),置中 `margin-inline:auto` | 取代 `maxWidth = place.w`(`StaticActor.tsx:937-941`)與 `PAGE_WIDTH`(`:33`) |
| `--fs-w` / `--fs-h` | 安全區實際寬高(px,由 ResizeObserver 一處更新,或讓演員直接用 `cqw/cqh`) | 取代各演員讀 `window.innerWidth` |
| `--fs-narrow` | 窄畫面旗標(見 3.4) | 取代散落的 600/640/700/820 |

演員取得安全區的方式(擇一或並用,演員**不得**用 `window.*`):
- **CSS**:`container-type: size` 讓演員 CSS 直接用 `@container fs (max-width: …)`、`cqw/cqh`。目前 `.staticLayer` 已有 `container-type: inline-size`(`css:435-437`),ai-float 與 env-tabs 已經在用 container query((已移除)`ai-float/actor.css:60,66`),所以是自然延伸。
- **JS**:`ctx`/mount 參數新增 `safe: { w, h, narrow, phone }`(從 `.fs-safe` 的 `ResizeObserver` 取),`browser`、`claude-desktop` 用它取代 `window.innerWidth`(`browser/actor.ts:559`、`claude-desktop/actor.ts:621-624`)。

### 3.3 腳本宣告(新增頂層欄位,向下相容)

```jsonc
{
  "stage": "flat",                       // 明示走 flat stage;"scaled" 明示走縮放舞台;不寫 = auto(見 3.6)
  "safeArea": {                          // 全部選填;單位 px,或 "auto"
    "maxWidth": 1200,                    // 內容最大寬,置中;預設 auto = 不限(取安全區寬)
    "inset": { "top": 0, "right": 0, "bottom": 0, "left": 0 },   // 額外內距,疊加在舞台自動保留之上
    "reserve": { "tools": "auto" }       // 右側工具欄:auto = 有 ai-assistant 且工具列顯示時才保留;"none" = 不保留
  }
}
```

- `StageScript` 型別新增 `stage?: 'flat' | 'scaled'`、`safeArea?: {...}`(`src/live/types.ts:81-92`);`scene.ts` 驗證欄位(未知鍵拋錯,遵循現有的錯誤風格,如 `scene.ts:114`);`check-script-interface.mjs` 新增頂層欄位檢查。
- 舞台自動保留的項目**腳本不用寫**:標題列、PhaseBar(`phases` 有寫才佔)、控制列與字幕、手機底部工具列、`env(safe-area-inset-*)`、左側按鈕列(演員有 `controls` 時)。
- 只有 `safeArea.maxWidth/inset/reserve` 是腳本層級的覆寫;**不放 per-演員**(不同演員要不同寬度,用演員自己的 `place` 在安全區內分配)。

**已實作:右側浮動工具列的保留(2026-12-18)**——`flatStage.css` 的 `.fs-root` 新增 `--fs-rail-w`(rail 寬,見 7.5;原 `--fs-tools-w` 已由舞台定值取代)、`--fs-tools-on`(1 或 0)、`--fs-tools`(兩者相乘);`.fs-safe` 的右緣 = `max(--fs-right + --fs-tools, 置中邊界)`。腳本 `safeArea.reserve.tools`:`"auto"`(預設)保留,`"none"` 不保留(`flatVars` 輸出 `--fs-tools-on: 0`;`checkFlatSpec`、`check-script-interface.mjs` 驗證)。工具列(`.fs-root .A-ai-float .af-bar`)貼安全區右緣外的那一條,演員拿到的安全區不含工具列;ai-float 在 flat 下 `--af-reserve` 固定 `1em`、`--af-reserve-base` 為 `0px`,不再重複讓位。`toolsReserved(fsRoot)`(flatStage.ts)讓演員讀這個設定。

**(歷史)ai-float 工具停靠(2026-12-18;現由舞台的 dock 版位與工具列接手,見 §7.8)**——獨立工具的面板可用 `toolDock` 飛到展示區:flat 舞台的展示區就是 `.fs-safe`(含 `safeArea.maxWidth`、`inset`;右側工具列預留 `--fs-tools` 已經從安全區扣掉,不再重複扣;`reserve.tools` 為 `"none"` 時基底多拿空間,見 §7.8)。規則細節見 `actors/ai-assistant/INTERFACE.md` 與 §7.7。

### 3.4 窄畫面與手機收斂規則(統一門檻)

統一成**兩個**語意,而不是現在的 560/600/640/700/820 混用(§1.5-1):

| 語意 | 條件(以 **安全區容器**量,不是視窗) | 行為 |
|---|---|---|
| `narrow` | 安全區寬 < 640px | 左側按鈕列改橫排於上方(現 `@container max-width:700px`,`css:514`);ai-float/env-tabs 面板變底部抽屜(現 (已移除)`ai-float/actor.css:60-64`);`--fs-max-w` 失效改滿寬;演員 `--u` 用 `cqw` 縮 |
| `phone` | `narrow` 且(觸控或短邊 < 600) | 底部固定工具列(現 `.bareBar`,`css:1271`)並保留 `--fs-bottom = --tool-h`;標題列單行省略;PhaseBar 改為上方一排(現 `.phoneBare.staticOn .staticLayer.withRail` 的處理) |

- `env(safe-area-inset-*)` 一律只在 `.fs-root` 的四個保留值裡出現一次(`max(基本值, env(...))`),頁面其他元素與演員不再自己寫 `env()`(現在散在 `css:841,846,928,1045,1264,1272,1500,1514` 與 `ai-float/actor.ts:278,281`)。
- 手機瀏覽器網址列伸縮:`.fs-root` 用 `inset:0` 搭配 `height:100dvh` 備援,`visualViewport` resize 時只更新 `--fs-*`,不重掛演員(避免「跳段不重置」類問題,見 §5)。

### 3.5 與既有概念的對應

| 既有概念 | 在 flat stage 的對應 |
|---|---|
| `cast.place`(window/full/left/right/center,`place.ts:12-39`) | 語意名稱保留,但換算的基準從「1920x1080 的 px」改成「**安全區的比例**」:`full` = 整個安全區;`window` = 安全區置中、寬 ≤ `--fs-max-w`、四邊內縮約 5%;`left`/`right` = 左右分欄(窄時上下);`center` = 置中固定寬。`{x,y,w,h}` 的 px 寫法在 flat 下解讀為安全區 px(超出時夾進安全區)。新增 `placeFlat()`(與 `placeOf` 並存,不改現有函式) |
| `camera: "auto"`、`focus` | **flat 不支援鏡頭推近**:載入時等同現在 `noZoom`(`InteractiveLessonPage.tsx:37-50`),`focus` 的「演員自己的動作」例外照舊。`stage.focus`(互動點的主角演員)改為「該演員獲得安全區、其餘 `hidden`/退居 `beside`」 |
| `look: 'card'` | 在 flat 下**不再需要** `webSize()` 反向縮放:`fit` 在 flat 直接回傳 `fontSize` 固定值(`min(webFontPx,16)` 且 scale=1)並不加 paddingTop(安全區已讓開)。`look:'card'` 保留為「演員畫成真實網頁/卡片」的語意(`browser/actor.ts:410`、`claude-desktop/actor.ts:448-449` 等不改) |
| `allLive`(`stage.ts:364`、`freePress.ts:20`) | 變成 flat 的預設情境:flat 下所有演員都是可自由操作,`freePress` 的「點空白轉給播放器」改掛在 `.fs-root` 上,條件改用 `stage==='flat'` 而非掃描 cast |
| `StaticActor`(R3) | 改為 `.fs-cast` 的一個 slot;`maxWidth/maxHeight/PAGE_WIDTH/matchVideoWidth/zoomed/fixedSize`(`StaticActor.tsx:937-1015`)簡化:flat 下沒有「影片舞台寬」可對照,`matchVideo` 改依安全區;`fixedSize` 演員(3D 列印繪圖)仍需縮放自己的內容 —— 這是演員內部的縮放,不屬於舞台,**待決**(§6-4) |
| 控制列、字幕、PhaseBar、ControlPanel | 都放 `.fs-chrome`,位置由 `--fs-top/--fs-bottom` 反推(PhaseBar 目前自己量,`PhaseBar.tsx:13-29`,改成讀/寫同一組變數);ControlPanel 的淡入淡出(`ControlPanel.tsx`)不變 |
| `ai-float` 的 `--af-reserve`(`ai-float/actor.ts:280-281`) | 演員仍量自己工具欄的 `offsetWidth`,但**回報給舞台**(`root.style.setProperty('--fs-right', …)` 改由舞台提供 API,例如 `ctx.reserve('right', px)`),舞台把它併入 `--fs-right`;演員 CSS 的 `var(--af-reserve)` 保留作別名(`--af-reserve: var(--fs-tool-reserve)`)以免舊演員 CSS 壞。`avoid()` 裡的 `document.documentElement.clientWidth` 與 `gap` 計算(`:276-278`)整段拿掉:flat 下工具欄貼安全區右緣,不需要「往視窗右緣外挪」 |
| 浮動 AI 的「基底撐滿」 | `.staticLayer:has(.A-ai-float){padding-left:0;padding-right:0}`(`css:412`)改成:ai-float 為 `place:'full'` 時 `.fs-cast` 取 `--fs-max-w:none` 且左右保留只留工具欄 |

### 3.6 「互動式腳本統一用這個舞台」:怎麼判斷、怎麼遷移

**判斷(auto)**,一個純函式 `usesFlatStage(script)`(放在 `src/live/flatStage.ts`,取代 `InteractiveLessonPage.tsx:67-70` 與 `InteractiveScenePage.tsx:799` 兩份重複判斷):

```
script.stage === 'flat'   → true
script.stage === 'scaled' → false
否則(auto):有任何 checkpoint.live/demo/interact、或 demo 項目有 cue、或自帶互動(page 演員 / 全 look:card)→ true
其餘 → false(影片式,R1)
```

- 建議**同時支援明示**:`stage:"flat"` 讓盤點、`check-script-interface.mjs` 與作者一眼看得出;auto 只是過渡期的保險。
- R2(`interaction:'stage'` 把演員推到主畫面,l0 的 0.0/0.1/0.2 舊課)**不併入第一階段**:它的 `ActorPush` 是把演員放回縮放舞台(`ActorPush.tsx`、`css:716`),概念是「影片上疊題目」,改動面大;待使用者決定(§6-2)。
- R5 embed 不動(盒子內仍是縮放舞台)。

**遷移步驟(分三階段,每階段都可獨立回退):**

1. **新增不啟用**:`flatStage.ts/css`、型別與驗證、`usesFlatStage()` 先回 false(只認 `stage:'flat'` 明示)。既有行為零變化。
2. **一個課試點**:挑一份已走 R3 的腳本加 `stage:'flat'`;`InteractiveScenePage` 在 flat 時改掛 `.fs-root` 版面(`.staticLayer` 的 padding/bottom/phase 規則改讀變數)。演員 CSS 此時還吃舊變數,別名保持相容。
3. **全面**:`usesFlatStage()` 打開 auto;逐演員把 `window.*` 與固定 px 讓位改成安全區變數(§4.2);PhaseBar、`.head`、`.modes`、`.bareBar` 等移進 `.fs-chrome`。

**遷移影響範圍(程式端,已確定)**見 §4。腳本端見 §4.3。

### 3.7 對 INTERFACE-POLICY 與 README 的更新點(本次不改檔,僅列出)

`src/live/actors/INTERFACE-POLICY.md`:
- §7 檢查清單新增:「不讀 `window.innerWidth/innerHeight`、`document.documentElement.clientWidth`、`matchMedia` 決定版面;只用安全區容器(CSS container query / `ctx.safe`)」「不在演員 CSS 寫 `env(safe-area-inset-*)`」「保留空間用 `ctx.reserve` 回報,不自己量頁面其他元素」。
- §3 interface-spec / §6 checker:加入「頂層 `stage`、`safeArea` 欄位合法值」檢查(`scripts/check-script-interface.mjs`,目前 `COMMON/STAGE` 常數在 `:15-17` 只管步驟欄位)。
- §4.2 向下相容:新增欄位與 `--af-reserve` 別名屬於可直接做的異動;`placeOf` 不改簽名。

`src/live/README.md`(使用者交代不要動,先列點):
- `2.1 舞台尺寸`(`README.md:72-75`)補一段「互動式腳本改用 flat stage,沒有 1920x1080 與縮放」。
- `2A.2 舞台腳本`(`:269`)新增頂層 `stage`/`safeArea`。
- `2A.6/2A.7`(`:377,401`)互動版面說明。
- `瀏覽器的標準呈現`(`:867`)的「手機(短邊小於 600px)」改成「安全區 `phone`」。
- `自由操作`(`:879`)的「整課都是 look:card 不蓋手勢層」改成 flat 的預設。
- `浮動 AI`(`:947`)補 `--af-reserve` 與安全區的關係。

---

## 4. 遷移清單(程式端)

### 4.1 框架與頁面層(必改或新增)

| 檔案 | 變更 |
|---|---|
| `src/live/flatStage.ts`、`flatStage.css`(新) | `.fs-root/.fs-chrome/.fs-safe`、`usesFlatStage()`、`placeFlat()`、reserve API、窄畫面語意 |
| `src/live/types.ts:81-92` | `StageScript.stage`、`safeArea` |
| `src/studio/interactive/scene.ts` | 驗證新欄位 |
| `src/studio/interactive/InteractiveScenePage.tsx:129-134,765-825,799` | 判斷改用 `usesFlatStage`;flat 時版面外殼換成 `.fs-root`;`compact/phonePortrait` 改讀安全區語意 |
| `src/studio/interactive/InteractiveScenePage.module.css`(1500+ 行) | `.staticLayer`(`:380-444`)、`.phased`(`:1522-1537`)、`.head/.topRight`、`.modes`、`.bareBar/.bareFooter/.momentPop/.resumeAt` 的位置改讀 `--fs-*`;`env()` 集中 |
| `src/studio/interactive/StaticActor.tsx:930-1021,1178-1191` | flat 時掛進 `.fs-cast`,簡化 `maxWidth/place/matchVideoWidth/zoomed` |
| `src/studio/interactive/PhaseBar.tsx`、`PhaseBar.module.css` | 改成寫入/讀取同一組 `--fs-top`(`--phase-*` 保留別名) |
| `src/studio/interactive/freePress.ts:20-21,99-108,182` | `allLive` 判斷改為 flat |
| `src/live/webSize.ts` | flat 下 `fit` 直接 scale=1、不加 `paddingTop`(其餘不動,R4 舊腳本繼續用) |
| `src/courses/InteractiveLessonPage.tsx:28-75` | 兩份判斷合併;`noZoom` 在 flat 時一律套用 |
| `src/home/TopicScenePage.tsx:36-74` | 不用改(只傳 `interaction`),但需確認 print3d/onagent/profit/launch 全是 flat |
| `src/studio/proposal/routes.tsx:28-47`(試做頁) | 不用改;各腳本自行決定 |

### 4.2 演員(只列要動的類型,不含課程資訊)

| 演員 | 要改的地方 | 位置 |
|---|---|---|
| `ai-float` | `--af-reserve` 改回報給舞台;`avoid()` 拿掉視窗寬量測;`env(safe-area-inset-right)` 移除 | `actor.ts:272-297`、`actor.css:29,45,51,62-63` |
| `env-tabs` | 讀 `--af-reserve` 別名即可;`data-flow` 與 `webSize` 的互動不變 | `actor.css:53,55`、`actor.ts:157` |
| `then-now` | `--actor-font`、右側 padding 讀 `--af-reserve`(別名相容) | `actor.css:276-278` |
| `browser` | `Math.min(innerWidth,innerHeight)<600` → `ctx.safe.phone` | `actor.ts:559` |
| `claude-desktop` | 同上,`innerWidth>=900` → 安全區寬 | `actor.ts:621-624` |
| 使用 `webSize(root)` 的演員(`ads-console`、`agent-loop`、`bill-method`、`chat`、`launch-pick`、`launch-plan`、`net-trip`、`fc1-terminal` 等 `look:'card'` 演員) | 不用改(`webSize` flat 下自動變成 no-op);僅需確認它們沒有各自的頂端讓位 | `ads-console/actor.ts:217`、`agent-loop/actor.ts:55`、`bill-method/actor.ts:38`、`chat/actor.ts:75`、`launch-pick/actor.ts:34`、`launch-plan/actor.ts:39` |
| `fixedSize` 演員(`print3d-*`、`mangrove-mudflat`、`salon-agent` 等) | 內容縮放留在演員內,flat 只給它安全區矩形(待決 §6-4) | `StaticActor.tsx:962-1015` |

### 4.3 腳本端(依 `FLAT-STAGE-SCRIPTS.md`)

- **auto 判斷下不需要改任何腳本**:A+B 共 215 份都已經是 R3(自帶互動),`usesFlatStage()` 自動命中;若採「明示 `stage:"flat"`」則 215 份都要加一個欄位(多為草稿與已發布各一份,實際寫入次數約 215 + 有草稿者,數字以資料庫為準),且 `launch/1.2.json` 兩課共用。
- **需要人工檢視 place 的腳本**:`print3d/1.1.json`、`l0/0.intro-draft.json`(橫直矩形,B 層);C 層 `life-tools/T1.2`、`T2.2`(絕對矩形+blocking+camera:auto,未掛課)、`web/1.1`(橫直矩形)。共 5 份。
- **需要確認 camera:auto 無影響的腳本**:5 份(`l0/0.intro`、`launch/1.5`、`1.6`、`1.7`、`vibe-coding/4.2`),因 `noZoom` 已移除 camera,預期無須改。
- **需要 PhaseBar 安全區的腳本**:phases 8 份(A 層)。
- **不需動的腳本**:171 份非互動、兒童課。

---

## 5. 風險

1. **跳段不重置**:有 `phases` 的課各段畫面、學員操作、播放位置分開保留(`phaseKeep.ts`,`InteractiveScenePage.tsx:639-658` 以 `keepAlive`/`parked` 讓多個 `StaticActor` 同時存活,parked 者 `opacity:0; z-index:-1`)。flat stage 的安全區變化(視窗縮放、手機網址列、抽屜開合)**只能改 CSS 變數,不能讓 React key 改變而重掛演員**,否則會重置。`StaticActor` 的 `key={`${current.id}:${actorGen.current}`}`(`InteractiveScenePage.tsx:637`)是現有的重掛條件,不可再加入尺寸。
2. **畫面鎖住**:互動模式快進/`watch` 段落(`StaticActor.tsx` 的 `watchRef`/`ffRef`,43b2814 新增)會 `shell.pause()/seek()`;flat 的外殼若蓋住 `.vp-ui`(`css:391-394` 靠 z-index:1 疊在靜態層上)或把 `pointer-events` 設錯,學員會被鎖在無法操作的狀態。`.staticLayer{pointer-events:none}`(`css:387`)、`.staticRoot[data-self]{pointer-events:auto}`(`:459-461`)這組規則要原封搬入新版。
3. **ISS-37**:原文讀不到(見 §1.5-7),已知的修法(`watch`、`toolbar:'used'`、`[hidden]` 修正、PhaseBar 寬度、手機草稿切換標題讓位)必須在 flat 下仍成立;尤其 `.af-bar[hidden]{display:none}` 與 `.et-views[hidden]`(43b2814)是「隱藏後仍佔位」類問題,安全區若用 JS 量工具欄寬,隱藏時必須回報 0,否則 `--fs-right` 會殘留。
4. **演員量測遷移期**:演員仍有 `window.*`(§1.5-2)時,安全區與視窗不一致(例如抽屜開著時 `innerWidth` 不變)會讓手機判斷錯;需要逐演員改,期間用別名與 `ctx.safe` 並存。
5. **`container-type: size` 的副作用**:size containment 讓元素不再被內容撐開,`.fs-safe` 必須有明確寬高(由 inset 決定,可行),但 `then-now`、`ai-float`(`.af-wrap` 已是 `container-type:size`,(已移除)`ai-float/actor.css:13`)巢狀 container 命名要避免與 `fs` 衝突;`.staticLayer` 現在是 `inline-size`(`css:435`)——改 `size` 後 `@container (max-width)` 查詢行為相同,但高度查詢是新增能力,需檢查 (已移除)`ai-float/actor.css:66` 的 `@container (max-height: 500px)` 會改以哪個容器為準。
6. **字級在大螢幕過大/過小**:R3 的 `--u: clamp(9px, 2.3cqw, 18px)`(`css:441`)與 R4 的 16px 上限是不同行為;統一後某些課的字級會變(需決定基準,§6-3)。
7. **R4(allLive)課改成 flat 後,版面座標不再是 1920x1080**:`look:'card'` 演員內若有以 px 寫死、仰賴縮放補償的尺寸(`webSize.ts:49` 的 `/ scale`)會變成實際 px,視覺上可能比現在大或小;需逐演員檢查(不在本次視覺檢查範圍)。
8. **影片版不受影響的保證**:`shell.ts` 的 `fit()`、`.vp-canvas`、`stage.css` 全不動;風險在 `webSize.ts` 與 `freePress.ts` 的共用——要以 `stage==='flat'` 守門,不能在舊路徑改行為。
9. **測試**:`scene.test.ts`、`demoEngine.test.ts`、`pages.test.ts` 等會受 `StageScript` 型別與判斷函式合併影響(專案規定開發中只跑相關測試,本次沒有跑也沒有寫)。

---

## 6. 待使用者決定

1. **是否採 auto 判斷**:已採用(0.95.0):沒寫 `stage` 時,用 `ai-assistant` 或有互動點/自帶互動的腳本自動走 flat,明寫 `scaled` 例外。
2. **R2(`interaction:'stage'`,l0 的 0.0/0.1/0.2/intro 舊課)要不要一起併進 flat**:併進去要重做 `ActorPush`;不併則「互動式腳本統一」會留一個例外。
3. **字級與最大寬度基準**:flat 的內容最大寬與基準字級(現有 16px/`--u` 最大 18px/`PAGE_WIDTH` 640/`place.window` 1728)。建議:安全區寬度上限 1200px、字 16px;請確認。
4. **`fixedSize` 與 `zoomed` 演員**(3D 列印繪圖、模擬器類):由演員在安全區內自己縮放內容,還是 flat 不支援這類演員(留在 R1/R3)。
5. **窄畫面門檻**:統一用 640(安全區寬)為 `narrow`,或沿用 600/820 其中之一;及手機橫放(`phoneLandscape` 高 <= 500)是否算 `phone`。
6. **字幕位置**:互動時字幕留在安全區下緣保留區(現行 `bottom:66px`),還是疊在安全區內可關閉(現有 `CaptionToggle`)。
7. **PhaseBar 寬度與位置**:目前 `min(880px,100%)`(43b2814 剛改過);flat 是否與 `--fs-max-w` 同寬。
8. **ISS-37 原文**:請提供或貼上,以便逐條核對 §5-3。
9. **文件更新時機**:INTERFACE-POLICY 與 README 的更新點(§3.7)要在實作時一起改,還是先改文件定規格(依你的 course-changes-sync-docs 慣例,課程重整需同步 DOC-17 與課程文件;腳本清單出來後再評估)。
10. **互動式腳本的範圍**:A(有 cue)10 份、B(live+demo)205 份、C(只有 interact)3 份;flat 是否一律涵蓋 A+B(215 份,建議),C 層 3 份(絕對矩形、blocking、未掛課為主)是否排除或另案。


## 7. 版位與舞台層級的能力(2026-12-20)

職責:**空間與位置由舞台配置**;演員只拿到容器、矩形與變數,不自己量視窗、不寫舞台的版面變數。本節是舞台端已提供的部分;ai-float 這一輪沒改,下一輪重構時改吃這裡的版位並移除舊路徑。

### 7.1 版位(slots)
- 名稱(`stageLayout.ts` 的 `SLOT_NAMES`):`base` 內容區(= 安全區 `.fs-safe`)、`panel` 浮動面板區、`rail` 右側工具列、`dock` 停靠展示區(浮動面板飛進去的那一塊)、`overlay` 整個安全區加保留條(聚光等疊層)、`full` 整個播放頁(含安全區之外,見 7.2)。底部的「下方浮動工具列」仍是既有的 `dockHost()`(`[data-fs-dock]`),不在這張表裡。
- `computeSlots({ safe, rail, narrow })`(純函式,影片舞台與互動靜態層共用,沒有第二份算法):桌機 rail 在 base 右邊不重疊;窄畫面 rail 浮在 base 右緣上面、不佔位,`panel` 是底部抽屜(`drawer: true`)。座標以「安全區加右側保留條」的左上角起算。
- `slotsOf(el)`(`flatStage.ts`):演員讀自己所在舞台的版位矩形(只讀;含 `full` 整頁,見 7.2);不在 flat 舞台回 `null`。rail 寬是舞台定的 `--fs-rail-w`(62px = 收合工具列 48px + 間隙 14px;頁面裡有 `data-slot="rail"` 的元素才有,窄畫面為 0)、`--fs-tools-on`(`safeArea.reserve.tools`)與 `--fs-rail-on`(layout 步驟)三個值相乘。

### 7.2 `layout` 步驟:rail 開關、基底 inset、排位、過渡
`{ "layout": { "rail": false, "inset": { "bottom": 160, "right": 60 }, "ms": 600 } }`,欄位都可以不寫,沒寫的沿用前一個狀態(`inset` 逐邊沿用);預設 rail 開、inset 全 0、ms 400。
- `inset`(px,四邊 `top/right/bottom/left` 各 0–2000):**基底(安全區)再往內縮、讓出空間**,疊加在原本的安全區讓位之上(`flatStage.css` 的 `--fs-dyn-*`;stage.ts 寫 `--fs-dyn-*-set` 與 `--fs-layout-ms`)。`base/panel/dock/overlay` 版位跟著縮小,演員用 container query 或 `slotsOf` 讀到的就是縮小後的矩形。縮小後的寬度同樣算進窄畫面判斷(640 門檻看安全區實際可用寬)。
- `ms`:這一步 inset 變化的過渡毫秒(0–5000);連續播放才有過渡(`data-fs-layout-anim`),拖進度條、重設瞬間套用;尊重 reduced-motion。
- **`full` 版位**:整個播放頁(`.fs-root`)的矩形,座標以安全區左上角為原點、安全區之外(標題列、下緣控制列與字幕、右緣)是負數,例:桌機 1366×768 → `{ x: -83, y: -44, w: 1366, h: 768 }`;右下角 = `(x+w, y+h)`。要貼著真實播放器位置畫東西的演員(假播放器)讀 `slotsOf(el).rects.full`,把自己的容器設成這塊(`position:absolute; left:x; top:y; width:w; height:h`,參考點是 `.fs-safe`,安全區不裁切:演員容器本身不要 overflow hidden 在 `.fs-safe` 上),不必縮小基底;要不要同時縮小基底用 `inset`。
- 互動(`data-static`)期間 `--fs-dyn-on: 0`:inset 一律回預設,和 rail 一樣學員操作時不被腳本影響。大段重設(`stageCarry`)保留累積的 layout(rail 與 inset 逐邊疊,`ms: 0` 瞬間套用)。
- 沒寫新欄位的舊腳本行為與之前完全相同(變數預設 0)。
- `check-script-interface` 認得 `rail/inset/ms`,值不合法(非布林、負數、超範圍、未知邊或欄位)算違規。

#### rail 開關
`{ "layout": { "rail": false } }` 關閉版位 rail 並**不再保留右側空間**,`true` 還原;沒寫永遠開。
- 時間軸算當時狀態(`layoutAt`,拖進度條回溯正確);舞台把結果寫在頁面根節點 `.fs-root` 的 `data-fs-rail="on|off"`,`flatStage.css` 的 `--fs-rail-on` 乘進 `--fs-tools`,安全區右側因此釋出或收回空間。
- 學員自己操作(互動)期間頁面根節點有 `data-static`,`--fs-rail-on` 一律 1:學員要操作時 rail 不會被腳本關著。
- 在 flat 舞台之外(沒有 `.fs-root`)沒有版位,步驟不產生效果。
- **互動課的 `demo[].do[]` 也能寫**:`layout`、`spotlight` 是舞台步驟,互動頁沒有影片時間軸,所以 `stage.react()` 特別接受這兩種(其他舞台步驟仍不行),照 `demo` 的 `at` 演出、跟著播放位置回溯;例:`{ "layout": { "rail": false }, "at": 0 }`、`{ "spotlight": "tool:player:bar", "at": 900 }`。學員自己操作時(`data-static`)rail 仍強制開,不受 demo 影響。

#### 排位(`place`):位置、大小、前後順序(2026-12-20)
**原則**:舞台排位的單位只有一種規則,**基底不是特例**。位置、大小、前後順序(z,像前景/後景)、顯示與否都由舞台決定,演員只畫內容。排位單位有兩種:① **cast 裡的每一位頂層演員**(key 只寫演員代號,例如 `player`、`editor`);② 演員內部在容器上標了 `data-layer="<層代號>"` 的一層(key 寫 `演員代號:層`,ai-float 的基底是 `ws:base`)。要同時有多個畫面(例如編輯器在後、播放器在前),寫成 cast 裡的獨立演員,不要塞進某個演員裡。
`{ "layout": { "place": { "pl": { "slot": "full", "z": 10 }, "ed": { "slot": "base", "z": 0 } }, "ms": 500 } }`
- key = `演員代號`(演員本身)或 `演員代號:層`;值 = 排位物件,或 `null`(回到預設)。沒寫的不動。演員本身的 `show`:不寫 = 照出場/退場(`show`/`hide` 步驟、cast 的 `hidden`);寫 `true`/`false` = 強制顯示/隱藏。
- 排位物件:`slot`(`base`、`panel`、`rail`、`dock`、`overlay`、`full`)**或**矩形 `x、y、w、h`(四個都寫;px 或 `"50%"`,座標以安全區左上角起算,% 是安全區寬〔x、w〕或高〔y、h〕);`z`(-50~50 整數,大的在前面,預設 1);`show`(false = 先藏著,預設 true)。沒寫 slot 也沒寫矩形放 `base`。
- 同一層下一次寫的**幾何整組換掉**(slot 與矩形二選一),`z`、`show` 逐項沿用。
- 實作:`stageLayout.ts` 的 `checkPlace`、`mergePlace`、`resolvePlacement`(純函式);`stage.ts` 的 `renderPlacements`(層在演員畫之前、演員本身在每格由舞台寫完外框之後)把結果寫成那個單位容器的 `left/top/width/height/z-index/opacity/visibility`(相對它的定位容器,以安全區換算)。過渡用 `layout.ms`,連續播放才有、拖進度條直接到位、尊重 reduced-motion。
- 狀態由時間算(拖進度條回溯正確);大段重設的 `stageCarry` 帶進新大段(`ms: 0` 瞬間);互動(`data-static`)期間回演員自己的預設(基底鋪滿、其他層藏著),互動點寫了 `stage.place` 的回到該初始排版(7.6)。
- 載入時驗證:演員要在 cast、那一層要存在(錯了列出該演員有哪些層)。`check-script-interface` 也認得。
- 窄畫面(640):`slot` 名稱照 `computeSlots` 的窄版規則(rail 浮在 base 上面、panel/dock 是整個 base);矩形照寫的值,不自動換算。
- 預設:沒被排位的演員照 cast(`place`、`hidden`);`layout.place` 排進 base 版位的基底演員鋪滿、z 0(AI 助手預設層級 20)。要同時看到時,前面的 z 大。
- 不在 flat 舞台(沒有 `.fs-root`)沒有版位,排位不產生效果。

### 7.3 `spotlight` 步驟:舞台層級聚光
`{ "spotlight": "<演員代號>:<目標>" }` 開霧化聚光(`kit.spotlightLayer`,目標處穿透、周圍淡灰霧);`{ "spotlight": null }` 收起。持續到下一個 spotlight 步驟為止(和一次性的 `callout` 不同);目標用演員的 `target()`,可標任何演員(含 ai-float 裡的工具:`ai:tool:player:bar`)。時間軸算當時狀態,可回溯。獨立一層(z 41),不和 `callout` 的霧共用。
動作名稱是 `spotlight`:舞台依鍵名辨認舞台步驟,演員的動作不能與舞台步驟同名。

### 7.4 窄版斷點
只有 `FLAT.narrowPx`(640):`isNarrowWidth(w)` 是唯一判斷,`isNarrowSafe(el)`、`computeSlots` 的 `narrow`、頁面根節點的 `data-fs-narrow` 都用它。演員的 CSS 用 `@container (width < 640px)`(容器查詢不能讀變數;寫成 `<` 才與 `isNarrowWidth` 一致),數字必須與 `FLAT.narrowPx` 相同,各演員用測試鎖住(ai-float 的 actor.test.ts)。

### 7.5 ai-float 重構(2026-12-20 已完成,ai-float 已移除、不留相容層)
- **rail 版位**:舞台的工具列 `.st-bar`(見 7.7)標 `data-slot="rail"`。位置(貼安全區右緣外讓出的一條)、淡出入(`layout.rail`,連續播放約 0.3 秒、拖進度條直接到位、尊重 reduced-motion)、內容還沒用到時的隱藏(`data-slot-hidden`,仍佔位)全由 `flatStage.css` 負責;ai-float 不再寫 `--fs-tools-w`、不再有 `data-shell*`。
- **面板與基底的右側讓位**:舞台提供 `--fs-gap-panel`(保留給 rail 時 1em,否則排在 rail 左邊)與 `--fs-gap-base`(只有沒保留又不是窄畫面時讓出 rail 寬),取代 `--af-reserve` / `--af-reserve-base`;ai-float、env-tabs、then-now 直接讀。
- **聚光**:ai-float 的 `spot` 動作與內部聚光層移除,用舞台的 `spotlight`。`shell` 步驟、`shellState.ts`、`data-shell-tools` 一併移除,`toolbar` 動作改為 `layout.rail`。
- **窄畫面**:門檻只有 `FLAT.narrowPx`(640)一個數字。右側工具列保不保留位置用 `isCompactWidth(fullWidthOf(…))`(完整寬度 = 安全區寬 + 已讓給 rail 的寬,≤ 640,與原本「頁面寬 ≤ 664」逐像素相同,也不會因為保留了 rail 而自己變窄、來回跳);ai-float 的抽屜 JS 用 `isCompactWidth(wrap.clientWidth)`,CSS 維持 `@container (max-width: 640px)` / `(min-width: 641px)`(同步點,actor.test.ts 鎖住);`DRAWER_MAX_WIDTH`、`MOBILE_MAX_PX`(664)移除。其他演員的 `isNarrowSafe`(< 640)不動。
- **停靠**:演員(或某一層)用 `layout.place` 排進 `dock` 版位,位置大小與過渡(`layout.ms`)由舞台的排位處理;舊的 `createDocking`(FLIP)與 `dockTarget` 已刪。停靠時字級不會跟著放大(舊版會),見 7.8 的缺口。
- **縮放舞台分支移除**:AI 助手(`ai-assistant`)一律乾淨舞台;`"stage": "scaled"` 搭配 `ai-assistant` 會被 check-script-interface 擋下。
- **可顯示單位(stageUnits.ts + flatStage.ts/css)**:演員只宣告 `data-slot`(`frame`/`panel`)與 `data-unit`(`chat`)、`data-place`,並回報狀態(開關)。位置與大小(靠右/置中、`--pw`)、窄版底部抽屜(≤640,選擇器權重不輸給桌機寬度規則)、矮版(≤500)都在 `flatStage.css`;開關姿態 `panelPose/slideAway/poseStyle` 與避開基底按鈕 `avoidShift` 在 `stageUnits.ts`;`applyUnitPose`、`avoidObstacles`、`baseButtonRects` 在 `flatStage.ts`。工具內容演員(編輯器、瀏覽器…)沒有單位:它們是 cast 的頂層演員,用 `layout.place` 排進 panel / dock 版位;「工具面板」不是 ai-float 的概念,只是舞台對某位演員的呈現方式。已刪的舊規則:`data-unit="tool"`、`panel-close`、`data-slot="base"` 的讓位規則、`data-fit="fixed"` 縮放(固定尺寸的演員由 StaticActor 自己縮放)、session 側欄。
- **仍沒有人做的**:`away` 的語意(最近一步是聊天還是工具/基底,窄版面板滑開)。工具列已改為舞台擁有(7.7)。
- 已知差異:窄畫面展開工具列時不再把面板往左推;`reserve.tools: "none"` 的桌機停靠區不再扣工具列寬(沒有腳本用)。


### 7.6 互動課同時載入多位頂層演員(`stage.with`,2026-12-20)

**調查結論**(改之前):互動課學員動手時畫面是「靜態演員層」(`StaticActor.tsx`),它的舞台用 `scene.ts` 的 `staticScript` 載入——**cast 只留 `stage.focus` 那一位**(`interact.cast` 最多再加旁邊一張卡片 `BesideActor`,是第二個獨立舞台),其他演員的動作整個丟掉。依賴「單一演員」的地方:`staticScript`(留一位 cast、只留他的步驟)、`StaticActor` 的 `actor`(一切 pressClass、spots、`stage.setParts`、`controls`、`freePress`、拖曳、凍結都以它為準)、`demoEngine` 的 `sceneScreen/screenOf`(算步驟,不分演員,交給 `stage.react`)。示範動作由 `stage.react(screen.steps)` 交給舞台,舞台依 `on` 或「唯一會這個動作的演員」分派——所以舞台本身已能管多位演員,缺的只是靜態層載入時別把他們丟掉。

**做法**:互動點 `stage` 新增可選欄位 `with: ["代號", …]`(不寫 = 原行為,逐值不變):
- 靜態舞台除了 `focus` 演員,再載入 `with` 的演員(`staticScript` 的 `withActors`):他們的動作(`on` 指定,或唯一會該動作)與 `show/hide/parts` 都保留,`place` 一律 `full`(鋪滿安全區),是否出現看 cast 的 `hidden` 與 `layout.place`(排位到哪、z、`show`)。
- **可操作的是 `focus` 演員,加上 `stage.operable` 列的 `with` 演員**(見下):觸發點(spots)、pressClass、凍結、拖曳、`freePress` 仍只認 `focus`;`with` 的演員是舞台排位的單位,示範時演出;學員動手(`data-static`)時排位全部回預設,所以 `with` 的演員要寫 `hidden: true`(互動時就不出現)。
- **`stage.operable`(2026-12-21)**:`stage.operable: ["代號", …]`(都要在 `stage.with` 裡)= 學員接手後這些 `with` 演員也能操作(舊互動課要同時操作基底與 AI 面板)。點擊依所在的演員(`.slot[data-cast]`)交給該演員自己的 `press`(`StaticActor` 的 `pressOwner`);沒列在 `operable` 的 `with` 演員仍只是背景,點了不處理。`focus` 仍是觸發點、`asks`、提示光的主對象。`check`:`scene.ts` 的 `checkOperable`、介面檢查 `bad-stage-operable`。寫法:`"stage": { "focus": "ws", "with": ["ed"], "operable": ["ed"] }`。
- 示範動作一律用 `on` 指定演員(`{ "on": "pl", "seek": { "to": 0.6 } }`);排位寫 `layout.place`(演員代號當 key)。
- `check`:`with` 要是演員代號清單、都在 cast、不重複、不含 focus(`scene.ts` 的 `checkWith`)。
- **`stage.place`:初始排版(2026-12-21)**:學員動手時腳本的 `layout` 步驟不保留,要讓兩位演員並排就寫在互動點上,格式同 `layout.place`(7.2):
  `"stage": { "focus": "ws", "with": ["ed"], "place": { "ws": { "x": 0, "y": 0, "w": "50%", "h": "100%" }, "ed": { "x": "50%", "y": 0, "w": "50%", "h": "100%", "show": true } } }`
  - 只能排主角(`focus`)與 `with` 的演員(或他們的層);不能寫 `null`、不能和 `split` 併用;只在 flat 舞台有效(否則載入時丟錯)。`show` 規則照舊:cast 寫 `hidden: true` 的演員要寫 `show: true` 才看得到。
  - 互動模式採用它;示範播放中 `layout.place` 步驟照常蓋過,學員接手時回到初始排版,步驟寫 `null` 也回到初始排版。學員開的工具面板(排進 panel,收起後藏起來)、dock 照舊。沒寫的互動點不變。
  - 要讓 `with` 演員也能點,照舊寫 `operable`。窄畫面照寫的值,不自動改上下排。
  - 實作:`scene.ts` 的 `checkStagePlace`;`staticScript` 在最前面補一個 `layout` 步驟,排位帶內部欄位 `initial`(腳本不能寫),`effectivePlace` 在 `data-static` 時取它。`stage.ts` 沒改。介面檢查 `bad-stage-place`。

### 7.7 右側浮動工具列由舞台擁有(2026-12-20)
**決定**:工具列不屬於任何演員(原本在 `ai-assistant` 內的 `.aa-bar`,只剩一顆「交給 AI」,舊 ai-float 的工具按鈕與展開鈕都丟了)。舞台依 cast 的宣告畫整條工具列,按下去由舞台改那位演員的排位狀態。實作:`stageToolbar.ts`(純函式:按鈕解析、顯示模型、HTML、按下去的步驟)+ `stage.ts`(`mountToolbar`、`renderToolbar`、`press`)+ `stage.css`(`.st-bar` 外觀)+ `flatStage.css`(rail 版位:位置、淡出入、保留空間)。
- **腳本宣告**:`cast.<代號>.tool`:`{ "label": "編輯器", "icon": "code" }` = 這位演員有一顆按鈕(icon:spark、terminal、code、devtools、box、folder,預設 box;`bar: false` 不畫按鈕);`false` = 關掉演員預設的按鈕。演員可以在定義裡給預設按鈕(`Actor.toolbar(props)`:label、icon、press;ai-assistant 是「交給 AI」,字用 `props.ai.button` 換),腳本就不用寫 tool。按鈕順序 = cast 順序。cast 裡沒有任何按鈕時舞台不畫工具列、也不保留 rail 的寬。
- **按下去**:演員自己處理的按鈕(有 `toolbar.press`,例如 `af:open`)交給演員的 `press`,由演員決定開或關;其餘(內容演員:編輯器、瀏覽器、終端機…)由舞台處理(`data-t="bar:tool:<代號>"`):關著就把那位演員排進 `panel` 版位並顯示,開著就隱藏,實際上就是演一個 `layout.place` 步驟,所以停靠、飛回、窄版抽屜全部沿用舞台既有的版位機制。互動期間(排位回預設)學員開的面板記在舞台的 `learnerTools`,照樣排進 `panel`。這類按鈕是觀看操作(不停影片、不算觸發腳本)。
- **狀態**:演員用 `ActorInstance.toolState()` 回報 `{ open, used?, attend?, dot? }`(開著沒、用過沒、輪到用它、有新訊息),舞台畫成按鈕的 `aria-expanded`、`.af-attend`(呼吸圈)與小圓點;沒有 `toolState` 的內容演員看排位(`layout.place[代號].show === true` = 開著)。按鈕的 class 沿用 `af-tool`、`af-fab`(AI 按鈕)、`af-dot`、`af-attend`。
- **顯示**:`layout.toolbar`:`true` 顯示(預設)、`false` 先藏起來(位置照留,出現時畫面不縮窄)、`"used"` 用過(任一工具開著、AI 聊過)才出現(取代舊的 `toolbar: 'used'` 設定)。不同於 `layout.rail`:rail 關閉會把保留的寬度還給畫面。自己回報狀態的演員(ai-assistant)退場或被排位成 `show: false` 時,他的按鈕跟著不出現,全部按鈕都不出現整條就藏起來——所以「真的 AI 示範完才開啟」用 `layout.place.<AI 演員>.show` 或 `layout.toolbar` 都行。內容演員平常藏著,按鈕就是用來打開它的,一直都在(要先藏用 `layout.toolbar: false`)。互動期間舞台一律顯示。
- **目標**:`<代號>:fab` = 這位演員在工具列上的按鈕、`<代號>:bar` = 整條工具列,由舞台回答(演員不再有這兩個目標)。
- **版位 panel 的矩形**:寬畫面是靠右的浮動面板區(寬 min(608px、62%)、上下留 16px,與 AI 面板、工具面板的預設位置一致),窄畫面是整個 base(抽屜);所以 `{"slot":"panel"}` 排進去的演員就是一個工具面板。
- **停靠中(全專案共同行為,腳本不用寫任何設定)**:同一位演員可以浮動也可以停靠,由「目前生效的排位」決定。**停靠** = 整位演員排在 `base`(且看得到),或他(含某一層)排在 `dock`/`rail`/`overlay`/`full` 版位且看得到;**浮動** = 用 x/y/w/h 矩形、排在 `panel` 版位(工具列按鈕開的面板,有 ✕)、或 `layout.place` 沒有這位演員(演員自己的預設位置,算浮動)。停靠時按鈕標 `data-docked`(綠色 `--af-docked`,預設 `#1f8a5b`、白字,對比 ≥ 4.5)、右下角小勾、`title`「停靠中」、`aria-label`「<label>(停靠中)」、`aria-disabled`、不可聚焦、算開著,按下去舞台不處理;放開只由腳本的排位步驟。互動期間排位回預設,只有 base/dock 的排位照舊(`effectivePlace`),學員開的面板在 panel 不停靠。判斷是純函式 `stageToolbar.atBase`/`dockedIn`,與事件歷史無關,所以拖進度條、跳段、重演、錄影結果一致。**狀態優先順序**:`docked`(綠色)> `open`(aria-expanded 實心)> `attend`(呼吸圈,僅未開著時);小圓點 `dot` 獨立疊加;`toolButtonLook` 算出這組樣式。
- **外觀與行為一致(2026-12-22)**:真正不可點只有「停靠中」(`data-docked` + `aria-disabled` + 舞台 `press` 不處理);其餘狀態按鈕一律正常外觀。互動頁靜態層的 `StaticActor.syncLocked` 會替 advance 類元素標 `data-press-locked`(變淡 + not-allowed),過去用靜態層自己的演員算分類,工具列按鈕(包在 `.slot[data-cast=<代號>]`)被誤判成 advance,腳本跑時 AI 鈕看起來停用,實際點擊(freePress 用 `data-cast` 的演員 → view)卻可點。現在 `pressClass.pressActorOf` 改用按鈕所屬演員的分類(`af:open`/`bar:tool:*` 都是 view,永不鎖)。
- **窄畫面避開基底按鈕**:窄畫面(安全區完整寬 ≤ 640)工具列浮在基底上,垂直置中蓋到基底上的按鈕就往上、再往下挪 frame 高的 27%(`stageUnits.avoidShift`,蓋到的比不挪少才換;舊 ai-float 同一套數字)。「基底上的按鈕」= cast 畫面裡看得到、沒停用的 `button`(含 shadow root;不含面板、工具列、停靠區自己的與假播放器 `.A-player`),由 `flatStage.baseButtonRects` 找、`avoidObstacles` 套用;每次 `renderToolbar` 與 cast 內元素的 `hidden/disabled/class/子節點` 變動時重算(學員點了網頁、切分頁也跟著)。有面板開著就不動(窄畫面面板就是整個基底)。
- **學員的開關演出時才記**:`press` 只回傳步驟(`{ layout:{place:…}, toolToggle:<代號> }`),不改任何狀態;`react` 真的演這一步時才據步驟的 `show` 記進 `learnerTools`。互動頁擋下、沒演的操作不留痕跡。
- **展開/收合不是差異**:舊 ai-float 的 `af-bar-toggle` 也只翻轉按鈕上的 `data-expanded`(學員自己的檢視偏好,從不進時間軸),舞台版相同。
- **層級表(2026-12-22,工具列永遠最上層)**:根因是工具列(`.st-bar`,z 8)與演員外框(排位 z 可到 ±50、調度 mark.z)在 `.st-cam` 同一層疊情境,演員 z 一大就蓋住工具列。現在 `.st-cast` 自成層疊情境(`z-index: 0; isolation: isolate`),演員、層、排位 z 不論多大都只在演員層內比。由下而上:演員層 `.st-cast` 0(內含所有演員與排位 z)< 頁籤 `.st-tabs` 5 < 工具列 `.st-bar` 8 < 效果 `.st-fx` 10(示範游標、說明泡泡、聚光,仍在工具列之上)< 疊加 `.st-over` 20(章節卡)。測試:`stageZ.test.ts`。
- **與舊 ai-float 工具列沒有差異**:按鈕、停靠中、避開、展開收合、`toolbar:'used'`(`layout.toolbar:"used"`)都已對應。

### 7.7.1 浮動工具的層級由舞台決定(2026-12-25)
**問題**:腳本把基底 z 寫 30、AI 寫 20,基底就壓住浮動面板;互動模式 `effectivePlace` 又丟掉 AI 的 `{show,z}`,基底被 focus 排最後而更高。**決定**:`Actor.floating`(ai-assistant 設)的演員,外框 z 由 `stackFloats(effective, raw, floats, free)` 算:基底類(非浮動演員及其層)最大 z + 1,腳本 z 只排浮動工具之間(同 z 依 cast 順序);沒有排位的浮動工具(互動期間被丟掉的)也套用。逃生口 `cast.<代號>.stack: "free"`。層級常數不變(.st-cast 0 < tabs 5 < bar 8 < fx 10 < over 20,`stageZ.test.ts`)。

### 7.8 對照舊 ai-float 的查漏(2026-12-20):已對應、刻意不做、還漏的
對照依據:ai-float 的 INTERFACE/actor.ts/model.ts/actor.css(備份在 scratchpad `ai-float-removed-backup/`)。
- **已對應**:工具列(按鈕、展開收合、停靠中、`toolbar:"used"`、窄畫面避開基底按鈕)→ 舞台 7.7;AI 面板位置/置中/窄版抽屜/矮畫面 → `flatStage.css`;動作 `ai`、`aiOpen`、`aiClose`、`aiSend`、`aiChoose`、`asksOn` → ai-assistant;`base`、`tool`、`toolOpen/Close/Dock/Float` → 腳本直接 `on` 演員與 `layout.place`(panel / dock 版位,過渡 `layout.ms`);目標 `window/panel/prompt/send/fab/bar` 與 `<代號>:…`;`asks` 的 prompt/label/reply/when/cue、`bw:cue`、基底的 `controls()`;`place:"center"`。
- **刻意不做**:`triggers`、`sessions`(0 份腳本用);工具的 `sync`(腳本直接對演員寫動作);基底 1920×1080 固定縮放(`data-fit="fixed"`,StaticActor 的 fixedSize 自己縮放);展開/收合進時間軸(舊版也不是)。
- **還漏**:1、2(`result` / `aiApply` / `autoApply` / `ai.looks`)是 ai-assistant 端的流程,依賴 7.9 的結果派送 API(舞台端已備好);其餘 3–9 項舞台端已在 7.9 完成(2026-12-21)。

### 7.9 舞台端遷移完成(2026-12-21;ISS-42「八、舞台端遷移完成」)
舊 ai-float 只剩 ai-assistant 端的流程(`result` / `aiApply` / `ai.looks`)沒做;下面是舞台/引擎端 7 項,全部不留相容層。純函式都有單元測試;瀏覽器裡的實際畫面**沒有人工驗證過**(見最後一條)。

**1. 演員間訊息轉發(`stageBridge.ts`、`stage.ts` 的 `mountRoutes`/`forward`)**——取代 bubbling CustomEvent
- 腳本在聽的演員的 cast 宣告:`"ws": { "actor": "env-tabs", "listens": "cd" }`(字串或字串陣列;來源要在 cast、不能聽自己,`checkListens`、介面檢查 `bad-listens`)。
- 來源演員實作 `ActorInstance.signals(): Record<string, unknown>`(**由自己的狀態推導的「準位」**,同樣的狀態一定回同樣的訊號,不是一次性事件);聽的演員實作 `hear(from, signals)`(收到整份訊號,可能重複收到同樣內容,要能重複處理;不要在裡面同步改畫面,env-tabs 用 setTimeout)。
- 舞台每格 `renderAt` 在演員都畫完後問所有來源的 `signals()`,`signalKey` 與上一次不同才呼叫 `hear`(每條路線各記一次,load 時清空);來源演員想立刻通知(例如 rAF 裡的即時操作)就在自己的根元素發 `new CustomEvent('actor:signal', { bubbles: true, composed: true })`——事件**不帶資料**,只叫舞台現在去問。拖進度條:`renderAt` 讓來源演員依該格狀態回報訊號,聽的演員收到的就是那一格的訊號。
- 已改:`claude-desktop`(`signals()` → `{ 'ai:state': 'work'|'ask'|'stop'|null }`,`try.ts` 不再發 `ai:state`,改發 `actor:signal`)、`ads-console`(`signals()` → `{ 'base:ask': AskRequest|null }`,不再發 `base:ask`)、`env-tabs`(`hear` 收 `ai:state`;自己分頁裡的 claude-desktop 發 `actor:signal` 時問它的 `signals()`,兩個來源同一個狀態只處理一次)。**ai-assistant 要收 `base:ask`:在自己的 cast 寫 `"listens": "<ads-console 代號>"`,實作 `hear(from, signals)` 讀 `signals['base:ask']`**(`null` = 收起)。

**2. 引擎結果派送 `{from, to, action}`(`stageBridge.ts`)**——給 ai-assistant 的 `result` 用
- 演員在定義上實作 `Actor.dispatch(kind, step, props, state): { to, action }[]`(`state` = 這個動作演完後的狀態;沒有要送回 `[]`)。舞台補上 `from`(這位演員代號),檢查(`dispatchStep`):目標在 cast、不是自己、action 是物件、不是舞台的步驟(layout、show…)、是目標演員會的動作;通過就等於在這一步**之後**多演一步 `{ ...action, on: to }`。
- **載入腳本時展開成時間軸上的一步**(`load` 的 apply 迴圈裡 `steps.splice`,錯誤訊息帶原步驟編號),所以 seek 到哪都正確;學員互動的 `react()` 同樣展開(接在來源那一步後面,目標演員接在它目前的狀態上)。同一次載入/react 最多展開 50 筆(`MAX_DISPATCH`),擋互相派送的迴圈。
- 外面直接派:`stage.dispatch({ from, to, action })`(= `react([{...action, on: to}])`,fromFrame)。
- ai-assistant 端:`aiApply` 的 `dispatch` 回 `[{ to: ask.to, action: ask.result[i] }]` 即可;`autoApply`、`resultCue` 由它自己的狀態決定要不要回。

**3. 面板互斥與窄畫面滑開/還原(`stagePanels.ts`、`renderToolbar`)**
- 互斥:`exclusivePanels`:同時開著(不含停靠中)的浮動面板只留「最近打開/動作」的一個,其餘被擠掉(`data-panel-off`:淡出、隱藏,按鈕不亮、不呼吸)。新舊 = 時間軸用「該演員最近一個動作的開始」(回報 `toolState` 的演員)或「最近一次 `layout.place` 排成 `show:true` 的步驟開始」(內容演員);學員互動期間用接在時間軸之後的序號(`learnerAt`),比時間軸一律新。按被擠掉的按鈕 = 把擠掉它的舞台處理的面板收起(演員自己處理的 press 只會照自己的狀態開關,不能用)。
- 窄畫面(安全區完整寬 ≤ 640)AI 面板(任何回報 `toolState` 且按鈕走演員 press 的演員)開著時:最近一個演員動作是面板演員自己的(chat)→ 在前;是別的演員(work:基底、工具)→ 往右滑開(`awayOf` → `slideAway`,種類換的那一步演 EXIT_MS/ENTER_MS,連續同類不重複)。結果寫在面板元素 `--st-away`(0–1)與 `data-st-away`(`part`/`full`,full 不可點);樣式在 `flatStage.css`,不碰演員自己寫的 pose。
- **ai-assistant 不需要改任何東西**(面板元素要有 `data-slot="panel"`,現在就有)。

**4. dock(`stageUnits.ts` + `stageLayout.ts` + `renderPlacements`)**
- 排進 `dock` 版位:外框字級跟著放大(`dockFontPct`:面板版位到 dock 版位的比例,夾在 100%–150%(`DOCK_FONT_MAX`)),離開 dock 還原;位置、大小、字級用同一組 CSS transition 過渡。`layout.ms` 沒明寫(`LayoutState.msSet` 為空)時,排進或離開 dock 的過渡用 `DOCK_MS`(700ms),寫了就照寫的。
- `dockRect` 接上 `computeSlots`(dock 版位 = base 夾在安全區裡,扣掉基底保留區);`dockFontScale` 被 `dockFontPct` 用;`lerpRect`、`dockProgress`(及其測試)是死碼,已刪(位置動畫交給 CSS transition)。

**5. 工具面板 ✕(`stageToolbar.closeHtml`)**:舞台處理的按鈕(沒有演員自己的 press)在演員外框裡畫一顆 ✕(`.st-close`,跟著面板走);只有「開著、排在 `panel` 版位(互動期間學員開的都算)、沒停靠、面板看得到」時顯示(`toolbarModel` 的 `closable`);窄畫面(`data-fs-narrow`)不畫,抽屜用工具列按鈕收。按下去 = 工具列上同一顆按鈕(`bar:tool:<代號>`)。

**6. `cast.<代號>.tool` 支援清單**:`tool` 可寫物件(一顆)、物件清單(多顆)、`false`。每顆:`label`、`icon`、`bar`、`pane`(開關演員自己的哪個分頁/面板)、`when`、`show`、`panelShow`(CSS 選擇器,在整個 cast 畫面上找看得到的元素)。清單裡每顆要 `label` 與 `pane`,`pane` 不重複。
- 按鈕 key:沒寫 pane = 演員代號;寫了 = `演員代號#pane`(`ToolItem.key`;工具列 `data-tool` 用它,`data-cast` 仍是演員代號)。pane 按鈕按下去交給演員 `press('tool:pane:<pane>')`、開著沒問 `toolState(pane)`;面板是演員內標了 `data-layer="<pane>"` 的那一層(env-tabs 的 float 分頁已標)。
- `when`:看得到 → 按鈕呼吸(沒開著才呼吸);`show`:看得到才顯示按鈕(沒寫一直顯示);`panelShow`:看得到才畫面板(沒寫跟 `show` 一樣),看不到 → `data-panel-off` 把面板藏起來。不帶 pane 的按鈕(演員自己就是面板),選擇器不算演員自己裡面的元素。
- env-tabs `float` 範例(`env-tabs/INTERFACE.md` 第 3 節):`"ws": { "actor": "env-tabs", "props": { "tabs": [...], "float": ["term", "files"] }, "tool": [ { "label": "終端機", "icon": "terminal", "pane": "term", "when": ".go-run" }, { "label": "檔案", "icon": "folder", "pane": "files" } ] }`。
- 同步:`stageToolbar.checkToolSpec`(回 `ToolSpec | ToolSpec[] | false`)、`types.ts`(`CastEntry.tool`、`listens`、`ActorInstance.signals/hear/toolState(pane)`、`Actor.dispatch`)、`scripts/check-script-interface.mjs`(`bad-tool` 清單與新欄位規則、`bad-listens`)。

**7. 基底保留區(`stageLayout.baseOverlay` + `computeSlots` 的 `overlay`)**:工具列沒佔保留條(腳本 `safeArea.reserve.tools:"none"`)、寬畫面、`layout.rail` 開著、工具列看得到時,它壓在安全區右緣內:`base`、`panel`、`dock` 版位少掉那一條(`slotsOf` 量出來),`rail` 版位就是那一條。工具列藏起來(`layout.toolbar` 為 false / `"used"` 沒用到 / 沒有按鈕)、`layout.rail:false`、窄畫面(rail 本來就浮在 base 上)一律是 0:基底拿到整個空間。**注意**:預設 `reserve.tools:"auto"` 時保留條仍照 7.5「藏起來仍佔位」保留(出現時畫面不縮窄),沒有因為工具列藏起來就把寬度還給基底(要還就寫 `layout.rail:false` 或 `reserve.tools:"none"`);這是對「或工具列隱藏時」的保守解讀,需要使用者確認。

**尚未驗證**:以上全部沒有在瀏覽器裡看過(規則:不開瀏覽器、不做視覺測試)。需要人工看:互斥的淡出與按鈕狀態、窄畫面 AI 面板滑開的時機與手感、`data-st-away` 的 translate/filter 疊在 ai-assistant 面板上的效果、dock 字級過渡、✕ 位置與可點、env-tabs pane 按鈕與 `data-layer` 面板、`base:ask`/`ai:state` 轉發到真的 ai-assistant/env-tabs。

**8. AI 浮動小視窗(`ai-assistant` 的 `props.place` 四個角落)**:`bottom-left`/`bottom-right`/`top-left`/`top-right` 讓聊天面板(`data-slot="panel" data-unit="chat"`,`data-place` 屬性)變成貼角落的小視窗,寬 `min(85%, 22em)`、高 48%、邊距 `--fs-gap-panel`,CSS 在 `flatStage.css` 抽屜/矮畫面規則之後(權重較高),窄畫面與寬畫面都套用,不蓋住另一半。放在 cast 的 props 而不是 `layout.place`,所以互動模式(`data-static`)不會被清掉。**無拖移**:位置只由腳本決定;不寫 `place` 時行為不變(手機底部抽屜、寬畫面靠右)。


### 7.10 回應步驟依序演:`afterPrev`(2026-12-21)
`react()`(互動頁的按鈕回應、`demo[].do[]`)裡不同演員的步驟各自計時、同時開始。步驟寫 `"afterPrev": true` = 等排在它**前面**的步驟(任何演員,含 layout / spotlight)都演完才開始;沒寫的步驟照舊(接在自己演員的上一步之後)。要串三步以上,每一步都寫。
- 例(終端機指令列跑完才通知網頁):`{ "type": "login" }, { "on": "map", "click": "[data-bw-signal=\"auth\"]", "afterPrev": true }`。
- 帶 `toolToggle` 的 `layout` 步驟(學員面板開關)寫了 `afterPrev` 時,面板到輪到它演才開關;沒寫照舊在按下去時就記。
- 只影響 `react()`;影片時間軸本來就依序,不讀這個欄位(腳本頂層步驟寫了會被 check-script-interface 當成不認得的欄位)。
- 後面的操作打斷正在演的回應時,還沒開始的步驟直接跳到結果(與原本「同一位演員上一段沒演完就跳到結果」相同)。
- 實作:`stageBridge.startAt`。

相關的 opt-in 演員能力:`browser` 的 `props.stageCues`(網頁步驟發 `bw:cue` 與訊號 `web:stage`、接 `ai:state`)、`fc1-terminal` 的 `props.commands`(指令列,`when` 比對收到的訊號),見各自的 INTERFACE.md。


## AI 助手與主畫面怎麼排(`duet.ts`)

1. **預設:浮動**。AI、工具面板浮在主畫面上,主畫面不縮放。寬畫面右側有浮動面板時,主畫面平移往左讓(最多到左邊界,移到底還蓋到就讓它蓋),同一章節內停在左邊、換章節才回中;面板在左側或置中時不動。移動有 350ms 過渡(跳時間直接到位)。窄畫面不平移,照舊:基底在演時 AI 往右滑開。`ai-assistant` 的 `props.place: "bottom-right"` 在窄畫面排左下(右側是工具列)。只是展示 AI 的動作、內容不重要的段落就用預設;主畫面正在操作的位置用 `ai-assistant` 的 `props.place` 避開。
2. **先後**:一方演完換另一方,用 `aiOpen`／`aiClose`(或工具面板開合)輪流在前,不並排。
3. **並排**:只用在兩邊都重要且必須同時看的段落,腳本在該段寫 `{ "layout": { "beside": true } }`,看完寫 `false`。

並排時:寬畫面 AI 排右側一欄,主畫面維持原本大小、被蓋到才左移,還放不下才縮到剛好;窄畫面主畫面在上、AI 在左下;工具面板(Finder、終端機…)一起讓出 AI 欄。AI 被排進 panel／dock／矩形、`props.place` 是 `center`、或 AI 沒開時不套用;畫面上有矩形排位的演員時主畫面不動。

互動模式接手時,排在 `base` 版位的排位(這一段的基底是誰)會保留。

工具演員(有 `cast.tool` 按鈕)排在 `base` 版位時,工具列按鈕變綠色、不可關閉(提示「目前是主畫面,無法關閉」),不參加面板互斥;離開 base 後照一般工具開關。

`layout.place` 讓演員出現或消失時淡入/淡出 300ms(`fade.ts`,跟著時間軸;`prefers-reduced-motion` 時直接切換;淡出中不收點擊)。`show`／`hide` 步驟與 AI 面板開合本來就有動畫。

### 窄版基底滿版

手機窄版(`data-fs-narrow`,完整寬 ≤ `FLAT.narrowPx`)基底(安全區 `.fs-safe`)左右滿版:`--fs-pad` 設 0(寬版仍是 12px)、`--fs-tools` 為 0,只讓開瀏海的 `env(safe-area-inset-left/right)`;右側工具列與浮動面板都浮在基底上面,不佔寬、不讓基底縮窄。`data-fs-narrow` 要寫在 `.fs-root` 上(`watchSafeArea(root, …)` 的第一個參數必須是 `.fs-root`,不是它裡面的容器,否則 CSS 套不到)。其他依賴邊距的元素(說明框夾 16px、字卡 max-width 70%、dock 版位夾在基底內)各自有內縮,不靠安全區的 12px。

窄版 AI 面板(底部抽屜)的左緣延伸到「基底左緣 + 間隙」(不貼邊):外框(frame)若離基底左緣比間隙還遠(腳本把 AI 排在矩形上),舞台量出距離(`panelLeftExtend`,stageUnits.ts;間隙 `PANEL_EXT_GAP` = 12px,頁面可用 CSS 變數 `--st-ext-gap` 覆寫)寫 `--st-ext-l`,抽屜規則 `left: calc(-1 * var(--st-ext-l, 0px))`;外框已在間隙內時不延伸(不會比原本窄);右緣與上下不變,角落小視窗、停靠、寬版不套用(逐像素相同)。右緣同樣對齊「基底右緣 − 間隙」:舞台量外框右緣離基底右緣的距離(`panelRightExtend`)寫 `--st-ext-r`,抽屜規則 `right: var(--st-ext-r, var(--fs-gap-panel, 1em))`(原本讓出右側工具列的寬);量不到、寬版不寫(照原本的 right)。右側工具列 `.st-bar`(z 8)浮在面板(演員層)上面,按鈕仍可點。量外框位置時若演員外框直接排在 host 裡,用排位寫的終點(px)而不是過渡中途的位置。退避的右移(%)與 `awayOf` 的滑開(110%)都以加寬後的面板寬度算。

### 浮動工具退避 `layout.yield`

浮動工具(AI 面板、工具面板)開著蓋住底下的場景時,腳本用 layout 步驟讓**浮動工具自己**退避;基底場景與其他演員完全不動、不變透明。沒寫就不退避(舊腳本逐像素不變)。退避是**有開始、有結束**的一段狀態,透明度另有「淡化」開關:

- `{ "layout": { "yield": true } }` 開始退避(沒有淡化);`false` 結束退避並清除淡化(相容舊寫法)。
- `{ "layout": { "yield": { "fade": true } } }` 退避中開始淡化、`{ "fade": false }` 關閉淡化,都不結束退避;物件目前只認 `fade`(布林),其他鍵檢查器報錯。退避沒開時的 `{ fade }` 不產生效果。
- **自動結束**:所屬 checkpoint 場景結束時退避自動結束(時間軸:下一個 `checkpoint` 步驟開始時;示範/回應 react:場景切換 `unreact` 清掉回應時),腳本結束同理;scenes 的 `initial`/`entry` 是進場的絕對狀態,沒寫 yield 就是未退避。仍建議明寫 `false`:檢查器警告 `yield-unclosed`(開了沒在同一 checkpoint 內關閉)與 `yield-unopened`(關閉或淡化前沒有開啟);範圍是頂層步驟(到下一個 checkpoint)與各 checkpoint 的 `demo[].do[]`,不查 scenes 的 initial/entry;都只是警告。

依裝置分級(完整安全區寬,`fullWidthOf`)呈現,數字都在 `stageYield.ts` 的 `YIELD_LOOK`;**退避只管位置、淡化只管透明度**:

- 手機(≤ `FLAT.narrowPx` 640):退避 = 面板**左緣移到基底寬度的 50%**(`edgeFrac`,不是以面板自己寬度算;面板被基底右緣裁掉),不透明度維持 1;淡化 = 不透明度 0.70。
- 平板(641–899):退避 = 右移 7%(面板自己的寬度),不透明度 1;淡化 0.85。
- 桌機(≥ `FLAT.widePx` 900):退避 = 位置不動(沒有視覺變化);淡化 0.90。

退避與淡化各有一條進度(`yieldProgress` 的 `on` / `fade`,純函式;`yieldEvents` 把步驟與自動結束邊界排成時間表)由 layout 步驟的開始時間算:切換演 `YIELD_MS`(= `ENTER_MS`)inOutCubic,動畫中途反向從當下進度走;`prefers-reduced-motion` 直接到終點;seek 到哪一格結果都一樣。套用對象(`stage.ts` 的 `applyYield`):AI 助手的面板([data-slot="panel"])、有工具列按鈕的內容工具(演員外框或 pane 層);停靠(dock/rail/overlay/full)或整位排在 base 的不套用。寫 `--st-yield-o`、`--st-yield-x` 與 `data-st-yield`,樣式在 `flatStage.css`:不透明度用 filter、位移用 translate,不碰演員與排位寫的 opacity/transform,**不關 pointer-events**,退避中聊天與按鈕照常可操作。示範(`demo[].do[]`)與學員回應寫的 `layout.yield` 走 react:不論頁面是不是 `data-static`(示範還在演、學員還沒接手時不是),只要回應裡有 yield 就以它為準,依該步驟的經過時間演動畫、重演的舊步驟直接到終點;互動期間(`data-static`)沒有時間軸,只看示範寫的 layout、不演動畫;不在 flat 舞台沒有裝置分級,不退避。

**退避中面板自己演出時自動復原**:`yield` 是狀態旗標,實際退避與淡化進度 = 各自旗標進度 × `workShare`(`stagePanels.ts`,和 `awayOf` 同一份事件分類 chat/work 與時間表):面板演員自己的「演出」(需要注意力的動作:對話型 say/user/aiOpen:true(單純打開)/aiSend/aiChoose/aiApply 與成果呈現 meetWork/meetDoc/meetBoard…)演出時復原到前面;伴隨基底說話的**被動顯示更新不算演出**,不打斷退避(**面板動作分三級**:被動〔不打斷退避〕/ **只退出淡化**〔`PANEL_FADE_ONLY_KINDS` = aiSend:位移維持退避,只把淡化關掉,內容看清楚;`fadeShare`,基底再開口淡化回來〕/ 完整復原〔位移+淡化都復原〕;**帶代號的 `aiOpen`〔把提示詞填進輸入框〕是語音/旁白帶入,算被動**,`isPanelAttention`;`stagePanels.ts` 的 `PANEL_PASSIVE_KINDS`:asksOn、aiLook、chatMode;`PANEL_PASSIVE_AI_KEYS`:transcript、meetNotice、meetSide、meetAdd、meetHome、meet、meetTab、meetFocus、meetSelect、meetPick;沒列的保守算演出;其他有 toolState 的演員所有動作都算演出;`awayOf` 的分類不變)(不透明、不右移),輪到基底或其他演員(work)才退避回去;種類換的那一步在開頭演過渡(min(EXIT/ENTER_MS, 步驟長度)),連續同類不重複。沒有任何演員動作時照旗標退避;旗標關一律 0;時間軸、react(示範/回應)、互動期間三條路徑用同一個計算。

與窄畫面 `awayOf`(AI 面板開著、基底在演時面板整個往右滑開)的整合:`yield` 開著時面板改成「剩一半、更透明」的姿態,**取代**整個滑出,不疊加:`awayOf` 的結果乘 `(1 - 進度)`(`awayWhileYield`),CSS 兩者並存時 translate 為 `away × 110% + 退避位移`。進度 0 時原值不變。寬版基底往左讓面板的 `applySlide` 不動(基底仍照原規則讓位)。範例(會議畫面 + AI 面板):AI 面板打開的同時 `{ "layout": { "yield": true } }`,聊完 `{ "layout": { "yield": false } }`。

### 7.9 場景進場啟動流程 `entry`(2026-12-23,P1)

互動場景的 `scenes[].entry = { flow, target }`:`flow`(= 舊 `initial`,另有 `show`/`focus` 舞台動詞)每次進場走 `sceneScreen` 重跑;`target`(`<演員>:<目標>` / `css:<選擇器>` / 陣列)是提示呼吸的唯一目標(非 legacy 不退回共用 TARGETS)。舊場景載入時由 `normalizeEntry` 自動轉換(initial→flow、trigger→css 目標、legacy)。目標逾時(1.5s)找不到:舞台根 `data-entry="missing"` + `entry-target-missing` 事件,草稿頁橫幅、學員頁退回舊行為。演員用 interface-spec 的 `attendTargets` 宣告目標與前置狀態(`needs`),目前 ai-assistant 已實作 `ask:<id>`。細節見 README「場景進場啟動流程」。
