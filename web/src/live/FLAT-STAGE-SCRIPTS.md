# 互動式腳本盤點(給「乾淨無縮放舞台」設計用)

> **2026-12-21 提醒**:這是 2026-12-17 的盤點快照,表內的 `ai-float`(含 `ai-float>env-tabs` 等寫法)指**當時還沒遷移的舊腳本**;`ai-float` 演員已於 2026-12-20 移除(改為 `ai-assistant` + 舞台工具列),這些腳本要用 `web/scripts/migrate-ai-float.mjs` 統一轉換,遷移進度與方法見 omixor ISS-42。表內資料不再更新。

> 資料來源:本機資料庫 `http://127.0.0.1:8190`(已發布 434 份、草稿 119 份,去掉 `.voice`/`.mix` 後 389 份有 `steps` 的腳本;同路徑有草稿時以草稿為準,另標已發布版本是否也屬於同類)。只讀盤點,沒有改任何腳本。課程課號對照 `GET /api/courses/<id>/map`。

## 1. 先講結論:「互動式」其實有三層,數字差很多

依你給的定義(任一步驟或 demo 項目有 `cue`、或 checkpoint 帶 `live: true`、或有 `interact`)掃出 **218 份**,但它們不是同一種東西。**所有 `live: true` 的互動點都帶 `demo` 清單與 `stage.focus`**(沒有只有 live 沒有 demo 的),差別在有沒有 `cue`:

| 層 | 定義 | 份數 | 說明 |
|---|---|---|---|
| A 互動模式(有 cue) | demo 項目有 `cue` | **10** | 控制列出現「自動播放/互動」切換(`InteractiveScenePage` 的 `canHandsFree` 就看 demo 有沒有 cue)。這才是真正會「交給學員動手」的互動課。其中 6 份只有草稿版有 cue,已發布版還是 B 層 |
| B 互動課頁示範(live + demo,無 cue) | checkpoint `live: true` + `demo` 清單,沒有 cue | **205** | 同樣走「互動課程頁 + 靜態互動 + demo 時間線」,只是沒有互動模式切換,學員靠播放器自由操作/接手(env-tabs 的 `try.tasks`) |
| C 只有 interact | checkpoint 帶 `interact`(spots 觸發),沒有 live/demo/cue | **3** | 舊式「靜態互動點」寫法 |
| N 非互動 | 以上都沒有 | 171 | 兒童課、一般影片腳本、reel、actors 試看腳本等 |

建議:新「乾淨無縮放舞台」若以「互動模式有 cue」為準就是 A 層 10 份(最小集);若以「走互動課程頁/靜態互動 demo 時間線」為準,就是 A+B 共 215 份,其中 B 層 192 份只有 env-tabs 一個演員。

## 2. A 層:有 cue 的互動腳本(10 份)總表

| # | 課程 課號 〈課名〉 | 腳本路徑 | 狀態 | 課狀態 | cue 數 | 演員(cast;ai-float 內含 base) | place | camera | stage.focus | phases | look:card | ai-float toolbar | portrait / aspect |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 如何獲利 1.12-ai〈投放廣告（用 AI 完成）〉 | `full-course/27.4-ai.json` | 已發布 | open | 20 | ai-float>ads-console+env-tabs(兩個 ai-float:ai-float>ads-console、ai-float>env-tabs) | full | - | 2 個互動點(api、ws;panel:false) | 2 | ai-float 內 base 有 look:card(ads-console,env-tabs) | (預設)/(預設) | 無 / 無 |
| 2 | 做出自己的軟體 1.1〈為什麼不用學寫程式，也能做出軟體〉 | `l0/0.intro.json` | 已發布 | open | 8 | ai-float>then-now | full | auto | 1 個互動點(lab;panel:false) | 3 | 無 | (預設) | 無 / 無 |
| 3 | 從做好到上線 2.2〈資料庫、環境變數與機密〉 | `launch/1.1.json` | 已發布+有草稿 | draft | 草稿 8(已發布版 0,也在 B 層) | env-tabs | window | - | 2 個互動點(ws;panel:false) | 無 | 無 | (無 ai-float) | 無 / 無 |
| 4 | 從做好到上線 1.1〈部署到 GitHub Pages〉 ; 做出自己的軟體 3.3〈部署到 GitHub Pages〉 | `launch/1.2.json` | 已發布+有草稿 | open | 草稿 7(已發布版 0,也在 B 層) | ai-float>env-tabs + arch-map | full | - | 3 個互動點(ws;panel:false) | 5 | 無 | (預設) | 無 / 無 |
| 5 | 從做好到上線 1.3〈買網域〉 | `launch/1.5.json` | 已發布+有草稿 | open | 草稿 10(已發布版 0,也在 B 層) | ai-float>env-tabs | window | auto | 1 個互動點(ws;panel:false) | 6 | 無 | (預設) | 無 / 無 |
| 6 | 從做好到上線 1.4〈DNS 紀錄入門〉 | `launch/1.6.json` | 已發布+有草稿 | open | 草稿 8(已發布版 0,也在 B 層) | ai-float>env-tabs | window | auto | 1 個互動點(ws;panel:false) | 5 | 無 | (預設) | 無 / 無 |
| 7 | 從做好到上線 1.5〈把網域接到網站〉 | `launch/1.7.json` | 已發布+有草稿 | open | 草稿 10(已發布版 0,也在 B 層) | ai-float>env-tabs | window | auto | 1 個互動點(ws;panel:false) | 5 | 無 | (預設) | 無 / 無 |
| 8 | 從做好到上線 2.1〈建立帳號與專案〉 | `launch/2.3.json` | 已發布 | open | 15 | ai-float>env-tabs | window | - | 2 個互動點(ws;panel:false) | 3 | 無 | (預設) | 無 / 無 |
| 9 | 從做好到上線 2.3〈建置、運行：讓服務上線〉 | `launch/2.7.json` | 已發布+有草稿 | draft | 草稿 9(已發布版 0,也在 B 層) | env-tabs | window | - | 2 個互動點(ws;panel:false) | 無 | 無 | (無 ai-float) | 無 / 無 |
| 10 | 做出自己的軟體 1.2〈準備工具：安裝 AI 程式助手並設定權限〉 | `vibe-coding/4.2.json` | 已發布 | open | 7 | ai-float>env-tabs | window | auto | 2 個互動點(ws;panel:false) | 4 | 無 | used | 無 / 無 |

