# lt10-magic 介面規範

> 狀態:穩定(名稱含課程編號,見第 8 節,待使用者決定是否改名)    規範依據:`actor.ts`(行號以 2026-12-17 撰寫當時為準)、`actor.css`

## 1. 用途

「按鈕規則積木」模擬器:左邊一頁簡化網頁(按鈕、會出現/藏起來的東西、貼名字的數字盒子、骰子),右邊是一列一列「什麼時候 → 就做什麼」的積木,下方積木盒;腳本用 press / snap / edit 等操作示範規則怎麼改變網頁。有狀態演員(`init`/`apply`,`actor.ts:290`、`342`),由兒童版播放器播放(`actor.ts:6`)。

## 2. 使用概況

統計日 2026-12-17,本機資料庫 389 份腳本,含草稿(stats.json):

- 用到的腳本 24 份(排除 tech-news 22 份):`kids/3.x` 11 份、`kids-trial/3.x`(草稿)9 份、`promo/kids-free-reel(-short)` 2 份、`tech-news` 2 份。實際是單元 3 的 5 課(3.1~3.5 及各自的練習子腳本),kids 與 kids-trial 內容幾乎重複。
- cast 項數 24;步驟 82(統計器只數頂層步驟)。cast 代號:`kid`(20)、`magic`(4,宣傳片,和其他演員同台、`hidden: true`)。
- 動作(頂層步驟):press 45、check 12、snap 11、edit 8、fill 4、reload 2。`guess` 統計為 0,但實際在 `kids/3.5.json` 的 checkpoint `options[].steps`(巢狀)裡用到(`kids/3.5.json:72` 起,`guess: 1`~`6`)。統計器與檢查工具都不往巢狀內走,實際使用次數比表上多。
- props 鍵:title 24、emoji 24、buttons 24、rules 24、drawer 16、box 9、dice 8、note 7、things 4。
- 動作欄位:snap.into 11、snap.tap 11、press.tap 31、edit.tap 8、edit.add 2、edit.roll 6、fill.tap 4、reload.tap 2。
- 目標(腳本用到,出現在 `guide.target`、`stage.focus`、`options[].target`、`check`/`answer`):block:* 38、button:* 25、rule:* 16、do:* 14、page 10、drawer 9、box 8、when:* 8、dice 6、code 5、thing:* 4、boxname 4、reload 4、note 2、window 2。

## 3. props(登場設定)

| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| `title` | string | — | 是 | 穩定 | 網頁標題(分頁標籤與 h1);空字串丟錯 | `actor.ts:291`、`433`、`436` |
| `emoji` | string | 無 | 否 | 穩定 | 標題前的圖案 | `actor.ts:436` |
| `note` | string | 無 | 否 | 穩定 | 標題下一段文字;沒寫則沒有 `note` 目標 | `actor.ts:437`、`520` |
| `buttons` | `{id,text}[]` | — | 是,至少 1 個 | 穩定 | 網頁上的按鈕;id 不可重複 | `actor.ts:292`、`324-328`、`443` |
| `things` | `{id,name,text,shown?}[]` | `[]` | 否 | 穩定 | 會出現/藏起來的東西;`name` 是積木上叫它的名字;`shown` 預設 true(`!== false`) | `actor.ts:293`、`301`、`329`、`438` |
| `box` | `{name, value?}` | 無 | 否 | 穩定 | 貼名字的數字盒子;`value` 預設 0,同時是 reload 的起始數字 | `actor.ts:298`、`302-303`、`440` |
| `dice` | `{value?}` | 無 | 否 | 穩定 | 骰子;`value` 預設 1(起始與 reload 後朝上的數字);`!!props.dice` 決定有沒有骰子 | `actor.ts:299`、`304-305`、`441` |
| `rules` | `Rule[]` | `[]` | 否 | 穩定 | 一開始就有的積木列 `{id, when, if?:{is}, do:Effect[]}`;`when` 是按鈕 id 或 `"box"`;`do: []` 畫成空格子 | `actor.ts:300`、`330-334`、`196-208` |
| `drawer` | `{id, do: Effect}[]` | `[]` | 否 | 穩定 | 積木盒;空陣列時不顯示積木盒(`drawer` 目標變 null) | `actor.ts:297`、`335-338`、`588`、`518` |

