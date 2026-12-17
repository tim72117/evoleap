# lt8-kid-page 介面規範

> 狀態:實驗(名稱含課程編號,且只有一組課程在用,見第 8 節)    規範依據:`actor.ts`、`actor.test.ts`(行號以 2026-12-17 撰寫當時為準)

## 1. 用途

「內容積木網頁」:左邊是一張卡通網頁(可有多頁、用連結切換),右邊側欄是「網頁的積木」(每塊內容印上中文名牌)或「網站地圖」;學員或腳本可把一段文字換成標題/段落、把一長串字拉成清單、放上積木、套用說明卡、點連結換頁。尺寸照 1920 寬舞台設計(`fixedSize`)。(`actor.ts:1-4`、`actor.ts:236`)

## 2. 使用概況

統計日 2026-12-17,本機資料庫 389 份腳本,含草稿(`stats.json` 與自行 deep 掃描;`checkpoint` 選項的巢狀步驟與 `interact.spots` 內的步驟也計入)。

- 用到的腳本 11 份(排除 tech-news 仍為 11)、cast 11、頂層步驟 36。**全部是同一組兒童網頁課單元 1**(`kids/1.1`~`1.5` 及各自的 `-sort/-list/-order/-alt/-trip/-build` 子腳本)。
- cast 只用 `place`(11);cast 代號都是 `kid`。
- props(出現次數):`title` 9、`items` 9、`tools` 2、`pool` 2、`pages` 2、`side` 2、`labels` 1、`cards` 1;`start`、`broken` 沒有腳本用。
- 動作(出現次數 / 用到的腳本數):`mark` 46 / 3(多數在 `checkpoint` 選項的答錯回饋裡)、`use` 13 / 3、`pick` 11 / 3、`pull` 11 / 3、`broken` 9 / 2、`add` 8 / 2、`follow` 7 / 2、`inspect` 6 / 1、`labels` 5 / 3、`readout` 4 / 1、`write` 10 / 2(**全部在 checkpoint 選項內**,頂層步驟統計看不到)、`swap` 2 / 1;`turn` 0。
- 目標(皆為 `kid:` 前綴,出現次數):主腳本與 `guide` 用 `window` 5、`tools` 4、`page` 3、`side` 3、`tool:h1/h2/p` 各 2、`part:*` 約 20(`likes` `photo` `name` `intro` `likesT` `link` `feed` `toAlbum` `toToys`)、`readout` 1、`block:photo` 1;子腳本 `interact.spots` 另用 `entry:*`、`pool:*`、`tool:*`、`part:*`。沒有腳本用 `node:*`。
- 子腳本的 `until.count` 用到狀態欄位:`done`(3)、`right`(2)、`visited`(2),見第 6、8 節。

## 3. props(登場設定)

| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| `title` | 字串 | `我的網頁`(畫面 fallback) | 否 | 穩定 | 網址列上的文字(一頁時用;多頁時每頁寫自己的 `title`) | `actor.ts:169`、`actor.ts:572` |
| `items` | `Item[]` | `[]` | 一頁時要寫 `items` 或 `pages` | 穩定 | 只有一頁時的積木,等於 `pages: { home: { items } }` | `actor.ts:167-170`、`actor.ts:241` |
| `pages` | `{ <頁>: { title?, items } }` | 無 | 多頁時 | 穩定 | 多頁;第一個鍵是「第一頁」(網站地圖上方) | `actor.ts:167-169` |
| `start` | 頁名 | 第一頁 | 否 | 實驗 | 一開始在哪一頁;不在 `pages` 裡 → init 丟錯。沒有腳本用 | `actor.ts:243-244` |
| `pool` | `Item[]` | `[]` | 否 | 穩定 | 還沒放上網頁的積木(側欄上方「積木盒」),用 `add` 放到目前這一頁最下面 | `actor.ts:174`、`actor.ts:263` |
| `tools` | 積木種類陣列 | `[]` | 否 | 穩定 | 側欄可選的積木種類;**只能放文字種類 `h1`、`h2`、`p`**,放 `raw`、`ul`、`ol`、`img`、`a` 或不認得的 → init 丟錯(有單元測試 `actor.test.ts:9-13`) | `actor.ts:247-250` |
| `cards` | `[{ id, text }]` | `[]` | 否 | 實驗 | 側欄可選的說明卡(替代文字),`pick` 選卡、`use` 套到圖片。只有 1 份腳本用 | `actor.ts:268`、`actor.ts:470` |
| `side` | `stack` / `map` / `none` | `stack` | 否 | 穩定 | 側欄:網頁的積木 / 網站地圖 / 不要側欄;其他值 → init 丟錯 | `actor.ts:245`、`actor.ts:388`、`actor.ts:400` |
| `labels` | 布林 | `false` | 否 | 實驗 | 一開始就掛上積木名牌(之後可用動作 `labels` 切換) | `actor.ts:270` |
| `broken` | 布林 | `false` | 否 | 實驗 | 一開始圖片就載不出來。沒有腳本用 | `actor.ts:271` |

