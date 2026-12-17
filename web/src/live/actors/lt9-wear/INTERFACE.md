# lt9-wear 介面規範

> 狀態:實驗(名稱含課程編號、預設內容含課程個別資訊,見第 8 節)    規範依據:`actor.ts`、`actor.css`(行號以 2026-12-17 撰寫當時為準)

## 1. 用途

「網頁換裝」示範盤:左邊是一張可換樣子的網頁名片(標題、圖片、段落、按鈕、小卡片排),右邊是「衣櫃」工具盤(色盤、字級、粗細、邊框與留白滑桿、排法與對齊),點工具名片那一塊就換上新的樣子;可選的任務、「看得清不清楚」小眼睛、盒子眼鏡、一句話旁白。(`actor.ts:1-41`)

## 2. 使用概況

統計日 2026-12-17,本機資料庫 389 份腳本,含草稿(`stats.json` 與自行 deep 掃描,含 `interact.spots`、`checkpoint` 巢狀步驟)。

- 用到的腳本 14 份(排除 tech-news 為 12:另 2 份是宣傳片 `promo/kids-free-reel*.json`,同檔另有 `tech-news/` 副本),cast 14、步驟 42(頂層)。其餘為兒童網頁課單元 2(`kids/2.1`~`2.5` 與各自的 `-paint/-size/-box/-line/-design` 子腳本)。**全部使用者都是同一組兒童課與其宣傳片**。
- cast 只用 `place`(14)、`hidden`(4,宣傳片)。cast 代號:兒童課固定用 `kid`(子腳本 `interact.on`、`guide.target`、`spots.target` 都寫 `kid:…`);宣傳片用 `wear`。
- props:`title` 14、`tools` 14、`look` 12、`meter` 6、`goals` 4、`parts` 2、`ordered` 1、`cards` 0。
- 動作(出現次數 / 用到的腳本數):`wear` 40 / 9、`pick` 5 / 3、`note` 7 / 2、`outfit` 4 / 2、`reset` 2 / 2、`boxes` 3 / 2。`wear` 常帶 `tap`(27)。
- 目標:`kid:page` 8、`kid:panel` 4、`kid:meter` 2、`kid:row:*` 8、`kid:part:button`、`kid:mini:0` 各 1;其餘目標沒有腳本用。
- 子腳本的 `until.count` 用到狀態欄位:`achieved`(5)、`tried`(1),見第 6、8 節。

## 3. props(登場設定)

| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| `title` | 字串 | `我的寵物名片` | 否 | 穩定 | 網址列上的文字 | `actor.ts:478` |
| `parts` | `[{ id, text? }]`,id 為 `h1`、`img`、`p`、`button`、`cards`(`card` 一定有,不能列) | 預設四塊:`h1`「小花」、`img`「🐱」、`p`「我是一隻愛睡午覺的橘貓。」、`button`「摸摸我」 | 否 | 穩定 | 名片上的部位,由上到下。不認得的 id、重複、列 `card` → init 丟錯。**寫了就整個取代預設(預設裡沒有 `cards`)** | `actor.ts:175-180`、`actor.ts:294-296`、`actor.ts:363-369` |
| `cards` | `[{ icon, name }]` | 預設三張:🐱小花、🐶阿福、🐰咪咪 | 否 | 實驗 | `cards` 部位裡的小卡片;只在 `parts` 含 `cards` 時有意義。沒有腳本用 | `actor.ts:181-185`、`actor.ts:464` |
| `look` | `{ <部位>: { color?, bg?, size?, bold?, border?, pad?, margin?, dir?, align? } }` | 各部位預設(`DEFAULT_LOOK`) | 否 | 穩定 | 起始的樣子;部位不在名片上、值不合法 → init 丟錯。`reset` 會回到這個樣子 | `actor.ts:167-174`、`actor.ts:370-376` |
| `tools` | `[{ part, prop, label?, values? }]` | `[]`(沒有衣櫃,衣櫃不顯示,名片置中) | 否 | 穩定 | 衣櫃裡的工具,由上到下。`part` 要在名片上、`prop` 要在 9 個欄位內、`dir`/`align` 只能用在 `card`/`cards`、`values` 每個值要合法 → init 丟錯 | `actor.ts:377-382`、`actor.ts:499`、`actor.css:21-22` |
| `meter` | 部位 id | 無(不顯示小眼睛) | 否 | 穩定 | 依該部位的文字色與背後背景色的 WCAG 對比(門檻 3)顯示「看得清楚/看不清楚」;部位不在名片上 → 丟錯 | `actor.ts:389`、`actor.ts:238-262`、`actor.ts:630-634` |
| `goals` | `[{ id, label, part, set?, min?, readable?, changed? }]` | `[]`(不顯示任務) | 否 | 穩定 | 任務。`set` 要完全相同、`min` 是數字至少(只有 border/pad/margin)、`readable` 看得清楚與否、`changed` 和起始不同;寫了的條件都要成立。缺 id/label、部位不在名片上、`set` 非法 → 丟錯 | `actor.ts:383-388`、`actor.ts:264-272` |
| `ordered` | 布林 | `false` | 否 | 實驗 | `true` 時任務一關一關來,只檢查目前這一關,畫面只顯示目前這一關(排法任務附目標小圖) | `actor.ts:401`、`actor.ts:274-279`、`actor.ts:648-653` |