Effect(`do` 裡的積木)一塊只能有一個鍵(`actor.ts:174`):`say`(非空字串)、`show`/`hide`/`toggle`(thing id,必須存在)、`add`(非 0 整數,要有 box)、`roll`(`[min,max]` 整數且 min < max,要有 dice)、`fireworks`(必須是 `true`)、`paint`(`粉紅`/`黃色`/`藍色`/`綠色`)(`actor.ts:173-194`、`147`)。`when: "box"` 的列要有 box、要寫 `if: {is: 整數}`,且 `do` 不能放 `add`(`actor.ts:199-207`)。

未列出的 props 鍵不報錯、直接忽略(`init` 只讀上表欄位)。

## 4. 動作(kinds / steps)

| 動作 | 欄位 | 時間 | 前置條件 | 錯誤行為 | 狀態 | 依據 |
|---|---|---|---|---|---|---|
| `press` | `press`(按鈕 id)、`tap?` | 照規則逐塊算:`tap?750` + 350 + Σ各塊(say 1000、add 1000、roll 1800、fireworks 2200、其他 800);沒有任何積木做事時改 1000(畫面寫「什麼事都沒發生」) | 按鈕存在 | 按鈕不存在 → 載入丟錯(含第幾步) | 穩定 | `actor.ts:343-346`、`260-265`、`162-165`、`151-153` |
| `snap` | `snap`(積木盒的積木 id)、`into`(規則列 id)、`tap?` | `tap?750` + 1100 | 積木盒有該積木、有該列 | 缺積木/缺列 → 丟錯;放進去後該列驗證不過(例如把 `add` 放進 `when:box` 的列、`roll` 但沒有 dice)→ 丟錯 | 穩定 | `actor.ts:348-356`、`266` |
| `edit` | `edit`(規則列 id)+ **恰好一個**值:`say`/`add`/`roll`/`paint`/`is`,`tap?` | `tap?750` + 1300 | 該列的 `do` 裡有同名積木;`is` 只能改 `when:box` 的列 | 一次改多個或零個 → 丟錯;找不到積木 → 丟錯;新值驗證不過(例如 `add: 0`)→ 丟錯 | 穩定 | `actor.ts:357-375`、`148`、`266` |
| `fill` | `fill`(整數)、`tap?` | `tap?750` + 900 | 有 box | 沒 box / 非整數 → 丟錯 | 穩定 | `actor.ts:376-380`、`266` |
| `reload` | `reload: true`、`tap?` | `tap?750` + 1000 | 無 | 無 | 實驗(只有單元 3.4 在用) | `actor.ts:381-394`、`266` |
| `guess` | `guess`(整數) | 700 | 有 dice | 沒 dice / 非整數 → 丟錯 | 實驗(只有單元 3.5 在用) | `actor.ts:395-399`、`158` |
| `check` | `check`(目標名稱 或 `false`)、`answer`(目標名稱) | 1200(`{check:false}` 腳本都另寫 `ms: 300`) | 無 | `check`/`answer` 不是字串、或不符合目標名稱樣式 → 丟錯;不檢查目標是否真的存在 | 穩定 | `actor.ts:400-403`、`279`、`159` |

行為重點:

- `press`:先按該按鈕的所有列(依 `rules` 順序、每列 `do` 依序),盒子數字有變才再看 `when:"box"` 且 `is` 等於「做完後數字」的列(只有數字變了才檢查,見第 8 節)(`actor.ts:235-256`)。
- `snap` 把整個 `do` 換成只剩這一塊(`actor.ts:353`);積木盒的積木放過還在,可重複用。
- `edit` 只換「第一個同名鍵」的積木(`actor.ts:369-371`);`show`/`hide`/`toggle`/`fireworks` 沒有可改的值。
- `check` 答對 `check === answer` 變綠、答錯變紅搖一搖(`actor.ts:403`、`735-738`);verdict 在下一個 press/snap/edit/fill/reload/guess 時清掉(`actor.ts:232`、`347`),`{check:false}` 手動清。
- `tap: true`:`press`/`snap`/`edit`/`fill`/`reload` 先用虛擬滑鼠點(出發 150ms、到達點擊 750ms)(`actor.ts:410-421`)。
- 骰子結果是固定的,不是亂數(第 6 節)。

