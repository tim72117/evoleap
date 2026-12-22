# claude-desktop 介面規範

> 狀態:改動中,待定稿(以程式現況為準)    規範依據:actor.ts / try.ts / actor.css / lang/*.json(行號以撰寫當時為準;另一位正在改 actor.ts,行號容易漂移)

## 1. 用途

仿 Claude 桌面版(Code 分頁)與 card 版(iOS / macOS 網頁大小)的 AI 對話畫面:演出使用者輸入、思考、回覆、工具、改檔、待辦、確認提示、多 session、跨 session 訊息;`look: "card"` 加 `props.try` 時學員可以接手操作。依據 `actor.ts:1-50`。

## 2. 使用概況

統計日 2026-12-17,本機資料庫 389 份腳本,含草稿;排除 tech-news 宣傳片後 37 份(含 tech-news 共 44 份)。

- cast 項數 46(含 tech-news),步驟 725。cast 另帶 `place` 46、`hidden` 41、`parts` 13、`tab` 2。
- 腳本數(排除 tech-news 37 份):user 35、say 33、thinking 29、tool 27、ask 21、edit 19、choose 18、state 7、session 7、todos 5、menu 4、fork 4、newSession 2、mode 2、tell 2、panel 1、remote 1、modeMenu 1;步驟帶 `in` 的 2 份。
- 動作使用次數(44 份):say 132、user 129、tool 112、thinking 103、ask 67、edit 47、choose 46、state 21、session 18、todos 15、tell 10、newSession 5、menu 6、fork 6、mode 5、panel 1、remote 1、modeMenu 1。
- props 使用(排除 tech-news 37 份):folder / branch / mode 37、title 36、sessions 33、labels 26、dark 6、look 3、cps 2、lang 1(en 版 2 份)、try 1。`model`、`plain`、`noframe` 沒有腳本在用。
- 有 2 個 claude-desktop 的腳本:2 份(`l0/0.0-tools` 與其 en 版),這時每步要寫 `on`。

## 3. props(登場設定)

| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| title | string | `lang` 檔的 `title`(zh-TW:「新的 session」之類,見 lang/zh-TW.json) | 否 | 穩定 | 第一個 session 的名稱(側欄、標題)。`on`/`in`/`session` 都用這個名字指它 | `actor.ts:218`、`:330` |
| folder | string | `~/projects/demo` | 否 | 穩定 | 資料夾路徑,只顯示最後一段;標題列副標顯示完整路徑 | `actor.ts:194`、`:481`、`:829` |
| branch | string \| null | `main`(不寫是 `main`,不是不顯示) | 否 | 穩定 | git 分支;`null` 不顯示分支 | `actor.ts:195`、`:221` |
| mode | `auto`\|`ask`\|`plan`\|`accept` | `auto` | 否 | 穩定 | 起始權限模式(chip 文字:Auto/Manual/Plan mode/Accept edits) | `actor.ts:197`、`:203` |
| model | string | `Opus 5.5` | 否 | 實驗 | 輸入框的模型標籤;沒有腳本在用 | `actor.ts:196`、`:485` |
| sessions | string[] | `[]` | 否 | 穩定 | 側欄其他 session 名稱(排在 title 之後) | `actor.ts:222`、`:330` |
| lang | string | `zh-TW` | 否 | 實驗 | 介面語言,檔名 = `lang/<語言>.json`(現有 `zh-TW`、`en`);沒有的語言在 init 丟錯 | `actor.ts:82-90`、`:329` |
| labels | `{new,recent,placeholder,thinking}` 部分 | 取自 lang 檔 | 否 | 穩定 | 個別覆寫介面文字;其他鍵被忽略 | `actor.ts:138`、`:223` |
| cps | `{user,say}` 部分 | `{user:14, say:45}` | 否 | 穩定 | 打字 / 回覆速度(字/秒);**會改變 duration** | `actor.ts:199`、`:224`、`:409`、`:411` |
| dark | boolean | false | 否 | 穩定 | 深色 | `actor.ts:200`、`:456` |
| noframe | boolean | false | 否 | 實驗 | 去掉視窗圓角與陰影;沒有腳本在用 | `actor.ts:201`、`:457` |
| look | `"card"` | 無 | 否 | 穩定 | 網頁大小呈現(不畫側欄、窗欄、分頁;手機寬度畫 iOS 版,否則 macOS 版)。其他值在 mount 丟錯 | `actor.ts:446-449`、`:617-625`;`actor.css:345` |
| plain | boolean | false | 否 | 實驗 | 配 card:通用 AI 對話,不畫產品分頁(devtools 內嵌的 AI 面板用);腳本沒有直接用 | `actor.ts`、`actor.css` |
| chat | boolean | false | 否 | 實驗 | 聊天模式(Chat 分頁)起始就開:同一個 Claude 桌面視窗,標題列分頁選在 Chat,外框、標題列、分頁列都不變;內容區換聊天版(chat.css 的 `.A-claude-chat`:使用者氣泡、✻ 回覆、圓角輸入框,不顯示資料夾、分支、權限模式),模型名預設 `Sonnet 5.5`、輸入框提示預設「和 Claude 聊聊…」(提示只在 zh-TW 生效;`model`、`labels.placeholder` 蓋得掉)。固定 card。之後用 `chatMode` 動作就地切換 | `actor.ts` mount chatView |
| meeting | `{open?,title?,me?,people?:[{name,role?,claude?,external?}],notesTitle?}` | 週會;people 預設 小明、Claude、小美(external);notesTitle 預設「<title> Meeting Notes」 | 否 | 實驗 | 會議視圖的設定:側欄標題、逐字稿/聊天的人名檢查(who、sees 要在 people 裡)、External 標籤(`external`)、頭像是名字首字圓形。`open: true` = 一開始就是會議視圖(浮動矩形出現時不必等 `meet` 動作)。Meet 通話畫面(三格、說話者、參與者面板)不在這裡,見 `meet-call` 演員 | `meeting.ts` |
| try | `{tasks:[{prompt,flows,then?}], blank?}` | 無 | 否 | 實驗 | 學員可操作(要 `look: "card"`);只有 1 份腳本在用。見第 6、8 節 | `actor.ts:450-453`;`try.ts:10-12`、`:98-112` |

側欄左下角帳號固定 `evoleap`,不能用 props 改(`actor.ts:469`)。

## 4. 動作(kinds / steps)

所有動作都可再加 `"in": "session 名稱"`(見第 8 節);共同欄位略。duration 欄是 `actor.ts:403-422` 的算法;`ms` 覆寫整個長度(`stage.ts:436`)。

| 動作 | 欄位 | 時間(ms) | 前置條件 | 錯誤行為 | 狀態 | 依據 |
|---|---|---|---|---|---|---|
| user | `user` 文字(支援 `` `碼` ``、`**粗體**`、換行) | `字數/cps.user*1000 + 450` | 無 | 無檢查 | 穩定 | `:409`、`:642-655` |
| thinking | `thinking` 為 `true` 或字串(字串即顯示文字) | 固定 1500 | 無 | 無檢查 | 穩定 | `:410`、`:657-663` |
| say | `say` 文字(`` `碼` ``、`**粗體**`、空行分段),逐字出現 | `max(300, 字數/cps.say*1000)` | 無 | 無檢查 | 穩定 | `:411`、`:665-668` |
| tool | `tool` 名稱、`arg`、`result`(完成後的字,預設 lang 的 done)、`out`(完成後的輸出)、`tone: "err"` | Bash 1400,其他 700 | 無 | 無檢查;工具名不在圖示表時用圓點圖示、名稱照原樣顯示 | 穩定 | `:412`、`:539-546`、`:210` |
| edit | `edit` 檔名、`lines: [[行號\|null, "+"\|"-"\|" ", 文字],…]` | `300 + 行數*110` | 無 | 畫面只畫摘要列(檔名與 +/− 行數,由 lines 算出),不畫行號與逐行 diff;`lines` 缺少時 duration 算不出,載入就是 TypeError(`.length`) | 穩定 | `:413`、`:547-559` |
| todos | `todos: [[文字, "pending"\|"doing"\|"done"],…]` | 350 | 無;同一 session 第二次 todos 更新同一張卡(不新增) | 無檢查 | 穩定 | `:414`、`:678-685` |
| ask | `ask` 指令/檔名、`q`、`where`、`preview`、`note`、`options`(預設 lang 的三個,第 0 個是拒絕)、`select`、`denied`、`approve` | 有 `select` 2400;沒有 900 | 無;沒有 `select` 時停住,下一步要 `choose` | 無檢查(見第 8 節:索引超出範圍到畫面才丟錯) | 穩定 | `:415`、`:686-702`、`:213` |
| choose | `choose` 選項索引、`hover: number[]`(滑鼠先停過的選項) | `choosePlan.dur`:無 hover 1750,每多一個 hover 加 1250 | 要有尚未回答的 ask(同 session) | 沒有待答的 ask 時悄悄略過,不報錯 | 穩定 | `:234-243`、`:416`、`:703-720` |
| mode | `mode` 為 auto\|ask\|plan\|accept | card 1300,否則 300 | 無 | 無檢查(未知值直接顯示原字串) | 實驗(2 份腳本) | `:417`、`:721-723` |
| chatMode | `chatMode` 為 true|false | 1 | 要 `look: "card"`(`chat: true` 起始自帶 card) | 非 card 時畫面重播丟錯 | 實驗 | 同一個實例上就地切換:true 把標題列分頁從 Code 切到 Chat 並換聊天版內容區與模型名、輸入框提示,false 切回 Code;不重掛、對話內容與輸入狀態不動;後面的 `chatMode` 蓋掉前面的,沒寫時以 `props.chat` 為準 | `actor.ts` paint |
| modeMenu | `modeMenu: true`(card 才有畫面) | 900 | 無 | 非 card 時不報錯也沒畫面 | 實驗(1 份) | `:418`;`try.ts:81` |
| newSession | `newSession` 名稱、`branch`(沒寫沿用 title 的 branch) | 1500(滑鼠) | 名稱不得重複 | 重複丟錯「已經有叫…的 session」 | 穩定 | `:346-350`、`:745-753` |
| session | `session` 名稱 | 1500(滑鼠) | 名稱要存在 | 不存在丟錯並列出現有 session | 穩定 | `:351-353`、`:754-759` |
| menu | `menu` 名稱 | 1500(滑鼠) | 名稱要存在 | 同上;選單開著時下一步必須是 fork,否則丟錯 | 穩定 | `:344`、`:354-358`、`:760-765` |
| fork | `fork` 新名稱、`branch`(沒寫沿用來源) | 1500(滑鼠) | 前一步要是 menu | 沒開選單丟錯;重複名稱丟錯 | 穩定 | `:359-364`、`:766-788` |
| state | `state` 為 run\|ok\|wait\|idle | 1 | 無 | 無檢查 | 穩定 | `:408`、`:732-734` |
| tell | `tell` 對象 session、`message`、`open` | 1100 | 對象要存在、不能傳給自己、`message` 非空 | 以上都丟錯 | 實驗(2 份) | `:374-380`、`:419`、`:735-744` |
| panel | `panel: true` | 1500(滑鼠) | 無 | 無 | 實驗(1 份) | `:365-366`、`:724-727` |
| remote | `remote: true` | 1500(滑鼠) | 要先 panel | 沒 panel 丟錯 | 實驗(1 份) | `:367-369`、`:728-731` |
| sideMore | `sideMore`:true(More 列選中、浮動選單展開:Scheduled、Meetings Beta、Explore Beta、Edit sidebar…)\|false(收起);選填 `hover`(選單項目停住)、`pick`(`"Meetings"` 等:滑鼠按 More、選單展開、移到該項按下;Meetings 接著進會議頁) | 有 pick 2600(滑鼠);否則 400 | 無;沒開頁時自動畫成「側欄 + 空對話」 | hover/pick 不在 Scheduled、Meetings、Explore、Edit sidebar 丟錯 | 實驗 | `meeting.ts` |
| meetHome | `meetHome`:true(開會議頁 claude.ai/meetings:導覽側欄對話/專案/成品/會議、標題、即將開始/過去的會議分頁)\|false(關);選填 `tab` | 400 | 無;會議頁優先於會議視圖 | 非布林、tab 不合法丟錯 | 實驗 | `meeting.ts` |
| meetList | `meetList:[{title,time?,end?,day?,source?,people?:[名],status?}]`(逐列長出)、`tab`(預設 upcoming,寫了就順便切到該分頁)、`connected`(true 顯示「已連接 Google 行事曆 ✓」,false 顯示連接按鈕) | 400+列數×300 | 每列要有 title | 否則丟錯;沒開 meetHome 時自動打開會議頁 | 實驗 | `meeting.ts` |
| meetTab | `meetTab`:`"upcoming"`\|`"past"` | 400 | 無 | 不合法丟錯 | 實驗 | `meeting.ts` |
| meetSelect | `meetSelect` 會議名稱(列加橘框) | 400 | 名稱要先在 meetList 出現 | 否則丟錯 | 實驗 | `meeting.ts` |
| meetAdd | `meetAdd` 會議名稱:滑鼠移到該列的 Add Claude 按下,按鈕變灰「已加入 ✓」 | 1800(滑鼠) | 同 meetSelect | 否則丟錯 | 實驗 | `meeting.ts` |
| meet | `meet`:true(開會議視圖)\|false(關) | 400 | 無 | 非布林載入時丟錯;不能加 `in` | 實驗 | `meeting.ts` |
| meetSide | `meetSide`:`"chat"`\|`"transcript"`\|`false`(收起側欄) | 1 | 無 | 值不合法丟錯 | 實驗 | `meeting.ts` |
| transcript | `transcript` 文字、`who` 說話者 | 500 | who 要在 people 裡 | 丟錯;逐行累加,external 者帶 External 標籤 | 實驗 | `meeting.ts` |
| meetChat | `meetChat` 文字、`who`(預設 Claude;等於 `me` 的靠右) | Claude:字數/cps.say;其他 450 | who 要在 people 裡(Claude 除外) | 丟錯 | 實驗 | `meeting.ts` |
| meetNotice | `meetNotice` 來賓名稱 | 400 | 在 people 裡 | 丟錯 | 實驗 | `meeting.ts` |
| meetFocus | `meetFocus` `"side"｜"work"｜"both"｜"auto"` | 500 | 四選一 | 丟錯 | 實驗 | `meeting.ts` |
| meetAnswer | `meetAnswer` 回覆預覽、`sees`(誰會看到)、`pick`:`"answer"`\|`"skip"` | 有 pick 2400(滑鼠移到按鈕按下);沒有 500(停住) | 無 | pick 不合法丟錯 | 實驗 | `meeting.ts` |
| meetPick | `meetPick`:`"answer"`\|`"skip"` | 1400(滑鼠) | 前面要有沒寫 pick 的 meetAnswer | 沒有丟錯 | 實驗 | `meeting.ts` |
| meetWork | `meetWork`:`notes`\|`doc`\|`board`\|`slides`\|`dash`(切分頁) | 400 | 無(沒內容的分頁會是空白;用 meetDoc 等先建立) | 值不合法丟錯 | 實驗 | `meeting.ts` |
| meetDoc | `meetDoc` 標題、`date`、`blocks`:`{h}`\|`{p}`\|`{quote}`\|`{todo:[[文字,完成?]]}`\|`{table:{head,rows}}`(逐塊長出) | 500+塊數×400 | 無 | 無 | 實驗 | `meeting.ts` |
| meetBoard | `meetBoard` 標題、`boxes:[{id,text,x,y,w?,h?,tone?}]`(畫布 1000×560)、`arrows:[[from,to,label?]]`(先方塊後箭頭) | 500+(方塊+箭頭)×350 | 無 | 箭頭指到不存在的 id 就不畫 | 實驗 | `meeting.ts` |
| meetSlides | `meetSlides:[{title,bullets?}]`、`title`、`page`(0 起算) | 600+頁數×300 | 無 | 非陣列丟錯 | 實驗 | `meeting.ts` |
| meetPage | `meetPage` 頁碼(0 起算,切簡報頁) | 400 | 無 | 非整數丟錯 | 實驗 | `meeting.ts` |
| meetDash | `meetDash` 標題、`cards:[{label,value,delta?}]`、`charts:[{type:line\|bar\|donut,title,data,labels?}]` | 600+(卡片+圖)×300 | 無 | 無 | 實驗 | `meeting.ts` |

**會議動作**(`meeting.ts`;重播式,後面的覆蓋前面的,同一步重播結果相同;不支援 `in`):內容都由腳本帶入,沒寫用示範預設(小明、小美、週會)。`meetDoc`、`meetBoard`、`meetSlides`、`meetDash` 第一次出現就在工作區分頁列加一個分頁並切過去;再次出現同一種就換內容。會議視圖開著(`meet` 非 false)時,**`say` 是 Claude 在側欄 Chat 的回覆**(不進一般對話區),所以腳本可寫 `{ "on": "<claude 演員>", "say": "好,我來做簡報。" }`,聲音由 voice 流程播放。會議視圖開著時:保留視窗外框與最左的 Claude 側欄(縮成細窄一條),主區變成「會議側欄(Chat/Transcript、Answer 卡、來賓提示、輸入框)＋右側工作區(文件/白板/簡報/儀表板分頁)」兩欄,不再蓋住整個視窗。Meet 通話畫面是另一個演員 `meet-call`(說話者、參與者面板用它的 `speaker`、`roster` 動作)。**開啟位置**:會議頁的側欄貼近真實介面(頂部按鈕列;New、Search、Projects Beta、Artifacts、On-call、Plugins、More;下面專案群組與最近對話,內容用 `props.meeting.sidebar.groups:[{name,chats}]`,預設 demo/No folder 虛構資料)。演出:`{sideMore:true, pick:"Meetings"}`(一步完成:按 More → 展開選單 → 按 Meetings → 會議頁),之後接 `meetList`。標籤是英文產品名,放 `lang/*.json` 的 `sb*` 欄位。

**展示區動態切換**(只在窄容器:浮動矩形、手機直式,容器寬 ≤56em):同一時刻只展開正在展示的一區,另一區縮成 3.2em 窄條(側欄窄條有聊天圖示,工作區有文件圖示;側欄在縮合期間有新內容會多一個藍點,滑過顯示最後一則訊息)。預設 `auto`:最近的動作屬於側欄(`transcript、meetChat、meetNotice、meetAnswer、meetPick、say、user`)就展開側欄,屬於工作區(`meetDoc、meetBoard、meetSlides、meetPage、meetDash、meetWork`)就展開工作區。`{"meetFocus":"side"|"work"|"both"|"auto"}` 強制指定(`both` 並排不縮合,`auto` 回到跟隨);`props.meeting.focus` 是預設。寬容器(停靠全幅)一律並排、不縮合。狀態由 `reduceMeeting` 重播決定,可拖時間軸;寬度用 0.35s 過場,`prefers-reduced-motion` 直接切。**游標目標**:目標落在縮合的區時,游標指到該區的窄條(不先展開);要指到內部元素請先 `meetFocus` 或讓前一個動作把該區展開。腳本在 ai-assistant 的 `ai` 步與 `asks.reply` 也能用 `meetFocus`。

**會議頁**(取代舊的 svg `cal`):`meetHome:true` → `meetList`(`connected:true`)→ `meetSelect` → `meetAdd`(按 Add Claude)→ 之後 `meetHome:false` 或另一個開 `open` 的 Claude 接手;過去的會議用 `meetTab:"past"`。舊 svg 的「已連接」標籤用 `connected`,列內的時間/來源/參與者用 `time、end、source、people`。會議頁與會議視圖互斥,頁開著時最左的 Claude 側欄換成頁面自己的導覽。典型流程:`meet:true` → `transcript` 逐行 → `meetNotice` → `meetAnswer`(`pick`)→ `say` → `meetDoc`/`meetBoard`/`meetSlides`/`meetDash`。

**只開一個 Claude(浮動按鈕版)**:不要同時有 `mtg`(獨立 claude-desktop)和 `as` 的深色面板。寫法:只留 `as`(ai-assistant),`props.ai = { "meeting": { "open": true, "title": "週會", … }, "dark": false }`,面板本身就是淺色會議 Claude;右側浮動按鈕開的就是它。會議內容(`transcript`、`meetDoc` 等)寫成 `{ "on": "as", "ai": { "transcript": "…", "who": "小美" } }` 或放進 `asks.<代號>.reply`;AI 問答的 user/say/ask 都在同一個視窗(user 變側欄 Chat 的我的氣泡,打字中的字顯示在側欄輸入框)。有 Meet 時:`mc`(meet-call)在 base,`as` 面板浮動(aiOpen);沒有 Meet 時:隱藏 `mc` 與別的基底 Claude,只剩 `as`(`ai.place: "center"`),不要再放第二個 Claude。`composer`、`input`、`send` 目標在會議視圖(Chat 側欄)下指向側欄底部的輸入區(actor 把真正的輸入區搬進側欄、離開時搬回,元素不重建,送出鈕按壓動畫、示範游標照常);側欄裡只留輸入列與送出鈕(資料夾/模式/模型 chip 隱藏),提示字是「Message everyone and Claude」。

**停靠與浮動(同一個 `as`)**:`as` 整位演員被 `layout.place` 排進 `base`/`dock`/`rail`/`overlay`/`full` 時(舞台寫 `data-place-slot`),面板填滿該版位、一直顯示(不需要 `aiOpen`、不畫 ✕),工具列按鈕由舞台轉綠;沒排位、`panel`、或用矩形 `x/y/w/h` 時維持浮動面板(`ai.place`、`aiOpen`)。腳本範例:cast `{ "mc": {"actor":"meet-call","place":"full","hidden":true,…}, "as": {"actor":"ai-assistant","place":"full","props":{"ai":{"meeting":{"open":true,"title":"週會"},"dark":false}}} }`。(a) 有 Meet:`{"layout":{"place":{"mc":{"slot":"base","z":0,"show":true},"as":{"x":"36%","y":"8%","w":"62%","h":"84%","z":10}}}}`,面板要 `{"aiOpen":true,"on":"as"}` 才出現(浮動);(b) 沒有 Meet:`{"layout":{"place":{"mc":{"slot":"base","show":false},"as":{"slot":"base","z":0}}}}`,as 填滿 base、不用 aiOpen、按鈕轉綠;(c) 兩種模式切換就是改 `as` 的排位(矩形 ↔ base),`mc` 的 show 同步切;轉場用舞台既有的位置過渡,內容是同一個 claude-desktop,不會重掛。

**配色**:會議視圖顏色全在 `meeting.css` 的 `--mt-*` 變數,沒設 `dark`(預設)是淺色(米白 #faf9f5 系、Claude 橘重點),`dark: true` 是深色;兩組變數名稱必須一致(測試檢查)。

**place 與「兩層視窗」**:claude-desktop 在任何 place 矩形裡都只有一層 `.cd-window`(100% 填滿舞台給的容器,會議視圖畫在視窗裡,不另畫外框)。畫面上若看到第二個較小、有 ✕ 鈕的 Claude 視窗,那是 `ai-assistant` 演員的 AI 面板(它用 claude-desktop 的 card 版畫自己,`look: card` 在桌機也會畫 Chat/Cowork/Code 分頁),不是 claude-desktop 重複;要藏就用 `aiClose`。浮動的會議 Claude 建議寫 `props.meeting.open: true`(另開一個 cast 項,與一般 Code 畫面的共用 Claude 分開),矩形出現的同一刻就已是會議視圖。

**浮動視窗建議**:展示會議時底層(`base`)放 `meet-call`,`claude-desktop` 浮在上面。建議矩形 `{ "x": "36%", "y": "8%", "w": "62%", "h": "84%", "z": 10 }`(寬約舞台 55–65%、高約 80%;版位名稱只有 base/panel/rail/dock/overlay/full,沒有 float,浮動就用矩形加 z);畫面用 em 與容器查詢,容器寬 < 44em 時側欄改 44%、縮小文件邊距。範例:`{ "layout": { "place": { "meet": { "slot": "base", "z": 0 }, "claude": { "x": "36%", "y": "8%", "w": "62%", "h": "84%", "z": 10 } } } }`。



共同:帶 `in` 的動作 duration 固定 1、不切畫面、不加鏡頭(`:404`、`:427`)。

## 5. 目標(targets)

寫法 `代號:目標`(`actor.ts:875-914`)。

`composer`、`input`、`send`、`mode`、`model`、`head`、`sidebar`、`log`、`latest`(對話最底下一帶)、`ask`(最後一個確認或已回答的提示)、`user`、`say`、`tool`、`edit`、`todos`(各取畫面上最後一個)、`option:N`(最後一個待選提示的第 N 個選項,0 起算)、`new`(新增 session 鈕)、`sessions`(整份清單)、`session:名稱`、`more:名稱`(該列的 ⋯)、`menu`、`menuitem:項目`(例如 `menuitem:Fork`)、`panel`(右側窗欄)、`panelbtn`(標題列窗欄圖示)、`remote`、`sent`(最後一張傳出的訊息卡)、`inbox`(最後一則收到的訊息)。
- 會議:`meet`(整個會議視圖)、`sideMore`(側欄 More 列)、`sideMenu`(浮動選單)、`sideItem:項目`(選單項目,如 `sideItem:Meetings`)、`addBtn`(Add Claude 按鈕)、`meetRow`(選中的會議列)、`meetSide`、`transcript`、`meetChat`、`answer`(待答卡)、`answerBtn`、`skipBtn`、`work`、`doc`、`board`、`slides`、`dash`(工作區內容)。

- 檔頭註解的目標清單漏了 `panelbtn`(`actor.ts:47-51` vs `:131-136`、`:889`)。
- 找不到(例如沒有待答 ask 時的 `option:0`、名稱對不上的 `session:xx`)回傳 null,鏡頭/滑鼠怎麼處理由舞台決定(待確認)。
- card 模式下 `sidebar`、`sessions`、`new`、`panel`、`session:*`、`more:*` 元素存在但 `display:none`(`actor.css:345`),指向它們沒有畫面可看(見第 8 節)。
- `panel` 在 `panel` 動作之前是 `hidden`(`actor.ts:491`、`:836`)。

## 6. 狀態與 init/apply

- init 檢查:`lang` 是否存在(`conf` 內 `uiOf`,`actor.ts:86-90`、`:329`);state = `{names, menu, active, asking, panel, ui}`(`:266-276`、`:330`)。`names` = `[title, ...sessions]`。
- apply 檢查:session 名稱存在/不重複、menu → fork 配對、remote 前要 panel、tell 對象與 message、`in` 要存在且不能用在滑鼠動作(`:333-384`)。**不檢查**:choose 有沒有待答 ask、選項索引、`mode`/`state`/`todos` 的值、`tool` 名稱。
- `asking` 是全域的(不分 session),但 choose 的畫面效果依「該 session」的待答 ask(`:371`、`:705`)。
- 沒有 temp;畫面由 `render` 重播 `frame.events` 得出(`:616-858`),純時間函式。
- 切換 session、fork 的畫面變化發生在動作內 `CLICK.commit`(1200ms)(`:246`、`:747`、`:757`、`:768`),所以步驟的 `ms` 若小於 1200,動畫會延到後續步驟才生效(待確認:`ms` 過短時的實際表現)。
- `props.try` 的學員操作狀態在 `try.ts` 的閉包裡,不在 apply state;見第 8 節。
- `todos` 在同 session 內只畫一張卡並更新內容(`:678-685`);fork 時複製(`:779-780`)。

## 7. 最小範例

```json
{
  "cast": { "ai": { "actor": "claude-desktop", "props": { "title": "整理資料夾", "folder": "~/Documents/範例", "branch": null, "mode": "ask" }, "place": "window" } },
  "steps": [
    { "show": "ai" },
    { "on": "ai", "user": "幫我建立範例.txt" },
    { "on": "ai", "thinking": true },
    { "on": "ai", "tool": "Read", "arg": "資料夾內容", "result": "完成" },
    { "on": "ai", "ask": "範例.txt", "q": "允許 Claude 建立這個檔案?", "where": "~/Documents/範例" },
    { "on": "ai", "choose": 1, "hover": [2] },
    { "on": "ai", "say": "已建立 `範例.txt`。" }
  ]
}
```

(只有一個 claude-desktop 時 `on` 可省略;`say` 與 person 同名,同一腳本有 person 時一定要寫 `on`。)

## 8. 隱性依賴與危險點

1. **`in` 欄位意義**(`actor.ts:104`、`:340-343`、`:404`、`:639`):把這一步「瞬間記到」指定名稱的背景 session,不切畫面、不佔時間(duration 固定 1)、不觸發自動鏡頭(`:427`)。要是名稱不存在丟錯;用在滑鼠動作(newSession/session/menu/fork/panel/remote)丟錯。程式沒要求寫 `pause: 0`,但實際 17 步都寫了 `pause: 0`(預設停頓 250ms,`stage.ts:437`),不寫會在背景步驟間累積停頓。`in` 是引擎外的欄位,沒有在 `ClaudeProps` 或 interface-spec 的 kinds 裡,所以規範用 `stepFields: ["in"]`。
2. **choose 與 ask 的索引不驗證**:`choose`/`select` 超出選項範圍,載入時不報錯,畫面重播到該步時 `options[chosen].includes` 丟 TypeError(`actor.ts:568`)。沒有待答 ask 的 `choose` 悄悄略過(`:705-706`)。
3. **拒絕的判斷靠字串**:選第 0 個,或選項文字「含有」lang 檔 `askOptions[0]`(zh-TW 的「拒絕」)就畫成拒絕(`✕`)(`actor.ts:568`)。自訂 `options` 時,文字裡含「拒絕」的非 0 項也會被畫成拒絕;en 版的字串是 `Deny`。`denied`、`approve` 的作用:`denied` 只用在 try 流程(`try.ts:183`),腳本播放時被忽略;`approve` 在 choose>0 時換模式(`actor.ts:711`)。
4. **`branch` 預設是 `main` 不是無**:不寫 `branch` 會顯示 `⑂ main`(`:195`、`:221`);27 個 cast 明寫 `null`。`newSession`/`fork` 的 `branch` 不寫會沿用來源(`:749`、`:775`),不是 `main`。
5. **多 session 模式由其他動作觸發,悄悄改變燈號邏輯**:只要有 `in`、`state`、`tell`、滑鼠動作,就改成「每個 session 自己記狀態燈」,否則燈號跟最後一個動作走(`:842-852`)。為了加一個 `state` 步驟,原本單一 session 的燈號行為會變。
6. **card 模式與動作不相容但不報錯**:card 隱藏側欄、窗欄、分頁、副標(`actor.css:345`),但 `newSession`/`session`/`menu`/`fork`/`panel`/`remote` 仍然排 1500ms 的虛擬滑鼠動作,指向隱藏元素。`modeMenu` 在非 card 沒有畫面(`try.ts:75-76`)。`mode` 在 card 與非 card 的 duration 不同(1300 / 300,`actor.ts:417`)。
7. **`props.try` 靠「講解步驟與 flows 相同」**(README「Claude 畫面」:`README.md:893-895`):
   - 講解的 `user` 文字必須與某個 `tasks[].prompt` 逐字相同,才會當成任務、送出後清空輸入框(`try.ts:78`、`:205`);不相同就悄悄不認得(`:206`)。
   - 接手時用 `starts` 依序對應 flows 的第 k 個 tool/edit/say/todos/ask 事件(`try.ts:168`、`:216`),講解的順序或數量與 flows 不同會接錯位;`thinking` 不算(不在 flows,`:107`)。
   - `checkTry` 規定每個任務 flows 要有 ask/accept/plan/auto 四種,流程內只能用 tool/edit/say/todos/ask,且任何步驟都不能出現 `select` 鍵(`try.ts:104-109`)。
   - `then`(`try.ts:10`、`:228-239`)不在 README 說明:用 DOM 找 `.slot` 內 `[data-t="…"]` 的按鈕並 `click()`,依賴外殼(env-tabs / 播放頁)的 DOM;目前沒有腳本用。`blank` 同。
   - 往外送 `ai:state` 事件(`try.ts:248`),env-tabs 與 ai-assistant 接收。
   - `fill`/`stage` 是掛在 mount 回傳物件上的額外方法,供 env-tabs 呼叫(`actor.ts:864-866`),不屬於腳本介面。
8. **介面文字有一部分寫死、換 `lang` 不會變**:標題列分頁 `Chat/Cowork/Code`(`:462`)、窗欄文字(`:492-506`,含假數字 `+262`、`−8`、`19%`、`39 finished`)、側欄選單 `MENU_ITEMS`(`:260`)、帳號 `evoleap`(`:469`)、`try.ts` 的模式選單與標題(`:21-26`、`:48`、`:70`)、`NO_ANSWER`「沒有回答」(`try.ts:19`)。`labels` 只能換 new/recent/placeholder/thinking 四個。
9. **預設值含產品資訊**:`model` 預設 `Opus 5.5`(`:196`)、`folder` 預設 `~/projects/demo`(`:194`)。不寫時會出現,不是中性空狀態(檢查清單第 3 項)。
10. **`cps` 與 `props` 影響 duration**:`user`、`say` 的時間隨 `cps` 變(`:409-411`),所以改預設 cps 屬於破壞性異動(總綱 4.3)。
11. **動作名稱與其他演員撞名**:`say`(person)等動作名稱撞名。同腳本有兩個以上會的演員時每步要 `on`(`stage.ts:395`)。腳本 `l0/0.0-tools` 有 2 個 claude-desktop,靠 cast 代號 `claude`(及 `login`)區分。
12. **tool 名稱**:圖示只有 Read、Write、Edit、Bash、Grep、Glob、WebFetch、WebSearch(`:210`);`lang` 檔 `tools` 對照表翻譯動詞,不在表中原樣顯示(`:545`)。`tone` 只認 `"err"`,其他值當成功(`:542`)。
13. **thinking 的狀態只在動作進行中出現**:`p>=1` 後消失(`:659-662`),旁白比 1500ms 長時多出來的時間沒有思考中字樣。
14. **被別的演員引用**:ai-assistant 的展示員 claude 用它畫 AI 面板;異動 kinds / props 會連動。
15. **課程資訊檢查**(總綱第 7 節):程式與 CSS 沒有課程、人名字串,沒有依 cast 代號或課程分支;名稱不含課程編號;文字由腳本傳入。未通過項目:固定標籤無法用 props 換語言(第 8 點);預設值含產品資訊(第 9 點);帳號 `evoleap` 固定在程式裡。

## 9. 異動紀錄

- 2026-12-22:寬容器(>56em)側欄寬度改 `clamp(16em, 28%, 24em)`(原 38%),輸入區同寬;窄容器維持 34%/30%。
- 2026-12-22:新增 `meetFocus` 與 `props.meeting.focus`(展示區動態切換)。
- 2026-12-22:新增會議畫面(Meet 通話畫面拆到 `meet-call` 演員;`props.meeting` 與 13 個會議動作 meet、meetSide、transcript、meetChat、meetNotice、meetAnswer、meetPick、meetWork、meetDoc、meetBoard、meetSlides、meetPage、meetDash;會議開著時 `say` 進側欄 Chat);lang 檔新增 `meeting` 文字。

- 2026-12-17:新增 `props.chat` 與 `chatMode` 動作(Chat 分頁,同一個 Claude 就地切換);移除 claude-chat 演員與 plain 聊天樣式。
- 2026-12-17:`edit` 一律只畫摘要列(檔名與變動量),移除逐行 diff 的畫法與 CSS;duration 不變。
- 2026-12-17:向下相容:card 版的 ios/mac 與 wide,在 flat 舞台(腳本 `"stage": "flat"`)裡看安全區寬度(< 640px 是 ios、>= 900px 是 wide),不讀視窗大小;不在 flat 舞台裡行為不變。
(待定稿後補。2026-12-17:首次撰寫,依當時程式現況;actor.ts 仍在改動中。)

## 機器可讀規範(給 check-script-interface.mjs)

```interface-spec
{
  "actor": "claude-desktop",
  "status": "pending",
  "props": {
    "title": "stable",
    "folder": "stable",
    "branch": "stable",
    "mode": "stable",
    "model": "experimental",
    "sessions": "stable",
    "lang": "experimental",
    "labels": "stable",
    "cps": "stable",
    "dark": "stable",
    "noframe": "experimental",
    "look": "stable",
    "plain": "experimental",
    "chat": "experimental",
    "try": "experimental",
    "meeting": "experimental"
  },
  "propsOpen": false,
  "stepFields": ["in"],
  "kinds": {
    "user": { "status": "stable", "fields": [] },
    "thinking": { "status": "stable", "fields": [] },
    "say": { "status": "stable", "fields": [] },
    "tool": { "status": "stable", "fields": ["arg", "result", "out", "tone"] },
    "edit": { "status": "stable", "fields": ["lines"] },
    "todos": { "status": "stable", "fields": [] },
    "ask": { "status": "stable", "fields": ["q", "where", "preview", "note", "options", "select", "denied", "approve"] },
    "choose": { "status": "stable", "fields": ["hover"] },
    "mode": { "status": "experimental", "fields": [] },
    "chatMode": { "status": "experimental", "fields": [] },
    "modeMenu": { "status": "experimental", "fields": [] },
    "newSession": { "status": "stable", "fields": ["branch"] },
    "session": { "status": "stable", "fields": [] },
    "menu": { "status": "stable", "fields": [] },
    "fork": { "status": "stable", "fields": ["branch"] },
    "state": { "status": "stable", "fields": [] },
    "tell": { "status": "experimental", "fields": ["message", "open"] },
    "panel": { "status": "experimental", "fields": [] },
    "remote": { "status": "experimental", "fields": [] },
    "sideMore": { "status": "experimental", "fields": ["hover", "pick"] },
    "meetHome": { "status": "experimental", "fields": ["tab"] },
    "meetList": { "status": "experimental", "fields": ["tab", "connected"] },
    "meetTab": { "status": "experimental", "fields": [] },
    "meetSelect": { "status": "experimental", "fields": [] },
    "meetAdd": { "status": "experimental", "fields": [] },
    "meet": { "status": "experimental", "fields": [] },
    "meetSide": { "status": "experimental", "fields": [] },
    "transcript": { "status": "experimental", "fields": ["who"] },
    "meetChat": { "status": "experimental", "fields": ["who"] },
    "meetNotice": { "status": "experimental", "fields": [] },
    "meetFocus": { "status": "experimental", "fields": [] },
    "meetAnswer": { "status": "experimental", "fields": ["sees", "pick"] },
    "meetPick": { "status": "experimental", "fields": [] },
    "meetWork": { "status": "experimental", "fields": [] },
    "meetDoc": { "status": "experimental", "fields": ["date", "blocks"] },
    "meetBoard": { "status": "experimental", "fields": ["boxes", "arrows"] },
    "meetSlides": { "status": "experimental", "fields": ["title", "page"] },
    "meetPage": { "status": "experimental", "fields": [] },
    "meetDash": { "status": "experimental", "fields": ["cards", "charts"] }
  },
  "targets": ["composer", "input", "send", "mode", "model", "head", "sidebar", "log", "latest", "ask", "user", "say", "tool", "edit", "todos", "option:*", "new", "sessions", "session:*", "more:*", "menu", "menuitem:*", "panel", "panelbtn", "remote", "sent", "inbox", "meet", "sideMore", "sideMenu", "sideItem:*", "addBtn", "meetRow", "meetSide", "transcript", "meetChat", "answer", "answerBtn", "skipBtn", "work", "doc", "board", "slides", "dash"],
  "targetsOpen": false
}
```
