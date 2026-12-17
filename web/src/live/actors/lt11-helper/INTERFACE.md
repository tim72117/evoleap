# lt11-helper 介面規範

> 狀態:穩定(名稱含課程編號,見第 8 節,待使用者決定是否改名)    規範依據:`actor.ts`(行號以 2026-12-17 撰寫當時為準)、`actor.css`、`actor.test.ts`

## 1. 用途

「模擬 AI 小幫手」:一個簡化網頁模型(部分 parts)、一個機器人加對話、一盤卡片;孩子(腳本)點卡片等於說話,小幫手照卡片寫好的做法(ops)改網頁並回答;另有目標圖比對與草圖拆成句子的紙。不接真的 AI,所有回答都由腳本/卡片寫好。有狀態演員(`init`/`apply`,`actor.ts:454`、`473`)。

## 2. 使用概況

統計日 2026-12-17,本機資料庫 389 份腳本,含草稿(stats.json):

- 用到的腳本 16 份(排除 tech-news 14 份):`kids/4.x` 12 份、`promo/kids-free-reel(-short)` 2 份、`tech-news` 2 份。實際是單元 4 的 5 課。沒有 kids-trial 副本。
- cast 項數 16;步驟 54(統計器只數頂層步驟)。cast 代號:`kid`(12)、`helper`(4,宣傳片,和其他演員同台、`hidden: true`、`props: {}`)。
- 動作(頂層步驟):reply 13、send 12、make 12、check 6、deal 6、compare 4、draw 4、ask 4、mark 2、split 1、press 1、cheer 1。`pick` 實際在 `kids/4.2-build.json` 用到、`sketch` 在 `kids/4.4-sketch.json` 用到(都在 checkpoint `options[].steps` 巢狀內,統計器與檢查工具不往內檢查);`unpick`、`clear` 沒有腳本用。
- props 鍵:page 5、goal 5、cards 4、paper 4、sketch 2、starsOf 1、compose 1、templates 1、palette 1。
- 動作欄位:ask.tap 4、press.tap 1、reply.mood 2、make.mood 1。
- 目標(腳本用到):card:* 41、part:* 11、paper 10、tool:* 5、page 4、window 4、tpl:* 3、tray 3、helper 2、chat 2、compose 1、send 1。

## 3. props(登場設定)

| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| `page` | `{bg?, parts: Part[]}` | 空白網頁 `{parts: []}` | 否 | 穩定 | 一開始的網頁;parts id 不可重複,每個要有 id 與合法 kind | `actor.ts:455`、`197-207`、`193-196` |
| `cards` | `Card[]` | `[]` | 否 | 穩定 | 卡片盤:`{id,text,tag?,ops?,reply?,mood?,star?}`;`text` 的 `[[…]]` 是重點字;id 不可重複 | `actor.ts:457-463`、`825` |
| `goal` | 同 `page` | 無 | 否 | 穩定 | 目標圖;有寫就在左邊紙上畫出、狀態 `ok` 算與目標一樣的部分 | `actor.ts:456`、`259-274` |
| `paper` | `"goal"\|"sketch"\|"none"` | 有 goal → `goal`;有 `sketch`/`templates`/`palette`(真值)→ `sketch`;否則 `none` | 否 | 穩定 | 左邊的紙 | `actor.ts:560` |
| `sketch` | `Box[]` | `[]` | 否 | 穩定 | 草圖一開始的格子 `{id,kind,label,say?,part?}`;id、kind 必須合法 | `actor.ts:465-466` |
| `templates` | `{id,name,emoji?,boxes}[]` | `[]` | 否 | 實驗(1 份腳本) | 草圖範本按鈕;只驗證 `id` 與 `boxes` 是陣列 | `actor.ts:464`、`563`、`567` |
| `palette` | boolean | false | 否 | 實驗(1 份腳本) | 紙上方的「標題、圖片、段落、清單、按鈕」五支畫筆 | `actor.ts:568`、`182` |
| `compose` | boolean | false | 否 | 實驗(1 份腳本) | 卡片盤左邊有「你要說的話」與「送出」;預設點卡片的互動改成 `pick` | `actor.ts:562`、`451`、`786-791` |
| `starsOf` | number | 無 | 否 | 實驗(1 份腳本) | 右上角星星空位數;不寫就不顯示星星,也沒有 `stars` 目標 | `actor.ts:636`、`741-744` |