積木 `Item`(`items`、`pool`、`pages.*.items`,`id` 全部不能重複,`actor.ts:77-90`、`actor.ts:172-184`):

| 欄位 | 說明 |
|---|---|
| `id` | 必填、全域不重複;之後所有動作與目標都用它 |
| `kind` | `raw`(擠在一起還沒分好的字)、`h1`、`h2`、`p`、`ul`、`ol`、`img`、`a`;不認得 → init 丟錯 |
| `text` | `raw`、`h1`、`h2`、`p`、`a` 的字 |
| `want` | 正確的積木種類(`raw` 用:要換成什麼)或說明卡 id(`img` 用);`use` 以它判斷對錯,沒寫 = 怎麼套都算對 |
| `items`、`lead`、`loose`、`ordered`、`mix` | 清單:`items` 必填(至少 1 項);`loose: true` 一開始是一長串句子(`lead` + 項目用「、」連),要用 `pull` 拉出來;`ordered: true` 必須照順序拉;`mix` 是句子裡項目的排列,必須是 `0..n-1` 的排列 |
| `pic`、`alt` | `img` 的畫面(emoji)與替代文字 |
| `to` | `a` 的目標頁,必須在 `pages` 裡 |

`props` 的頂層鍵不是開放的,但 `init` 不檢查多餘的鍵。`Item` 內部的欄位檢查工具不往內查。

## 4. 動作(kinds / steps)

`KINDS` 共 13 個(`actor.ts:144`)。孩子可能重複點的動作,重複做不報錯(見各列)。`ms` 可覆寫長度。

