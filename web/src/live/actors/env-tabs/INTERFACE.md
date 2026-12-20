# env-tabs 介面規範

> 狀態:穩定    規範依據:`actor.ts` / `plan.ts`(行號以撰寫當時為準,2026-12-17);委派給子畫面的動作另依 `../claude-desktop/actor.ts`、`../browser/actor.ts`、`../fc1-terminal/actor.ts`、`../chat/actor.ts`

## 1. 用途

> 新腳本請寫 `{ "actor": "browser", "props": { "region": "tabs", … } }`(載入時改寫成本演員,見 `../browser/INTERFACE.md` 第 3A 節);直接寫 `env-tabs` 仍然可用(別名)。

通用的「分頁容器」:上方一排分頁,每個分頁畫一個子畫面(AI 對話 claude-desktop、網頁 browser、終端機 fc1-terminal、手機聊天 chat),當一般網頁排版(`page`、`bare`、`selfPress`,`actor.ts:91-93`),可選配「主幹」(`stages`)與學員按了才演的示範(`runs`)。
env-tabs 自己只做:分頁清單與切換(`pane`)、把每一步轉給對應分頁的子演員、主幹同步、按鈕事件;**畫什麼全由分頁裡的子演員與腳本內容決定**。

## 2. 使用概況

統計日 2026-12-17,本機資料庫 389 份腳本(含草稿),`stats.json` 與自行重算:

- 用到 env-tabs 的腳本 194 份(排除 tech-news 後同為 194),cast 項數 194(cast 代號固定寫 `ws`,見第 8 節)。
- `stats.json` 只算腳本頂層 `steps`:39 步(`click` 32、`site` 7)。**實際上絕大部分動作寫在互動點的 `demo[].do[]` 裡**(帶 `env`),`stats.json` 沒有計入;自行遞迴統計(未去重,數字為「步」):click 約 1700、user 459、say 450、tool 約 700、edit 約 290、thinking 259、state 237、scroll 334、site 250、choose 190、todos 118、fill 71、width 32、receive 35、reply 13、type 約 40、pane 27、go 10、reload 5、newSession 約 19、mode 18、modeMenu 4、print 約 9、secret 3。
- 各動作用到的腳本份數(去重):user 170、say 170、click 167、thinking 154、tool 153、state 148、edit 125、ask 94、choose 92、scroll 81、site 69、todos 49、fill 26、newSession 16、type 16、receive 16、mode 13、reply 11、width 11、pane 5、modeMenu 4、print 4、reload 3、session 3、go 2、secret 2;**menu、fork、tell、panel、remote、clear、restart 在 env-tabs 腳本中 0 份**。
- props:`tabs` 194(分頁:AI 約 177、browser 約 211、terminal 21、chat 16;browser 分頁帶 `look: "board"` 2 個)、`runs` 1、`stages` 2、`bar` 0、`float` 0(內部)。
- 腳本只用到的目標:`focus: "ws"`(整個演員,317 處)與 `ws:section:*`(16 處,轉給網頁分頁)。

## 3. props(登場設定)

| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| `tabs` | `TabDef[]` | 無 | 是 | 穩定 | 分頁清單,至少一項;每項 `id`(不重複)、`label` 必填,`view` 選填(`claude-desktop`(預設)/`browser`/`terminal`/`chat`,其他值丟錯)。第一項是起始分頁。其餘鍵見下 | `plan.ts:5-23`、`actor.ts:101` |
| `runs` | `{ 代號: Step[] }` | 無 | 否 | 實驗 | 學員按了才演的示範;每步要有 `env`。網頁素材用 `data-bw-press="et:run:代號"` 觸發 | `actor.ts:161-162`、`plan.ts:34-37`、`actor.ts:398-402` |
| `stages` | `{ key, tab?, task?, run? }[]` | 無 | 否 | 實驗 | 主幹步驟(順序即主幹順序);網頁分頁寫 `data-bw-stage="key"` 就走到這一步 | `plan.ts:41-59`、`actor.ts:203-228` |
| `bar` | boolean | `true` | 否 | 實驗 | `false` = 不排分頁列(腳本自己用 `pane` 切);只是 `hidden`,分頁按鈕仍在 DOM | `actor.ts:38`、`actor.ts:159` |
| `float` | string[] | 無 | 否 | 實驗 | 這些分頁不排頁籤,改成浮在第一頁上的面板(面板那一層標 `data-layer="<分頁代號>"`);按鈕由舞台畫:cast 寫 `tool` 清單,每顆一個 `pane`(見下方範例) | `actor.ts:179-185` |

