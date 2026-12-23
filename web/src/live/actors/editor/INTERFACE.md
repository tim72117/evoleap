# editor 介面規範

> 狀態:實驗(2026-12-17 新增規範與 `look: "vscode"`、`write`)    規範依據:`actor.ts`、`actor.css`、`actor.test.ts`

## 1. 用途

通用程式碼編輯器:檔案分頁、行號、程式碼區,依副檔名上色(html、css、js)。演出「自己一行一行寫程式」(`type`、`paste`、`write` 手打)與「AI 補全」(`suggest`、`accept`)。兩種外觀:原本的深色視窗(舞台用),和 `look: "vscode"`(VS Code 風格的小面板,給舞台 panel 版位的工具面板用)。程式與課程內容全由腳本 props 傳入,演員不含課程字串(「打開一個檔案開始寫程式」是預設提示字,可用 `empty` 換掉)。

## 2. 使用概況(2026-12-17,`props.git` 是 2026-12-18 新增,launch 0.3 用)

2026-12-17 本機資料庫:舞台上直接當演員的老用法是 `open`、`type`、`paste`、`suggest`、`accept`(L2 4.1、`web/0.2.json` 等);`look: "vscode"` 與 `write` 只有 `l0/0.intro.json`(software 1.1)的工具面板用。

## 3. props(登場設定)

| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 |
|---|---|---|---|---|---|
| `project` | string | `bakery` | 否 | 穩定 | 專案資料夾名(舊外觀的標題列與檔案清單);`look: vscode` 不畫 |
| `files` | `{ 檔名: 內容 }` | `{}` | 否 | 穩定 | 一開始就有的檔案,依序開成分頁,最後一個是目前的檔案 |
| `look` | `"vscode"` | 舊外觀 | 否 | 實驗 | VS Code 風格:左側活動列、檔案分頁、行號、程式碼區、底下藍色狀態列;字級跟著外面給的(浮動面板 16px;窄畫面 12px) |
| `theme` | `"dark"｜"light"` | `dark` | 否 | 實驗 | 只對 `look: vscode` |
| `draft` | `{ file, lines[], hand? }` | 無 | 否 | 實驗 | `write` 要打的程式;`file` 是檔名(一開始就開著、空白)、`lines` 每一行、`hand` 同 then-now 的 `write.hand`(`missed`、`wrong`、`breaks`;沒寫就是一路打完)。缺 `file` 或 `lines` → init 丟錯 |
| `status` | `{ left?, right? }` | 不畫狀態列 | 否 | 實驗 | `look: vscode` 的狀態列字句,`{lines}`(目前行數)、`{ln}`(游標行)、`{col}`(游標欄)會填入,由腳本決定要寫什麼(「寫了 {lines} 行」之類) |
| `plays` | `{ 名稱: { lead?, scale?, events[] } }` | `{}` | 否 | 實驗 | 命名的示範,動作 `play` 演。事件 `{ at, ms?, mouse?, text?, saved?, opened?, mark? }`:`at`(play 自己的時間)那一刻把檔案換成 `text`(字串,或 `{ draft: true, omit?: "行內容的一部分" }` = draft 全部或略過某行)、存檔/打開狀態、標出一行(`mark`,行內容的一部分,`null` 取消);`mouse`(`code`｜`save`｜`open`)是 `[at, at+ms)` 滑鼠移過去、70% 處按下。實際時間 = `lead` + `scale` × play 時間 |
| `terminal` | `{ title?, button?: { label, press }, runs: { 名稱: TestRun } }` | 無 | 否 | 實驗 | `look: vscode`:底部終端機。`runs` 的格式同 then-now 的 `TestRun`(how、items、summary、each、stopOnFail、fix),動作 `run` 演一遍(失敗後有 fix 會停一下、改程式、重跑);`button` 是還沒跑時的「▶ 執行」按鈕,只在互動頁出現,按下去等於按 `press` 這個名稱 |
| `buttons` | `{ save?, open? }`(各 `{ label, done }`) | 無 | 否 | 實驗 | `look: vscode`:分頁列右邊的「存檔」「打開」兩顆示意按鈕,`saved`/`opened` 為真時顯示 `done` 字(例如「已存檔」「重新整理」),給 `play` 的滑鼠點;沒寫就不畫 |
| `empty` | string | 打開一個檔案開始寫程式 | 否 | 實驗 | 還沒打開檔案時的提示字 |
| `git` | `{ commits?, work?, ignore?, view?, name? }` | 無 | 否 | 實驗 | `look: vscode` 的 Git 畫面(2026-12-18 新增,見第 3.1 節)。`commits`、`work`(`M`、`U`、`D`)、`ignore` 同 fc2-git 的起始設定;`view`:一開始的視圖(`files`｜`scm`｜`graph`,預設 `scm`);`name`:專案資料夾名(檔案總管標題與終端機提示字,沒寫用 `project`,再沒有就是 `project`)。不是 `look: vscode`、或同時寫 `draft`、`terminal.runs` → init 丟錯 |

