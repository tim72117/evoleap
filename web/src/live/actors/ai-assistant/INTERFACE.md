# ai-assistant 介面規範

> 狀態:改動中(階段 2:套用結果、外觀、gemini 展示員、hear 已做;**都還沒在瀏覽器驗證**)    規範依據:`actor.ts`、`model.ts`、`presenters.ts`;設計見 `../../AI-ASSISTANT-DESIGN.md`

## 1. 用途

AI 助手的「流程」:對話面板、建議提問、送出、回覆演到哪、確認卡、套用結果。右側的浮動按鈕(工具列)是舞台的:演員只宣告預設按鈕(「交給 AI」)並回報狀態(開著沒、用過沒、輪到用它),見 `../../FLAT-STAGE-DESIGN.md` 7.7;要換字或關掉用 `props.ai.button`、`cast.<代號>.tool`。畫面交給展示員(預設 `claude`,用 `claude-desktop` 的卡片;另有 `gemini`)。
它是舞台上的**頂層演員**,位置、大小、前後順序、顯示與否由舞台排位(`layout.place`);基底(編輯器、瀏覽器、裝置…)、播放器、工具內容都是 cast 裡別的演員,不在它裡面,也不是它的 props。**套用結果不碰別的演員的畫面**:`result` 的每一項用 `on` 指定演員,由 `dispatch` 交給舞台派送(7.9)。

## 2. props

| 欄位 | 說明 |
|---|---|
| `presenter` | 展示員:`claude`(預設)、`gemini`,或用 `registerPresenter` 登記的自訂名稱(第 6 節) |
| `ai` | `button` 是工具列按鈕的字;`looks` 是具名外觀 `{ 名稱: 覆蓋 ai 的 props }`(`chat: true` = 聊天模式);其餘交給展示員(claude:title、folder、branch、mode、model、dark、labels、cps、meeting…)。**停靠時只有一個視窗**:`as` 排進 base/dock/rail/overlay/full 時,面板就是停靠畫面本身:`aiOpen`(帶代號)把提示詞填進它的輸入框、`aiSend` 就地送出並在同一畫面演回覆、`aiClose` 不會收起(畫面一直在),都不會另開浮動面板;矩形/panel/沒排位才是浮動面板。要看到兩個 Claude,是腳本另外還留著一個獨立的 claude-desktop 在 base,或 `as` 用矩形而不是版位。**`ai.dark` 預設淺色**(2026-12-22 起不再跟系統深色模式走;要深色寫 `dark: true`)。`ai.meeting: {open: true, …}` 讓面板本身就是淺色的會議 Claude(同一個視窗,不另開第二個) |
| `asks` | `{ 代號: { prompt, label?, reply?, when?, cue?, result?, resultLabel?, resultCue?, look?, autoApply?, follow? } }` 建議提問;`reply` 是共通回覆詞彙(thinking、say、tool、edit、todos、ask、choose、mode,另可寫 claude-desktop 的會議動作 meet、transcript、meetChat、meetAnswer、meetDoc、meetBoard、meetSlides、meetDash 等,見 `../claude-desktop/INTERFACE.md`) |
| `place` | `"right"`(預設)、`"center"`:面板水平位置;`"bottom-left"`、`"bottom-right"`、`"top-left"`、`"top-right"`:**浮動小視窗**貼該角落(寬 `min(85%, 22em)`、高約 48%,留 `--fs-gap-panel` 邊距,不蓋住另一半;手機與寬畫面都適用,影片與互動模式都生效;`"side"`:寬畫面是右側直欄(同 `"right"`,接近全高),窄畫面是左下角小視窗)。只由腳本指定,**不能拖移**;不寫 = 行為不變(手機仍是底部抽屜)。例:`"props": { "place": "bottom-left" }` |

`asks.<代號>` 的結果與外觀欄位:

- `result`:動作清單,AI 回覆後要演在**其他演員**身上的結果。每項 `{ "on": "<演員代號>", …那位演員自己的動作… }`,例如 `[{ "on": "code", "open": "a.js" }, { "on": "page", "reload": true }]`。沒有 `on`、只有 `on`、舊寫法 `{ "tool": { "代號": {…} } }` / `{ "base": {…} }` 一律載入時報錯(改成 `on` 指到 cast 裡的演員)。
- `resultLabel`:套用鈕上的字,沒寫 = 「套用到畫面」。`resultCue`:學員按套用、`aiApply` 演完時發的 `bw:cue`(不等派送出去的動作演完)。
- `autoApply`:回覆演完自動套用(不顯示套用鈕;要有 `result`;可重複問,問過仍列在建議提問)。學員點這句、或按送出鈕送出輸入框裡帶入的這句時,自動接 `aiApply`;腳本要自己寫 `{ "aiApply": "<代號>" }`。回覆裡有確認卡的,等最後一張按過才接。
- `follow`:學員自己做的這一輪,自動套用(與套用派送出去的動作)之後接著演的對話,每項 `{ "ai": <一則> }` 或 `{ "aiClose": true }`;要有 `autoApply`。腳本播放的那條路不讀它,腳本自己寫 `ai` / `aiClose`。
- `look`:帶入或送出這句時先換成 `ai.looks` 的這個外觀(對話從空白開始)。

