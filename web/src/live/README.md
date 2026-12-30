# 即時教學畫面引擎規格

目標：教學影像不再錄製，改成「腳本 → 即時畫出」。課程頁直接在頁面上播放（可暫停、拖曳、倍速、複製畫面上的文字）。

引擎是一組 ES module，放在 `web/src/live/`，由 Vite 打包成獨立的 chunk：只有課程頁、展示頁（與 Claude Code 主題頁展開示範影片時）才下載，首頁與課程地圖不會載入引擎和演員（`site/lazyPage.tsx`，路由在 `home/routes.tsx`、`courses/routes.tsx`）。公開頁面不要靜態 import `live/` 的執行程式（只 import 型別沒關係），不然整包會回到首頁就要下載的主程式：

```
web/src/live/
  shell.ts / shell.css                播放器外殼:時間軸、播放控制、舞台縮放、字幕、全螢幕(第 2 節)
  narration.ts                        分段旁白音檔的播放(外殼用):依外殼時鐘決定播哪一段
  stage.ts / stage.css                舞台:時間表、旁白長度、字幕、章節、練習點、教學效果(2A)
  camera.ts                           鏡頭:提示點 → 關鍵點 → 依時間算出鏡頭姿態
  types.ts                            共用型別:腳本格式、演員介面(Actor)與 defineActor
  actors/index.ts、actors/lazy.ts     演員登記表(ACTORS,一開始是空的)與依 cast 用到才下載登記的載入器
  actors/<名稱>/actor.ts、actor.css    演員(2A.1)
  kit.ts / kit.test.ts                舞台與演員共用的動畫工具(第 6 節)
  place.ts、blocking.ts、teacher.ts   位置與直式換算、調度、老師開場(「直式舞台」「調度」「老師開場」三節)
  liveSurface.ts、aiDock.ts、mark.ts  自由操作的共通模式、AI 對話框、圈選(「自由操作」「AI 對話框」兩節)
  art/                                演員共用的繪圖(例如 manual-office、agent-office 的人物與辦公室)
  scripts.ts                          載入腳本:loadScript / loadVoice / loadMix(向 GET /api/scripts 取)、useScriptPaths()(管理員的腳本清單)
資料庫(腳本資料表)  舞台腳本(2A.2),路徑像 l0/0.0-tools.json;repo 裡沒有
web/src/content/live/<課程>/site/    腳本用到的網頁素材
web/scripts/lib/liveScripts.mjs      本機工具取得、上傳腳本(第 2.0 節)
```

```
┌──────────────────── 外殼 Shell(shell.ts) ─────────────────────┐
│ 時間軸 · 播放控制 · 舞台縮放 · 字幕 · 練習點暫停 · 全螢幕          │
│  ┌──────────── 舞台 Stage(stage.ts) ──────────────┐   ← kit   │
│  │ 章節卡 · 圈選 · 鏡頭 · 虛擬滑鼠 · 演員出場退場   │            │
│  │   演員 actors/<名稱>/:claude-desktop、finder…   │            │
│  └─────────────────────────────────────────────────┘           │
└────────────────────────────────────────────────────────────────┘
        ▲ 腳本(GET /api/scripts/…):演員表、步驟、旁白、章節、練習點
```

- **外殼**只管時間和播放，不知道畫面長什麼樣，只要內容提供「總長度」與「畫出某個時間點」。
- **舞台**負責「怎麼演」，**演員**負責「長什麼樣」（2A）。
- **腳本**是資料：換腳本就是換內容。
- **kit** 是舞台與演員共用的繪製手法工具，見第 6 節。
- 繪製層（第 3 節）與素材包（第 5 節）是之後的規劃，尚未實作。

---

## 1. 共同原則：畫面是時間的純函式

所有繪製都必須滿足：**給定腳本與時間 t，畫面唯一確定。**

| 規則 | 原因 |
|---|---|
| 不用 `setTimeout`、`setInterval`、`requestAnimationFrame` | 時間只能來自外殼傳入的毫秒數 |
| 不用 CSS `animation`、`transition` | 會依真實時間跑，拖曳、逐格截圖時對不上 |
| 不用 `Date.now()`、`performance.now()`、`Math.random()` | 用傳入的時間與 `kit.rand(seed)` |
| 素材在 `load` 階段全部預載完，`render` 期間不發網路請求 | 拖曳、截圖時不能等載入 |
| 可以讀版面（`offsetWidth`、`kit.rectIn`），但只能在 `mount` 或依時間決定的時機讀 | 讀出來的值也要對同一個 t 一致 |
| 文字用真的 DOM 文字，不畫進 canvas 或圖片 | 腳本開放選取時學員可以選取、複製；字幕與螢幕閱讀器可用 |

---

## 2. 外殼 Shell（`shell.ts`）

### 2.0 腳本在哪裡、本機工具怎麼取得

腳本、旁白清單、章節音軌清單以**線上資料庫為準**，repo 裡沒有（備份在 GCS，見 `server/backup/README.md`）。`npm run voice`、`mix`、`record:live` 與 canvas 工具共用 `scripts/lib/liveScripts.mjs`，透過 evoleap CLI 取得（需要 Go；先登入一次：在 `server/` 執行 `go run ./cmd/evoleap login`；`EVOLEAP_CLI` 可指定現成執行檔）。

- 預設 `https://evoleap.io`；`--api http://127.0.0.1:8190`（或 `EVOLEAP_API`）換伺服器。取不到就報錯，不會改讀別的地方。
- `--dir 資料夾`（或 `EVOLEAP_SCRIPT_DIR`）讀本機草稿，清單寫在腳本旁邊。
- `voice`、`mix --publish` 產生的清單先寫在 `web/recordings/live/<主機>/`；加 `--push` 才上傳（沿用腳本屬於哪一課），沒加時印出上傳指令。腳本本身要先 `evoleap script push` 上傳。
- 改線上腳本（草稿）：`evoleap script get -path P -out 檔案` → 修改 → `evoleap script draft-push -file 檔案 -path P`（回傳帶 `scriptId`）→ 播放頁網址加 `?draft=1` 預覽(本機開發站 5190 的腳本與草稿清單一律轉發到正式機,帶 `evoleap login` 的 token,有草稿就是草稿;沒登入過就讀本機,登入後重開 dev server)（只有管理員有效；寫 `&draft=1` 接在既有參數後面）→ `evoleap script publish -id 腳本ID`（`-path` 的舊用法還能用）。主腳本的 `.voice.json`、`.mix.json` 草稿會一起發布。草稿建立後正式版本被改過會擋下（確定要覆蓋加 `-force`）。其他：`script drafts` 列出（每筆有 `scriptId`）、`draft-get -id`、`draft-drop -id`（丟掉主腳本連旁白、音軌清單的草稿）、`script outline -path P [-draft]`（唯讀大綱：一步一行，含索引、id、動作、旁白前幾字；改腳本前先看結構用，也能用 `-id`、`-file`）。
- `evoleap script push` 仍是直接改正式版本。`voice`、`mix`、錄影、canvas 目前只讀正式版本，草稿也不在 `gcs.mjs export` 的備份裡。

### 2.1 舞台尺寸

- 邏輯尺寸固定 **1920 × 1080 px**，外殼用 `transform: scale()` 縮放到容器大小。舞台與演員一律用 px（或 `--u`）排版，`kit.rectIn`、鏡頭、滑鼠座標都在這個座標系。
- 字幕與控制列由外殼畫在畫面下緣；舞台的鏡頭推近時，目標下緣最多到畫面 68% 高，避開這一區。
- 例外：腳本頂層寫 `"stage": "flat"`（沒寫時，用 `ai-assistant` 的腳本、有互動點／自帶互動的腳本也自動走 flat；明寫 `"scaled"` 則一律縮放。乾淨無縮放的舞台，`flatStage.ts`、`flatStage.css`、設計見 `FLAT-STAGE-DESIGN.md`）時沒有 1920×1080 與縮放：影片舞台與互動時的靜態演員層共用同一個真實 CSS px 的「安全區」（標題列、進度列、字幕、控制列由頁面讓開，最大寬 1200、基準字 16px，可用頂層 `safeArea: { maxWidth, inset }` 覆寫）。演員不讀視窗大小，用 container query 或 `safeSize / isNarrowSafe / isWideSafe`。沒寫 `stage` 的腳本完全不變。

### 2.2 時鐘

外殼自己推進時間；有旁白音訊（`audio`）時以音訊的 `currentTime` 為主時鐘，避免影音不同步。畫面一律透過 `renderAt(ms)` 畫出，而且可能以任意順序呼叫（拖曳、倒轉），見第 1 節。

### 2.3 API

型別與行為說明都在 `shell.ts` 開頭。

```js
import { mountShell } from "../live/shell";
import "../live/shell.css";

const vp = mountShell(container, {
  stage: element,                 // 1920×1080 的內容(例如 createStage 用的 div),外殼負責縮放
  title, duration,                // duration:總長度(毫秒)
  renderAt: (ms) => …,            // 畫出 ms 時的畫面
  chapters: [{ at, label }],
  captions: (ms) => "字幕" | "",
  stops: [{ at, title, body }],   // 練習點:播放經過時自動暫停
  clips: [{ at, ms, url }],       // 分段旁白:在 [at, at+ms) 之間播放,跟著外殼的時鐘同步(拖曳、倍速、暫停、練習點)
  audio, progress, globalKeys, onFullscreenRequest, autoLandscape,
});
vp.play() / pause() / seek(ms) / setRate(x) / toggleFullscreen() / update(opts) / destroy()
vp.time / vp.playing
```

內容晚一點才準備好時（例如腳本還在載入），先用 `stage` 掛上外殼，之後用 `vp.update({ duration, renderAt, chapters, … })` 補上。

### 2.4 外殼負責、舞台與演員不用管的事

字幕顯示、練習點暫停、旁白音訊播放、播放控制列、章節、鍵盤操作、全螢幕。

| 行為 | 說明 |
|---|---|
| 時間軸 | 拖曳（滑鼠、觸控共用）、懸停預覽時間與章節名稱、章節刻度 |
| 速度與字幕 | 0.5×–2× 選單；字幕開關會記住 |
| 全螢幕 | Fullscreen API，Android 進入全螢幕時鎖定橫向；iPhone 不支援元素全螢幕時改用固定滿版，直向時提示轉橫向 |
| 手機橫放 | 播放中或看過一部分時，手機轉橫向自動滿版，轉回直向恢復 |
| 控制列 | 播放中 4.5 秒沒動作自動隱藏（全螢幕時也隱藏游標）；暫停時一直顯示 |
| 手勢 | 桌機點畫面播放暫停、雙擊全螢幕；手機點一下顯示／隱藏控制列，左右兩側點兩下倒轉／快轉 10 秒 |
| 鍵盤 | 空白／K 播放暫停、←→ 5 秒、J／L 10 秒、, . 逐格、0–9 跳到 0%–90%、F 全螢幕、C 字幕、M 靜音、< > 速度、Home／End |
| 其他 | 記住看到哪裡、播放時螢幕不休眠（Wake Lock）、系統媒體控制（Media Session）、切換分頁自動暫停（時鐘不是單一音軌時，包括分段旁白）、暫停時可以選取複製畫面文字（只在腳本以 `selectable` 開放的段落，預設不能選取）、手機直向小尺寸版面 |

### 2.5 課程頁直接掛載

單課資料（`src/content/l0Lessons.ts` 等）的影片設定 `live: 'l0/0.0-tools.json'`（資料庫裡的腳本路徑）時，課程頁改用 `web/src/courses/LivePlayer.tsx` 播放：

1. `createStage(div)` 建立舞台，`mountShell(box, { stage: div, … })` 直接掛在課程頁上。
2. `loadScript(path)`（`scripts.ts`，向 `GET /api/scripts/{path}` 取；播到那一課才載入），等字型載入後 `stage.load(script)`，再用 `vp.update` 補上長度、章節、字幕、練習點。
   腳本不打包進前端，放在資料庫的腳本資料表（掛在某一課底下的有歸屬，沒有掛的是未歸屬腳本）。伺服器依那一課的狀態與存取方式把關（草稿只給管理員、登入後免費的要登入），未歸屬的只給管理員。改腳本、掛到哪一課用 `evoleap script push`。線上資料庫是唯一來源。
3. 播放秒數透過 `onTime` 回報給課程頁；腳本裡標了 `lessonStep` 的章節透過 `onCues` 回報，課程頁播到那裡就展開對應的步驟。
4. 全螢幕、手機橫放滿版與播放器的快捷鍵都由外殼處理（焦點在播放器裡時 ←/→ 是倒退／快轉，在頁面上時由課程頁切換步驟）。

### 2.6 檢查畫面

已上架課程的即時教學畫面直接在課程頁（例如 `/courses/software`）播放，和學員課程頁是同一個播放器（有旁白語音，但不記播放進度；`LivePlayer` 的 `saveProgress={false}`）。腳本有錯時播放器會顯示錯誤訊息（含第幾步）。

以前有一個內部預覽頁（只畫出某個時間點的畫面、給 Playwright 逐段截圖用），因為播放已經搬到研發基地頁，已經移除。要逐時間點檢查畫面時，在課程頁或研發基地的 `/base/live-script`（即時腳本頁，AI 工具改後端臨時腳本時自動重新載入）的播放器拖到該時間點，或用 canvas MCP（本文「畫面快速檢查」），或在測試裡直接 `createStage(div)` → `stage.load(script)` → `stage.renderAt(ms)`；互動場景的試做頁（`/base/actor-interaction/*`）也能播放腳本。

**課程互動場景的 E2E（`@course`，手動執行）**：`e2e/course-interactive.spec.ts` 對「指定的已發布課程」逐一檢查互動場景（播放器 `data-phase="interacting"`）：進入時要有互動呼吸提示（`.attend-ring`，動畫 `attend-wave`，見 `studio/interactive/attend.ts`）、逐步點提示的目標、每步後沒有 console／網路錯誤且演員不空白、提示在畫面內、按「下一段」後影片接著播。預設不執行（沒設 `COURSE` 時整組 skipped，CI 分片不受影響）。用法：`COURSE=launch/0-3 npm run e2e:course`（多課用逗號；`-- --project=desktop|mobile`）；要測真實課程資料時加 `COURSE_BASE=http://localhost:5190`（指到有該課的 server，設了就不另外啟動測試 server）。指定的課不存在、未發布或腳本沒有 `checkpoint` 時會 skip 並說明原因。

**MCP 截圖 `live_screenshot`（影片編輯器 `/member/editor` 的預覽播放器處理，`member/editor/previewCapture.ts`）**：`at_ms` 先把舞台畫到那個時間點、同步複製畫面後立刻畫回原位。`scope` 省略或 `svg` = 只截 svg 演員（`captureSvg.ts`）；`stage` = 整個預覽舞台（舞台內的一切：browser 網頁內容、桌面、AI 面板；不含播放器控制列）；`actor:<代號>` = 只截 `.slot[data-cast=代號]` 那位演員。stage／actor 由 `captureDom.ts` 做：深複製 DOM 並把算好的樣式寫進複本，圖片與背景圖轉 data URL，包成 `<svg><foreignObject>` 畫進 canvas（不加函式庫）；同來源 iframe（srcdoc）會展開，長邊上限 1280。錯誤會說明原因：代號不存在、演員未登場／已退場／透明、舞台尺寸 0（編輯器不在前景）、canvas 被汙染。限制：網頁字型退回系統字型、跨來源 iframe 畫成灰底、video 與捲動位置不保留、偽元素只處理有文字內容的 `::before`／`::after`、`/base/live-script` 舊頁只支援 svg。純邏輯（scope 解析、尺寸）測試在 `captureDom.test.ts`。

**腳本靜態檢查（後端，不開瀏覽器）**：`evoleap script check -path 路徑 [-tags interactive] [-all] [-list]`，規則與標籤架構、如何加規則見 `server/internal/scriptcheck/README.md`（例如互動場景必須設 `trigger` 提示呼吸）；與 `check-script-interface.mjs`（演員介面檢查）是兩套。

---

## 2A. 舞台與演員（已實作）

示範畫面拆成兩種角色：

- **演員**（`actors/<名稱>/`）：一個可以重複使用的示範元件，例如 Claude 桌面版、Finder。只負責「長什麼樣、每個動作畫成什麼樣子」，並告訴舞台各個目標在哪裡。
- **舞台**（`stage.ts`；`createStage(root)` 回傳 `load(script, { voice })`、`renderAt(ms)`、`duration`、`chapters`、`captions`、`stops`、`narrations`、`cameraKeys`，型別是同一個檔案裡的 `Stage`）：負責「怎麼演」。包括時間表、旁白長度、字幕、章節、練習點、演員的位置與出場退場，以及所有教學效果：章節卡、圈選與說明、鏡頭推近與平移、虛擬滑鼠。

效果寫在舞台，所以任何演員都能用；演員遵守同一份規格，所以可以抽換，也能安排到任何場景。

### 2A.1 演員規格

```
actors/<名稱>/
  actor.ts    必要:export default 用 defineActor 宣告的演員;開頭 import { kit } from "../../kit"、import { defineActor } from "../../types" 與 import "./actor.css"
  actor.css   必要:所有選擇器以 .A-<名稱> 開頭,不用 id,不影響舞台與其他演員
```

資料夾名稱必須等於演員的 `name`。**不用手動登記**：`actors/lazy.ts` 用 `import.meta.glob('./*/actor.ts')` 找出所有演員，舞台 `load` 時依腳本 `cast` 用到的名稱呼叫 `ensureActors`，只下載那幾個並放進 `ACTORS`（名稱對不上時報錯）；不經舞台、直接用 `ACTORS` 的地方（演員展示、互動練習）要自己先呼叫 `ensureActors`。演員的樣式由 `actor.ts` 自己 import，跟著那個演員一起下載；腳本用到沒有的演員名稱，載入時報「找不到演員」。研發基地的試作演員（`studio/*/registerActors.ts`）直接寫進 `ACTORS`。有素材要預載的演員宣告 `load(script)`，`ensureActors(names, script)` 會一併呼叫。

演員的介面是 `types.ts` 的 `Actor`：`defineActor<動作種類, 步驟, props, 狀態, 目標名稱>({ … })` 會在編譯時檢查，缺少必要成員（`name`、`kinds`、`duration`、`mount`）、`kinds` 與步驟型別對不上、`autoFocus`／`cues` 回傳不在目標名稱裡的值，`tsc` 都會報錯。

```ts
import { kit } from "../../kit";
import { defineActor } from "../../types";
import "./actor.css";

export default defineActor({
  name: "claude-desktop",
  kinds: ["user", "say", "ask", "choose", …],       // 會的動作;腳本裡步驟的鍵名就是動作種類

  duration(kind, step, props) { return ms; },        // 這個動作的自然長度
  autoFocus(kind, step) { return "composer"; },      // 選用:camera auto 時建議看哪裡;false = 全景,undefined = 沿用
  cues(kind, step) { return [{ at: 0, target: "composer" }, { at: 700, target: "send" }]; },
                                                     // 選用:鏡頭提示點(at 為相對於動作開始的毫秒;target 同 autoFocus 的回傳值)。
                                                     // 有 cues 就不用 autoFocus;一個動作需要多次運鏡時才寫
  cursor(kind, step) {                               // 選用:需要虛擬滑鼠的動作回傳時間表(相對於動作開始)
    return { moves: [{ at: 300, target: "option:2", shape: "pointer" }, …], clickAt: 2400 };
                                                     // shape(選用):滑鼠到了這一點之後的游標型式,由演員依目標物件給:
                                                     // text(輸入游標,輸入框、程式碼區)、pointer(手指,按鈕、連結)、grab(拖曳),沒寫 = 箭頭
  },

  mount(root, props) {                               // 登場:在舞台給的位置(root)裡建立畫面
    return {
      render({ events, view }, ms) { … },            // 必要:畫出 ms 時的樣子(view 只有有狀態的演員才有)
      target(name, view) { return element | null; }, // 必要:目標名稱 → 元素,給鏡頭、圈選、滑鼠用
    };
  },
});
```

- `frame.events` 是「已經開始的、屬於這個演員的動作」，依時間排列，每一項有 `{ kind, step, start, dur, local, p }`。舞台的 `show`／`hide` 帶的其他欄位會以 `kind: "props"` 傳進來。
- `frame.voiceLevel`：這一刻正在念的**角色台詞**（腳本裡角色自己的聲音：演員的 `say` 有配音，含互動示範 `demo[].do` 裡的）的音量 0..1（已平滑）；**旁白不算**，沒有台詞在念或那段沒有音量資料時是 `null`。舞台把台詞的開始時間記在 `stage.speakerLines`（示範裡的由 `demoSpeakerLines` 排好、`stage.setExtraVoice` 補進），用 `voiceLevel.ts` 的 `voiceLevelAt` 搭配 `stage.load(script, { voice, levels })` 帶入的 `.voice.json` levels 算出，不看 `<audio>`，所以播放、拖曳與錄影（音軌事後混音）得到同樣的值；呼叫 `load` 的地方要把 `voice.levels` 一起傳入。舞台的時間不是播放時間軸時（互動示範的舞台只照回應重畫），用 `stage.setVoiceLevel(fn)` 自己提供。
- `render` 會以任意順序呼叫（拖曳、倒轉），畫面只能由 `events` 與 `ms` 決定，見第 1 節。
- 演員自己的版面用 `--u`（1920 寬時 18px）或相對單位，大小跟著舞台給的位置走。
- 每個演員在 `actor.ts` 開頭列出：props、動作與欄位、目標名稱。這份說明也是給 AI 寫腳本看的。

現有演員：