注意:
- 「look:card」:只有 `full-course/27.4-ai.json`(profit 1.12-ai)的 `ads-console` 底座寫了 `props.look: "card"`(經 ai-float.base),其餘 A 層腳本沒有 `look`,也沒有 `browser` 演員(網頁在 env-tabs 的分頁裡,`view: "browser"`)。
- `launch 2.2`、`launch 2.3`(`launch/1.1.json`、`launch/2.7.json`)是 env-tabs 直接當演員,cast 內只有 1 個,tabs 檢視有 browser/ai/terminal。
- `launch/1.2.json` 被兩門課共用:launch 1.1 與 software 3.3。
- `vibe-coding/4.2.json`(software 1.2)有 `cue` 加 `"watch": true`(旁白示範段,互動模式照腳本播),`toolbar: "used"`。
- 6 份草稿:`launch/1.1`、`1.2`、`1.5`、`1.6`、`1.7`、`2.7`,已發布版沒有 cue(是 B 層的 live demo);草稿加了 cue 才升為 A 層。發布後 A 層才是 10 份;目前已發布且有 cue 的只有 4 份(`full-course/27.4-ai`、`l0/0.intro`、`launch/2.3`、`vibe-coding/4.2`)。
- cue 代號(每份):
  - `full-course/27.4-ai.json`:api、oauth、level、auth、secret、test、end、goal、audience、copy、confirm、apply、pay、enable、finish、review、adjust、apply2、enableC、end
  - `l0/0.intro.json`:then-write、then-test、frame-ask、frame-move、frame-fix、now-ask、now-work、end
  - `launch/1.1.json`:secret、sql、sql:work、sql:ask、auth、tables、tables:work、end
  - `launch/1.2.json`:goal、login、go、see、update、check、end
  - `launch/1.5.json`:plan、plan:work、buy、pay、review、review:work、fix、verify、verify:work、end
  - `launch/1.6.json`:plan、plan:work、plan:ask、records、ttl、ttl:work、check、end
  - `launch/1.7.json`:plan、plan:work、plan:ask、paste、verify、verify:work、verify:ask、verify:ask、verify:work、end
  - `launch/2.3.json`:acct、terms、pay、billing、ask、ask:work、login、create、create:work、create:ask、create:work、create:ask、create:ask、create:work、end
  - `launch/2.7.json`:pack、pack:work、pack:ask、pack:work、push、push:work、push:ask、push:work、end
  - `vibe-coding/4.2.json`:search、download、installed、mkdir、reject、list、end

## 3. A 層統計

### 3.1 演員出現次數(份數)
cast 直接寫的演員:
| 演員 | 份數 |
|---|---|
| ai-float | 8 |
| env-tabs | 2 |
| arch-map | 1 |

ai-float 內的 base 演員(`props.base.actor`):
| base 演員 | 份數 |
|---|---|
| env-tabs | 7 |
| ads-console | 1 |
| then-now | 1 |

實際內容(合併):env-tabs 出現 **9 份**(2 份直接當 cast,7 份是 ai-float 的 base,27.4-ai 內有 2 個 ai-float:ads-console 與 env-tabs);ai-float 8 份;arch-map 1;ads-console 1;then-now 1;**browser、claude-desktop、chat、finder 等獨立演員 0 份**。

### 3.2 組合
| 組合 | 份數 | 腳本 |
|---|---|---|
| 只靠 env-tabs | 2 | launch 2.2(`launch/1.1`)、launch 2.3(`launch/2.7`)(皆為草稿版有 cue) |
| ai-float(base: env-tabs) | 5 | launch 1.3、1.4、1.5、2.1;software 1.2 |
| ai-float(base: env-tabs) + arch-map | 1 | launch 1.1 / software 3.3 |
| ai-float(base: ads-console)+ ai-float(base: env-tabs) | 1 | profit 1.12-ai |
| then-now + ai-float(ai-float 的 base 是 then-now,一份 cast 1 個演員) | 1 | software 1.1(`l0/0.intro`) |

### 3.3 place / camera / focus 用法
- `place`:全部是關鍵字,**沒有 x/y/w/h 矩形、沒有 landscape/portrait 分寫**。`window` 7 份、`full` 3 份(`l0/0.intro`、`launch/1.2`、`full-course/27.4-ai`;27.4-ai 兩個 ai-float 都是 full,launch/1.2 的 ai-float 與 arch-map 都是 full)。
- `camera`:頂層 `"camera": "auto"` 5 份(`l0/0.intro`、`launch/1.5`、`1.6`、`1.7`、`vibe-coding/4.2`),其餘 5 份沒有。沒有任何腳本的 step 寫 `focus`、`move`、`stage.zoom`。
- `stage.focus`:10 份全有,每份 1~3 個互動點,值全是 **cast 的 key(整個演員,如 `ws`/`api`/`lab`)**,沒有 `演員:目標` 形式;互動點的 `panel` 多半是 `false`,有 2 個沒寫。
- `phases`:8 份有(2 份沒有:`launch/1.1`、`launch/2.7`;其中 `l0/0.intro` 3 段、`launch/1.2` 5 段等)。
- `blocking`:0;`portrait` 位置:0;`aspect`:0;`teacher`:3 份(launch/1.5、1.6、1.7)。
- `props.look: "card"`:僅 27.4-ai 的 ads-console base。
- `hidden`:僅 27.4-ai 一個 cast(`ws`)寫 `hidden: true`。

## 4. B 層:live + demo 但無 cue(205 份)

組合:env-tabs 192、ai-float>env-tabs 3、fc2-git 3、workspace 2、devtools 2、agent-loop 1、print3d-layers 1、then-now 1