props 不是開放的,但 `init` 不檢查多餘的鍵(拼錯被忽略)。

## 4. 動作(kinds / steps)

`KINDS` 共 6 個(`actor.ts:115`)。樣子欄位共 9 個(`PROPS`,`actor.ts:116`),各部位可用的值:

| 欄位 | 值 | 可用的部位 |
|---|---|---|
| `color`、`bg` | `black white navy blue red orange yellow green purple pink cream lemon sky mint peach`;`bg` 另有 `none` | 全部 |
| `size` | `s m l xl`(圖片是圖的大小) | 全部(對 `card`、`cards` 沒有視覺效果,見第 8 節) |
| `bold` | `true` / `false` | 全部(同上) |
| `border`、`pad`、`margin` | `0`~`3` | 全部 |
| `dir` | `column`、`row` | 只有 `card`、`cards` |
| `align` | `start`、`center`、`end` | 只有 `card`、`cards` |

依據:`actor.ts:134-165`、`actor.ts:190-209`。

| 動作 | 欄位 | 時間(ms) | 前置條件 | 錯誤行為 | 狀態 | 依據 |
|---|---|---|---|---|---|---|
| `pick` | 值:部位 id 或 `false`;`tap`(選用,布林) | 800,`tap` 時 +750 | 部位在名片上 | 不在 → 丟錯;`false` 取消選取 | 穩定 | `actor.ts:407-411`、`actor.ts:285`、`actor.ts:443-444` |
| `wear` | 值:部位 id;樣子欄位 `color` `bg` `size` `bold` `border` `pad` `margin` `dir` `align`(至少一個);`tap`(選用) | 1100,`tap` 時 +750 | 部位在名片上;至少寫一個樣子欄位;值合法;`dir`/`align` 只能對容器 | 部位不在、沒寫任何樣子欄位、不認得的樣子、值不合法、對非容器寫 `dir`/`align` → 丟錯 | 穩定 | `actor.ts:428-439`、`actor.ts:202-209` |
| `outfit` | 值:`{ <部位>: 樣子 }`;`name`(選用,顯示在名片左上角) | 1700 | 值是物件;每個部位在名片上、樣子合法 | 不是物件、部位不在、樣子非法 → 丟錯。沒寫的部位保持原樣 | 穩定 | `actor.ts:418-427`、`actor.ts:287` |
| `reset` | 值:`true`(內容不檢查) | 1300 | 無 | 無;**只還原樣子與名稱**,`achieved`、`tried` 不清,見第 6 節 | 穩定 | `actor.ts:417`、`actor.ts:288` |
| `boxes` | 值:`true` 戴上;`false` 拿下(其他值都算戴上) | 900 | 無 | 無 | 穩定 | `actor.ts:412`、`actor.ts:289` |
| `note` | 值:一句話(非空字串)或 `false` 收起 | 700 | 無 | 空字串或非字串 → 丟錯 | 穩定 | `actor.ts:413-416`、`actor.ts:290` |

