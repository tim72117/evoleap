# scriptcheck:腳本靜態檢查

只讀腳本 JSON(不開瀏覽器、不改資料),用「規則 + 標籤」架構。與 `web/scripts/check-script-interface.mjs`(node 版演員介面檢查)是兩套並存;Go 的 `interface` 規則與它讀同一份規範(見下節),node 版還有 tool/listens/safeArea/place 等更細的檢查,尚未搬進來。

## 架構
- `Rule{ID, Doc, Tags, Severity(error|warn), Check(*Script) []Issue}`;`Issue` 有 規則、嚴重度、路徑(`steps[1]#git-play.scenes[0:ask]`,`#` 後是步驟 id)、訊息、建議修法。
- 規則一檔一條(`rule_*.go`),在 `init()` 用 `Register` 登記;ID 重複、沒標籤、標籤沒定義會 panic(測試抓得到)。
- 標籤是「面向」,定義在 `tags.go`:`interactive` 互動、`narration` 旁白、`structure` 結構、`voice` 語音、`timing` 時間、`i18n` 翻譯(後三者先是骨架,沒有規則)。
- 篩選:`Options{Tags, SkipTags, RuleIDs, MinSeverity}`;不給 = 全跑;標籤或規則代號打錯會報錯。

## 加規則 / 加面向
1. 新增 `rule_xxx.go`,`init()` 裡 `Register(Rule{…})`,Check 回傳 Issue(規則 ID 與嚴重度由框架補上)。
2. 要新面向:在 `tags.go` 的 `tagDocs` 加一行。
3. 在 `scriptcheck_test.go`(或同檔旁的測試)用內嵌 JSON 寫通過/失敗/邊界案例。

## 互動規則 `interact-scene-needs-attend`(interactive)
互動場景 = checkpoint 的 `scenes[]` 裡 `interact: true`。進場時前端(`web/src/studio/interactive/attend.ts` 的 `update(on, only)`)先圈場景的 `trigger`;腳本裡唯一能指定「提示呼吸圈哪裡」的欄位就是 `scenes[].trigger`。沒寫、`[]`、含空字串都報 error;trigger 指向 `af:ask:<id>` 而場景 `initial` 的 `asksOn` 沒有該 id 也報 error。沒寫 `scenes` 的舊課(`segment` 當互動區間)無欄位可寫、提示靠演員 DOM(`data-attend`、`.hot`…),靜態看不出來,規則略過。

最小寫法:
```json
{"id":"ask","from":"k5","to":"k6","interact":true,
 "initial":[{"asksOn":["decide"],"on":"as"}],
 "trigger":["[data-t=\"af:ask:decide\"]"]}
```
注意:靜態檢查只確認「有宣告」;進場那一刻真的圈得到(AI 面板開關、`when` 條件)仍要靠 `npm run e2e:course` 驗證。

## 進場啟動流程規則(`scenes[].entry`,interactive)
`entry = {flow, target}`:`flow` 是進場依序套用的絕對動作(格式同 `initial`,另有舞台動詞 `show`/`focus`/`hide`),`target` 是 `"<演員代號>:<目標名>"`(或陣列;`css:<選擇器>` 為逃生口)= 提示呼吸最後停的地方。
```json
{"id":"status","interact":true,"from":"status","to":"status",
 "entry":{"flow":[{"show":"as"},{"on":"as","aiOpen":true},{"on":"as","asksOn":["changes"]}],
          "target":"as:ask:changes"}}
```
| 規則 | 等級 | 內容 |
|---|---|---|
| `interact-entry-missing` | error | interact 場景沒有 entry.target,且沒有舊 trigger 可遷移 |
| `interact-entry-target-unknown` | error | target 格式無效、演員代號不在 cast(沒有 cast 的腳本不驗);目標名驗證走擴充點 `scriptcheck.TargetResolver`(預設不驗,待 attendTargets 資料來源) |
| `interact-entry-flow-last` | error | flow 最後讓 target 演員退場、cast hidden 卻沒 show、`ask:<id>` 目標最後是 aiClose 或 asksOn 不含該 id |
| `interact-entry-legacy` | warn | 沒有 entry、有舊 initial/trigger(含 `trigger:[]`):可自動遷移,逐課補 |
| `interact-entry-no-reset` | warn | flow 只有相對切換(toggle…),沒有絕對狀態 |

與舊規則:有 entry 的場景略過 `interact-scene-needs-attend`、`interact-scene-empty-trigger`;沒 entry 但有 trigger 的舊場景仍照舊規則檢查(另加 legacy warn);沒 entry 也沒 trigger 欄位由 `interact-entry-missing` 報(取代舊「沒有 trigger」error)。

## 演員介面規則(`interface` 標籤)與結構補強
依各演員 `INTERFACE.md` 的 `interface-spec` 區塊檢查「腳本用到的東西是否被支援」。伺服器映像不一定有 `web/`,所以規範由產生器彙整成 `ifacespec/spec.json`(`go:embed`):
```
node web/scripts/gen-interface-spec.mjs           # 重新產生(改了任何 INTERFACE.md 或 lib/interfaceSpec.mjs 後執行並一起提交)
node web/scripts/gen-interface-spec.mjs --check   # 只比對
```
`ifacespec` 的 `TestSpecUpToDate`(`go test` 會跑,沒有 node 或 web/ 時略過)重新產生並與已提交的 spec.json 比對,不一致即失敗。常數(已移除演員、舞台步驟欄位、共通欄位、layout 鍵、browser 區域)集中在 `web/scripts/lib/interfaceSpec.mjs`、`browserRegions.mjs`,node 檢查工具與產生器共用;和 ts 端的一致性由 `aiActors.test.ts`、`browserRegions.test.ts`、`interfaceLists.test.ts` 把關。