| 動作 | 欄位 | 時間(ms) | 前置條件 | 錯誤行為 | 狀態 | 依據 |
|---|---|---|---|---|---|---|
| `turn` | 值:積木 id;`into`(必填);`tap` | 900 | 積木存在;文字種類(`raw/h1/h2/p`)之間換,清單 `ul`↔`ol` | id 不存在、沒寫 `into`、換不過去 → 丟錯。從 `raw` 換時記到 `done`(`turn:id`) | 實驗(0 份腳本用) | `actor.ts:289-296` |
| `pull` | 值:清單 id;`entry`(必填:第幾項,從 0,或 `"all"`);`tap` | 700 | 積木是清單 | 不是清單、`entry` 不是合法數字 → 丟錯。已拉過 → 不報錯不變。`ordered` 清單拉錯順序 → **不報錯**,改為標紅與提示「還不是這一步」且不拉出來 | 穩定 | `actor.ts:297-301`、`actor.ts:198-210` |
| `swap` | 值:清單 id;`a`、`b`(必填,已排進清單的位置) | 900 | 兩個位置都在已排好的項目內 | 位置超出 → 丟錯 | 實驗(1 份) | `actor.ts:302-310` |
| `add` | 值:積木盒裡的積木 id;`tap` | 800 | 積木在 `pool` | 不在 `pool` 且也不在任何頁 → 丟錯;已放上去 → 不報錯不變。放在**目前這一頁**的最下面 | 穩定 | `actor.ts:311-318` |
| `pick` | 值:積木種類或說明卡 id;`tap` | 450 | 是積木種類(任何 8 種)或 `cards` 裡的 id | 都不是 → 丟錯。**不檢查它是否在 `tools` 裡** | 穩定 | `actor.ts:319-322` |
| `use` | 值:網頁上的積木 id;`tap` | 900 | 先 `pick`;積木種類要能換(文字種類);說明卡只能放圖片 | id 不存在 → 丟錯。沒選、不能換、說明卡放錯 → **不報錯**,畫面出提示(`nag`)。用錯 → 積木真的被換掉並標紅;用對 → 鎖住(`right`),再點只重現綠勾 | 穩定 | `actor.ts:323-343` |
| `write` | 值:積木 id;`text`(必填字串,空字串 = 清掉) | 400 + 逐字打字時間(10 字/秒,`kit.typeDuration`) | 積木存在 | 沒寫 `text` → 丟錯。**對圖片是改替代文字**;對其他積木(包括清單)只改 `texts`,清單看不出來 | 穩定(2 份) | `actor.ts:344-348`、`actor.ts:369-373`、`actor.ts:567-570` |
| `follow` | 值:連結積木 id;`tap` | 1400 | 積木是 `a` 且有 `to`;**這一頁上有這個連結** | 不是有 `to` 的連結、現在這頁沒有它 → 丟錯。去過的頁記到 `visited` | 穩定 | `actor.ts:349-355` |
| `labels` | 值:`true` / `false` | 700 | 無 | 無;只有 `false` 才拿下 | 穩定 | `actor.ts:356` |
| `broken` | 值:`true` / `false` | 900 | 無 | 無;只有 `false` 才恢復 | 穩定 | `actor.ts:357` |
| `readout` | 值:`true` / `false` | 900 | 無 | 無;只有 `false` 才關掉 | 實驗(1 份) | `actor.ts:358` |
| `inspect` | 值:積木 id 或 `false` | 800 | 積木存在(含不在目前頁的) | id 不存在 → 丟錯;`false` 恢復 | 實驗(1 份) | `actor.ts:359-362` |
| `mark` | 值:目標字串(例如 `part:likes`、`tool:h1`)或 `false`;`ok`(選用,預設 `true`) | 900 | 無 | 非字串且不是 `false` → 丟錯;**目標找不到時不報錯,畫面沒有標記** | 穩定 | `actor.ts:363-366`、`actor.ts:606-620` |

- 時間:`MS` 表 + `tap`(只有 `turn`、`pull`、`add`、`pick`、`use`、`follow` 有 `tap` 的 +750,`TAPPABLE`,`actor.ts:162-165`、`actor.ts:369-373`);`write` 加上打字時間。
- 虛擬滑鼠(`tap: true`):`pick` 點 `tool:<值>`;`add` 點 `pool:<值>`;`pull` 有數字 `entry` 點 `entry:<清單>:<n>`,`"all"` 點 `part:<清單>`;`turn`、`use`、`follow` 點 `part:<id>`(`actor.ts:375-383`)。
- 狀態欄位給 `until.count`:`done`、`right`、`visited`(見第 6 節)。
- 每個動作開始時,上一步的 `mark` 與 `nag` 先清掉(`actor.ts:284`),所以 `mark` 只留到下一個動作;腳本裡 `{ "mark": false, "ms": 300 }` 是多餘但無害。

## 5. 目標(targets)

寫法 `代號:目標`(例如 `kid:part:likes`)。