## 5. 目標(targets)

寫法 `代號:目標`(例如 `kid:rule:count`);腳本裡 check/answer 與 `guide`/`options` 的 target 也用同一組名稱(`actor.ts:279`、`514-538`)。

| 目標 | 語意 | 何時存在 |
|---|---|---|
| `window` | 整個演員 | 永遠 |
| `page` | 左邊網頁內容區 | 永遠 |
| `code` | 魔法積木整塊 | 永遠 |
| `drawer` | 積木盒 | `drawer` 非空(render 設 `data-show`,`actor.ts:518`、`588`) |
| `title` | 網頁 h1 | 永遠 |
| `note` | 標題下文字 | 有 `note` |
| `box` / `boxname` / `num` | 盒子 / 盒子上的名字 / 盒子裡的數字 | 有 `box` |
| `dice` | 骰子 | 有 `dice` |
| `guess` | 「我猜 N」紙條 | 已 `guess` 之後(render 設 `data-show`,`actor.ts:525`、`692`) |
| `bubble` | 說的話的泡泡 | 當時有說話才量得到(`actor.ts:526`、`704`) |
| `reload` | 重新整理鈕 | 永遠 |
| `button:<id>` | 網頁上的按鈕 | 該按鈕存在 |
| `thing:<id>` | 會出現/藏起來的東西 | 該 thing 存在 |
| `rule:<id>` / `when:<id>` / `do:<id>` | 一整列 / 什麼時候 / 就做什麼的格子 | 該列存在(依目前 `rules` 畫出) |
| `if:<id>` | 「如果」的數字 | 該列是 `when:box` |
| `block:<id>` | 積木盒裡的積木 | 該積木在 `drawer` |

目標找不到時 `target()` 回傳 null(不丟錯)。

## 6. 狀態與 init/apply

- 狀態 `MagicState`(`actor.ts:113-144`):畫面資料(shown、value、dice、guess、bubble、paint、party、quiet、fired、rules、drawer)與可給子腳本 `until` 用的計數(presses、said、appeared、vanished、hits、rolls、snapped、edits)。沒有 `temp`。
- `init` 驗證(丟錯格式):title 必填、buttons 至少一個、按鈕 id/text 必填且不重複、things 要有 id/name/text、rules 的 id 不重複且合法(`checkRule`)、drawer 的 id 與積木合法(`actor.ts:290-340`)。**不**驗證:things id 是否重複、box.value / dice.value 是否整數、drawer id 是否重複。
- `apply` 是純函式(`actor.ts:342`);畫面是時間的純函式:`render` 從 `view.prev`/`view.state`/`ev.local` 重算(`actor.ts:541-553`),按按鈕的逐塊動畫由 `pressPlan(from)` 重播。
- 骰子:第 k 次擲、範圍 [lo,hi] 固定得到同一個數字(`kit.rand('lt10-dice-k-lo-hi')`,`actor.ts:168-171`);若和上一次擲出的相同,往後挪一格(`actor.ts:223-224`)。
- `reload`:恢復 shown、value(回到 `start`)、dice(回到 `dice0`)、guess、bubble、paint、party;**不**重置 rules、rolls、presses 等(`actor.ts:381-394`)。`fill` 會同時改 `start`,所以 reload 後回到被 fill 的數字(`actor.ts:379`)。

## 7. 最小範例

```json
{
  "cast": {
    "demo": {
      "actor": "lt10-magic",
      "props": {
        "title": "示範網頁",
        "emoji": "✨",
        "buttons": [{ "id": "go", "text": "按一下" }],
        "things": [{ "id": "item", "name": "東西", "text": "內容", "shown": false }],
        "box": { "name": "次數", "value": 0 },
        "rules": [
          { "id": "r1", "when": "go", "do": [] },
          { "id": "r2", "when": "box", "if": { "is": 2 }, "do": [{ "show": "item" }] }
        ],
        "drawer": [{ "id": "plus", "do": { "add": 1 } }, { "id": "say", "do": { "say": "你好！" } }]
      },
      "place": "full"
    }
  },
  "steps": [
    { "press": "go", "tap": true, "narration": "還沒有積木,什麼事都沒發生。" },
    { "snap": "plus", "into": "r1", "tap": true },
    { "press": "go" },
    { "press": "go" },
    { "edit": "r2", "is": 3, "tap": true },
    { "check": "box", "answer": "num" },
    { "check": false, "ms": 300 }
  ]
}
```