- place:未寫 163(預設 `window`)、`window` 37、`full` 3(都是 ai-float)、方向分寫矩形 2(`print3d/1.1`、`l0/0.intro-draft`);沒有單純的 x/y/w/h 矩形,但有 2 份橫直各一組矩形。
- camera:全部沒有;phases:0;blocking:0;`stage.focus`:205 份全有(值全是演員 key,305 個互動點,多數 `panel:false`)。
- env-tabs 的分頁 view:browser 180、ai 168、chat 16、terminal 15;`props.look: "card"`:0。
- 其中 177 份(含 A)有 `props.try.tasks`(env-tabs/claude-desktop 的學員接手)。
- 非 env-tabs:workspace 2(`l0/0.1-project` 及其 -draft)、fc2-git 3(`launch/0.3`、`fc-3.2-ai` 及 -draft)、devtools 2(`fc-3.3-ai` 及 -draft)、agent-loop 1(`onagent/1.2-agent-loop`)、print3d-layers 1(`print3d/1.1`)、then-now 1(`l0/0.intro-draft`);ai-float(base env-tabs)3(`claude-code/11-ai`、`software/1.7-ai`、`software/2.8-ai`,都是 place full)。

### B 層總表(依課程)

狀態:P=已發布;P+D=已發布且有草稿;D新=僅草稿(資料庫裡只有草稿)。組合欄:env-tabs 簡寫 ET。

#### (未掛課)(24)
| 課號 〈課名〉 | 腳本 | 狀態 | 組合 | place | 課狀態 |
|---|---|---|---|---|---|
| - | `l0/0.0-tools-draft.en.json` | D新 | ET | 預設window | - |
| - | `l0/0.0-tools-draft.json` | D新 | ET | 預設window | - |
| - | `l0/0.1-project-draft.json` | D新 | workspace | window | - |
| - | `l0/0.2-site-draft.json` | D新 | ET | 預設window | - |
| - | `l0/0.intro-draft.json` | D新 | then-now | 橫直矩形 | - |
| - | `l1/1.0-order-draft.json` | D新 | ET | 預設window | - |
| - | `launch/0.1-draft.json` | D新 | ET | window | - |
| - | `launch/1.2-draft.json` | D新 | ET | window | - |
| - | `launch/1.3-draft.json` | D新 | ET | window | - |
| - | `launch/1.4-draft.json` | D新 | ET | window | - |
| - | `launch/1.5-draft.json` | D新 | ET | 預設window | - |
| - | `launch/1.6-draft.json` | D新 | ET | window | - |
| - | `launch/1.7-draft.json` | D新 | ET | window | - |
| - | `onagent/1.1-draft.json` | D新 | ET | 預設window | - |
| - | `vibe-coding/4.2-draft.json` | D新 | ET | 預設window | - |
| - | `vibe-coding/claude-modes-draft.json` | D新 | ET | 預設window | - |
| - | `vibe-coding/fc-1.3-ai-draft.json` | D新 | ET | 預設window | - |
| - | `vibe-coding/fc-2.2-ai-draft.json` | D新 | ET | 預設window | - |
| - | `vibe-coding/fc-3.2-ai-draft.json` | D新 | fc2-git | window | - |
| - | `vibe-coding/fc-3.3-ai-draft.json` | D新 | devtools | window | - |
| - | `web/0.1-draft.json` | D新 | ET | 預設window | - |
| - | `web/0.2-draft.json` | D新 | ET | 預設window | - |
| - | `web/1.1-draft.json` | D新 | ET | 預設window | - |
| - | `web/1.2-draft.json` | D新 | ET | 預設window | - |

#### Claude Code 工作術(24)
| 課號 〈課名〉 | 腳本 | 狀態 | 組合 | place | 課狀態 |
|---|---|---|---|---|---|
| 3〈好幾件事想同時做〉 | `claude-code/3.json` | P | ET | 預設window | draft |
| 5〈對話越聊越長〉 | `claude-code/5.json` | P | ET | 預設window | draft |
| 6〈每次都要重講同樣的規則〉 | `claude-code/6.json` | P | ET | 預設window | draft |
| 7〈任務要跑很久，不想一直盯著〉 | `claude-code/7.json` | P | ET | 預設window | draft |
| 8-ai〈用手機看進度與核准（用 AI 完成）〉 | `claude-code/8-ai.json` | P | ET | 預設window | draft |
| 9-ai〈排程的 AI 任務（用 AI 完成）〉 | `claude-code/9-ai.json` | P | ET | 預設window | draft |
| 10-ai〈給 AI 眼睛：瀏覽器與截圖（用 AI 完成）〉 | `claude-code/10-ai.json` | P | ET | 預設window | draft |
| 11-ai〈用 CLI 取代網頁後台（用 AI 完成）〉 | `claude-code/11-ai.json` | P+D | ai-float>ET | full | draft |
| 12-ai〈用 MCP 連接外部工具（用 AI 完成）〉 | `claude-code/12-ai.json` | P | ET | 預設window | draft |
| 13-ai〈AI 碰不到的頁面：操作步驟與回報（用 AI 完成）〉 | `claude-code/13-ai.json` | P | ET | 預設window | draft |
| 14-ai〈把最新文件交給 AI（用 AI 完成）〉 | `claude-code/14-ai.json` | P | ET | 預設window | draft |
| 15-ai〈先說好「怎樣算完成」（用 AI 完成）〉 | `claude-code/15-ai.json` | P | ET | 預設window | draft |
| 16-ai〈先寫測試再改（用 AI 完成）〉 | `claude-code/16-ai.json` | P | ET | 預設window | draft |
| 17-ai〈請另一個 AI 審查（用 AI 完成）〉 | `claude-code/17-ai.json` | P | ET | 預設window | draft |
| 18-ai〈AI 卡住時怎麼辦（用 AI 完成）〉 | `claude-code/18-ai.json` | P | ET | 預設window | draft |
| 19-ai〈寫清楚任務：目標、限制、完成條件（用 AI 完成）〉 | `claude-code/19-ai.json` | P | ET | 預設window | draft |
| 20-ai〈大任務先看方案再動手（用 AI 完成）〉 | `claude-code/20-ai.json` | P | ET | 預設window | draft |
| 21-ai〈來回修正的技巧（用 AI 完成）〉 | `claude-code/21-ai.json` | P | ET | 預設window | draft |
| 22-ai〈重複三次就寫成腳本（用 AI 完成）〉 | `claude-code/22-ai.json` | P | ET | 預設window | draft |
| 23-ai〈做內部小工具頁（用 AI 完成）〉 | `claude-code/23-ai.json` | P | ET | 預設window | draft |
| 24-ai〈把固定流程做成技能（用 AI 完成）〉 | `claude-code/24-ai.json` | P | ET | 預設window | draft |
| 25-ai〈自動檢查：Hooks（用 AI 完成）〉 | `claude-code/25-ai.json` | P | ET | 預設window | draft |
| 26-ai〈看 AI 做了什麼（用 AI 完成）〉 | `claude-code/26-ai.json` | P | ET | 預設window | draft |
| 27-ai〈AI 的費用與用量（用 AI 完成）〉 | `claude-code/27-ai.json` | P | ET | 預設window | draft |