### 3.1 Git 畫面(props.git)

活動列(左)三個按鈕切視圖,狀態列字句可用 `{branch}`、`{changes}`:

- `files` 檔案總管:專案的檔案樹(資料夾在前),有變更的檔標 M/U/D 字母,被 .gitignore 擋掉的檔灰字。
- `scm` 原始檔控制:訊息框與「✓ 提交」;「已暫存的變更」「變更」兩組,每列有依副檔名上色的小圖示、檔名、灰字資料夾、狀態字母 M(黃褐)、U(綠)、D(紅);滑過整列才出現動作鈕:變更組有「＋」(暫存),M 檔多一顆「↶」(還原),已暫存組有「－」(取消暫存)。**列上沒有「忽略」鈕,學員不能自己按忽略**;`ignore` 動作只給腳本演出(AI 改 .gitignore:右邊多一行規則、被擋的檔從「變更」消失、檔案總管變灰字)。標題列是大寫小標加 ✓、⟳、⋯ 三個示意圖示;訊息框(placeholder 「訊息(Ctrl+Enter 在「<目前分支>」提交)」,右上 ✦)下面是整寬藍色「✓ 提交」鈕(右側 ⌄ 示意),沒有已暫存的檔時變淡;群組標題有 ▾ 與圓角數量膠囊;活動列是細線條圖示(檔案總管、原始檔控制、Git 圖表,加上示意的執行、擴充與底部帳號、設定),選中的有左側亮線,原始檔控制圖示右下的藍色徽章顯示 變更 + 已暫存 的檔案數。不該存的檔(.env、金鑰、資料庫、node_modules…)的檔名畫波浪底線。右邊的程式碼區固定開著 `.gitignore`,內容就是目前的規則。
- `graph` Git 圖表:左邊線與點(每個分支一條線、最新的 commit 在最上面、HEAD 的點外圈白色),右邊訊息、分支與標籤(chip)、短雜湊;有未提交的變更時最上面多一列虛線點。
- 底部終端機(有 `git` 就一直顯示):腳本用動作 `term` 打指令,學員自己也可以打(`git status`、`git add`、`git commit -m`、`git restore --staged`、`git log`、`git check-ignore`、`echo 規則 >> .gitignore`、`cat .gitignore`、`ls`、`clear`、`help`,解析在 `web/src/gitPractice/terminal.ts`);學員打的接在腳本打過的後面。

學員的操作(按列上的小按鈕、「✓ 提交」、活動列、終端機裡會改狀態的指令)都走 `press`(`data-t` 為 `git:<動作>:<參數>` 與 `ed:view:<視圖>`),editor 判斷做得了才回傳動作,做不了在側欄的提示列顯示原因(例如「暫存區是空的,先 add」);add 不該存的檔照做、但提示列提醒。動作直接回給這位演員(舞台補 `on`)。固定介面文字(「原始檔控制」「變更」「已暫存的變更」「還原」「提交」「檔案總管」「Git 圖表」「終端機」)寫死中文。

