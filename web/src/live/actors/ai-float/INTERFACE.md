# ai-float 介面規範

> 狀態:改動中,待定稿(以程式現況為準)    規範依據:`actor.ts`、`model.ts`、`actor.test.ts`(行號以 2026-12-17 撰寫當時為準;另一位作者正在改這個演員,行號與行為可能已變)。對照文件:`../../README.md:947-1004`「浮動 AI(ai-float)」。

## 1. 用途

通用外框:基底(任何一位演員)鋪滿畫面,AI 對話面板(`claude-desktop` 的 `card`)浮在上面;學員按「交給 AI」或點基底上的觸發點,面板帶入提示詞、送出、AI 回覆,結果可以送回基底。(`actor.ts:1-4`)

## 2. 使用概況

統計日 2026-12-17,本機資料庫 389 份腳本,含草稿(`stats.json` 與自行 deep 掃描)。

- 用到的腳本 11 份(排除 tech-news 仍為 11;7 份是草稿)、cast 12 項(`place` 12、`hidden` 1)。
- 頂層步驟只有 1 步(`aiOpen`,`stats.json`);**實際動作幾乎都寫在互動點的 `demo[].do[]` 裡**(每一項帶 `at`,播放器 `StaticActor` 讀),deep 掃描:`aiOpen` 23(11 份)、`aiClose` 23(10 份)、`aiSend` 18(4 份)、`aiApply` 5(2 份)、`ai` 約 127(9 份)、`base` 約 114(11 份)、`aiChoose` 0。`aiOpen` 值:`true` 22、代號 1。
- props:`ai` 12、`asks` 12、`base` 12、`tools` 5、`toolbar` 2、`triggers` 0。
- `base.actor`:`env-tabs` 10、`ads-console` 1、`then-now` 1。
- `ai` 內:`title` 12、`folder` 12、`button` 12、`mode` 11、`branch` 6、`cps` 4、`labels` 4。
- `asks`(共 33 筆):每筆都有 `label`、`prompt`、`reply`;`when` 23、`cue` 13、`result` 5、`resultLabel` 5。`reply` 內的鍵:`say` 40、`tool` 53、`ask` 18(其中 13 有 `select`)、`edit` 10、`thinking` 9、`todos` 3。
- `tools`:5 份,`pane`、`label`、`icon`(都是 `terminal`),`when` 2。
- 目標:只有 `lab:next` 1 次,它其實是基底的浮空按鈕(`controls`),不是 `target()` 解析的(見第 5 節)。

## 3. props(登場設定)

| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| `base` | `{ actor?: string, props?: object }` | `{ actor: "mac-screen" }`(擬真 macOS 桌面,2026-12-18 新增) | 否 | 穩定 | 基底演員與它的 props。沒寫 `base` 或沒寫 `base.actor` → 用 `mac-screen`(`base.props` 交給它);找不到演員(沒載入或打錯)→ 丟錯。腳本載入時自動載入基底(掃每個 `ai-float` 的 `props.base.actor`) | `model.ts:138-139`、`model.ts:132-134`、`actor.ts:20-23`、`actor.ts:35` |
| `ai` | 物件 | `{}` | 否 | 穩定 | `button`(浮動按鈕字,預設「交給 AI」)，其餘鍵原樣交給 `claude-desktop` 的 props(`title`、`folder`、`branch`、`mode`、`model`、`dark`、`labels`、`cps`…)。**`look` 被強制為 `card`**(`ai.look` 無效) | `actor.ts:52-54`、`actor.ts:64`、`actor.ts:88-89`、`model.ts:76-78` |
| `ai.looks` | `{ 名稱: 覆蓋 ai 的 props }` | 無 | 否 | 實驗 | 具名的 AI 介面外觀(例如 `chat`、`agent`)。腳本用 `aiLook` 動作切換。聊天版寫 `{ "chat": true }`(Chat 分頁),agent 版寫 `{}`:除了 `chat` 其他 props 都相同時是同一個 Claude 桌面視窗,切換**就地**把分頁在 Chat 與 Code 之間切(不重掛、面板與輸入框不動);其他 props(例如 `title`)不同才整個面板重掛。外觀名稱也可以由提示詞的 `look` 指定:基底帶進來、還沒送出的提示詞指定了 `look` 時,面板先照那個外觀畫(對話區先清空),送出時 state 才真的換外觀。沒寫 `looks` 的腳本行為不變 | `model.ts`、`actor.ts` mountChat |
| `asks` | `{ <代號>: Ask }` | `{}` | 否 | 穩定 | 提示詞表,見下;每一筆另可寫 `look`(帶入或送出這句時先換成 `ai.looks` 的外觀,對話從空白開始)、`resultCue`(學員按套用、基底演完後發的互動代號 bw:cue) | `model.ts:140-145`;每一筆另可寫 `look`(帶入或送出這句時先換成 `ai.looks` 的外觀,對話從空白開始)、`resultCue`(學員按套用、基底演完後發的互動代號 bw:cue)、`cue`(回覆走完時發的代號)|
| `triggers` | `[{ on? , target?, ask? }]` | `[]` | 否 | 實驗 | 基底上哪個互動打開面板(`on` CSS 選擇器,連網頁 shadow root 都比;`target` 基底目標名稱);`ask` 指向 `asks` 代號,沒寫只打開面板。每筆要有 `on` 或 `target`,`ask` 要存在,否則 init 丟錯。0 份腳本用 | `model.ts:146-149`、`actor.ts:190-200` |
| `tools` | `[{ pane, label, icon?, when?, show?, panelShow?, actor?, dock?, props?, sync? }]` | `[]` | 否 | 穩定 | 浮動工具列,兩種:(1) 沒寫 `actor`:把基底(要有 `props.tabs`,即 env-tabs 類)的某個分頁改畫成浮在上面的面板(例如終端機),`pane` 要是基底的分頁 id、`tools` 之外要留一個分頁當首頁,否則 init 丟錯;(2) 寫了 `actor`(2026-12-17 新增,向下相容):**獨立工具**,面板裡掛另一位演員(`props` 是它的登場設定,例如 `editor` 的 `look: "vscode"`),`pane` 只是工具代號,基底可以是任何演員(包括沒有分頁的瀏覽器)。共同:`label` 必填、`pane` 不可重複;`icon`:`terminal`、`code`、`devtools`、`folder`(沒寫或其他 = `box`);`when`:CSS 選擇器,基底畫面看得到時圖示呼吸;`show`:CSS 選擇器,基底畫面看得到才顯示圖示與面板(沒寫一直顯示);`panelShow`:面板另外要看得到這個才畫出來(圖示照 `show`,沒寫同 `show`)。獨立工具專用:`sync` `{ 基底動作名稱: 工具演員的動作 }`,基底做那個動作時工具同步做指定的動作(時間同基底那一步、init 驗證兩邊的動作名稱),工具狀態有變時面板自動打開。`sync` 的值也可以寫成清單 `[{ when?, is?, step }]`:`when` 是基底做完那一步之後的狀態欄位(例如 then-now 的 `{ "mode": "frame", "framed": 2 }`),全部相等才算;`is`(2026-12-17 新增)是基底那一步的值,例如 browser `click` 的選擇器,等於它(寫清單 = 其中任一個)才算;第一個符合的 `step` 生效,沒有符合的就不動。獨立工具可以掛 `devtools`(`look: "panel"`,只畫開發者工具面板,見 README 演員表):基底 `click` 某個選擇器時,`sync` 讓面板選到對應節點,例如 `"sync": { "click": [{ "is": "#buy", "step": { "open": "buy" } }] }`。找不到 `actor`、`sync` 的名稱不對 → init 丟錯 | `model.ts:151-154`、`model.ts:70`、`actor.ts:65`、`actor.ts:85`、`actor.ts:284-288` |
| `place` | `"right"`｜`"center"` | `right` | 否 | 實驗 | AI 面板(與獨立工具面板)的水平位置:`right` 靠右浮在工具列旁;`center` 水平置中,兩側都讓出工具列的寬度,不和右側工具列重疊,基底不被擠。窄畫面(容器 ≤ 640px,底部抽屜)與手機不受影響。只有靜態 prop,沒有「中途切換」的動作。其他值 → init 丟錯 | `model.ts` initState、`actor.css`(`data-place`) |
| `sessions` | `boolean`｜`string[]` | 無(不顯示) | 否 | 實驗 | 面板左側顯示 claude-desktop 舊版的 session 側欄(重用它的 `.cd-sidebar`、`.sess` 標記與樣式,和 AI 面板同一個視窗)。`true`:側欄列出 `ai.title`(目前的 session,標示為選取)加 `ai.sessions`;字串陣列:其他 session 的名稱(等同 `ai.sessions`)。列可用鍵盤聚焦(`tabindex=0`、`role=button`)、有 hover 與聚焦樣式,點選不切換(要切換寫 `{ "ai": { "session": "名稱" } }`)。面板所在區域不到 760px(`SESSIONS_MIN_PX`)或手機窄版時不顯示,面板寬度在有側欄時加寬 | `actor.ts`(`data-sessions`)、`actor.css` |
| `toolbar` | `"used"` | 無(工具列一直都在) | 否 | 穩定 | `"used"`:浮動工具列等 AI 面板打開過(或已有對話)、或有獨立工具開著時才出現 | `actor.ts:291`、`model.ts:82-83` |

`Ask`(`asks.<代號>`;`model.ts:9-24`):

| 鍵 | 說明 |
|---|---|
| `prompt`(必填) | 帶進輸入框的提示詞;缺 → init 丟錯(`model.ts:142`) |
| `label` | 建議選項上的短字,預設用 `prompt` |
| `reply` | `claude-desktop` 的步驟陣列,只能是 `thinking`、`say`、`tool`、`edit`、`todos`、`ask`、`choose`、`mode`,其他 → init 丟錯(`model.ts:127`、`model.ts:143`)。`ask` 寫 `select` = 自動選;不寫 = 停在確認卡等學員按 |
| `result` | 送回基底的動作陣列(基底演員自己的動作)。每一筆的**動作名稱**在 init 驗證是基底的 kind,**值不驗證**(`model.ts:144`、`model.ts:135`) |
| `resultLabel` | 送回按鈕的字,預設「套用到畫面」 |
| `when` | CSS 選擇器:基底畫面看得到才列這個建議;沒寫則依觸發點自動判斷(沒有觸發點的一直列) |
| `cue` | 學員做完這一輪(回覆走完、確認卡都按過)時發 `bw:cue` 事件的代號(互動模式用) |