| 演員 | 動作 | 目標 |
|---|---|---|
| `claude-desktop` | user、thinking、say、tool、edit、todos、ask、choose、mode、modeMenu（card：開著模式選單停住給說明用）、newSession、session、menu、fork、state、tell（跨 session 傳訊息）、panel（打開右側窗欄）、remote（按窗欄裡的 Remote Control 開關，要先 panel；窗欄只在腳本用到 panel／remote 時才出現）；多個 session 見 `actor.ts` 開頭；其他動作可加 `"in": "session 名稱"` 瞬間記到背景 session；介面語言用 `props.lang` 選 `lang/<語言>.json`，目前有 `zh-TW`（預設）與 `en`，新增語言就加一個檔案 | composer、input、send、mode、model、head、panel、remote、sidebar、log、latest、ask、option:N、user、say、tool、edit、todos、new、sessions、session:名稱、more:名稱、menu、menuitem:項目、sent、inbox |
| `finder` | open、mkdir、create、delete、rename、select、drag、drop、highlight（有狀態，見 2A.5；擬真 macOS Finder，選用 props:tree、open、title、sidebar、view:list/icon、theme:light/dark/auto） | window、file:名稱（或 item:名稱） |
| `mac-screen` | app、clock、browse、closeWindow（有狀態；browse 在桌面上開 Chrome 風格的瀏覽器視窗，內容是 browser 演員的網頁素材，closeWindow 關掉；擬真的 macOS 桌面：選單列（蘋果、App 名稱、選單、狀態圖示、時間）、原創桌布、Dock（執行中小點）、桌面圖示；全用 CSS 與內嵌 SVG 畫，沒有 Apple 的圖樣；字級跟著容器大小，容器 ≤ 640px 時簡化；`page: true`；可當舞台的基底演員；props：`appName`、`time`、`wallpaper`（dawn／meadow／dusk／ocean／sand）、`dock`、`desktop`；規範見 `actors/mac-screen/INTERFACE.md`） | window、menubar、dock、dock:代號、item:名稱 |
| `browser` | site、width、scroll、go、click、fill、reload、probe（畫面測試游標）（有狀態；網頁放在 Shadow DOM，寬度條件由腳本指定的寬度判斷，素材在 `content/live/<課程>/site/<版本>/`（`index.html`＋`styles.css`＋選用 `script.js`，或改成 `index.tsx` 元件；同一版本兩種並存時用 `index.tsx`，元件不能用 state、effect），版本名稱不能重複；`props.look`：`card`（手機畫成手機、桌機畫成瀏覽器視窗，網頁照畫面寬度排版，可直接操作）、`board`（不畫瀏覽器框的畫板）；網頁在演員的 `load` 時才下載，`props.site` 要寫，不經舞台直接呼叫 `init` 的地方要先呼叫 `load`；fill 逐字填表單欄位，填完觸發 input／change；表單送出不會離開頁面） | window、tab、addressbar、content、viewport、section:id、sel:css選擇器 |
| `iphone-screen` | clock（有狀態；擬真的手機主畫面：狀態列、動態島、App 圖示格、底部 Dock、Home 指示條；與 mac-screen 的手機大小畫面同一份；props：`time`、`wallpaper`、`dock`；`device` 的 iPhone 外框；詳見 `actors/iphone-screen/INTERFACE.md`） | window、status、dock |
| `ipad-screen` | clock（有狀態；擬真的平板主畫面：狀態列、App 圖示格、底部 Dock、Home 指示條；機身同 ipad、圖示與桌布同 iphone-screen；props：`time`、`wallpaper`、`dock`、`orientation`、`homeBar`；`device` 的 iPad 外框；詳見 `actors/ipad-screen/INTERFACE.md`） | frame、screen、dock |
| `phone-frame` | inner（有狀態；手機外觀的外框,包覆另一位演員:props.actor 指定被包覆的演員、props.props 是它的 props;動作 { "inner": 被包覆演員的動作 } 轉給它,目標與虛擬滑鼠、press 也轉發;鈦色機身、動態島、9:41 狀態列、Home 指示條,詳見 `actors/phone-frame/INTERFACE.md`） |
| `ipad` | inner（有狀態；iPad 外觀的外框,包覆另一位演員,寫法同 phone-frame:props.actor/props.props、動作 { "inner": … };另有 orientation(portrait/landscape,預設 landscape)、homeBar(預設 true);目標 frame、screen 與被包覆演員的目標,詳見 `actors/ipad/INTERFACE.md`） |
| `device` | inner（有狀態；薄外層,依容器寬度在 Mac／iPad／iPhone 外框間切換並包覆一位演員:props.actor/props.props、device(auto 預設｜mac｜ipad｜iphone)、breakpoints({iphone:600, ipad:1024},≤ 為該裝置)、orientation/homeBar(給 ipad);iPhone 用 iphone-screen、iPad 用 ipad-screen、Mac 用 mac-screen 桌面(內容在中央視窗);換裝置時重新掛上並用最後畫面重畫,捲動位置不保證保留,詳見 `actors/device/INTERFACE.md`） |
| `player` | play、pause、seek、jump、tap（有狀態；**原型**:「播放器殼」的仿製品,自己畫的 DOM/CSS,不 import shell.ts、不掛 document 事件;畫面區、下方進度條+章節記號、膠囊、右側直立小工具列;props look/chapters/progress/total/label/tools;`{ "seek": { "to": 0.6 } }`、`{ "jump": 1 }`、`{ "tap": "next" }`;目標 screen、bar、knob、chapters、chapter:N、capsule、tools、btn:<按鈕>,詳見 `actors/player/INTERFACE.md`） |
| `claude-mobile` | user、thinking、say、tool、ask（跳出需要允許的操作）、allow（手指點「允許」或「拒絕」；有狀態；仿 Claude 手機版，遠端控制中的 session，props：title、device、dark、labels、cps） | window、header、device、ask、allow、deny、composer、latest、user、say、tool |
| `chat` | receive（帶 from）、reply（有狀態；通用手機聊天畫面，情境開場用） | window、msg:N、msg:last |
| `person` | say（帶 mood：calm、tired、worried、happy、busy；SVG 插畫半身像＋對話泡泡，props.look：boss、staff、teacher（課程老師 Lena）、customer；情境開場用） | window、face、bubble |
| `notes` | jot、lose（有狀態；桌上的便條紙，掉落的便條移到桌面下方，情境開場用） | window、note:N、note:last、floor |
| `editor` | open、type、paste（整段貼上）、suggest（AI 補全：游標後出現灰色建議）、accept（按 Tab 接受建議）、write（把 `props.draft` 手打出來：一段一段打、漏了的行回頭用滑鼠補、寫錯的行刪掉重打，共用 then-now 的 handEdit）、run、play、找錯用的 look／mend（`props.bug`：少一個符號的程式，逐行檢查、挑符號補上；預覽用 browser 的 followPreview 跟著換），以及 `props.git`（VS Code 的 Git 畫面）的 add、unstage、ignore、commit、view、term… （有狀態；通用程式碼編輯器，依副檔名上色 html、css、js，演出「以前自己寫程式」；`look: "vscode"` 是 VS Code 風格的小面板（活動列、檔案分頁、行號、狀態列字句由 `props.status` 決定，`theme`: dark／light），給舞台 panel 版位的工具面板用；`props.git` 是 VS Code 的 Git 畫面：活動列切檔案總管、原始檔控制（已暫存的變更／變更兩組、列上有「忽略」「＋」「－」、訊息框與「✓ 提交」）、Git 圖表（線圖、分支與標籤），底部終端機可打 git 指令，學員可直接按、可直接打，狀態與 fc2-git 共用 `actors/fc2-git/core.ts`；規範見 `actors/editor/INTERFACE.md`） | window、code、caret、ghost、status、tab:檔名、scm、graph、term、msg、submit、file:檔名、commit:雜湊、view:視圖 |
| `macbook` | open、close、wake、sleep、type、tilt（有狀態；擬真筆電，宣傳片用，純 CSS 3D；props：opened、awake、angle、pitch、yaw、finish、wallpaper、dock、clock） | window、screen、keyboard、trackpad、lid、key:鍵 |
| `kid-web` | flip、inspect（可帶 tap 示範點擊）、check、xray（戴／拿下 X 光眼鏡）、edit（改網頁的字，可帶 tap）、reload（重新整理，改過的字還原）（有狀態；兒童網頁課的積木網頁：正面卡通網頁、背面積木，props：title、blocks、view；兒童版播放器 web/src/kids/KidsPlayer.tsx 播放，子腳本與 guide 說明框見該檔開頭） | window、page、stack、stars、reload、part:標籤、block:標籤 |
| `kid-mail` | type、send、reply、open、go（一次做完前四步）、edit、reload、check（有狀態；兒童網頁課 0.3「網頁是一封信」：左邊瀏覽器、右邊伺服器，信封沿著路來回；props：sites、url） | window、browser、addressbar、go、reload、page、server、road、letter、bookmark:網站、site:網站、part:標籤 |
| `lt8-kid-page` | turn、pull、swap、add、pick、use、write、follow、labels、broken、readout、inspect、mark（有狀態；兒童網頁課單元 1「HTML：用積木蓋網頁」：左邊卡通網頁（可多頁、用連結切換），右邊側欄是網頁的積木或網站地圖；props：title、items 或 pages、pool、tools（只能放 h1、h2、p）、cards、side、labels） | window、page、side、tools、readout、part:id、entry:id:n、block:id、tool:種類、pool:id、node:頁 |
| `lt9-wear` | pick、wear、outfit、reset、boxes、note（有狀態；兒童網頁課單元 2「CSS：幫網頁換衣服」：寵物名片與「衣櫃」工具盤，顏色、字的大小、粗細、邊框、留白、排法；沒寫 spots 時 hotspots 把每個工具變成可點） | window、page、panel、goals、meter、note、part:部位、row:部位:欄位、tool:部位:欄位:值、mini:n |
| `lt10-magic` | press、snap、edit、fill、reload、guess、check（有狀態；兒童網頁課單元 3「JavaScript：讓網頁動起來」：網頁加上「什麼時候 → 就做什麼」的魔法積木，孩子把積木放進格子再按按鈕看結果；props：title、buttons、things、box 等） | window、page、code、drawer、title、note、button:id、thing:id、box、num、dice、bubble、reload、rule:id、when:id、do:id、if:id |
| `lt11-helper` | ask、pick、unpick、clear、send、make、reply、deal、mark、compare、check、sketch、draw、split、press、cheer（有狀態；兒童網頁課單元 4「請 AI 幫忙做」的 AI 小幫手，模擬、不接真的 AI：孩子點名詞卡、句子卡跟它說，它照卡片的 ops 改網頁；卡片的做法對不上當時的網頁時不算做到，不給星星；props：page、goal 或 sketch、cards、starsOf） | window、helper、chat、page、part:id、paper、goal:id、box:id、tray、card:id、compose、send、tpl:id、tool:kind、stars |
| `box-size` | pick、type、erase、record（有狀態；兒童 3D 列印 1.2「尺寸要說清楚」：點寬／深／高、打數字，立體盒子跟著變，記到量測紀錄；`page`＋`press`，靜態互動直接操作，不用寫 interact；試看頁 `/base/box-size`） | window、view、panel、field:欄位、key:0–9、erase、record、records |
| `print3d-layers` | print、slice、peek、turn、tilt，部位操作 mode、inspect、jog（`x+` 移一格，`x=12` 指定位置）、dot、feed、color、heat（沒在播放時也能直接在影片舞台上操作；舞台的 callout 指到部位時標在 3D 部件上，不畫圈選和說明框；認識部位、移動三方向、送料換色、加熱；`selfPress`＋`press`，靜態互動直接操作，互動點不寫 interact；介紹文字在 `parts.ts`；列印機用 Three.js 畫，`gl.ts` 全模組共用一個 WebGL context，只有用到這位演員才下載；可拖曳整圈轉視角；WebGL 不可用時顯示訊息；有狀態；兒童 3D 列印課的分層動畫：平台上的模型一層層疊起來、噴頭跟著走，面板顯示層高、層數與高度；props：shape、height、layer、printed、choices） | window、model、nozzle、spool、bed、screen、xaxis、yaxis、zaxis、panel、slot、layer、count、choice:層高 |
| `print3d-design` | shape、adjust、hollow、undo、redo、reset、view、wire、turn、tilt，以及有 `print` 時的 mode、load、browse、file、close、start、again、cool、take（有狀態；兒童 3D 列印課的「自己設計」，畫面像入門 3D 建模軟體：左邊形狀工具、中間工作區（工作平面、X/Y/Z 軸、選取外框、寬深高尺寸線、視角方塊；可拖曳轉視角）、右邊屬性面板（尺寸滑桿分段停靠、挖空與壁厚、整體縮放）、上面工具列（復原／重做／重新開始、立體／上面／前面／側面、線框）；幾何用 `shapes/mesh.ts`，滑桿範圍在 `shape.ts`；`selfPress`＋`press`，靜態互動不用寫 interact；props：shape、shapes、各尺寸、wall、scale、view、yaw、pitch、wire、`print`（用途;寫了就多「列印」分頁:設計／列印／取件，列印前先列檢查提示（簡化模擬，不是真切片），再裝料→選檔（檔案夾只有目前的設計）→開始（逐層列印，沿用 `print3d-layers` 的印表機畫面，檔頭 `print.ts`、`machine.ts`）→取件（30°C 以下才拿得起來）；目前只有 `coaster` 杯墊（2.1）：多邊形柱邊數 3–64、半徑 10–40、厚度 2–12 mm，隱藏挖空與縮放；沒寫 `print` 的課不變）；區塊 shapes、sizes、hollow、scale、history、files、views、size、tabs；工具列可匯出 STL，只有真人點得動） | stl、window、view、panel、toolbar、cube、shapes、shape:形狀、field:欄位、hollow、undo、redo、reset、view:iso\|top\|front\|side、wire、size、slot；有 print 時：tabs、mode:make\|print\|pickup、check:flat\|size\|thick\|sides、estimate、load、file、pick、folder、start、again、progress、temp、cool、take |
| `print3d-nametag` | mode、name、tag、size、hole、inset、layer、load、file、start、again、cool、take、view、turn、tilt、naming、save、browse、close（有狀態；兒童 3D 列印 1.2「第一次列印」的名牌吊飾：分頁做吊牌（打名字，系統字型取格子擠成凸字；長方／圓角／圓；掛繩孔）、檢查（字太細、孔太靠邊變紅，模擬）、切片（23 層、估計時間）、列印（裝料→選檔→開始，沿用 `print3d-layers` 的印表機畫面）、取件（熱床降到 30°C 以下才拿得起來）；`selfPress`＋`press`，靜態互動不用寫 interact；props：name、tag、size、side、inset、mode、layer、yaw、pitch；區塊 tabs、views、files；做吊牌分頁「存成 STL」打檔名存進畫面裡的虛擬檔案夾（可存多個、同名蓋掉），列印分頁「選檔」從檔案夾挑檔；不碰裝置上的檔案） | save、confirm、folder、pick、window、view、panel、tabs、mode:分頁、name、tag:形狀、size、hole:left\|top、inset、result:text\|hole、layer、count、estimate、load、file、start、again、warning、progress、temp、cool、take、view:iso\|top、cube、slot |
| `launch-plan` | put、save、visit、restart(上線前想清楚:小森烘焙的菜單頁、訂購單各放靜態託管或伺服器,訂購單在伺服器時再選資料存自己的電腦或雲端資料庫,請客人試用看結果;`selfPress`＋`page`＋`press`;規則在 `plan.ts`) | window、board、menu、order、put:部分:位置、save:local｜cloud、visit、restart、result:部分 |
| `launch-pick` | pick、visit、restart(上線前的另外兩個選擇,`props.part`:`domain` 選免費網址或自己的網域,`secret` 選寄信金鑰寫在畫面的程式裡或放伺服器設定;請客人試用看請求走過哪幾站;`selfPress`＋`page`＋`press`;規則在 `plan.ts`,外觀沿用 launch-plan) | window、board、pick:選項、visit、restart、phone |
| `agent-loop` | scenario、next、restart(AI 助理怎麼運作:客人、AI 模型、你的程式三方,對話紀錄一步一則,看模型怎麼在推論中呼叫工具;`props.scenarios`;`selfPress`＋`page`＋`press`;規則在 `plan.ts`;onagent 1.2 用 `checkpoint` 的 `demo` 一般網頁演) | window、board、scenario:情境、next、restart、stage:user｜model｜app、log、msg:N |
| `env-tabs` | pane、加上 claude-desktop 的全部動作(每步要寫 `env`:分頁代號,演的時候自動切過去)(上方一排分頁,每個分頁是一個 claude-desktop card,可帶 `props.try` 讓學員接手,或寫 `"view": "terminal"`(只展示:type、print、secret、clear、restart,同 fc1-terminal)、`"view": "browser"`(帶 site、width、url)畫成學員能直接捲動、點擊的網頁,browser 的動作也寫 `env`;`"view": "chat"`(帶 title)是手機上和別人傳訊息(chat 演員的 card 手機外框),動作 receive(帶 from)、reply 寫 `env`;人和人傳訊息一律用它,不畫在網頁分頁裡;當一般網頁排版(`page`＋`selfPress`＋`press`),不放在縮放舞台畫布裡;`props.tabs`:[{id、label、…claude-desktop 的 props}];畫面照狀態裡每個分頁演過的步驟畫;用在 launch 2.6「本機／正式環境」、launch 1.1「AI／公開網址」)；`props.bar: false` 不排分頁列,只用 `pane` 切畫面 | window、tabs、tab:代號、其他同 claude-desktop(看得到的那個分頁) |
| `mangrove-mudflat` | 泥灘清水筆仔小苗(有狀態;動作見 `actors/mangrove-mudflat/mud.ts`;學員按住小苗往上拖拔起;`selfPress`＋`press`;props:seeds 一開始幾株 0–24) | window、field、hud、seed、seed:編號、crabs、bird、creek、keep、count、tide、again、slot |
| `salon-agent` | ask、tab、code、mark、again(有狀態;動作見 `actors/salon-agent/salon.ts`;onagent 沙龍預約案例的模擬畫面:完成品(週曆＋手機客服)、幕後(工具呼叫的參數與回傳)、程式(YAML 與 handler 節錄);不連 AI;`selfPress`＋`press`,學員點問句、分頁,不用寫 interact) | window、panel、calendar、phone、thread、chips、tabs、tab:分頁、ask:問句、log、code、booked、sim、again、slot |
| `fc2-git` | change、create、remove、add、unstage、commit、restore、ignore、unignore、revert、reset、drop（撤銷最新的 commit，檔案放回暫存區）、branch、switch、pr、merge、tag、view、term、pane、chat（`props.assistant` 的「AI 助手」分頁多一段 claude-desktop 對話）（有狀態；Git 三個區域與 commit 線圖；props：`commits`、`work`、`ignore`、`view`、`play`。`play: true` 且可以操作時多一排練習面板;再加 `terminal: true` 面板上方多「畫面／終端機」切換,終端機是模擬的,可打 `git status`、`git add`、`git commit -m`、`git restore --staged`、`git log`、`git check-ignore`、`echo <規則> >> .gitignore`、`cat`、`ls`、`clear`、`help`,指令轉成和點按鈕同一條路的操作(接後端時也等後端回來才演),與畫面共用同一份狀態,AI 工具的操作會印成 `(AI) …`;解析在 `gitPractice/terminal.ts`;腳本可以用 `term: "git status"` 切到終端機打一行讀取指令並印出當時的輸出(邊演邊打字,只能放 git status、git log、git check-ignore、ls、cat),`pane: "screen"` 切回畫面) ;`look: "card"` 外框寬度模式同瀏覽器(置中最寬 64em,比這窄就鋪滿) | window、work、stage、repo、ignored、graph、file:檔名、commit:last/N、branch:名稱、tag:名稱、head、pr、slot |
| `fx` | logo、stream、diff、shimmer、circle、arrow、flash、whip、reveal、clear（宣傳片特效層，參考 HyperFrames 效果目錄改寫成純函式；place 用 `full`、放在演員表最後；畫面類同時只顯示最新一個，標註類會累積，轉場用 flash／whip 蓋住、reveal 掀開；用法見 `actor.ts` 開頭，示範腳本 `資料庫的 tech-news/fx-reel.json`） | window、panel |
| `svg` | draw、tween、snap、undraw、define（有狀態；資料驅動的向量畫板：腳本用資料描述形狀（rect、circle、ellipse、line、polygon、path、text、g），再用動作移動、旋轉、縮放、變色、路徑變形，不用寫程式；`define` 定義角色範本、`draw` 用 `{ "type": "use", "ref": 範本 }` 放出多個角色，零件 id 是 `<角色id>.<零件id>` 可各自補間；形狀可帶 `onClick`（svg 自己的動作；tween／snap／undraw 的目標在畫出時就要存在，draw 會先試畫），svg 是 `selfPress` 演員，舞台一律標成可自由操作，cast 不用寫 `free: true` 就能點；所有輸入過白名單（形狀種類、屬性、顏色、路徑字元、數量上限：形狀最多 200 個、一次 init／apply 最多處理 2000 個形狀含 use 展開；id 不能用 `__proto__`、`constructor` 這類保留名稱；群組 parent 不能成環），錯了丟錯、不畫任意 HTML／CSS；props：viewBox（寬高至少 1）、background、shapes、defs、gradients（線性／放射漸層，形狀的 fill、stroke 寫 `grad:名稱` 引用）；css（受限 CSS：只有 `.類別` 選擇器可接 :hover/:active，白名單屬性含 fill、stroke、filter、mix-blend-mode，不開放 transition／animation（逐格截圖不穩定，要動用 tween），形狀用 cls 引用；實作在 svg/css.ts）；屬性用標準 SVG 名稱（width、height、stroke-width、stroke-linecap、stroke-linejoin、stroke-dasharray、font-size、font-weight 可寫 bold／normal／100–900、text-anchor、class；舊簡寫 w、h、dash、size、weight、anchor、cls 仍可用）；刻意不照標準的：transform 用 tx、ty、rotate、scale、origin，filter 用 blur（模糊，可做影子與腮紅），style 用 cls 加 props.css；規格見 `actors/svg/actor.ts` 開頭） | window、shape:id |
| `desk` | open、close、install、launch、signin、user、read、edit、run、ask、answer（有狀態；寫實情境「你自己的電腦」：房間、木頭桌、螢幕上的桌面與 AI 程式助手視窗，演出沒有對應介面的觀念：讀檔、改檔、執行指令、確認提示與允許／拒絕的結果，也演安裝與登入；場景 16:9，props.close 為只拍螢幕的近景；用法見 `actor.ts` 開頭，用在 `資料庫的 vibe-coding/4.2.json`） | window、screen、app、dialog、option:deny\|once\|always、folder、item:路徑、dock、launcher、installer、signin、result |
| `manual-office` | write、run、hunt、patch、slump、call、enter、handoff（有狀態；「手寫程式的年代」：明亮的辦公室裡穿西裝的人手打 HTML，打錯一個符號、找錯、改了又壞，時鐘一天天過去，最後舉手求助、機器人坐辦公椅滑進來；結束畫面和 `agent-office` 第一格相同，可用 show/hide 無縫接；place 用 `full`；共用繪圖在 `live/art/`；用在 `資料庫的 l0/0.intro.json`） | window、human、head、monitor、screen、code、preview、clock、circle、robot、say |
| `file-ai` | scene（`four`、`read`、`write`、`run`、`direct`、`tools`；「會操作檔案的 AI 工具」的情境動畫：四件事、讀取、建立修改、執行指令、與聊天工具的差別（動手前先問你）、常見工具；SVG 純函式、延遲載入；place 用 `full`；用在 `資料庫的 l0/0.0-tools.json`） | window |
| `bobo` | go、play、eat、say、sleep、toss、getup、tidy、mirror、undress、wash、brush、dress（有狀態；兒童繪本的主角小熊波波：公園、餐桌、浴室、臥室四個場景，身上的泥巴、沙子、牙齒上黏黏的那層、泡泡都是狀態；不用字卡，全用動畫說故事；place 用 `full`，直式只看中間一條；延遲載入；用法見 `actor.ts` 開頭，用在 `資料庫的 book/bobo-bath.json`） | window、bear、face、mouth、bubble、puddle、sandbox、table、tub、sink、mirror、basket、bed |
| `picture-card` | picture(附插圖的圖卡,取代只有文字的字卡:`picture` 是插圖代號 translate\|chat\|speak\|confirm\|inspect\|next,配 `title`、`eyebrow`、`sub`;插圖在 `art.ts`) | window、art、title |
| `then-now` | handwrite、replay、look、mend、turn、tell、craft、tally（有狀態；「以前自己寫程式」對「現在說一句話」的動手體驗：四行 HTML 少了一個引號，學員一行一行檢查、挑一個符號補上；換到現在後說一句話，AI 當場做出來，最後並排對照；扁平版面，字級跟著演員寬度，窄或直的時候上下排；用在序章 B 版 `資料庫的 l0/intro-b.json`） | window、code、preview、note、meter、line:N、keys、key:quote\|gt\|slash\|semi、next、write、stage:N、prompt、ask:N、said、result、tally、tab:then、tab:now;自己處理點擊(press),靜態互動不用寫 interact;task 是 write 時自動示範(auto),學員只選以前／後來(對話式 AI:問、複製貼上、存檔打開、人工測試、貼回去問,chatEra.ts)／現在;`props.tour: true` 時換分頁就從那一邊的第一階段重新演起;task 是 write 的「現在 · AI Agent」,對話內部掛載 claude-desktop(card,同 ai-assistant 的面板),橫式且寬度 641px 以上時是浮在右側的卡片(預覽維持全寬),窄或直式排在預覽下面 |
| `agent-office` | need、plan、ask、allow、build、check、fix、done（有狀態；「AI Agent 自己動手做事」：同一間辦公室，機器人操作電腦，人只說需求、回答權限提示；推近／拉遠的鏡位由狀態決定；place 用 `full`；用在 `資料庫的 l0/0.intro.json`） | window、robot、head、human、monitor、screen、code、plan、need、ask、allow、deny、dash、issue |
| `agent-studio` | need、ask、build、say、pick、press、device、undo、check、save、versions、restore、publish、close（有狀態；虛擬的 AI Agent 軟體開發介面，模擬、不接真的 AI：左邊對話、右邊網頁預覽，工具列有復原、版本紀錄、測試、存版本、上線；測試結果依網頁內容推算；`props.look`：dev（成人）或 kids（兒童，用指令卡 `cards` 取代打字）；有 `hotspots`，可讓學員自己點；試看頁 `/base/agent-studio`，示範腳本暫放 `src/studio/agent-studio/demo.ts`） | window、chat、composer、send、tray、card:id、last、preview、page、part:id、undo、versions、check、save、publish、device:phone|desktop、results、issue:項目、history、version:N、published、url、status、close |
| `browser` 的 `devtools` 區域(`region: "devtools"`;實際演員 `devtools`,2026-12-20 起不能直接寫這個名稱) | open、close、tab、pick、hover、inspect、expand、collapse、click、log、warn、error、clear、reload、request、run、fix、pane、chat、reset（有狀態；瀏覽器視窗加開發者工具，演出「每個網站都能看到它的背面」，網頁是內建的示範小店；`props.play: true` 可操作成練習面板，`props.assistant` 多一個 AI 助手分頁；`props.look: "panel"` 只畫開發者工具面板（沒有瀏覽器視窗與網頁），給舞台 panel 版位的工具面板用，`props.dom` 可換成跟基底網頁對得上的簡化 DOM；`selfPress`；props 與動作見 `actor.ts` 開頭） | window、page、panel、picker、reload、close、menu、tab:分頁、el:id、node:id、styles、console、console:last、clear、network、request:N、detail |
| `fc1-terminal` | type、print、secret、clear、restart（有狀態；通用終端機視窗，不仿品牌；props：os（mac／win）、cwd、user、title、embed、look（`card` 與 git 練習面板同款）；env-tabs 的 `"view": "terminal"` 分頁也用它） | window、screen、prompt、cmd:last、out:last、cmd:N、out:N |
| `fc3-flow` | send、pulse、spawn、vanish、wire、tidy（有狀態；流程圖解：節點之間有線，一則訊息沿線跑、抵達後留下標籤，可選右側紀錄欄；props：title、nodes、links、log） | window、node:id、tag:from>to、packet、log、log:last |
| `fc3-table` | create、insert、cell、erase、addcol、rename、dropcol、clone、discard、relate、where、stamp（有狀態；資料表圖解：新增列、改格子、加／改名／刪欄位、複製表、關聯線、查詢挑列；props：title、tables、links） | window、sql、table:表名、col:表名.欄位、row:表名.列號、stamp:表名 |
| `net-trip` | type、enter、lookup、answer、request、respond、render、power、restart、where（有狀態；輸入網址之後發生的事：瀏覽器、DNS、伺服器，一封信沿線來回；`look: "card"` 時由上到下排，網址列旁有「送出」鈕，學員按它走 `press`；props：domain、ip、pages、online、url、look） | window、browser、addressbar、page、send、dns、server、path、packet |
| `kid-tree` | grow、draw、put、inspect、check、anatomy、wrap、unwrap、fade、mark（有狀態；網頁結構樹，`fixedSize`；用法與成人版 `look: "clean"` 見 2A.1「演員的區塊」） | window、page、tree、goals、node:id、part:id、slot:parent:index、open:id、text:id、close:id |
| `elephant-seeds` | eat、walk、dung、grow、again（有狀態；大象搬運種子：母樹林與空地，種子落在哪裡森林就長到哪裡；`selfPress`＋`press`） | window、field、hud、tree:a\|b\|c、gap、elephant、gut、dung、grow、again、slot |
| `bill-method` | cycle、plan、fit、care、restart（有狀態；收費方式（訂閱）圖像說明，`props.part` 選 cycle／fit／care 分頁；單純觀看不停影片；`selfPress`＋`press`） | window、cycle:N、plan:month\|year、fit:id、care:id、restart |
| `ads-console` | adsNew、adsGoal、adsType、adsBudget、adsDays、adsBid、adsConv、adsGeo、adsAge、adsInterest、adsKeyword、adsHeadline、adsDesc、adsNext、adsBack、adsPay、adsPublish、adsFinish、adsPause、adsAddAd、adsMark、adsAsk、adsAskClose、adsApply、adsCreate、adsUpdate、adsEnable（有狀態；教學模擬的廣告後台：建立活動六步與發布後的成效報表，不連任何平台；常放在舞台 base 版位當基底，`props.agent` 是 AI 透過 API 寫入的演法；走到要本人做的事時發 `bw:cue`；動作與 props 見 `actor.ts` 開頭、純邏輯 `model.ts`） | 見 `actor.ts` 開頭 |
| `read-along` | read（跟著真人錄音的英文朗讀動畫：餐桌、太陽月亮與天空、波波跟著錄音張嘴；無狀態，`place` 用 `full`；props：panels、sky、peek、speech；每步的 `at` 是錄音秒數） | window、line、sky、sun、moon、table、pic:圖示 |
| `muse-phone` | user、thinking、say、work、panel（checklist、mail、trip、products、goals、video、menu、invite、record、chips 十種卡片）、ask、allow、lock、notify、unlock（有狀態；仿 Meta Muse 手機版，科技新知用；props：time、name、cps、labels；`muse-shared/` 只是共用素材，不是演員） | window、header、avatar、status、composer、send、latest、user、say、panel、ask、allow、deny、notice |
| `muse-hub` | use、all（有狀態；軟體環繞畫面：中央圓球、八個軟體圖示環繞，代理操作到某個軟體時長出連結線、狀態卡顯示在做什麼；props：apps、idle；畫面只看時間與狀態，沒動作時也緩慢飄動） | window、core、status、app:代號、line:代號 |
| `muse-board` | brand、tag、compare、fact、source、clear（有狀態；資訊卡畫面：一欄一欄往下加卡片，舊的往上擠出；props：tone（light／dark）） | window、brand、tag、compare、fact:N、fact:last、source |
| `meet-call` | speaker、roster、claude（有狀態；Google Meet 通話視窗：參與者畫面、說話者高亮、參與者面板；props：title、time、url、me、people、lang；claude 為 idle／hear／think） | window、參與者 |
| `skill-agent` | load、task、think、read、done、reset、run（有狀態；AI 怎麼用技能文件：吉祥物與繞轉的技能文件） | window、ai、bubble、doc:代號 |
| `air-fryer-3d` | （無腳本動作；氣炸鍋 3D 互動展示，學員自由操作，props：model） | window |
| `craft-wreath` | 聖誕花圈手作 3D 工作台，學員自由拉形狀、貼葉片與裝飾、上膠組裝；props 與動作見 `actors/craft-wreath/INTERFACE.md` | window |
| `object-3d` | pose（有狀態；透明背景的 3D 物件，疊在 svg 等演員上；three.js 內建低多邊形形狀 cube／sphere／cone／cylinder／torus／gem 或選用 .glb；props：shape、color、flat、spin、model、fov；動作 pose 補間 rotate、shift、scale、color、camera{az,el,dist}、ease；畫面只由姿態與影片時間決定；不吃點擊；規格見 `actors/object-3d/INTERFACE.md`） | window |
| `arch-map` | appear、fade、put、light、block、unblock、send（有狀態；架構圖：節點、連線、封包與擋牆） | window、node:id、link:from>to、packet |
| `elephant-trunk` | （無腳本動作；大象鼻子肌肉模擬，學員自由操作） | window |