- 時間只看動作種類與 `tap`(`duration`,`actor.ts:442-450`),不看值;可用共同欄位 `ms` 覆寫。
- 虛擬滑鼠(`tap: true`,`actor.ts:452-460`):`pick` 點 `part:<部位>`;`wear` 點衣櫃裡「第一個樣子欄位」的 `tool:<部位>:<欄位>:<值>`。沒有 `tap` 就沒有滑鼠。
- 狀態欄位給子腳本的 `until.count`:`achieved`(完成的任務 id)、`tried`(試過的不同工具,`部位:欄位:值` 字串)、`changes`(換了幾次),見第 6 節。
- `hotspots`(`actor.ts:335-360`):兒童版播放器的子腳本沒寫 `spots` 時,衣櫃裡每一個工具都變成可以點的地方,步驟是 `{ wear, <欄位>: <值>, narration }`,旁白由演員依目前狀態產生中文(含「任務完成」「看不清楚」)。

## 5. 目標(targets)

| 目標 | 解析結果 | 依據 |
|---|---|---|
| `window` | 整個演員根元素 | `actor.ts:663` |
| `page` | 左邊網頁視窗 | `actor.ts:664` |
| `panel` | 右邊衣櫃(沒有 `tools` 時它是隱藏的) | `actor.ts:665`、`actor.ts:499` |
| `goals` | 任務區(沒有 `goals` 時隱藏) | `actor.ts:666`、`actor.ts:659` |
| `meter` | 小眼睛(沒有 `meter` 時隱藏) | `actor.ts:667`、`actor.ts:634` |
| `note` | 「我說」那一句 | `actor.ts:668` |
| `part:<部位>` | 名片上那一塊;部位不在名片上回傳 null | `actor.ts:671` |
| `row:<部位>:<欄位>` | 衣櫃裡該工具那一列 | `actor.ts:672` |
| `tool:<部位>:<欄位>:<值>` | 衣櫃裡一個具體的選項(值 `true`/`false`/數字都要寫成字串) | `actor.ts:673`、`actor.ts:283` |
| `mini:<n>` | `cards` 部位裡第 n 張小卡片(從 0 算) | `actor.ts:674` |

其餘名稱回傳 null。腳本寫的是 `kid:page` 這樣的「演員代號:目標」(代號由腳本的 cast 決定)。

## 6. 狀態與 init/apply

`WearState`(`actor.ts:99-112`):

| 欄位 | 內容 | 備註 |
|---|---|---|
| `look` / `start` | 目前的樣子 / 起始的樣子(init 時複製) | `reset` 回到 `start` |
| `sel` | 選好的部位 | `pick` 改 |
| `boxes`、`note`、`outfit` | 盒子眼鏡、一句話、整套名稱 | |
| `achieved` | 已完成任務 id | 只增不減,`reset` 不清 |
| `tried` | 試過的不同工具字串 | 只算「真的換了樣子」的(`actor.ts:436-438`),`reset` 不清 |
| `changes` | `wear`、`outfit`、`reset` 的次數 | 即使沒有實際改變也 +1 |
| `goals`、`ordered`、`meter` | init 時從 props 放進狀態(apply 拿不到 props) | |

- 沒有 `temp`:無暫存狀態,舞台 `hide` 會多塞一個空的 `temp`(`../../stage.ts:428`),無影響。
- init 驗證(丟錯格式):`parts`、`look`、`tools`、`goals`、`meter`(`actor.ts:362-404`);`cards` 內容不檢查。
- 任務檢查 `score()` 只在 `wear`、`outfit` 之後執行(`actor.ts:426`、`439`),**`reset` 與 `pick` 之後不檢查**。`ordered` 時只檢查目前未完成的第一個任務(`actor.ts:274-279`)。
- 畫面是時間的純函式:`render` 只看 `view.state`、`view.prev`、`view.ev`;動畫由 `ev.local` 內插(`actor.ts:523-576`)。`mount` 內唯一的外部讀值是 `kit.tallWatch`(直式版面,量元素尺寸,`actor.ts:500`、`actor.ts:532`),不影響內容。
- 子腳本的 `interact.until.count` 讀的就是這份狀態的欄位名(`achieved` 等);`../../../kids/KidsPlayer.tsx:690-692` 另外用 `achieved` 偵測「這一步新完成了哪個任務」。**狀態欄位名是對外介面的一部分**。