代號含 `@` 的是「步驟直接帶內容」的臨時提示詞,不列為建議(`model.ts:67`、`model.ts:199-205`)。

## 4. 動作(kinds / steps)

`KINDS` 共 7 個(`model.ts:114`)。學員按鈕與腳本走同一套(`actor.ts:395-420`,`data-t`:`af:open`、`af:ask:<代號>`、`af:close`、`af:send`、`af:apply:<代號>`、`af:choose:<n>`、`af:tool:<pane>`、`af:tool-close`)。

| 動作 | 欄位 | 時間(ms) | 前置條件 | 錯誤行為 | 狀態 | 依據 |
|---|---|---|---|---|---|---|
| `base` | 值:基底演員的一個動作(物件);`auto`(學員自己點的標記,腳本不用寫) | 該基底動作的時間(基底演員的 `duration`;內層若寫 `ms` 用內層的) | 值要是基底的動作 | 基底沒有這個動作 → 丟錯;基底 `apply` 的錯誤原樣丟出(帶步驟序號) | 穩定 | `model.ts:231-234`、`model.ts:135`、`model.ts:178-189` |
| `ai` | 值:`claude-desktop` 的一個步驟(`user`、`say`、`tool`…) | `ms ?? claude-desktop 的 duration(用空 props)` | 無 | **不驗證**值是不是 claude-desktop 的動作(`chatKindOf` 可能是 undefined) | 穩定 | `model.ts:235-240`、`model.ts:172-174`、`model.ts:301` |
| `aiOpen` | 值:`true`(打開,沿用已帶入的提示詞)、`"代號"`(打開並帶入提示詞)、或物件 `{ key, prompt, … }`(臨時提示詞) | 400 + 逐字打字時間(只有帶入新提示詞時;已帶入則 400) | 代號要在 `asks` | 代號不存在 → 丟錯;物件缺 `key` 或 `prompt` → 丟錯 | 穩定 | `model.ts:241-244`、`model.ts:304`、`model.ts:192-205` |
| `aiClose` | 值:`true` | 400 | 無 | 無 | 穩定 | `model.ts:245-246`、`model.ts:300` |
| `aiSend` | 值:`true`(送出已帶入的)、`"代號"`、或物件;`auto`(學員自己點的標記) | 帶入時間 + 350(按下)+ 300 + 每則回覆(各 + 300) | `true` 時要已有帶入的提示詞 | `true` 但沒有帶入 → 丟錯「目前沒有可用的提示詞」;代號不存在 → 丟錯。**重複送同一個代號不報錯**(`sent` 會有重複) | 穩定 | `model.ts:247-274`、`model.ts:310-315` |
| `aiApply` | 值:`true`(套用 `ready` 的那個)或 `"代號"` | `result` 全部基底動作的時間總和(至少 1) | 該 ask 有 `result`、已送出、尚未套用 | 沒有 `result`、還沒送出、已套用過 → 丟錯(每個代號只能套用一次) | 穩定 | `model.ts:287-294`、`model.ts:306` |
| `aiChoose` | 值:第幾個選項(`0` = 拒絕);`auto` | 之後的回覆各 + 300 | 目前停在確認卡 | 沒有等著按的確認卡 → 丟錯。`0`:這一輪到此為止,同一句可再交代 | 實驗(0 份腳本;README 動作表沒列,見第 8 節) | `model.ts:275-286`、`model.ts:303` |
| `aiLook` | 值:`ai.looks` 裡的外觀名稱 | 1 | 名稱必須是 `ai.looks` 的鍵 | 不是字串或沒有這個名稱 → 丟錯 | 實驗 | `model.ts` applyStep |
| `tool` | 值:`{ "<工具代號>": <工具演員的動作> }`(只能一個鍵;動作可帶 `ms` 覆寫長度) | `ms` 或工具演員自己的 `duration` | 代號是 `tools` 裡有 `actor` 的工具 | 代號不存在、不是單一鍵 → 丟錯;工具演員的 `apply` 錯誤原樣丟出;成功後面板打開(收掉 AI 面板與基底分頁工具) | 實驗(2026-12-17 新增) | `model.ts` applyStep |
| `toolOpen` | 值:工具代號 | 400 | 同上 | 代號不存在 → 丟錯 | 實驗 | `model.ts` |
| `toolClose` | 值:`true` | 400 | 無 | 無 | 實驗 | `model.ts` |
| `toolDock` | 值:工具代號;`ms`(選填,大於 0 的毫秒數,預設 700) | `ms` | 無 | 代號不存在、`ms` 不是正數 → 丟錯 | 實驗 | `model.ts`、`dock.ts` |
| `toolFloat` | 值:工具代號;`ms`(同上) | `ms` | 無 | 同上 | 實驗 | `model.ts`、`dock.ts` |

