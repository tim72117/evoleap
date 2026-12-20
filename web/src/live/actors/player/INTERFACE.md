# player 介面規範

> 狀態:原型(prototype,2026-12-20)    規範依據:actor.ts

## 1. 用途
「播放器的殼」的**複刻**(標記與 class 取自真播放器,不是自己畫的),給介紹播放器操作的課在舞台內示範:畫面區、下方浮空控制(播放鈕、進度條與章節記號、時間)、膠囊(離開互動、下一段)、右側直立小工具列(自己的 `.pl-tools`)。另外可以在畫面區內演出**示範用 AI 面板**(浮動鈕打開、建議句、送出、思考、回覆、收起;對話由展示員 `claude` 畫,和真的 AI 面板同一份畫面,只畫不接流程)。全部是自己畫的 DOM/CSS,不是真的播放器:不 import `shell.ts`、不掛 document 事件、不碰 localStorage / mediaSession,按它不會讓課程前進或暫停,只依腳本演出。原型階段,外觀與動作可能調整。

## 2. 使用概況
新演員,尚無已發布腳本使用(統計日 2026-12-20)。

## 3. props(登場設定)
| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| `look` | `"capsule"` | `capsule` | 否 | 實驗 | 外觀,目前只有 capsule;其他值 → init 丟錯 | `actor.ts` init |
| `chapters` | `{ at: 0~1, title }[]` | 3 個(開場、怎麼操作、動手試試) | 否 | 實驗 | 章節記號位置與名稱;`jump`、`tap next` 依它跳 | `actor.ts` init |
| `progress` | number 0~1 | 0 | 否 | 實驗 | 起始進度 | `actor.ts` init |
| `total` | number(秒) | 180 | 否 | 實驗 | 全長,只用來顯示時間 | `actor.ts` init |
| `label` | string | 課程畫面 | 否 | 實驗 | 畫面區中央的示意文字 | `actor.ts` mount |
| `tools` | boolean | true | 否 | 實驗 | 右側假工具列一開始顯不顯示(只管工具列,示範面板不受影響);之後用動作 `tools` 在時間軸上切換 | `actor.ts` init、mount |
| `controls` | boolean | true | 否 | 實驗 | 下方控制列(進度條、時間、膠囊、手機底部列)畫不畫;`false` 時畫面區與基底鋪滿整個畫面(和 device 螢幕裡的課程畫面同大同位置,畫面區不留圓角),示範面板下緣降到離底 5%。`play`、`seek`、`tap` 等動作照常算狀態、只是看不到 | `actor.ts` mount、`actor.css` |
| `ai` | object | {} | 否 | 實驗 | 示範用 AI 面板給展示員的設定(同 ai-assistant 的 `props.ai`:title、folder、dark、labels…) | `actor.ts` mount |
| `base` | `{ actor, props? }` | 無 | 否 | 實驗 | **假播放器的基底**:畫面區是迷你舞台,基底排位(`data-slot="base"`,鋪滿、最底層)放這位演員(例如課程畫面);控制列、假工具列(z5)、示範面板(z4)是疊在它上面的其他單元。寫了就不畫 `label`,畫面區也不再墊深色底(內層演員自己畫背景)。示範面板不蓋滿基底:寬畫面寬 50cqw、上緣 24%;窄畫面(< 520px)寬 78cqw、上緣 38%、下緣離底 100px,基底上方仍看得到。格式同 device 的 `actor`/`props`,被包覆的演員會自動載入 | `actor.ts` init、mount |

props 不是開放的:多餘的鍵被悄悄忽略。

## 4. 動作(kinds / steps)
| 動作 | 欄位 | 時長 | 語意 |
|---|---|---|---|
| `play` | `true` | 0.6 秒 | 播放鈕變成暫停圖示 |
| `pause` | `true` | 0.6 秒 | 播放鈕變成播放圖示 |
| `seek` | `{ to: 0~1 }` | 0.9 秒 | 進度從目前位置滑到 `to`(其他值丟錯) |
| `jump` | 章節編號(從 0 算) | 0.9 秒 | 點章節記號,進度跳到該章節的 `at`(沒有該章節丟錯) |
| `tap` | 按鈕名稱 | 0.6 秒 | 按下動畫;`next` 會前進到下一個章節記號(沒有就到尾端);`play` 切換播放/暫停。按鈕:`play`、`next`、`leave`、`toggle`(右側工具列收合鈕)、`ai`(交給 AI)(其他名稱丟錯) |

假工具列:
| 動作 | 欄位 | 時長 | 語意 |
|---|---|---|---|
| `tools` | `true` / `false` | 0.4 秒(`ms` 可覆寫) | 右側假工具列淡入/淡出;拖進度條回到某個時間點會是那個時間點的樣子 |