#### 從做好到上線(38)
| 課號 〈課名〉 | 腳本 | 狀態 | 組合 | place | 課狀態 |
|---|---|---|---|---|---|
| 0.3〈哪些檔案絕不能 commit：.gitignore〉 | `launch/0.3.json` | P | fc2-git | window | open |
| 1.7-ai〈子網域、轉址與網域信箱（用 AI 完成）〉 | `launch/1.7-ai.json` | P | ET | 預設window | draft |
| 1.8-ai〈把 DNS 交給 Cloudflare 管理（用 AI 完成）〉 | `launch/1.8-ai.json` | P | ET | 預設window | draft |
| 1.9-ai〈自訂網域接 Cloud Run（用 AI 完成）〉 | `launch/1.9-ai.json` | P | ET | 預設window | draft |
| 1.10-ai〈其他平台：Cloudflare Pages、Vercel、Netlify（用 AI 完成）〉 | `launch/1.10-ai.json` | P | ET | 預設window | draft |
| 2.4〈先設預算警示〉 | `launch/2.4.json` | P+D | ET | window | draft |
| 2.6-ai〈讓 AI 用 gcloud 操作雲端（用 AI 完成）〉 | `launch/2.6-ai.json` | P | ET | 預設window | draft |
| 2.5〈部署到 Cloud Run〉 | `launch/2.6.json` | P+D | ET | window | draft |
| 2.7-ai〈啟用 API 與配額（用 AI 完成）〉 | `launch/2.7-ai.json` | P | ET | 預設window | draft |
| 2.8-ai〈用 Docker 打包（用 AI 完成）〉 | `launch/2.8-ai.json` | P | ET | 預設window | draft |
| 2.9-ai〈雲端資料庫 Cloud SQL（用 AI 完成）〉 | `launch/2.9-ai.json` | P | ET | 預設window | draft |
| 2.10-ai〈環境變數與設定（用 AI 完成）〉 | `launch/2.10-ai.json` | P | ET | 預設window | draft |
| 3.1〈(草稿指定)〉 | `launch/3.1.json` | D新 | ET | window | draft-meta |
| 3.2〈(草稿指定)〉 | `launch/3.2.json` | D新 | ET | window | draft-meta |
| 3.3〈(草稿指定)〉 | `launch/3.3.json` | D新 | ET | window | draft-meta |
| 3.4〈(草稿指定)〉 | `launch/3.4.json` | D新 | ET | window | draft-meta |
| 3.5〈(草稿指定)〉 | `launch/3.5.json` | D新 | ET | window | draft-meta |
| 3.6-ai〈帳號安全：雙重驗證與密碼管理（用 AI 完成）〉 | `launch/3.6-ai.json` | P | ET | 預設window | draft |
| 3.7-ai〈相依套件的漏洞（用 AI 完成）〉 | `launch/3.7-ai.json` | P | ET | 預設window | draft |
| 3.8-ai〈機密放進 Secret Manager（用 AI 完成）〉 | `launch/3.8-ai.json` | P | ET | 預設window | draft |
| 3.9-ai〈個資匯出與刪除請求（用 AI 完成）〉 | `launch/3.9-ai.json` | P | ET | 預設window | draft |
| 3.10-ai〈權限與服務帳號（用 AI 完成）〉 | `launch/3.10-ai.json` | P | ET | 預設window | draft |
| 3.11-ai〈不用金鑰檔的部署權限（用 AI 完成）〉 | `launch/3.11-ai.json` | P | ET | 預設window | draft |
| 3.12-ai〈權限模式：哪些事要先問（用 AI 完成）〉 | `launch/3.12-ai.json` | P | ET | 預設window | draft |
| 3.13-ai〈給 AI 最小權限（用 AI 完成）〉 | `launch/3.13-ai.json` | P | ET | 預設window | draft |
| 3.14-ai〈Cookie 同意（用 AI 完成）〉 | `launch/3.14-ai.json` | P | ET | 預設window | draft |
| 5.1〈(草稿指定)〉 | `launch/5.1.json` | D新 | ET | window | draft-meta |
| 5.2〈(草稿指定)〉 | `launch/5.2.json` | D新 | ET | window | draft-meta |
| 5.3〈(草稿指定)〉 | `launch/5.3.json` | D新 | ET | window | draft-meta |
| 5.4〈(草稿指定)〉 | `launch/5.4.json` | D新 | ET | window | draft-meta |
| 5.5〈(草稿指定)〉 | `launch/5.5.json` | D新 | ET | window | draft-meta |
| 5.6〈(草稿指定)〉 | `launch/5.6.json` | D新 | ET | window | draft-meta |
| 5.7-ai〈CHANGELOG 與版號（用 AI 完成）〉 | `launch/5.7-ai.json` | P | ET | 預設window | draft |
| 5.8-ai〈錯誤追蹤（用 AI 完成）〉 | `launch/5.8-ai.json` | P | ET | 預設window | draft |
| 5.9-ai〈AI 每日營運摘要（用 AI 完成）〉 | `launch/5.9-ai.json` | P | ET | 預設window | draft |
| 5.10-ai〈套件與執行環境更新（用 AI 完成）〉 | `launch/5.10-ai.json` | P | ET | 預設window | draft |
| 5.11-ai〈常見問題與客服回覆（用 AI 完成）〉 | `launch/5.11-ai.json` | P | ET | 預設window | draft |
| 5.12-ai〈意見回饋（用 AI 完成）〉 | `launch/5.12-ai.json` | P | ET | 預設window | draft |

#### 在產品裡放進 AI 功能 × onagent(2)
| 課號 〈課名〉 | 腳本 | 狀態 | 組合 | place | 課狀態 |
|---|---|---|---|---|---|
| 1.2〈AI 助理怎麼運作：推論中呼叫工具〉 | `onagent/1.2-agent-loop.json` | P+D | agent-loop | window | draft |
| 1.3〈AI 助理背後：工具、模型與 handler〉 | `onagent/1.2.json` | P+D | ET | 預設window | draft |