Part:`{id, kind(h1|h2|p|img|ul|ol|button|link|game), text?, emoji?, items?, button?, results?, color?, bg?, size?(s|m|l|xl), bold?, align?(left|center)}`(`actor.ts:60-73`、`838-859`)。未知的 props 鍵不報錯、被忽略。

## 4. 動作(kinds / steps)

小幫手回應類動作(ask / send / make / reply)的時間:`tap?750`(僅 ask、send)+ 我說話 800(有 `me` 時)+ 想一想 1100(reply 動作為 700;有回覆或有 ops 時)+ 每項 op 700 + 回答打字 `kit.typeDuration(reply, 12 字/秒) + 500`(`actor.ts:366-382`、`184-188`)。

| 動作 | 欄位 | 時間 | 前置條件 | 錯誤行為 | 狀態 | 依據 |
|---|---|---|---|---|---|---|
| `ask` | `ask`(卡片 id)、`tap?` | 同上(含 tap) | 卡片盤有該卡 | 沒有該卡 → 丟錯;卡片的 ops 對不上網頁 → **略過不報錯**(見 8.2) | 穩定 | `actor.ts:339-342`、`292-296`、`341` |
| `pick` | `pick`(卡片 id)、`tap?` | 500(+750) | compose 不是必要的,但只有 compose 才畫「你要說的話」 | 沒有該卡 → 丟錯;已在句子裡再 pick 就拿出來(切換) | 實驗 | `actor.ts:496-501`、`384-386` |
| `unpick` | `unpick`(卡片 id)、`tap?` | 500(+750) | 卡片已在句子裡 | 不在句子裡 → 丟錯 | 實驗 | `actor.ts:502-504` |
| `clear` | `clear: true` | 500 | 無 | 無 | 實驗 | `actor.ts:505-506` |
| `send` | `send: true` 或 `send: "一句話"`,`tap?` | 同上 | `true`:句子裡有卡片(沒有時小幫手說「先點卡片…」不報錯);字串:不能是空字串 | 空字串 → 丟錯;句子裡的卡 id 不存在 → 丟錯;非字串一律當 `true`(含 `false`) | 穩定 | `actor.ts:343-351`、`491` |
| `make` | `make`(做法陣列)、`reply?`、`mood?`、`star?` | 同上 | 做法對得上當時網頁 | `make` 不是陣列 → 丟錯;做法對不上網頁(id 不存在等)→ **丟錯**(strict) | 穩定 | `actor.ts:352-355`、`486`、`208-244` |
| `reply` | `reply`(非空字串)、`mood?`、`star?` | 同上(想一想 700) | 無 | 空/非字串 → 丟錯 | 穩定 | `actor.ts:356-359` |
| `deal` | `deal`(卡片陣列) | 400 + 張數 × 120 | 每張要有 id 與 text | 不是陣列/缺 id、text → 丟錯 | 穩定 | `actor.ts:507-511`、`389-390` |
| `mark` | `mark`(部分 id 或 `false`)、`same?` | 900 | 網頁上有該部分 | 沒有 → 丟錯;`mark:false` 清掉所有圈 | 穩定 | `actor.ts:512-518`、`391-392` |
| `compare` | `compare: true/false` | true:400 + 目標圖部分數 × 250;false:400 | `true` 要有 `goal` | 沒有 goal → 丟錯 | 穩定 | `actor.ts:519-521`、`393-394` |
| `check` | `check`(目標名稱 或 `false`)、`answer`(目標名稱) | 1200 | 無 | 不是字串 → 丟錯;**不驗證目標名稱樣式與是否存在** | 穩定 | `actor.ts:522-525`、`395-396` |
| `sketch` | `sketch`(範本 id 或 `"blank"`)、`tap?` | 500 + 300×4 = 1700(+750) | 範本存在 | 範本不存在 → 丟錯 | 實驗 | `actor.ts:422-427`、`397-398` |
| `draw` | `draw`(畫筆種類字串,或完整格子 `{id,kind,label,...}`)、`tap?` | 800(+750) | id 不重複、kind 合法 | 非法 kind/格子 id 重複 → 丟錯 | 實驗 | `actor.ts:428-434`、`399-400` |
| `split` | `split: true` | 400 + 草圖格數 × 450 | 草圖至少一格 | 草圖是空的 → 丟錯 | 實驗 | `actor.ts:435-441`、`401-402` |
| `press` | `press`(部分 id)、`tap?` | 900(+750) | 該部分的 kind 是 button/game/link | 不存在或其他 kind → 丟錯 | 穩定 | `actor.ts:526-531`、`403-404` |
| `cheer` | `cheer: true` | 2000 | 無 | 無 | 實驗 | `actor.ts:532-533`、`405-406` |