## 8. 隱性依賴與危險點

### 8.1 「演員不得內含課程個別資訊」檢查(總綱第 7 節)

- [ ] 名稱含課程編號:`lt10` 是「兒童網頁課單元 3」的代號(檔頭 `actor.ts:1`、README 演員表 `README.md:209`)。**未通過**,待使用者決定改名(例如 `rule-blocks`)或拆分。
- [x] 沒有依課程/cast 代號分支的程式(全檔無 `script.title`、cast id 比較)。
- [~] 通用機制與寫死的部分:
  - **通用**:「按鈕(或盒子數字)→ 一串效果」的規則引擎、積木盒、snap/edit 操作、時間為純函式的動畫。
  - **寫死(介面固定文字,且沒有 `labels` 可換語言/換用語)**:`🌐 網頁`、`✨ 魔法積木`、`🧺 積木盒`、`🤔 ……什麼事都沒發生`、`🙈 xx藏起來了`、`放一塊積木`、`點了`/`如果`/`➜ 就`、積木文字(`說「…」`、`顯示「…」`、`放煙火`、`背景變…`)、猜骰子文字(`我猜 N`、`🎉 猜中了！`、`是 N，沒猜中`)(`actor.ts:426-456`、`486-495`、`699`),以及 CSS 的 `還沒有魔法積木`(`actor.css:113`)。全為繁體中文、「魔法」的比喻與兒童版配色綁在一起。
  - **寫死的顏色名稱**:`paint` 只接受 `粉紅/黃色/藍色/綠色` 四個中文名稱(`actor.ts:147`、`192`),不能傳 hex 或其他顏色;預設背景 `#fffaf0`(`actor.ts:641`)。
  - 骰子亂數種子字串含 `lt10-`(`actor.ts:169`、`683`):改名或改種子會讓所有腳本的擲骰結果改變(畫面與課程文字不一致)。
- [x] 預設值是通用空狀態(無 box、無 dice、空 rules)。
- [x] 文字內容全部由腳本傳入(標題、按鈕、東西、說的話)。
- [x] 動作都是操作(press/snap/edit/fill/reload/guess/check),沒有「設定畫面」類動作。
- [~] 單一課才用的:`reload`(只 3.4)、`guess`(只 3.5)、`when:"box"` + `if.is`(3.4)、`paint`/`roll`/`fireworks` 等效果,各自只有一課用,標實驗或需小心(`guess`、`reload` 標實驗)。
- [~] 兩課以上能共用:press/snap/edit/check/fill 在 3.1~3.5 都有用,通過。

### 8.2 程式明文與實際行為的落差、靜默行為