**`macbook` 演員（擬真筆電）**：`actors/macbook/`，示範腳本 `資料庫的 demo/macbook-demo.json`。

- props：`opened`（預設 false）、`awake`（預設等於 opened）、`angle`（開蓋角度 90–135，預設 105）、`pitch`（俯視角 0–70，預設 15）、`yaw`（水平旋轉 -60–60，預設 0）、`finish`（`silver`／`space-gray`）、`wallpaper`（`dawn`／`ocean`／`graphite`／`meadow`／`dusk`）、`dock`（Dock 圖示 0–10，預設 7）、`clock`（選單列時間文字）。
- 動作：`{ "open": true, "angle": 110 }`（開蓋約 1.7 秒）、`{ "close": true }`、`{ "wake": true }`（亮屏）、`{ "sleep": true }`、`{ "type": "文字", "cps": 8 }` 或 `{ "type": true, "keys": 24 }`（按鍵下沉、鍵帽淡淡亮起；英數字按對應鍵，其他字按固定亂數選的鍵）、`{ "tilt": { "pitch": 30, "yaw": -15 } }`（約 2.4 秒，給運鏡用）。操作對不上狀態（已開蓋又 open、闔著 wake／type）載入時報錯。鏡頭推近平移用一般的 `focus`，不另外發明。
- 目標：`screen`、`keyboard`、`trackpad`、`lid`、`window`、`key:<鍵>`（如 `key:a`）。量的是 3D 投影後的外框（演員內部放了替身，不受 3D 影響）。
- 大小：依 `place` 的 w、h 等比例縮放，設計盒寬高比 **1240:1120**，放不下時取較小的邊、置中。place 的 w:h 取 1240:1120（例如 h 760、w 841.4）時，螢幕發亮區域（16:10）在 place 內的位置：左 10.8%、上 10.9%、寬 78.4%、高 56.4%（設計座標 x 133.9、y 121.6、w 972.3、h 631.5）。
- 疊其他演員在螢幕上：算出螢幕的舞台座標，把演員的 `place` 設成它（或螢幕內縮一圈，像浮動視窗；選單列與瀏海佔螢幕上緣約 3%）。**要條件**：開蓋角度 = 90 + pitch（預設 105 與 15 就是），螢幕才會正對鏡頭、是標準矩形；疊上去的演員不會跟著 tilt、開蓋旋轉，所以疊上去之後不要 tilt，要 tilt 先 `hide` 它。疊上去的演員在演員表要排在 macbook 之後。
- 限制：舞台的鏡頭規定目標下緣不超過畫面 68% 高，所以 `focus: "mac:screen"` 能推近的倍率約 ≤ 1080×0.68×0.9 ÷ 螢幕高；要推近 1.5 倍以上，廣角時機身要縮小（螢幕高 ≲ 430px）。

**演員的區塊（`parts`）**：演員用 `parts` 宣告可以關掉的區塊（名稱 → CSS 選擇器），避免某些情境畫面露出太多資訊。

- 登場設定：演員表寫 `"parts": { "sidebar": false, "model": false }`，沒寫的區塊照常顯示。
- 播放途中切換：舞台動作 `{ "parts": "claude", "set": { "sidebar": true } }`，不佔時間。
- 靜態互動時依舞台大小收合：演員用 `collapsible` 宣告可以收合的區塊與寬度門檻（`claude-desktop` 是 `{ sidebar: 900, composer: 900, titlebar: 480, head: 480 }`），舞台比門檻窄時收合。互動點用 `stage.zone` 傳入互動區，例如要學員點側欄時寫 `"zone": ["sidebar"]`、選項放在輸入框時寫 `"zone": ["composer"]`，列出的區塊就不會收合。
- 尺寸固定的演員（`fixedSize: true`，例如 `kid-tree`：尺寸照 1920 寬的舞台設計，不跟著寬度重新排版）：靜態互動時放進一般大小的舞台，再整個等比例縮放到畫面裡。
- 靜態互動的拖曳：互動點寫 `"stage": { "focus": "<演員>:tree", "drag": true }`，學員可以拖演員身上的東西，放下去就在靜態舞台上多演一步並播出動畫（拖放的計畫見 `kids/drag.ts`，目前支援 `kid-tree` 的節點；拖曳層 `kids/DragLayer.tsx` 和兒童版播放器共用）。`kid-tree` 的 `look: "clean"` 是成人版樣式（節點寫 `tag`，任務多了 `parent`），網頁怎麼運作 1.1、1.2 用；成人版另有 `anatomy`（拆開標示開頭標籤／內容／結尾標籤，容器多一列結尾標籤）、`wrap`／`unwrap`（相鄰節點包進新容器、拆掉容器），`fade`（節點標成藏起來：虛線、變淡，再做一次恢復）、`mark`（節點亮起來，可以同時好幾個，再做一次取消），目標多了 `open:id`、`text:id`、`close:id`；`only: "tree"` 只顯示樹，外框和瀏覽器演員一樣。
- 名稱打錯時載入就報錯，並列出可用的區塊。關掉的區塊量不到位置，鏡頭、圈選、滑鼠不要再指向它。
- 每位演員有哪些區塊、關掉後長怎樣：`/base/actor-interaction/showcase`（演員展示：動態展示照示範腳本播放，靜態展示只有舞台、按操作才演出；示範腳本在 `資料庫的 actors/<演員>.json`）。

**演員的可點區（`hotspots`）**：選用。`hotspots(state, props)` 回傳目前可以點什麼：`{ target, label, step }`，或要先打字的 `{ target, label, input: { placeholder, step(text) } }`。演員不處理點擊事件，互動層（`/base/actor-interaction/showcase`，以及正式的 `courses/ClaudePractice.tsx`、`studio/agent-studio/PlayArea.tsx`）量出目標位置、疊上透明按鈕，點下去就接一步、重新載入，畫面仍只由時間決定。和腳本的關係見 2A.7（互動腳本的 `spots`；沒寫 `spots` 時問 `hotspots` 仍是規劃）。

### 2A.2 舞台腳本

```json
{
  "title": "第一個檔案，以及允許與拒絕",
  "camera": "auto",
  "cast": {
    "claude": { "actor": "claude-desktop", "props": { "folder": "~/Documents/practice", "mode": "ask" }, "place": "window" },
    "finder": { "actor": "finder", "props": { "tree": { "practice": {} }, "open": "practice" }, "place": "right", "hidden": true }
  },
  "steps": [
    { "card": "第一個檔案", "eyebrow": "L0 · 第 0 課", "narration": "…" },
    { "user": "建立 hello.txt，寫一句問候", "chapter": "建立第一個檔案", "lessonStep": 4 },
    { "ask": "hello.txt", "where": "~/Documents/practice" },
    { "callout": "claude:ask", "text": "先看三件事…", "narration": "…" },
    { "choose": 1 },
    { "show": "finder", "create": "hello.txt", "narration": "…" },
    { "hide": "finder" },
    { "checkpoint": "換你試試", "body": "…" }
  ]
}
```

- **位置** `place`：`window`（預設）、`full`、`left`、`right`、`center`，或 `{ x, y, w, h }`（1920×1080 的 px 或百分比，`h` 可省略）。
- **演員的動作**交給演員表中會這個動作的演員；演員表裡有多個演員都會時（例如兩個 `claude-desktop`），必須加 `"on": "代號"`，否則載入時報錯。
- **浮動工具的層級(stack)**：浮動工具類演員(`Actor.floating`,目前是 `ai-assistant` 的浮動面板)的外框 z 由舞台算:所有基底類(其他演員與它們的層)當下最大 z + 1 起算,腳本寫的 z 只決定浮動工具彼此的順序(同 z 依 cast 順序),所以基底 z 寫 0 或 30 都不用為了「AI 要在上面」去算。影片與互動模式(data-static)一致,互動期間不會被 focus 抬高的基底蓋住。仍在 `.st-cast` 之內,低於 bar/fx/over。刻意要基底蓋住 AI 時,在那位的 cast 寫 `"stack": "free"`(照 layout.place 的 z 字面意義;`stack` 只認 `"free"`,寫成別的值腳本檢查器會報 cast-shape 錯誤)。實作 `stageLayout.stackFloats`、`stage.ts renderPlacements`。
- **舞台的動作**：`card`、`callout`、`show`、`hide`、`move`（移到新位置；`{ "move": "finder", "to": "center" }`，或一次移動好幾位演員 `{ "move": { "web": "left", "tree": "right" } }`，同一段時間一起滑過去，例如疊在一起再往兩旁分開）、`checkpoint`、`wait`、`parts`（切換區塊顯示）、`layout`（版面狀態；`{ "layout": { "place": { "ws:player": { "slot": "base", "z": 10 } } } }` 把演員裡可排位的一層〔容器標 `data-layer`〕放到版位或矩形、指定前後順序 z 與顯示，基底也是一層，見 FLAT-STAGE-DESIGN.md「排位」；`{ "layout": { "rail": false } }` 關閉版位 rail〔右側工具列〕並不再保留位置,`true` 還原;`{ "layout": { "inset": { "bottom": 160 }, "ms": 600 } }` 把基底往內縮讓出空間〔px,四邊各自、逐邊沿用,ms 為過渡〕;版位 `full` = 整個播放頁矩形,見 FLAT-STAGE-DESIGN.md 7.2;舞台配置版位,見 `FLAT-STAGE-DESIGN.md` 第 7 節與 `stageLayout.ts`;依時間算狀態、可回溯;互動期間一律開；右側浮動工具列由舞台畫〔cast.<代號>.tool 宣告按鈕,寫物件=一顆、清單=多顆(每顆 label/icon/pane/when/show/panelShow),`false` 關掉預設;面板同時只開一個、窄畫面 AI 面板自動滑開,見 FLAT-STAGE-DESIGN.md 7.9;`{ "layout": { "yield": true } }` 浮動工具退避(有開始有結束:`true` 開始、`false` 結束,所屬 checkpoint 場景結束時自動結束;退避中 `{ "yield": { "fade": true|false } }` 開關淡化,不結束退避;手機面板左緣移到基底寬度一半、平板右移 7%、桌機不動,淡化才半透明〔0.70/0.85/0.90〕;退避中面板自己有「演出」(對話型與成果呈現)時自動復原,分三級:被動更新(逐字稿、通知、分頁切換、帶代號的 aiOpen)不算、`aiSend` 只退出淡化(位移維持)、其餘完整復原;seek 一致,見 FLAT-STAGE-DESIGN.md「浮動工具退避」與 `stageYield.ts`);`{ "layout": { "toolbar": false } }` 先藏起來位置照留,`true` 顯示,`"used"` 用過才出現;演員停靠(base/dock/rail/overlay/full 版位)時他的按鈕自動轉綠色並標「停靠中」,浮動(矩形、panel、沒排位)維持原樣,舞台依目前排位自動算、腳本不用寫,見 7.7〕,是 rail 版位,會跟著淡出,見 FLAT-STAGE-DESIGN.md 7.7）、`spotlight`（舞台層級聚光:`{ "spotlight": "演員代號:目標" }` 開、`null` 收起,持續到下一個 spotlight 步驟;可標任何演員的目標,時間軸算狀態可回溯;與一次性的 `callout` 不同）。
- **每一步都能加**：`narration`、`chapter`、`lessonStep`、`ms`、`pause`、`focus`、`selectable`。
- **選取文字**：舞台上的文字預設不能用滑鼠選取。某一步寫 `"selectable": true` 後，從那一步開始可以選取，直到另一步寫 `"selectable": false`；播放中由外殼的手勢層接收點擊，暫停時才選得到。
- **目標**寫成「演員代號:目標名稱」，例如 `claude:ask`；只寫代號表示整個演員。
- **字幕**：旁白由 `kit.splitCaption` 切成單行、每條不超過約 24 個字，按字數分配時間，寫旁白不用自己斷句。
- **旁白長度**：一段旁白到下一段旁白（或練習點）之前的時間不夠時，帶旁白的 `card`／`callout`／`show` 會自己延長，其他情況則補在最後一步之後。
- **鏡頭**：`focus` 指定目標與倍率，`false` 拉回全景；頂層 `"camera": "auto"` 時，沒寫的步驟由演員建議：`cues(kind, step)` 回傳多個時間點的提示點，沒有 `cues` 就用 `autoFocus` 的單一目標（等同 `at: 0` 的一個提示點）。每次切換以 0.9 秒的平滑緩動過渡，**演員的動作會等鏡頭到位才開始**（換鏡頭的演員動作前面自動留 0.9 秒，舞台自己的動作如章節卡、出場不等）；目標下緣最多到畫面 68% 高，避開字幕與控制列。

### 2A.3a 瀏覽器類畫面:一個名稱 `browser`,用 `region` 切換區域

腳本寫 `{ "actor": "browser", "props": { "region": "tabs" | "devtools" | "console" | "page", … } }`,載入時(`scripts.ts` 的 `loadScript`,規則在 `browserRegions.ts`)改寫成實際演員 `env-tabs` / `devtools` / `ads-console` / `browser`,其餘 props 原封不動(`devtools` 已併入 browser,實作在 `actors/browser/devtools/`,直接寫 `"actor": "devtools"` 會報錯;`env-tabs`、`ads-console` 仍可直接寫);phone-frame 等包覆演員 props 內嵌的演員設定也會改寫。舊名稱仍可直接寫(別名)。細節見 `actors/browser/INTERFACE.md` 第 3A 節。