| 目標 | 解析結果 | 何時存在 | 依據 |
|---|---|---|---|
| `window` | 整個演員根元素 | 一直 | `actor.ts:532` |
| `page` | 左邊網頁視窗 | 一直 | `actor.ts:533` |
| `side` | 側欄 | `side` 不是 `none`(`none` 時 null) | `actor.ts:534` |
| `tools` | 側欄上方積木盒區 | 有積木盒/工具/說明卡才有內容 | `actor.ts:535`、`actor.ts:472` |
| `readout` | 「念給看不到的人聽」那一塊 | 一直(沒開啟時透明) | `actor.ts:536` |
| `part:<id>` | 網頁上的一塊 | 該積木在目前這一頁 | `actor.ts:541` |
| `entry:<清單 id>:<n>` | 清單或一長串裡第 n 項(從 0) | 目前顯示的頁、該項目(已拉出或還在句子裡)存在 | `actor.ts:542` |
| `block:<id>` | 側欄「網頁的積木」裡的那一塊 | `side: stack` 且積木在目前頁、非 `raw` | `actor.ts:543`、`actor.ts:476-493` |
| `tool:<積木種類或說明卡 id>` | 側欄上方可選的積木種類或說明卡 | 該項在 `tools` 或 `cards` 裡 | `actor.ts:544`、`actor.ts:469-470` |
| `pool:<id>` | 積木盒裡還沒放的積木 | 還在 `pool` 裡 | `actor.ts:545`、`actor.ts:465-468` |
| `node:<頁>` | 網站地圖上的頁 | `side: map` | `actor.ts:546`、`actor.ts:495-515` |

其餘回傳 null。名稱以**第一個 `:`** 切開(`actor.ts:537-539`),所以 `entry:likes:0` 的 id 是 `likes:0`;積木 id 含 `:` 的話 `entry` 以外的目標仍可用,`entry` 的 id 裡不能有 `:`。

## 6. 狀態與 init/apply

`State`(`actor.ts:118-142`):

| 欄位 | 內容 |
|---|---|
| `page`、`order`、`pool` | 目前頁、每頁由上到下的積木 id、積木盒裡還沒放的 |
| `kinds`、`texts`、`seq`、`fixed`、`cards` | 每塊現在的種類、改過的字(說明卡存成 `@card:<id>`)、清單排出來的順序、init 時固定下來的 `want`/`ordered`/項目數/`to`(apply 拿不到 props,`actor.ts:111`)、說明卡文字 |
| `tool` | 目前選的積木種類或說明卡 id |
| `labels`、`broken`、`readout`、`focus` | 名牌、圖片損壞、念出來、`inspect` 的目標 |
| `mark`、`nag` | 對錯標記與提示,**只留到下一個動作**(`actor.ts:284`) |
| `done` | 孩子做成的事,不重複:`turn:id`(只算從 `raw` 換)、`pull:id:n`、`add:id`、`use:id`(用對)、`go:頁` |
| `right` | 用對、已鎖住的積木 id |
| `visited` | 去過的頁(起始頁一開始就在) |

- 沒有 `temp`。`tool` 是持續狀態,不被其他動作清除(包括 `follow` 換頁),只被下一個 `pick` 換掉(`actor.ts:321`)。
- init 驗證(`actor.ts:238-280`):要有 `items` 或 `pages`、`start`、`side`、`tools`、積木 `id`/`kind`/清單 `items`/`mix`/連結 `to`(`actor.ts:172-184`、`actor.ts:255`)。**積木的目錄在 init 與 mount 各算一次,用 `props` 物件當 WeakMap 鍵快取**(`actor.ts:185-190`);props 被複製成新物件時會重新驗證。
- 畫面是時間的純函式:`render` 只看 view 與 ev,逐字寫用 `ev.local`(`actor.ts:567-570`);每一格先清掉上一格設的效果(`actor.ts:578-586`)。
- `interact.until.count` 與 `KidsPlayer` 讀 `done`、`right`、`visited` 這些狀態欄位名(見第 2 節、第 8 節)。

## 7. 最小範例

```json
{
  "title": "積木網頁範例",
  "cast": {
    "p": {
      "actor": "lt8-kid-page",
      "props": {
        "title": "我的網頁",
        "items": [
          { "id": "a", "kind": "raw", "text": "甲的一天", "want": "h1" },
          { "id": "b", "kind": "raw", "text": "這是一段說明。", "want": "p" },
          { "id": "list", "kind": "ul", "items": ["東西一", "東西二"], "loose": true, "lead": "我喜歡" }
        ],
        "tools": ["h1", "h2", "p"]
      },
      "place": "window"
    }
  },
  "steps": [
    { "pick": "h1", "tap": true },
    { "use": "a", "tap": true, "narration": "把題目換成大標題。" },
    { "pull": "list", "entry": 0, "tap": true },
    { "pull": "list", "entry": "all" },
    { "labels": true },
    { "inspect": "a", "ms": 600 },
    { "inspect": false }
  ]
}
```

