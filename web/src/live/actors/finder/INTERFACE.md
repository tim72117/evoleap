# finder 介面規範

> 狀態:穩定    規範依據:`actor.ts`(行號以 2026-12-17 撰寫當時為準);型別依據 `../../types.ts`、引擎規格 `../../README.md` 2A.1、2A.4、2A.5

## 1. 用途

仿 macOS Finder 的小視窗:讓學員「親眼看到」檔案或資料夾被建立、改名、移動、刪除(目錄樹由演員自己推算,腳本只寫操作)。
README 2A.5(init/apply)以它為範例。(`actor.ts:1`、`actor.ts:201`)

## 2. 使用概況

統計日 2026-12-17,本機資料庫 389 份腳本,含草稿;`stats.json` 與自行 deep 掃描。

- 用到的腳本:14 份(排除 tech-news 為 13)、cast 項 16、步驟 46。
- cast 只用 `place`(16)、`hidden`(15)。props 只用 `tree`(16)、`open`(16);`title` 沒有腳本用。
- 動作出現次數(步驟數 / 用到的腳本數):`create` 14 / 11、`open` 11 / 11、`mkdir` 9 / 9、`highlight` 5 / 4、`rename` 3 / 2、`select`、`drag`、`drop`、`delete` 各 1 / 1(都只在示範腳本 `actors/finder.json`)。
- 其中 `create`、`highlight`、`open`、`rename` 有不少是掛在 `show` 上(`{ "show": "finder", "create": "…" }`),`create.show` 8 次。
- 目標:`file:hello.txt` 2、`item:…md` 1、`window` 1、整個演員(只寫代號)2。

## 3. props(登場設定)

只描述起始狀態(README 2A.4)。

| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| `tree` | 物件:鍵 = 名稱,值 = 物件(資料夾)或字串(檔案,內容不顯示) | `{}`(空的最上層) | 否 | 穩定 | 起始目錄樹。非物件、鍵含 `/`、值不是物件或字串 → init 丟錯 | `actor.ts:218-227` |
| `open` | 字串,用 `/` 分隔,相對 tree 最上層 | `""`(最上層) | 否 | 穩定 | 一開始打開的資料夾;找不到或是檔案 → init 丟錯。`resolve` 可吃 `..`、`.`、開頭 `/` | `actor.ts:228-229`、`actor.ts:95-106` |
| `title` | 字串 | 目前資料夾名稱,最上層時 `Finder` | 否 | 實驗 | 固定的視窗標題。沒有任何腳本用 | `actor.ts:394`、`actor.ts:42` |
| `sidebar` | 布林,或陣列 `[{label, icon?, path?}]` | `true` | 否 | 實驗 | 是否畫左側欄(最近項目、喜好項目、位置、標籤,純裝飾、不能操作)。`false` = 不畫;容器寬度不到約 34em(視窗內 em,19.2px)時不論設定都自動收起,44em 以下縮窄 | `actor.ts`(mount)、`actor.css` 窄版區塊 |
| `titles` | 物件:鍵 = 資料夾路徑(`""` = 最上層),值 = 標題字串 | 無 | 否 | 實驗 | 依目前資料夾換標題;沒列到的照舊(資料夾名 / `Finder`)。`title` 有寫時以 `title` 為準 | `actor.ts`(init、render) |
| `pathBar` | 布林 | `false` | 否 | 實驗 | 視窗最下面畫路徑列(`~ › 資料夾 › …`),點到(`select`)檔案時後面接檔名;可操作時點上層資料夾段就跳過去 | `actor.ts`(mount、render、hotspots) |
| `view` | `"list"` \| `"icon"` | `"list"` | 否 | 實驗 | 檢視模式:列表(欄位標題、斑馬紋)或圖示(大圖示、名稱在下)。其餘值 → init 丟錯 | `actor.ts`(init、mount) |
| `theme` | `"light"` \| `"dark"` \| `"auto"` | `"light"` | 否 | 實驗 | 淺色、深色,或跟系統 `prefers-color-scheme`。其餘值 → init 丟錯 | `actor.ts`(init、mount)、`actor.css` |