**多區域(`regions`,第二階段,實驗)**:`region` 一次只能一個;`props.regions` 讓 browser 本身同時開好幾個區域(page 網頁視窗 + devtools 面板並排),
動作用 `{ "in": "<區域>", "do": {…} }`,目標寫 `<區域>/<目標>`,沒有 `in` 的動作一律是 page 的。沒寫 `regions` 的 browser 完全照舊。規格見 `actors/browser/INTERFACE.md` 第 3B 節,實作 `actors/browser/regions.ts`。

### 2A.3 新增演員的步驟

1. 建 `actors/<名稱>/actor.ts`、`actor.css`，用 `defineActor` 照 2A.1 的介面實作（`actor.ts` 要 import 自己的 `actor.css`），開頭寫清楚 props、動作與目標。
2. 不用登記：資料夾名稱與 `defineActor` 的 `name` 一致，`lazy.ts` 就會依腳本 `cast` 找到它（2A.1）。
3. 動作照 2A.4 設計成「操作」，狀態照 2A.5 用 `init`／`apply` 推算。
4. 在腳本（`資料庫`）的 `cast` 加上它，在課程頁或 `/base/live-script` 的播放器檢查各時間點的畫面（2.6）。
5. 檢查拖曳與倒轉：`render` 不能依賴上一次的結果。

### 2A.4 動作要是「操作」，不是「設定畫面」（所有演員必須遵守）

腳本作者只需要知道這個 App 一般怎麼操作，就能讓演員演出來；演員內部怎麼記狀態、怎麼畫，外部不用知道。

| | 操作式（要這樣） | 設定式（不要） |
|---|---|---|
| Finder 新增資料夾 | `{ "mkdir": "practice" }` | `{ "files": [原本的全部, "practice"] }` |
| Finder 進入資料夾 | `{ "open": "practice" }` | `{ "folder": "practice", "files": [] }` |
| 瀏覽器開網址 | `{ "goto": "https://…" }` | `{ "url": "…", "title": "…", "body": "…" }` |

- **動作名稱用該 App 的一般操作**：開啟、新增、刪除、改名、輸入、點選、捲動。參數只放「使用者會給的資訊」（名稱、路徑、文字），不放「操作後的結果」。
- **結果由演員推算**：新增後清單長怎樣、刪除後誰消失，由演員依自己的狀態算出來，腳本不重抄。
- **登場設定（props）只描述起始狀態**，例如 Finder 的目錄樹與一開始打開的資料夾。
- **有錯就報錯**：操作對不上狀態（打開不存在的資料夾、刪除不存在的檔案）時，`load` 直接丟錯並指出是第幾步，不默默畫錯。
- **動作清單是對外接口**：`actor.ts` 開頭列出每個動作、參數與效果；寫腳本的人（或 AI）只看這份說明。

### 2A.5 演員狀態：init／apply（已實作：舞台、`finder`）

演員常需要記得前面發生過什麼（目前在哪個資料夾、選了哪個檔案、選單有沒有打開），才能演出連續的動作。為了維持「畫面是時間的純函式」（第 1 節），狀態不存在演員身上，而是由舞台在載入時依序推算：

```js
export default {
  name: "finder",
  kinds: ["open", "mkdir", "create", "delete", "rename", "select", "drag", "drop"],

  init(props) { return { tree: props.tree, cwd: props.open, temp: {} }; },

  // 純函式:套用一個動作,回傳新狀態(不能改原本的 state)。操作對不上時丟錯。
  apply(state, kind, step) {
    switch (kind) {
      case "mkdir":  return { ...state, tree: addDir(state.tree, state.cwd, step.mkdir), last: step.mkdir };
      case "select": return { ...state, temp: { ...state.temp, selected: step.select } };
      case "drop":   return { ...state, tree: move(state.tree, state.temp.selected, step.drop), temp: {} };
      …
    }
  },

  mount(root, props) {
    return {
      // view.state:目前這個動作完成後的狀態;view.prev:動作開始前的狀態
      // view.ev:進行中的動作 { kind, step, local, p };沒有動作進行時為 null
      render(view, ms) { … },
      target(name, view) { … },
    };
  },
};
```

- **推算一次、到處重用**：舞台在 `load` 時對每個演員從 `init(props)` 開始，依序 `apply` 它的每個動作，存下每一步前後的狀態快照。`renderAt(ms)` 只是找出 ms 落在哪一步，把 `prev`、`state` 與進度 `p` 交給演員，所以拖曳、倒轉都不用重算。
- **過場由演員自己內插**：動作進行中（`0 ≤ p < 1`）畫 `prev` 到 `state` 之間的樣子，例如新資料夾淡入、被刪的檔案淡出、選單展開一半。
- **暫時狀態放 `state.temp`**：只在一連串動作之間有意義的東西，例如選取、拖曳中的項目、打開的選單、輸入到一半的文字。規則：
  - 由開始的動作寫入（`select`、`drag`、`menu`），由結束的動作清掉（`drop`、`cancel`、`close`）；
  - 演員退場（`hide`）時舞台自動清空 `temp`；
  - 下一個動作需要的暫時狀態不存在時（例如沒有 `select` 就 `drop`），`apply` 丟錯。
- **連續動作的例子**：
  ```json
  { "on": "docs", "select": "idea.txt" },
  { "on": "docs", "drag": "notes", "narration": "把它拖進 notes 資料夾" },
  { "on": "docs", "drop": true }
  ```
  `select` 讓檔案反白並記在 `temp.selected`；`drag` 的 `p` 從 0 到 1 時，檔案沿路徑移向 notes（虛擬滑鼠跟著走，見 `cursor`）；`drop` 才真的改動目錄樹並清掉 `temp`。
- **show／hide 帶動作**：`{ "show": "finder", "open": "practice" }` 會先套用那個動作；一次只能帶一個，多個會報錯。這時 `view.ev.kind` 是 `show`／`hide`，實際動作要從 `view.ev.step` 找。退場淡出的過程中 `view.state` 仍是退場前的狀態，完成後才清空 `temp`。
- **props 錯誤**：`init` 丟錯時，訊息會帶演員代號。
- **已知限制（虛擬滑鼠）**：每段移動固定 550ms、inOutCubic；最後一個 move 一律畫成點擊；動作結束滑鼠就消失（`drag` 與 `drop` 之間看不到滑鼠）；`clickAt`（點擊發生的時間，預設在最後一段移動結束）已由 stage.ts 與多個演員（agent-loop、launch-plan 等）使用。之後讓 `moves` 可帶 `ms`、`ease` 與「按住拖曳」。
- **與舊介面相容**：沒有 `init` 的演員照舊收到 `events`（2A.1），可以逐步改寫。`claude-desktop` 現在在 `render` 裡自己重播事件（例如 `choose` 去找最後一個待選的 `ask`），改寫後這段邏輯移到 `apply`。
- **之後的擴充：共用檔案系統**。舞台可以提供一份共用的狀態（虛擬檔案系統），讓 Claude 的 `Write`、`Bash rm` 和所有 Finder 讀寫同一份，腳本不必在兩個演員各寫一次。等 `init`／`apply` 穩定後再做。

### 2A.6 互動教學場景（試做）

頁面 `/base/actor-interaction/scene`（`web/src/studio/interactive/`）：整個視窗都是舞台，播放條是浮動的膠囊（`mountShell` 的 `layout: "capsule"`），右側在「步驟」與「互動」之間切換。

互動點寫在 `checkpoint` 步驟上，舞台只把它當一般的練習點：

```json
{
  "checkpoint": "客人甲明天就要蛋糕，你怎麼回？", "body": "…", "id": "cake",
  "options": [{ "label": "選項文字", "steps": [{ "reply": "…" }, { "say": "…", "mood": "happy" }] }],
  "free": { "placeholder": "自己打一句回覆", "steps": [{ "reply": "{{text}}" }, { "say": "…" }] }
}
```

其他欄位：`skip: { label, steps }` 把略過改成看示範；`requires: "<id>"` 表示要先回答前面的互動點才會出現（例如先下指令才有確認提示），收回前面的回答時後面的一起收回。另一份腳本 `demo/interactive-l0-claude.json`（`/base/actor-interaction/static` 與 `/push`）用這些欄位做 L0 第 0 課的「下指令、看懂確認提示、允許或拒絕」。

**把演員推到主畫面**（`/base/actor-interaction/push`，同一份腳本，頁面加 `interaction="stage"`）：互動點寫了 `stage: { focus: "claude:composer" }` 時，舞台推近目標、其他地方變暗，學員直接操作演員：`stage.choices` 指定固定選項要放在哪裡（例如 `claude:input`，選項就出現在 Claude 的輸入框裡，點了直接送出），選項的 `target` 放可以點的熱區（`ActorPush.tsx`）。控制項用舞台座標疊在舞台上，只在暫停於互動點時存在，不屬於時間軸。要重新回答就把時間軸拖回互動點之前。

**正式課程頁**（軟體課的序章與起步三課，由 `courses/InteractiveLessonPage.tsx` 的 `INTERACTIVE_LESSONS` 依腳本路徑決定（課號重排不影響），跟著上課頁用到才下載）：`with…Moments` 函式（`studio/interactive/` 的 `l0-intro.ts`、`l0-0.0.ts`、`l0-0.1.ts`、`l0-0.2.ts`）把互動點加進課程原本的腳本，腳本本身不變，首頁的預覽播放器也照舊用它。腳本自己帶互動點、演員在靜態舞台上自己操作的新版（看腳本內容，不看檔名）不再加，直接走靜態互動（2A.7）。每個選項最後都要回到原本的演員狀態，後面的演出才接得上。原本的示範寫成互動點的 `skip`，學員沒回答直接播放時就演原本的內容，旁白語音照常；選其他選項時新寫的旁白還沒有語音，只顯示字幕。序章只看不操作，互動點是「選一選、想一想」：沒有要操作的演員，`stage.focus` 放在當時看得到的演員目標上（選項顯示在提問卡裡），選項的回應用章節卡（`card`），不動演員，所以每個選項演完都不用還原狀態；`skip` 的步驟是空的，原本的內容就接在互動點後面。

學員回答後，`scene.ts` 的 `expandAnswers` 把對應的步驟插到互動點後面，重新 `stage.load`：回答就是時間軸的一部分，畫面仍是時間的純函式（第 1 節），拖曳、倒轉、演員狀態都不用另外處理。第 2 課的互動點是響應式設計（`device`）：學員選手機、平板或桌面，瀏覽器演員用 `width` 動作（`phone` 390、`tablet` 768、`desktop` 1280，切換時內插）重新排版，再用 `callout` 說明；說明文字以當時載入的網站版本（`site/v3`）實際的 CSS 為準，選項最後還原成桌面寬度與頁面頂端。`skip` 的步驟是空的，原本步驟 4 的「手機 → 桌面」示範就接在後面。

目前回答只存在頁面上，重新整理就清空；打字的回應是固定台詞，還沒接 AI。

### 2A.7 互動腳本（試做：靜態互動已支援 cast、spots、until、done）

目的：學員在互動點操作演員時（點網頁上的元素、點樹上的節點、拖積木），演員怎麼反應、什麼時候結束、怎麼回到主腳本，都寫在腳本裡，不寫在播放器的程式裡。現在這些散在幾個地方：成人課的 `stage.toggles`（直接切換網頁裡的 class）、`stage.beside`（旁邊的演員跟著亮）、`stage.drag`（放下去多演一步），兒童課的子腳本 `interact`（`spots`、`until`、`done`，見 `kids/KidsPlayer.tsx` 開頭）。互動腳本把它們統一成同一種寫法。

**原則**

- 用觸發的方式回應，不是一條統一的時間軸：學員做了一個操作（點、拖、放）就觸發一段回應，回應立刻從演員「目前的狀態」開始演，演完停在結果上。沒有可以拖拉、倒轉的互動時間軸，互動中的操作也不寫進主腳本的時間軸。
- 回應的內容是「步驟」，和主腳本的步驟一樣交給演員的 `apply`（第 2A.4、2A.5 節）：點了照片，就是 `{ "on": "web", "click": "[data-x=photo]" }` 加 `{ "on": "tree", "inspect": "photo" }`。播放器不直接改演員的畫面（不再用 `classInPage` 這類捷徑），所以每段回應的結果都能在單元測試裡推算。
- 每段回應只在自己的時間裡是時間的純函式（從觸發那一刻算起，第 1 節的原則縮小到一段回應）；演員的狀態跟著觸發的順序累積。
- 同一位演員正在演上一段回應時又被觸發：上一段直接跳到結果（狀態照樣套用），新的一段接著開始，不排隊等。不同演員的回應可以同時演（例如網頁的框和樹上的節點一起亮）。
- 回應演的時候學員還是可以操作，不鎖畫面；旁白、字幕照常出現，但不擋操作。
- 主腳本在互動時停住、藏起來（換舞台）；互動結束才回到主腳本。

**寫法**：互動點（`checkpoint`）的 `interact` 欄位

```json
{
  "checkpoint": "點網頁上的東西，看看它是哪一種元素", "id": "explore",
  "interact": {
    "cast": ["web", "tree"],
    "spots": [
      { "target": "web:sel:[data-x=photo]", "id": "photo", "label": "照片",
        "steps": [{ "on": "web", "click": "[data-x=photo]" }, { "on": "tree", "inspect": "photo" }],
        "again": [{ "on": "web", "click": "[data-x=photo]" }, { "on": "tree", "inspect": false }] },
      { "target": "tree:node:card", "id": "card", "label": "結構圖：div 容器",
        "steps": [{ "on": "web", "click": "[data-x=card]" }, { "on": "tree", "inspect": "card" }] }
    ],
    "until": { "picked": 3 },
    "done": [{ "say": "三種都看過了，按繼續往下。" }]
  },
  "options": [{ "label": "看完了，繼續", "steps": [ … ] }],
  "skip": false
}
```

- `cast`：互動時出場的演員，第一位是主要演員（放在中間），其他的放在旁邊（取代 `stage.beside`）。互動開始時的狀態，是主腳本推算到這個互動點的狀態（現在的 `staticScript`）。
- `spots`：觸發點。學員可以點的地方（`target` 是「演員:目標」）與點了演哪些步驟（觸發的回應），`label` 是透明按鈕的名稱（螢幕閱讀器與測試用）。`id` 相同的算同一個；寫了 `again` 時，同一個觸發點第偶數次點演 `again`（收回，例如框再點一次就消失，按鈕有 `aria-pressed`），沒寫就每次都演 `steps`。寫在前面的觸發點在下層：容器寫在裡面的元素前面，點到裡面的元素時才不會被容器擋住。網頁裡藏起來（`.gone`，或在藏起來的容器裡）的元素不能點。（規劃：沒寫 `spots` 時問演員的 `hotspots(state)`。）
- `drag`（規劃）：可以拖的演員（現在的 `stage.drag`），放下去演 `put` 這類操作步驟；`say` 是完成某個任務時接的步驟。
- 回應要在操作之後立刻開始：`spots` 的第一步不要放 `wait`。
- `until`：結束的條件，`{ "picked": N }`（點過 N 個不同的 `id`），或 `{ "spot": "<id>" }`（點過指定的那一個觸發點才算，例如序章 B 版要補對那個符號）。（規劃：`{ "state": "<演員>.<欄位>", "atLeast": N }` 看演員狀態，例如 `kid-tree` 的 `achieved`。）不寫就一開始就能按選項。
- `done`：達成 `until` 時觸發的回應（稱讚、總結）。演完停在結果上，等學員按選項；`until` 達成後選項才亮起來可以按（沒有 `until` 的話一開始就能按）。

**結束與返回主腳本**

1. 學員按選項（例如「看完了，繼續」）。`skip: false` 時沒有略過鈕，一定要從選項結束（第 2A.6 節）。
2. 互動舞台收起，主舞台出現。互動中觸發的變化不帶回主腳本（目前只有這一種，`interact.keep` 欄位尚未實作；與帶著做互動點的 `keep` 無關）：主腳本從互動點接著播，接的是選項的 `steps`，演員的狀態是互動點那一刻的狀態，所以主腳本後面的演出一定接得上（和現在一樣，選項要自己還原或接著演）。
3. （規劃）`interact.keep: true` 時，把觸發過的回應步驟依觸發的順序插到選項的 `steps` 前面（`expandAnswers` 的做法），主腳本接著的就是學員操作後的狀態；後面的步驟必須對任何操作結果都成立（例如只用 `inspect`、不用依賴某個節點位置的 `put`），載入時照第 2A.5 節推算，推不過就報錯。
4. 作答紀錄只記選項（和現在一樣），互動中的操作不記；重新回答時互動從頭開始。

**和現有寫法的對應**

| 現在 | 互動腳本 |
|---|---|
| `stage.focus` 指定主要演員 | `interact.cast[0]` |
| `stage.beside` ＋ `besideAct` | `interact.cast` 的第二位以後，跟著亮的效果寫進 `spots` 的步驟（`inspect`） |
| `stage.toggles`（直接點網頁、切換 class） | `spots`，步驟用瀏覽器的 `click` |
| 點樹上的節點藏起網頁上的元素（`gone`） | `spots`，步驟用網頁自己的 `click`（網頁的 script.js 決定藏起來），樹上的節點用 `inspect` 標示 |
| `stage.drag` | `interact.drag` |
| 兒童課子腳本的 `interact`（`on`、`spots`、`until`、`done`） | 同一套欄位；子腳本是另一份檔案（有自己的演員與起始狀態），互動腳本直接接在主腳本的互動點上 |

舞台的入口（`stage.ts`）：`stage.react(steps)` 把一段回應接在演員目前的狀態上（照第 2A.5 節 `apply`，推不過就丟錯、畫面不變），回傳 `{ id, duration }`；播放器用自己的計時呼叫 `stage.reactAt(id, ms)` 從 0 播到長度。同一位演員的新回應進來時，舊的一段直接畫到結果。使用者自己點的動作沒有虛擬滑鼠：演員的 `cursor` 有 `clickAt` 時（例如瀏覽器的 `click`），回應從點下去那一刻開始。之後的 `renderAt` 會帶著這些回應的結果（重排版、網頁重新載入時照樣補回），`load` 時清空。

手機直拿（上方 4:5 播放窗、下方課程資訊）的靜態互動：演員用整個畫面，下方的課程資訊與播放條先收起來，題目與「看示範／略過」放在演員上方，回答後恢復。

靜態互動（`studio/interactive/StaticActor.tsx`）：`interact.cast` 的第一位放在主要舞台，第二位放在旁邊的卡片（各是一個舞台），回應的步驟依演員分給兩個舞台各自 `react`。`until` 沒達成時，導覽裡的選項先不能按。目前用在網頁怎麼運作 1.1 的點點看：點網頁上的元素是瀏覽器的 `click`（網頁的 script.js 顯示框）加上樹的 `mark`（開著幾個框就亮幾個節點）；點樹上的節點是瀏覽器點網頁裡看不到的開關（`[data-hide=…]`，網頁把元素藏起來）加上樹的 `fade`（節點變虛線）。`stage.toggles`／`beside` 在靜態互動已由互動腳本取代，`toggles` 只留給推到主畫面（`ActorPush`）。

和兒童課子腳本現在的差別：子腳本是把點過的步驟接進子腳本的時間軸重新載入、從頭推算到新的結尾；互動腳本改成每次觸發只演那一段，不重新載入整條時間軸。

實作進度：靜態互動（`StaticActor`）已支援觸發式的 `interact.spots`、`until`、`done`，1.1 的點點看已改寫；1.2 的拖曳仍是 `stage.drag`，但排法改成和 1.1 一樣（`stage.split`：同一位演員分成兩張卡片，中間只顯示網頁、側欄只顯示樹，拖曳在側欄，放下去兩張卡片一起用 `react` 演那一步），之後再併進 `interact.drag`；兒童課的子腳本最後再看要不要改用同一套。

---

### 2A.8 互動模式的共通行為（自動撥放游標、互動點提示、播到互動點）

任何 `interaction: static` 的示範都有，不用寫程式，照下面設定即可。

| 要什麼 | 怎麼設定 |
|---|---|
| 出現「自動撥放／互動」切換 | 示範（`demo`）裡至少一項寫 `cue`(舊的帶著做模式);或 cast 有 `ai-assistant` 且示範不寫 `cue`(新互動模式,切換在控制列,見「播放狀態機」) |
| 互動點 | 在「輪到學員動手」那一項寫 `"cue": "名稱"`。切到互動時：這一步示範已經動手就播完到下一個互動點，還沒動手就原地交給學員 |
| 互動點的呼吸波紋 | 示範網頁的元素寫 `data-attend`，或 `data-attend="CSS 選擇器"`（元素符合時才亮）；`.hot` 不用另寫。演員自己的目標列在 `studio/interactive/attend.ts` |
| 自動撥放的游標與點擊 | `click`、`aiOpen`、`aiSend` 等動作自動指到目標；推不出來的在動作上寫 `"point": "CSS 選擇器"`，不要游標寫 `"point": false` |
| 上方段落膠囊 | 腳本頂層 `phases` |
| 網頁主幹記錄學員做到哪 | 頁面的 `data-bw-stage`（多步驟流程）或 `data-go`（步驟編號） |

互動點的名稱不含 `:`；`名稱:work`、`名稱:ask` 是 AI 進行中與等確認，最後一段用 `end`。

### 2A.9 操作分類:觀看類 view / 觸發類 advance

播放中學員在演員上的操作分兩類,由**演員宣告** `pressClass?(name): 'view' | 'advance'`(`name` 就是 `press` 的目標,例如 `af:open`、`ed:view:graph`):

- `view` 切換觀看的項目(顯示/隱藏演員、演員內分頁):播放中可做,**不暫停、不進互動、不改播放狀態**;腳本其他動作照常繼續。學員切過之後,腳本裡切換畫面的事件蓋不掉他的選擇;暫停、拖進度、進入互動就收回(回到腳本的畫面)。綠點只標「腳本現在是開/選取、學員這邊沒開」的 view 切換元素(`data-script-here`,提醒腳本在這裡你沒看;學員自己開的、兩邊一致的不標),播放頁統一畫成綠色呼吸燈(約 1.8s 光暈脈動,與 attend 的橘色區分;`prefers-reduced-motion` 時改固定光圈;`InteractiveScenePage.module.css`),演員不用自己畫。切換元素要用 `aria-expanded`/`aria-selected`/`aria-pressed` 表示開關狀態才會被比對;比對是純函式 `scriptHereMarks`。
- `advance` 觸發腳本進行(送出提示詞、套用、確認):腳本在跑(播放中且舞台沒凍結)時**點了無效**;暫停或互動中才可做。