做法 ops(`make` 的陣列、卡片的 `ops`):`{add: Part, after?}`(`after` 不寫加最後、`null` 加最前、字串放在該部分後、陣列放在「第一個已在網頁上的」後面,都不在就放最上面;同 id 已存在且沒寫 after 就原位換掉)、`{set: id, ...STYLE 鍵}`(`set: "page"` 只改 `bg`)、`{remove: id}`、`{move: id, after?}`(`after` 不寫是搬到最後、`null` 搬到最前)(`actor.ts:208-244`、`168`)。

## 5. 目標(targets)

寫法 `代號:目標`(`actor.ts:627-642`)。

| 目標 | 語意 | 何時存在 |
|---|---|---|
| `window` | 整個演員 | 永遠 |
| `helper` | 機器人 | 永遠 |
| `chat` | 對話區 | 永遠 |
| `page` | 做出來的網頁 | 永遠 |
| `paper` | 左邊的紙 | `paper` 不是 `none` |
| `tray` | 卡片盤 | 永遠 |
| `compose` / `send` | 你要說的話 / 送出鈕 | `props.compose` 為真 |
| `stars` | 星星列 | `props.starsOf` 為真 |
| `part:<id>` | 網頁上的部分 | 該部分目前在網頁上 |
| `goal:<id>` | 目標圖上的部分 | `paper` 為 `goal` 且該部分在目標圖上 |
| `box:<id>` | 草圖的格子 | `paper` 為 `sketch` 且該格存在 |
| `card:<id>` | 卡片 | 該卡目前在卡片盤上 |
| `tpl:<id>` | 範本按鈕 | 有 `templates` |
| `tool:<kind>` | 畫筆 | `palette` 為真,且 kind 屬於 `h1`/`img`/`p`/`ul`/`button` |

找不到時 `target()` 回傳 null,不丟錯。`part:*` 與 `goal:*` 靠不同的 CSS 選擇器區分(`.lh-page` / `.lh-sheet`,`actor.ts:639`)。

## 6. 狀態與 init/apply

- 狀態 `HelperState`(`actor.ts:140-164`):page、goal、cards、draft(句子裡的卡)、chat、mood、stars、ok、built、marks、sames、compare、sketch、split、asked、sent、presses、pressed、verdict、cheer、templates。`templates` 放在狀態是因為 `apply` 拿不到 props(`actor.ts:162`)。可給子腳本 `until` 用的:stars、ok、marks、sketch、built、asked、sent、pressed(`actor.ts:47-48`)。
- `init` 驗證:page/goal 的 parts 是陣列、每個 part 有 id 與合法 kind、id 不重複;cards 每張要有 id 與字串 text、id 不重複;templates 每個要有 id 與 boxes 陣列;sketch 每格要有 id 與合法 kind(`actor.ts:454-471`)。**不**驗證:卡片的 `ops`、`reply`、`mood`、`star`、範本裡 boxes 的內容。
- `apply` 開頭先清 `verdict`、`cheer`(`actor.ts:474`),所以 `check` 的顏色只維持到下一個演員動作;舞台動作(wait、card…)不經過 `apply`,不會清。
- 回應類動作(ask/send/make/reply)的「這一步小幫手要說、要做什麼」由 `responseOf` 統一算,`apply` 與 `render` 共用,動畫才能一項一項播(`actor.ts:338-361`)。畫面是時間的純函式(`render` 從 `view.prev`/`ev.local` 重算,`actor.ts:645-663`)。
- `ok`(和目標一樣的部分)與 `built` 在每次 `apply` 後由 `finish` 重算(`actor.ts:274`);比對規則見 8.2。

## 7. 最小範例