props 不是開放的:`init` 不檢查多餘的鍵(寫錯鍵名會被悄悄忽略),見第 8 節。

`sidebar` 寫陣列 = 自訂側欄(取代預設那組):`label` 必填;`icon` 是圖示名稱(`recent`、`apps`、`desktop`、`doc`、`download`、`home`、`folder` 等,省略 = `folder`,寫錯 init 丟錯);`path` 等於目前資料夾時該列反白。自訂側欄在窄版不收起(只縮窄)。仍是裝飾,不能點。

## 4. 動作(kinds / steps)

路徑一律相對「目前打開的資料夾」(狀態的 `cwd`),可寫 `a/b`、`..`、開頭 `/`(從最上層算)。(`actor.ts:95-106`)
動作清單:`KINDS` 共 9 個(`actor.ts:67`),名稱與 interface-spec 一致。

| 動作 | 欄位 | 時間(ms) | 前置條件 | 錯誤行為(load 時丟錯,指出第幾步) | 狀態 | 依據 |
|---|---|---|---|---|---|---|
| `open` | 值:資料夾路徑(字串) | 650 | 路徑存在且是資料夾 | 不存在 → `找不到`;是檔案 → `是檔案,不是資料夾`;超出最上層 → 丟錯。已在該資料夾時不報錯,畫面不變但仍佔 650 | 穩定 | `actor.ts:238-243`、`actor.ts:165` |
| `mkdir` | 值:新資料夾路徑 | 1100 | 上層資料夾存在;該名稱未被占用 | 上層不存在、名稱已存在、名稱空 → 丟錯 | 穩定 | `actor.ts:244-249`、`actor.ts:133-138` |
| `create` | 值:新檔案路徑 | 1100 | 同 `mkdir` | 同 `mkdir` | 穩定 | 同上 |
| `delete` | 值:檔案或資料夾路徑 | 700 | 項目存在;不是目前打開的資料夾(或它的上層) | 不存在 → 丟錯;刪到 cwd 或 cwd 的上層 → 丟錯(先 `open` 到別處) | 實驗 | `actor.ts:250-255`、`actor.ts:139-141` |
| `rename` | 值:`["舊名","新名"]`(長度必須 2) | 1300 | 舊名存在;新名未被占用;舊名不是 cwd 或其上層 | 非二元陣列、新名不是字串或空、新舊相同、資料夾移進自己、目標上層不存在或已有同名 → 丟錯。新名不含 `/` = 留在原資料夾;含 `/` = 相對 cwd 的移動 | 穩定 | `actor.ts:256-270` |
| `select` | 值:目前資料夾裡的項目名稱 | 1000(滑鼠 150 出發、700 點下) | 項目存在且就在 cwd 這一層(畫面上看得到) | 不在 cwd 的直接子層 → 丟錯 | 實驗 | `actor.ts:271-275`、`actor.ts:143-146` |
| `drag` | 值:cwd 裡的資料夾名稱 | 1700(850 起拖) | 之前要有 `select`(`temp.selected`);目標是資料夾、不是被選的自己、目標裡沒有同名 | 沒 select、目標是檔案、拖到自己、目標已有同名 → 丟錯 | 實驗 | `actor.ts:276-285` |
| `drop` | 值:`true`(內容不檢查,寫什麼都等於放開) | 1000 | `temp` 有 `selected` 與 `dragTo`(先 `select` 再 `drag`,中間不能插別的動作) | 缺任何一個 → 丟錯 | 實驗 | `actor.ts:286-292` |
| `highlight` | 值:項目路徑;`false` 或 `null` 取消 | 900 | 項目存在 | 不存在 → 丟錯 | 穩定 | `actor.ts:293-298` |