**互動模式是最高層**:`mode !== 'interact'` 時任何事件(takeover、拉進度、tick 走到區間)都不會進入互動;進不進入只看位置與事件、不看播放中或暫停。學員做了 advance 操作(且被允許)才送 takeover 事件,view 類永遠不送;互動控制器(升起膠囊)只在 phase 為 interacting 時出現。

**沒宣告、或宣告沒涵蓋到的目標一律 `advance`。** 判斷是純函式(`studio/interactive/pressClass.ts`:`classifyPress`、`allowPress`)。目前宣告的:ai-assistant(開關/收合/工具切換=view,其餘 af:* =advance)、editor(`ed:view:*`=view)。

## 3. 繪製層 Layer（規劃，尚未實作）

> 第 3–5 節是之後把場景畫法與外觀分開的規劃；目前的畫面都由舞台與演員（2A）畫出，腳本格式以 2A.2 為準。

### 3.1 檔案

```
layers/<name>/
  layer.js       必要,ES module,export default defineLayer({...})
  layer.css      選用,樣式一律加上 .L-<name> 前綴,不得影響外殼與其他層
  schema.json    必要,場景欄位的 JSON Schema(給驗證與 AI 看)
  example.json   必要,至少一個完整場景範例,也用來產生預覽圖
  README.md      選用,手法說明、注意事項
```

### 3.2 介面

```js
export default defineLayer({
  name: "agent-desktop",
  version: "1.0.0",
  packs: { skin: "agent-skin" },        // 需要的素材包種類;腳本可用 scene.skin 指定哪一包

  // 場景的自然長度(毫秒)。腳本的 duration 只能拉長,不能比這短(旁白較長時外殼也會拉長)。
  duration(scene, ctx) { … },

  // 進入場景時呼叫一次:建立 DOM,回傳每格要呼叫的 update。
  mount(root, scene, ctx) {
    root.innerHTML = `…`;
    return {
      update(local, info) { …; return kit.key(…); },   // 必要:畫出 local 時的樣子,回傳影格 key
      destroy() { … },                                   // 選用
    };
  },

  markers(scene, ctx) { return [{ at: 1200, label: "允許執行" }]; },   // 選用:章節/跳轉點
  describe(scene) { return "Claude 桌面版示範:加上 /health"; },       // 選用:分鏡文件用的一句話
});
```

- `local`：場景內的時間（毫秒，從 0 開始）。`info`：`{ dur, rate, theme }`。
- `update` 會被以**任意順序**呼叫（拖曳、倒轉），不能依賴上一次呼叫的結果。可以快取（例如 `kit.setIf`），但快取內容必須只由輸入決定。
- 外殼保證：`mount` 前素材與字型已載入；`root` 已經是 1920×1080；場景淡入淡出由外殼處理。

### 3.3 ctx

| 欄位 | 內容 |
|---|---|
| `ctx.kit` | 繪製工具（第 6 節） |
| `ctx.asset(ref)` | 把 `@pack/key` 轉成可用的網址 |
| `ctx.pack(name)` | 取得素材包內容（`strings`、`data`、`tokens`） |
| `ctx.skin` | 這個場景套用的素材包（`scene.skin` 或預設） |
| `ctx.theme` | `light` / `dark` |
| `ctx.safe` | 保留區 |
| `ctx.lang` | 腳本語言，預設 `zh-Hant` |

### 3.4 schema.json 的寫法（AI 能不能寫對，主要看這份）

- 每個欄位都要有 `description`，寫「這是什麼、單位、建議範圍」，例如 `"cps": {"type":"number","description":"打字速度,每秒字數。中文 10–16,程式碼 25–40","minimum":1,"maximum":120}`。
- 能用 `enum` 就用 `enum`，能給 `default` 就給。
- 時間一律毫秒、整數。
- 一個場景盡量只有一種「步驟陣列」（例如 `steps`），每一步用一個代表類型的鍵開頭：`{ "user": "…" }`、`{ "tool": "Bash", … }`。這種寫法 AI 最穩定。
- 不接受任意 HTML 或 JS 字串；需要強調就用行內標記（`` `程式碼` ``、`**粗體**`、`[[強調色]]`）。

---

## 4. 場景腳本 v2（規劃，尚未實作）

### 4.1 頂層

```json
{
  "version": 2,
  "meta": { "title": "L0 0.2 做出一頁式網站", "lang": "zh-Hant", "course": "L0", "lesson": "0.2" },
  "theme": "light",
  "packs": ["claude-desktop", "bakery"],
  "defaults": { "transition": { "type": "fade", "ms": 280 }, "skin": "claude-desktop" },
  "captions": true,
  "scenes": [ … ]
}
```

| 欄位 | 說明 |
|---|---|
| `version` | 2 |
| `packs` | 要載入的素材包；場景只能引用這裡列出的包 |
| `defaults` | 每個場景沒寫時使用的共同欄位 |

### 4.2 場景共同欄位

| 欄位 | 說明 |
|---|---|
| `type` | 繪製層名稱（必要） |
| `id` | 場景代號，英數與 `-`，用於章節連結與錯誤訊息 |
| `chapter` | 有寫就成為章節，例如 `"允許 Claude 執行指令"` |
| `narration` | 旁白稿；也是預設字幕 |
| `caption` | 覆寫字幕；`""` 表示這個場景不顯示字幕 |
| `audio` | 旁白音檔（`@pack/key` 或相對路徑）；場景長度至少等於音檔長度 |
| `duration` | 最短長度（毫秒）；比繪製層的自然長度短時以自然長度為準 |
| `transition` | `{ "type": "fade" \| "cut" \| "slide" \| "wipe", "ms": 280 }` |
| `skin` | 這個場景用哪個素材包當外觀 |
| `notes` | 給人看的備註，不影響畫面 |

其餘欄位由各繪製層的 `schema.json` 定義。

### 4.3 範例

```json
{
  "type": "agent-desktop",
  "id": "health-endpoint",
  "chapter": "請 Claude 加一個 API",
  "narration": "我們直接用一句話告訴 Claude 要做什麼，它會先讀程式碼，再提出修改。",
  "skin": "claude-desktop",
  "session": { "title": "加上 /health 端點", "folder": "~/projects/shuttle", "branch": "main" },
  "steps": [
    { "user": "幫我在 API 加一個 /health 端點" },
    { "thinking": true, "ms": 1200 },
    { "tool": "Read", "arg": "server/internal/api/api.go", "result": "86 行" },
    { "edit": "server/internal/api/api.go", "lines": [[42, "+", "mux.HandleFunc(\"GET /health\", …)"]] },
    { "ask": "go test ./...", "select": 1 },
    { "say": "完成了，`GET /health` 會回傳 `{\"status\":\"ok\"}`。" }
  ]
}
```

---

## 5. 素材包 Pack（規劃，尚未實作）

### 5.1 檔案

```
packs/<name>/
  pack.json
  tokens.css     選用:CSS 變數(配色、圓角、字級)
  images/ icons/ fonts/ audio/ data/
```

```json
{
  "name": "claude-desktop",
  "version": "1.0.0",
  "kind": ["agent-skin"],
  "description": "仿 Claude 桌面版 Code 分頁的外觀(近似,非官方素材)",
  "tokens": "tokens.css",
  "strings": { "zh-Hant": { "newSession": "新增 session", "thinking": "思考中", "allowOnce": "允許一次" } },
  "images": { "avatar": "images/avatar.svg" },
  "icons": "icons/sprite.svg",
  "fonts": [{ "family": "Inter", "src": "fonts/Inter.woff2", "weight": "400 700" }],
  "data": { "sessions": "data/sessions.json" },
  "license": { "source": "自製", "terms": "課程內使用" }
}
```

### 5.2 規則

- 腳本與繪製層用 `@<pack>/<key>` 引用素材，例如 `@bakery/logo`；`key` 對應 `images`、`audio`、`data` 等欄位的鍵。外殼載入時檢查引用是否存在。
- `tokens.css` 的變數加上種類前綴，例如 `agent-skin` 一律用 `--skin-*`（`--skin-accent`、`--skin-bg`、`--skin-radius`）。同一種類的素材包必須提供同一組變數，才能互相替換。每種類需要哪些變數，由對應繪製層的 README 列出。
- 介面文字放 `strings`，不要寫死在繪製層裡，方便換語言或換產品。
- **模擬其他產品介面的素材包，不得使用該產品的官方 Logo、商標圖像或截圖**；只做近似的版面與配色，並在 `description` 註明「近似，非官方素材」。
- `license` 必填：來源與可用範圍。

### 5.3 建議的素材包種類

| 種類 | 內容 | 例子 |
|---|---|---|
| `brand` | 課程本身的配色、字型、Logo、片頭片尾 | `shuttle-brand` |
| `agent-skin` | AI 工具介面的外觀 | `claude-desktop`、`claude-cli`、`generic-agent` |
| `case` | 貫穿案例的素材：店名、商品圖、假資料 | `bakery`（小森烘焙） |
| `media` | 共用圖示、插圖、音效 | `icons-basic` |

---

## 6. 繪製工具 kit（`kit.ts`）

全部是純函式，已有單元測試（`kit.test.ts`，`npm test` 時由 vitest 執行）。舞台與演員以 `import { kit } from "…/kit"` 使用（有完整型別）。

### 6.1 時間與進度

| 函式 | 用途 |
|---|---|
| `progress(local, start, dur)` | 某段動畫的進度 0–1，最常用 |
| `map(x, inA, inB, outA, outB, ease)` | 把時間對應到數值（位置、透明度…） |
| `ease.*`、`easeOf(name)` | 緩動：`outCubic`（預設出場）、`inOutCubic`（移動、鏡頭）、`outBack`（彈出）、`outElastic`、`steps(n)` 等 |
| `spring(local, {stiffness, damping})` | 彈簧動態，解析解，任意時間點可算 |
| `keyframes([...])(local)` | 多個屬性的關鍵影格內插，非數值欄位到點切換 |
| `sequence(items, durOf, {gap})` | 把步驟陣列排成時間表（`at` 絕對時間、`delay` 相對、`ms` 覆寫長度） |
| `stagger(i, gap)` | 列表逐項出現的開始時間 |

### 6.2 循環小動畫

| 函式 | 用途 |
|---|---|
| `blink(local)` | 游標閃爍 |
| `spin(local, rpm)` | 載入中轉圈角度 |
| `pulse(local, period)` | 呼吸燈、提示脈動 |
| `dots(local)` | 「思考中…」的點點 |
| `shake(local, start)` | 錯誤時左右晃動 |
| `rand(seed)`、`noise(x, seed)` | 固定種子亂數、平滑雜訊（飄動、手持感） |

### 6.3 文字

| 函式 | 用途 |
|---|---|
| `typewriter(text, local, {start, cps})` | 逐字打出，不切壞 emoji／組合字 |
| `typeDuration(text, cps)` | 打完需要多久，給 `duration()` 用 |
| `rich(s)`、`richCut(s, n)` | 行內標記轉 HTML；`richCut` 逐字顯示時不切壞標記 |
| `countUp(from, to, p)` | 數字跳動（千分位、小數、前後綴） |
| `scramble(text, p)` | 亂碼解碼效果 |
| `graphemes(s)`、`esc(s)` | 依「看得到的字」切字、HTML 跳脫 |
| `richChars(s)` | 把文字拆成一個個字並標出 `[[強調]]` 與換行，給逐字動畫用 |
| `streamCount(text, local, {start, cps, seed})`、`streamDuration(text, …)` | AI 回答式的串流：一段段湧出（每段 1–6 字、間隔不等），回傳已出現的字數；以及全部出完要多久 |

### 6.4 出場與強調（回傳 style 物件，用 `css(el, …)` 套用）

| 函式 | 用途 |
|---|---|
| `enter(p, {dir, dist, scale})` | 淡入加位移／縮放 |
| `blurIn(p, {dist, blur})` | 淡入加位移，同時由模糊變清晰（逐字浮現） |
| `wipe(p, dir)` | 遮罩揭露 |
| `marker(p, color)` | 螢光筆劃過重點 |
| `underline(p)` | 底線畫出 |
| `spotlight(p, rect)` | 其他地方變暗，只留重點區域 |
| `spotlightLayer(host, {dim, pad, feather})` | DOM 版聚光（霧化）：在 host 內蓋灰色半透明遮罩（預設 35%），`show(rect, bounds?)` 的目標區域透明穿透，邊緣用 `feather`（預設 28px）漸層羽化，無硬邊、無描邊、無光暈；`show(null)` 收起；不攔截點擊；不影響硬邊的 `spotlight` |

### 6.5 線條、鏡頭、捲動

| 函式 | 用途 |
|---|---|
| `drawPath(p, length)` | SVG 線條逐步畫出（流程圖、架構圖） |
| `arrowPath(a, b, bend)`、`arrowBetween(rectA, rectB)` | 兩點或兩個元素之間的曲線箭頭 |
| `rectIn(el, root)` | 元素在舞台上的位置（不受縮放影響） |
| `focus(rect, view, p)` + `cameraStyle()` | 鏡頭從全景推近到某個元素 |
| `stickBottom(viewH, contentH)` | 對話、終端機貼齊底部 |
| `scrollTo(local, start, dur, from, to)` | 平滑捲動 |

### 6.6 操作示範

| 函式 | 用途 |
|---|---|
| `cursor(local, moves)` | 虛擬滑鼠：移動路徑、按下、點擊漣漪 |
| `keycap(local, keys)` | 畫面角落顯示按下的快捷鍵（⌘K、Enter） |

### 6.7 圖表

| 函式 | 用途 |
|---|---|
| `bars(values, p)` | 長條圖逐根長出 |
| `linePoints(values)` + `drawPath` | 折線圖畫出 |

### 6.8 效能與影格 key

| 函式 | 用途 |
|---|---|
| `setIf(el, prop, value)` | 值沒變就不碰 DOM（`html`、`text` 或任一 style 屬性） |
| `css(el, styles)` | 套用上面各函式回傳的 style 物件 |
| `key(...parts)` | 組影格 key，數值自動四捨五入 |

需要新手法時，先確認能寫成「輸入時間，輸出數值或樣式」的純函式，再加進 kit 並補測試；只有一個演員會用的手法留在該演員裡。

---

## 7. 驗證與 AI 製作流程

1. 給 AI：本規格 2A.2（舞台腳本）、2A.4，以及要用的演員 `actor.ts` 開頭的說明（props、動作、目標）。
2. AI 產出腳本 JSON，用 `evoleap script push -file … -path <等級>/<檔名>.json` 上傳（掛在課底下加 `-course -lesson`），在單課資料加上 `live: '<等級>/<檔名>.json'`。
3. 在研發基地頁播放：腳本有錯時 `stage.load` 丟出的錯誤（含第幾步）會直接顯示在播放器上。
4. 拖到各章節檢查畫面（2.6），人工或交給 AI 看圖檢查。
5. 在研發基地頁或課程頁上播放，確認節奏。

---

## 8. 實作進度

| 階段 | 內容 | 狀態 |
|---|---|---|
| 1 | 繪製工具 kit 與測試 | 完成 |
| 2 | 舞台與演員（2A）：`claude-desktop`、`finder`、`browser` 演員，章節卡、圈選、鏡頭、滑鼠、練習點 | 完成；`claude-code`（終端機版）演員待做 |
| 2B | 鏡頭規劃 `camera.ts`（提示點 → 關鍵點 → 連續姿態、不閃動、鏡頭到位後演員才開始演）；引擎全部改寫成 TypeScript，演員用 `defineActor` 宣告並受介面約束；開發時改程式整頁重新載入 | 完成 |
| 3 | 外殼 `shell.ts`、課程頁直接掛載（`LivePlayer`，章節對應課程步驟；研發基地頁也用同一個播放器）；登入的會員才記住播放進度（外殼只管何時讀存，存哪裡由外層決定） | 完成，L0 第 0、1、2 課已上線 |
| 3B | 旁白語音（Gemini TTS 分段產生、GCS `shuttle-voice`、外殼同步播放；每段完成就寫入清單、旁白沒改的段落不重新產生） | 完成；L0 第 0、1 課已全部產生，第 2 課已產生前 10 段 |
| 4 | 繪製層、素材包、腳本驗證工具（第 3–5 節） | 待做 |

### 旁白語音

#### 旁白設定表

每一列都是完整設定。寫法的說明與範例見 omixor DOC-43。

**文字**(寫旁白時的規則)

| 代號 | 名稱 | 語言 | 對象 | 詞彙程度 | 語氣 | 寫作規則 |
|---|---|---|---|---|---|---|
| T0 | 面對面對「你」說話(共通) | 台灣華語 | 學生(不限年齡) | 未指定 | 老師面對面講給學生聽 | ①直接對「你」說話,不用「學員」「使用者」 ②加入反問與學生可能的想法 ③不用新聞稿用語,轉述保留出處但用說的 ④長句拆短,一句一個重點 ⑤數字講成口語,技術名詞維持原樣 ⑥加過場與指引,對應畫面 ⑦互動邀請用請求語氣 ⑧風險與案例後收住,給反應時間;總結用「好,我們來複習一下」起頭 ⑨只改說法,事實不變 |
| T1 | 兒童・國中詞彙 | 台灣華語 | 兒童 | 國中 | 溫和有耐心 | ①直接對「你」說話,不用「學員」「使用者」 ②加入反問與學生可能的想法 ③不用新聞稿用語,轉述保留出處但用說的 ④長句拆短,一句一個重點 ⑤數字講成口語,技術名詞維持原樣 ⑥加過場與指引,對應畫面 ⑦互動邀請用請求語氣 ⑧風險與案例後收住,給反應時間;總結用「好,我們來複習一下」起頭 ⑨只改說法,事實不變 |

**語音**(`voice.profile`,設定在 `web/scripts/voice.mjs`)

| 代號 | profile | 模型 | 聲音 | 完整口吻字串 |
|---|---|---|---|---|
| V1 | default | gemini-3.8-flash-tts | Sulafat | 台灣華語，語氣溫暖親切、咬字清楚，像老師在旁邊帶著學員一步一步操作，語速適中 |
| V2 | kids | gemini-3.8-flash-tts | Sulafat | 台灣華語，對 9 歲的小朋友說話：活潑、有精神，帶著好奇和驚喜，像親切的大哥哥大姊姊陪著一起玩；句子短、咬字清楚，語速比平常稍快但不趕，說到「哇」「看看」這種驚喜的地方語氣上揚 |
| V3 | showcase | gemini-3.8-flash-tts | Zephyr | 台灣華語，行銷展示影片的旁白：明亮、有自信、有活力，像在介紹一個讓人期待的新東西；咬字清楚、節奏明快緊湊，語速比一般說話快、句子之間停頓短，但不急促，重點詞稍微加重，句尾帶著笑意、讓人想試試看 |
| V4 | news | gemini-3.8-flash-tts | Sulafat | 台灣華語，科技新聞播報：語氣沉穩專業、清楚俐落，像財經科技頻道的主播；節奏明快但不趕、句子之間停頓短，數字與專有名詞咬字特別清楚，重點詞稍微加重，句尾收得乾脆，不過度熱情也不拖長 |
| V5 | campus | gemini-3.8-flash-tts | Leda | 台灣華語，大學女生，溫和有耐心，對兒童說話；用說話的節奏，不是唸稿，句首自然帶出「你」的距離感，句尾偶爾輕輕上揚，像在邀請學生一起想；講到風險和案例時放慢、稍微停一下讓學生消化，講到重點時語氣肯定而平穩；不像新聞主播播報，也不像廣告或 podcast；咬字清楚，語速適中偏慢 |

- 角色自己的聲音:腳本頂層 `"voice": { "speakers": { "<演員代號>": { "voice": "Puck", "style": "…" } } }`,`npm run voice` 會把那位演員的 `say` 台詞用這組聲音另外錄進同一份 `.voice.json`(key 是台詞文字,所以台詞不能和任何旁白同文字)。台詞有兩個來源:① 頂層步驟的 `say`(沒寫 `on` 且 cast 有多位演員時報錯);② 互動點 `demo[].do` 裡的動作 `{ "on": "<演員>", "say": "…", "at": 毫秒 }`(`on` 沒寫就是 `stage.focus` 的演員,和 `do` 的其他動作一致;互動點又沒有 `stage.focus` 時報錯)。畫面上有對話泡泡,所以不另出字幕。**共存規則**:台詞算旁白的邊界,聲音不重疊。頂層步驟:台詞在該步開始後 300ms 播,這一步至少延長到念得完,同一步不能同時寫 `say` 與 `narration`。demo 項目:項目自己的 `say`(旁白)照常從項目開頭念,不暫停;台詞預設在動作的 `at` 之後 300ms,但旁白有語音時排在旁白念完之後(多句台詞也依序排、互不重疊),項目長度延長到台詞念完(`planLines`,`studio/interactive/demoEngine.ts`);要台詞和泡泡同步,就把 `at` 寫在旁白念完之後。台詞沒有音檔(沒錄、或沒有 speakers)時只當一般動作,不延長、不卡住。錄影工具(`flattenDemos`)把台詞的動作挪到排好的時間,所以錄出來的泡泡與聲音同步。**錄影音軌**:`record:live` 的音軌取自舞台的 `stage.narrations`(旁白與台詞同一份時間表,台詞音檔和旁白共用 `.voice.json` 的 clips),依各句開始時間混進 mp4,不另算時間;排程與檢查在 `scripts/lib/recordAudio.mjs`(`planAudio`、`findOverlaps`、`missingSpeakerClips`,測試 `recordAudio.test.mjs`)。腳本有 `voice.speakers` 但 `.voice.json` 缺任何台詞的音檔時,錄影直接報錯中止(先 `npm run voice`);音軌有重疊會警告;沒有 `speakers` 的腳本行為不變。`--whole`:旁白照舊整段錄,角色台詞各自單獨錄(不進整段、不影響旁白的雜湊與已錄好的音檔,和 `voice.solo` 一樣);`--batch` 逐句送出所以支援角色台詞,但不能和 `--whole` 一起用(會報錯)。`check-script-interface.mjs` 檢查 speakers 的演員在 cast、demo 台詞有說話的人、台詞不和旁白同文字。用在 `資料庫的 book/bobo-bath.json`。

- **產生**：`npm run voice -- l0/0.0-tools.json`（在 `web/` 執行，`--all` 全部、`--max-sec 20` 只產生開頭、`--limit 10` 只產生前 10 段、`--sample "一句" --voices A,B` 試聽、`--profile kids|news|showcase|campus` 用該語氣試聽；腳本寫 `"voice": { "profile": … }` 套用，kids/ 底下預設兒童版；`--whole` 整段一次錄再切句，腳本 `voice.solo` 列出的句子各自單獨錄）。每段 `narration` 送 Gemini TTS（`gemini-3.8-flash-tts`，聲音 Sulafat），轉成 48 kbps MP3 上傳到 GCS `gs://shuttle-voice/<腳本資料夾>/<雜湊>.mp3`（公開讀取、永久快取）。金鑰放 `web/.env.local` 的 `GEMINI_API_KEY`，只在本機用。
- **批次模式**（一次補齊整門課，不急著聽）：`npm run voice -- --batch web/1.1.json web/1.2.json`（或 `--all --batch`）把缺的旁白整包送 Gemini Batch API（約一半價格，24 小時內完成，通常快很多），送出的批次記在 `web/recordings/voice-batch.json`（不進版控）；之後跑 `npm run voice -- --collect` 查狀態，完成就下載、轉 MP3、上傳並寫進各腳本的 `.voice.json`，和一般模式產生的一樣。同一個音檔（例如共用的老師招呼語）只送一次；一次只能有一批在跑；加 `--dry-run` 只列出要送的段落與第一筆請求，不呼叫 API。批次只支援 generateContent，請求的寫法和一般模式（Interactions API）不同，第一次正式送出時要確認回來的聲音和語氣一樣。
- **清單**：腳本旁的 `<名稱>.voice.json`（存在資料庫，和腳本一起）記錄「旁白文字 → { file, ms }」與模型、聲音、語氣。雜湊由模型、聲音、語氣、文字決定；旁白改了一個字就對不到舊音檔，那段會退回只有字幕，直到重新產生。GCS 上的舊檔不自動刪除（正式站部署前仍可能用到）。
- **播放**：課程頁讀腳本與清單；舞台用語音實際長度排時間（`load(script, { voice })`），`narrations` 給出每段開始時間；外殼的 `clips` 依時間軸播放對應音檔（兩個 `<audio>` 輪流，先載入下一段；按播放的當下取得播放權限）。音檔可先抓成 Blob 放在記憶體（往後 3 段，其餘釋放；抓不到就直接用網址；GCS bucket 設好 CORS 後以 `VITE_VOICE_BLOB=1` 開啟，預設關閉），播放中以音檔的 `currentTime` 為主時鐘（`narration.clock()`，不讓時間軸倒退）：音檔卡住時時間軸與字幕一起停，不再做偏差校正的強制 seek；旁白之間的空檔仍由外殼累加。字幕在語音長度內依字數分配。讀不到清單時只顯示字幕。
- **章節音軌**（手機上每句換一次音檔容易斷續，所以把連續的旁白合成一個音檔）：`npm run mix -- l0/0.0-tools.json`（`--all` 全部；加 `--publish` 才上傳）。`scripts/mix.mjs` 起一個 vite、用 Playwright 在 Chrome 裡跑舞台排時間，取得每段旁白的開始時間與練習點，以練習點切章節，每章用 ffmpeg 依時間把旁白接起來、中間補靜音（48 kbps 單聲道 mp3），預設只產生在 `web/recordings/mix/`；`--publish` 上傳到 `gs://shuttle-voice/mix/<腳本>/<章節>-<雜湊>.mp3`，並寫出 `<名稱>.mix.json` 記錄每章的檔案（先寫在 `web/recordings/live/<主機>/`，加 `--push` 才上傳到伺服器讓播放器使用，見第 2.0 節），以及每句旁白在章節檔裡的位置、當時用的語音檔。**旁白或腳本改了要重新執行**；沒重新執行時播放器發現文字、語音檔或間隔對不上，就自動退回逐句播放，不會錯位。
- **旁白計畫**（`src/live/mixPlan.ts`，純函式）：`narrationClips(narrations, voice, mix)` 把目前時間軸的每句旁白對到章節音軌：時間軸上連續（間隔和章節音軌裡相同）的旁白併成一段範圍（一個 `Clip`，`from` 是音檔裡的起點），對不到的有語音者逐句播放，沒語音的（例如互動分支新寫的旁白）不播、只有字幕。互動課程學員回答後舞台重排時間軸，回到主線的旁白彼此間隔不變，仍是章節音軌裡連續的一段，從該句的位置 seek 一次就接得上；第 0、0.1 課各回答組合都已驗證沒有任何一句需要退回逐句播放。
- **費用**：見 omixor 文件庫的「旁白語音的費用評估」（DOC-26）。