1. **骰子結果的順序依「已擲幾次」決定**:`rollValue(st.rolls.length, lo, hi)`(`actor.ts:222`)。`reload` 不清 `rolls`(`actor.ts:381-394`),所以 reload 後再擲是接著下一個序號,不會重播同樣結果;在腳本前面多/少一次 `press` 擲骰,後面所有結果(含猜中與否的旁白)全部改變,而且不報錯。「和上一次一樣就挪一格」(`actor.ts:224`)也依賴 `st.dice`(reload 後是 `dice0`)。旁白若寫死「擲出 4」,改動前面的步驟就會與畫面不符。
2. **`press` 的時間依當時的規則內容算**:`duration(kind, step, props, prev)` 用 `prev` 的 rules(`actor.ts:263`、`406-408`)。前面的 `snap`/`edit` 改了規則,後面 `press` 的長度就變(例如 `say` 1000ms → `roll` 1800ms → `fireworks` 2200ms)。腳本用 `ms` 覆寫會截斷後面的段落(`ms` 比總段長短時動畫是否按比例縮,**待確認**,見 `stage.ts:436`)。
3. **`when:"box"` 的列只在「這次按鈕讓數字有變」才檢查**(`actor.ts:244`),且只比較「全部按鈕積木做完之後」的最終數字(`actor.ts:245`)。`fill` 設成剛好等於 `is` 不會觸發;一次按鈕先 +1 再 −1 不會觸發;`do: []` 的 box 列不計 `hits`(`actor.ts:246`)。
4. **`snap` 會丟掉原本整列的積木**(`actor.ts:353`),不是附加;`edit` 只換第一個同名鍵(`actor.ts:369-371`)。
5. **`edit` + `tap` 的滑鼠一律點 `do:<列>`**(`actor.ts:415`),即使是改 `is`(畫面上改的是 `.mg-is`,`actor.ts:612`)——改 `is` 時虛擬滑鼠落在「就做什麼」格子而不是數字上。`edit.is` + `tap` 在 `kids/3.4.json` 有 2 處(含 kids-trial 副本共 4 處),都會受影響。
6. **`tap: true` 在 `guess`/`check` 也會被排進時間**:`segments` 對所有動作都加 750ms 的 tap 段(`actor.ts:261`、`267`),但 `cursor` 沒有這兩個動作的目標(`actor.ts:412-418`),結果是多停 750ms、沒有滑鼠。腳本目前沒這樣寫。
7. **`check` 只驗證目標名稱的格式,不驗證目標存在**(`actor.ts:402`):`check: "boxname"` 但沒有 box,不報錯、畫面也沒有任何顏色(`actor.ts:733-734`)。`bubble`、`guess`、`drawer`、`note` 這類「有條件才存在」的目標尤其容易落空。
8. **`focus`/`callout` 指到暫時不存在的目標(`bubble` 沒說話、`guess` 還沒猜、`drawer` 為空)時 `target()` 回傳 null**:舞台怎麼處理(略過、報錯、位置為 0),**待確認**(檔頭註明「沒說話時量不到」,`actor.ts:47`)。
9. **`say`/`paint`/`is`/`add`/`roll` 同時寫在 `edit` 步驟裡的欄位名與其他演員可能撞鍵**:`edit`、`press`、`check`、`fill`、`reload`、`snap`、`guess` 都是常見名稱。同一份腳本若有別的演員也會這些動作,舞台會報「都會這個動作,請用 on 指定演員」(`stage.ts:399`)。宣傳片 `kids-free-reel` 同台有 lt9-wear、kid-tree、lt11-helper,全部步驟都寫了 `on`(實際 14 處 `on: "magic"`)。新腳本和多演員同台時必須寫 `on`。
10. **props 打錯鍵不報錯**:未知鍵被忽略(`actor.ts:290-340` 只讀已知欄位)。`rules[].do` 以外,`rules[].if` 只在 `when:"box"` 才讀;`things[].shown` 非 `false` 一律視為顯示(`actor.ts:301`)。
11. **layout 依賴**:`kit.tallWatch(root)`(`actor.ts:480`)依長寬比 h > w × 1.1 切直排(`kit.ts:423`、`record/actors/kid-reel/layout.ts:34`);積木盒在最底下,`place` 的 h 太小時會被字卡擋住,腳本要自己選 place(kids 用 1800×840 / 1000×1340)。

## 9. 異動紀錄

- 2026-12-17:新增本規範(依程式現況撰寫,未異動程式)。

## 機器可讀規範(給 check-script-interface.mjs)

```interface-spec
{
  "actor": "lt10-magic",
  "status": "stable",
  "props": {
    "title": "stable",
    "emoji": "stable",
    "note": "stable",
    "buttons": "stable",
    "things": "stable",
    "box": "stable",
    "dice": "stable",
    "rules": "stable",
    "drawer": "stable"
  },
  "propsOpen": false,
  "stepFields": [],
  "kinds": {
    "press":  { "status": "stable", "fields": ["tap"] },
    "snap":   { "status": "stable", "fields": ["into", "tap"] },
    "edit":   { "status": "stable", "fields": ["say", "add", "roll", "paint", "is", "tap"] },
    "fill":   { "status": "stable", "fields": ["tap"] },
    "reload": { "status": "experimental", "fields": ["tap"] },
    "guess":  { "status": "experimental", "fields": [] },
    "check":  { "status": "stable", "fields": ["answer"] }
  },
  "targets": ["window", "page", "code", "drawer", "title", "note", "box", "boxname", "num", "dice", "guess", "bubble", "reload", "button:*", "thing:*", "rule:*", "when:*", "do:*", "if:*", "block:*"],
  "targetsOpen": false
}
```