**停靠(`toolDock`、`toolFloat`,2026-12-18)**:獨立工具(`tools[].actor`)的面板平時浮在基底上方;`toolDock` 讓它從目前的浮動位置與大小,用動畫(FLIP:量起點與終點矩形,位置與寬高一起過渡,字級跟著放大)移到基底的展示區並長成那個大小,`toolFloat` 反向飛回浮動。規則:
- 展示區:flat 舞台是安全區 `.fs-safe`(已含 `safeArea.maxWidth`、`inset` 與右側工具列預留 `reserve.tools`);非 flat 是基底 host(`.af-base-host`)的範圍,再扣掉右側工具列的寬;窄畫面(外框寬度 640px 以下的底部抽屜)是整個基底區。
- 停靠後面板蓋在基底上面,基底只是被遮住,不位移、不縮放、不重排(浮動的用意是不影響基底)。
- 時間軸:狀態由動作決定(`state.docked`),動畫進度只看這一步已過的毫秒(`dockProgress`),不靠 CSS 計時器,拖時間軸回放正確;`durationOf` 把 `ms` 計入。面板原本沒開時,`toolDock`、`toolFloat` 會順便打開它並直接是目標狀態(沒有飛行動畫,只淡入)。`prefers-reduced-motion: reduce` 時直接切換。
- 一開始就停靠(常駐):獨立工具寫 `"dock": true`(只有 `actor` 的工具、最多一個),初始狀態就是面板開著且停靠在展示區(`panel`、`docked` 的初值),不需要 `toolDock`。型別不是布林、超過一個 → init 丟錯。
- 停靠是工具自己的狀態:收起面板(`toolClose`)會一起清掉停靠;換成別的面板時仍記得。**停靠中的工具和 AI 面板共存**:AI 面板打開(`ai`、`aiOpen`、`aiSend`、`aiChoose`)不收起停靠中的工具面板,AI 面板浮在它上面(停靠面板 z-index 4 < AI 面板 5);AI 面板收起後它仍在基底。對停靠中的工具,`tool` 動作也不關閉 AI 面板。浮動(沒停靠)的工具面板維持以前的規則:與 AI 面板同時間只開一個。
- 停靠中的面板常駐:不顯示關閉鈕(✕),`af:tool-close` 不做事;收起只由腳本的 `toolClose`、`toolFloat`。
- 工具列:停靠中(面板開著且在基底裡)的工具,圖示用綠色底標示(`data-docked="true"`,不同於一般、呼吸、選中),`aria-disabled="true"`、`tabindex=-1`(不可聚焦)、游標是預設箭頭、沒有 hover 效果;按它不做任何事(`press` 回 null)。放開只由腳本的 `toolFloat` 觸發,學員不能用工具列放開;其他工具圖示照舊。關閉鈕(✕)仍可收起面板(同時清掉停靠)。
- 面板內字級:裡面的演員依面板寬高倍率放大(取寬高比例小的),用 em 與容器查詢的演員(例如 editor 的 `look: vscode`)放大後版面不會爆。

- 面板與工具面板同時間只開一個:`ai`、`aiOpen`、`aiSend`、`aiChoose` 前若有工具面板開著,自動先把基底切回首頁(`model.ts:228`)。
- `aiSend` 的時間表(`model.ts:309-315`):帶入提示詞(`type` 逐字、`auto` 550、`ready` 150)→ 按下送出 350 → 停 300 → 逐則回覆(`ai.cps` 不影響,見第 8 節)。
- 共同欄位 `ms` 覆寫整步長度(舞台:`../../stage.ts:436`)。
- 所有欄位都不在頂層 `steps` 驗證範圍內:scripts 把它們寫在 `demo[].do[]`,每項還帶播放器讀的 `at`。

## 5. 目標(targets)

| 目標 | 解析結果 | 何時存在 | 依據 |
|---|---|---|---|
| `window` | 演員根元素 | 一直 | `actor.ts:426` |
| `tool:<工具代號>` | 獨立工具的面板元素 | 有該工具時 | `actor.ts` target |
| `tool:<工具代號>:<目標>` | 轉給該工具演員的 `target()`(例如 `tool:code:caret`) | 依工具演員 | `actor.ts` target |
| `fab` | 浮動按鈕 | 一直 | `actor.ts:427` |
| `panel` | AI 面板 | 一直(收合時隱藏) | `actor.ts:428` |
| `prompt` | 輸入框 `.cd-input` | 一直 | `actor.ts:429` |
| `send` | 送出鈕 | 一直(可按時才有 `data-t`) | `actor.ts:430`、`actor.ts:131-148` |
| `apply` | 「套用到畫面」按鈕 | 有可套用的結果時 | `actor.ts:431` |
| `base:<基底的目標>` | 轉給基底演員的 `target()` | 依基底 | `actor.ts:432` |
| 其他名稱 | 轉給 AI 對話裡 claude-desktop 的 `target()` | 依該演員 | `actor.ts:433` |