```json
{
  "cast": {
    "bot": {
      "actor": "lt11-helper",
      "props": {
        "page": { "parts": [{ "id": "t", "kind": "h1", "text": "示範標題" }, { "id": "b", "kind": "button", "text": "按我" }] },
        "goal": { "parts": [{ "id": "t", "kind": "h1", "text": "示範標題", "color": "#e53935" }, { "id": "b", "kind": "button", "text": "按我" }] },
        "cards": [
          { "id": "c1", "text": "把[[標題]]改成紅色", "ops": [{ "set": "t", "color": "#e53935" }], "reply": "好了,標題變紅色。", "star": "s1" },
          { "id": "c2", "text": "把[[那個]]改成紅色", "reply": "哪一個呀?", "mood": "puzzled" }
        ],
        "starsOf": 1
      },
      "place": "full"
    }
  },
  "steps": [
    { "ask": "c2", "tap": true },
    { "ask": "c1", "tap": true },
    { "compare": true },
    { "send": "請把按鈕加大" },
    { "make": [{ "set": "b", "size": "xl" }], "reply": "好了!" },
    { "compare": false },
    { "cheer": true }
  ]
}
```

## 8. 隱性依賴與危險點

### 8.1 「演員不得內含課程個別資訊」檢查(總綱第 7 節)

- [ ] 名稱含課程編號:`lt11` 是「兒童網頁課單元 4」(檔頭 `actor.ts:1`、`README.md:210`)。**未通過**,待使用者決定改名(例如 `ai-helper-sim`)或拆分。
- [x] 沒有依課程/cast 代號分支的程式。
- [~] 通用機制與寫死的部分:
  - **通用**:簡化網頁模型 + ops(add/set/remove/move)、卡片當成「說一句話」、與目標圖比對、草圖拆成句子、時間為純函式的逐項動畫。
  - **寫死的角色與文字(沒有 `labels` 可換)**:機器人名稱「小幫手」、視窗標題「小幫手做的網頁」、狀態字「做做看…/想一想…/聽不太懂/等你說」、`🎯 目標`/`✏️ 草圖`、`送出 ➜`、`點卡片,拼出你要說的話`、`（還是空空的）`、`（一張空白的紙）`、`一樣的:n / m`、`第 n 句`、`不一樣`/`一樣 ✓`(`actor.ts:566`、`573`、`591`、`597`、`740`、`707`、`779`、`833`、`858`、`867`)。
  - **寫死的小幫手回覆**(腳本沒寫 reply 時會冒出來):「好了!我照你說的做好了。」「嗯……我聽不太懂,可以說清楚一點嗎?」「網頁上還找不到要改的地方,先請我把它做出來,再來改吧!」「先點卡片,拼出你要說的話吧!」,以及 `make` 沒寫 reply 時的「好了!」(`actor.ts:329`、`333`、`348`、`354`)。
  - **寫死的畫筆**:`PEN` 表(標題/小標題/段落/圖片/清單/編號清單/按鈕/連結/小遊戲的中文名稱、圖示、預設文字「我的網站」「這裡寫一段介紹。」「按我」「去另一頁」、預設清單項「第一項、第二項、第三項」)(`actor.ts:171-181`、`276-287`);拆成句子時的預設口語「最上面/接著/最下面放一個[[標題]]」(`actor.ts:286-287`)。
  - 彩帶種子字串 `lt11-cheer`(`actor.ts:622`)。
- [x] 預設值是通用空狀態(空網頁、無卡片)。
- [x] 文字內容(頁面、卡片、回答、星星)由腳本傳入;例外是上述固定標籤與預設回覆。
- [~] 動作大多是操作;`deal`(換一盤卡片)、`mark`、`compare` 偏「設定畫面」,但各自有明確語意。
- [~] 只有一課用的:`draw`/`split`/`sketch`(4.4)、`cheer`(4.5)、`pick`(4.2)、`compose`/`templates`/`palette`/`starsOf` 各只有 1 份腳本,全標實驗。
- [~] 兩課以上能共用:ask/send/make/reply/check/deal/compare/mark/press 跨 2 課以上,通過。

### 8.2 程式明文與實際行為的落差、靜默行為