互動模式展示(只畫給學員看,不接真引擎;膠囊、橘圈、綠燈、變淡都沿用互動頁的 class 與 attend.css):
| 動作 | 欄位 | 時長 | 語意 |
|---|---|---|---|
| `controls` | `true` / `false` | 0.4 秒 | 下方控制列(進度條、膠囊、手機底部列)淡入/淡出,可在時間軸任意處切換;`props.controls` 管起始狀態 |
| `playMode` | `"interact"` / `"auto"` | 0.6 秒(附點按動畫) | 點『互動模式』膠囊:`interact` = 鈕按下去(aria-pressed)、播放鍵不再反黑;`auto` = 切回(播放鍵反黑) |
| `hands` | `true` / `false` / `null` | 即時 | 互動模式下的『輪到你』:`true` = 膠囊升起成『下一段/離開互動』、橘色呼吸圈圈住下一步該按的地方(面板沒開 → AI 鈕;開了 → 建議句或輸入框);`false` = 課程在說話,AI 鈕、建議句、送出鈕變淡(同真的 `data-press-locked`);`null` = 不標示。僅 `playMode:"interact"` 後才會升起 |
| `leave` | `true` | 0.9 秒(附點按『離開互動』動畫) | 離開互動:回自動播放,播放鍵變暫停圖示、進度往前走 5% |
| `breathe` | 目標名稱 / `null` | 即時 | 橘色呼吸圈(同 `attend.ts`)圈住指定目標(`btn:mode`、`aiChip`、`aiSend`、`tools`…);`null` 收掉;有寫時優先於 `hands` 的預設圈法 |
| `scriptHere` | `true` / `false` | 即時 | 假工具列 AI 鈕出現綠色呼吸燈(同真的 `data-script-here`) |

基底演員的動作:
| 動作 | 欄位 | 時長 | 語意 |
|---|---|---|---|
| `inner` | 基底演員的動作(物件) | 照基底演員 | 轉給基底裡的演員,寫法與 device、phone-frame 的 `inner` 相同;`ms` 可覆寫;沒寫 `props.base` 卻用 `inner` → 丟錯。`pl` 外面又包 device 時寫 `{"on":"pl","inner":{"inner":{…基底演員的動作…}}}`(外層 inner 給 device、內層 inner 給基底) |

示範用 AI 面板(名稱帶 `demo`,不和 ai-assistant 的 `ai`、`aiOpen`… 混淆;一份腳本裡 `pl` 與 `as` 同時在場也不用靠 `on` 區分):
| 動作 | 欄位 | 時長 | 語意 |
|---|---|---|---|
| `demoOpen` | `true` | 0.4 秒 | 面板打開(淡入、往上抬)。示範游標會先點右側 `ai` 鈕 |
| `demoClose` | `true` | 0.4 秒 | 面板收起 |
| `demoSuggest` | 建議句清單或 `null` | 1 毫秒 | 輸入框上方列出建議句;`null` 清掉 |
| `demoAi` | 一則對話(詞彙同 ai-assistant 的 `ai`:`user`、`thinking`、`say`、`tool`、`edit`、`todos`、`ask`、`choose`、`mode`) | 依展示員 | 對話多一則,面板沒開就打開。`user` 會逐字打進輸入框、按送出,並收掉建議句(點選的瞬間還看得到);游標先點建議句(有的話)再按送出 |

`jump` 不用 `chapter` 當鍵,因為 `chapter` 是所有步驟共用的章節標題欄位。

## 5. 目標(targets)
`screen`(畫面區)、`base`(基底排位;基底演員自己的目標名稱原樣轉發,player 自己的名稱優先)、`bar`(進度條)、`knob`、`chapters`(軌道,含記號)、`chapter:N`、`capsule`、`tools`、`btn:<按鈕>`(含面板的收合鈕 `btn:aiClose`)、`aiPanel`、`aiInput`、`aiSend`、`aiChip`(第一個建議句,沒有就是輸入框)。可搭配 `focus`、`callout`、`kit.spotlightLayer`。

## 6. 狀態與 init/apply
狀態 `{ pos, playing, chapters, total, ai, base, tools }`(`tools` 是假工具列現在顯不顯示),`ai` 是 `{ open, chat, suggest }`、`base` 是基底演員的 `{ actor, inner }`(沒寫基底是 null)(純函式在 `demoAi.ts`:`applyDemo`、`demoView`)。畫面是狀態與時間的純函式;`seek`、`jump`、`tap next` 的進度在動作期間用緩動從前一個狀態滑到新狀態。

## 7. 最小範例
```json
{ "cast": { "pl": { "actor": "player", "props": { "label": "示範課程" } } },
  "steps": [ { "seek": { "to": 0.6 } }, { "jump": 1 }, { "tap": "next" } ] }
```

## 8. 隱性依賴與危險點
- 不是真的播放器:真播放器改版後外觀可能與它不一致,要人工對照。
- 右側假工具列是 player 自己的標記與樣式(`.pl-tools`/`.pl-tool`),不帶 `data-slot="rail"`、不沿用舞台工具列的 `.st-bar`/`.af-tool`/`.af-fab`,舞台的 rail/工具列規則碰不到它;外包 `.A-ai-assistant` 只為了示範面板(`.af-panel`)吃樣式。
- 虛擬滑鼠的點擊只做按下動畫,不會觸發任何東西;`tap ai` 也只有按下動畫,要開面板寫 `demoOpen`。
- 示範面板的外觀吃 ai-assistant 的 `.af-panel`/`.af-chat-host`(包在 `.A-ai-assistant` 裡)與展示員 claude 的 CSS,兩邊改版要一起看;字級與寬度跟著畫面區寬(`cqw`),窄畫面(< 520px)面板改寬並讓出底部工具列。整個面板不可點。
- 在 `device` 裡用:`{"on":"pl","inner":{"demoOpen":true}}`。