**`float` 範例**(終端機與檔案兩個分頁浮在第一頁上,工具列各一顆按鈕;`when` 輪到用時呼吸、`show` 看得到才顯示按鈕、`panelShow` 看得到才畫面板,選擇器都是選填,在整個 cast 畫面上找):

```json
"cast": {
  "ws": {
    "actor": "env-tabs",
    "props": { "tabs": [ { "id": "web", "label": "網頁", "view": "browser", "site": "…" }, { "id": "term", "label": "終端機", "view": "terminal" }, { "id": "files", "label": "檔案", "view": "terminal" } ], "float": ["term", "files"] },
    "tool": [
      { "label": "終端機", "icon": "terminal", "pane": "term", "when": ".go-run", "show": ".site-ready" },
      { "label": "檔案", "icon": "folder", "pane": "files", "panelShow": ".site-ready" }
    ]
  }
}
```

`tabs[]` 各項的鍵(`tabProps` 拿掉 `id`、`label`、`view`,其餘原封不動轉給子演員,`actor.ts:76-81`;工具不檢查巢狀鍵):

- **claude-desktop 分頁**(沒寫 `view`):`title`、`folder`、`branch`、`mode`、`model`、`sessions`、`lang`、`labels`、`cps`、`dark`、`noframe`、`plain`、`try`(學員可操作:`{ blank?, tasks:[{ prompt, then?, flows:{ ask, accept, plan, auto } }] }`)。`look` 固定被覆寫成 `card`(`actor.ts:80`)。語意見 `../claude-desktop/actor.ts:5-45`、`../claude-desktop/try.ts:10-12`。
- **browser 分頁**:`site`(必填,否則 init 丟錯)、`width`、`url`;`look` 只認 `board`(其餘一律 `card`)。語意見 `../browser/INTERFACE.md`。
- **terminal 分頁**:`os`(mac/win)、`cwd`、`user`、`title`、`embed`。語意見 `../fc1-terminal/actor.ts:34-48`。
- **chat 分頁**:`title`(聊天室名稱)。語意見 `../chat/actor.ts:7-9`。
- 其他鍵不報錯、轉給子演員後被忽略(見第 8 節)。

## 4. 動作(kinds / steps)

所有動作(`pane` 除外)**都要寫 `env`: 分頁代號**,舞台會把步驟交給 env-tabs,它再轉給該分頁的子演員(`strip` 先把 `env` 拿掉,`actor.ts:82-86`)。動作名稱 = `[...claude-desktop 的 18 個, ...browser 的 7 個, ...fc1-terminal 的 5 個, ...chat 的 2 個, 'pane']` 共 33 個(`actor.ts:64-68`)。
分頁類型與動作不符時 `apply` 丟錯(`actor.ts:121-124`):終端機分頁只能演 terminal 的動作、chat 分頁只能演 chat 的動作、網頁分頁只能演 browser 的動作、AI 分頁只能演 claude-desktop 的動作。

**env-tabs 自己的動作**

| 動作 | 欄位 | 時間 | 前置條件 | 錯誤行為 | 狀態 | 依據 |
|---|---|---|---|---|---|---|
| `pane` | 值=分頁代號;`signal`(選填,字串) | 0(不佔時間,不打斷影片) | 代號必須是 `tabs` 裡有的 | 不是字串或不存在 → apply 丟錯 | 穩定 | `actor.ts:114-118`、`:137`、`:98` |

**委派給 claude-desktop(AI 分頁,細節見該演員規範,改動中以其程式為準)**
欄位通用:`in`(session 名稱,見下);時間 `claudeDesktop.duration(kind, step, tabProps)`(`actor.ts:144`,公式 `../claude-desktop/actor.ts:403-421`);`in` 存在時時間固定 1ms。