#### 3D 列印(1)
| 課號 〈課名〉 | 腳本 | 狀態 | 組合 | place | 課狀態 |
|---|---|---|---|---|---|
| 1.1〈一層一層長出來〉 | `print3d/1.1.json` | P+D | print3d-layers | 橫直矩形 | open |

#### 如何獲利(37)
| 課號 〈課名〉 | 腳本 | 狀態 | 組合 | place | 課狀態 |
|---|---|---|---|---|---|
| 2.4-ai〈發票、退款與帳務（用 AI 完成）〉 | `full-course/11.4-ai.json` | P | ET | 預設window | draft |
| 2.4-know〈發票、退款與帳務（基礎知識）〉 | `full-course/11.4-know.json` | P | ET | 預設window | draft |
| 3.5-ai〈讀懂雲端帳單、降低成本（用 AI 完成）〉 | `full-course/22.2-ai.json` | P | ET | 預設window | draft |
| 3.5-know〈讀懂雲端帳單、降低成本（基礎知識）〉 | `full-course/22.2-know.json` | P | ET | 預設window | draft |
| 1.14-ai〈自訂追蹤事件與漏斗（用 AI 完成）〉 | `full-course/23.2-ai.json` | P | ET | 預設window | draft |
| 1.14-know〈自訂追蹤事件與漏斗（基礎知識）〉 | `full-course/23.2-know.json` | P | ET | 預設window | draft |
| 3.3-ai〈後台報表（用 AI 完成）〉 | `full-course/23.3-ai.json` | P | ET | 預設window | draft |
| 3.3-know〈後台報表（基礎知識）〉 | `full-course/23.3-know.json` | P | ET | 預設window | draft |
| 3.4-ai〈用白話問數據（用 AI 完成）〉 | `full-course/23.4-ai.json` | P | ET | 預設window | draft |
| 3.4-know〈用白話問數據（基礎知識）〉 | `full-course/23.4-know.json` | P | ET | 預設window | draft |
| 1.3-ai〈Google Search Console（用 AI 完成）〉 | `full-course/25.4-ai.json` | P | ET | 預設window | draft |
| 1.3-know〈Google Search Console（基礎知識）〉 | `full-course/25.4-know.json` | P | ET | 預設window | draft |
| 1.4-ai〈找關鍵字與寫文章（用 AI 完成）〉 | `full-course/26.1-ai.json` | P | ET | 預設window | draft |
| 1.4-know〈找關鍵字與寫文章（基礎知識）〉 | `full-course/26.1-know.json` | P | ET | 預設window | draft |
| 1.5-ai〈分享圖與社群貼文（用 AI 完成）〉 | `full-course/26.2-ai.json` | P | ET | 預設window | draft |
| 1.5-know〈分享圖與社群貼文（基礎知識）〉 | `full-course/26.2-know.json` | P | ET | 預設window | draft |
| 1.6-ai〈自動更新粉絲專頁（用 AI 完成）〉 | `full-course/26.3-ai.json` | P | ET | 預設window | draft |
| 1.6-know〈自動更新粉絲專頁（基礎知識）〉 | `full-course/26.3-know.json` | P | ET | 預設window | draft |
| 1.7-ai〈短影音腳本（用 AI 完成）〉 | `full-course/26.4-ai.json` | P | ET | 預設window | draft |
| 1.7-know〈短影音腳本（基礎知識）〉 | `full-course/26.4-know.json` | P | ET | 預設window | draft |
| 1.8-ai〈曝光平台與商家資訊（用 AI 完成）〉 | `full-course/26.5-ai.json` | P | ET | 預設window | draft |
| 1.8-know〈曝光平台與商家資訊（基礎知識）〉 | `full-course/26.5-know.json` | P | ET | 預設window | draft |
| 1.9-ai〈電子報與訂閱表單（用 AI 完成）〉 | `full-course/27.1-ai.json` | P | ET | 預設window | draft |
| 1.9-know〈電子報與訂閱表單（基礎知識）〉 | `full-course/27.1-know.json` | P | ET | 預設window | draft |
| 1.10-ai〈自動化信件流程（用 AI 完成）〉 | `full-course/27.2-ai.json` | P | ET | 預設window | draft |
| 1.10-know〈自動化信件流程（基礎知識）〉 | `full-course/27.2-know.json` | P | ET | 預設window | draft |
| 1.11-ai〈UTM 與成效追蹤（用 AI 完成）〉 | `full-course/27.3-ai.json` | P | ET | 預設window | draft |
| 1.11-know〈UTM 與成效追蹤（基礎知識）〉 | `full-course/27.3-know.json` | P | ET | 預設window | draft |
| 1.12-know〈投放廣告（基礎知識）〉 | `full-course/27.4-know.json` | P | ET | 預設window | draft |
| 1.13-ai〈到達頁與 A/B 測試（用 AI 完成）〉 | `full-course/27.5-ai.json` | P | ET | 預設window | draft |
| 1.13-know〈到達頁與 A/B 測試（基礎知識）〉 | `full-course/27.5-know.json` | P | ET | 預設window | draft |
| 2.1〈(草稿指定)〉 | `profit/2.1.json` | D新 | ET | window | draft-meta |
| 2.2〈(草稿指定)〉 | `profit/2.2.json` | D新 | ET | window | draft-meta |
| 2.3〈(草稿指定)〉 | `profit/2.3.json` | D新 | ET | window | draft-meta |
| 2.5〈(草稿指定)〉 | `profit/2.5.json` | D新 | ET | window | draft-meta |
| 2.6〈(草稿指定)〉 | `profit/2.6.json` | D新 | ET | window | draft-meta |
| 3.6-ai〈用白話查資料（用 AI 完成）〉 | `profit/3.6-ai.json` | P | ET | 預設window | draft |

