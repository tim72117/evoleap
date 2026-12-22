package main

import (
	"bufio"
	"encoding/json"
	"fmt"
	"io"
	"net/url"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// evoleap mcp:把 CLI 變成 MCP server(stdio,一行一則 JSON-RPC 2.0),讓 Claude Code 等 AI 工具操作「即時腳本」
// 和「Git 練習場」(mcpgit.go;一般會員改用伺服器的遠端 MCP /mcp,見 internal/api/mcp.go)。即時腳本:
// 改後端的臨時腳本(/api/live-script,見 server/internal/api/livescript.go),研發基地的 /studio/live-script 同時照著演。
// 登入沿用 evoleap login 存的 token(依 -api 的主機分開),所以要先以管理員登入。
//
// 加進 Claude Code(本機開發):
//
//	claude mcp add evoleap -- evoleap -api http://localhost:8190 mcp
//
// stdout 只能放 JSON-RPC 的訊息,其他訊息一律寫 stderr。

const mcpProtocolVersion = "2025-06-18"

type rpcRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params,omitempty"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type rpcResponse struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Result  any             `json:"result,omitempty"`
	Error   *rpcError       `json:"error,omitempty"`
}

// mcpTool 是一個工具:name、說明、參數的 JSON Schema,以及執行的函式(回傳給 AI 的文字)
type mcpTool struct {
	Name        string         `json:"name"`
	Description string         `json:"description"`
	InputSchema map[string]any `json:"inputSchema"`
	run         func(c *client, args map[string]any) (string, error)
	// image 為 true 的工具:run 回傳的 JSON 有 image(PNG 的 base64)時,另外附成 MCP 的 image 內容,讓 AI 看得到圖
	image bool
}

const liveScriptFormat = `腳本格式(JSON,和 web/src/live/ 的即時教學畫面相同,規格見 web/src/live/README.md):
{"title": "標題", "cast": {"<演員代號>": {"actor": "<演員名稱>", "props": {...}, "place": {"x":0,"y":0,"w":1920,"h":1080}, "hidden": true}}, "steps": [ 一步一個動作 ]}
- 舞台是 1920×1080;cast 至少一位演員。常用演員:browser(瀏覽器)、claude-desktop、chat(手機聊天)、person(人物)、notes(便條)、editor(程式編輯器)、finder,兒童課有 kid-web、kid-tree、lt8-kid-page 等。
- 舞台的動作:{"show": "<代號>"} 出場、{"hide": "<代號>"} 退場、{"card": "章節卡文字"}、{"callout": "<代號>:<目標>", "text": "說明"}、{"wait": 毫秒}、{"move": ...}。
- 演員的動作:用演員會的動作名稱當 key,例如 browser 的 {"site": "...", "on": "<代號>"};只有一位演員會這個動作時可以省略 on。
- 任何一步都可以加 "narration"(旁白字幕)、"chapter"(章節名稱)、"ms"(這一步的長度)。
寫錯的動作(演員不認得、狀態對不上)不會被後端擋下,頁面載入時才知道:改完用 wait_live_report 看結果,錯了照訊息修。`

const liveEditorFlow = `使用流程:
1. 改腳本(set_live_script、add/update/remove/move/duplicate_live_step、set_live_step_ms、set/remove_live_asset)→ 用 wait_live_report 確認頁面有演出來,錯了照訊息修。
2. 要看畫面:screenshot_live(scope 省略 = 只截 svg 演員;stage = 整個舞台;actor:<代號> = 單一演員,後兩者需要新版影片編輯器頁面)。要看某一刻先 seek_live;play_live、pause_live 控制播放。
3. 要確認節奏:get_live_timeline 看每一步排到哪個時間、多長、誰演,以及旁白與章節;再用 set_live_step_ms 調長度、move_live_step 調順序。
4. 要讓使用者看到你在談哪一步:select_live_step。不確定有哪些演員可用:list_actors(核心摘要,完整見 web/src/live/README.md)。
步驟編號一律從 1 算起。`

