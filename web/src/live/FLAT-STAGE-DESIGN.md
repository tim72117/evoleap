# 乾淨無縮放的舞台(flat stage)設計與盤點

狀態:**設計稿,尚未實作**。本文只做讀程式盤點與設計,沒有改任何程式、腳本或資料庫。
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
| 左右工具欄 | 無 | `.staticRail` 絕對定位 left 8px、72px 寬;寬度預留常數 `RAIL_SPACE=84`、`RAIL_STACK_BELOW=700`(`StaticActor.tsx:35-36`、`InteractiveScenePage.module.css:464-473,514-532`);ai-float 時 `.staticLayer` 左右 padding 清 0(`:412`) | ai-float 的 `.af-bar` 右緣 `right:max(0.4em, env(safe-area-inset-right))`(`ai-float/actor.css:29`) | 同左,窄時按鈕列改橫排於卡片上方(`@container max-width:700px`) |
| 窄畫面抽屜 | — | ai-float 面板 `@container (max-width:640px)` 變底部抽屜、高 82%(`ai-float/actor.css:61-64`);env-tabs 同(`env-tabs/actor.css:53-55`) | 同 | 同 |
| `safe-area-inset-*` | `shell.css:29-30,245` 只有全螢幕時用 | 頁面只有底部的 `.modes`、`.bareBar`、`.momentPop`、`.resumeAt` 用(`:841,846,928-929,1045-1046,1264-1272,1500,1514`);**`.staticLayer` 本身沒有用 `env()`** | `webSize.ts:25` 用探針量 `safe-area-inset-top` | 見左 |
| `--af-reserve`(工具欄佔的寬) | — | `ai-float/actor.ts:272-281` 量 `bar.offsetWidth+14` 與 `document.documentElement.clientWidth`,寫成 `max(1em, calc(Npx + env(safe-area-inset-right)))`;`ai-float/actor.css:20-23,45,51,62-63`、`env-tabs/actor.css:53,55`、`then-now/actor.css:276-278` 讀它 | 同 | 同 |

### 1.5 不一致與已知問題(給設計用的證據)

1. **窄畫面門檻不統一**:600(`InteractiveScenePage.module.css:1026,1136,1163…`)、640(ai-float container query `ai-float/actor.css:60`、`:600` 在 css:600)、700(`RAIL_STACK_BELOW` `StaticActor.tsx:36`、`.modes` `css:1518`)、820(`useMedia('(max-width: 820px)')` `InteractiveScenePage.tsx:129`、css:54,838)、500 高(`phoneLandscape` `:131`)、播放器 compact 560(`shell.ts:283`)。
2. **演員自己量視窗**(違反「演員拿安全區矩形」):`browser/actor.ts:559`(`Math.min(window.innerWidth, window.innerHeight) < 600` 決定畫成手機)、`claude-desktop/actor.ts:621-624`(同樣 600 與 `innerWidth >= 900`)、`ai-float/actor.ts:276`(`documentElement.clientWidth`)、`webSize.ts:11`(`webFontPx` 用 `innerWidth`)。
3. **標題列/進度條的讓位有兩套**:R4 用 `webSize` 量返回鈕(`webSize.ts:33-37`),R3 用 CSS 固定 60px/`--phase-bottom`(`css:386,1524`);R4 的 PhaseBar 讓位只靠 `.phased .box {top}`,與 `webSize` 的 `paddingTop` 疊加。
4. **字級兩套**:R3 `--actor-font:16px`、`--u: clamp(9px,2.3cqw,18px)`(`css:439-444`);R4 `fontSize = min(webFontPx,16)/scale`(`webSize.ts:49`);旁邊的卡片 `--u:11px`(`css:594-597`)。
5. **R3 內仍有縮放**:`fixedSize`(3D 列印等)與 `matchVideo`+`selfPress` 的 `zoomed` 在 R3 內用 `transform: scale`(`StaticActor.tsx:962-1015`),所以「疊層=不縮放」並不完全成立。
6. **最大寬度**:R3 用腳本 `place.w`(如 window 1728、left 1100、right 620)當 `maxWidth`(`StaticActor.tsx:937-941`),跟影片版面綁在一起;`asPage` 時另用 `PAGE_WIDTH=640` 與 `matchVideoWidth`(`:33,951-961`)。
7. **ISS-37 全文本機讀不到**(omixor-local 連線失敗),僅能以 software 1.2 的修法 commit `43b2814`(v0.91.0)的改動推斷:`StaticActor.tsx` 新增 `watchRef`(互動模式中照腳本播的段落,`cue.watch`)、`ai-float` `props.toolbar:'used'`、`.af-bar[hidden]{display:none}`(`ai-float/actor.css` 末行)、`.et-views[hidden]{display:none}`(`env-tabs/actor.css`)、`PhaseBar` 寬度 520→880、手機草稿切換時標題讓位(`InteractiveScenePage.module.css:1060-1063`)。**需要使用者確認 ISS-37 原文,才能逐條對照本設計是否涵蓋。**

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
- **CSS**:`container-type: size` 讓演員 CSS 直接用 `@container fs (max-width: …)`、`cqw/cqh`。目前 `.staticLayer` 已有 `container-type: inline-size`(`css:435-437`),ai-float 與 env-tabs 已經在用 container query(`ai-float/actor.css:60,66`),所以是自然延伸。
- **JS**:`ctx`/mount 參數新增 `safe: { w, h, narrow, phone }`(從 `.fs-safe` 的 `ResizeObserver` 取),`browser`、`claude-desktop` 用它取代 `window.innerWidth`(`browser/actor.ts:559`、`claude-desktop/actor.ts:621-624`)。