- 時間由動作種類決定(`duration` 不看步驟內容與 props):`actor.ts:164-178`、`actor.ts:303-305`;未知種類 600(實際不會發生)。可用共同欄位 `ms` 覆寫。
- `drag`、`select` 的虛擬滑鼠由 `cursor` 產生(`actor.ts:309-321`):`select` 滑鼠移到 `file:<名稱>` 並點下;`drag` 先移到被選項目再拖到目標。`drag` 兩段移動都帶 `shape: 'grab'`(抓取),`select` 不寫(箭頭,同 macOS Finder)。需要這些目標存在於畫面上,否則滑鼠位置待確認(見第 8 節「待確認」)。
- 動作的值是步驟裡「動作名稱」那個鍵;沒有額外欄位(`fields` 全空)。`show`/`hide` 是舞台動作,不算 finder 的欄位,但可帶一個 finder 動作(一次只能一個,多個舞台會報錯:`../../stage.ts:426`)。
- 動作名稱 `open`、`select`、`create`、`delete`、`rename`、`drop`、`drag`、`highlight` 可能與同腳本其他演員撞名(例如 `claude-desktop` 的 `select`/`choose`);撞名時舞台要求寫 `on`(`../../stage.ts:399`)。腳本現況 `open.on` 12 次、`mkdir.on` 8 次、`create.on` 5 次,都有寫。

## 5. 目標(targets)

| 目標 | 解析結果 | 何時存在 | 依據 |
|---|---|---|---|
| `window` | 整個視窗 `.fd-window` | 一直 | `actor.ts:494` |
| `path`、`crumb:<路徑>` | 路徑列整排、其中一段(`crumb:` = 最上層) | 有開 `pathBar` | `actor.ts` |
| `file:<名稱>` 或 `item:<名稱>` | 目前「畫面上顯示的」資料夾裡的那一列;名稱可以是相對路徑 | 該列存在於畫面(含正在淡出的 `gone` 列,找不到其他列時才回傳它) | `actor.ts:495-506` |

- `file:`/`item:` 是同義詞。解析:先把名稱以「畫面上顯示的 cwd」解析成路徑(`shownCwd`,`actor.ts:393`、`actor.ts:497`),再用路徑比對 `data-path`,**或用名稱比對 `data-name`**(所以只寫名稱也比得到目前這一層的同名項目)。
- 整個演員(只寫代號,例如 `focus: "docs"`)由舞台處理,不經過 `target()`。
- 沒有 `callout` 專用目標;`callout` 用上面的目標名稱。
- 虛擬滑鼠、`hotspots` 都用 `file:<名稱>`(`actor.ts:209-213`)。

## 6. 狀態與 init/apply

狀態(`FinderState`,`actor.ts:58-65`):

| 欄位 | 內容 | 清除時機 |
|---|---|---|
| `tree` | 目前目錄樹(每步沿路複製,`setAt`,`actor.ts:116-127`) | 不清除,持續變化 |
| `cwd` | 目前打開的資料夾路徑(`""` = 最上層) | `open` 改變 |
| `temp.selected`、`temp.dragTo` | 滑鼠操作中暫存的選取與拖曳目標 | 見下 |
| `last` | 「螢光筆」標示的項目路徑 | 見下 |
| `fx` | 這一步改了什麼(`from`/`to`/`into`),純給過場動畫用 | 每步重設 |

temp 寫入與清除(對 README 2A.5 規則的實際實作):

| 動作 | temp 的變化 |
|---|---|
| `select` | **整個換成** `{ selected: p }`(會丟掉先前的 dragTo) |
| `drag` | 保留 `selected`,加 `dragTo`;需要 `selected` 已存在 |
| `drop` | 清空(`{}`),並真的移動項目 |
| `open`、`mkdir`、`create`、`delete`、`rename` | 清空 |
| `highlight` | **不動 temp**(只改 `last`),所以 `select → highlight → drag` 仍可接續 |
| 舞台 `hide` | 舞台把 temp 清成 `{}`(`../../stage.ts:428`),退場淡出時仍畫退場前的樣子(`actor.ts:338-342`、`../../stage.ts:673`) |

`last`(螢光筆):`mkdir`/`create`/`rename` 設為新路徑;`highlight` 設為該路徑或清除;`delete`、`drop` 清除;`open`、`select`、`drag` 不動(`actor.ts:242`、`248`、`254`、`269`、`274`、`284`、`291`、`294-297`)。