## 8. 隱性依賴與危險點

第 7 節檢查清單(`../INTERFACE-POLICY.md:190-199`)逐項結果:

- [通過/注意] 程式沒有課程字串:`actor.ts` 全文沒有人名、店名或課程文字;檔頭註解、示範(「小花的一天」)只在註解。預設文字是中性的:「我的網頁」「（空白的網頁，從積木盒放積木上來）」「還沒有積木」(`actor.ts:462`、`actor.ts:492`、`actor.ts:572`)。
- [不通過] 固定標籤能用 props 換:8 種積木名稱、圖示與顏色(`actor.ts:149-158`)、側欄標籤「網站地圖」「網頁的積木」(`actor.ts:400`)、「積木盒（點一下放上網頁）」等(`actor.ts:473`)、「🔊 電腦念給看不到的人聽」(`actor.ts:396`)、提示「先在上面選一塊」等(`actor.ts:328`、`333`、`336`、`342`)全是寫死的中文,沒有 `labels` props(`labels` 是名牌開關,不是文字表)。
- [不通過] 兩個以上課程都能用同一份規範寫出來:只有兒童網頁課單元 1(11 份腳本、同一組課)在用;`turn`、`start`、`broken` props 沒有腳本用;`swap`、`readout`、`inspect` 各只有 1 份腳本。
- [不通過] 演員名稱不含課程編號:名稱 `lt8-kid-page` 含 `lt8`(檔頭註解 `actor.ts:1` 寫了單元名),由使用者決定改名(例如 `kid-page`)或拆分。
- [通過] 沒有依 cast 代號或課程標題分支;動作是「操作」(`turn`、`pull`、`add`、`use`…),結果由演員推算。

腳本與程式落差、悄悄改變畫面的寫法:

1. **用錯、順序錯、沒先 `pick` 都不報錯**:`use` 沒選積木 → 只出提示(`actor.ts:328`);不能換 → 提示(`actor.ts:333`、`336`);`ordered` 清單的 `pull` 拉錯順序 → 標紅、不拉出來(`actor.ts:208`)。這對互動(孩子亂點)是設計,但**腳本播放時寫錯順序也不會在 load 時報錯**,只是畫面少了那一項,後面依賴它的步驟(例如 `swap` 的位置檢查)才在別處報錯,或根本不報。
2. **`use` 用錯時積木仍被換掉**(`actor.ts:334-335`、`actor.ts:340-343`):標紅但 `kinds` 已更新;再 `use` 才修正。`want` 沒寫的積木怎麼用都「對」並鎖住(`actor.ts:339`)。
3. **`mark` 的目標不驗證**(`actor.ts:530`、`actor.ts:606-620`):寫錯目標(例如 `tool:h1` 但 `side: none` 或沒把 `h1` 放進 `tools`)沒有任何標記、沒有錯誤。`mark` 的值不帶代號(`part:likes`,不是 `kid:part:likes`),和 `checkpoint` 選項 `target`(要帶 `kid:`)寫法不同,容易混用。
4. **`pick` 不檢查是否在 `tools`**(`actor.ts:320`):`pick: "ul"` 通過,`tool` 被設成 `ul`,但側欄沒有那個按鈕(`tool:ul` 目標不存在、虛擬滑鼠沒地方點),`use` 會提示「這一塊不能換」。
5. **說明卡 id 與積木種類同名時,積木種類優先**(`actor.ts:332`、`actor.ts:320`):`cards` 裡的 id 若是 `h1`/`p` 這種,`use` 會當成積木種類。
6. **`write` 對清單、連結沒有明顯效果**:只改 `texts`,連結的字會跟著變(`textOf`),清單項目不變(`actor.ts:195`、`actor.ts:436-439`)。`write` 只在 `checkpoint` 選項內有腳本在用,頂層統計看不到。
7. **積木 `id` 放進 HTML 屬性與 CSS 選擇器沒有跳脫**(`actor.ts:443`、`actor.ts:520-528`):`id` 含 `"`、`]` 之類會讓 `pop` 效果的選擇器失效或丟錯;目標解析以第一個 `:` 切(§5)。id 只用英數與 `-`、`_`。
8. **殼層欄位 `guide`**:`labels` 步驟上寫 `guide`(2 次),舞台與演員都不讀,由兒童版播放器 `../../../kids/KidsPlayer.tsx:42`、`:99-101` 讀;在別的播放器被忽略。
9. **腳本寫死 cast 代號 `kid`**:`interact.on: "kid"`、`spots[].target: "kid:…"`、`checkpoint` 選項 `target`、`guide.target`;演員不依賴代號,腳本依賴(代號改名會全部失效)。
10. **狀態欄位名是對外介面**:子腳本 `until.count` 讀 `done`、`right`、`visited`(`../../../kids/KidsPlayer.tsx` 的 `interact`);`done` 的內容格式(`pull:id:n`、`use:id`…)只算數量,但改名或改成別的型別會悄悄讓子腳本永遠達不到。
11. **`follow` 換頁後不清 `tool` 與 `mark`**:`mark`/`nag` 只活一個動作(`actor.ts:284`),`tool` 不清(`actor.ts:354`);換頁後側欄上選的仍是舊的。
12. **`pull` 的重複不報錯但動畫仍跑**:已拉過回傳同一個狀態(`actor.ts:207`),畫面上 `pop` 選擇器因 `seq.includes` 為真仍會跳(`actor.ts:524`)。
13. **`labels`/`broken`/`readout` 同時是 props 或動作名**:`labels` 動作與 `labels` props 同名但意義不同(一個是起始狀態,一個是切換);`broken` 同。腳本寫在 cast 與 steps 的位置不同,不會混淆,但要注意不要把動作寫進 props 或反過來。
14. `swap` 只能換「已排進清單」的位置(`actor.ts:304-307`);`loose` 清單還沒 `pull` 時 `swap` 一定丟錯。

