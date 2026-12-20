# 演員介面規範:總綱

本文件規定「最常用演員」的介面規範(各演員資料夾下的 `INTERFACE.md`)怎麼寫、怎麼改、怎麼檢查。
演員與舞台是通用、可重複用的展示機制;**課程個別內容全部寫在腳本裡**,透過演員附的介面控制。
腳本(資料庫裡的 JSON)是介面的使用者,所以演員一旦要異動,必須讓腳本「可以遵循」:有規範可查、有工具可找出受影響的腳本、有過渡期。

> 引擎規格見 `../README.md`(2A.1 演員規格、2A.4 動作要是操作、2A.5 init/apply)。本文件不重寫它們,只規定「對外介面」的記載與異動規則。
> 型別依據:`../types.ts`(`CastEntry` 第 17 行、`CommonStepFields` 第 36 行、`Actor` 第 179 行,`duration` 第 201 行、`init` 第 211 行、`apply` 第 213 行)。

## 1. 哪些演員要有規範、怎麼決定

以「用到的腳本數」為主(腳本 = 資料庫的已發布版本,有草稿以草稿為準;`tech-news/` 宣傳片另列),cast 項數與步驟數為輔。
用腳本數而不用步驟數:步驟數會被單一長腳本(例如一支 80 步的示範)拉高,腳本數才反映「有多少份內容依賴這個介面」。
重新統計的方法:`evoleap script list` 與 `script get`/`draft-get` 抓全部腳本(一律帶 `-api`,見第 6 節),再統計 cast 與 steps;
`web/scripts/check-script-interface.mjs --stats` 會印出每個演員的使用次數。

目前(統計日 2026-12-17,本機資料庫,389 份腳本)有規範的演員:env-tabs、claude-desktop、browser、lt10-magic、lt11-helper、finder、person、lt9-wear、ai-assistant、lt8-kid-page、chat。
排名與次數見各演員 `INTERFACE.md` 的「使用概況」。

## 2. 各演員 INTERFACE.md 的格式範本

檔名固定 `actors/<名稱>/INTERFACE.md`,繁體中文,簡潔。章節順序如下(沒有的寫「無」,不要省略章節):