- 所以 `targetsOpen: true`(最後一條是開放的)。
- 基底的浮空按鈕(`controls()`,例如 `then-now` 的「繼續看」`next`)原樣帶出,在 checkpoint 選項的 `target` 寫 `代號:next`,不經 `target()`(`actor.ts:422-424`;`pub/l0/0.intro.json` 的 `lab:next`)。按下後走 `press`,轉給基底(`actor.ts:417`)。

## 6. 狀態與 init/apply

`AiFloatState`(`model.ts:88-110`):

| 欄位 | 內容 |
|---|---|
| `base` | `{ actor, props, start, log }`:基底的起始狀態,與「基底演過的每一步」(`kind`、`step`、`prev`、`state`、`dur`)的記錄,**基底的狀態是從 `log` 最後一筆往回推**(`baseState`,`model.ts:176`) |
| `asks` | 腳本的 `asks` 加上步驟帶內容登記的臨時提示詞(`register`);每一筆另可寫 `look`(帶入或送出這句時先換成 `ai.looks` 的外觀,對話從空白開始)、`resultCue`(學員按套用、基底演完後發的互動代號 bw:cue)、`cue`(回覆走完時發的代號)|
| `open`、`pending`、`chat`、`sent`、`ready`、`applied` | 面板開關、已帶入未送出的代號、對話、已送出代號、有結果可送回的代號、已套用代號 |
| `closedAt` | 按收合時基底演到第幾步(基底的 `base:ask` 用) |
| `from` | 最後一個動作從哪裡開始新增(進場動畫用):`chat`、`log`、`open`、`lead`(`type`/`auto`/`ready`) |
| `byLearner`、`flow`、`queue` | 最後一個基底動作是學員點的;學員送出的那一輪代號;停在確認卡時還沒演的回覆 |
| `float` | 浮動工具分頁代號與首頁 |
| `tools`、`panel` | 獨立工具各自的 `{ actor, props, start, sync, log }`(`log` 每筆帶 `ref`:跟著基底紀錄的第幾筆,`null` 是工具自己的動作),與目前開著面板的工具代號;畫面依基底演到哪一筆(`baseFrameAt` 的 `last`、`q`)或工具自己動作的進度算(`toolFrameAt`)。`from.panel`、`from.tool` 供開關動畫與工具自己的動作進度用 |

- 沒有 `temp`(它用 `flow`/`queue`/`pending` 等持續欄位)。舞台 `hide` 會多塞一個空的 `temp`(`../../stage.ts:428`),無影響。
- init(`model.ts:137-170`)驗證:`base.actor`、`asks.*.prompt`、`reply` 動作種類、`result` 動作名稱、`triggers`、`tools`(見第 3 節)。
- `duration` 用 `prev ?? initState(props)` 重算(`model.ts:299`),拖曳與重排版時不依賴上一次渲染。
- **畫面看上一次的 closure 變數,不是純時間函式的部分**(`actor.ts:169-176`、`actor.ts:276`、`actor.ts:306-394`):`state`、`menu`、`busy`、`told`、`autoSent`、`asked`(基底發的 `base:ask` 事件)、`logShown`、`watched`。`render` 還會用 `setTimeout` 對外發 `ai:state`、`bw:cue` 事件與自動 `press('af:send')`(`actor.ts:374-393`),這些是互動模式的橋接,不影響單純播放;重新掛載時由狀態重算。
- `interrupts(step)`(學員的這一步要不要停影片)讀模組層級的 `baseInterrupts`(`actor.ts:37-42`、`actor.ts:440`),由 `mount` 註冊基底演員的 `interrupts`(`actor.ts:50`),拿不到 props。
- 基底的 `float` props 由外框注入(`actor.ts:85`):基底必須支援它(env-tabs)。

## 7. 最小範例

```json
{
  "title": "浮動 AI 範例",
  "cast": {
    "a": {
      "actor": "ai-float",
      "place": "full",
      "props": {
        "base": { "actor": "browser", "props": { "look": "card", "site": "v3", "url": "example.com" } },
        "ai": { "title": "AI 助手", "button": "交給 AI" },
        "asks": {
          "redo": {
            "label": "請 AI 改這一頁",
            "prompt": "幫我把這一頁改清楚一點。",
            "reply": [{ "say": "改好了,按下面的按鈕套用。" }],
            "result": [{ "site": "v4" }],
            "resultLabel": "套用到網頁"
          }
        }
      }
    }
  },
  "steps": [
    { "aiOpen": "redo", "narration": "請 AI 幫忙。" },
    { "aiSend": true },
    { "aiApply": true }
  ]
}
```

(`browser` 的 `site`/`url` 以該演員的規範為準。)

## 8. 隱性依賴與危險點

第 7 節檢查清單(`../INTERFACE-POLICY.md:190-199`)逐項結果:

- [通過] 程式與 CSS 沒有課程字串(`actor.ts`、`model.ts` 無店名、人名、課程文字)。
- [通過] 沒有依課程或 cast 代號分支;預設是通用的空狀態(`asks`、`triggers`、`tools` 都預設空)。
- [注意] 固定介面文字:「交給 AI」(預設,可由 `ai.button` 換)、「AI 對話」「浮動工具」「收合」「展開工具列」「送出」「點這裡挑要交代的事」「套用到畫面」(`actor.ts:62-70`、`actor.ts:141`、`actor.ts:281`、`model.ts:245`)只有按鈕字與輸入框 placeholder(`ai.labels.placeholder`,`actor.ts:99`)可換,其他寫死中文。
- [通過] 動作是操作(`aiOpen`、`aiSend`、`aiApply`…)。
- [通過] 演員名稱不含課程編號。
- [注意] 其他程式依賴它的名稱與 DOM:`StaticActor.tsx:272`、`:939` 寫死 `ai-float`;`browser/actor.ts:590-591` 與 `ads-console/actor.ts:235-236` 用 `.A-ai-float`(根元素 class)判斷;`studio/interactive/cursor.ts:88` 引用 `model.ts` 的 applyStep 規則。改名或改 class 前要同步。

腳本與程式落差、悄悄改變畫面的寫法:

1. **`ai.cps` 不影響 ai-float 的時間表**:`chatStepMs` 以空 props 呼叫 `claudeDesktop.duration`(`model.ts:174`),`typeMs`(`model.ts:126`)同;但 `ai` 整包(含 `cps`)仍交給 claude-desktop 掛載(`actor.ts:88-89`)。腳本 `draft/launch/1.5`、`1.6`、`1.7` 寫 `ai.cps.user: 18`,時間表仍用預設 14(實際畫面是否錯位待確認,取決於 claude-desktop 渲染時用 `ev.dur` 還是它自己的 cps)。
2. **`when`、`tools[].when`、`triggers[].on` 的 CSS 選擇器 init 不驗證**:寫錯在 `render` 才丟 `SyntaxError`(`actor.ts:218`、`actor.ts:225`、`actor.ts:287`),不是載入時錯誤。選擇器直接寫基底內部的 DOM(`.ad-app[data-round="0"]`、`.page[data-bw-stage="auth"]…`、`#guide[data-bw-stage="plan"]`、`.site-header`、`.code.ready`,`full-course/27.4-ai.json` 等),基底改了 class 或 data 屬性就悄悄不列(沒有報錯)。這是腳本與基底之間沒有明文的介面。
3. **`result` 寫錯值時「套用」鈕悄悄消失**:`footHtml` 用 `doable()` 試跑,失敗一律吞掉(`actor.ts:179-186`、`actor.ts:245`);init 只驗證動作名稱,不驗證值(`model.ts:144`)。學員模式下按鈕不出現,沒有錯誤。腳本用 `aiApply` 時才在載入就報錯。
4. **提示詞代號含 `@` 不會被列為建議**(`model.ts:67`),因為 `@` 是臨時提示詞的 `key`(`id@seq`)的記號;`asks` 的代號不要用 `@`。
5. **`ai` 步驟與 `asks` 以提示詞「全文相同」關聯**:腳本直接寫 `{ "ai": { "user": "…" } }` 之後,下一個 `ai` 步驟會把「`prompt` 與那句話完全相同、尚未送出的 ask」標為已送出(`model.ts:236-239`)。兩邊文字差一個標點就不會關聯,建議選項會再列出來(不報錯)。
6. **`aiSend` 的學員旗標 `auto` 改變語意**:`auto: true` 時 `ask` 的 `select` 被丟掉、只演到第一張確認卡、並設定 `flow`(`model.ts:252-271`)。腳本一般不寫 `auto`(寫了和學員自己點的行為一樣),它是公開欄位但不屬於腳本介面。
7. **`ai.look` 被 `card` 覆蓋**;`ai.try` 型別上被排除(`model.ts:78`),實際上沒被擋,會傳給 claude-desktop(README 說不支援)。
8. **`tools` 的 `icon` 寫成 `terminal`、`code`、`devtools`、`folder` 以外的值**:`ICONS[t.icon ?? 'box']`(`actor.ts:26`、`actor.ts:65`)取不到 → 圖示位置顯示 `undefined`(不報錯)。`tools` 只能用在基底有 `props.tabs` 的演員,且至少留一個非工具分頁(`model.ts:152-154`),其他基底丟錯。
9. **`aiApply` 只能一次、`aiSend` 不限次數**:同一代號再 `aiApply` 丟錯(`model.ts:292`);重送同一個代號不報錯,`sent` 重複(`model.ts:270`),`ready` 在已套用時不再設。
10. **內層與外層 `ms`**:`base` 步驟的 `ms` 若寫在內層(`{ "base": { …, "ms": 800 } }`)用於基底演出的長度(`model.ts:183`);寫在外層是整步長度(舞台,`../../stage.ts:436`)。兩處不同。
11. **`aiChoose` 在 README 動作表(`../../README.md:995-1002`)沒有列**,但程式有(`model.ts:114`)也在 `actor.ts:4` 的檔頭;腳本沒用。
12. **統計與檢查工具看不到 `demo[].do[]`**:實際動作(`aiOpen` 23 次…)都在 `demo[].do[]` 裡,頂層檢查只看到 1 步;工具不往內檢查(`../INTERFACE-POLICY.md:179`),`do` 項的 `at` 欄位屬播放器。介面異動時要另外用文字搜尋 `aiOpen|aiSend|aiApply|aiClose|"ai"|"base"`。
13. **`asks[].cue` 與 `bw:cue` 事件**:`cue` 的字串由互動模式的 `cue` 清單解讀(README `:1042` 附近),演員只負責發事件(`actor.ts:382-384`);代號寫錯不報錯。
14. **`triggers` 之外還有「基底主動提問」協定**:基底根元素發 `base:ask`(README `:1004`)就能打開面板;`ads-console` 是唯一用這個協定的基底;判斷依據是基底 kinds 裡有沒有以 `AskClose` 結尾的動作(`actor.ts:221`、`model.ts:54-58`)。