func liveTools() []mcpTool {
	obj := func(props map[string]any, required ...string) map[string]any {
		s := map[string]any{"type": "object", "properties": props}
		if len(required) > 0 {
			s["required"] = required
		}
		return s
	}
	stepNum := map[string]any{"type": "integer", "minimum": 1, "description": "第幾步(從 1 算起)"}
	return []mcpTool{
		{
			Name:        "get_live_script",
			Description: "(要用同一個帳號打開並切在研發基地的 /studio/live-script,讀和改才能用)讀目前的即時腳本:版本(version)、整份腳本(script),以及研發基地頁面回報的載入結果(report:這一版有沒有演出來、錯在哪)。修改前先讀。\n\n" + liveScriptFormat,
			InputSchema: obj(map[string]any{}),
			run: func(c *client, _ map[string]any) (string, error) {
				return liveCall(c, "GET", "/api/live-script", nil)
			},
		},
		{
			Name:        "set_live_script",
			Description: "整份取代即時腳本(從零開始或大改時用)。研發基地的 /studio/live-script 會立刻照新腳本演出。\n\n" + liveScriptFormat,
			InputSchema: obj(map[string]any{"script": map[string]any{"type": "object", "description": "整份腳本:{title, cast, steps}"}}, "script"),
			run: func(c *client, args map[string]any) (string, error) {
				return liveCall(c, "PUT", "/api/live-script", map[string]any{"script": args["script"]})
			},
		},
		{
			Name:        "add_live_step",
			Description: "在即時腳本插入一步(省略 at 就加在最後)。頁面會立刻多演這一步。",
			InputSchema: obj(map[string]any{
				"step": map[string]any{"type": "object", "description": "一步的內容,例如 {\"show\": \"b\", \"narration\": \"打開瀏覽器\"}"},
				"at":   map[string]any{"type": "integer", "minimum": 0, "description": "插在第幾個位置(0 是最前面;省略就加在最後)"},
			}, "step"),
			run: func(c *client, args map[string]any) (string, error) {
				body := map[string]any{"step": args["step"]}
				if at, ok := args["at"]; ok {
					body["at"] = at
				}
				return liveCall(c, "POST", "/api/live-script/steps", body)
			},
		},
		{
			Name:        "update_live_step",
			Description: "改即時腳本的某一步:set 裡的欄位會寫進那一步,值寫 null 代表刪掉那個欄位(例如調 ms、改 narration)。",
			InputSchema: obj(map[string]any{
				"n":   stepNum,
				"set": map[string]any{"type": "object", "description": "要改的欄位,例如 {\"ms\": 1500, \"narration\": null}"},
			}, "n", "set"),
			run: func(c *client, args map[string]any) (string, error) {
				n, err := intArg(args, "n")
				if err != nil {
					return "", err
				}
				return liveCall(c, "PATCH", "/api/live-script/steps/"+strconv.Itoa(n), map[string]any{"set": args["set"]})
			},
		},
		{
			Name:        "remove_live_step",
			Description: "刪掉即時腳本的某一步。",
			InputSchema: obj(map[string]any{"n": stepNum}, "n"),
			run: func(c *client, args map[string]any) (string, error) {
				n, err := intArg(args, "n")
				if err != nil {
					return "", err
				}
				return liveCall(c, "DELETE", "/api/live-script/steps/"+strconv.Itoa(n), nil)
			},
		},
		{
			Name:        "set_live_asset",
			Description: "新增或取代一個網頁素材(記憶體,重啟就沒了)。素材是 browser 演員的網頁版本:之後在腳本裡用 {\"actor\": \"browser\", \"props\": {\"site\": \"<name>\"}} 或 {\"site\": \"<name>\"} 步驟就會演出這個頁面。html 只寫頁面內容(body 裡面的東西,不要 <html>/<head>/<script>/<style>),樣式放 css,互動放 js(選用)。寫完用 wait_live_report 確認。\n⚠ js 會在使用者瀏覽器的同源頁面(研發基地的網站本身)執行,擁有該頁面的權限:只放你自己寫的、不含外部資料(使用者貼的內容、網頁抓回來的文字等)的程式;沒有互動需求就不要給 js。",
			InputSchema: obj(map[string]any{
				"name":  map[string]any{"type": "string", "description": "素材名稱:小寫英數與連字號,最長 40 字"},
				"title": map[string]any{"type": "string", "description": "網頁標題(顯示在分頁與網址列旁)"},
				"html":  map[string]any{"type": "string", "description": "頁面內容 HTML(body 內)"},
				"css":   map[string]any{"type": "string", "description": "樣式表"},
				"js":    map[string]any{"type": "string", "description": "頁面腳本(選用;會在使用者瀏覽器的同源頁面執行,只放你自己寫的、無外部資料的程式)"},
			}, "name", "html"),
			run: func(c *client, args map[string]any) (string, error) {
				name, err := assetName(args)
				if err != nil {
					return "", err
				}
				body := map[string]any{"title": args["title"], "html": args["html"], "css": args["css"], "js": args["js"]}
				for k, v := range body {
					if v == nil {
						body[k] = ""
					}
				}
				return liveCall(c, "PUT", "/api/live-script/assets/"+url.PathEscape(name), body)
			},
		},
		{
			Name:        "remove_live_asset",
			Description: "刪掉一個網頁素材。",
			InputSchema: obj(map[string]any{"name": map[string]any{"type": "string"}}, "name"),
			run: func(c *client, args map[string]any) (string, error) {
				name, err := assetName(args)
				if err != nil {
					return "", err
				}
				return liveCall(c, "DELETE", "/api/live-script/assets/"+url.PathEscape(name), nil)
			},
		},
		{
			Name:        "screenshot_live",
			Description: "看目前即時腳本的畫面:頁面(要切在研發基地的頁面)在指定的影片時間截一張圖給你看,用來檢查畫得對不對、比例和位置好不好,再決定怎麼改。at_ms 是影片時間(毫秒,省略就是目前播放的位置;可以先用 get_live_script 看總長度,或載入回報的 duration)。scope 是截圖範圍:省略或 \"svg\" = 只截 svg 演員的畫面(舊行為,其他演員不會出現在圖裡);\"stage\" = 整個舞台(含 browser 等 HTML 演員);\"actor:<代號>\" = 只截 cast 裡那位演員(例如 actor:b)。stage 與 actor:<代號> 需要新版「影片編輯器」頁面支援,舊的 /studio/live-script 頁會回錯誤。",
			InputSchema: obj(map[string]any{
				"at_ms": map[string]any{"type": "number", "description": "影片時間(毫秒),省略就是目前位置"},
				"scope": map[string]any{"type": "string", "description": "截圖範圍:svg(預設)、stage(整個舞台)、actor:<代號>(只截那位演員,代號為英數、底線、連字號)", "pattern": "^(svg|stage|actor:[A-Za-z0-9_-]{1,40})$"},
			}),
			image: true,
			run: func(c *client, args map[string]any) (string, error) {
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
			Name:        "get_live_timeline",
			Description: "讀即時腳本的時間表(要用同一個帳號打開並切在新版「影片編輯器」頁面,它才會回報):總長 duration_ms、每一步排到哪個時間(start_ms 開始、dur_ms 長度)、誰演(actor)、動作種類(kind)、標籤(label),以及旁白(narrations)與章節(chapters)。步驟編號從 1 算起,和 update_live_step 一致。用來確認節奏:哪一步太長、旁白有沒有對上。剛改完腳本時頁面還沒回報新版,會自動等最多約 8 秒,等不到就回錯誤。",
			InputSchema: obj(map[string]any{}),
			run:         getLiveTimeline,
		},
		{
			Name:        "seek_live",
			Description: "請編輯器頁面把播放位置跳到指定的影片時間(毫秒)。跳完可接 screenshot_live 看那一刻的畫面。",
			InputSchema: obj(map[string]any{"at_ms": map[string]any{"type": "number", "minimum": 0, "description": "影片時間(毫秒)"}}, "at_ms"),
			run: func(c *client, args map[string]any) (string, error) {
				at, ok := args["at_ms"].(float64)
				if !ok {
					return "", fmt.Errorf("at_ms 要是數字(毫秒)")
				}
				return liveControl(c, map[string]any{"op": "seek", "at": at})
			},
		},
		{
			Name:        "play_live",
			Description: "請編輯器頁面開始播放。",
			InputSchema: obj(map[string]any{}),
			run: func(c *client, _ map[string]any) (string, error) {
				return liveControl(c, map[string]any{"op": "play"})
			},
		},
		{
			Name:        "pause_live",
			Description: "請編輯器頁面暫停播放。",
			InputSchema: obj(map[string]any{}),
			run: func(c *client, _ map[string]any) (string, error) {
				return liveControl(c, map[string]any{"op": "pause"})
			},
		},
		{
			Name:        "select_live_step",
			Description: "請編輯器頁面選取某一步(時間軸與屬性面板會跳到那一步,方便使用者看到你在談哪一步)。步驟從 1 算起;腳本還沒有任何步驟時無法選取。",
			InputSchema: obj(map[string]any{"step": stepNum}, "step"),
			run: func(c *client, args map[string]any) (string, error) {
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
			Name:        "move_live_step",
			Description: "把即時腳本的第 from 步移到第 to 步的位置(都從 1 算起;移完它就是第 to 步,其他步驟順延)。例如 from=5、to=2 是把第 5 步提到第 2 步。",
			InputSchema: obj(map[string]any{
				"from": map[string]any{"type": "integer", "minimum": 1, "description": "要移動的步驟(從 1 算起)"},
				"to":   map[string]any{"type": "integer", "minimum": 1, "description": "移到第幾步的位置(從 1 算起)"},
			}, "from", "to"),
			run: func(c *client, args map[string]any) (string, error) {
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
			Name:        "duplicate_live_step",
			Description: "複製即時腳本的某一步(步驟從 1 算起),副本放在原步驟的後面。",
			InputSchema: obj(map[string]any{"step": stepNum}, "step"),
			run: func(c *client, args map[string]any) (string, error) {
				n, err := intArg(args, "step")
				if err != nil {
					return "", err
				}
				return liveCall(c, "POST", "/api/live-script/steps/"+strconv.Itoa(n)+"/duplicate", nil)
			},
		},
		{
			Name:        "set_live_step_ms",
			Description: "設定某一步的長度(ms 欄位,毫秒,100–600000)。步驟從 1 算起。要調整節奏時用,改完可用 get_live_timeline 看新的時間表。",
			InputSchema: obj(map[string]any{
				"step": stepNum,
				"ms":   map[string]any{"type": "integer", "minimum": 100, "maximum": 600000, "description": "這一步的長度(毫秒)"},
			}, "step", "ms"),
			run: func(c *client, args map[string]any) (string, error) {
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
			Name:        "list_live_scenes",
			Description: "列出即時腳本裡每個互動點(有 demo 的 checkpoint 步驟)和它的場景大綱:互動點 id、第幾步、每個場景的 id、title、from/to、demo 項目數、有沒有寫 initial。要局部讀寫某個場景前先用這個找 id。",
			InputSchema: obj(map[string]any{}),
			run: func(c *client, args map[string]any) (string, error) {
				return liveCall(c, "GET", "/api/live-script/scenes", nil)
			},
		},
		{
			Name:        "get_live_scene",
			Description: "只讀一個場景:場景設定(id、title、from、to、interact、initial…)、這個場景範圍內的 demo 項目,以及內容雜湊 hash(回寫時帶上,場景被別人改過就會被拒絕)。checkpoint 寫互動點的 id(沒有 id 就寫第幾步的數字)。",
			InputSchema: obj(map[string]any{
				"checkpoint": map[string]any{"type": "string", "description": "互動點的 id,或第幾步(從 1 算起)"},
				"scene":      map[string]any{"type": "string", "description": "場景 id"},
			}, "checkpoint", "scene"),
			run: func(c *client, args map[string]any) (string, error) {
				cp, sc, err := sceneArgs(args)
				if err != nil {
					return "", err
				}
				return liveCall(c, "GET", "/api/live-script/scenes/"+url.PathEscape(cp)+"/"+url.PathEscape(sc), nil)
			},
		},
		{
			Name:        "set_live_scene",
			Description: "只改一個場景,不用整份上傳。demo:這個場景的 demo 項目(整段取代,至少一項、每項要有不重複的 id;場景的 from/to 會自動改成第一項和最後一項);scene:要改的場景設定欄位(title、interact、initial、trigger…,值寫 null 刪欄位;id/from/to 不能改);hash:讀取時給的雜湊,有帶才檢查。回傳改完的場景。寫錯的動作要等頁面載入才會回報,用 wait_live_report 看。",
			InputSchema: obj(map[string]any{
				"checkpoint": map[string]any{"type": "string", "description": "互動點的 id,或第幾步(從 1 算起)"},
				"scene":      map[string]any{"type": "string", "description": "場景 id"},
				"demo":       map[string]any{"type": "array", "description": "這個場景的 demo 項目(整段取代)"},
				"set":        map[string]any{"type": "object", "description": "要改的場景設定欄位,值 null 代表刪掉"},
				"hash":       map[string]any{"type": "string", "description": "get_live_scene 回傳的 hash"},
			}, "checkpoint", "scene"),
			run: func(c *client, args map[string]any) (string, error) {
				cp, sc, err := sceneArgs(args)
				if err != nil {
					return "", err
				}
				body := map[string]any{}
				if v, ok := args["demo"]; ok {
					body["demo"] = v
				}
				if v, ok := args["set"]; ok {
					body["scene"] = v
				}
				if v, ok := args["hash"]; ok {
					body["hash"] = v
				}
				return liveCall(c, "PUT", "/api/live-script/scenes/"+url.PathEscape(cp)+"/"+url.PathEscape(sc), body)
			},
		},
		{
			Name:        "add_live_scene",
			Description: "在互動點上新增一個空場景(一個只有 id 的 demo 項目 + 一筆場景設定,initial 為 [])。after 寫某個場景 id 就接在它後面,不寫放最後。新增後用 set_live_scene 填內容。",
			InputSchema: obj(map[string]any{
				"checkpoint": map[string]any{"type": "string", "description": "互動點的 id,或第幾步(從 1 算起)"},
				"id":         map[string]any{"type": "string", "description": "新場景的 id(同一個互動點內不重複)"},
				"title":      map[string]any{"type": "string", "description": "章節名稱(選填)"},
				"interact":   map[string]any{"type": "boolean", "description": "是否為互動區間(選填)"},
				"after":      map[string]any{"type": "string", "description": "接在哪個場景後面(選填,不寫放最後)"},
			}, "checkpoint", "id"),
			run: func(c *client, args map[string]any) (string, error) {
				cp, _ := args["checkpoint"].(string)
				if cp == "" {
					return "", fmt.Errorf("要寫 checkpoint(互動點的 id 或第幾步)")
				}
				body := map[string]any{"id": args["id"]}
				for _, k := range []string{"title", "interact", "after"} {
					if v, ok := args[k]; ok {
						body[k] = v
					}
				}
				return liveCall(c, "POST", "/api/live-script/scenes/"+url.PathEscape(cp), body)
			},
		},
		{
			Name:        "list_actors",
			Description: "列出常用演員(cast 裡 actor 欄位可填的名稱)的用途與動作一覽。這是內嵌的核心演員摘要,不是完整清單:完整的演員與動作規格見 repo 的 web/src/live/README.md 與各 web/src/live/actors/<演員>/actor.ts 開頭的註解。",
			InputSchema: obj(map[string]any{}),
			run: func(*client, map[string]any) (string, error) {
				out, _ := json.Marshal(map[string]any{"actors": coreActors, "note": "核心演員摘要;完整清單見 web/src/live/README.md 與 web/src/live/actors/*/actor.ts"})
				return string(out), nil
			},
		},
		{
			Name:        "wait_live_report",
			Description: "等研發基地的 /studio/live-script 回報某一版的載入結果(成功時有長度 duration,失敗時有 error 指出第幾步錯在哪)。改完腳本後用它確認有沒有演出來;要用同一個帳號打開並切在那一頁。",
			InputSchema: obj(map[string]any{
				"version":    map[string]any{"type": "integer", "description": "要等的版本(省略就等目前的版本)"},
				"timeout_ms": map[string]any{"type": "integer", "description": "最多等幾毫秒(預設 8000,上限 60000)"},
			}),
			run: waitLiveReport,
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

func liveCall(c *client, method, path string, body any) (string, error) {
	var snap json.RawMessage
	if err := c.do(method, path, body, &snap); err != nil {
		return "", err
	}
	return string(snap), nil
}

func waitLiveReport(c *client, args map[string]any) (string, error) {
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
		if err := c.do("GET", "/api/live-script", nil, &s); err != nil {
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
			return "", fmt.Errorf("等了 %d 毫秒還沒有第 %d 版的回報:研發基地的 /studio/live-script 要用同一個帳號開著、切在那一頁才會回報", timeout, v)
		}
		time.Sleep(300 * time.Millisecond)
	}
}

// liveControl 請編輯器頁面做播放控制(POST /api/live-script/control),成功回一句確認。
func liveControl(c *client, body map[string]any) (string, error) {
	if err := c.do("POST", "/api/live-script/control", body, nil); err != nil {
		return "", err
	}
	out, _ := json.Marshal(map[string]any{"ok": true, "sent": body})
	return string(out), nil
}

// timelineResp 對應 GET /api/live-script/timeline。
type timelineResp struct {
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

// formatTimeline 把頁面回報的時間表整理成精簡的 JSON:步驟編號改成 1 起算,時間取整數毫秒。
func formatTimeline(t timelineResp) string {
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

// timelineWait 是 get_live_timeline 等頁面回報新版時間表的上限(測試會縮短)。
var timelineWait = 8 * time.Second

func getLiveTimeline(c *client, _ map[string]any) (string, error) {
	deadline := time.Now().Add(timelineWait)
	for {
		var t timelineResp
		if err := c.do("GET", "/api/live-script/timeline", nil, &t); err != nil {
			return "", err
		}
		if !t.Stale {
			return formatTimeline(t), nil
		}
		if t.ReportVersion >= t.Version && t.Error != "" {
			// 頁面已回報這一版載入失敗:不會再有時間表,不用空等
			return "", fmt.Errorf("這一版腳本載入失敗(第 %d 版):%s", t.Version, t.Error)
		}
		if time.Now().After(deadline) {
			return "", fmt.Errorf("等了 %d 秒還沒有第 %d 版的時間表(目前最新的回報是第 %d 版):要用同一個帳號打開並切在新版「影片編輯器」頁面;舊的 /studio/live-script 頁不會回報時間表", int(timelineWait.Seconds()), t.Version, t.ReportVersion)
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
		return fmt.Errorf("腳本目前沒有任何步驟,沒有可選取的步驟(先用 add_live_step 新增)")
	}
	return fmt.Errorf("沒有第 %d 步:step 要在 1 到 %d 之間(目前共 %d 步,從 1 算起)", n, total, total)
}

// coreActors 是內嵌的核心演員摘要(整理自各 web/src/live/actors/<演員>/actor.ts 開頭的註解);完整清單見 web/src/live/README.md。
var coreActors = []map[string]any{
	{"actor": "svg", "use": "資料驅動的向量畫板:用形狀描述畫面,再移動、旋轉、縮放、變色;可截圖(screenshot_live)",
		"props":  "viewBox [x,y,w,h](預設 [0,0,1600,900])、background、shapes",
		"steps":  []string{`{"draw":[形狀…]} 畫出(同 id 取代)`, `{"tween":{"id":{"tx":900,"rotate":360}},"ms":1200,"ease":"inOutCubic"} 補間`, `{"snap":{"id":{…}}} 立刻改屬性`, `{"undraw":["id"]} 移除`, `{"define":{"範本":[形狀…]}} 定義角色範本,再用 {"type":"use","ref":"範本"} 放置`},
		"shapes": "rect、circle、ellipse、line、polygon、path、text、g、use;通用 fill/stroke/opacity/tx/ty/rotate/scale/parent"},
	{"actor": "browser", "use": "仿瀏覽器視窗,顯示網頁(素材見 set_live_asset),可切手機/平板/桌面寬度、捲動、點擊",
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

// runMCP 讀 stdin 的 JSON-RPC,一則一則回應到 stdout,直到 stdin 結束。
func runMCP(c *client, in io.Reader, out io.Writer) error {
	tools := append(liveTools(), gitTools()...)
	byName := map[string]mcpTool{}
	for _, t := range tools {
		byName[t.Name] = t
	}
	enc := json.NewEncoder(out)
	sc := bufio.NewScanner(in)
	sc.Buffer(make([]byte, 1<<20), 8<<20)
	for sc.Scan() {
		line := sc.Bytes()
		if len(line) == 0 {
			continue
		}
		var req rpcRequest
		if err := json.Unmarshal(line, &req); err != nil {
			_ = enc.Encode(rpcResponse{JSONRPC: "2.0", ID: json.RawMessage("null"), Error: &rpcError{Code: -32700, Message: "parse error"}})
			continue
		}
		if len(req.ID) == 0 { // 通知(例如 notifications/initialized)不用回應
			continue
		}
		res := rpcResponse{JSONRPC: "2.0", ID: req.ID}
		switch req.Method {
		case "initialize":
			var p struct {
				ProtocolVersion string `json:"protocolVersion"`
			}
			_ = json.Unmarshal(req.Params, &p)
			pv := p.ProtocolVersion
			if pv == "" {
				pv = mcpProtocolVersion
			}
			res.Result = map[string]any{
				"protocolVersion": pv,
				"capabilities":    map[string]any{"tools": map[string]any{}},
				"serverInfo":      map[string]any{"name": "evoleap", "version": version},
				"instructions":    gitInstructions + "\n\n操作 evoleap 的即時腳本:改後端的臨時腳本,研發基地的 /studio/live-script 會即時演出。先 get_live_script 看現況,改完用 wait_live_report 確認有沒有演出來。\n\n" + liveEditorFlow + "\n\n" + liveScriptFormat,
			}
		case "ping":
			res.Result = map[string]any{}
		case "tools/list":
			res.Result = map[string]any{"tools": tools}
		case "tools/call":
			var p struct {
				Name      string         `json:"name"`
				Arguments map[string]any `json:"arguments"`
			}
			if err := json.Unmarshal(req.Params, &p); err != nil {
				res.Error = &rpcError{Code: -32602, Message: "invalid params"}
				break
			}
			t, ok := byName[p.Name]
			if !ok {
				res.Error = &rpcError{Code: -32602, Message: "沒有這個工具:" + p.Name}
				break
			}
			if p.Arguments == nil {
				p.Arguments = map[string]any{}
			}
			text, err := t.run(c, p.Arguments)
			if err != nil {
				// 工具執行失敗回 isError,讓 AI 看到訊息自己修正(不是協定錯誤)
				res.Result = map[string]any{"content": []map[string]any{{"type": "text", "text": err.Error()}}, "isError": true}
				break
			}
			content := []map[string]any{{"type": "text", "text": text}}
			if t.image {
				var shot struct {
					Image string `json:"image"`
				}
				if json.Unmarshal([]byte(text), &shot) == nil && shot.Image != "" {
					// 圖放成 image 內容,文字只留說明(不重複帶一大串 base64)
					var meta map[string]any
					_ = json.Unmarshal([]byte(text), &meta)
					delete(meta, "image")
					note, _ := json.Marshal(meta)
					content = []map[string]any{{"type": "text", "text": string(note)}, {"type": "image", "data": shot.Image, "mimeType": "image/png"}}
				}
			}
			res.Result = map[string]any{"content": content}
		default:
			res.Error = &rpcError{Code: -32601, Message: "method not found: " + req.Method}
		}
		if err := enc.Encode(res); err != nil {
			return err
		}
	}
	return sc.Err()
}

func cmdMCP(api string) {
	if err := runMCP(newClient(api), os.Stdin, os.Stdout); err != nil {
		fatal("mcp:%v", err)
	}
}

// sceneArgs 取場景工具共用的 checkpoint 與 scene 參數。
func sceneArgs(args map[string]any) (string, string, error) {
	cp, _ := args["checkpoint"].(string)
	sc, _ := args["scene"].(string)
	if cp == "" || sc == "" {
		return "", "", fmt.Errorf("要寫 checkpoint(互動點的 id 或第幾步)和 scene(場景 id)")
	}
	return cp, sc, nil
}