| 動作 | 額外欄位 | 備註 | 狀態 |
|---|---|---|---|
| `user` | `in` | 輸入框打字後送出 | 穩定 |
| `thinking` | `in` | `true` 或字串 | 穩定 |
| `say` | `in` | 逐字出現 | 穩定 |
| `tool` | `arg`、`result`、`out`、`tone`(`err`)、`in` | `Bash` 1400ms,其他 700ms | 穩定 |
| `edit` | `lines`、`in` | 300 + 行數×110 | 穩定 |
| `todos` | `in` | 350 | 穩定 |
| `ask` | `q`、`where`、`preview`、`note`、`options`、`select`、`denied`、`approve`、`in` | 沒有 `select` 停住等 `choose` | 穩定 |
| `choose` | `hover` | 滑鼠選項 | 穩定 |
| `mode` | `in` | card 1300 | 穩定 |
| `modeMenu` | `in` | 900 | 穩定 |
| `newSession` | `branch` | 滑鼠操作,不可加 `in` | 穩定 |
| `session` | 無 | 滑鼠操作 | 實驗(3 份) |
| `menu` / `fork` | `fork` 有 `branch` | 滑鼠操作;`menu` 之後下一步一定要 `fork` | 實驗(0 份) |
| `state` | `in` | 1ms | 穩定 |
| `tell` | `message`、`open`、`in` | 1100 | 實驗(0 份) |
| `panel` / `remote` | 無 | 滑鼠操作;`remote` 要先 `panel` | 實驗(0 份) |

**委派給 browser(網頁分頁,細節見 `../browser/INTERFACE.md`)**:`site`、`width`、`scroll`、`go`、`click`、`fill`、`reload`,時間 `browser.duration`(`actor.ts:143`)。env-tabs 的 `cursor` 只對這些轉給 `browser.cursor`(`actor.ts:149`)。

**委派給 fc1-terminal(終端機分頁,只展示)**:`type`(`out`、`tone`、`cps`、`paste`)、`print`(`tone`)、`secret`、`clear`、`restart`;時間 `terminal.duration`(`actor.ts:142`)。`paste` 是 env-tabs 在學員從命令列挑指令時自己加的(`actor.ts:415`),腳本不要寫。`type` 沒給指令、`tone` 不是 err/ok/dim 都在載入時丟錯(`../fc1-terminal/actor.ts:59-66`)。

**委派給 chat(訊息分頁,手機外框)**:`receive`(必帶 `from`)、`reply`;時間固定(`../chat/actor.ts:62-65`)。

**`env` 與 `in` 的差別**:`env` 是 env-tabs 的**分頁代號**(哪個分頁演這一步);`in` 是 claude-desktop 的 **session 名稱**(在那個分頁的某個背景 session 裡瞬間記一筆,不切畫面、不佔時間,`../claude-desktop/actor.ts:340-343`、`:404`)。`in` 不能加在滑鼠動作(newSession、session、menu、fork、panel、remote)上,否則載入丟錯。

## 5. 目標(targets)

寫法 `代號:目標`(env-tabs 的代號,例如 `ws:section:faq`)。`target(name, view)` 的解析(`actor.ts:417-423`):

| 目標 | 意義 | 依據 |
|---|---|---|
| `window` | env-tabs 的根元素(整個演員,**不是**子畫面的視窗) | `actor.ts:418` |
| `tabs` | 分頁列 | `actor.ts:419` |
| `tab:<分頁代號>` | 那一顆分頁按鈕(找不到回 null) | `actor.ts:420-421` |
| 其他 | **轉給「目前顯示的那個分頁」的子演員**(`view.state.pane`,沒有 view 時用目前畫面上的分頁) | `actor.ts:422` |

轉給子演員的目標:AI 分頁 `composer`、`input`、`send`、`mode`、`model`、`head`、`panel`、`panelbtn`、`remote`、`sidebar`、`log`、`latest`、`ask`、`option:N`、`user`、`say`、`tool`、`edit`、`todos`、`new`、`sessions`、`session:名稱`、`more:名稱`、`menu`、`menuitem:項目`、`sent`、`inbox`(`../claude-desktop/actor.ts:877-911`);網頁分頁 `tab`、`addressbar`、`content`、`viewport`、`section:id`、`sel:選擇器`(`../browser/actor.ts:672-683`);終端機 `screen`、`prompt`、`cmd:N`、`out:N`、`cmd:last`、`out:last`;chat `msg:N`、`msg:last`。
注意:目標會依「那一格畫面的目前分頁」解析,見第 8 節。

## 6. 狀態與 init/apply