### 待確認

- 另一位作者正在改此演員,上面行號、狀態、第 3 節「穩定/實驗」都可能已變,待定稿後重核。
- `ai.cps` 的實際影響(第 8 節 1)。
- `ai` 步驟值不驗證時(`model.ts:301` 的 `chatStepMs(undefined kind)`)的錯誤行為。
- `stage.ts` 對 `show`/`hide` 帶動作的時間:ai-float 是否支援(`kinds` 衝突檢查在 `../../stage.ts:426`)。

## 9. 異動紀錄

- 2026-12-18:(1) `asks.*.result` 可以寫 `{ "tool": { "<工具代號>": <工具演員的動作> } }`,按套用時那個工具演出結果、面板打開,時間算上工具的動作;init 驗證工具存在、動作名稱對。(2) 學員按獨立工具面板上的 `data-t` 按鈕時,`press` 先問各工具演員的 `press`,轉成 `{ "tool": { 代號: 動作 }, auto: true }`(例如 editor 的原始檔控制按鈕);基底的 `press` 在後。(3) 新增 `cursor()`(虛擬滑鼠):`aiOpen` → `fab` pointer;`aiSend` → `prompt` text、`send` pointer;`aiApply` → `apply` pointer。(4) 移除 `avoid`、`tools[].avoid`(`shrink`):浮動面板只浮在基底上方、不影響基底,不留相容分支。拿掉 `dockRoom`、`dockScale`、`--af-dock-r/-b/-k`、`.af-wrap[data-avoid]` 與相關 CSS;腳本仍寫 `avoid` 會被 check-script-interface 報「unknown-prop」。(flat 舞台右側工具列預留 `--fs-tools` 不受影響。)

- 2026-12-18:`base` 改為選填,沒寫時預設基底是 `mac-screen`(擬真 macOS 桌面,`../mac-screen/INTERFACE.md`);已有明確基底的腳本不受影響。其 Dock 與選單列不是按鈕,工具列避讓不受影響;桌面圖示與選單列右側靠 `--af-reserve-base` 讓出浮動工具列。

