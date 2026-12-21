# then-now 介面規範

> 狀態:實驗(2026-12-17 資料化改版,所有課程內容改由 props 傳入;預覽改接 browser 演員尚未做)    規範依據:`actor.ts`、`content.ts`、`sample.ts`、`chatEra.ts`、`handEdit.ts`

## 1. 用途

「以前自己寫程式 / 後來對話式 AI / 現在 AI Agent」的對照示範。兩種玩法(`task`):
- `fix`:以前找出程式少掉的符號並補上(`look`、`mend`),現在說一句話讓 AI 做(`tell`、`craft`)。
- `write`:以前一段一段自己寫、測試(`handwrite`),後來是對話式 AI(`turn: frame`;這一側只演編輯器的貼上、存檔、打開與網頁手點,聊天內容由 ai-assistant 的 AI 面板(展示員 claude-desktop 的 Chat 分頁)依腳本的 `aiOpen/aiSend` 與 `asks` 演出),現在是 AI Agent 做事(`craft`);時代切換走上方共通進度條(script `phases`)。

演員只負責時間、動畫、狀態機與繪製。**程式碼、網頁、測試項目、對話、所有畫面字句都由腳本 props 傳入**(`content.ts`);缺必要欄位在載入(`init`)就丟錯並指出缺哪一個,沒有任何預設內容。

**「現在」的說話畫面不在這個演員**:打字、送出、建議句、AI 的進度全部由舞台上的 `ai-assistant` 演與操作;腳本在它的 `asks.<代號>.result` 寫 `[{ "on": "<then-now 代號>", "tell": "…", "want": "…" }, { "on": "<代號>", "craft": true }]`,`when` 用 `.tn-frame[data-mode="now"][data-told="0"]`(`data-told` 1 = 已經說過,再派一次 `tell` 會報錯)。這時本演員只畫一行提示(`note`),下面整塊是預覽。

## 2. 使用概況

本機資料庫(2026-12-17,約 500 份含草稿)用到 then-now 的腳本 3 份,已全部改成新介面:
`l0/0.intro.json`(基底演員,task write)、`l0/0.intro-draft.json`(草稿,task write,無 agent)、`actors/then-now.json`(task fix)。

## 3. props(登場設定)

| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| `task` | `"fix"｜"write"` | 無 | 是 | 實驗 | 玩法 | `content.ts` contentOf |
| `text` | `Record<string,string>` | 無 | 是 | 實驗 | 畫面字句。共通鍵:tabThen、tabNow、noteMade、noteTold、blank、meterSay、timeMin、timeHour、timeHourMin。fix 另需:noteNow、noteStart、noteFound、noteFixed、noteWrong、keysLabel、keyAria、next、meterCheck、meterTry、meterCode。write 另需:tabFrame、noteWrite、noteSay、noteFrame、noteDone、noteFail、noteFrameFail、fileTests、fileFix。`{n}`、`{c}`、`{name}`、`{file}`、`{m}`、`{h}` 是填空 | `content.ts` TEXT_KEYS 等 |
| `tally` | `{symbolChars, stepsLabel, stepsUnit, then, frame?, now}` | 無 | 是 | 實驗 | 對照表:每欄 `{title, rows:[{label, value: 字串｜{calc: time｜chars｜symbols｜said}, unit?}], steps[]}`;`symbolChars` 是算「要顧的符號」時算哪些字;`frame` 欄在後來時代做完才出現 | `actor.ts` tallyHtml |
| `fix` | 物件 | 無 | task=fix 時必填 | 實驗 | `file`、`code`(行,每行 `[cls,text][]`)、`bugLine`、`right`、`keys{名稱:符號}`、`looks{行號:說明}`、`page`(預覽) | `content.ts` FixProps |
| `write` | 物件 | 無 | task=write 時必填 | 實驗 | `file`、`chunks[]`(第一段是整份程式,有 `tests` 的是測試)、`frame[5]`(後來五段名稱:問 AI、貼上存檔打開、手點測試、貼回去問、修正後再貼再點;各段 `handwrite` 一次,`minutes.frame`、`preview.reveal.frame` 也跟著 5 段)、`hand{missed,wrong,breaks}`(手寫橋段:漏掉補上、寫錯改掉、段落停頓點)、`preview`、`chat`(對話式 AI 的字句與程式標記 `guard`、手點測試 `tests`、`retest`、介面字 `ui`)、`minutes{then,frame,now}`(各階段示意分鐘) | `content.ts` WriteProps |
| `write.editor` | `"tool"` | 無(自己畫編輯器) | 否 | 實驗 | `"tool"`:以前手寫程式那一段的編輯器不在 then-now 畫(也不畫「寫了 N 行」),由舞台上另一位頂層演員(`editor`,VS Code 風格)同步演:舞台沒有 `sync`,腳本在同一時間用 `on` 對 `editor` 寫它自己的動作(內容同過去 `sync` 寫的那份:`write`、`cps`、`pause`、`lead`、`tail`),`editor` 的 `draft` 放同一份程式與 `hand`。「後來」的貼上、存檔、打開、修正後再貼也一樣交給工具(`editor` 的 `play`,用 `sync` 清單依 `mode`、`framed` 挑)。這幾段只留預覽(撐滿),以前的測試那幾段(`tests`)才用左邊工作區。「以前」「後來」沒有推進按鈕,互動模式靠腳本的互動點(`cue`、`resultCue`、`watch`)。畫面根元素 `.tn-frame` 帶 `data-solo`(1 = 現在只有預覽)、chunk 的 `tool: true`:這段測試在 VS Code 面板的終端機(editor `terminal`)裡跑,左邊不畫測試區。換時代沒有按鈕(走上方進度條;「以前」最後一段打完自動接「後來」)。`data-chunk`(以前/後來現在第幾段,1 起算;給工具的 `show`/`panelShow` 選擇器用,例如 `.tn-frame[data-mode="then"][data-chunk="1"]` = 只在寫程式那一段) | `content.ts` WriteProps、`actor.ts` |
| `preview`(在 `fix.page` / `write.preview`;另有選填 `contentMaxWidth` = 預覽網頁內容欄最大寬度像素,交給 browser;選填 `maxWidth` = 預覽瀏覽器視窗外框最大寬度像素,超過靠左,交給 browser 的 `maxWidth`,須 > 0) | `{url, steps:[網頁版本代號], wants:{want:網頁版本代號}, reveal?}` | 無 | 是 | 實驗 | 預覽用共通 browser 演員(look: card)顯示網頁素材(`web/src/content/live/<課程>/site/<版本>/`)。`steps` 依「顯示到第幾個部分」挑版本;`wants` 是想要的東西做好後的版本;`reveal` 是寫到第 n 段顯示 `steps` 的第幾個(write 必填)。探針目標(`items[].at`、`chat.tests[].at`)是網頁裡 `data-v` 標的元素 | `sample.ts` siteOf、`actor.ts` |
| `agent` | `{first, again, t?}` | 無 | task=write 做 AI Agent 時 | 實驗 | `first`/`again` 是預覽上自測的第一輪與重跑(`items[].at` 是預覽 html 內 `data-v` 的名稱);`t` 節奏(毫秒) | `actor.ts` AgentProps |
| `tour` | boolean | false | 否 | 實驗 | 自動示範依 以前→後來→現在 接著演 | `actor.ts` auto |
| `externalPreview` | boolean | false | 否 | 實驗 | `true`:不內嵌預覽的 browser 演員,工作區佔滿自己那一塊;每格用 `signals()` 回報 `then-now:page`(`{site}` = 現在該顯示的網頁版本)與 `then-now:probe`(`{at,state,part,who}` = 測試游標,沒在測試是 `null`)。預覽要是 cast 裡另一位 `browser` 演員(`props.followPreview: true`、`listens` 指到這位)、由舞台排位;版本與測試游標由它照訊號畫。此時 `preview`、`sel:*`、`section:*` 目標不存在,手機直式的工作區/預覽高度比不再隨時間調整 | `actor.ts` render |

預覽網頁與樣式已移到 `web/src/content/live/l0/site/`(`ws-p0…p4`、`ws-w-*`、`bk-0`、`bk-1`、`bk-w-*`),`actor.css` 不再有 `ws-*`、`tn-page` 等課程樣式。then-now 的 `load` 沿用 browser 的 `load`(腳本任何地方出現網頁版本代號就先下載)。AI 做好時的淡入動畫(`tn-new`)已拿掉:預覽是 browser 演員,網頁版本直接換。

## 4. 動作(kinds / steps)

| 動作 | 欄位 | 時間 | 前置條件 | 錯誤行為 | 狀態 |
|---|---|---|---|---|---|
| `handwrite` | `true`｜`"all"`;`cps`、`pause` | 依打字速度 | task=write、不在「現在」 | apply 丟錯 | 實驗 |
| `replay` | 階段號 | 250 | task=write | 超出範圍丟錯 | 實驗 |
| `look` | 行號 | 900 | task=fix、在「以前」 | 丟錯 | 實驗 |
| `mend` | 符號(`fix.keys` 的值) | 1500 | 先 look 找到 | 丟錯 | 實驗 |
| `turn` | `then｜frame｜now` | 1100 | frame 只有 write | 丟錯 | 實驗 |
| `tell` | 句子;`want` | 300 | 在「現在」、未說過;一定要寫 `want`(在 `wants` 內) | 丟錯 | 實驗 |
| `craft` | `true` | write 用 `agent.t.total`(放慢 1.6 倍) | 先 tell | 丟錯 | 實驗 |
| `tally` | `true` | 1400 | 先 craft | 丟錯 | 實驗 |

