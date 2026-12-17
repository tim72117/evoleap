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

共同:帶 `in` 的動作 duration 固定 1、不切畫面、不加鏡頭(`:404`、`:427`)。

## 5. 目標(targets)

寫法 `代號:目標`(`actor.ts:875-914`)。

`composer`、`input`、`send`、`mode`、`model`、`head`、`sidebar`、`log`、`latest`(對話最底下一帶)、`ask`(最後一個確認或已回答的提示)、`user`、`say`、`tool`、`edit`、`todos`(各取畫面上最後一個)、`option:N`(最後一個待選提示的第 N 個選項,0 起算)、`new`(新增 session 鈕)、`sessions`(整份清單)、`session:名稱`、`more:名稱`(該列的 ⋯)、`menu`、`menuitem:項目`(例如 `menuitem:Fork`)、`panel`(右側窗欄)、`panelbtn`(標題列窗欄圖示)、`remote`、`sent`(最後一張傳出的訊息卡)、`inbox`(最後一則收到的訊息)。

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
   - 往外送 `ai:state` 事件(`try.ts:248`),env-tabs 與 ai-float 接收(`env-tabs/actor.ts:241`、`ai-float/actor.ts:384`)。
   - `fill`/`stage` 是掛在 mount 回傳物件上的額外方法,供 env-tabs 呼叫(`actor.ts:864-866`),不屬於腳本介面。
8. **介面文字有一部分寫死、換 `lang` 不會變**:標題列分頁 `Chat/Cowork/Code`(`:462`)、窗欄文字(`:492-506`,含假數字 `+262`、`−8`、`19%`、`39 finished`)、側欄選單 `MENU_ITEMS`(`:260`)、帳號 `evoleap`(`:469`)、`try.ts` 的模式選單與標題(`:21-26`、`:48`、`:70`)、`NO_ANSWER`「沒有回答」(`try.ts:19`)。`labels` 只能換 new/recent/placeholder/thinking 四個。
9. **預設值含產品資訊**:`model` 預設 `Opus 5.5`(`:196`)、`folder` 預設 `~/projects/demo`(`:194`)。不寫時會出現,不是中性空狀態(檢查清單第 3 項)。
10. **`cps` 與 `props` 影響 duration**:`user`、`say` 的時間隨 `cps` 變(`:409-411`),所以改預設 cps 屬於破壞性異動(總綱 4.3)。
11. **動作名稱與其他演員撞名**:`say`(person)等動作名稱撞名。同腳本有兩個以上會的演員時每步要 `on`(`stage.ts:395`)。腳本 `l0/0.0-tools` 有 2 個 claude-desktop,靠 cast 代號 `claude`(及 `login`)區分。
12. **tool 名稱**:圖示只有 Read、Write、Edit、Bash、Grep、Glob、WebFetch、WebSearch(`:210`);`lang` 檔 `tools` 對照表翻譯動詞,不在表中原樣顯示(`:545`)。`tone` 只認 `"err"`,其他值當成功(`:542`)。
13. **thinking 的狀態只在動作進行中出現**:`p>=1` 後消失(`:659-662`),旁白比 1500ms 長時多出來的時間沒有思考中字樣。
14. **被別的演員引用**:ai-float 把它當 AI 面板(`ai.looks` 的 `chat: true` 就地切 Chat 分頁);異動 kinds / props 會連動。
15. **課程資訊檢查**(總綱第 7 節):程式與 CSS 沒有課程、人名字串,沒有依 cast 代號或課程分支;名稱不含課程編號;文字由腳本傳入。未通過項目:固定標籤無法用 props 換語言(第 8 點);預設值含產品資訊(第 9 點);帳號 `evoleap` 固定在程式裡。

## 9. 異動紀錄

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
    "try": "experimental"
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
    "remote": { "status": "experimental", "fields": [] }
  },
  "targets": ["composer", "input", "send", "mode", "model", "head", "sidebar", "log", "latest", "ask", "user", "say", "tool", "edit", "todos", "option:*", "new", "sessions", "session:*", "more:*", "menu", "menuitem:*", "panel", "panelbtn", "remote", "sent", "inbox"],
  "targetsOpen": false
}
```