| 日期 | 版本 | 說明 |
|---|---|---|
| 2026-12-18 | — | 新增 `tools[].dock: true`(一開始就停靠並開著,常駐);停靠中的工具與 AI 面板共存(AI 面板打開不再收起它、`tool` 動作不關 AI 面板),停靠中不顯示關閉鈕。 |
| 2026-12-18 | — | 新增停靠:動作 `toolDock`、`toolFloat`(值是獨立工具代號,可加 `ms`),面板用動畫飛到基底展示區並長成該大小、再飛回浮動;狀態 `docked`、動畫資訊 `from.dock`;純函式在 `dock.ts`(`dockRect`、`lerpRect`、`dockFontScale`、`dockProgress`)。停靠中的工具列圖示標色、不可點(`toolDocked`),放開只由腳本。 |
| 2026-12-17 | — | 初版規範(改動中,待定稿):依 `actor.ts`、`model.ts` 現況整理,未改程式 |
| 2026-12-17 | — | 外觀:右側工具列按鈕平時一律不填色(只有圖示線條),對應的面板開著(`aria-expanded="true"`:AI 面板、基底分頁工具、獨立工具)才填深色圓底、圖示反白;展開/收合箭頭不屬於面板,永遠不填色。拿掉原本「交給 AI」平時填黑底的畫法 |
| 2026-12-17 | — | 新增獨立工具:`tools[]` 可寫 `actor`/`props`/`sync`(面板裡掛另一位演員,基底不需要有分頁),`show`、`panelShow`(選擇器控制圖示與面板),圖示 `code`;新動作 `tool`、`toolOpen`、`toolClose`;新目標 `tool:*`。沒寫 `actor` 的 `tools` 行為不變 |
| 2026-12-17 | — | flat 舞台(腳本 `"stage": "flat"`)有 ai-float 時,頁面不限制最大內容寬(基底撐滿視窗寬),工具列的位置與 `--af-reserve` 的算法沒有改變(貼視窗右緣、面板讓開) |
| 2026-12-17 | — | 新增 `place`(`right`｜`center`:面板水平置中)、`sessions`(面板左側 session 側欄,重用 claude-desktop 的側欄)。安全區:flat 舞台下右側工具列與面板留在 `.fs-safe` 內(拿掉往視窗右緣挪的算法,基底仍撐滿、`--af-reserve-base` 照舊讓出膠囊寬度);非 flat 舞台維持原本往外挪的算法。舊 2026-12-17「貼視窗右緣」那一筆作廢 |
| 2026-12-18 | — | 右側工具列的空間改由 flat 舞台統一保留:頁面根節點 `.fs-root` 的 `--fs-tools`(= `--fs-tools-w` × `--fs-tools-on`)讓 `.fs-safe` 右側讓出工具列的寬(收合膠囊寬 + 14px),工具列貼在安全區右緣外的那一條;ai-float 量到寬度寫回 `--fs-tools-w`(量到之前用 `flatStage.css` 的預設 62px,工具列 `display: none` 時為 0)。基底、面板與同場的其他演員(browser、claude-desktop、then-now…)拿到的安全區已不含工具列,所以 flat 下 `--af-reserve` 固定 `1em`、`--af-reserve-base` 為 `0px`(不重複讓位);`avoid: shrink` 的 `--af-dock-r/b` 與窄畫面(安全區 < 640)底部抽屜行為不變。腳本可寫 `safeArea.reserve.tools: "none"`(需 `"stage": "flat"`)不保留:工具列壓在安全區內,`--af-reserve`、`--af-reserve-base` 回到量工具列寬度的舊值讓基底與面板自己避開。縮放舞台(明寫 `"scaled"`、直式錄影)仍用視窗右緣往外挪的算法。上方 2026-12-17 兩筆「`--af-reserve-base` 照舊讓出膠囊寬度」作廢 |
| 2026-12-18 | — | 手機窄版(容器 ≤ 640px)AI 面板改為近滿高的底部面板(高 `calc(100% - 3.5em)`、離底 0.5em、四角圓角、最小 17em,頂端留一截,內容捲動、輸入列在底);獨立工具面板仍 82%。AI 面板浮在停靠的工具上面(不讓出停靠區高度、不縮小停靠的 VS Code;面板四角圓角與陰影)。手機版 `.ios` 的模型晶片與資料夾晶片改為顯示(小字、可換行)。面板標題 `.cd-sessTitle`、路徑 `.cd-sessMeta` 單行省略(nowrap + ellipsis)。桌機(容器 > 640px)面板開關動畫完全不變(淡入淡出 + translateY 2em,`ENTER_MS` 260ms),面板常開並存。**只有手機窄版(容器 ≤ 640px)**:(1) 收起(`aiClose`、`aiApply`)改為 easeIn 往右滑出並淡出(`EXIT_MS` 280ms,退完才 `visibility: hidden`);(2) AI 面板開著時**自動滑出滑回**,由「最近一步的種類」決定(純函式 `awayAt`,state 的 `from.cat`/`from.prevCat`):`ai`、`aiOpen`、`aiSend`、`aiChoose`、`aiLook` = 聊天,面板在前;`tool`、`toolDock`、`toolFloat`、`toolOpen`、`base`、`aiApply` 等 = 基底/工具在演,面板退到右側(`translateX` 到 110% 加淡出,退開時 `inert`)。種類換的那一步才演動畫(退開 `EXIT_MS` easeIn、滑回 `ENTER_MS` easeOut,起訖在步驟開頭,長度取 min(動畫, 步驟長度)),同類連續的步驟之間不重複。腳本不用改,`durationOf` 與事件順序與桌機完全相同(narrow 只進姿態函式、不進時間表)。動畫由 local 時間算,seek 得到中間狀態。`.af-wrap` 改 `overflow: visible`、`.af-base` 改 `clip-path: inset(-4em)`,不再用 `overflow-clip-margin`(Safari 不支援,工具列畫在 wrap 右緣外會被整條裁掉)。互動模式 attend 不再對已停靠的工具鈕(`[data-docked="true"]`)畫光圈 |
| 2026-12-17 | — | 獨立工具可掛 `devtools`(`look: "panel"`):新圖示 `devtools`;`sync` 清單項目新增 `is`(比對基底那一步的值,例如 click 的選擇器) |

## 機器可讀規範(給 check-script-interface.mjs)

```interface-spec
{
  "actor": "ai-float",
  "status": "pending",
  "props": {
    "base": "stable",
    "ai": "stable",
    "asks": "stable",
    "triggers": "experimental",
    "tools": "stable",
    "toolbar": "stable",
    "place": "experimental",
    "sessions": "experimental"
  },
  "propsOpen": false,
  "stepFields": ["at"],
  "kinds": {
    "base": { "status": "stable", "fields": ["auto"] },
    "ai": { "status": "stable", "fields": [] },
    "aiOpen": { "status": "stable", "fields": [] },
    "aiClose": { "status": "stable", "fields": [] },
    "aiSend": { "status": "stable", "fields": ["auto"] },
    "aiApply": { "status": "stable", "fields": [] },
    "aiChoose": { "status": "experimental", "fields": ["auto"] },
    "aiLook": { "status": "experimental", "fields": [] },
    "tool": { "status": "experimental", "fields": [] },
    "toolOpen": { "status": "experimental", "fields": [] },
    "toolClose": { "status": "experimental", "fields": [] },
    "toolDock": { "status": "experimental", "fields": ["ms"] },
    "toolFloat": { "status": "experimental", "fields": ["ms"] }
  },
  "targets": ["window", "fab", "panel", "prompt", "send", "apply", "base:*", "tool:*"],
  "targetsOpen": true
}
```
