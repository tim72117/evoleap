// Package livetools 是「即時腳本編輯器」的 MCP 工具定義與執行(一份):stdio 版(cmd/evoleap)與後端遠端 MCP(internal/api)共用。
// 工具只透過 Client 打 /api/live-script、/api/live-projects 等端點,所以兩邊行為一致;誰是使用者、有沒有管理權限由 Client 背後的端點判斷。
package livetools

import (
	"encoding/json"
	"fmt"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Instructions 是 MCP initialize 回的使用說明(即時腳本部分)。
var Instructions = "操作 evoleap 的即時腳本:改後端的臨時腳本,影片編輯器頁面(/member/editor)會即時演出。先 live_get_script 看現況,改完用 live_wait_report 確認有沒有演出來。\n\n" + EditorFlow + "\n\n" + ScriptFormat

// Client 是工具打後端即時腳本 API 的管道:stdio 版走 HTTP(帶 evoleap login 的 token),後端 /mcp 走行程內呼叫同一批處理函式。
// Do 送出請求(body 是 nil 或可轉成 JSON 的值),成功時把回應解進 out(out 可為 nil);失敗時回可以直接給 AI 看的錯誤訊息。
type Client interface {
	Do(method, path string, body any, out any) error
	// WithTimeout 回傳一個這次呼叫用較長(或較短)逾時的管道(等風格選擇這類長時間等待用)
	WithTimeout(d time.Duration) Client
}

// Tool 是一個工具:name、說明、參數的 JSON Schema,以及執行的函式(回傳給 AI 的文字)。
type Tool struct {
	Name        string                                              `json:"name"`
	Description string                                              `json:"description"`
	InputSchema map[string]any                                      `json:"inputSchema"`
	Run         func(c Client, args map[string]any) (string, error) `json:"-"`
	// Image 為 true 的工具:Run 回傳的 JSON 有 image(PNG 的 base64)時,另外附成 MCP 的 image 內容,讓 AI 看得到圖
	Image bool `json:"-"`
}

var ScriptFormat = scriptFormatBase + "\n" + sceneryNote

const scriptFormatBase = `腳本格式(JSON,和 web/src/live/ 的即時教學畫面相同,規格見 web/src/live/README.md):
{"title": "標題", "cast": {"<演員代號>": {"actor": "<演員名稱>", "props": {...}, "place": {"x":0,"y":0,"w":1920,"h":1080}, "hidden": true}}, "steps": [ 一步一個動作 ]}
- 舞台是 1920×1080;cast 至少一位演員。常用演員:browser(瀏覽器)、claude-desktop、chat(手機聊天)、person(人物)、notes(便條)、editor(程式編輯器)、finder,兒童課有 kid-web、kid-tree、lt8-kid-page 等。
- 演員要拆開,不要把所有東西都塞進同一位演員(尤其是 svg):一位演員 = 舞台上一個獨立的東西。拆分準則:
  1. 種類不同就用不同演員:網頁用 browser、程式碼用 editor、人物用 person、便條用 notes、聊天用 chat;能用專用演員就不要用 svg 去畫。
  2. 要各自出場/退場、各自擺位置或疊層級的,各用一位(place 決定位置,cast 排在後面的在上層),例如背景、主角、標題、特效層分開。
  3. 會重複出現或在不同段落換場的東西,各自一位,用 show/hide 控制。
  4. 同一位 svg 演員只放「同一幅圖」的形狀(圖形、箭頭、標籤);不同層或不同用途的圖,另開 svg 演員,動作用 on 指定是誰。
  5. 判斷:如果某個元素之後要單獨移動、隱藏或截圖(live_screenshot 的 actor:<代號>),就該是獨立演員。
- 舞台的動作:{"show": "<代號>"} 出場、{"hide": "<代號>"} 退場、{"card": "章節卡文字"}、{"callout": "<代號>:<目標>", "text": "說明"}、{"wait": 毫秒}、{"move": ...}。
- 演員的動作:用演員會的動作名稱當 key,例如 browser 的 {"site": "...", "on": "<代號>"};只有一位演員會這個動作時可以省略 on;拆成多位演員時一律寫 on,不要為了省 on 而把東西併進同一位演員。
- 任何一步都可以加 "narration"(旁白字幕)、"chapter"(章節名稱)、"ms"(這一步的長度)。
寫入前會用腳本檢查器(scriptcheck)擋下這次新增的 error(靜態可檢查的:演員不認得、動作寫錯等,錯誤訊息逐條列出);靜態檢查看不到的(狀態對不上、site 素材是否存在)要等頁面載入才知道:改完用 live_wait_report 看結果,錯了照訊息修。`

const EditorFlow = `使用流程:
延遲載入:工具清單一開始只有入口工具。先 live_list_projects(或 live_create_project / live_load_draft_script);編輯工具(腳本、步驟、場景、章節、局部讀寫、素材、截圖、播放控制、風格選擇、場景組 scenery_* 等)會在那之後才出現在工具清單。
0. 沒有「目前專案」:所有作用在專案內容的工具都要帶 project(專案 id)。先 live_list_projects 取得 id(或 live_create_project / live_load_draft_script 建立新專案,會回新 id,不會切換編輯器畫面)。改的專案若不是使用者在編輯器畫面上顯示的那個,編輯器會跳出授權提示請使用者按「允許」(只有寫入需要,讀取不用;允許後在那個頁面期間有效):工具會等使用者回答,最多約 60 秒;被拒絕或逾時回 not_authorized,請使用者同意後再重試。要頁面回報或操作畫面的(live_wait_report、live_get_timeline、live_screenshot、seek/play/live_pause、live_select_step、live_open_style_picker)必須是編輯器正在顯示的專案,否則回 project_not_displayed,請使用者在編輯器打開該專案。
1. 改腳本(live_set_script、add/update/remove/move/live_duplicate_step、live_set_step_ms、set/live_remove_asset)→ 用 live_wait_report 確認頁面有演出來,錯了照訊息修。
2. 要看畫面:live_screenshot(scope 省略 = 只截 svg 演員;stage = 整個舞台;actor:<代號> = 單一演員,後兩者需要新版影片編輯器頁面)。要看某一刻先 live_seek;live_play、live_pause 控制播放。
3. 要確認節奏:live_get_timeline 看每一步排到哪個時間、多長、誰演,以及旁白與章節;再用 live_set_step_ms 調長度、live_move_step 調順序。
4. 要讓使用者看到你在談哪一步:live_select_step。不確定有哪些演員可用:live_list_actors(核心摘要,完整見 web/src/live/README.md)。
步驟編號一律從 1 算起。`

func Tools() []Tool {
	live := withLazyNotice(withProject(withSkipCheck(append(append(append(append(append(baseTools(), sceneryTools()...), sceneryPreviewTool()), partTools()...), chapterTools()...), draftTools()...))))
	return append(append(live, scenerySetTools()...), docTools()...)
}

func baseTools() []Tool {
	obj := func(props map[string]any, required ...string) map[string]any {
		s := map[string]any{"type": "object", "properties": props}
		if len(required) > 0 {
			s["required"] = required
		}
		return s
	}
	stepNum := map[string]any{"type": "integer", "minimum": 1, "description": "第幾步(從 1 算起)"}
	return []Tool{
		{
			Name:        "live_get_script",
			Description: "(讀不用編輯器開著;要等頁面回報的工具才需要編輯器顯示該專案)讀專案的即時腳本:版本(version)、整份腳本(script),以及研發基地頁面回報的載入結果(report:這一版有沒有演出來、錯在哪)。修改前先讀。\n\n" + ScriptFormat,
			InputSchema: obj(map[string]any{}),
			Run: func(c Client, _ map[string]any) (string, error) {
				return liveCall(c, "GET", "/api/live-script", nil)
			},
		},
		{
			Name:        "live_set_script",
			Description: "整份取代即時腳本(從零開始或大改時用)。影片編輯器的 /member/editor 會立刻照新腳本演出。\n\n" + ScriptFormat,
			InputSchema: obj(map[string]any{"script": map[string]any{"type": "object", "description": "整份腳本:{title, cast, steps}"}}, "script"),
			Run: func(c Client, args map[string]any) (string, error) {
				return liveCall(c, "PUT", "/api/live-script", map[string]any{"script": args["script"]})
			},
		},
		{
			Name:        "live_add_step",
			Description: "在即時腳本插入一步(省略 at 就加在最後)。頁面會立刻多演這一步。",
			InputSchema: obj(map[string]any{
				"step": map[string]any{"type": "object", "description": "一步的內容,例如 {\"show\": \"b\", \"narration\": \"打開瀏覽器\"}"},
				"at":   map[string]any{"type": "integer", "minimum": 0, "description": "插在第幾個位置(0 是最前面;省略就加在最後)"},
			}, "step"),
			Run: func(c Client, args map[string]any) (string, error) {
				body := map[string]any{"step": args["step"]}
				if at, ok := args["at"]; ok {
					body["at"] = at
				}
				return liveCall(c, "POST", "/api/live-script/steps", body)
			},
		},
		{
			Name:        "live_update_step",
			Description: "改即時腳本的某一步:set 裡的欄位會寫進那一步,值寫 null 代表刪掉那個欄位(例如調 ms、改 narration)。",
			InputSchema: obj(map[string]any{
				"n":   stepNum,
				"set": map[string]any{"type": "object", "description": "要改的欄位,例如 {\"ms\": 1500, \"narration\": null}"},
			}, "n", "set"),
			Run: func(c Client, args map[string]any) (string, error) {
				n, err := intArg(args, "n")
				if err != nil {
					return "", err
				}
				return liveCall(c, "PATCH", "/api/live-script/steps/"+strconv.Itoa(n), map[string]any{"set": args["set"]})
			},
		},
		{
			Name:        "live_remove_step",
			Description: "刪掉即時腳本的某一步。",
			InputSchema: obj(map[string]any{"n": stepNum}, "n"),
			Run: func(c Client, args map[string]any) (string, error) {
				n, err := intArg(args, "n")
				if err != nil {
					return "", err
				}
				return liveCall(c, "DELETE", "/api/live-script/steps/"+strconv.Itoa(n), nil)
			},
		},
		{
			Name:        "live_set_asset",
			Description: "新增或取代一個網頁素材(存在 project 指定的專案裡)。素材是 browser 演員的網頁版本:之後在腳本裡用 {\"actor\": \"browser\", \"props\": {\"site\": \"<name>\"}} 或 {\"site\": \"<name>\"} 步驟就會演出這個頁面。html 只寫頁面內容(body 裡面的東西,不要 <html>/<head>/<script>/<style>),樣式放 css。素材不接受 js(會在使用者瀏覽器的同源頁面執行,風險太高):要動態效果用 css 動畫,或改用 svg 演員。寫完用 live_wait_report 確認。",
			InputSchema: obj(map[string]any{
				"name":  map[string]any{"type": "string", "description": "素材名稱:小寫英數與連字號,最長 40 字"},
				"title": map[string]any{"type": "string", "description": "網頁標題(顯示在分頁與網址列旁)"},
				"html":  map[string]any{"type": "string", "description": "頁面內容 HTML(body 內)"},
				"css":   map[string]any{"type": "string", "description": "樣式表"},
			}, "name", "html"),
			Run: func(c Client, args map[string]any) (string, error) {
				name, err := assetName(args)
				if err != nil {
					return "", err
				}
				body := map[string]any{"title": args["title"], "html": args["html"], "css": args["css"]}
				for k, v := range body {
					if v == nil {
						body[k] = ""
					}
				}
				return liveCall(c, "PUT", "/api/live-script/assets/"+url.PathEscape(name), body)
			},
		},
		{
			Name:        "live_remove_asset",
			Description: "刪掉一個網頁素材。",
			InputSchema: obj(map[string]any{"name": map[string]any{"type": "string"}}, "name"),
			Run: func(c Client, args map[string]any) (string, error) {
				name, err := assetName(args)
				if err != nil {
					return "", err
				}
				return liveCall(c, "DELETE", "/api/live-script/assets/"+url.PathEscape(name), nil)
			},
		},
		{
			Name:        "live_get_project",
			Description: "讀專案檔(製作設定:風格、對象、品牌、備註;不是腳本內容,不受 live_set_script 影響,頁面沒開也能讀)。開始作畫、寫旁白前先讀;使用者在風格選擇畫面挑的風格也會存在 style。回傳 {version, project}。欄位(皆選填,未知欄位會被拒絕):\n- style:{id(1~40 字,英數與 _ -), name(≤60 字), guide(≤2000 字,作畫與旁白要遵守的風格說明), palette(≤8 個色碼,#rgb 或 #rrggbb)}\n- audience:{level: beginner|intermediate|advanced, age: kids|teen|adult|senior, locale(≤20 字)}\n- brand:{logoAsset(素材名稱 ≤64 字或 null), watermark, intro, outro(布林)}\n- notes:給自己或團隊的備註(≤4000 字)\n- schema:固定 1\n整份上限 64KB;隨專案存進資料庫,重啟不會消失。",
			InputSchema: obj(map[string]any{}),
			Run: func(c Client, _ map[string]any) (string, error) {
				return liveCall(c, "GET", "/api/live-project", nil)
			},
		},
		{
			Name:        "live_set_project",
			Description: "改專案檔(製作設定,格式見 live_get_project)。預設 set 是頂層欄位淺合併:有寫的欄位整個取代(style 等內層物件不深合併),值寫 null 代表刪掉那個欄位;replace=true 時 set 當整份專案檔取代。例:{\"set\": {\"audience\": {\"level\": \"beginner\", \"age\": \"kids\"}, \"notes\": null}}。成功回新版本與目前內容 {version, project}。",
			InputSchema: obj(map[string]any{
				"set":     map[string]any{"type": "object", "description": "要改的頂層欄位(style、audience、brand、notes、schema);值 null = 刪除該欄位"},
				"replace": map[string]any{"type": "boolean", "description": "true = set 當整份專案檔取代(沒寫的欄位都清掉);預設 false = 淺合併"},
			}, "set"),
			Run: func(c Client, args map[string]any) (string, error) {
				if replace, _ := args["replace"].(bool); replace {
					return liveCall(c, "PUT", "/api/live-project", map[string]any{"project": args["set"]})
				}
				return liveCall(c, "PATCH", "/api/live-project", map[string]any{"set": args["set"]})
			},
		},
		{
			Name:        "live_list_projects",
			Description: "列出所有「專案」。專案就是一支影片:每個專案有自己的腳本、素材、專案設定檔(風格等)。沒有「目前專案」:其他作用在專案內容的工具(live_get_script、live_set_script、live_get_project…)都要帶 project(專案 id),id 從這裡取得;專案庫可以是空的。回傳 {items:[{id, name, steps(步驟數), version, styleName(風格名稱,沒選是空字串), createdAt, updatedAt}]}(依建立順序)。",
			InputSchema: obj(map[string]any{}),
			Run: func(c Client, _ map[string]any) (string, error) {
				return liveCall(c, "GET", "/api/live-projects", nil)
			},
		},
		{
			Name:        "live_create_project",
			Description: "建立新專案(一支新影片),不會切換編輯器畫面(新專案只出現在專案清單,使用者要自己在編輯器選它)。新專案是空白腳本。name 省略 = 「未命名影片」,同名會自動加 2、3 後綴;inherit_from 填另一個專案的 id = 沿用它的專案設定檔的風格、對象、品牌(不含備註與腳本)。最多 20 個專案。成功回 {id(新專案 id,之後的工具用它當 project), items(專案清單)};你建立的專案可直接寫入,不需要授權。要使用者挑風格:請他在編輯器打開該專案後用 live_open_style_picker。",
			InputSchema: obj(map[string]any{
				"name":         map[string]any{"type": "string", "maxLength": 60, "description": "專案名稱(≤60 字,省略 = 未命名影片)"},
				"inherit_from": map[string]any{"type": "string", "description": "選填:沿用這個專案(id)的風格、對象、品牌"},
			}),
			Run: func(c Client, args map[string]any) (string, error) {
				body := map[string]any{}
				if v, ok := args["name"].(string); ok && strings.TrimSpace(v) != "" {
					body["name"] = v
				}
				out, err := liveCall(c, "POST", "/api/live-projects", body)
				if err != nil {
					return "", err
				}
				src, _ := args["inherit_from"].(string)
				if src = strings.TrimSpace(src); src != "" {
					var created struct {
						ID string `json:"id"`
					}
					if json.Unmarshal([]byte(out), &created) != nil || created.ID == "" {
						return "", fmt.Errorf("專案已建立,但回應沒有 id,無法沿用設定:%s", out)
					}
					var cur struct {
						Project map[string]any `json:"project"`
					}
					if err := c.Do("GET", "/api/live-project?project="+url.QueryEscape(src), nil, &cur); err != nil {
						return "", fmt.Errorf("專案 %s 已建立,但讀不到要沿用的專案 %s:%w", created.ID, src, err)
					}
					set := map[string]any{}
					for _, k := range []string{"style", "audience", "brand"} {
						if v, ok := cur.Project[k]; ok {
							set[k] = v
						}
					}
					if len(set) > 0 {
						if err := c.Do("PATCH", "/api/live-project?project="+url.QueryEscape(created.ID), map[string]any{"set": set}, nil); err != nil {
							return "", fmt.Errorf("專案 %s 已建立,但沿用設定失敗:%w", created.ID, err)
						}
					}
				}
				return out, nil
			},
		},
		{
			Name:        "live_rename_project",
			Description: "替專案改名。id 是要改的專案 id(用 live_list_projects 取得),new_name 是新名稱(≤60 字,同名自動加 2、3 後綴)。不是編輯器畫面上顯示的專案時,編輯器會請使用者授權。成功回 {items}。",
			InputSchema: obj(map[string]any{
				"id":       map[string]any{"type": "string", "description": "專案 id"},
				"new_name": map[string]any{"type": "string", "maxLength": 60, "description": "新名稱"},
			}, "id", "new_name"),
			Run: func(c Client, args map[string]any) (string, error) {
				newName, _ := args["new_name"].(string)
				if strings.TrimSpace(newName) == "" {
					return "", fmt.Errorf("要寫 new_name(新的專案名稱)")
				}
				id, err := projectIDArg(args, "id")
				if err != nil {
					return "", err
				}
				return liveCall(c, "PATCH", "/api/live-projects/"+url.PathEscape(id), map[string]any{"name": newName})
			},
		},
		{
			Name:        "live_delete_project",
			Description: "刪除一個專案(整支影片的腳本、素材、設定都會消失,刪除後無法復原,務必先問使用者並得到明確同意)。id 是專案 id(用 live_list_projects 取得)。可以刪到沒有專案;刪的不是編輯器畫面上顯示的專案時,編輯器會請使用者授權。成功回 {items}。",
			InputSchema: obj(map[string]any{
				"id": map[string]any{"type": "string", "description": "專案 id"},
			}, "id"),
			Run: func(c Client, args map[string]any) (string, error) {
				id, err := projectIDArg(args, "id")
				if err != nil {
					return "", err
				}
				return liveCall(c, "DELETE", "/api/live-projects/"+url.PathEscape(id), nil)
			},
		},
		{
			Name:        "live_screenshot",
			Description: "看專案的即時腳本的畫面:編輯器頁面(要正在顯示該專案)在指定的影片時間截一張圖給你看,用來檢查畫得對不對、比例和位置好不好,再決定怎麼改。at_ms 是影片時間(毫秒,省略就是目前播放的位置;可以先用 live_get_script 看總長度,或載入回報的 duration)。scope 是截圖範圍:省略或 \"svg\" = 只截 svg 演員的畫面(舊行為,其他演員不會出現在圖裡);\"stage\" = 整個預覽舞台(含 browser 等 HTML 演員、桌面、AI 面板,凡是在舞台裡的都在圖裡,不含播放器控制列);\"actor:<代號>\" = 只截 cast 裡那位演員的容器(例如 actor:b;該時間點未登場或已退場會回錯誤)。長邊最大 1280。stage 與 actor 是瀏覽器把畫面轉成圖,網頁字型退回系統字型、跨來源 iframe 畫成灰底、video 與捲動位置不保留;需要新版影片編輯器頁面,舊的 /base/live-script 頁會回錯誤。",
			InputSchema: obj(map[string]any{
				"at_ms": map[string]any{"type": "number", "description": "影片時間(毫秒),省略就是目前位置"},
				"scope": map[string]any{"type": "string", "description": "截圖範圍:svg(預設)、stage(整個舞台)、actor:<代號>(只截那位演員,代號為英數、底線、連字號)", "pattern": "^(svg|stage|actor:[A-Za-z0-9_-]{1,40})$"},
			}),
			Image: true,
			Run: func(c Client, args map[string]any) (string, error) {
				body := map[string]any{}
				if v, ok := args["at_ms"].(float64); ok {
					body["at"] = v
				}
				if v, ok := args["scope"].(string); ok && v != "" {
					body["scope"] = v
				}
				return liveCall(c, "POST", "/api/live-script/capture", body)
			},
		},
		{
			Name:        "live_get_timeline",
			Description: "讀即時腳本的時間表(編輯器要正在顯示該專案才會回報):總長 duration_ms、每一步排到哪個時間(start_ms 開始、dur_ms 長度)、誰演(actor)、動作種類(kind)、標籤(label),以及旁白(narrations)與章節(chapters)。步驟編號從 1 算起,和 live_update_step 一致。用來確認節奏:哪一步太長、旁白有沒有對上。剛改完腳本時頁面還沒回報新版,會自動等最多約 8 秒,等不到就回錯誤。",
			InputSchema: obj(map[string]any{}),
			Run:         getLiveTimeline,
		},
		{
			Name:        "live_seek",
			Description: "請編輯器頁面把播放位置跳到指定的影片時間(毫秒)。跳完可接 live_screenshot 看那一刻的畫面。",
			InputSchema: obj(map[string]any{"at_ms": map[string]any{"type": "number", "minimum": 0, "description": "影片時間(毫秒)"}}, "at_ms"),
			Run: func(c Client, args map[string]any) (string, error) {
				at, ok := args["at_ms"].(float64)
				if !ok {
					return "", fmt.Errorf("at_ms 要是數字(毫秒)")
				}
				return liveControl(c, map[string]any{"op": "seek", "at": at})
			},
		},
		{
			Name:        "live_play",
			Description: "請編輯器頁面開始播放。",
			InputSchema: obj(map[string]any{}),
			Run: func(c Client, _ map[string]any) (string, error) {
				return liveControl(c, map[string]any{"op": "play"})
			},
		},
		{
			Name:        "live_pause",
			Description: "請編輯器頁面暫停播放。",
			InputSchema: obj(map[string]any{}),
			Run: func(c Client, _ map[string]any) (string, error) {
				return liveControl(c, map[string]any{"op": "pause"})
			},
		},
		{
			Name:        "live_select_step",
			Description: "請編輯器頁面選取某一步(時間軸與屬性面板會跳到那一步,方便使用者看到你在談哪一步)。步驟從 1 算起;腳本還沒有任何步驟時無法選取。",
			InputSchema: obj(map[string]any{"step": stepNum}, "step"),
			Run: func(c Client, args map[string]any) (string, error) {
				n, err := intArg(args, "step")
				if err != nil {
					return "", err
				}
				if n < 1 {
					return "", fmt.Errorf("step 從 1 算起")
				}
				out, err := liveControl(c, map[string]any{"op": "select", "step": n - 1}) // 頁面用 0 起算
				if err != nil {
					return "", selectStepError(err, n)
				}
				return out, nil
			},
		},
		{
			Name:        "live_open_style_picker",
			Description: "請編輯器頁面開啟「風格選擇」畫面,讓使用者挑美術風格(不需要腳本有步驟)。內建風格代碼:pixel(像素風)、geometric(幾何扁平)、doodle(手繪塗鴉)、watercolor(水彩繪本)、papercut(剪紙拼貼)、crayon(蠟筆童趣)、isometric(等角立體)、chalkboard(黑板粉筆)、blueprint(藍圖線稿)、risograph(復古印刷)、lowpoly(低多邊形 3D 幾何)。ids 省略就顯示全部風格。開啟後用 live_get_style_choice 等使用者選擇。",
			InputSchema: obj(map[string]any{
				"ids": map[string]any{"type": "array", "items": map[string]any{"type": "string"}, "maxItems": 20, "description": "只顯示這些風格代碼,例如 [\"pixel\",\"geometric\"];省略 = 顯示全部風格"},
			}),
			Run: func(c Client, args map[string]any) (string, error) {
				body := map[string]any{"op": "styles"}
				if raw, ok := args["ids"].([]any); ok && len(raw) > 0 {
					ids := make([]string, 0, len(raw))
					for _, v := range raw {
						s, ok := v.(string)
						if !ok {
							return "", fmt.Errorf("ids 要是字串陣列")
						}
						ids = append(ids, s)
					}
					body["ids"] = ids
				}
				if err := c.Do("POST", "/api/live-script/control", body, nil); err != nil {
					return "", err
				}
				return "已請編輯器頁面開啟風格選擇畫面。接著用 live_get_style_choice 等使用者選擇。", nil
			},
		},
		{
			Name:        "live_get_style_choice",
			Description: "讀使用者在風格選擇畫面(live_open_style_picker 開啟)挑的美術風格:回傳風格代碼 id、名稱、風格指引 guide(之後畫圖、寫腳本要照這份指引)。使用者還沒選時會等最多 wait_seconds 秒,逾時回「使用者還沒選擇」。",
			InputSchema: obj(map[string]any{
				"wait_seconds": map[string]any{"type": "integer", "minimum": 0, "maximum": 60, "description": "最多等幾秒(預設 30,上限 60)"},
			}),
			Run: getStyleChoice,
		},
		{
			Name:        "live_move_step",
			Description: "把即時腳本的第 from 步移到第 to 步的位置(都從 1 算起;移完它就是第 to 步,其他步驟順延)。例如 from=5、to=2 是把第 5 步提到第 2 步。",
			InputSchema: obj(map[string]any{
				"from": map[string]any{"type": "integer", "minimum": 1, "description": "要移動的步驟(從 1 算起)"},
				"to":   map[string]any{"type": "integer", "minimum": 1, "description": "移到第幾步的位置(從 1 算起)"},
			}, "from", "to"),
			Run: func(c Client, args map[string]any) (string, error) {
				from, err := intArg(args, "from")
				if err != nil {
					return "", err
				}
				to, err := intArg(args, "to")
				if err != nil {
					return "", err
				}
				return liveCall(c, "POST", "/api/live-script/steps/"+strconv.Itoa(from)+"/move", map[string]any{"to": to})
			},
		},
		{
			Name:        "live_duplicate_step",
			Description: "複製即時腳本的某一步(步驟從 1 算起),副本放在原步驟的後面。",
			InputSchema: obj(map[string]any{"step": stepNum}, "step"),
			Run: func(c Client, args map[string]any) (string, error) {
				n, err := intArg(args, "step")
				if err != nil {
					return "", err
				}
				return liveCall(c, "POST", "/api/live-script/steps/"+strconv.Itoa(n)+"/duplicate", nil)
			},
		},
		{
			Name:        "live_set_step_ms",
			Description: "設定某一步的長度(ms 欄位,毫秒,100–600000)。步驟從 1 算起。要調整節奏時用,改完可用 live_get_timeline 看新的時間表。",
			InputSchema: obj(map[string]any{
				"step": stepNum,
				"ms":   map[string]any{"type": "integer", "minimum": 100, "maximum": 600000, "description": "這一步的長度(毫秒)"},
			}, "step", "ms"),
			Run: func(c Client, args map[string]any) (string, error) {
				n, err := intArg(args, "step")
				if err != nil {
					return "", err
				}
				ms, err := intArg(args, "ms")
				if err != nil {
					return "", err
				}
				if ms < 100 || ms > 600000 {
					return "", fmt.Errorf("ms 要在 100 到 600000 之間(毫秒)")
				}
				return liveCall(c, "PATCH", "/api/live-script/steps/"+strconv.Itoa(n), map[string]any{"set": map[string]any{"ms": ms}})
			},
		},
		{
			Name:        "live_list_scenes",
			Description: "列出即時腳本裡所有場景的大綱(依互動點分組):互動點 id、第幾步、每個場景的 id、title、from/to、demo 項目數、有沒有寫 initial,以及 storage(場景存放位置:top = 腳本頂層 scenes[](通用場景)、step = 舊格式,寫在互動點步驟底下)。場景 id 全腳本唯一。要局部讀寫某個場景前先用這個找 id。",
			InputSchema: obj(map[string]any{}),
			Run: func(c Client, args map[string]any) (string, error) {
				return liveCall(c, "GET", "/api/live-script/scenes", nil)
			},
		},
		{
			Name:        "live_get_scene",
			Description: "只讀一個場景:場景設定(id、title、from、to、interact、initial…)、這個場景範圍內的 demo 項目、storage(top 頂層場景 / step 互動點底下)、所屬互動點(checkpoint、step),以及內容雜湊 hash(回寫時帶上,場景被別人改過就會被拒絕)。場景 id 全腳本唯一,只寫 scene 就能找到;checkpoint(互動點的 id 或第幾步)選填,舊呼叫照樣可用。",
			InputSchema: obj(map[string]any{
				"scene":      map[string]any{"type": "string", "description": "場景 id(全腳本唯一)"},
				"checkpoint": map[string]any{"type": "string", "description": "選填:互動點的 id,或第幾步(從 1 算起);場景 id 找得到就以場景 id 為準"},
			}, "scene"),
			Run: func(c Client, args map[string]any) (string, error) {
				cp, sc, err := sceneArgs(args)
				if err != nil {
					return "", err
				}
				return liveCall(c, "GET", scenePath(cp, sc), nil)
			},
		},
		{
			Name:        "live_set_scene",
			Description: "只改一個場景,不用整份上傳(頂層場景與舊格式互動點底下的場景都能改,各自就地改)。demo:這個場景的 demo 項目(整段取代,至少一項、每項要有不重複的 id,頂層場景的 demo id 全腳本不可重複;場景的 from/to 會自動改成第一項和最後一項);set:要改的場景設定欄位(title、interact、initial、entry、trigger…,值寫 null 刪欄位;id/from/to 不能改)。章節格式的 blocking(場景走位:{base 主畫面, front 在前, in 上場, off 不在場, state {演員:動作}},只寫變更、沒寫沿用上一場景;場景中途要移動,在 content 的 lines 裡插一行 {\"blocking\":{…}})。常用欄位 title、interact、initial、entry、trigger、blocking 也可以直接放頂層,視為 set 的簡寫(頂層與 set 寫同一欄位時以 set 為準);其他欄位一律放進 set:{...},頂層出現不認得的參數會回錯誤。hash:讀取時給的雜湊,有帶才檢查(只比對這個場景與它的 demo 範圍,改別的場景不會讓它衝突)。只寫 scene 就能定位,checkpoint 選填。範例:只改標題 {\"scene\":\"v010\",\"set\":{\"title\":\"新標題\"}};整段換 demo {\"scene\":\"v010\",\"demo\":[{\"id\":\"v010-1\",\"segment\":\"s1\"},{\"id\":\"v010-2\"}]}。回傳改完的場景,外加 changed:改了哪些場景欄位(scene_fields)、demo 項目數 前→後(demo_count)、narration/say/ms 有變的項目 id(demo_text_items)。寫錯的動作要等頁面載入才會回報,用 live_wait_report 看。",
			InputSchema: obj(map[string]any{
				"scene":      map[string]any{"type": "string", "description": "場景 id(全腳本唯一)"},
				"checkpoint": map[string]any{"type": "string", "description": "選填:互動點的 id,或第幾步(從 1 算起)"},
				"demo":       map[string]any{"type": "array", "description": "這個場景的 demo 項目(整段取代)"},
				"set":        map[string]any{"type": "object", "description": "要改的場景設定欄位,值 null 代表刪掉;title 等欄位放這裡(常用欄位放頂層也行,以這裡為準)"},
				"hash":       map[string]any{"type": "string", "description": "live_get_scene 回傳的 hash"},
				"title":      map[string]any{"description": "set.title 的簡寫"},
				"interact":   map[string]any{"description": "set.interact 的簡寫"},
				"initial":    map[string]any{"description": "set.initial 的簡寫"},
				"entry":      map[string]any{"description": "set.entry 的簡寫"},
				"blocking":   map[string]any{"description": "set.blocking 的簡寫(場景走位)"},
				"trigger":    map[string]any{"description": "set.trigger 的簡寫"},
			}, "scene"),
			Run: func(c Client, args map[string]any) (string, error) {
				cp, sc, err := sceneArgs(args)
				if err != nil {
					return "", err
				}
				set := map[string]any{}
				for k, v := range args {
					switch k {
					case "scene", "checkpoint", "demo", "set", "hash":
					case "title", "interact", "initial", "entry", "trigger", "blocking", "id", "from", "to":
						set[k] = v // 簡寫;id/from/to 交給後端回「不能改」
					default:
						return "", fmt.Errorf("live_set_scene 不認得參數「%s」。認得的參數:scene、checkpoint、demo、set、hash;場景設定欄位請放進 set:{...}(例:{\"scene\":\"v010\",\"set\":{\"%s\":…}}),常用的 title、interact、initial、entry、trigger 可放頂層", k, k)
					}
				}
				if v, ok := args["set"]; ok {
					m, isMap := v.(map[string]any)
					if !isMap {
						return "", fmt.Errorf("set 要是物件,例:{\"scene\":\"v010\",\"set\":{\"title\":\"…\"}}")
					}
					for k, x := range m {
						set[k] = x // set 優先
					}
				}
				body := map[string]any{}
				if v, ok := args["demo"]; ok {
					body["demo"] = v
				}
				if _, ok := args["set"]; ok || len(set) > 0 {
					body["scene"] = set
				}
				if v, ok := args["hash"]; ok {
					body["hash"] = v
				}
				return liveCall(c, "PUT", scenePath(cp, sc), body)
			},
		},
		{
			Name:        "live_add_scene",
			Description: "新增一個場景。預設(不寫 checkpoint)新增為頂層場景(寫進腳本最上層 scenes[]),要指定範圍:from+to(已存在的 demo 項目 id,要在同一個步驟)或 demo(新的 demo 項目陣列,每項要有全腳本不重複的 id;放進 checkpoint 指定的互動點、after 場景所在的互動點,都沒寫就放最後一個有 demo 的步驟)。舊用法保留:只寫 checkpoint(互動點 id 或第幾步;沒有 from/to/demo、也不寫 storage),就在那個互動點底下建一個空場景(一個只有 id 的 demo 項目 + 一筆場景設定,initial 為 [])。checkpoint 搭配 demo(或 from/to)時仍是頂層場景,demo 項目放在那個互動點。after 寫某個場景 id 接在它後面(頂層場景只能接在頂層場景後),不寫放最後。場景 id 全腳本唯一。新增後可用 live_set_scene 填內容。章節格式(chapters)的腳本:content 每項 {id,ms,segment,lines},lines 是台詞清單(見 live_set_demo);寫 id,位置用 chapter(章節 id,單獨寫 = 章末)、after、before 或 index,內容寫 content(或 demo,不寫放一個兩秒空項目),可帶 initial、entry、trigger;不寫 from/to/storage/checkpoint。",
			InputSchema: obj(map[string]any{
				"id":         map[string]any{"type": "string", "description": "新場景的 id(全腳本唯一)"},
				"title":      map[string]any{"type": "string", "description": "章節名稱(選填)"},
				"interact":   map[string]any{"type": "boolean", "description": "是否為互動區間(選填)"},
				"from":       map[string]any{"type": "string", "description": "頂層場景的起點:已存在的 demo 項目 id(與 to 一起寫)"},
				"to":         map[string]any{"type": "string", "description": "頂層場景的終點:已存在的 demo 項目 id(與 from 在同一步驟)"},
				"demo":       map[string]any{"type": "array", "description": "頂層場景的新 demo 項目(與 from/to 擇一)"},
				"checkpoint": map[string]any{"type": "string", "description": "選填:互動點的 id 或第幾步。只寫 checkpoint = 在這個互動點底下建空場景(舊用法);搭配 demo 時 = 頂層場景的新 demo 項目放在這個互動點"},
				"storage":    map[string]any{"type": "string", "enum": []string{"top", "step"}, "description": "選填:top = 頂層場景(預設)、step = 掛在互動點底下(只寫 checkpoint 時的預設)"},
				"after":      map[string]any{"type": "string", "description": "接在哪個場景後面(選填,不寫放最後)"},
				"chapter":    map[string]any{"type": "string", "description": "章節格式:放進哪一章(id)"},
				"before":     map[string]any{"type": "string", "description": "章節格式:放在哪個場景前面"},
				"index":      map[string]any{"type": "integer", "minimum": 0, "description": "章節格式:第幾個位置(從 0 算起)"},
				"content":    map[string]any{"type": "array", "description": "章節格式:場景內容項目"},
				"initial":    map[string]any{"type": "array", "description": "章節格式:場景開場動作"},
				"entry":      map[string]any{"type": "object", "description": "章節格式:進場設定 {flow, target}"},
				"trigger":    map[string]any{"type": "string", "description": "章節格式:觸發目標"},
				"blocking":   map[string]any{"type": "object", "description": "章節格式:場景走位 {base 主畫面, front 在前, in 上場, off 不在場, state {演員:動作}};只寫變更,沒寫沿用上一場景"},
			}, "id"),
			Run: func(c Client, args map[string]any) (string, error) {
				cp, _ := args["checkpoint"].(string)
				_, hasDemo := args["demo"]
				from, _ := args["from"].(string)
				to, _ := args["to"].(string)
				storage, _ := args["storage"].(string)
				if storage == "step" && cp == "" {
					return "", fmt.Errorf("storage=step(掛在互動點底下)要寫 checkpoint(互動點的 id 或第幾步)")
				}
				chaptered := false
				for _, k := range []string{"chapter", "content", "before", "index", "after"} {
					if _, ok := args[k]; ok {
						chaptered = true
					}
				}
				if cp == "" && !hasDemo && (from == "" || to == "") && !(chaptered && from == "" && to == "") {
					return "", fmt.Errorf("頂層場景要寫 from 和 to(已存在的 demo 項目 id)或 demo(新項目);要掛在互動點底下請寫 checkpoint(互動點的 id 或第幾步)")
				}
				body := map[string]any{"id": args["id"]}
				for _, k := range []string{"title", "interact", "after", "from", "to", "demo", "storage", "checkpoint", "chapter", "before", "index", "content", "initial", "entry", "trigger", "blocking"} {
					if v, ok := args[k]; ok {
						body[k] = v
					}
				}
				return liveCall(c, "POST", "/api/live-script/scenes", body)
			},
		},
		{
			Name:        "live_remove_scene",
			Description: "刪除一個場景。預設只刪場景定義(頂層 scenes[] 或互動點底下的 scenes[],各自就地刪),demo 項目保留;demo:true 才連這個場景範圍(from..to)內的 demo 項目一起刪(別的場景範圍也用到的項目會保留,刪完同一步驟的 demo 不能變空,否則回錯誤)。hash:讀取時給的雜湊,有帶才檢查,場景被改過就拒絕。回傳新版本、場景大綱(checkpoints)、removed:{scene, demoRemoved:[被刪的 demo 項目 id]},以及 references:刪除後腳本裡仍引用這個場景 id 的位置([{path, key}],例如 asksOn、aiSend、scene、goto 欄位)——預設不會自動修改,要自己清掉或改指向。cleanup:true 時刪完同一次寫入內自動清「孤兒提問」:提問 id 等於被刪場景 id,或被刪 demo 項目 aiSend 過、且刪除後整份腳本別處已沒有 aiSend 指向它——刪掉它在 cast.*.props.asks 的定義,並從所有 asksOn 移除該 id;被刪場景 id 出現在 asksOn 也一併移除;回傳多 cleaned:{asks:[已刪的提問 id], asksOn:[被移除的位置 path]},references 只列清完後仍殘留的引用。不會動其他提問,也不會改任何旁白,前後銜接的旁白要自己用 live_set_scene 改。找不到場景回 404。",
			InputSchema: obj(map[string]any{
				"scene":      map[string]any{"type": "string", "description": "場景 id"},
				"checkpoint": map[string]any{"type": "string", "description": "選填:互動點的 id 或第幾步(舊格式同 id 場景出現在多處時用來指定)"},
				"hash":       map[string]any{"type": "string", "description": "選填:live_get_scene 回傳的 hash"},
				"demo":       map[string]any{"type": "boolean", "description": "選填:true = 連範圍內的 demo 項目一起刪;預設 false 只刪場景定義"},
				"cleanup":    map[string]any{"type": "boolean", "description": "選填:true = 自動清孤兒提問定義(cast.*.props.asks)與 asksOn 殘留;不改旁白;預設 false 完全不動"},
			}, "scene"),
			Run: func(c Client, args map[string]any) (string, error) {
				cp, sc, err := sceneArgs(args)
				if err != nil {
					return "", err
				}
				q := url.Values{}
				if v, ok := args["hash"].(string); ok && v != "" {
					q.Set("hash", v)
				}
				if v, ok := args["demo"]; ok {
					b, isBool := v.(bool)
					if !isBool {
						return "", fmt.Errorf("demo 要是 true 或 false")
					}
					q.Set("demo", strconv.FormatBool(b))
				}
				if v, ok := args["cleanup"]; ok {
					b, isBool := v.(bool)
					if !isBool {
						return "", fmt.Errorf("cleanup 要是 true 或 false")
					}
					q.Set("cleanup", strconv.FormatBool(b))
				}
				path := scenePath(cp, sc)
				if len(q) > 0 {
					path += "?" + q.Encode()
				}
				return liveCall(c, "DELETE", path, nil)
			},
		},
		{
			Name:        "live_list_actors",
			Description: "列出常用演員(cast 裡 actor 欄位可填的名稱)的用途與動作一覽。挑演員時優先用專用演員(browser、editor、person、notes、chat…),svg 只畫同一幅圖的形狀,不同層或不同用途的內容拆成不同演員。這是內嵌的核心演員摘要,不是完整清單:完整的演員與動作規格見 repo 的 web/src/live/README.md 與各 web/src/live/actors/<演員>/actor.ts 開頭的註解。",
			InputSchema: obj(map[string]any{}),
			Run: func(Client, map[string]any) (string, error) {
				out, _ := json.Marshal(map[string]any{"actors": coreActors, "note": "核心演員摘要;完整清單見 web/src/live/README.md 與 web/src/live/actors/*/actor.ts"})
				return string(out), nil
			},
		},
		{
			Name:        "live_wait_report",
			Description: "等影片編輯器的 /member/editor 回報某一版的載入結果(成功時有長度 duration,失敗時有 error 指出第幾步錯在哪)。改完腳本後用它確認有沒有演出來;編輯器要正在顯示該專案。",
			InputSchema: obj(map[string]any{
				"version":    map[string]any{"type": "integer", "description": "要等的版本(省略就等目前的版本)"},
				"timeout_ms": map[string]any{"type": "integer", "description": "最多等幾毫秒(預設 8000,上限 60000)"},
			}),
			Run: waitLiveReport,
		},
	}
}

type liveSnap struct {
	Version int            `json:"version"`
	Script  map[string]any `json:"script"`
	Report  *struct {
		Version  int     `json:"version"`
		Error    string  `json:"error"`
		Duration float64 `json:"duration"`
	} `json:"report"`
}

func liveCall(c Client, method, path string, body any) (string, error) {
	var snap json.RawMessage
	if err := c.Do(method, path, body, &snap); err != nil {
		return "", explainError(err, "")
	}
	return string(snap), nil
}

func waitLiveReport(c Client, args map[string]any) (string, error) {
	timeout := 8000
	if v, err := intArg(args, "timeout_ms"); err == nil {
		timeout = min(max(v, 0), 60000)
	}
	want := -1
	if v, err := intArg(args, "version"); err == nil {
		want = v
	}
	deadline := time.Now().Add(time.Duration(timeout) * time.Millisecond)
	for {
		var s liveSnap
		if err := c.Do("GET", "/api/live-script", nil, &s); err != nil {
			return "", err
		}
		v := want
		if v < 0 {
			v = s.Version
		}
		if s.Report != nil && s.Report.Version >= v {
			out, _ := json.Marshal(map[string]any{"version": s.Report.Version, "ok": s.Report.Error == "", "error": s.Report.Error, "duration": s.Report.Duration})
			return string(out), nil
		}
		if time.Now().After(deadline) {
			return "", fmt.Errorf("等了 %d 毫秒還沒有第 %d 版的回報:影片編輯器的 /member/editor 要用同一個帳號開著、切在那一頁才會回報", timeout, v)
		}
		time.Sleep(300 * time.Millisecond)
	}
}

// getStyleChoice 讀使用者挑的風格(GET /api/live-script/style-choice?wait=秒);伺服器會等到有選擇或逾時。
func getStyleChoice(c Client, args map[string]any) (string, error) {
	wait := 30
	if v, err := intArg(args, "wait_seconds"); err == nil {
		wait = min(max(v, 0), 60)
	}
	// client 的 HTTP 逾時是 60 秒,比伺服器端最長的等待還短時,這次呼叫改用較長的逾時
	cc := c.WithTimeout(time.Duration(wait+15) * time.Second)
	var res struct {
		Choice *struct {
			ID    string `json:"id"`
			Name  string `json:"name"`
			Guide string `json:"guide"`
		} `json:"choice"`
	}
	if err := cc.Do("GET", "/api/live-script/style-choice?wait="+strconv.Itoa(wait), nil, &res); err != nil {
		return "", err
	}
	if res.Choice == nil {
		return "使用者還沒選擇", nil
	}
	return fmt.Sprintf("使用者選了風格:\nid:%s\n名稱:%s\n風格指引(guide):\n%s", res.Choice.ID, res.Choice.Name, res.Choice.Guide), nil
}

// liveControl 請編輯器頁面做播放控制(POST /api/live-script/control),成功回一句確認。
func liveControl(c Client, body map[string]any) (string, error) {
	if err := c.Do("POST", "/api/live-script/control", body, nil); err != nil {
		return "", err
	}
	out, _ := json.Marshal(map[string]any{"ok": true, "sent": body})
	return string(out), nil
}

// TimelineResp 對應 GET /api/live-script/timeline。
type TimelineResp struct {
	Version       int     `json:"version"`
	ReportVersion int     `json:"reportVersion"`
	Stale         bool    `json:"stale"`
	Error         string  `json:"error"`
	Duration      float64 `json:"duration"`
	Timeline      *struct {
		Blocks []struct {
			Index int     `json:"index"`
			Kind  string  `json:"kind"`
			Actor string  `json:"actor"`
			Start float64 `json:"start"`
			Dur   float64 `json:"dur"`
			Label string  `json:"label"`
		} `json:"blocks"`
		Narrations []struct {
			Start float64 `json:"start"`
			Text  string  `json:"text"`
		} `json:"narrations"`
		Chapters []struct {
			At    float64 `json:"at"`
			Label string  `json:"label"`
		} `json:"chapters"`
	} `json:"timeline"`
}

// FormatTimeline 把頁面回報的時間表整理成精簡的 JSON:步驟編號改成 1 起算,時間取整數毫秒。
func FormatTimeline(t TimelineResp) string {
	type step struct {
		Step    int    `json:"step"`
		StartMs int    `json:"start_ms"`
		DurMs   int    `json:"dur_ms"`
		Actor   string `json:"actor,omitempty"`
		Kind    string `json:"kind,omitempty"`
		Label   string `json:"label,omitempty"`
	}
	type narr struct {
		StartMs int    `json:"start_ms"`
		Text    string `json:"text"`
	}
	type chap struct {
		AtMs  int    `json:"at_ms"`
		Label string `json:"label"`
	}
	out := struct {
		Version    int    `json:"version"`
		DurationMs int    `json:"duration_ms"`
		LoadError  string `json:"load_error,omitempty"`
		Steps      []step `json:"steps"`
		Narrations []narr `json:"narrations"`
		Chapters   []chap `json:"chapters"`
	}{Version: t.Version, DurationMs: int(t.Duration + 0.5), LoadError: t.Error, Steps: []step{}, Narrations: []narr{}, Chapters: []chap{}}
	if t.Timeline != nil {
		for _, b := range t.Timeline.Blocks {
			out.Steps = append(out.Steps, step{Step: b.Index + 1, StartMs: int(b.Start + 0.5), DurMs: int(b.Dur + 0.5), Actor: b.Actor, Kind: b.Kind, Label: b.Label})
		}
		for _, n := range t.Timeline.Narrations {
			out.Narrations = append(out.Narrations, narr{StartMs: int(n.Start + 0.5), Text: n.Text})
		}
		for _, ch := range t.Timeline.Chapters {
			out.Chapters = append(out.Chapters, chap{AtMs: int(ch.At + 0.5), Label: ch.Label})
		}
	}
	b, _ := json.Marshal(out)
	return string(b)
}

// TimelineWait 是 live_get_timeline 等頁面回報新版時間表的上限(測試會縮短)。
var TimelineWait = 8 * time.Second

func getLiveTimeline(c Client, _ map[string]any) (string, error) {
	deadline := time.Now().Add(TimelineWait)
	for {
		var t TimelineResp
		if err := c.Do("GET", "/api/live-script/timeline", nil, &t); err != nil {
			return "", err
		}
		if !t.Stale {
			return FormatTimeline(t), nil
		}
		if t.ReportVersion >= t.Version && t.Error != "" {
			// 頁面已回報這一版載入失敗:不會再有時間表,不用空等
			return "", fmt.Errorf("這一版腳本載入失敗(第 %d 版):%s", t.Version, t.Error)
		}
		if time.Now().After(deadline) {
			return "", fmt.Errorf("等了 %d 秒還沒有第 %d 版的時間表(目前最新的回報是第 %d 版):編輯器要用同一個帳號開著、正在顯示這個專案;舊的 /base/live-script 頁不會回報時間表", int(TimelineWait.Seconds()), t.Version, t.ReportVersion)
		}
		time.Sleep(300 * time.Millisecond)
	}
}

// assetName 取素材工具的 name 參數,沒給就在 MCP 端回清楚的錯誤(否則會打到 /assets/ 這種空路徑)。
func assetName(args map[string]any) (string, error) {
	name, _ := args["name"].(string)
	if strings.TrimSpace(name) == "" {
		return "", fmt.Errorf("要寫 name(素材名稱:小寫英數與連字號,最長 40 字)")
	}
	return name, nil
}

var stepRangeRe = regexp.MustCompile(`目前共 (\d+) 步`)

// selectStepError 把頁面端「0 起算」的範圍訊息(例如「step 要在 0 到 -1 之間」)改寫成 1 起算、對 AI 有意義的說法;其他錯誤原樣回。
func selectStepError(err error, n int) error {
	m := stepRangeRe.FindStringSubmatch(err.Error())
	if m == nil || !strings.Contains(err.Error(), "step 要在") {
		return err
	}
	total, _ := strconv.Atoi(m[1])
	if total == 0 {
		return fmt.Errorf("腳本目前沒有任何步驟,沒有可選取的步驟(先用 live_add_step 新增)")
	}
	return fmt.Errorf("沒有第 %d 步:step 要在 1 到 %d 之間(目前共 %d 步,從 1 算起)", n, total, total)
}

// coreActors 是內嵌的核心演員摘要(整理自各 web/src/live/actors/<演員>/actor.ts 開頭的註解);完整清單見 web/src/live/README.md。
var coreActors = []map[string]any{
	{"actor": "svg", "use": "資料驅動的向量畫板:用形狀描述畫面,再移動、旋轉、縮放、變色;可截圖(live_screenshot)",
		"props":  "viewBox [x,y,w,h](預設 [0,0,1600,900])、background、shapes",
		"steps":  []string{`{"draw":[形狀…]} 畫出(同 id 取代)`, `{"tween":{"id":{"tx":900,"rotate":360}},"ms":1200,"ease":"inOutCubic"} 補間`, `{"snap":{"id":{…}}} 立刻改屬性`, `{"undraw":["id"]} 移除`, `{"define":{"範本":[形狀…]}} 定義角色範本,再用 {"type":"use","ref":"範本"} 放置`},
		"shapes": "rect、circle、ellipse、line、polygon、path、text、g、use;通用 fill/stroke/opacity/tx/ty/rotate/scale/parent"},
	{"actor": "browser", "use": "仿瀏覽器視窗,顯示網頁(素材見 live_set_asset),可切手機/平板/桌面寬度、捲動、點擊",
		"props": `site(版本)、width(phone|tablet|desktop)、look("card" 或 "board")、url`,
		"steps": []string{`{"site":"v3"} 換網頁`, `{"width":"phone"} 換寬度`, `{"scroll":"faq"} 捲到區塊`, `{"go":"faq"} 點導覽連結並捲動`, `{"click":"selector"} 點元素`}},
	{"actor": "bobo", "use": "兒童繪本主角「波波」小熊,四個場景(park/home/bath/bed),動作是操作式(狀態對不上載入會報錯)",
		"props": "scene、clothes",
		"steps": []string{`{"go":"park|home|bath|bed"}`, `{"play":"puddle|sand|roll"}`, `{"eat":true}`, `{"say":"台詞","mood":"happy"}`, `{"sleep":true}`, `{"wash":"water|soap|rinse|dry"}`, `{"brush":"top|bottom|inside|chew|rinse"}`, `{"dress":"pajamas|overall"}`}},
	{"actor": "notes", "use": "桌上的便條紙,演出手抄訂單與漏單",
		"props": "label",
		"steps": []string{`{"jot":"客人甲 生日蛋糕 明天"} 寫一張便條`, `{"lose":"客人丙"} 那張便條滑落`}},
	{"actor": "picture-card", "use": "附插圖的圖卡(取代純文字字卡)",
		"steps": []string{`{"picture":"translate|chat|speak|confirm|inspect|next","title":"…","eyebrow":"…","sub":"…"}`}},
	{"actor": "object-3d", "use": "透明背景的 3D 物件,疊在 svg 等演員上(cast 排在後面的在上層,place 兩者都用 full):內建低多邊形形狀或 .glb,用 pose 補間旋轉、位置、縮放、顏色與鏡頭;畫面只由姿態與影片時間決定。live_screenshot 預設只截 svg 演員,3D 不會出現在圖裡",
		"props": "shape(cube|sphere|cone|cylinder|torus|gem,預設 gem)、color(#rrggbb)、flat(預設 true)、spin(度/秒)、model(同站或 GCS shuttle-voice/3d/ 的 .glb)、fov",
		"steps": []string{`{"pose":true,"rotate":[x,y,z],"shift":[x,y],"scale":1.2,"color":"#e07a5f","camera":{"az":30,"el":15,"dist":5},"ease":"out|inOut|linear","ms":1200} 補間到新姿態,沒寫的欄位沿用;位置欄位叫 shift(不能叫 move,會和舞台的 move 動作撞名),x、y 是 -1..1(0 置中,x 往右、y 往上)`}},
	{"actor": "fx", "use": "宣傳片特效層:放在 cast 最後、place 用 full,疊在其他演員上;座標用 1920×1080 舞台 px",
		"steps": []string{`{"logo":"evoleap","sub":"…"}`, `{"stream":"回答","prompt":"問題"}`, `{"diff":"檔名","lines":[[" ","…"],["-","…"],["+","…"]]}`, `{"shimmer":"標題","sub":"副標"}`, `{"circle":{"x":0,"y":0,"w":0,"h":0}}`, `{"arrow":{"from":[x,y],"to":[x,y]},"label":"…"}`, `{"flash":true}`, `{"whip":"left|right"}`, `{"reveal":true}`, `{"clear":true}`}},
}

func intArg(args map[string]any, name string) (int, error) {
	switch v := args[name].(type) {
	case float64:
		return int(v), nil
	case nil:
		return 0, fmt.Errorf("要寫 %s", name)
	}
	return 0, fmt.Errorf("%s 要是整數", name)
}

// sceneArgs 取場景工具共用的 scene(必填)與 checkpoint(選填)參數;回傳順序 checkpoint、scene。
func sceneArgs(args map[string]any) (string, string, error) {
	cp, _ := args["checkpoint"].(string)
	sc, _ := args["scene"].(string)
	if sc == "" {
		return "", "", fmt.Errorf("要寫 scene(場景 id),例:{\"scene\":\"v010\",\"set\":{\"title\":\"…\"}};checkpoint 互動點選填")
	}
	return cp, sc, nil
}

// scenePath 是讀寫單一場景的路徑:有互動點走舊路徑 /scenes/{互動點}/{場景}(後端以場景 id 為準,互動點只用來報錯),沒有就走 /scenes/by-id/{場景}。
func scenePath(cp, sc string) string {
	if cp == "" {
		return "/api/live-script/scenes/by-id/" + url.PathEscape(sc)
	}
	return "/api/live-script/scenes/" + url.PathEscape(cp) + "/" + url.PathEscape(sc)
}

// Content 把工具執行結果組成 MCP 的 content:一般工具是一則文字;Image 工具的結果帶 image(PNG 的 base64)時,
// 圖放成 image 內容,文字只留說明(不重複帶一大串 base64)。
func Content(t Tool, text string) []map[string]any {
	content := []map[string]any{{"type": "text", "text": text}}
	if t.Image {
		var shot struct {
			Image string `json:"image"`
		}
		if json.Unmarshal([]byte(text), &shot) == nil && shot.Image != "" {
			var meta map[string]any
			_ = json.Unmarshal([]byte(text), &meta)
			delete(meta, "image")
			note, _ := json.Marshal(meta)
			content = []map[string]any{{"type": "text", "text": string(note)}, {"type": "image", "data": shot.Image, "mimeType": "image/png"}}
		}
	}
	return content
}