```
# <名稱> 介面規範

> 狀態:穩定 | 實驗 | 改動中,待定稿(以程式現況為準)    規範依據:actor.ts / model.ts(行號以撰寫當時為準)

## 1. 用途
一句話,通用機制,不提個別課程。

## 2. 使用概況
用到的腳本數、cast 項數、動作使用次數(統計日期與範圍)。

## 3. props(登場設定)
| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
狀態:穩定(腳本可依賴)| 實驗(隨時可能改,腳本盡量不用)| 棄用(附替代寫法與預計移除版本)
依據:`actor.ts:123`(讀值與預設的位置)

## 4. 動作(kinds / steps)
每個動作一小節或一列:欄位(型別、必填)、時間(duration 怎麼算)、前置條件、錯誤行為、狀態。
| 動作 | 欄位 | 時間 | 前置條件 | 錯誤行為 | 狀態 | 依據 |

## 5. 目標(targets)
`focus` / `callout` / 虛擬滑鼠可指向的名稱(寫法 `代號:目標`),含語意與何時存在。

## 6. 狀態與 init/apply
state 放什麼、temp 何時清、哪些 props 在 init 驗證(丟錯格式)、畫面是時間的純函式的注意點。

## 7. 最小範例
通用內容(「甲」「乙」「範例.txt」這種),不貼某一課。

## 8. 隱性依賴與危險點
實際腳本出現、但程式沒有明文定義的用法;靠偶然行為成立的寫法;容易寫錯又不報錯的地方。

## 9. 異動紀錄
(新增/棄用/移除的記錄,日期、版本、說明)

## 機器可讀規範(給 check-script-interface.mjs)
```interface-spec  區塊(見第 3 節)
```

每條規範要有「可查證」的依據:`檔案:行`。行號會隨程式移動,撰寫時以當時為準;
**改程式的人若移動了被引用的位置,順手更新行號,但行號過時不算違規**(語意以程式為準)。程式沒有明文、無法確定的,標「待確認」,不要猜。

## 3. 機器可讀規範區塊(interface-spec)

每份 INTERFACE.md 最後放一個 fenced code block,語言標記 `interface-spec`,內容是 JSON。檢查工具只讀這個區塊,不解析散文。

```interface-spec
{
  "actor": "finder",
  "status": "stable",
  "props": { "tree": "stable", "open": "stable", "look": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": {
    "open":   { "status": "stable", "fields": [] },
    "rename": { "status": "stable", "fields": ["to"] },
    "oldName": { "status": "deprecated", "use": "newName", "fields": [] }
  },
  "targets": ["window", "file:*", "item:*"],
  "targetsOpen": false
}
```

| 鍵 | 意義 |
|---|---|
| `actor` | 與資料夾、`defineActor` 的 `name` 相同 |
| `status` | 整個演員的狀態:`stable` / `experimental` / `pending`(改動中,待定稿:違規只列「提示」不計違規) |
| `props` | 登場設定(`cast.<代號>.props`)的鍵名 → `stable` / `experimental` / `deprecated` |
| `propsOpen` | `true` = props 鍵名不限(鍵名由內容決定),檢查工具不查 props 鍵 |
| `stepFields` | 這個演員任何動作都可以多帶的欄位(例如 `in`) |
| `kinds` | 動作名稱(步驟裡的鍵名)→ `{ status, fields, use? }`;`fields` 是這個動作額外的欄位名稱 |
| `targets` | 目標名稱樣式,`*` 代表任意字元(例如 `file:*`) |
| `targetsOpen` | `true` = 目標不限 |

共同欄位(`narration`、`chapter`、`lessonStep`、`ms`、`pause`、`selectable`、`focus`、`on`、`foreground`、`shot`、`transition`;`../types.ts:36`)與舞台動作(`card`、`callout`、`show`、`hide`、`move`、`checkpoint`、`wait`、`parts`;`../stage.ts:149`)不用在規範裡重列。
`kinds` 的名稱必須與 `actor.ts` 的 `kinds` 完全一致(目前工具不比對程式,待擴充:打包 actor.ts 取得 kinds 再比對)。

## 4. 相容性與版本規則

### 4.1 版本:不另編版號,用「狀態 + 異動紀錄」

- 介面版本跟著網站版號(`CHANGELOG`)走,不給每個演員獨立版號:腳本在資料庫裡,隨時被舊版瀏覽器快取的前端播放,但前端與腳本由同一次部署對齊,獨立版號沒有可用的協商機制。(是否改用演員版號,見「待使用者決定」。)
- 每個 props 欄位、動作都有狀態:**穩定**(腳本可依賴)、**實驗**(可能隨時改,寫進正式課程腳本前先轉穩定)、**棄用**。
- 新增的東西預設是「實驗」,實際有腳本使用、行為經過一輪驗證後才改「穩定」。
- 演員異動寫進該演員 `INTERFACE.md` 的「異動紀錄」(日期、網站版號、做了什麼)。

### 4.2 向下相容的異動(可以直接做)

- 新增 props 欄位:**一定要有預設**,不寫時行為和舊版完全一樣。
- 新增動作:不影響既有動作;名稱不得與同一腳本可能同時用到的其他演員的動作撞名(舞台遇到兩個演員都會的動作會報錯,要求腳本寫 `on`;`../stage.ts:395`)。
- 新增動作欄位:選填且有預設。
- 放寬驗證(原本報錯的現在接受):可以。
- 修正明顯的畫面 bug:可以,但若會讓既有腳本的「時間」改變(`duration`),視為語意改變,走 4.3。

### 4.3 破壞性異動:棄用 → 過渡期 → 移除

破壞性異動 = 改名、刪除、改語意(含改 `duration` 的算法、改預設值、把原本接受的寫法改成報錯)。

1. **棄用**:程式仍接受舊寫法且畫面與舊版相同;`INTERFACE.md` 與 `interface-spec` 標 `deprecated`(寫 `use` 指向替代);異動紀錄記日期與預計移除的網站版號。
2. **過渡期**:至少一個完整的網站版本(minor)之後才能移除。期間用檢查工具統計仍在使用舊寫法的腳本,逐份遷移(第 5 節)。
3. **移除**:檢查工具對「全部腳本(已發布與草稿)」都找不到舊寫法後,才刪程式與規範的 `deprecated` 條目;異動紀錄記錄移除。

改語意但名稱不變是最危險的(腳本不會報錯,畫面悄悄變了):改用新名稱、舊名稱棄用,不要原地改語意。
真的必須原地改時(例如修正時間算法),先用 canvas 工具或播放器抽查受影響的腳本,並在 `CHANGELOG` 註明。

### 4.4 「錯誤行為」要維持

動作對不上狀態時 `apply` 丟錯(`../README.md` 2A.4):這是介面的一部分,腳本靠它在 `load` 時就發現寫錯。**不得**把「報錯」悄悄改成「默默略過」;反過來把略過改成報錯屬破壞性異動(走 4.3)。

## 5. 異動演員時的檢查步驟

1. **統計受影響腳本**:對要改的 props 鍵、動作、目標,在全部腳本(已發布 + 草稿)找出使用處。
   ```
   cd server
   go run ./cmd/evoleap -api http://127.0.0.1:8190 script list            # 全部已發布
   go run ./cmd/evoleap -api http://127.0.0.1:8190 script drafts          # 全部草稿
   # 抓到本機資料夾後(只讀):
   node web/scripts/check-script-interface.mjs --fetch <資料夾> --api http://127.0.0.1:8190
   node web/scripts/check-script-interface.mjs --dir <資料夾> --find "finder.rename"   # 列出用到的腳本
   ```
   上述一律帶 `-api` 指向本機;**不帶 `-api` 就是正式機**。正式機只在「異動已部署、要確認正式資料」時用,而且只讀。
2. **遷移**:依 4.3 的順序。腳本改法:`evoleap script get -path P -out 檔` → 修改 → `evoleap script draft-push -file 檔 -path P` → 播放頁加 `?draft=1` 預覽 → `evoleap script publish P`(見 `../README.md` 2.0)。`draft-push` 前先確認該腳本沒有他人未發布的草稿(`script drafts` 看 `stale`)。
3. **驗證**:
   - 再跑一次檢查工具(`--dir`),違規數不得比異動前多。
   - 只跑和這個演員相關的測試(`actor.test.ts` 等);不要為了異動跑全部 e2e。
   - 受影響腳本在播放器(`?draft=1` 或 canvas)拖到被改的步驟前後各看一次;拖曳與倒轉不得出現差異(畫面是時間的純函式,`../README.md` 第 1 節)。
4. 更新該演員 `INTERFACE.md`(含 `interface-spec` 與異動紀錄)。

## 6. 可機器檢查的部分:`web/scripts/check-script-interface.mjs`

只讀工具:不連資料庫、不寫任何檔案(除了 `--fetch` 寫到你指定的本機資料夾)、不改腳本。

```
node web/scripts/check-script-interface.mjs --fetch <資料夾> --api http://127.0.0.1:8190   # 用 evoleap CLI 抓全部腳本(已發布 + 草稿)到資料夾
node web/scripts/check-script-interface.mjs --dir <資料夾> [--limit N] [--find 演員.動作]       # 對資料夾裡全部腳本批次檢查,印出違規清單
node web/scripts/check-script-interface.mjs --dir <資料夾> --stats                           # 各演員使用次數
node web/scripts/check-script-interface.mjs --file 某腳本.json                               # 單份
```

`--fetch` 必須明確給 `--api`(沒給就拒絕,避免誤連正式機)。檢查項目(代號是輸出的規則名稱):

| 規則 | 說明 | 嚴重度 |
|---|---|---|
| `no-spec` | 腳本用了沒有 `INTERFACE.md` 的演員(每個演員只列一次的統計,不計違規) | 資訊 |
| `unknown-prop` | `cast.props` 的鍵不在規範內(`propsOpen: true` 的演員不查) | 違規 |
| `deprecated-prop` / `deprecated-kind` | 用了標棄用的 props 或動作 | 警告(要遷移) |
| `unknown-kind` | 步驟的鍵不屬於任何演員的動作、也不是共同欄位或舞台動作 | 違規 |
| `undeclared-kind` | 步驟用了演員程式有、但規範沒列的動作(規範漏寫) | 違規 |
| `unknown-field` | 步驟帶了規範沒列的欄位 | 違規 |
| `unknown-target` | `focus` / `callout` 的目標名稱不符合規範的 `targets`(`targetsOpen: true` 不查) | 違規 |
| `unknown-cast-ref` | `focus` / `callout` / `on` 指到不存在的 cast 代號 | 違規 |
| `pending-*` | 演員標 `pending`(改動中)時,上面的違規改列為提示 | 提示 |

限制(已知):

- 只檢查腳本頂層的 `cast` 與 `steps`。`env-tabs` 這類把子畫面寫在 props 裡(`tabs[].try...`)的巢狀內容,工具只能驗頂層 props 鍵,不往內檢查(待擴充)。
- 「動作屬於誰」依步驟的鍵名與 cast 的演員判斷,和 `stage.ts` 的規則相同(`on` 優先;同鍵多個演員會 `load` 報錯,工具會列為 `ambiguous-kind`)。
- 不驗證欄位的型別與值,只驗證「名稱有沒有在規範內」。型別與值由演員的 `init`/`apply` 在載入時丟錯。
- 目前不比對 actor.ts 實際的 kinds(規範漏列動作時,腳本用到才會被 unknown-kind 抓到);--code 模式(打包演員比對)尚未實作。

### 建議接進發布流程(待使用者決定)

`evoleap script publish` 前先對該腳本跑 `--file`,有違規就擋下(或只警告)。目前沒接。

## 7. 「演員不得內含課程個別資訊」檢查清單

新增或修改演員時,逐項自問:

- [ ] 演員的程式與 CSS 沒有任何課程、章節、人名、品牌、案例的字串(例如某個店家名稱、某個課程的步驟文字)。
- [ ] 版面不讀 `window.innerWidth/innerHeight`、`document.documentElement.clientWidth`(flat 舞台下它們和演員看到的區域不一致):用 container query,或 `flatStage.ts` 的 `safeSize / isNarrowSafe / isWideSafe`;也不在演員 CSS 寫 `env(safe-area-inset-*)`(安全區已讓開)。
- [ ] 沒有 `if (props.lesson === …)`、`script.title.includes(…)` 這類依課程分支的程式;也沒有依 cast 代號(例如 `id === 'ws'`)分支。
- [ ] 預設值是「通用的空狀態」(空清單、中性文字),不是某一課的內容。內建的示範內容(預設檔案、預設網站)只能當最小預設,而且腳本不寫時行為要合理。
- [ ] 文字、素材、結果內容都由腳本傳入(props 或動作欄位);演員只決定「怎麼畫、怎麼動」。例外:介面本身的固定標籤(按鈕名稱、選單文字),且要能用 props(如 `labels`)換掉語言。
- [ ] 動作是「操作」不是「設定畫面」(`../README.md` 2A.4)。
- [ ] 沒有為了某一份腳本新增、其他腳本不可能用到的 props 或動作(那是腳本的內容,應該用既有動作組合出來,或做成通用動作)。
- [ ] 兩個以上課程的腳本都能用同一份規範寫出來(只有一份腳本在用的動作,要在規範標「實驗」並註明用途)。
- [ ] 該演員的演員名稱不含課程編號(例如 `lt8`、`lt9`、`fc3`):有的話在 INTERFACE.md「隱性依賴與危險點」註明,並由使用者決定改名或拆分。

## 8. 待使用者決定

見回報:版本號制度、棄用期長度、是否把檢查接進發布流程、課程編號命名的演員是否改名。