## 7. 最小範例

```json
{
  "title": "換裝範例",
  "cast": {
    "w": {
      "actor": "lt9-wear",
      "props": {
        "title": "我的名片",
        "parts": [{ "id": "h1", "text": "甲" }, { "id": "p", "text": "這是一段說明。" }],
        "tools": [
          { "part": "h1", "prop": "color", "values": ["black", "red", "blue"] },
          { "part": "card", "prop": "bg", "values": ["cream", "sky"] }
        ],
        "meter": "h1",
        "goals": [{ "id": "g1", "label": "讓標題看得清楚", "part": "h1", "readable": true, "changed": true }]
      },
      "place": "window"
    }
  },
  "steps": [
    { "pick": "h1", "tap": true },
    { "wear": "h1", "color": "red", "tap": true, "narration": "把標題換成紅色。" },
    { "note": "紅色比較顯眼" },
    { "boxes": true },
    { "reset": true }
  ]
}
```

## 8. 隱性依賴與危險點

第 7 節檢查清單(`../INTERFACE-POLICY.md:190-199`)逐項結果:

- [不通過] 程式沒有課程字串:`DEFAULT_PARTS`(`actor.ts:175-180`:「小花」「🐱」「我是一隻愛睡午覺的橘貓。」「摸摸我」)、`DEFAULT_CARDS`(`actor.ts:181-185`:小花、阿福、咪咪)、預設標題「我的寵物名片」(`actor.ts:478`)是兒童課單元 2 的內容。
- [不通過] 預設值是通用空狀態:14 份腳本中 12 份沒寫 `parts`(stats:`parts` 只有 2 份),**實際上是靠預設的「小花」名片在演**;預設內容改了,12 份腳本的畫面會悄悄變。
- [不通過] 固定標籤要能用 props 換:「衣櫃」(`actor.ts:487`)、部位名「名片/標題/圖片/段落/按鈕/卡片」(`actor.ts:120`)、欄位名、`sayChange` 與 `hotspots` 旁白、「看得清楚/看不清楚」「我說：」「任務」「第 n / m 關」「全部過關」(`actor.ts:226-236`、`actor.ts:357`、`actor.ts:632`、`actor.ts:639`、`actor.ts:651-655`)全是寫死的中文,沒有 `labels` props。
- [不通過] 沒有只為某一份腳本新增的 props 或動作 / 兩個以上課程都能用:整個演員只為兒童課單元 2 的教學情境設計(名片、衣櫃、關卡),只有該單元與其宣傳片在用。是否算「通用展示元件」需由使用者決定。
- [不通過] 演員名稱不含課程編號:名稱 `lt9-wear` 含 `lt9`(檔頭註解 `actor.ts:1` 也寫了單元與課名),由使用者決定改名或拆分。
- [通過] 沒有依 cast 代號、課程標題分支(全文無 `script.title`、`id === …`)。
- [通過] 動作是「操作」:`wear`、`pick`、`outfit`(整套更換)、`note` 等寫的是結果由演員推算的操作。

腳本與程式落差、悄悄改變畫面的寫法:

1. **`wear` + `tap` 只點「第一個樣子欄位」,而且「第一個」依 `PROPS` 的固定順序(color、bg、size、bold、border、pad、margin、dir、align),不是 JSON 鍵順序**(`actor.ts:282`、`actor.ts:455-457`)。`{ "wear": "h1", "size": "xl", "color": "red", "tap": true }` 的滑鼠會點 `color:red` 而不是 `size:xl`;而且衣櫃裡要有那個工具,否則滑鼠目標不存在(舞台找不到目標時的行為待確認)。腳本現況 `wear.tap` 27 次。
2. **`min` 的鍵沒有驗證**(`actor.ts:267-269`):`goals[].min` 寫成 `border/pad/margin` 以外的鍵,`undefined < 數字` 為 false,該條件永遠「成立」;`set` 有驗證,`min` 沒有。腳本現況只有 1 份用 `min`(`kids/2.3-box.json`)。
3. **`size`、`bold` 對 `card`、`cards` 能通過驗證但沒有視覺效果**(`actor.ts:567` 只對非容器套字級字重),`checkStyle` 不擋(`actor.ts:202-209`);`goals[].set` 若要求 `card` 的 `size` 一樣,任務可以被「達成」但畫面沒有變。
4. **`reset` 不清 `achieved`、`tried`**(`actor.ts:417`)且 `reset` 之後不重新計分(`score` 沒呼叫):子腳本的 `until.count: "achieved"` 一旦達標不會因 reset 而下降;`changes` 在 reset 也 +1。
5. **`boxes`、`reset` 的值不檢查**:`"boxes": "off"` 會戴上(只有 `false` 才拿下,`actor.ts:412`);`"reset": false` 也會重置。
6. **`tools` 的 `values` 可以只列部分值,但 `wear` 不受限**:`wear` 可寫 `tools` 沒列出的值(只要在 `valuesOf` 內),衣櫃上該值不存在,`tried` 仍會記;`tap` 時滑鼠目標不存在。
7. **`parts` 取代預設**:要用 `cards` 部位就必須自己寫 `parts`(含 `h1` 等其他部位);`tools` 指到沒在 `parts` 的部位 → init 丟錯(`actor.ts:378`)。
8. **`pick`、`wear` 的 `tap` 只對這兩種有效**;`outfit`、`reset`、`boxes`、`note` 寫 `tap` 被忽略(`actor.ts:443-450`、`actor.ts:454-458`)。
9. **殼層欄位 `guide` 寫在 `pick`、`wear`、`boxes` 步驟上**(`pick.guide` 1、`wear.guide` 5、`boxes.guide` 2),舞台與演員都不讀,由兒童版播放器 `../../../kids/KidsPlayer.tsx:42`、`:99-101` 讀(`{ target: "kid:…", text }`)。在別的播放器上這個欄位被忽略;`target` 寫死「kid:」代號,cast 代號改名則說明框全部失效。
10. **cast 代號 `kid` 被腳本寫死**:`interact.on: "kid"`、`spots.target: "kid:…"`、`guide.target`、`checkpoint` 選項的 `target`,演員本身不依賴代號,但腳本依賴。
11. **`hotspots` 會試跑 `apply`,失敗悄悄吞掉**(`actor.ts:341-355`):非法工具照樣交給舞台,載入時才報錯。
12. **`render` 對 `from.look[id]`**:`from.look[id] ?? to.look[id]`(`actor.ts:544`)假設兩邊部位集合相同;目前部位集合在 init 固定,不會出問題。

### 待確認

- 舞台找不到 `cursor` 目標(例如 `tap` 的工具不在衣櫃)時的處理:待查 `../../stage.ts`。
- 12 份依賴預設名片內容的腳本,是否要改成腳本自己寫 `parts`、預設改空(需遷移,見 `../INTERFACE-POLICY.md` 4.3)。
- 預計是否改名/拆分(課程編號)由使用者決定。

## 9. 異動紀錄

| 日期 | 版本 | 說明 |
|---|---|---|
| 2026-12-17 | — | 初版規範:依 `actor.ts` 現況整理,未改程式 |

## 機器可讀規範(給 check-script-interface.mjs)

```interface-spec
{
  "actor": "lt9-wear",
  "status": "experimental",
  "props": {
    "title": "stable",
    "parts": "stable",
    "cards": "experimental",
    "look": "stable",
    "tools": "stable",
    "meter": "stable",
    "goals": "stable",
    "ordered": "experimental"
  },
  "propsOpen": false,
  "stepFields": ["guide"],
  "kinds": {
    "pick": { "status": "stable", "fields": ["tap"] },
    "wear": { "status": "stable", "fields": ["color", "bg", "size", "bold", "border", "pad", "margin", "dir", "align", "tap"] },
    "outfit": { "status": "stable", "fields": ["name"] },
    "reset": { "status": "stable", "fields": [] },
    "boxes": { "status": "stable", "fields": [] },
    "note": { "status": "stable", "fields": [] }
  },
  "targets": ["window", "page", "panel", "goals", "meter", "note", "part:*", "row:*", "tool:*", "mini:*"],
  "targetsOpen": false
}
```