#### 做出自己的軟體(62)
| 課號 〈課名〉 | 腳本 | 狀態 | 組合 | place | 課狀態 |
|---|---|---|---|---|---|
| 1.4〈認識專案：工作目錄與檔案操作〉 | `l0/0.1-project.json` | P | workspace | window | open |
| 1.6-ai〈AI 程式助手的三種形式（用 AI 完成）〉 | `software/1.6-ai.json` | P | ET | 預設window | draft |
| 1.7-ai〈安裝、登入與權限（用 AI 完成）〉 | `software/1.7-ai.json` | P+D | ai-float>ET | full | draft |
| 1.8-ai〈第一次和 AI 一起改程式（用 AI 完成）〉 | `software/1.8-ai.json` | P | ET | 預設window | draft |
| 1.9-ai〈檔案、資料夾與路徑（用 AI 完成）〉 | `software/1.9-ai.json` | P | ET | 預設window | draft |
| 2.8-ai〈套件管理器：一行指令裝好工具（用 AI 完成）〉 | `software/2.8-ai.json` | P+D | ai-float>ET | full | draft |
| 2.10-ai〈讓 AI 連上瀏覽器開發者工具（用 AI 完成）〉 | `software/2.10-ai.json` | P | ET | 預設window | draft |
| 3.4-ai〈畫面草圖與使用流程（用 AI 完成）〉 | `software/3.4-ai.json` | P | ET | 預設window | draft |
| 3.5-ai〈照截圖或設計稿做畫面（用 AI 完成）〉 | `software/3.5-ai.json` | P | ET | 預設window | draft |
| 4.1〈(草稿指定)〉 | `software/4.1.json` | D新 | ET | 預設window | draft-meta |
| 4.2〈(草稿指定)〉 | `software/4.2.json` | D新 | ET | 預設window | draft-meta |
| 4.3〈(草稿指定)〉 | `software/4.3.json` | D新 | ET | 預設window | draft-meta |
| 6.3〈(草稿指定)〉 | `software/6.3.json` | D新 | ET | 預設window | draft-meta |
| 6.4〈(草稿指定)〉 | `software/6.4.json` | D新 | ET | 預設window | draft-meta |
| 7.1〈(草稿指定)〉 | `software/7.1.json` | D新 | ET | window | draft-meta |
| 7.2〈(草稿指定)〉 | `software/7.2.json` | D新 | ET | window | draft-meta |
| 7.7-ai〈選技術與服務（用 AI 完成）〉 | `software/7.7-ai.json` | P | ET | 預設window | draft |
| 7.8-ai〈設計資料表（用 AI 完成）〉 | `software/7.8-ai.json` | P | ET | 預設window | draft |
| 7.9-ai〈改資料表結構不掉資料（用 AI 完成）〉 | `software/7.9-ai.json` | P | ET | 預設window | draft |
| 7.10-ai〈檔案與圖片上傳（用 AI 完成）〉 | `software/7.10-ai.json` | P | ET | 預設window | draft |
| 7.11-ai〈排程工作（用 AI 完成）〉 | `software/7.11-ai.json` | P | ET | 預設window | draft |
| 8.5-ai〈無障礙與多國語系（用 AI 完成）〉 | `software/8.5-ai.json` | P | ET | 預設window | draft |
| 10.1〈(草稿指定)〉 | `software/10.1.json` | D新 | ET | 預設window | draft-meta |
| 10.5-ai〈寫給 AI 看的專案說明（用 AI 完成）〉 | `software/10.5-ai.json` | P | ET | 預設window | draft |
| 11.2〈(草稿指定)〉 | `software/11.2.json` | D新 | ET | 預設window | draft-meta |
| 11.3〈(草稿指定)〉 | `software/11.3.json` | D新 | ET | 預設window | draft-meta |
| 11.4-ai〈把想法寫成需求清單（用 AI 完成）〉 | `software/11.4-ai.json` | P | ET | 預設window | draft |
| 12.1〈(草稿指定)〉 | `software/12.1.json` | D新 | ET | 預設window | draft-meta |
| 12.2〈(草稿指定)〉 | `software/12.2.json` | D新 | ET | 預設window | draft-meta |
| 12.3〈(草稿指定)〉 | `software/12.3.json` | D新 | ET | 預設window | draft-meta |
| 12.4-ai〈拆成工作項目（用 AI 完成）〉 | `software/12.4-ai.json` | P | ET | 預設window | draft |
| 13.1〈(草稿指定)〉 | `software/13.1.json` | D新 | ET | 預設window | draft-meta |
| 13.2〈(草稿指定)〉 | `software/13.2.json` | D新 | ET | 預設window | draft-meta |
| 13.3〈(草稿指定)〉 | `software/13.3.json` | D新 | ET | 預設window | draft-meta |
| 14.1-ai〈讀懂錯誤訊息（用 AI 完成）〉 | `software/14.1-ai.json` | P | ET | 預設window | draft |
| 14.2-ai〈讓 AI 自己重現問題（用 AI 完成）〉 | `software/14.2-ai.json` | P | ET | 預設window | draft |
| 14.3-ai〈只在手機或某個瀏覽器才壞（用 AI 完成）〉 | `software/14.3-ai.json` | P | ET | 預設window | draft |
| 5.2〈(草稿指定)〉 | `software/full-5.2.json` | D新 | ET | window | draft-meta |
| 2.4〈Git 與 GitHub：程式的存檔點〉 | `vibe-coding/fc-3.2-ai.json` | P | fc2-git | window | open |
| 2.5〈瀏覽器開發者工具入門〉 | `vibe-coding/fc-3.3-ai.json` | P | devtools | window | open |
| 3.1〈用 AI 做出個人介紹頁〉 | `vibe-coding/fc-5.1-ai.json` | P | ET | window | open |
| 3.2〈換風格、把細節做細緻〉 | `vibe-coding/fc-5.2-ai.json` | P | ET | window | open |
| 5.1〈先看再存：status、diff 與 commit 訊息〉 | `vibe-coding/fc-6.1-ai.json` | P+D | ET | 預設window | draft |
| 5.3〈改壞了怎麼救：還原與撤銷〉 | `vibe-coding/fc-6.3-ai.json` | P+D | ET | 預設window | draft |
| 5.4〈分支、Pull Request 與版本標籤〉 | `vibe-coding/fc-6.4-ai.json` | P+D | ET | 預設window | draft |
| 6.1〈為什麼結構會影響 AI 的表現〉 | `vibe-coding/fc-7.1-ai.json` | P+D | ET | 預設window | draft |
| 6.2〈請 AI 提出整理方案〉 | `vibe-coding/fc-7.2-ai.json` | P+D | ET | 預設window | draft |
| 10.2〈同一件事只放一個地方〉 | `vibe-coding/fc-7.3-ai.json` | P+D | ET | 預設window | draft |
| 10.3〈把功能切開：一個檔案一件事〉 | `vibe-coding/fc-7.4-ai.json` | P+D | ET | 預設window | draft |
| 10.4〈小步修改，把規則寫給 AI〉 | `vibe-coding/fc-7.5-ai.json` | P+D | ET | 預設window | draft |
| 7.3〈登入在做什麼：密碼雜湊與 session〉 | `vibe-coding/fc-10.1-ai.json` | P+D | ET | 預設window | draft |
| 7.4〈Email 與密碼登入：後端與資料庫〉 | `vibe-coding/fc-10.2-ai.json` | P+D | ET | 預設window | draft |
| 7.5〈用 Google 帳號登入〉 | `vibe-coding/fc-10.3-ai.json` | P+D | ET | 預設window | draft |
| 7.6〈測試、上線與法律頁〉 | `vibe-coding/fc-10.4-ai.json` | P+D | ET | 預設window | draft |
| 9.1〈為什麼需要測試：AI 改 A 壞 B〉 | `vibe-coding/fc-13.1-ai.json` | P+D | ET | 預設window | draft |
| 9.2〈讓 AI 寫第一個測試：先看它失敗，再看它通過〉 | `vibe-coding/fc-13.2-ai.json` | P+D | ET | 預設window | draft |
| 9.3〈端對端測試：讓瀏覽器自動點過每一頁〉 | `vibe-coding/fc-13.3-ai.json` | P+D | ET | 預設window | draft |
| 9.4〈每次修改都自動跑：CI 與「改完先跑測試」〉 | `vibe-coding/fc-13.4-ai.json` | P+D | ET | 預設window | draft |
| 8.4〈GA4 流量分析與隱私權政策〉 | `vibe-coding/fc-23.1-ai.json` | P+D | ET | 預設window | draft |
| 8.1〈每一頁的標題、描述與分享預覽〉 | `vibe-coding/fc-25.1-ai.json` | P+D | ET | 預設window | draft |
| 8.2〈讓搜尋引擎找對頁面：sitemap、robots.txt 與 404〉 | `vibe-coding/fc-25.2-ai.json` | P+D | ET | 預設window | draft |
| 8.3〈結構化資料（JSON-LD）〉 | `vibe-coding/fc-25.3-ai.json` | P+D | ET | 預設window | draft |