### 待決定

- **旁白來源**：目前用 Gemini TTS 產生（見「旁白語音」一節）；是否改成真人錄音，聽過整課後再決定。
- **輸出 mp4**：已有 `web/scripts/record-live.mjs`（`npm run record:live -- tech-news/0.promo-intro.json [--from 毫秒] [--to 毫秒]`）。它開 `/record?script=…&record=1`（只顯示 1920×1080 的舞台），以 30 fps 逐格呼叫 `window.__promo.renderAt(ms)` 截圖，用 ffmpeg 合成 1080p mp4；腳本有旁白語音（`*.voice.json`）時依各段旁白的開始時間混成音軌，另輸出 `.srt` 字幕，檔案在 `web/recordings/promo/`。腳本放在 `資料庫的 tech-news/`（科技新知課程），網頁播放在 `/record`（程式在 `web/src/record/`，無基地外殼，只有管理員能開）；宣傳片專用演員在 `web/src/record/actors/`（只登記給 `/record` 這一頁，不進公開 bundle）。舊的 v1 分鏡錄影（`studio/recorder/`、`npm run record`）已移除。

## 直式舞台(原型)

目的:看 9:16 的直式舞台能不能成立,並找出各演員在直式槽裡的問題,作為下一階段「演員依舞台換樣態」的依據。

**做法(時間軸不變、空間可變)**:同一支腳本、旁白、章節音軌都不變;方向是播放時的參數,不寫在腳本裡。

- 畫布:橫式 1920×1080(預設,行為與原本逐像素相同)、直式 1080×1920。`createStage(root, { aspect: 'portrait' })` 或 `stage.load(script, { aspect })`;外殼 `mountShell(box, { aspect: 'portrait', … })`(外框 9:16,縮放用同一組寬高;可搭配 `layout: "capsule"`,互動課程頁就是這樣用)。尺寸與位置換算在 `place.ts`(`stageSize`、`PLACES`、`placeOf`,有單元測試)。
- `place`(與 `move.to`)可以寫成 `{ "landscape": <原本的寫法>, "portrait": <原本的寫法> }`;沒有指定方向的值兩種方向共用,只寫一個方向時另一個方向沿用它。語意名稱在直式自動換算:window = 留邊的滿版(1000×1560)、full = 滿版、left = 上半部、right = 下半部、center = 垂直置中;百分比相對於該方向的畫布。
- 字卡、說明框、圈選、滑鼠:`.live-stage.portrait`(stage.css)調整基準字級 `--u`(24px)、字卡寬度與字級、說明框最大寬度;橫式不受影響。字幕在直式可折行(shell.css 的 `.vp-portrait`)。
- 鏡頭(camera.ts):演算法不變,只把「目標下緣的安全線」依舞台寬高決定(`safeBottomOf`:橫式 68%、直式 84%);其餘(倍率上限、不露出空白)本來就用舞台實際寬高。
- 手機直拿的互動課程頁(`InteractiveScenePage`,`phonePortrait`):上方是 4:5 的播放窗,直式畫布用 CSS 壓成 1080×1350(演員位置是畫布高度的百分比,跟著等比壓矮;字與元件大小不變),外殼照舞台實際大小縮放;最下面是固定的工具列(播放、靜音、提示詞、上一課、下一課)。按全螢幕換成橫式舞台,縮小或把手機轉回直的就回到直式。
- 手機直拿(視窗寬度 ≤600px 且直拿,`site/useAutoAspect.ts`)時,互動課程頁、首頁的嵌入播放器與一般課程頁的 `LivePlayer` 都自動用直式;網址的 `?aspect=portrait|landscape` 優先,「橫/直」切換鈕在手機上選橫式會寫成 `?aspect=landscape`。兒童課的 `KidsPlayer` 也一樣(舞台尺寸依方向,轉向時重建、主腳本從原本的時間接著;子腳本會收起來)。兒童課腳本的直式位置避開上方指引與下方大按鈕(`{ x: 40, y: 260, w: 1000, h: 1260 }`);`kid-web` 在直的外框裡加寬、分開時改成上下排,`kid-tree` 用容器查詢改成網頁在上、樹在下。
- 直式互動課程頁:`/courses/software/1-1?aspect=portrait`(第 0、1、2 課同理,`?aspect=` 由 `studio/interactive/portrait.ts` 解析)。互動點的提問與選項浮在控制列上方,回答後收起。序章的 `0.intro.json` 改用調度(見「調度」一節);第 0、1、2 課還沒補,直式下沿用橫式位置,版面不佳。
- 看直式:`/record?script=tech-news/portrait-demo.json&aspect=portrait`;`script` 可以是資料庫裡任何腳本的路徑(例如 `l0/0.2-site.json`;腳本不在 repo 裡,見第 2.0 節);`&record=1` 輸出舞台、`npm run record:live -- tech-news/portrait-demo.json --aspect portrait` 輸出 1080×1920 的 mp4。

**逐演員觀察**(各演員原樣放進直式槽,槽尺寸 1000×1400、1000×700、500×700;演員程式這次沒有改):

| 演員 | 看到的問題 | 建議的直式樣態 |
| --- | --- | --- |
| person | 人物固定畫在槽左上角、尺寸很小,槽再大也只是旁邊多一大片空白;對話泡泡在 500 寬槽內折成兩行還擠著人物 | 依槽放大(半身像撐滿槽寬),泡泡改放人物下方或上方;槽很窄時泡泡在頭像下方 |
| chat | 1000×1400 時訊息全擠在底部、上方一大片空;字級小(手機畫面被拉成平板比例,像寬螢幕);500×700 剛好像手機,表現最好 | 直式槽固定成手機比例(置中、寬度受限),或字級依槽寬放大;訊息區比例跟著槽高 |
| claude-desktop | 為桌面橫向設計:側欄占去約 1/5 寬,對話區變窄、文字再折行;全部是小字(1000 寬下約 8 到 9px 等效),手機上不可讀;1400 高時中間大片空白,輸入框貼底、離內容很遠;500 寬時側欄只剩縮寫 | 直式隱藏側欄、字級放大約 1.6 倍、輸入框與內容靠近;或只演 composer + log 的精簡版 |
| browser | 網頁寬度固定(tablet 768 / desktop 1280)再縮放進槽:寬槽下字清楚、卻整頁高度長得塞不滿(0.17.2 起 desktop 在比 1280×800 瘦長的槽裡高度跟著拉長填滿;之後一律寬 1280 填滿槽寬、高度跟著槽的比例,比它扁寬的槽高度變矮,左右不留白);500×700 時被縮到約 0.6,字很小;網址列 500 寬被截斷 | 直式預設用 phone 寬度(390)並撐滿槽高,網址列簡化成只有網域;上下堆疊時內容區 phone 化 |
| editor | 程式碼字級小且行很少,1400 高時下半部全空;500 寬時右側程式碼被切掉(沒有折行,也沒有橫向捲動)、檔案清單占掉約 1/5 寬 | 直式隱藏檔案清單、字級放大、長行折行;槽高很大時行距加大或只顯示最近 N 行 |
| finder | 列表視窗寬度鋪滿,但每列只有一個小圖示和短檔名,內容只占頂端幾列,其餘白色空白;字小 | 直式改圖示格狀(icon view)或放大列高與字級;高度依內容自動縮短(h 不寫) |
| notes | 便條位置是固定的(em 為單位、左右交錯、往下排),桌面超大時便條集中在上方、下面大片空;1000 寬時便條只占中間;文字在 500 寬時折行 | 便條散布依槽尺寸縮放、置中排列,桌面尺寸跟內容走 |
| macbook | 依 1240:1120 等比例縮放,置中、不會被切掉,但橫向的筆電在直式槽上下留白很多(1000×1400 時上下各約 400px 空);500 寬時很小 | 直式可 `tilt`(俯視角大)或直接用 `screen` 推近,或加直立擺放(螢幕為主、鍵盤在下半部);槽高不要設太大 |

沒有任何演員完全不能用(都沒有崩壞或消失),主要問題是「版面是橫式的比例,直式槽下留白多、字相對太小」與「窄槽(500)被切掉或折行」。字小的問題與基準字級 `--u` 無關(演員多用自己的 px 字級),要在演員內依槽寬換算。

**橫式與直式的差別提醒**:語意名稱 `right`(橫式 h 依內容)在直式換成固定高度的下半部,依內容高度的演員(finder、person)在 `right` 直式下不再是內容高。

## 老師開場

每支課程影片開頭由老師 Lena(`person` 演員,`look: "teacher"`)簡短打招呼,再說這一課要做什麼。腳本頂層寫:

```json
"teacher": { "say": "今天做一張訂購單", "line": "今天要來幫小森烘焙的網站，加上一張訂購單。" }
```

`say` 是對話泡泡,`line` 是旁白。載入腳本時(`scripts.ts` 的 `loadScript`,`teacher.ts` 的 `withTeacher`)展開成:老師登場 → 共用的招呼「嗨，我是 Lena。」(一對一的口吻,不說「大家好」)→ `line` → 退場,放在所有步驟前面;演員表不能再用 `teacher` 這個代號。老師的名字、造型、位置與招呼語都在 `teacher.json`,`scripts/voice.mjs`、`scripts/mix.mjs` 讀同一份;共用的招呼語在同一個資料夾只產生一次音檔,其他腳本直接沿用。演員表裡多了一位 person,原本沒寫 `on` 的 `say`(例如 Claude 的回覆)要加 `"on"`。

## 課前封面

腳本頂層選填 `cover`:學員進入單課、按下播放前看到的一張畫面,整塊可按,按下去拿掉封面並開始播放(播放在按下的當下呼叫,手機才有聲音);腳本與時間軸載好之前顯示「載入中」、不能按。沒有 `cover` 的腳本行為完全不變。

```json
"cover": { "art": "kids-tree", "label": "第 0.2 課", "title": "網頁是一棵樹", "subtitle": "一句話說明", "play": "開始" }
```

`art` 必填,是內建插圖代號(`cover/CoverArt.tsx` 的 `COVER_ART`,只用圖形不放字;目前只有 `kids-tree`);`label`(課號標籤)、`title`(沒寫用課名)、`subtitle`、`play`(按鈕文字,沒寫用播放器的「播放」)選填。新增插圖要同步 `cover.ts` 的 `COVER_ART_NAMES` 與 server 檢查器 `rule_structure.go` 的 `coverArts`。

目前只有兒童課播放器(`kids/KidsPlayer.tsx` 的全頁浮動版 `layout="page" floating`)接了封面,其他播放器(`LivePlayer`、`InteractiveScenePage`)會忽略 `cover`。只在「還在開頭」時蓋:會員有續播進度(播放位置 ≥ 1 秒)、或已經開始播過,就不再蓋封面;按過一次後同一次造訪不再出現(含暫停、拖回開頭)。邏輯在 `cover.ts`(`parseCover`、`coverShouldShow`,有單元測試)。腳本檢查器規則 `cover-valid`(structure)檢查格式。

## 場景走位(章節格式)

和下一節腳本頂層的 `blocking`(同一塊地方前後景輪換)是兩回事。這裡寫在章節格式的**場景**上,說明這個場景誰上場、誰當主畫面、誰在前、誰不在場;只寫變更,沒寫沿用前一場景:

```json
{ "id": "why", "blocking": { "base": "desk", "off": ["web"] }, "content": [ … ] }
{ "id": "see", "blocking": { "base": "web" }, "content": [ … ] }
```

- `base` 主畫面(換主畫面時原本的自動不在場,除非也寫在 `in`);一開始是 `player.stage.focus`
- `front` 在前(`null` 取消);`in` 上場;`off` 不在場
- `state` 演員起始狀態 `{演員: 動作或清單}`,只在寫的那裡做一次
- 場景中途移動:在 `lines` 裡插一行 `{ "blocking": { … }, "at": 3000 }`(`at`/`with` 同其他行)

載入時展開成 layout 步驟(`place` 帶 `hold`:學員接手操作時照舊),寫進場景第一個項目與進場動作,所以跳場景、拖進度、重播、試玩進場狀態一致。`layout` 只在乾淨舞台(`.fs-root`)生效。

## 調度(試做)

目的:直式舞台放不下兩位演員並排,改成共用同一塊位置、輪流到前景(電影的「場面調度 / blocking」)。程式在 `blocking.ts`(純函式,有單元測試),舞台在 `stage.ts` 套用;試做腳本 `資料庫的 demo/blocking-demo.json`,可在 `/record?script=demo/blocking-demo.json&aspect=portrait` 播放。

- 腳本頂層 `"blocking": { "cast": ["claude", "browser"], "shot": "depth", "auto": true }`:`cast` 是參與調度的演員(一開始由前到後),通常放在同一個 `place`。
- 構圖 `shot`:`depth` 縱深構圖(staging in depth:前景完整;後景縮小、變暗、失焦,直式從上緣、橫式從左側露出一截)、`pip` 子母畫面(picture-in-picture,後景縮成角落的小畫面疊在前景上)、`single` 單人鏡頭(只看得到前景)。
- `auto`(預設 true):演員動作與 `show` 的那位自動換到前景,順序像視窗一樣「最近用過的在前」。步驟可加 `"foreground": "代號"`(手動指定)、`"shot"`(換構圖)、`"transition": "cut"`(切;預設 `rack` 轉焦,約 0.9 秒)。
- 輪替和鏡頭一樣在動作開始前完成(演員動作預留 `BLOCK_MS`,與鏡頭的預留取大的、同時進行);舞台自己的動作(章節卡、`wait`)不預留。
- 用詞依電影與轉播的說法:調度 blocking、演員表 cast、構圖 shot、前景 foreground、轉焦 rack、切 cut、預捲 preroll;舞台每個時間點的站位叫 mark(`markOf`、`blockingAt`),排好時間的提示點叫 cue(`BlockCue`,和鏡頭的 `CameraCue` 對應)。
- 調度只改演員外框的 `transform`(以左上角為原點的位移與縮放)、`filter`(亮度、失焦、陰影)、`z-index` 與透明度,演員程式不用改、內容等比例縮小而不重排。鏡頭、圈選、虛擬滑鼠量位置時(`rectOf`)會把外框的位移與縮放換算進去。
- 兩種方向可以分開寫 `"blocking": { "portrait": { … } }`,沒寫的方向不調度。課程腳本兩種方向都用調度,參與調度的演員都放在 `window`:`l0/0.intro.json`、`l0/0.0-tools.json`(claude、finder)、`l0/0.1-project.json`(claude、finder)、`l0/0.2-site.json`(claude、browser)、`web/0.2.json`(editor、web)。原本橫式的左右並排與 `move` 都拿掉了。只有一位演員的課(`web/0.1.json`、兒童課)不需要調度。
- 退場的演員排到最後,前後順序只算看得到的演員,所以一份 `cast` 可以放好幾段場景的演員(序章五段場景共用一份)。加了調度的腳本,時間軸會因為輪替預留的時間變長一點(旁白與字幕跟著排)。
- 已知問題:`pip` 的小畫面固定在右下角,會蓋住前景的右下角(claude-desktop 的送出鈕、瀏覽器的內容);小畫面裡的字太小看不清,只是讓學員知道它還在。三位以上演員只做了簡單的往後疊。


## 畫面快速檢查(canvas MCP)

給 Claude 用的「畫 → 看」迴圈:`web/scripts/canvas-mcp.mjs` 是一個 MCP 伺服器(stdio,沒有 SDK 依賴),常駐一個無頭 Chromium(本機用系統的 Chrome,同 `record-live.mjs`),回傳 PNG 與量測數字。repo 根目錄的 `.mcp.json` 已登記為 `evoleap-canvas`,在 repo 裡開 Claude Code 會自動詢問是否啟用;手動加:`claude mcp add evoleap-canvas -- node web/scripts/canvas-mcp.mjs`(或 `npm run canvas:mcp` 單獨跑)。

**逾時與自動重設**(`scripts/canvas/queue.mjs`):所有工具共用同一個瀏覽器頁面,所以呼叫是一次跑一個;每個呼叫開始跑之後超過 120 秒(環境變數 `CANVAS_TIMEOUT_MS` 可改,單位毫秒;舞台聯絡表格數多時可以調大)就中止,回傳「逾時」錯誤,同時重設瀏覽器(先正常關閉,關不掉就對自己的子程序送終止訊號),下一個呼叫用全新的瀏覽器,不會再因為前一個呼叫卡住而永遠排隊。排隊等待的時間不算進逾時。啟動瀏覽器最多等 30 秒。已經在跑、還是舊程式的 MCP 行程要重新連線(在 Claude 的 `/mcp` 重連 evoleap-canvas)才會套用。

| 工具 | 用途 |
|---|---|
| `art_render` | 靜態圖(SVG,或 HTML + CSS + 內嵌 SVG)→ PNG。`overlays`:`grid`、`rulers`、`layers`(每個有 id 的元素外框與名稱,拆骨架用)、`bbox`、`pivots`(`data-pivot`)、`canvas`;`crop`、`scale`、`background`(試過 resvg 當不開瀏覽器的快速路徑,比 Chrome 慢、粗體字型畫不對、不能疊加線,沒有保留) |
| `art_zoom` | 放大一塊(`x,y,w,h`,或直接給 `id`),向量放大看髮絲、反光、邊緣 |
| `art_compare` | 左舊右新並排 + 差異熱圖,回報變動範圍;預設和上一版比(每次 render 都自動存版本),也可給版本號或另一個檔 |
| `art_inspect` | 文字:id 元素樹與 bbox、顏色清單、路徑與節點數、漸層/濾鏡、文字位置、超出畫布、找不到的 `url(#id)`、重複 id |
| `art_history` | 版本紀錄 |
| `canvas_sheet` / `canvas_frame` / `canvas_inspect` / `canvas_scripts` | 舞台腳本:多格縮圖(預設每一步演完的那一格)、單格(可 crop)、量測 JSON(演員外框、目標、文字、重疊與安全區警告)、腳本與演員清單 |
| `canvas_reload` | 重開瀏覽器 |