### 3.2 找錯(props.bug,實驗,2026-12-21)

程式少一個符號,學員逐行檢查、挑符號補上。`bug`:`{ file?, line, after, right, choices: {名稱: 符號}, hints?: {行號: 說明}, text: { start, found, fixed, wrong, keys, keyAria? }, site?: { broken, fixed } }`。`files`/`draft` 裡放**正確**的程式,畫面自己把第 `line` 行裡緊接在 `after` 後面的 `right` 拿掉;`right` 是引號時,從開引號起與之後各行都上成字串色。`{c}` = 選的符號。字句全部由腳本給。

- 動作:`{ "look": 行號 }`(900ms)、`{ "mend": "符號" }`(1500ms;要先 look 到那一行)。
- 學員:點程式行 = `look`,點符號鈕 = `mend`(`data-t` = `line:N`、`key:名稱`);目標 `note`、`keys`、`line:N`、`key:名稱`。狀態列可用 `{looks}`、`{tries}`。
- `site`:editor 回報 `preview:page` 訊號(沒修好 `broken`、修好 `fixed`);預覽是 cast 裡另一位 `browser`(`followPreview: true`、`listens` 指到這位 editor)。
- 不能和 `git` 一起用。

## 4. 動作(kinds / steps)

| 動作 | 欄位 | 時間(ms) | 前置條件 | 錯誤行為 | 狀態 |
|---|---|---|---|---|---|
| `open` | 檔名 | 500 | 無 | 空字串 → 丟錯 | 穩定 |
| `type` | 文字 | 250 + 逐字(28 字/秒)+ 500 | 已打開檔案 | 丟錯 | 穩定 |
| `paste` | 文字 | 600 | 已打開檔案 | 丟錯 | 穩定 |
| `suggest` | 文字 | 700 | 已打開檔案 | 丟錯 | 穩定 |
| `accept` | `true` | 500 | 有建議 | 沒有建議 → 丟錯 | 穩定 |
| `run` | props.terminal.runs 的名稱 | 測試長度(each × 項數,有 fix 再加)+ 400 | 名稱在 `terminal.runs` | 沒有該名稱 → 丟錯 | 實驗 |
| `play` | props.plays 的名稱 | 有 `ms` 用 `ms`,否則 `lead` + `scale` × 最後事件結束 + 1 | 已打開檔案、名稱在 `plays` | 沒有該名稱 → 丟錯(列出有哪些) | 實驗 |
| `write` | `true`;`cps`、`pause`、`lead`、`tail` | `lead`(預設 250)+ 手打(`handMs`:`cps` 預設 92 字/秒、`pause` 段落停頓預設 600)+ `tail`(預設 500) | props 有 `draft` | 沒有 `draft` → 丟錯;打完再 write 不動 | 實驗 |
| `change`、`create`、`remove` | 檔名 | 400 | 有 `git` | 沒有 `git` → 丟錯 | 實驗 |
| `add`、`unstage`、`restore` | 檔名(`add` 可寫 `.`) | 500 | 有 `git` | 工作區/暫存區沒有那個檔 → 丟錯 | 實驗 |
| `ignore`、`unignore` | 規則(完整檔名、`資料夾/`、`*.副檔名`) | 600 | 有 `git` | 已有/沒有該規則 → 丟錯;符合規則的新檔移出變更清單,`.gitignore` 變成有變更 | 實驗 |
| `commit` | 訊息 | 900 | 暫存區有東西 | 暫存區是空的 → 丟錯 | 實驗 |
| `revert` | commit 訊息裡的一段字(找最新的一個符合的 commit;「還原」commit 本身、以及已被還原過的 commit 都略過,所以同一段字再 revert 會往更舊的符合者走) | 800 | 有 `git` | 找不到符合的 commit → 丟錯 | 實驗 |
| `branch`、`switch`、`merge`、`tag` | 名稱 | 600–800 | 有 `git` | 同 fc2-git | 實驗 |
| `view` | `files`｜`scm`｜`graph` | 300 | 有 `git` | 其他值 → 丟錯 | 實驗 |
| `term` | 指令 | 1100 | 有 `git` | 會改狀態的指令、不認得的指令 → 丟錯(只能放 git status、git log、git check-ignore、ls、cat) | 實驗 |