1. **卡片的 ops 打錯 id,載入時不報錯,只會被當作「小幫手找不到要改的地方」**:`ask` 與 `send: true` 用 loose 模式(`actor.ts:341`、`350`、`486`),`tryCard` 把丟錯的 op 全吞掉(`actor.ts:298-309`);只有 `make` 是 strict、會丟錯(`actor.ts:352-355`)。後果:卡片 ops 的 `set`/`remove`/`move` 目標 id 寫錯、或 `add` 的 `after` 寫錯,畫面上會變成「困惑」回覆、不給星星(`actor.ts:324-329`),腳本作者很難發覺。卡片的一張多個 ops,只要有一個做得到就算做到,其他略過、照給星星(`actor.ts:325`)。這是設計(示範「說不清楚的卡片會做錯」),但容易誤觸。
2. **同一張卡片的 `reply` 與 `mood: "puzzled"` 在 ops 全落空時被當成「故意說錯」照用**,否則換成固定的「網頁上還找不到…」(`actor.ts:326-329`):`mood` 才是判斷依據,不是 `reply` 內容。
3. **`reply` 同時是動作名稱與 `make` 的欄位**:`{ "make": [...], "reply": "..." }` 之所以被當作 `make`,是因為舞台取「`kinds` 陣列裡第一個出現在步驟的鍵」(`stage.ts:401`、`430`),而 `make` 排在 `reply` 前面(`actor.ts:166`)。若有人調整 `KINDS` 的順序,所有 make 步驟會悄悄變成只有回答、沒有改網頁。**KINDS 順序是介面的一部分**。
4. **`set: "page"` 保留字**:任何 `id` 叫 `page` 的 part 永遠無法被 `set`(會變成改網頁背景,`actor.ts:229`);`checkPart` 不禁用此 id(`actor.ts:193-196`)。`set: "page"` 只讀 `bg`(其他鍵忽略),也無法把背景清掉(`patch.bg ?? page.bg`)。
5. **`set` 只讀 STYLE 鍵**:`text/emoji/items/button/results/color/bg/size/bold/align`(`actor.ts:168`);`kind`、`id` 或打錯的鍵(例如 `colour`)被悄悄忽略,`{ "set": "x" }` 沒帶任何鍵也算「做到」(卡片會給星星,`actor.ts:300-304`)。
6. **目標圖比對(`ok`)的規則**:只比對目標有寫的欄位(`undefined` 表示不限,`actor.ts:268`);比對的鍵是 `kind/text/emoji/items/button/color/bg/size/bold/align`,**不含 `results`**(`actor.ts:169`);而且「排在目標裡更前面、且網頁上有的部分」都必須在它上面才算一樣(`actor.ts:269`),所以順序不對時一個部分的字都對也算不一樣。`"page"` 只在目標有寫 `bg` 時才進 `ok`(`actor.ts:262`)。分數分母 = parts 數 + (有 `goal.bg` ? 1 : 0)(`actor.ts:706`)。
7. **`paper: "sketch"` 但同時有 `goal`**:目標圖不畫,但 `ok` 仍會算、`compare: true` 不報錯(`actor.ts:700-708`、`520`)。`paper` 的預設判斷用真值,`sketch: []` 也算真(`actor.ts:560`)。
8. **草圖拆成句子靠「格子 id = 網頁部分 id」**:`split` 產生的卡片 id 與 `after` 都用格子 id(`actor.ts:439`),但 `partOfBox` 若格子有自己的 `part`,實際加進網頁的部分 id 是 `part.id`(`actor.ts:277-278`)。兩者不同時,`after` 找不到前一個,新部分被放到最上面,順序悄悄錯掉,不報錯。
9. **範本 `boxes` 不驗證 kind**:`init` 只檢查 `id` 與 `boxes` 是陣列(`actor.ts:464`);box 的 kind 打錯,要到 `render`(`PEN[b.kind].icon`,`actor.ts:872`)或 `split` 才丟 TypeError,不是載入時。
10. **`draw` 字串形式的格子 id 是 `b${n+1}`**(`actor.ts:429-430`),和範本/`sketch` 裡已有的 `b2` 之類相撞就丟錯;腳本的格子 id 命名最好避開 `b<數字>`。`tap` 的目標是 `tool:<kind>`,只有 `h1/img/p/ul/button` 五種畫筆存在(`actor.ts:182`);`draw: "game"` 加 `tap` 時虛擬滑鼠找不到目標(舞台處理方式**待確認**)。
11. **`deal` 不清 `asked` 與 `stars`**(`actor.ts:510`):換一盤新卡時,沿用舊 id 的卡片會顯示「說過」的小勾。目前腳本沒有重用 id(已查 4.x),但若重用就會出錯。`star` id 全腳本共用,同 id 只算一次(`actor.ts:482`)。
12. **`send` 的 `true` 判斷是「非字串」**:`send: false`、`send: 1` 都當 `true`,一樣會送出句子(`actor.ts:343`、`491`)。`send: ""` 才丟錯。字串形式的 `send` 不產生回答、也不清句子,**後面一定要接 `make` 或 `reply`**,否則小幫手沒回應(不報錯)。
13. **`tap` 對 `make`/`reply`/`check`/`mark`/`compare`/`deal`/`split`/`cheer` 無效**:`segments` 只在 ask/send/pick/unpick/sketch/draw/press 加 tap 段(`actor.ts:376`、`386`、`398`、`400`、`404`);`cursor` 也只認 ask/pick/unpick/send/press/sketch/draw(`actor.ts:545-553`),其他寫了 `tap` 被悄悄忽略。
14. **時間依賴文字與狀態**:`reply` 的時間依回答文字長度(`actor.ts:380`)、`compare`/`split`/`deal` 依目標圖部分數/草圖格數/卡片數(`actor.ts:390`、`394`、`402`),改內容就改變步驟長度與後面所有步驟的時間點;靠 `ms` 覆寫會截斷分段(是否按比例縮**待確認**,`stage.ts:436`)。`ask`/`send` 的 `duration` 還依 `prev` 狀態算 ops 數(`actor.ts:371`)。`sketch` 動作固定 1700ms,只逐格展示前 5 格(`actor.ts:398`、`711`),範本格數更多時後面的格子在動作結束才一次出現。
15. **多演員同台要寫 `on`**:`ask/pick/send/make/reply/deal/mark/check/press/clear/split/draw/sketch` 都是常見名稱;宣傳片 `kids-free-reel` 同台有 lt9-wear、lt10-magic 等,全部步驟都有 `on: "helper"`(8 處)(`stage.ts:399`)。
16. **style 屬性沒有跳脫**:`color`、`align` 直接串進 `style="…"`(`actor.ts:839-840`、`859`),含引號的值會破壞標記;`bg` 有跳脫(`actor.ts:844`)。內容由腳本作者控制,風險低,但 INTERFACE 使用者要寫純色字串。
17. **`check` 的 `answer`/`check` 不驗證**(和 lt10-magic 不同):寫成不存在的目標,畫面沒有任何顏色也不報錯(`actor.ts:524`、`799-801`)。`card:`/`part:` 的目標要在**當時**畫面上才有(例如 `deal` 之前的卡片已被換掉)。
18. **`cheer` 的狀態欄位不持久**:`apply` 每次開頭把 `cheer` 清成 false(`actor.ts:474`),畫面只依 `ev.p` 播(`actor.ts:807`),不能用 `until` 判斷「已慶祝」。