init(`actor.ts:217-231`)會驗證:`props.tree` 是物件、名稱不含 `/`、值是物件或字串、`props.open` 解析得到資料夾。丟錯時舞台加上「演員表『代號』的 props:」(`../../stage.ts:413`)。
apply 純函式、不改傳入物件,操作對不上狀態時丟錯,舞台補上第幾步(`../../stage.ts:431`)。
畫面是時間的純函式:`scene()` 只看 `view.state`、`view.prev`、`view.ev`,所有動畫由 `local` 毫秒決定(`actor.ts:335-381`);`mount` 內只有 `shownCwd` 一個給 `target()` 用的變數(`actor.ts:332`),不影響畫面。

## 7. 最小範例

```json
{
  "title": "檔案範例",
  "cast": {
    "docs": { "actor": "finder", "props": { "tree": { "專案": { "筆記.txt": "" } }, "open": "專案" }, "place": "right", "hidden": true }
  },
  "steps": [
    { "show": "docs", "create": "範例.txt", "narration": "先建立一個檔案。" },
    { "on": "docs", "mkdir": "資料夾甲" },
    { "on": "docs", "rename": ["範例.txt", "資料夾甲/範例.txt"] },
    { "on": "docs", "open": "資料夾甲" },
    { "on": "docs", "highlight": "範例.txt", "focus": "docs:file:範例.txt" },
    { "hide": "docs" }
  ]
}
```

滑鼠式搬移(要先選、再拖、再放,中間不能插會清掉 temp 的動作):`select` → `drag` → `drop`。

## 8. 隱性依賴與危險點

1. **`show` 帶動作時的長度是舞台的 `show`(700 ms),不是動作自己的時間**。`../../stage.ts:569`(`show` 固定 700)與 `../../stage.ts:576-577`(只有非舞台動作才問演員 `duration`)。例如 `{ "show": "finder", "create": "x" }` 的 `create` 動畫(螢光筆 450~950)在 700 ms 被截斷,除非旁白把 `show` 拉長(`../../stage.ts:466` `STRETCH_KINDS` 含 `show`)或寫 `ms`。腳本現況 `create.show` 8 次、`highlight.show` 2 次、`open.show`、`rename.show` 各 1 次,都靠旁白拉長才完整。`hide` 帶動作同理(400 ms,`../../stage.ts:570`)。
2. **`open` 不清除螢光筆 `last`**(`actor.ts:242`),`open` 之後回到原資料夾,先前的標示仍在。檔頭註解(`actor.ts:22`)寫「下一個改變目錄或 highlight 的動作」才清,實際 `open` 與 `select`/`drag` 都不清;只有 `delete`、`drop` 與 `highlight: false` 清。
3. **開頭 `/` = 從最上層算**(`actor.ts:97`)在檔頭說明裡沒寫,腳本若寫 `"open": "/docs"` 會成立。
4. **畫面順序由演員決定**:資料夾在前,同類依 `Intl.Collator('zh-Hant', {numeric: true})` 排序(`actor.ts:154-161`),不是 `tree` 的鍵順序。`hotspots` 的順序也跟著它。
5. **`props` 多餘的鍵被忽略,拼錯不報錯**(例如 `"opens"`、`"titel"`):`init` 只讀 `tree`、`open`(`actor.ts:217-229`),`title` 在 `mount` 才讀。檢查工具的 `unknown-prop` 可抓。
6. **`tree` 的鍵沒有檢查空字串、`.`、`..`**(`actor.ts:220-226` 只擋 `/`),這種名稱之後用路徑解析會被當成「略過」或「上一層」,實際無法被動作指到(待確認是否要擋)。
7. **`drop` 的值被忽略**(`actor.ts:286-292`):寫 `{ "drop": false }` 也會放開。`highlight` 的 `null`、`false` 都是取消。
8. **`rename` 的新名稱判斷是「含不含 `/`」**:`["a","b"]` 留在原資料夾;`["a","./b"]` 或 `["a","../b"]` 含 `/`,改用相對 cwd 解讀(`actor.ts:264`),不是相對 `a` 所在的資料夾。cwd 與 `a` 所在資料夾不同時兩種寫法落點不同。
9. **`file:`/`item:` 用名稱比對 `data-name`**(`actor.ts:505`):目標寫名稱時只比目前這一層的列,不是整棵樹;資料夾 `open` 之後同一個目標指到的東西會換掉。
10. **介面文字固定是中文**:空資料夾顯示「(空的)」(`actor.ts:395`)、`hotspots` 的標籤「打開/選取/拖到/放進…」(`actor.ts:207-214`)、錯誤訊息,沒有 `labels` props 可換語言;最上層標題 fallback 為 `Finder`(`actor.ts:394`)。
11. **`ms` 只改整步長度,動畫階段用絕對毫秒門檻**(淡入、螢光筆:`actor.ts:417`、`461-463`),`ms` 比動畫短時動畫會被截斷,不報錯(實際截斷效果待確認)。
12. 動作名稱撞名見 §4 最後一點;`drag`/`drop` 與 `claude-desktop` 同腳本時請寫 `on`。
13. 演員的名稱與程式沒有課程資訊:第 7 節檢查清單(`../INTERFACE-POLICY.md:190-199`)逐項檢查結果——沒有課程字串(`actor.ts` 全文無店名、人名、課程文字,檔頭範例的「文件/工作報告.docx」只在註解);預設是空目錄樹;沒有依 cast 代號分支;名稱不含課程編號。通過。