- `init(props)`:`checkTabs` 驗證 tabs(至少一項、有 `id`/`label`、不重複、`view` 合法,`plan.ts:12-23`);起始 `pane` 是第一個分頁;每個分頁依 view 呼叫對應子演員的 `init`(browser 沒寫 `site` 在這裡丟錯,`../browser/actor.ts:332`)。`actor.ts:100-109`。
- state:`{ pane, paneSeq, signal?, tabs: { 分頁代號: { steps[], check|web|term|chat, prev… } } }`(`actor.ts:56-62`)。畫面照 state 重畫,拖時間軸、接手後回來都對得上;`paneSeq` 每切一次加一,render 靠它知道要切(`actor.ts:332`)。
- `apply` 對 `env` 分頁演完步驟後,若不是目前分頁就自動切過去(`actor.ts:133`);所以演某分頁的步驟會讓畫面跳到那個分頁,不必再寫 `pane`。
- 子演員的 `apply` 驗證(session 對不對、fork 前要 menu 等)在載入時丟錯並指出第幾步;**`tabs[].try` 的格式檢查(`checkTry`)延到 mount 才跑**(`../claude-desktop/actor.ts:452`),載入時不會發現。
- `interrupts`:除了 `pane` 以外的動作都會停下影片讓學員接手(`actor.ts:98`)。
- `autoFocus` 固定 `undefined`(`actor.ts:146`):browser/claude-desktop 原本的自動鏡頭**在 env-tabs 裡不生效**,要鏡頭自己寫 `focus`。
- `load`:直接用 browser 的 `load`(`actor.ts:95`),掃全腳本找網頁版本代號,見 `../browser/INTERFACE.md`。
- 暫態(不在 state 裡):學員自己操作主幹時的終端機畫面 `termNow`、`ran`/`seen`/`lastSignal`、命令列 `cmdRun`、`demoAi`(`actor.ts:197-257`)。這些是 UI 暫態,拖時間軸時由 `held()` 與 `et:run` 清掉或重設。

**主幹與兩種模式**(依 README「主幹架構圖(env-tabs 的 stages)」「兩種模式」,行為依 `actor.ts:203-261`、`:329-361`):

- 網頁分頁在元素上寫 `data-bw-stage="代號"` → browser 發 `bw:stage` → env-tabs `sync()`:AI 分頁的任務選單只列當步任務並預填(`stage()` 方法,`actor.ts:210-214`),終端機重畫為「之前各步 `runs` 跑過」的樣子(`:215-221`)。代號對不到 `stages` 的 `key` 時什麼都不做(`:205`)。
- AI 分頁學員送出的進度以 `ai:state` 事件(`work`/`ask`/`stop`)轉成網頁分頁的 `data-bw-signal="ai-work|ai-ask|ai-stop"`(`actor.ts:241-245`);示範(學員沒接手)時由 `render` 依步驟推算同樣的狀態(`:345-361`)。
- `runs` 結尾可帶 `{ "pane": "web", "signal": "term-done" }`:`et:run` 按下後,跑完才通知網頁分頁(`actor.ts:246-248`、`:339-343`)。
- 按鈕名稱(`data-t`):`et:pane:<分頁>`(切分頁)、`et:run:<代號>`(演 `runs`)、`et:task:<分頁>:<N>`(切過去並把那個分頁 `try.tasks[N]` 放進輸入框)、`et:send:<分頁>:<N>`(直接送出)、`et:signal:<分頁>:<名稱>`(切過去並點網頁裡 `data-bw-signal`)。`try.tasks[].then` 要寫成完整的 `et:signal:分頁:名稱`(`actor.ts:161-167`、`:393-416`)。
- 互動模式的 `live:hands`(學員接手)、`cue`(`bw:cue`,代號是 `stages` 的 key 與 `key:work`/`key:ask`)見 README「兩種模式」;`cue` 實際由 `actor.ts:202`、`:227`、`:244` 發出。

## 7. 最小範例