#### 網頁怎麼運作(17)
| 課號 〈課名〉 | 腳本 | 狀態 | 組合 | place | 課狀態 |
|---|---|---|---|---|---|
| 1.3〈有意義的區塊〉 | `web/1.3.json` | P+D | ET | 預設window | draft |
| 1.4〈屬性：連結、圖片與替代文字〉 | `web/1.4.json` | P+D | ET | 預設window | draft |
| 1.5〈表單：使用者輸入的入口〉 | `web/1.5.json` | P+D | ET | 預設window | draft |
| 2.1〈選擇器：樣式要套給誰〉 | `web/2.1.json` | P+D | ET | 預設window | draft |
| 2.2〈盒模型〉 | `web/2.2.json` | P+D | ET | 預設window | draft |
| 2.3〈排版：Flex 與 Grid〉 | `web/2.3.json` | P+D | ET | 預設window | draft |
| 2.4〈響應式：手機和電腦的不同排法〉 | `web/2.4.json` | P+D | ET | 預設window | draft |
| 2.5〈字體、顏色與一致的設計〉 | `web/2.5.json` | P+D | ET | 預設window | draft |
| 2.6-ai〈手機版與響應式（用 AI 完成）〉 | `web/2.6-ai.json` | P | ET | 預設window | draft |
| 3.1〈事件：發生了什麼事〉 | `web/3.1.json` | P+D | ET | 預設window | draft |
| 3.2〈狀態與畫面更新〉 | `web/3.2.json` | P+D | ET | 預設window | draft |
| 3.3〈條件與重複〉 | `web/3.3.json` | P+D | ET | 預設window | draft |
| 3.4〈非同步：等資料回來〉 | `web/3.4.json` | P+D | ET | 預設window | draft |
| 4.1〈(草稿指定)〉 | `web/4.1.json` | D新 | ET | 預設window | draft-meta |
| 4.2〈API 與 JSON〉 | `web/4.2.json` | P | ET | 預設window | draft |
| 4.3〈(草稿指定)〉 | `web/4.3.json` | D新 | ET | 預設window | draft-meta |
| 5.4〈速度與搜尋引擎〉 | `web/5.4.json` | P | ET | 預設window | draft |

## 5. C 層:只有 `interact`(3 份)

| 腳本 | 課程 課號 | 演員 | place | camera | 備註 |
|---|---|---|---|---|---|
| `life-tools/T1.2.json` | (未掛課) | notes + chat + person + browser + claude-desktop + finder + fx | 矩形(x/y/w/h),關鍵字:window,關鍵字:full | auto | blocking:true、portrait 位置:0、stage.focus:board:viewport(都是 `演員:viewport`) |
| `life-tools/T2.2.json` | (未掛課) | browser + claude-desktop + finder + fx | 關鍵字:window,矩形(x/y/w/h),關鍵字:full | auto | blocking:true、portrait 位置:0、stage.focus:info:viewport(都是 `演員:viewport`) |
| `web/1.1.json` | 網頁怎麼運作 1.1〈元素與標籤〉 | kid-tree + browser | 方向分寫(橫:rect/直:rect) | - | blocking:false、portrait 位置:2、stage.focus:web:viewport(都是 `演員:viewport`) |

`life-tools/T1.2`、`T2.2` 沒有掛任何課(未在任何課程 map 出現);`web/1.1`(web 1.1)是唯一掛課的,`kid-tree` 與 `browser` 同位置(橫直各一組矩形)。這三份用 x/y/w/h 絕對座標(life-tools 兩份有 notes/chat/person/finder 的絕對矩形,且 `blocking` 與 `camera: auto`),是受「無縮放舞台」影響最大的一批,但都不是 cue 互動式。

## 6. place / camera 用法分佈與受影響範圍