### 待確認

- 未顯示在畫面上的目標(例如 `select` 之後頁面已換資料夾)的虛擬滑鼠行為:舞台找不到目標時的處理,待查 `../../stage.ts`(未讀)。
- `delete`、`select`、`drag`、`drop` 只有示範腳本 `actors/finder.json` 在用,依標準列「實驗」;程式與 README 都有明文,是否升穩定由使用者決定。
- `tree` 鍵為空字串、`.`、`..` 的行為(§8-6)是否要在 init 擋下。

## 9. 異動紀錄

| 日期 | 版本 | 說明 |
|---|---|---|
| 2026-12-17 | — | 初版規範:依 `actor.ts` 現況整理,未改程式 |
| 2026-12-21 | — | 字級上限:flat 舞台 15px(其餘舞台維持 19.2px);窄版斷點由 em 改成等值的 px,版面行為不變 |
| 2026-12-21 | — | `sidebar` 可寫陣列(自訂側欄)、新增 `titles`;都是 opt-in,沒寫的腳本不變 |
| 2026-12-21 | — | 新增 `pathBar`(路徑列)與目標 `path`、`crumb:`;opt-in,沒寫的腳本不變 |
| 2026-12-18 | — | 外觀改為擬真 macOS Finder(側欄、工具列、列表欄位與斑馬紋、依類型的檔案圖示、交通燈、淺/深色);新增選用 props `sidebar`、`view`、`theme`(都有預設值,舊腳本不變);動作、目標、狀態與 DOM 類別(`.fd-window`、`.fd-body`、`.fd-row`、`.fd-ico`、`.fd-title`)不變。列表多了「修改日期」「大小」「種類」欄:日期固定顯示「今天 上午 9:41」,大小由名稱算出的假數字,純裝飾 |

## 機器可讀規範(給 check-script-interface.mjs)

```interface-spec
{
  "actor": "finder",
  "status": "stable",
  "props": { "tree": "stable", "open": "stable", "title": "experimental", "sidebar": "experimental", "titles": "experimental", "view": "experimental", "theme": "experimental", "pathBar": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": {
    "open": { "status": "stable", "fields": [] },
    "mkdir": { "status": "stable", "fields": [] },
    "create": { "status": "stable", "fields": [] },
    "delete": { "status": "experimental", "fields": [] },
    "rename": { "status": "stable", "fields": [] },
    "select": { "status": "experimental", "fields": [] },
    "drag": { "status": "experimental", "fields": [] },
    "drop": { "status": "experimental", "fields": [] },
    "highlight": { "status": "stable", "fields": [] }
  },
  "targets": ["window", "path", "file:*", "item:*", "crumb:*"],
  "targetsOpen": false
}
```