## 9. 異動紀錄
| 日期 | 版本 | 異動 |
|---|---|---|
| 2026-12-20 | — | 新增(原型) |
| 2026-12-20 | — | 新增 props `controls`(false = 不畫控制列,畫面區/基底鋪滿)、動作 `tools`(假工具列時間軸顯示/隱藏);props `tools` 改成只管工具列起始顯示(原本 false 會連示範面板一起藏) |
| 2026-12-20 | — | 新增假播放器的基底:props `base`(`{ actor, props }`,放進畫面區的基底排位 `data-slot="base"`)、動作 `inner`、目標 `base`;`wrapActor.ts` 新增 `mountEmbedded`(內嵌被包覆演員,與 device/ipad 共用 `wrapApply`/`wrapDuration`/`wrapCursor`)、`wrappedNamesOf` 加 `key` |
| 2026-12-20 | — | 新增示範用 AI 面板:props `ai`;動作 `demoOpen`、`demoClose`、`demoSuggest`、`demoAi`;目標 `aiPanel`、`aiInput`、`aiSend`、`aiChip`、`btn:aiClose` |

## 機器可讀規範(給 check-script-interface.mjs)
```interface-spec
{
  "actor": "player",
  "status": "experimental",
  "props": { "look": "experimental", "chapters": "experimental", "progress": "experimental", "total": "experimental", "label": "experimental", "tools": "experimental", "ai": "experimental", "base": "experimental", "controls": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": {
    "play": { "status": "experimental", "fields": [] },
    "pause": { "status": "experimental", "fields": [] },
    "seek": { "status": "experimental", "fields": [] },
    "jump": { "status": "experimental", "fields": [] },
    "tap": { "status": "experimental", "fields": [] },
    "inner": { "status": "experimental", "fields": [] },
    "tools": { "status": "experimental", "fields": [] },
    "controls": { "status": "experimental", "fields": [] },
    "playMode": { "status": "experimental", "fields": [] },
    "hands": { "status": "experimental", "fields": [] },
    "leave": { "status": "experimental", "fields": [] },
    "breathe": { "status": "experimental", "fields": [] },
    "scriptHere": { "status": "experimental", "fields": [] },
    "demoOpen": { "status": "experimental", "fields": [] },
    "demoClose": { "status": "experimental", "fields": [] },
    "demoSuggest": { "status": "experimental", "fields": [] },
    "demoAi": { "status": "experimental", "fields": [] }
  },
  "targets": ["screen", "base", "bar", "knob", "chapters", "capsule", "tools", "aiPanel", "aiInput", "aiSend", "aiChip", "chapter:*", "btn:*"],
  "targetsOpen": false
}
```


## 真結構與差異(2026-12-20 更新)
- 進度條/控制列:`.vp.vp-float` 外殼 + `.vp-bottom > .vp-bar/.vp-track/.vp-fill/.vp-ticks i/.vp-knob` 與 `.vp-row`(time、rate、fs),樣式直接吃 shell.css。
- 右側工具列:`.pl-tools`(`.pl-tool-toggle` + `.pl-tool-ai`),大小跟畫面區寬(`cqw`,上下限 7–16px)。
- 互動控制器:互動頁 CSS module 的 `modeHost/stopBtn/stopPlay/stopMain/stopModeBtn`(桌機)與 `bareBar/barePlay/modes/barRate`(窄畫面 < 520px,`pl-narrow`);只取 class 名稱,不改互動頁。
- 目標:`screen`、`base`(基底排位)、`bar`(.vp-bar)、`knob`、`chapters`(.vp-track)、`chapter:N`、`capsule`(桌機 modeHost / 窄版 bareBar)、`tools`(.pl-tools)、`btn:<名稱>`。
- 與真播放器的差異:
  1. 圖示 `ICON` 是複製一份(shell.ts 沒 export;要共用須改 shell.ts 加 export,風險低,影響只有該檔)。
  2. 畫面區是舞台內的一塊方框(不是整個舞台);窄版底部列放在畫面區底而不是頁面底。
  3. 只演出,按了不會讓課程前進;沒有音量、字幕開關、倍速選單。
  4. 桌機膠囊同真的:平時是『播放鍵 + 互動模式』,`hands:true` 才升起成『下一段/離開互動』。
  5. 舞台會放大演員字級,所以底部列字級/顏色在 actor.css 釘成與互動頁相同的值。
  6. 不要用獨立 `translate`/`scale` 屬性置中(舞台量位置看不到,聚光洞會偏)。

## 變更紀錄
- 2026-12-20:新增 controls(動態)、playMode、hands、leave、breathe、scriptHere(互動模式展示:互動模式膠囊、輪到你橘圈、離開互動、綠色提示)。