| 用法 | A(10) | B(205) | C(3) | 全部腳本(389 份、552 個 cast,含非互動,僅供參考) |
|---|---|---|---|---|
| place 未寫(預設 window) | 0 | 163 | 0 | 163 個 cast |
| place `"window"` | 7 | 37 | 2(皆 browser/claude-desktop 等) | 115 個 cast |
| place `"full"` | 3 | 3 | 2(fx) | 67 個 cast |
| place `"center"/"left"/"right"` | 0 | 0 | 0 | center 8、right 1 個 cast |
| place 絕對矩形 x/y/w/h | 0 | 0 | 2 份(life-tools T1.2/T2.2) | 69 個 cast |
| place `{landscape,portrait}` 分寫 | 0 | 2 份 | 1 份(web/1.1) | 129 個 cast |
| 頂層 `camera: "auto"` | 5 | 0 | 2 | 36 份(已發布草稿合併後) |
| step `focus`/`move`/`stage.zoom` | 0 | 0 | `move` 1 份 | — |
| `stage.focus` | 10 | 205 | 3 | (含非互動;已發布+草稿重複計算約 402 步) |
| 頂層 `blocking` | 0 | 0 | 2 | 15 份 |
| 頂層 `aspect` | 0 | 0 | 0 | 0 |
| `phases` | 8 | 0 | 0 | 8 |
| `props.look:"card"` | 1 | 0 | 0 | 見 README(browser/claude-desktop card) |

判斷:
- **A、B 層(215 份)只用 `window`/`full` 關鍵字或不寫 place,只有 `print3d/1.1` 與 `l0/0.intro-draft` 用橫直矩形**,改成「乾淨無縮放舞台 + 安全區」後,關鍵字只要定義成安全區內的滿版/留邊即可,影響很小。
- **`camera: "auto"`(A 層 5 份:software 1.1、launch 1.3、1.4、1.5、software 1.2)是會受影響的**:互動模式主腳本若不再縮放,自動運鏡 `cues`/`autoFocus` 就沒有意義,要決定互動時取消或改成捲動/聚焦。stage.focus 本身是「互動時放大哪個演員」(值是 cast key),在無縮放舞台應為「讓該演員佔滿安全區」或不做事。
- 絕對矩形與 `blocking`/`camera` 集中在 life-tools 兩份、web/1.1(都是 C 層、非 cue 互動)與非互動腳本。
- 沒有任何互動式腳本有頂層 `aspect`、直式專用設定或 `blocking.portrait`;`portrait` 只出現在 B 層 2 份與 C 層 web/1.1、life-tools 的方向分寫位置。
- 沒有互動式腳本使用 `look:"card"` 的 browser/claude-desktop 當獨立演員;`card` 只是 ads-console 底座。這表示現有互動式內容幾乎全部是「env-tabs / ai-float 整塊視窗」,不是個別小演員拼貼。

## 7. 邊界案例(非互動,但可能被分到互動路徑)

1. **B 層本身(205 份)**:有 `live: true` + `demo`,但沒有 `cue` → 不會出現「自動播放/互動」切換,卻會走互動課程頁與靜態互動。若新舞台把「互動式」定義為有 cue,這 205 份要決定是否也走新舞台(建議:同一個渲染路徑,因為它們的 `stage.focus` + env-tabs 結構與 A 層相同)。
2. **6 份「已發布版是 B、草稿版是 A」**:`launch/1.1`、`1.2`、`1.5`、`1.6`、`1.7`、`2.7`。發布草稿前後會換層。
3. **`live: true` 但沒有 demo/cue/interact**:0 份(live 一定帶 demo)。
4. **有 `checkpoint` 但沒有 `live`、沒有 cue**:兒童課、`web/0.x`、`print3d/1.2`、`print3d/2.1`、`onagent/1.1`、`l0/0.0-tools`、`l0/0.2-site`、`l1/1.0-order`、`launch/1.3`、`1.4`、`life-tools/T*.1`、`vibe-coding/15.x`、`software/2.7-ai`、`2.9-ai`、`claude-code/resume`(草稿)等,是一般的停下來問答/選擇,**不屬於互動式**。其中帶 `stage.choices` 的是選擇題;`kids/*` 的 `press`/`drag` 是兒童播放器(KidsPlayer)自己的互動,不走這條路徑。
5. **有 `try.tasks`(學員接手)但無 cue、無 live**:`vibe-coding/claude-modes`(software 2.1)只有 claude-desktop 的 `try`,沒有 checkpoint live,屬非互動的試玩示範,可能被誤分。
6. **`drag`/`press` 但非互動課頁**:`kids/*`、`promo/kids-free-reel*`、`tech-news/kids-free-reel*`、`kids-trial/*`、`web/1.2`(kid-tree drag)、`kids/0.2-drag`、`actors/finder`:屬兒童播放器或 reel,與本路徑無關,但 `web/1.2` 是成人網頁課(kid-tree 拖曳)。
7. **僅草稿的 `-draft` 腳本**(未掛課):`l0/0.0-tools-draft`(及 en)、`0.1-project-draft`、`0.2-site-draft`、`0.intro-draft`(then-now,橫直矩形)、`l1/1.0-order-draft`、`launch/0.1-draft`、`1.2-draft`…`1.7-draft`、`onagent/1.1-draft`、`vibe-coding/*-draft`、`web/0.1-draft`、`0.2-draft`、`1.1-draft`、`1.2-draft`:都在 B 層,尚未掛課,屬研發中版本。
8. **同一份腳本被多課共用**:`launch/1.2.json` → launch 1.1 與 software 3.3。
9. **腳本路徑與課號對不上**:`launch/1.1.json` 是 launch 2.2、`launch/1.5.json` 是 launch 1.3 等(路徑是舊課號),報告一律用課號稱呼。
10. **`life-tools/*`、`demo/*`、`actors/*`、`promo/*`**:非課程(未掛課或開發素材),`life-tools/T1.2`、`T2.2` 有 `interact` 屬 C 層。

## 8. 盤點方式
- 已發布:`evoleap -api http://127.0.0.1:8190 script get -path`;草稿:`script draft-get -path`(都帶 -api 指本機)。腳本存放在 scratchpad `scripts-flat/{pub,draft}`,盤點腳本 `an-flat1.mjs`。
- 判斷:`cue` 在 demo 項目(遞迴找 `cue` 字串鍵);`live` 在 step 的 `checkpoint` 且 `live === true`;`interact` 在 step。ai-float 的 `props.base.actor` 視為內嵌演員;env-tabs 的分頁 `view` 記為 browser/terminal/chat/ai。