| 規則 | 等級 | 內容(路徑用 JSON 指標,如 `/steps[3]/browser/site`;疑似打錯字的 Fix 附「你是不是要寫 X」) |
|---|---|---|
| `unknown-actor` | error | cast 的 actor 不是已登記的演員(含 device、ipad、phone-frame、player 包覆的演員名稱) |
| `removed-actor` | error | 用了已移除(ai-float)或已併入 browser(devtools)的演員,附取代寫法;props 內的 actor 也查 |
| `unknown-prop` | error | cast.props 的鍵不在規範內(`propsOpen` 不查);browser 的 `region` 不合法 |
| `unknown-action` / `ambiguous-action` | error | 步驟的動作沒有任何 cast 演員會 / 好幾位都會卻沒寫 `on` |
| `unknown-action-param` | error | 動作帶了規範沒列的欄位(含 `show`/`hide` 同步驟帶的動作、`inner` 巢狀) |
| `unknown-target` | error | focus / callout / spotlight 的目標不符該演員的 `targets` |
| `unknown-stage-field` | error | 舞台動作(card、callout、move、wait、parts、layout、spotlight)帶了不支援的欄位(checkpoint、show、hide 不查) |
| `unknown-layout-key` | error | layout 的鍵不是 rail、toolbar、inset、ms、place、beside、yield |
| `deprecated-interface` | warn | 用了規範標棄用的 props / 動作 |
| `cast-shape` `cast-ref-exists` `scene-range-exists` `scene-id-unique` `field-types` | error | (structure)cast 形狀(含 stack 只能是 free)、各種參照的 cast 代號存在、場景 from/to 指到同互動點 demo 項目、場景 id 不重複、常見欄位型別 |
| `scene-structure` | error | (structure)腳本頂層 `scenes[]`(通用場景)展開失敗:場景 id 重複或缺 id、`from`/`to` 不是 demo 項目 id、跨步驟、demo 項目 id 全腳本重複。路徑盡量指到 `scenes[0:id]`,整體問題指 `scenes` |
| `cover-valid` | error | (structure)課前封面 `cover`(選填):物件、`art` 必填且是內建插圖代號(`rule_structure.go` 的 `coverArts`,與 `web/src/live/cover.ts` 同步)、label/title/subtitle/play 是文字、不認得的欄位報錯 |
| `scenery-valid` | error | (structure)舞台佈景 `scenery`(選填):場景組、色調、欄位、`fade`/`blur`、`objects`/`scatter` 參數、svg 只收畫圖元素;規則與訊息照 `web/src/live/sceneryModel.ts`,改前端時 `rule_scenery.go` 要跟著改(`TestSceneryMatchesFrontend` 會比對)。白名單與上限在手寫的 `scenespec/spec.json`(前端讀同一份)。引用自訂場景組(`id@版本`)要靠呼叫端給 `Options.Sets` 查內容 |
| `scenery-set-unverified` | warn | (structure)引用了這次查不到內容的場景組(離線檢查自訂的),只提醒 |

略過:規範標 `pending` 的演員(改動中)、沒有 interface-spec 的演員(只查名稱存在)、沒有 `cast` 的舊腳本(不驗參照)。尚未涵蓋:`tool`/`listens`/`safeArea`/`place` 值與 `env-tabs` 內嵌分頁(node 版有前三項)。這些規則**沒有接到上傳/發布流程**,只在 CLI 與 `POST /api/admin/script-check` 跑。

## 頂層 scenes(通用場景)
腳本最上層可寫 `scenes[]`(欄位同步驟底下的 scenes:id、title、from、to、interact、initial、entry、trigger…),`from`/`to` 指 demo 項目 id(全腳本不可重複,且同一場景的 from、to 要在同一個步驟)。舊格式(互動點步驟底下的 `scenes[]`)仍有效,可並存。`Parse` 會先呼叫 `scriptscene.Normalize` 把頂層場景分配回包住 `from` 的步驟,所以所有讀 `step["scenes"]` 的規則自動檢查得到,問題路徑也是分配後的 `steps[1]#play.scenes[0:ask]`。展開失敗(`Script.SceneErr`)時規則照原樣跑,另由 `scene-structure` 回報 error。`evoleap script outline` 也依展開後結果列出 scenes。

## CLI
```
evoleap script check -path launch/0.3.json,tech-news/1.2.json   # 已發布(-path 可重複或逗號分隔)
evoleap script check -path launch/0.3.json -draft               # 草稿
evoleap script check -file ./a.json -file ./b.json              # 本機檔
evoleap script check -all -tags interactive                     # 正式站全部已發布腳本
evoleap script check -all -skip-tags narration -severity error  # 只報 error
evoleap script check -path x.json -rules interact-scene-needs-attend -json
evoleap script check -list                                      # 規則與標籤
```
有 error(或讀取失敗)結束碼 1;只有 warn 為 0。

## API(僅管理員,唯讀)
- `GET /api/admin/script-check/rules` → `{rules, tags}`
- `POST /api/admin/script-check`,body `{script | path, draft?, tags?, skipTags?, rules?, severity?}` → `{issues, errors, warns, ok}`