- 靜態圖放 `web/art/<名稱>/*.svg|html`(只在本機用,沒有任何程式 import,不會進網站)。路徑可以是絕對路徑、相對 repo、相對 `web/` 或 `web/art/`。中文字型用系統的 Noto Sans TC / 微軟正黑體。
- `canvas_*` 需要 Vite dev server(`npm run dev`,預設 `http://localhost:5190`,`CANVAS_URL` 可改)。渲染頁是 `src/studio/canvas/host.html`(只有 dev server 有,不在 build 入口;研發基地的權限檢查照樣適用,工具帶本機 token 通過)。腳本由工具從線上 API 取得（第 2.0 節；參數 `api`、`dir`，或環境變數 `EVOLEAP_API`、`EVOLEAP_SCRIPT_DIR`）後傳進頁面，同樣展開老師開場、套用 `.voice.json` 的旁白長度；每次呼叫都重新讀取。瀏覽器也能直接看（向這個 dev server 的後端取）:`/src/studio/canvas/host.html?script=tech-news/kids-free-reel-short.json&aspect=portrait&t=6000&overlays=bounds,safe`。
- 安全區:直式是 FB Reels(`src/record/actors/kid-reel/layout.ts` 的 `SAFE`),橫式是四邊各 5%。
- 輸出(版本紀錄、拼圖、放大圖)在 `CANVAS_OUT`,預設 `web/node_modules/.cache/canvas/`。
- 速度(本機實測):瀏覽器冷啟動約 0.5–1 秒;之後 SVG 全圖 1600×1000 約 150 ms、放大 60–130 ms、inspect 10–40 ms、compare 約 0.5 秒;舞台單格(1080×1920)約 0.3 秒、36 格縮圖約 3.5 秒。

## 瀏覽器的標準呈現

新課要給學員看網頁時,`browser` 演員一律寫 `"look": "card"`、`place: "window"`,呈現規則在演員裡,腳本不用分手機和桌機:

- 別的演員畫面裡要有瀏覽器視窗時,掛 browser 演員的外框模式(`openBrowserShell`,`actors/browser/INTERFACE.md` 3C),不要自己畫紅黃綠和網址列。
- 一律畫成瀏覽器視窗,網頁照視窗的實際寬度排版;**窄畫面不再自動變手機**。要手機外觀(機身、動態島、狀態列、Home 指示條)用 `phone-frame` 演員包覆 browser(`props: { actor: "browser", props: {…} }`,動作寫成 `{ "inner": … }`)。
- 網頁要自己做 RWD(`@media` 的寬度條件);學員可以直接捲動、點擊(下面的自由操作)。
- 沒寫 `look` 的是舊的呈現(整個舞台縮放),只留給既有課程。
- 同一種網頁大小呈現(字維持 16px、頂端讓開標題列,`live/webSize.ts`)的還有 `fc1-terminal`、`chat`(畫成手機)、`net-trip`(瀏覽器、DNS、伺服器由上到下);指到它們的說明框字級也跟著放大。

整課都是 live(演員表每一位都寫 `look: "card"`)時,互動課頁沒有中央大播放鍵:播放、暫停用控制列;還沒開始播時下方是「開始播放」膠囊,學員操作過是「恢復播放」;還有選擇題時,略過也是這顆「恢復播放」(接著演腳本 `skip` 的內容),不另外放文字連結。

## 自由操作(共通模式)

**只有操作真的會讓畫面內容產生變化時才暫停影片**;開合選單、選了本來就選著的項目不算(浮層疊在講解畫面上,影片照播)。 可以直接操作的畫面一律用 `live/liveSurface.ts`:`markLive(元素)` 標記;元件知道這一下會改畫面時呼叫 `takeOver(元素)`(回傳 false 就不要改);像一般網頁、不知道哪裡有作用的畫面用 `watchSurface(元素, 內容)`(捲動、輸入、點了內容有變才接手)。不要自己在 `pointerdown` 暫停。

整課都是 `look: "card"` 的舞台在有自由操作的播放器上**不蓋手勢層**:點哪裡就是哪裡,點到空白處由 `freePress.ts` 轉給播放器(叫出控制列)。

影片舞台上的互動畫面隨時可以點,播放中也一樣,不用寫互動點:操作讓畫面有變化時暫停影片,演員從畫面目前的狀態演學員的操作;下方出現「恢復播放」膠囊,按它(或播放、拖時間軸)回到講解的畫面,學員的操作不寫進時間軸。

- 適用的演員:實例有 `press`(學員點了標著 `data-t` 的元素,依目前狀態回傳要演的步驟),而且演員宣告 `selfPress`、演員表寫 `"free": true`,或用網頁大小呈現(`props.look: "card"`)。
- 新演員要支援:身上可以點的元素標 `data-t`、實作 `press`。例如 `net-trip`(`look: "card"`,送出鈕)；`fc2-git`、`devtools` 等練習面板與演員表標 `selfPress` 的演員(2A.1 演員表)都是這一類。
- 真網頁:`look: "card"` 的 `browser` 是照螢幕寬度排版(RWD)的網頁,元素標 `data-live`,學員直接捲動、點擊,不用 `press`;操作中(`data-held`)時間軸不蓋掉畫面,放開後網頁重新載入。
- 網頁裡只放真實網頁會出現的東西:步驟進度、教學說明寫成 `data-bw-outside="above"`／`"below"`(演員畫在瀏覽器框外),不在網頁裡畫網址列或視窗框;網址要跟著換畫面時,頁面放 `data-bw-url` 由 script.js 改。
- 播放器接法:`studio/interactive/freePress.ts`(`useFreePress`／`attachFreePress`)與 `courses/ResumeButton.tsx`;互動課頁與 `LivePlayer` 已接,嵌入的小播放器沒有。

### Claude 畫面(claude-desktop 的 card 與可操作)

`claude-desktop` 寫 `look: "card"` 時,手機是 iOS 版 Claude 的樣子(導覽列、底部面板)、桌機是 macOS 版。再寫 `props.try.tasks`(每個任務一句提示詞和四種模式各自的步驟)就能讓學員接手:開模式選單、挑任務、送出、回答確認;整個視窗是 `data-live`,操作改到畫面內容時暫停講解(只開關選單不暫停),按播放回到腳本的畫面。講解的示範步驟要和 `flows` 一樣,接手時才接得上。程式在 `actors/claude-desktop/try.ts`。

### 切換頁籤

同一個位置輪流出場的演員(例如 Claude 和自己的終端機),在演員表各寫一個 `tab`,上方就有頁籤可以切換:

```json
"claude": { "actor": "claude-desktop", "props": { "look": "card" }, "place": "window", "tab": "Claude" },
"term": { "actor": "fc1-terminal", "props": { "look": "card" }, "place": "window", "hidden": true, "tab": "終端機" }
```

- 要兩位以上、都是 `look: "card"`、同一個 `place`。
- 播放中頁籤跟著腳本的 `show`／`hide`;學員點另一個頁籤就暫停影片看那一位目前的畫面,按播放(或「恢復播放」、拖時間軸)回到講解的畫面。

## 互動示範時間線(互動點的 `demo`)

靜態互動點寫了 `demo`,載入時這份清單併進主時間軸(`studio/interactive/demoTimeline.ts`):互動點那一步拉長成整條清單的長度,每一項的 `say` 是時間軸上的旁白與字幕。整課只有一條播放條、一個位置:播放暫停、拖曳、章節、速度、靜音、字幕、AI 頭像、進度紀錄都是播放器的,示範走完自動接後面的影片。清單的純邏輯在 `studio/interactive/demoEngine.ts`(不認得演員),任何有 `init`/`apply` 的演員、任何一課都能用。腳本還是一個檔,清單寫在互動點上。

限制(不符合在載入時報錯):互動點要寫 `"live": true` 與 `stage.focus`,而且要是靜態互動(演員當一般網頁操作)。互動點自己的 `narration` 在互動課頁面不念(開場白寫在清單第一項),其他播放器沒有展開清單,照舊念它。嵌入的小播放器不展開。

```json
"demo": [
  { "id": "then-1", "segment": "then", "section": 1, "say": "同樣做一個工作坊報名系統…", "do": { "at": 8300, "handwrite": true, "cps": 92, "pause": 600 } },
  { "id": "then-2", "say": "漏掉的地方，得用滑鼠點回去補上。", "ms": 7300 },
  { "id": "frame-1", "segment": "frame", "reset": false, "ms": 1350, "do": [{ "turn": "frame" }, { "at": 1100, "replay": 1 }] }
]
```

| 欄位 | 意思 |
|---|---|
| `id` | 必填、不重複。學員看到哪裡靠它記,改稿時沿用舊的 |
| `segment` | 從這一項起是哪個大段(第一項必寫,每個大段只寫一次);沒寫沿用前面的。演員的切換鈕目標 `tab:<segment>` 對應它 |
| `reset` | 只能和 `segment` 一起寫。預設在這一項把演員狀態重新開始;`false` 接著前面的狀態(例如要演從上一段換過來的過場) |
| `section` | 從這一項起是哪一階段(整數或清單);換大段時清掉。目標 `stage:<n>` 對應它 |
| `say` | 這一項念的一句。一律出字幕;`voice.json` 有一模一樣的句子就播語音,沒有就依字數佔時間。第一項通常是開場白(和 checkpoint 的 `narration` 同一句) |
| `ms` | 這一項至少多長。實際長度取 `ms`、旁白、最晚的 `do.at` 裡最長的 |
| `do` | 觸發的動作(一個或清單),寫法同腳本步驟;`at` 是這一項開始後的毫秒,動作的 `ms` 決定演多久(不寫用演員預設) |

- 畫面只由目前位置決定:從最近一個重新開始的地方,把到這一刻為止的動作套上去。拖曳到任何地方都直接算出來。
- 下一個動作到點時,上一個還沒演完就直接跳到結果。
- 點別的大段:影片暫停,那一段的動作用演員自己的速度接連演一遍(不照旁白長短,不出字幕);影片所在的大段標紅點與「播放中」。看別段時點它的階段,從那一階段看起。這只是另一個檢視位置。
- 點回影片所在的大段、按播放或拖播放條就回到主線。點主線大段裡的別的階段,時間軸跳過去。
- 互動點的按鈕(「繼續看」)是跳過示範:跳到清單結尾接著播。選項沒有 `steps` 時不記回答,往回拖就再看到示範。
- 有 `demo` 時,學員在演員身上的其他點擊(切換鈕、階段、互動點選項以外)不演也不記。
- 看到哪裡就是播放器的進度(`progress`),示範不另外記。
- `then-now`「以前」第一階段(手寫程式)的 `do` 可以寫 `cps`(打字速度,每秒幾字,預設 92)與 `pause`(段落打完停幾毫秒,預設 600),長度照這兩個值算。
- 寫錯(欄位、動作或順序不對)在載入時報錯,指出項目的 id。

**帶著做的互動點**(有 `demo` 的 `live` 互動點的示範時間線都是這樣,不用寫 `"keep"`,腳本寫了也沒有作用;示範項目寫了 `cue` 的是舊的「帶著做」模式(見「兩種模式」),沒寫 `cue`、cast 有 `ai-assistant` 的是新互動模式(見下面「播放狀態機」與「場景(scene)」)。2026-12-19 統計,已發布腳本裡仍寫 `cue` 的有 vibe-coding/4.2、launch/1.2、launch/2.3、l0/0.intro、full-course/27.4-ai;`gitPractice/GuideLayer.tsx`):整段都在同一個演員上上課(env-tabs、ai-assistant、then-now 例外:畫面只看播放位置,往回拖、重播、跳章節會跟著回去,走一般示範時間線;判斷在 `StaticActor.tsx` 的 `guided`),畫面上不另外放說明卡片,要看的字放在旁白或演員上(例如 fc2-git 的「AI 助手」分頁)。`do` 的動作接在目前狀態上(學員做過、做不到的就跳過,不重置),接著後端練習場時送到後端;`term`、`pane`、`chat` 跟著播放位置走(往回拖會重演)。播到結尾也留在演員上;互動點後面還有步驟(測驗、總結卡)時,示範走完也不回影片舞台:停頓卡(「換你試試」)、總結、播完都留在示範做完的演員畫面上;後面的測驗換成它自己的靜態演員(env-tabs 會從示範做完的樣子開始),時間軸上同一位演員後續的動作接著在畫面上演。清單項目另外可以寫 `mark`(框起演員的目標)、`try`(`{ "task": "…", "until": "ignored-one" | "ignored-all" | "committed" }`:段尾暫停,做到了自動接著播,或按播放繼續;`task` 不顯示在畫面上,要做什麼寫在旁白)。舊的 `panel` 欄位載得進來但不顯示。每個 `segment` 也是播放條的一個章節。互動展示區間、章節與各段的起始舞台,都用互動點的 `scenes`(場景)寫,見下面「場景(scene)」小節;舊的展示項目 `interact: start|end` 標記已移除(不相容保留,載入會報「不認得的欄位」,課程已遷移到場景)。

播放狀態機(`studio/interactive/playMode.ts`,純函式 `reduce(state, event, ctx)`,測試 `playMode.test.ts`):模式 `mode`(自動播放/互動模式,學員選的,記在 localStorage `evoleap:play-mode`,預設互動)與階段 `phase`(`auto` 照腳本播、`waiting` 等下一個區間開頭、`interacting` 在區間裡:舞台凍結在區間開頭,**進入時語音不停**、旁白播到區間結尾才暫停,互動中不顯示進度條;互動模式是最高層,`mode` 不是 `interact` 時任何事件都不會進入互動,互動中所有互動(演員、自由操作、AI 面板)都不能暫停旁白)分開;播放/暫停只控制旁白,不改模式也不離開互動。互動控制器(桌機升起的膠囊、手機放進底下播放工具列,同一份元件)是「播放/暫停(段尾與播完換重播;重播場景回到場景開頭重播)｜下一段(直接播放並進入相接的下一場景)｜離開互動(切回自動播放)」。其他子系統只讀播放器上的 `data-phase`。容差(進入、停止、判定拉進度)在 `DEFAULT_TUNING`,可由 ctx 覆蓋;區間只來自腳本的場景(`scenes` 裡 `interact: true`)或 `segment`,沒有針對個別課的特例。

#### 場景(scene)

**場景是影片分段與互動的共通機制;`segment` 是相容用的舊章節欄位**(沒寫 `scenes` 的課行為不變)。寫在有 `demo` 的互動點上(和 `demo` 同一層),範圍用 demo 項目 id 指定,是最小版的「場景腳本 v2」(第 4 節 `scenes`)。

```json
"demo": [ { "id": "k1", … }, { "id": "k2", … }, { "id": "k3", … } ],
"scenes": [
  { "id": "intro", "title": "技能是什麼", "from": "k1", "to": "k1", "initial": [ { "aiClose": true }, { "asksOn": [] } ] },
  { "id": "list", "title": "列出技能", "from": "k2", "to": "k3", "interact": true,
    "initial": [ { "aiOpen": false } ] }
]
```

| 欄位 | 說明 |
|---|---|
| `id` | 場景代號(同一個互動點內不重複) |
| `title` | 章節名稱;寫了才會出現在播放條與章節提示 |
| `from` / `to` | demo 項目 id;範圍是 `from` 項目開頭到 `to` 項目結尾(含),`from` 不能在 `to` 後面 |
| `interact` | `true`:互動模式的互動區間(播到開頭停下進入互動,互動中旁白播到結尾停);沒寫或 `false`:只是分段,永遠不停 |
| `initial` | **場景開場**(每個場景都該寫,不管有沒有互動):進入場景那一刻舞台該有的狀態,動作(或動作清單,格式同 demo 的 `do`,`at` 不用寫);蓋在時間軸算出來的狀態上。不寫會警告並退回時間軸的狀態;寫 `[]` 表示「確認開場不用額外動作」,不警告 |
| `trigger` | **觸發互動的按鈕**(`interact: true` 的場景該寫):CSS 選擇器,或選擇器清單(任一個被點到就算)。進入互動時語音本來就不停(旁白一路播到場景結尾),`trigger` 只在學員先暫停、或旁白已播完時才有作用:點到它才會讓旁白接著播;點其他互動按鈕照常做它自己的事(開 AI、選提示詞、改檔案…),不影響音訊與旁白。進入互動時的提示圈也優先圈它(它還沒出現,例如 AI 面板沒打開,就先圈一般的互動目標,一步步引到它)。寫 `[]` 表示「這個場景沒有按鈕會觸發旁白」(只能靠膠囊的播放鍵與下一段鍵)。沒寫:相容舊課,任何互動按鈕都會讓旁白接著播,載入時 `check-script-interface` 報「警告/scene-no-trigger」 |
| `entry` | **進場啟動流程**(`interact: true` 的場景該寫,取代 `initial` + 靠 `trigger` 猜目標):`{ "flow": […], "target": "as:ask:changes" }`。`flow` = 進場時依序套用的動作,語彙同 `initial`(任何演員動作、`layout`、`spotlight`,另有舞台層的 `show` / `focus`);**寫絕對狀態**,每次進場(播放走進、拖進度、重播、下一段、返回)都重跑,不假設前場景留下什麼。`target` = 提示呼吸停在哪:`"<演員代號>:<目標名>"`(演員的 `target()`,例如 `as:ask:<提示詞代號>`,ai-assistant 見其 INTERFACE.md `attendTargets`)、`"css:<選擇器>"`,或這些的陣列(全部到齊才算)。沒寫 `trigger` 時預設由 `target` 換算(`css:`、`<演員>:ask:<id>`);換算不出來就維持「任何互動按鈕都算」。`flow` 沒寫就用 `initial` |

規則:
- 場景之間不能重疊,範圍不能指到不存在的項目(載入與 `check-script-interface` 都會報錯)。
- 章節:有 `scenes` 時播放條章節與章節提示以場景(有 `title` 的)為準;沒有 `scenes` 退回 `segment`。
- 區間:有 `scenes` 時只有 `interact: true` 的場景是互動區間;沒寫 `scenes` 退回用 `segment` 當區間。
- 開場(`initial`)是場景本身的屬性,**每個場景都要定義**:載入時 `console.warn`、`check-script-interface` 報「警告/scene-no-initial」(不是錯誤,舊課相容);管理控制條(`?scenes=1` 或草稿預覽)沒寫開場的場景標橘色 ○,寫了的標 ◆。
- 怎麼寫開場:寫出「這個場景需要的狀態」(開哪個檔、AI 視窗開或關、提示詞選單、工具視窗),**不要假設前面的場景留下什麼**。目前語意是「蓋在時間軸狀態上」(不重設演員),所以要把會被前面場景影響的項目明寫(例如 `aiClose`、`toolClose`、`asksOn`)。
- 觸發按鈕(`trigger`):點擊路徑(含 shadow root 裡的元素,用 `event.composedPath()`)上任一元素符合選擇器就算;選擇器要的是穩定的屬性,浮動 AI 常用 `.af-fab`(「交給 AI」鈕)、`.af-chip`(建議提示詞)、`[data-t="af:ask:<id>"]`(特定一個提示詞)。選擇器不合法、非字串、空字串,載入時報錯。實作:`playMode.ts` 的 `activeArea`、`isTrigger`,提示圈在 `attend.ts` 的 `update(on, only)`。
- 先後:開場先套,場景內項目的動作(含 `at: 0`)接在後面;兩邊寫了同一件事無妨(後面的覆蓋前面的)。
- 起始舞台:`initial` 在三種情況一致套用:播放走進場景、拖進度落在場景中間(先套 `initial`,再接場景內已做的動作)、進入互動時凍結在場景開頭。場景中間遇到 `segment` 的 `reset` 時以重設為準。
- 和 `segment` 的差別:`segment` 同時管章節、`reset`(演員狀態預設重新開始)與舊的互動區間;場景只管分段、起始配置與互動,`reset` 仍寫在 `segment` 項目上。
- 實作:`demoEngine.ts`(`checkScenes`、`planScenes`、`sceneScreen`、`chaptersOfPlan`)、`playMode.ts`(`areasFromPlan`);測試 `demoScene.test.ts`、`playMode.test.ts`。

#### 頂層 scenes(通用場景)
腳本最上層可以直接寫 `scenes[]`(欄位同上表:id、title、from、to、interact、initial、entry、trigger…),不必再掛在互動點步驟底下。`from` / `to` 指向 demo 項目 id;**demo 項目 id 全腳本不可重複**(舊格式只要求同一個互動點內不重複)。舊格式(互動點步驟底下的 `scenes[]`)仍然有效,兩種可並存。