### 3.3 腳本宣告(新增頂層欄位,向下相容)

```jsonc
{
  "stage": "flat",                       // 明示走 flat stage;"scaled" 明示走縮放舞台;不寫 = auto(見 3.6)
  "safeArea": {                          // 全部選填;單位 px,或 "auto"
    "maxWidth": 1200,                    // 內容最大寬,置中;預設 auto = 不限(取安全區寬)
    "inset": { "top": 0, "right": 0, "bottom": 0, "left": 0 },   // 額外內距,疊加在舞台自動保留之上
    "reserve": { "tools": "auto" }       // 右側工具欄:auto = 有 ai-float 且工具列顯示時才保留;"none" = 不保留
  }
}
```

- `StageScript` 型別新增 `stage?: 'flat' | 'scaled'`、`safeArea?: {...}`(`src/live/types.ts:81-92`);`scene.ts` 驗證欄位(未知鍵拋錯,遵循現有的錯誤風格,如 `scene.ts:114`);`check-script-interface.mjs` 新增頂層欄位檢查。
- 舞台自動保留的項目**腳本不用寫**:標題列、PhaseBar(`phases` 有寫才佔)、控制列與字幕、手機底部工具列、`env(safe-area-inset-*)`、左側按鈕列(演員有 `controls` 時)。
- 只有 `safeArea.maxWidth/inset/reserve` 是腳本層級的覆寫;**不放 per-演員**(不同演員要不同寬度,用演員自己的 `place` 在安全區內分配)。

**已實作:右側浮動工具列的保留(2026-12-18)**——`flatStage.css` 的 `.fs-root` 新增 `--fs-tools-w`(工具列寬,ai-float 量到後寫回,量到前 `:has(.A-ai-float)` 預設 62px)、`--fs-tools-on`(1 或 0)、`--fs-tools`(兩者相乘);`.fs-safe` 的右緣 = `max(--fs-right + --fs-tools, 置中邊界)`。腳本 `safeArea.reserve.tools`:`"auto"`(預設)保留,`"none"` 不保留(`flatVars` 輸出 `--fs-tools-on: 0`;`checkFlatSpec`、`check-script-interface.mjs` 驗證)。工具列(`.fs-root .A-ai-float .af-bar`)貼安全區右緣外的那一條,演員拿到的安全區不含工具列;ai-float 在 flat 下 `--af-reserve` 固定 `1em`、`--af-reserve-base` 為 `0px`,不再重複讓位。`toolsReserved(fsRoot)`(flatStage.ts)讓演員讀這個設定。

**已實作:ai-float 工具停靠(2026-12-18)**——獨立工具的面板可用 `toolDock` 飛到展示區:flat 舞台的展示區就是 `.fs-safe`(含 `safeArea.maxWidth`、`inset`;右側工具列預留 `--fs-tools` 已經從安全區扣掉,不再重複扣;`reserve.tools` 為 `"none"` 時由 ai-float 自己扣工具列的寬)。規則細節見 `actors/ai-float/INTERFACE.md`。

### 3.4 窄畫面與手機收斂規則(統一門檻)

