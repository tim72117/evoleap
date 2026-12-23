# scriptcheck:腳本靜態檢查

只讀腳本 JSON(不開瀏覽器、不改資料),用「規則 + 標籤」架構。與 `web/scripts/check-script-interface.mjs`(檢查演員介面、載入時的欄位)是兩套,先並存,之後可把共同規則逐步搬進來。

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