- 載入時整理:把頂層場景分配回「包住 `from` 的那個步驟」的 `scenes`,之後播放、章節、互動區間、檢查都照舊格式處理。Go 端 `server/internal/scriptscene`(`Normalize`);前端 `web/src/studio/interactive/sceneNormalize.ts`(`normalizeScenes`),播放端入口是 `web/src/live/scripts.ts` 的 `loadScript`,編輯器入口是 `web/src/member/editor/previewDemos.ts` 的 `expandDemos`。
- 限制:一個場景的 `from`、`to` 必須在**同一個步驟**的 demo 裡,跨步驟會報錯;場景 id 全腳本不可重複。
- 靜態檢查:新增規則 `scene-structure`(頂層場景展開失敗報 error,見 `server/internal/scriptcheck/README.md`「頂層 scenes」);`evoleap script outline` 依展開後的結果列出場景。
- 即時腳本的單一場景讀寫(`live_list_scenes`、`live_get_scene`、`live_set_scene`、`live_add_scene`、`live_remove_scene`)預設寫頂層場景,回應有 `storage`(`top` 頂層 / `step` 互動點底下),見根目錄 `README.md`「即時腳本(MCP)」。
- 局部讀寫(不用整份搬):`live_get_cast`／`live_get_ask`／`live_get_demo`(只讀,不更新版本;省略參數列摘要、給 actor/ask/id/from+to 回完整定義)、`live_set_cast`(深度合併,null 刪鍵,可新增演員;`remove` 刪演員會檢查 demo/do、layout、場景引用,`force` 強刪)、`live_set_ask`(`set` 深度合併／`definition` 整個取代／`remove`+`cleanup`;autoApply 要有 result)、`live_set_demo`(`id`+`set` 合併、`insert_after/before`+`item` 新增、`remove`+`fix_scenes` 刪除並移場景邊界;do 局部補丁未做)、`live_move_scene`(`after`/`before`/`index`,場景連同範圍內 demo 整塊搬,重疊或切開別的場景就拒絕)。REST 對應 `/api/live-script/cast|asks|demo`、`POST /api/live-script/scenes/by-id/{scene}/move`(`server/internal/api/livepart.go`)。
- 寫入檢查:所有寫入即時腳本的路徑(`live_set_script`、步驟與場景工具、上述新工具)寫入前先跑腳本檢查器(`internal/scriptcheck`),只擋「這次寫入新增的 error」(比對寫入前後,舊有 error 與 warning 照寫、列在回應 `check.warnings`,舊有的標 `existing`),被擋回 400 `script_check_failed`(列規則、路徑、建議,不加版本、不推送);回應一律帶 `check:{errors,warnings}`;`skip_check:true`(MCP 參數或 REST query/body)略過並回 `check.skipped`。site 素材、載入時狀態等靜態看不到的仍靠 `live_wait_report`。CLI(`evoleap script …`)尚未提供這幾個局部工具。
- 專案指定與授權：沒有「目前專案」:作用在專案內容的 MCP 工具都要帶必填 `project`(專案 id,先用 `live_list_projects` 取得),轉成請求的 `?project=<id>`;`live_create_project`、`live_load_draft_script` 建立新專案但**不切換**編輯器畫面,回新 id(`open_live_project` 已移除);`live_rename_project`、`live_delete_project` 用 `id`,`live_save_draft_script` 用 `project`。改的專案不是編輯器畫面上顯示的那個時,編輯器會跳授權提示(只有寫入需要,效力為該頁面期間):沒開編輯器回 409 `page_not_open`(stdio 版自動重試約 8 秒)、使用者拒絕或 60 秒沒回應回 403 `not_authorized`(不重試)、需要頁面回報的動作(時間表、截圖、播放控制)專案沒在畫面上回 409 `project_not_displayed`;工具錯誤訊息會附上請 AI 轉告使用者的處理建議。
- **進場啟動流程 `entry`(2026-12-23,P1 前端)**:
  - 遷移:載入時 `normalizeEntry()` 純函式等價轉換,舊腳本不用改。沒寫 `entry` → `flow = initial`;`trigger` 的每個選擇器變成 `css:<選擇器>` 目標並標 `legacy`(找不到仍退回共用 TARGETS,不標錯誤、不發事件,行為與舊版一致);`trigger` 也沒有 → 沒有進場目標,維持舊行為。互動場景沒寫 `entry` 只在載入時 `console.info` 提示(P2 起由後端 scriptcheck 警告),逐課補。
  - 執行:flow 走和 `initial` 同一條 `sceneScreen` 路徑(同步瞬間套用),套完後進入「解析目標」:每 120ms 重試,最多等 `ENTRY_WAIT_MS`(1500ms);目標元素要可見、≥4px、沒被蓋住才畫圈。有 `entry`(非 legacy)的場景**只圈 target,不退回共用 TARGETS**。
  - 找不到:舞台根標 `data-entry="missing"`、`window` 發 `entry-target-missing` 事件(`detail: { scene, targets }`)、`console.error`;草稿預覽(`?draft=1`)與 `?scenes=1` 頁面頂端顯示橫幅且不退回共用目標,學員頁維持舊行為退回共用 TARGETS(互動不卡)。每次進場只通報一次;離開互動或換場景後重新計時。
  - 演員目標宣告:演員在 INTERFACE.md 的 interface-spec 寫 `attendTargets`(名稱 → `needs` 前置狀態、`doc`),執行期由演員 `target(name)` 解析。目前只有 ai-assistant 實作(`ask:<id>`、`fab`、`prompt`、`send`);editor / browser / claude-desktop 只約定介面(`file:<name>`、`sel:*` / `attend`、`meet.askBtn` 等),P3 實作。演員不會自動切狀態:切狀態一律寫在 flow,契約只宣告前置條件。
  - 實作:`demoEngine.ts`(`SceneEntry`、`normalizeEntry`、`checkScenes`)、`attend.ts`(`EntryAim`、`update(on, only, entry)`)、`StaticActor.tsx`(`attendEntry`、`onEntryMissing`)、`InteractiveScenePage.tsx`(橫幅)。測試 `entryFlow.test.ts`。
- 尚未做:上一個/下一個場景跳轉按鈕。

兒童版:腳本(主腳本或子腳本)頂層寫 `"promptOnce": true`,互動時題目只念第一次,點完回到同一題不重念(`kids/KidsPlayer.tsx`)。

**管理用場景控制條**(唯讀,不影響播放):課程頁下方像剪輯軟體的多軌時間軸,橫向對齊播放條,軌道是場景、章節、項目、音訊(旁白區塊;語音檔實際長度,沒有語音檔用虛線標「估算」)、各演員動作(動作所屬演員取步驟的 `on`,沒寫就是互動點的示範演員 `stage.focus`,都沒有放「舞台」);點時間軸或場景色塊就跳轉,每軌左上角的標籤可個別收合。出現條件:網址有 `?scenes=1`,或草稿預覽(`?draft=1`)時預設顯示;學員的正式頁不出現,手機寬度隱藏。程式在 `studio/interactive/SceneBoard.tsx`,資料轉換是純函式 `boardData.ts`(取自互動點的示範時間表,不另算時間)。

## 演員之間的訊息(舞台轉發與結果派送,`stageBridge.ts`)

演員不再用冒泡的 CustomEvent 互相喊話,由舞台轉發(規格與理由見 FLAT-STAGE-DESIGN.md 7.9):
- **轉發**:聽的演員在 cast 寫 `"listens": "<來源代號>"`(或陣列)。來源演員實作 `signals()`(由狀態推導的訊號表,例如 claude-desktop 的 `{ "ai:state": "work" }`、ads-console 的 `{ "base:ask": {…} | null }`),聽的演員實作 `hear(from, signals)`。舞台每格畫完問 `signals()`,有變才呼叫 `hear`;要立刻通知就在根元素發 `actor:signal` DOM 事件(不帶資料)。訊號是準位不是事件,拖進度條也正確。
- **結果派送**:演員的動作要把結果送給別的演員演,定義上寫 `dispatch(kind, step, props, state)` 回 `[{ to, action }]`;舞台補 `from`,在那一步之後多演 `{ ...action, on: to }`(載入時展開進時間軸,互動 `react` 同樣展開,seek 安全)。外面直接派:`stage.dispatch({ from, to, action })`。

## 浮動 AI(`ai-assistant`)

AI 助手的流程(浮動按鈕、對話面板、建議提問、送出、回覆、確認卡),畫面由展示員(預設 `claude`)演;規格見 `actors/ai-assistant/INTERFACE.md`、設計見 `AI-ASSISTANT-DESIGN.md`。
它是**舞台頂層演員**:基底(編輯器、瀏覽器、裝置…)、播放器、工具內容都是 cast 裡別的演員,用 `stage.with` 載入、`layout.place` 排位(`slot: "base"` 等),動作用 `on` 指定演員;沒有「外框演員」。舊的 `ai-float` 已移除,腳本寫它會丟錯。

## AI 對話框(共通,`live/aiDock.ts`)

要讓課程畫面有「請 AI 幫忙」的模擬對話,演員不要自己刻,用共通的 `mountAiDock(host, { icon, ask, onAsk })`:

- `host`:演員自己的畫面元素(演員根要有 `position`);對話框是蓋在底部的浮層,不預留空間,層級在演員內容之上(圈選框之類演員內的東西不會蓋到它)。
- `ask`:`{ id, say }` 的選項;學員點一個,選單先收合 `COLLAPSE_MS`(0.45 秒)才呼叫 `onAsk(ask, { reply, later })`,所以演員改畫面的動作會在收合之後。`later(ms, fn)` 等一下再做(畫面離開或被中止就不做)、`reply(text)` 回一句話(幾秒後自己收起);結果演在別處時改用 `close()` 先收起對話框,做完呼叫 `done()`(之前再打開選單只會顯示處理中)。帶著做的課在接著播放或拖時間軸時送 `course-ai-cancel`,中止這一輪。
- 配色與縮放用變數:演員在自己的根上設 `--ai-u`(單位長度)、`--ai-text`、`--ai-surface`、`--ai-line`、`--ai-soft`、`--ai-shadow`(見 `fc2-git/actor.css` 的寫法),不用改 `aiDock.css`。
- **發話一律從播放列(或手機工具列)的 AI 圖示發出**,演員畫面上的輸入框只是提示,不能點。要提示學員發話的小任務,`mark` 寫 `"ai-button"` 就會框起那個圖示;`try.until` 寫 `"ask:<選項那句話>"`,學員選了那句、對話演完就自動接著播(自動接著播不還原畫面)。`interrupts(step)`(演員宣告):單純點選觀看的操作不停影片,產生新畫面或文字的才停。
- 頁面(`InteractiveScenePage`)偵測到 `.ai-dock` 就在播放器控制列與工具列顯示 AI 圖示,用 window 事件 `course-ai-toggle`(切換)與 `course-ai-state`(狀態,detail 是 open)溝通;打開時頁面先暫停播放。
- 圈選(`mark.ts`,`data-guide-mark`)掛在目標元素本身,不另疊一層,所以不會蓋到對話框;舞台的 `callout` 與帶著做的互動點都用它(半透明底色閃動,舞台依時間決定濃淡),不再把其他地方壓暗。

## 主幹架構圖(env-tabs 的 stages)

有架構圖分頁的場景一律照這個方式:**架構圖是主要的進度主幹**,它走到哪一步,AI 分頁和終端機就跟著換。

- 架構圖頁面在根元素寫 `data-bw-stage="代號"`(走到哪一步,每次換步驟都更新;沒有要人回應的步驟了寫 `end`)。
- 腳本的 env-tabs 寫 `props.stages`,照主幹順序列出每一步:`{ "key": "sql", "tab": "ai", "task": 0 }`(這一步要交代 AI 的任務)或 `{ "key": "auth", "run": "auth" }`(這一步要跑的 `props.runs`)。
- 走到某一步:AI 的任務選單只列當步的任務並預填;學員自己操作主幹時,對話只留之前做完的紀錄,終端機只留之前跑過的指令。往回跳、重播、拖時間軸都照同一個來源。
- **主腳本(示範與旁白)照架構圖的步驟順序一步一步走**:先在架構圖亮起這一步,需要時切到 AI 或終端機實演,回架構圖完成動畫,再到下一步。旁白不跳序、不講還沒到的步驟。
- **主幹不超前 AI 和終端機的實際進度**:要 AI 做的步驟先停在「交代任務給 AI」(按鈕帶入提示詞,學員自己送出),AI 停在確認卡時圖上才是「問你」,做完才亮。AI 分頁送出的任務會往網頁分頁發 `data-bw-signal="ai-work|ai-ask|ai-stop"`;終端機指令在 `runs` 結尾的 `{ "pane": …, "signal": "term-done" }` 跑到了才算完成。來回切分頁不會讓圖自己前進。
- **手動時不代填、不代送**:有主幹的場景輸入框維持空白(沒有內容就不顯示送出鈕),學員點輸入框挑當步的那一句、自己送出;圖上的按鈕只切分頁。要打指令的步驟,學員可以直接點「終端機」分頁,從下面的指令列挑(`stages` 那一步寫的 `run`)、送出;跑完圖照常前進。示範播放照樣演出挑選與送出。
- 示範和學員手動走的是同一套步驟:任務的 `flows` 要包含示範演的全部內容。

## 兩種模式(有主幹的互動點)

> 以下是舊的「帶著做」模式(示範項目寫 `cue` 才會走)。沒寫 `cue`、cast 有 `ai-assistant` 的課走新互動模式:狀態機、場景與操作分類見「播放狀態機」「場景(scene)」與 2A.9。

- **自動播放**(原本的):示範照時間軸演;學員動手就暫停、畫面交給他,按「恢復播放」回到原本的播放進度。沒寫 `cue` 也沒有 `ai-assistant` 的課只有這一種。
- 互動模式裡沒有要學員做的一段(安裝、登入、旁白示範),在該項寫 `cue` 加 `"watch": true`:走到那個代號後照腳本播,播到下一個沒有 `watch` 的代號才交給學員。
- **互動**:示範項目寫了 `"cue": "代號"` 的互動點,控制列上方出現「自動播放/互動」切換。切過去時直接快進到下一個要學員動手的地方(前面的步驟都是做完的樣子,時間軸跟著跳),一路做到底,旁白聲音和字幕都不出現,動畫、AI 回覆、終端機結果、架構狀態照順序演;主幹走到一個代號,時間軸就跳到那一項停著。快進只跳掉旁白和純停頓,不把畫面直接跳成完成的樣子。代號是 `stages` 的 key,AI 做到一半的是 `key:work`、`key:ask`。最後一段寫 `"cue": "end"`:沒有要學員做的事,示範快進演完,接著往下。
- 學員點步驟圖(往前或往回)、點到示範也點的元素、或做完讓網頁換步驟的操作,時間軸跟到那一步(示範裡做到同樣位置的那個 `click`/`signal`;步驟圖認 `data-step`+`data-go`)。
- 切回自動播放:從目前這一步接著播,不倒回原本暫停的地方。互動中拖時間軸:從拖到的那一步重新接手。
- 旁白只在自動播放出現,不描述介面;每一段只講已經發生的事和現在要做的事。

## 佈景(`scenery`)

舞台底色換成佈景(資料模型與驗證在 `sceneryModel.ts`,不碰 DOM;畫法在 `stageScenery.ts`;沿用 `anim/` 的場景組與佈景物件)。沒寫 `scenery` 時畫面和 DOM 完全不變,模組也不下載。最短寫法:

```json
{ "title": "…", "scenery": { "set": "park" }, "cast": { }, "steps": [] }
```

| 欄位 | 說明 |
| --- | --- |
| `set` | 場景組:`park`、`classroom`、`bobo-home`(同一本繪本的餐桌:窗外隨色調 `day`/`dusk`/`evening`/`night` 換、掛鐘鐘擺、晚上亮燈;直式另外擺位置)、`bobo-park`(繪本《波波今天不想洗澡》的公園;另有直式的擺法,附 `leaf`、`leafGold` 落葉物件,要自己寫 `scatter`)(內容在後端資料庫,見下面「場景組的來源」;引用可寫 `"park"` 或 `"park@1"`) |
| `mood` | `day`(預設)、`dusk`、`night`,或場景組自訂的 |
| `objects`、`scatter` | 自帶的散佈物件,格式同 [anim](../anim/README.md) 的佈景物件;可指到場景組的物件。沒寫 `set` 時一定要有 `scatter`(底色維持原本的) |
| `fade` | 調淡 0–1,預設 0.4 |
| `blur` | 模糊 px(0–20),預設 2 |

- 在舞台最底層,不接點擊,不參與鏡頭量測;橫式、直式(取中間、往上多看天空)、flat(安全區範圍、圓角)都支援。
- 畫面只由時間軸 `ms` 與鏡頭決定:暫停、拖進度、錄影一致。鏡頭推近(`focus`)時越遠的圖層動得越少。
- `objects` 的 `svg` 只收畫圖元素(不收 `script`、`image`、事件屬性、外部連結);`url()` 只能指頁內的定義(`url(#g)`、`url('#g')`、`url("#g")`);色調與遠景淡化只改 `#rgb` / `#rrggbb` 顏色,其他寫法(`white`、`rgb()`)照原色。
- 寫錯(場景組、色調、參數、型別、物件名稱)載入時丟錯,一次列出所有問題,訊息以「腳本的 scenery:」開頭(整個 `scenery` 不是物件時是「scenery 要寫成物件」)。

### 步驟中換景、換氛圍

```json
{ "scenery": { "mood": "night" }, "ms": 1200, "narration": "天黑了。" }
{ "scenery": { "set": "classroom" } }
{ "scenery": false }
```

- 值是**部分覆寫**:深度合併到目前的佈景(陣列整個取代、`null` 刪鍵回到預設)。整支腳本沒寫頂層 `scenery` 時,第一次換景從空白疊起,要寫得完整(例如 `{ "set": "park" }`)。
- 場景組的圖層、景物可寫 `aspect: "portrait" | "landscape"`,只在那個方向畫(直式另外擺位置)。`anim/` 的渲染只畫橫式的。
- 佈景色調(dusk、night)的倍率會放在演員拿到的 `frame.tint`(換景中是兩景之間),前景要跟著染色的演員自己套;目前只有 bobo 的 `backdrop: false`。
- 場景組的圖層可寫 `moods: ["night"]`(只在那些色調畫)、`sway: { x, y, angle, period }`(繞支點左右擺,例如鐘擺)。
- 換景步驟寫 `"mid": true`:自己不佔時間,等到**下一步的中點**直接換(不淡化)。用在換頁:`{ "scenery": {…}, "mid": true }` 接 `{ "go": "home" }`,白幕最濃時換掉,看不到舊景。只在主時間軸有效,不能是最後一步。
- `false` = 關掉佈景;之後的換景從空白疊起,不沿用關掉前的內容。`null`、字串不行。
- `ms` 是交叉淡化長度(預設 800;1 以下直接換),任何欄位改了都淡化(新舊兩景相加混合,中間不透出底色)。畫面只由時間軸決定,跳轉、倒退、錄影一致。
- 換景後的每個結果都要是合法的佈景,載入時(回應則是演出前)檢查。
- 可寫在步驟、`demo[].do[]`、場景的 `initial` / `entry.flow`;章節格式寫在**場景**上(`"scenery": {…}` 或 `false`),展開時變成場景開場的步驟(`sceneNormalize.ts` / `scriptscene/chapters.go`)。
- 大段重設(reset)會沿用目前的佈景;靜態舞台顯示當下那一景,靜止不淡化。影片主時間軸看不到示範(`demo`)裡的換景(和 `layout` 一樣)。
- 後端檢查:`scriptcheck` 的 `scenery-valid`(`server/internal/scriptcheck/rule_scenery.go`)和前端同一套規則與訊息,改一邊另一邊要跟著改(`rule_scenery_test.go` 會拿同一批案例比對)。
- 即時腳本(MCP):`live_get_scenery` 只讀佈景(沒寫回 `null`);`live_set_scenery` 三選一:`set`(深度合併,`null` 刪鍵)、`definition`(整個取代)、`remove: true`。REST 是 `GET`/`PUT /api/live-script/scenery`。
- 改了內建場景組後重跑 `node web/scripts/gen-scenery-spec.mjs`(`--check` 只比對),把 `server/internal/scriptcheck/scenespec/seed/` 一起提交;白名單與上限直接改 `spec.json`。
- **場景組的來源**:存在資料庫(`scenery_sets`、`scenery_set_versions`,版本只增不改),舞台經 `GET /api/scenery-sets/{id@版本}` 取得(`sceneryRegistry.ts`;`stage.load()` 會先 `await` 載好,之後解析是同步的)。要不到時(每次最久等 8 秒,連不上、逾時、5xx、429 再試一次):內建第 1 版改用打包在前端的那一份;其他情況播放頁照演、只是不畫佈景(console 警告),錄影、編輯器預覽、研發基地即時腳本(`load` 傳 `strictScenery: true`)則丟錯。`anim/data/sets/*.json` 是內建四組的種子(後端啟動時寫入第 1 版;內容改了加新版本,裸名仍指第 1 版),也給離線工具、示範頁、測試用(`defineSets`)。自訂場景組一定要寫 `id@版本`。
- **寫入**(`server/internal/store/scenerywrite.go`):`POST /api/scenery-sets`(`{title, description?, visibility?, content}`)、`POST /api/scenery-sets/{id}/versions`(`{baseVersion, content}` 整份,或 `{baseVersion, patch}`:`layers`/`props` 依 id 合併、`{id, remove:true}` 刪,其他欄位深度合併、`null` 刪鍵)、`PATCH /api/scenery-sets/{id}`(`{title?, description?, visibility?, archived?}`)。會員可建 private(有配額),official 只有管理員能建與改版,official 不能改回 private;內建四組只由種子改。寫入每人每分鐘 30 次;svg 一個屬性值最多 256 個左括號。
- **驗證**只在寫入時做一次(`scriptcheck.CheckSetDef`),白名單與上限在 `server/internal/scriptcheck/scenespec/spec.json`(手寫,前後端讀同一份);舞台只再跑一次 svg 白名單。會員的私人組另有儲存總量上限(`bytesPerMember` 20 MB,含舊版本與封存的;官方組與管理員不限)。
- **MCP 工具**(`server/internal/livetools/scenerysets.go`,展開組):`scenery_list`、`scenery_get`、`scenery_create`、`scenery_update`、`scenery_archive`、`scenery_set_visibility`(管理員)不需要 project;`scenery_preview` 要編輯器開著該專案,由頁面離屏畫出色調 × 橫直式對照圖(`member/editor/sceneryPreview.ts`),不動腳本。
- **帶著走**:`backup export`、`db pull` 經 `GET /api/admin/scenery-export`(只給管理員)帶走**全部**場景組與所有版本,含會員私人組;匯入時場景組先寫(`/api/admin/scenery-import`、本機的 `/api/admin/local-import/scenery`),版本只增不改,同一版內容不同就中止(`store/sceneryexport.go`)。`record-live.mjs --api` 的場景組也向同一台伺服器要(`evoleap scenery get`)。
- **編輯器挑選**(`member/editor/scenery/SetPicker.tsx`):分「官方」「我的」,自己建的可改名、封存,管理員可設為官方;腳本寫舊版本時顯示「有新版」,按了才升級。不能畫圖層(用 MCP)。
- **本機建的場景組怎麼上正式機**:匯出匯入只有「正式機 → 本機」(`db pull`)和「備份 → 空資料庫」(`catalog init`)兩個方向,**不會把本機建的組送上正式機**。建議一開始就在正式機建(`evoleap mcp` 預設連正式機,或遠端 `/mcp`),`scenery_set_visibility` 設為 official,草稿引用它,需要在本機看時 `evoleap db pull`(會帶下全部場景組,id 不變)。已經在本機建好的:
  1. 先把含這些功能的版本部署到正式機。
  2. 對本機 `scenery_get {"ref":"<id>@<版本>","part":"full"}` 取出 `definition`。
  3. 對正式機 `scenery_create {"title":…,"definition":…}`(得到新的 id),再 `scenery_set_visibility {"id":…,"visibility":"official"}`。
  4. 把腳本裡的舊引用換成新的 `id@版本`,再推草稿、發布;引用沒換的話發布閘會擋下。
  - 注意:本機 dev server(5190)把草稿轉到正式機,但 `/api/scenery-sets` 仍問本機後端,正式機才有的自訂組要先 `db pull` 本機才畫得出來。
- **發布的課程腳本只能引用 official**(`store/scenerygate.go`);草稿與自己的影片專案可以用 private。
- 本機示範:http://localhost:5190/art/anim/stage-scenery.html (`?aspect=portrait`、`?mode=flat`、`?scenery=0`、`?ms=7800`;換景在 8 秒後:`?ms=10500` 淡化中)。

## 時間軸探針(`web/scripts/probe-script.mjs`)
- 用途:不開瀏覽器,算某一刻的退避/淡化/位移/不透明度;用 rolldown 即時打包真正的 `planDemo`、`sceneScreen`、`workShare`、`yieldProgress`(約 0.1 秒)。
- 單點:`npm run probe -- 腳本.json --ms k6+3500 --width 390`(`--ms` 可寫全域毫秒或 `項目id+local`)。
- 事件表:`npm run probe -- 腳本.json --table --from k5+16000 --to k5+29000`(`--item k5` 限定一項),列出 ms、演員、動作、面板/基底、主動/被動。
- 限制:旁白長度用字數估(沒有語音檔)、面板動作長度用 `step.ms` 或 300、位移的面板左緣/寬度為估值;不跑 DOM,只看 demo 步驟(不含影片時間軸本身)。