## 3. 動作

`ai`(對話多一則)、`aiOpen`(打開;帶代號就填入提示詞,對 `layout.yield` 算被動〔語音帶入〕,`aiOpen:true` 才算面板演出)、`aiClose`、`aiSend`(送出並回覆;對 `layout.yield` 是「只退出淡化」:位移維持退避、淡化關掉;`auto` 學員點的整段帶入)、`aiChoose`(按確認卡;`auto`)、`aiApply`(套用結果:`true` = 目前等著套用的那句,或寫代號;套用後面板收合,`result` 每項在這一步之後由舞台演在目標演員上)、`aiLook`(換外觀,對話清空)、`chatMode`(`true`/`false`:聊天模式就地切換,轉給展示員,對話不動;claude-desktop 自己的 `chatMode` 動作仍可直接用,但要在 AI 面板裡切就寫這個)、`asksOn`(換現在可以列出的建議提問)。
同一個動作有多位演員會時,步驟要寫 `on: "<演員代號>"`。

## 3.1 接基底的詢問(hear)

cast 寫 `"listens": "<ads-console 代號>"`(來源要實作 `signals()`),ai-assistant 實作 `hear`,讀 `signals['base:ask']`(`{ id, seq, prompt, reply?, applyLabel?, apply? }` 或 `null`):基底問提示詞時,面板直接打開、輸入框帶入那句、送出鈕可按(學員按一下送出,回覆是基底給的預設回覆),套用鈕把 `apply` 演回**來源演員**(`{ on: <來源代號>, …apply }`)。腳本 `asks` 有同一個代號就用它寫的欄位(prompt、reply、result、resultLabel…)蓋過去。收合面板後同一次詢問(`id@seq`)不再主動顯示;基底自己的詢問狀態不動。尚未做:學員在基底點的詢問自動送出(訊號不分學員或腳本)。

對外訊號 `signals()`:`'ai:state'`(`'work'` 學員送出的那一輪 AI 正在做、`'ask'` 停在確認卡等學員按;沒有進行中的對話是 `null`),值與 env-tabs 的 `hear` 一致,由目前時間點的狀態推導(seek 一致)。要聽的演員在 cast 寫 `listens`。

`asks.<代號>.when` 沒寫:找舞台上這個提示詞的觸發點(`[data-bw-press="af:ask:<代號>"]`、`[data-t$=":ask:<代號>"]`,含 browser 演員網頁的 shadow root);找得到才在看得到時列出,找不到任何觸發點就一直列(asksOn 仍可控制)。

## 4. 目標

`window`、`panel`、`prompt`、`send`、`apply`(套用鈕)、`ask:<代號>`(建議提問的按鈕,場景進場目標寫 `as:ask:<代號>`;面板開著且該提示詞列出時才存在,否則回 `null`),其餘交給展示員。`fab`(工具列上的按鈕)、`bar`(整條工具列)由舞台回答,照樣可以寫 `as:fab`。展示員另外回答自己的目標(gemini:`window`、`chat`、`log`、`input`、`send`)。

## 5. 展示員(presenter)

`presenter: "gemini"` 選用 Gemini 風格外框(粗略版:頂端星形 + 名稱、使用者靠右/回覆靠左的泡泡、圓角輸入條、思考中閃爍的星形;`ai.title` 換名稱、`ai.labels.placeholder` 換提示字)。學員中途切換展示員尚未做。

## 6. 如何寫自訂展示員

展示員只管「畫」:對話怎麼畫、輸入框與送出鈕在哪。流程(誰先誰後、能不能送、套用)由 ai-assistant 管。寫在 `presenters.ts` 或自己的模組裡,用 `registerPresenter(name, presenter)` 登記(名稱不能重複),腳本 `presenter: "<name>"` 選用;沒登記的名稱載入時報錯並列出有的。

```ts
registerPresenter('my', {
  mount(host, props) {            // host:面板裡的容器(已清空);props:ai 去掉 button、looks 後蓋上外觀的內容
    host.innerHTML = '…'          // 自己畫外框、輸入條
    return { draw, composer, choices, target, setDark /*, setChatMode? */ }
  },
})
```