虛擬滑鼠(`cursor()`,只有 git 動作):`add`、`unstage` → 那一列 `file:<檔名>` pointer;`ignore` → 右邊 `.gitignore` 編輯區 `code` text(不再指到列上);`commit` → `msg` text 再 `submit` pointer;`term` → `term` text;`view` → `view:<視圖>` pointer。

上面 git 動作的語意與 fc2-git 同名動作一模一樣(`../fc2-git/core.ts` 的 `applyCore`)。

`write` 的畫面是進度的純函式(共用 `../then-now/handEdit.ts` 的 `handFrame`):一段一段打、段落間停一下、漏掉的行之後用滑鼠點回去補、寫錯的行刪掉重打。同步演出時,畫面的進度來自基底那一步,所以 `lead`、`tail` 要和基底那一步的前後停留一致(then-now 的 handwrite 是 240、1440,`cps`、`pause` 也要一樣)。

## 5. 目標(targets)

`window`、`code`、`caret`(游標那一行)、`ghost`、`status`(只有 `look: vscode`)、`tab:<檔名>`。有 `git` 時另有:`scm`(側欄)、`graph`(圖表)、`term`(終端機)、`msg`(訊息框)、`submit`(提交鈕)、`file:<檔名>`(原始檔控制或檔案總管裡的那一列)、`commit:<雜湊或 last>`(圖表的一列,`last` 是最新的)、`view:<視圖>`(活動列的按鈕)。

## 6. 狀態與 init/apply

`{ files, tabs, active, ghost, draft, written, git, view, termLog }`(`git` 是 fc2-git/core.ts 的 `GitCore` 或 null;`termLog` 是腳本打過的指令與輸出);`draft` 是 props 的拷貝(apply 拿不到 props),`written` 是 `write` 打完了沒。`apply` 是純函式。

## 7. 最小範例

```json
{
  "cast": { "e": { "actor": "editor", "props": { "look": "vscode", "draft": { "file": "index.html", "lines": ["<h1>hi</h1>", "<p>yo</p>"] }, "status": { "left": "{lines} 行" } } } },
  "steps": [{ "write": true }]
}
```

## 8. 隱性依賴與危險點

1. 上色只有極簡規則(html、css、js),其他副檔名不上色。
2. `write` 的 `cps`、`pause`、`lead`、`tail` 沒對上基底那一步時,手打會提早打完或拖到最後(不報錯)。
3. 程式碼區沒有橫向捲動,過長的行被切掉(窄畫面更明顯)。
4. 依賴 `../then-now/handEdit.ts` 與 `../then-now/content.ts` 的 `HandProps` 型別。
5. 舊外觀字級固定 24px(舞台用);`look: vscode` 才跟著外面。

## 9. 異動紀錄