### 待確認

- 舞台對 `tap` 目標找不到(如第 4 點)時的虛擬滑鼠行為。
- `turn` 沒有任何腳本用,是否保留、升穩定或移除,由使用者決定。
- 是否改名(`lt8-kid-page`)、是否把固定中文標籤改成可由 props 換語言(目前 `kids/` 沒有英文版腳本)。

## 9. 異動紀錄

| 日期 | 版本 | 說明 |
|---|---|---|
| 2026-12-17 | — | 初版規範:依 `actor.ts` 現況整理,未改程式 |

## 機器可讀規範(給 check-script-interface.mjs)

```interface-spec
{
  "actor": "lt8-kid-page",
  "status": "experimental",
  "props": {
    "title": "stable",
    "items": "stable",
    "pages": "stable",
    "start": "experimental",
    "pool": "stable",
    "tools": "stable",
    "cards": "experimental",
    "side": "stable",
    "labels": "experimental",
    "broken": "experimental"
  },
  "propsOpen": false,
  "stepFields": ["guide"],
  "kinds": {
    "turn": { "status": "experimental", "fields": ["into", "tap"] },
    "pull": { "status": "stable", "fields": ["entry", "tap"] },
    "swap": { "status": "experimental", "fields": ["a", "b"] },
    "add": { "status": "stable", "fields": ["tap"] },
    "pick": { "status": "stable", "fields": ["tap"] },
    "use": { "status": "stable", "fields": ["tap"] },
    "write": { "status": "stable", "fields": ["text"] },
    "follow": { "status": "stable", "fields": ["tap"] },
    "labels": { "status": "stable", "fields": [] },
    "broken": { "status": "stable", "fields": [] },
    "readout": { "status": "experimental", "fields": [] },
    "inspect": { "status": "experimental", "fields": [] },
    "mark": { "status": "stable", "fields": ["ok"] }
  },
  "targets": ["window", "page", "side", "tools", "readout", "part:*", "entry:*", "block:*", "tool:*", "pool:*", "node:*"],
  "targetsOpen": false
}
```