必須實作的欄位(`PresenterHandle`):

| 欄位 | 說明 |
|---|---|
| `draw(chat, p, ms)` | 畫目前看得到的對話。`chat` 是共通詞彙的陣列(`user`、`thinking`、`say`、`tool`、`edit`、`todos`、`ask`、`choose`、`mode`);`p`(0–1)是最後一則演到哪;`ms` 是舞台時間。每個畫格都會呼叫,要能重複呼叫(用 `kit.setIf` 避免重畫) |
| `composer` | `{ input, typed, placeholder, send, dock, emptyText }`:輸入框(點了列出建議)、打字的字、佔位字、送出鈕、放建議與按鈕的容器(ai-assistant 會把建議提問與套用鈕插在 dock 最前面)、沒東西時的提示字。ai-assistant 負責幫 `send` 掛 `data-t="af:send"`、改 `typed`/`placeholder` 的文字 |
| `choices()` | 現在等學員按的確認卡的選項元素(依選項順序,第 0 個是拒絕);沒有回 `[]`。ai-assistant 替它們掛 `data-t="af:choose:<n>"` |
| `target(name)` | 展示員自己的目標名稱(腳本聚光、示範游標),找不到回 `null`。`window`、`panel`、`prompt`、`send`、`apply` 由 ai-assistant 回答,不用實作 |
| `setDark(on)` | 深色外觀 |
| `setChatMode?(on)` | 選用:聊天模式就地切換(不重掛、對話不動)。沒有這個概念就不寫,`chatMode` 動作會被忽略 |

要點:`mount` 可能被重呼叫(`ai.looks` 內容不同時換外觀會重掛,舊的 host 內容被清掉);共通詞彙看不懂的就略過、不要丟錯;確認卡的選項要用 `data-opt="<n>"` 或自己的 `choices()` 讓 ai-assistant 找得到。

## 7. 變更紀錄

| 日期 | 版本 | 內容 |
|---|---|---|
| 2026-12-20 | — | 取代已移除的 ai-float:基底與工具內容改為舞台頂層演員 |
| 2026-12-25 | — | 浮動面板的外框 z 由舞台保證在所有基底之上(`floating`;腳本 z 只排浮動工具之間,`cast.<代號>.stack: "free"` 關閉),腳本不用為此算 z |
| 2026-12-20 | — | 浮動按鈕(工具列)改由舞台畫:演員不再有 `.aa-bar`,`fab`、`bar` 目標由舞台回答 |
| 2026-12-23 | — | 場景進場流程 P1:目標 `ask:<代號>`;interface-spec 新增 `attendTargets`(目標名稱 → `needs` 前置動作/狀態,供場景 `entry.target` 與 scriptcheck 檢查;演員只宣告前置條件,不會自動切狀態) |
| 2026-12-21 | — | 階段 2:`asks.result/resultLabel/resultCue/autoApply/look`、動作 `aiApply`/`aiLook`/`chatMode`、`ai.looks`、目標 `apply`、`hear`(base:ask)、`gemini` 展示員與 `registerPresenter`;`PresenterHandle` 多 `choices`、`setChatMode?` |

```interface-spec
{
  "actor": "ai-assistant",
  "status": "pending",
  "props": {
    "presenter": "experimental",
    "ai": "stable",
    "asks": "stable",
    "place": "experimental"
  },
  "propsOpen": false,
  "stepFields": ["at"],
  "kinds": {
    "ai": { "status": "stable", "fields": [] },
    "aiOpen": { "status": "stable", "fields": [] },
    "aiClose": { "status": "stable", "fields": [] },
    "aiSend": { "status": "stable", "fields": ["auto"] },
    "aiChoose": { "status": "experimental", "fields": ["auto"] },
    "aiApply": { "status": "experimental", "fields": ["auto"] },
    "aiLook": { "status": "experimental", "fields": [] },
    "chatMode": { "status": "experimental", "fields": [] },
    "asksOn": { "status": "stable", "fields": [] }
  },
  "targets": ["window", "fab", "bar", "panel", "prompt", "send", "apply"],
  "attendTargets": {
    "ask:<id>": { "needs": ["aiOpen", "asksOn:<id>"], "doc": "AI 面板內的提示詞按鈕" },
    "fab": { "needs": ["aiClose"], "doc": "工具列上的 AI 按鈕(面板關著)" },
    "prompt": { "needs": ["aiOpen"], "doc": "輸入框" },
    "send": { "needs": ["aiOpen"], "doc": "送出鈕(提示詞已帶入)" }
  },
  "targetsOpen": true
}
```