## 9. 異動紀錄

- 2026-12-17:新增本規範(依程式現況撰寫,未異動程式)。

## 機器可讀規範(給 check-script-interface.mjs)

```interface-spec
{
  "actor": "lt11-helper",
  "status": "stable",
  "props": {
    "page": "stable",
    "cards": "stable",
    "goal": "stable",
    "paper": "stable",
    "sketch": "stable",
    "templates": "experimental",
    "palette": "experimental",
    "compose": "experimental",
    "starsOf": "experimental"
  },
  "propsOpen": false,
  "stepFields": [],
  "kinds": {
    "ask":     { "status": "stable", "fields": ["tap"] },
    "pick":    { "status": "experimental", "fields": ["tap"] },
    "unpick":  { "status": "experimental", "fields": ["tap"] },
    "clear":   { "status": "experimental", "fields": [] },
    "send":    { "status": "stable", "fields": ["tap"] },
    "make":    { "status": "stable", "fields": ["reply", "mood", "star"] },
    "reply":   { "status": "stable", "fields": ["mood", "star"] },
    "deal":    { "status": "stable", "fields": [] },
    "mark":    { "status": "stable", "fields": ["same"] },
    "compare": { "status": "stable", "fields": [] },
    "check":   { "status": "stable", "fields": ["answer"] },
    "sketch":  { "status": "experimental", "fields": ["tap"] },
    "draw":    { "status": "experimental", "fields": ["tap"] },
    "split":   { "status": "experimental", "fields": [] },
    "press":   { "status": "stable", "fields": ["tap"] },
    "cheer":   { "status": "experimental", "fields": [] }
  },
  "targets": ["window", "helper", "chat", "page", "paper", "tray", "compose", "send", "stars", "part:*", "goal:*", "box:*", "card:*", "tpl:*", "tool:*"],
  "targetsOpen": false
}
```