```json
{
  "cast": {
    "ws": {
      "actor": "env-tabs",
      "props": {
        "tabs": [
          { "id": "ai", "label": "AI", "title": "專案甲", "folder": "~/projects/demo", "branch": null, "mode": "accept", "sessions": [] },
          { "id": "web", "label": "網頁", "view": "browser", "site": "v1", "width": "desktop", "url": "https://example.com" },
          { "id": "term", "label": "終端機", "view": "terminal", "cwd": "~/projects/demo" },
          { "id": "msg", "label": "訊息", "view": "chat", "title": "客人甲" }
        ]
      }
    }
  },
  "steps": [
    { "show": "ws" },
    { "env": "ai", "user": "幫我做一個首頁", "narration": "先交代 AI 要做什麼" },
    { "env": "ai", "say": "好的,我開始做。" },
    { "pane": "web" },
    { "env": "web", "click": "#menuBtn", "focus": "ws" },
    { "env": "web", "scroll": "faq", "focus": "ws:section:faq" },
    { "env": "term", "type": "ls", "out": "index.html" },
    { "env": "msg", "receive": "請問幾點開門?", "from": "客人甲" }
  ]
}
```

## 8. 隱性依賴與危險點

1. **`env` 必寫但 `duration` 與 `apply` 規則不同**:`apply` 沒寫 `env` 就丟錯(`plan.ts:28`、`actor.ts:119`);`duration` 沒寫 `env` 時卻退回「前一個分頁或第一個」、代號打錯退回第一個分頁(`actor.ts:139-140`)。兩者規則不一致;載入時 apply 會擋下(待確認:舞台先算 duration 還是先跑 apply,會影響報錯訊息是哪一個)。
2. **`signal` 只在「按了 `et:run:…` 之後」才有作用**:`ran` 初始為 true,只有 `press` 收到 `et:run:` 才設成 false(`actor.ts:247`、`:399-402`、`:339`)。把 `{ "pane":…, "signal":… }` 寫在一般 `steps` 時間軸裡不會報錯、也不會通知網頁分頁(悄悄不動作)。
3. **`runs`、`stages`、`et:` 名稱寫錯都靜默忽略**:`runs` 代號不存在 → `pressSteps` 回 null(`plan.ts:36`);`stages` 的 `key` 不存在 → `stageAt` 回 null(`plan.ts:46`、`actor.ts:205`);`stages[].tab` 指到不存在的分頁、`task` 超出範圍也不報錯。`runs` 裡的步驟要等被按下去演時才由 `apply` 驗證,載入時不驗(待確認:舞台是否在載入時預先驗證 `press` 回傳的步驟)。
4. **工具只能檢查頂層**:`tabs[]` 內的鍵、`runs` 內的步驟、`try.tasks[].flows` 都不會被 `check-script-interface.mjs` 檢查(總綱第 6 節),`tabs` 裡寫錯鍵(例如 `site` 拼成 `sites`)不報錯,轉給子演員後被忽略;browser 分頁 `site` 漏寫在 `init` 才丟錯。
5. **目標依「目前分頁」解析**:除 `window`/`tabs`/`tab:*` 外,目標轉給 `view.state.pane` 的子演員(`actor.ts:422`)。callout/focus 指向另一個分頁的元素時,若那一步沒有 `env`(沒切過去),會落在當時的分頁,找不到回 null,不報錯。`tab`(網頁分頁的瀏覽器分頁標籤)與 `tab:<代號>`(env-tabs 分頁按鈕)名稱相近:`tab:` 一律是 env-tabs 的。
6. **`autoFocus` 固定關閉**(`actor.ts:146`):網頁分頁單獨使用時 `click`/`fill` 會自動鏡頭看被點元素,放進 env-tabs 就不會;腳本靠 `focus: "ws"` 或 `ws:section:*` 自己指定。
7. **動作歸屬靠鍵名順序**:`kindOf` 依 claude-desktop → browser → terminal → chat → pane 的順序找第一個出現的鍵(`actor.ts:69-70`);一步寫兩個動作鍵時只取前者,另一個被當成多餘欄位悄悄忽略。env-tabs 與獨立的 browser、claude-desktop、fc1-terminal、chat 同在一份腳本時,鍵名相同的動作(`site`、`click`、`user`…)會被舞台視為兩個演員都會,必須寫 `on`(總綱 4.2,`../../stage.ts:395`)。
8. **cast 代號全部是 `ws`**:194 份腳本的 env-tabs 代號都是 `ws`;程式沒有依代號分支(只比對 `actor === 'env-tabs'`,`../../studio/interactive/scene.ts:179`、`StaticActor.tsx:272`),屬慣例。
9. **`ads-console` 註解與程式不符**:`../ads-console/actor.ts:3` 寫「分頁寫 `"view": "ads"`」,但 `viewOf` 只認 4 種 view,會丟錯(`plan.ts:7`);沒有腳本使用。(待確認:是進行中的改動還是註解過時。)
10. **固定介面文字寫死中文**:`'切換環境'`、`'點這裡挑要交代的事'`、`'這一步換你：到「終端機」分頁打指令'`、`'點這裡挑指令'`、`'送出指令'`(`actor.ts:159`、`:213`、`:264`、`:276`)無法用 props 換語言(總綱第 7 節第 4 項);沒有課程個別資訊、演員名稱不含課程編號、沒有依課程分支的程式。
11. **`float` 搭配 cast 的 `tool` 清單用**(舞台畫按鈕,按下去交給演員 `press('tool:pane:<分頁>')` 切分頁、`toolState(分頁)` 回報開著沒)。
12. **stats.json 低估**:頂層 `steps` 只有 39 步,實際動作在 `demo[].do[]`、`runs[]`;異動 env-tabs 或其子演員前,要遞迴找 `env` 欄位才找得全受影響的腳本。