統一成**兩個**語意,而不是現在的 560/600/640/700/820 混用(§1.5-1):

| 語意 | 條件(以 **安全區容器**量,不是視窗) | 行為 |
|---|---|---|
| `narrow` | 安全區寬 < 640px | 左側按鈕列改橫排於上方(現 `@container max-width:700px`,`css:514`);ai-float/env-tabs 面板變底部抽屜(現 `ai-float/actor.css:60-64`);`--fs-max-w` 失效改滿寬;演員 `--u` 用 `cqw` 縮 |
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
5. **`container-type: size` 的副作用**:size containment 讓元素不再被內容撐開,`.fs-safe` 必須有明確寬高(由 inset 決定,可行),但 `then-now`、`ai-float`(`.af-wrap` 已是 `container-type:size`,`ai-float/actor.css:13`)巢狀 container 命名要避免與 `fs` 衝突;`.staticLayer` 現在是 `inline-size`(`css:435`)——改 `size` 後 `@container (max-width)` 查詢行為相同,但高度查詢是新增能力,需檢查 `ai-float/actor.css:66` 的 `@container (max-height: 500px)` 會改以哪個容器為準。
6. **字級在大螢幕過大/過小**:R3 的 `--u: clamp(9px, 2.3cqw, 18px)`(`css:441`)與 R4 的 16px 上限是不同行為;統一後某些課的字級會變(需決定基準,§6-3)。
7. **R4(allLive)課改成 flat 後,版面座標不再是 1920x1080**:`look:'card'` 演員內若有以 px 寫死、仰賴縮放補償的尺寸(`webSize.ts:49` 的 `/ scale`)會變成實際 px,視覺上可能比現在大或小;需逐演員檢查(不在本次視覺檢查範圍)。
8. **影片版不受影響的保證**:`shell.ts` 的 `fit()`、`.vp-canvas`、`stage.css` 全不動;風險在 `webSize.ts` 與 `freePress.ts` 的共用——要以 `stage==='flat'` 守門,不能在舊路徑改行為。
9. **測試**:`scene.test.ts`、`demoEngine.test.ts`、`pages.test.ts` 等會受 `StageScript` 型別與判斷函式合併影響(專案規定開發中只跑相關測試,本次沒有跑也沒有寫)。

---

## 6. 待使用者決定

1. **是否採 auto 判斷**:已採用(0.95.0):沒寫 `stage` 時,用 `ai-float` 或有互動點/自帶互動的腳本自動走 flat,明寫 `scaled` 例外。
2. **R2(`interaction:'stage'`,l0 的 0.0/0.1/0.2/intro 舊課)要不要一起併進 flat**:併進去要重做 `ActorPush`;不併則「互動式腳本統一」會留一個例外。
3. **字級與最大寬度基準**:flat 的內容最大寬與基準字級(現有 16px/`--u` 最大 18px/`PAGE_WIDTH` 640/`place.window` 1728)。建議:安全區寬度上限 1200px、字 16px;請確認。
4. **`fixedSize` 與 `zoomed` 演員**(3D 列印繪圖、模擬器類):由演員在安全區內自己縮放內容,還是 flat 不支援這類演員(留在 R1/R3)。
5. **窄畫面門檻**:統一用 640(安全區寬)為 `narrow`,或沿用 600/820 其中之一;及手機橫放(`phoneLandscape` 高 <= 500)是否算 `phone`。
6. **字幕位置**:互動時字幕留在安全區下緣保留區(現行 `bottom:66px`),還是疊在安全區內可關閉(現有 `CaptionToggle`)。
7. **PhaseBar 寬度與位置**:目前 `min(880px,100%)`(43b2814 剛改過);flat 是否與 `--fs-max-w` 同寬。
8. **ISS-37 原文**:請提供或貼上,以便逐條核對 §5-3。
9. **文件更新時機**:INTERFACE-POLICY 與 README 的更新點(§3.7)要在實作時一起改,還是先改文件定規格(依你的 course-changes-sync-docs 慣例,課程重整需同步 DOC-17 與課程文件;腳本清單出來後再評估)。
10. **互動式腳本的範圍**:A(有 cue)10 份、B(live+demo)205 份、C(只有 interact)3 份;flat 是否一律涵蓋 A+B(215 份,建議),C 層 3 份(絕對矩形、blocking、未掛課為主)是否排除或另案。