| 日期 | 說明 |
|---|---|
| 2026-12-23 | `revert` 選目標改為:略過「還原」commit 本身與已被還原過的 commit(revert commit 記 `reverts` 目標 id);同一段字再 revert 不會再「還原」前一個還原,全被略過時丟「找不到」。單次 revert 行為不變 |
| 2026-12-23 | 新增動作 `revert`(`{ "revert": "訊息裡的一段字" }`,語意同 fc2-git:新增一個「還原「原訊息」」commit,原本紀錄還在);Git 圖表上 revert 的存檔點是橘色圓點(外圈淡橘)、短雜湊橘色,列有 `data-revert` |
| 2026-12-17 | 新增 `plays`、`buttons` 與動作 `play`(貼上整份程式、存檔、打開、標出一行,滑鼠依時間點按;給 software 1.1「後來」段用) |
| 2026-12-18 | 原始檔控制列上不放「忽略」鈕(學員按不到 `git:ignore:*`,`press` 也拒絕);`ignore` 的虛擬滑鼠改指 `code`(text);活動列、標題列、訊息框、提交鈕、群組標題、檔案列外觀改版,檔案列加還原鈕(只有 M 檔),圖示依副檔名上色。動作與其他目標名稱不變。 |
| 2026-12-18 | 新增 `props.git` 與動作 `change`、`create`、`remove`、`add`、`unstage`、`restore`、`ignore`、`unignore`、`commit`、`branch`、`switch`、`merge`、`tag`、`view`、`term`,目標 `scm`、`graph`、`term`、`msg`、`submit`、`file:*`、`commit:*`、`view:*`(VS Code 的 Git 畫面;launch 0.3 用);Git 邏輯抽到 `../fc2-git/core.ts`,和 fc2-git 共用 |
| 2026-12-18 | — | 窄容器(根元素寬 < 400px,`data-narrow="true"`,ResizeObserver 設)側欄縮到約 38%、字級與縮排略縮、分頁橫向捲動不截尾;`term` 打過的輸出在之後有 git 狀態動作(add、commit…)時標 `stale`(`data-stale="1"`,淡掉到 45%),不再被當成現況 |
| 2026-12-17 | 新增本規範;新增 `look: "vscode"`、`theme`、`draft`、`status`、`empty` 與動作 `write`、目標 `status`;舊用法不變 |

## 機器可讀規範(給 check-script-interface.mjs)

```interface-spec
{
  "actor": "editor",
  "status": "experimental",
  "props": {
    "project": "stable",
    "files": "stable",
    "look": "experimental",
    "theme": "experimental",
    "draft": "experimental",
    "status": "experimental",
    "empty": "experimental",
    "plays": "experimental",
    "terminal": "experimental",
    "buttons": "experimental",
    "git": "experimental",
    "bug": "experimental"
  },
  "propsOpen": false,
  "stepFields": ["cps", "pause", "lead", "tail"],
  "kinds": {
    "open": { "status": "stable", "fields": [] },
    "type": { "status": "stable", "fields": [] },
    "paste": { "status": "stable", "fields": [] },
    "suggest": { "status": "stable", "fields": [] },
    "accept": { "status": "stable", "fields": [] },
    "write": { "status": "experimental", "fields": [] },
    "play": { "status": "experimental", "fields": [] },
    "run": { "status": "experimental", "fields": [] },
    "look": { "status": "experimental", "fields": [] },
    "mend": { "status": "experimental", "fields": [] },
    "change": { "status": "experimental", "fields": [] },
    "create": { "status": "experimental", "fields": [] },
    "remove": { "status": "experimental", "fields": [] },
    "add": { "status": "experimental", "fields": [] },
    "unstage": { "status": "experimental", "fields": [] },
    "restore": { "status": "experimental", "fields": [] },
    "ignore": { "status": "experimental", "fields": [] },
    "unignore": { "status": "experimental", "fields": [] },
    "commit": { "status": "experimental", "fields": [] },
    "revert": { "status": "experimental", "fields": [] },
    "branch": { "status": "experimental", "fields": [] },
    "switch": { "status": "experimental", "fields": [] },
    "merge": { "status": "experimental", "fields": [] },
    "tag": { "status": "experimental", "fields": [] },
    "view": { "status": "experimental", "fields": [] },
    "term": { "status": "experimental", "fields": [] }
  },
  "targets": ["window", "code", "caret", "ghost", "status", "tab:*", "scm", "graph", "term", "msg", "submit", "file:*", "commit:*", "view:*", "note", "keys", "line:*", "key:*"],
  "targetsOpen": false
}
```