## 9. 異動紀錄

- 2026-12-17:首次撰寫本規範(依程式現況,未改程式)。

## 機器可讀規範(給 check-script-interface.mjs)

```interface-spec
{
  "actor": "env-tabs",
  "status": "stable",
  "props": { "tabs": "stable", "runs": "experimental", "stages": "experimental", "bar": "experimental", "float": "experimental" },
  "propsOpen": false,
  "stepFields": ["env"],
  "kinds": {
    "user": { "status": "stable", "fields": ["in"] },
    "thinking": { "status": "stable", "fields": ["in"] },
    "say": { "status": "stable", "fields": ["in"] },
    "tool": { "status": "stable", "fields": ["arg", "result", "out", "tone", "in"] },
    "edit": { "status": "stable", "fields": ["lines", "in"] },
    "todos": { "status": "stable", "fields": ["in"] },
    "ask": { "status": "stable", "fields": ["q", "where", "preview", "note", "options", "select", "denied", "approve", "in"] },
    "choose": { "status": "stable", "fields": ["hover", "in"] },
    "mode": { "status": "stable", "fields": ["in"] },
    "modeMenu": { "status": "stable", "fields": ["in"] },
    "newSession": { "status": "stable", "fields": ["branch"] },
    "session": { "status": "experimental", "fields": [] },
    "menu": { "status": "experimental", "fields": [] },
    "fork": { "status": "experimental", "fields": ["branch"] },
    "state": { "status": "stable", "fields": ["in"] },
    "tell": { "status": "experimental", "fields": ["message", "open", "in"] },
    "panel": { "status": "experimental", "fields": [] },
    "remote": { "status": "experimental", "fields": [] },
    "site": { "status": "stable", "fields": [] },
    "width": { "status": "stable", "fields": [] },
    "scroll": { "status": "stable", "fields": [] },
    "go": { "status": "stable", "fields": [] },
    "click": { "status": "stable", "fields": [] },
    "fill": { "status": "stable", "fields": [] },
    "reload": { "status": "stable", "fields": [] },
    "type": { "status": "stable", "fields": ["out", "tone", "cps", "paste"] },
    "print": { "status": "stable", "fields": ["tone"] },
    "secret": { "status": "stable", "fields": [] },
    "clear": { "status": "experimental", "fields": [] },
    "restart": { "status": "experimental", "fields": [] },
    "receive": { "status": "stable", "fields": ["from"] },
    "reply": { "status": "stable", "fields": [] },
    "pane": { "status": "stable", "fields": ["signal"] }
  },
  "targets": [
    "window", "tabs", "tab:*",
    "composer", "input", "send", "mode", "model", "head", "panel", "panelbtn", "remote", "sidebar", "log", "latest", "ask", "option:*", "user", "say", "tool", "edit", "todos", "new", "sessions", "session:*", "more:*", "menu", "menuitem:*", "sent", "inbox",
    "tab", "addressbar", "content", "viewport", "section:*", "sel:*",
    "screen", "prompt", "cmd:*", "out:*",
    "msg:*"
  ],
  "targetsOpen": false
}
```