已移除:左側浮空按鈕(`controls`:以前/後來/現在/繼續看)與 write 玩法的分頁 `tab:` 按下處理(換時代走 `phases`)。

## 5. 目標(targets)

`window`、`code`、`preview`、`note`、`meter`、`line:N`、`keys`、`key:名稱`、`next`(fix 修好後的繼續)、`tally`、`tab:then|now`(fix;write 不顯示分頁)。

## 6. 狀態與 init/apply

`init` 驗證 props 並把整理後的內容放進 state(`state.c`),`apply` 純函式、只靠 state。「現在」的 `replay` 只有 1(回到還沒說)。

## 7. 最小範例

見 `fixtures.ts`(測試用的最小內容,兩種 task 各一份)。

## 8. 隱性依賴與危險點

1. 預覽 html 與 `data-v` 名稱要和 `agent.*.items[].at`、`chat.tests[].at` 對得上;`write.chat` 只剩 `guard`(第一段程式裡漏掉的那一行的一部分)、`tests[3]`、`retest`、`ui`(編輯器字:file、save、saved、open、refresh、blankFile);對不上時只是游標框不出來,不報錯。
2. 預覽網頁版本要先存在於 `site/`,版本代號寫錯時 browser 載入會丟錯。
3. `write.chat.guard` 必須是第一段程式某一行的一部分,否則載入丟錯。
4. 工具只檢查頂層鍵,巢狀內容靠 `contentOf` 在載入時檢查。

## 9. 異動紀錄

- 2026-12-21:拿掉「下一步」按鈕和相關 props(`write.viaAi`、`write.cues`、`text.pressNext`、`noteDone` 的 `{next}`)。`task: write` 的「以前」「後來」沒有可按的東西,互動模式靠腳本的互動點推進(AI 提示詞的 `cue`/`resultCue`,示範項目的 `cue` + `watch`)。畫面根元素仍帶 `data-mode`、`data-done`。
- 2026-12-17:預覽改用共通 browser 演員(card);同日資料化——移出 SIGNUP_CODE、sample 內容、chatEra 對話字句、actor 常數(NOTE_*、AI_STEPS、STEPS_*、codeOf、tally 字句)與手寫橋段標記;移除左側按鈕;write 玩法計數放到進度條與預覽之間、預覽外不再包卡片框。

## 機器可讀規範(給 check-script-interface.mjs)

```interface-spec
{
  "actor": "then-now",
  "status": "experimental",
  "props": {
    "task": "experimental",
    "text": "experimental",
    "tally": "experimental",
    "fix": "experimental",
    "write": "experimental",
    "agent": "experimental",
    "tour": "experimental",
    "externalPreview": "experimental"
  },
  "propsOpen": false,
  "stepFields": ["cps", "pause", "want"],
  "kinds": {
    "handwrite": { "status": "experimental", "fields": [] },
    "replay": { "status": "experimental", "fields": [] },
    "look": { "status": "experimental", "fields": [] },
    "mend": { "status": "experimental", "fields": [] },
    "turn": { "status": "experimental", "fields": [] },
    "tell": { "status": "experimental", "fields": [] },
    "craft": { "status": "experimental", "fields": [] },
    "tally": { "status": "experimental", "fields": [] }
  },
  "targets": ["window", "code", "preview", "note", "meter", "keys", "next", "tally", "line:*", "key:*", "tab:*"],
  "targetsOpen": false
}
```

- 2026-12-17:新增 `write.editor: "tool"`(以前編輯器交給 ai-float 的獨立工具);`.tn-frame` 多 `data-solo`、`data-chunk`。沒寫 `write.editor` 的腳本(`0.intro-draft.json`)不變。
- 2026-12-17:「後來」改由 ai-float 的 claude-desktop(Chat 分頁) 演聊天;`write.chat` 去掉 ask、bug、hello、sorry 與聊天視窗字句;後來分五段(原三段把「貼回去問」與「修正」拆開,讓聊天與編輯器依序演);互動模式(`cue`)時 `[data-t=write]` 的「下一步」按鈕演下一段(`text.pressNext`)。
- 2026-12-17:AI Agent 自測的畫面改版:游標改一般黑色箭頭(點下去灰色圓暈,不再紫色發光、不掛名牌),不再框選目標,改用共通的 `kit.spotlightLayer` 在預覽上蓋灰色半透明遮罩(rgb(0 0 0 / 35%)),只在操作的元素穿透(留 6px、圓角 10px)。`text.agentName` 現在沒用到(欄位仍必填,未改)。
- 2026-12-17:AI Agent 自測的穿透區改成霧化:`kit.spotlightLayer` 不再用硬邊挖洞(圓角 10px),改用 mask-image 兩條線性漸層,從透明中心往外 28px(`feather`)漸層到灰色遮罩;沒有硬邊、描邊或光暈色。then-now 呼叫方式不變。
