package livetools

import (
	"fmt"
	"net/url"
	"strings"
	"time"
)

// 即時腳本的局部讀寫工具:演員(cast)、提問(asks)、demo 項目、搬場景。
// 後端:server/internal/api/livepart.go。所有寫入都會先過腳本檢查器(scriptcheck),見 checkNote。

const checkNote = "寫入前會用腳本檢查器(scriptcheck)檢查:這次寫入新增的 error 會擋下(不寫入、版本不變,錯誤訊息逐條列出規則、路徑與建議),寫入前就有的 error 與所有 warning 照寫、列在回應 check.warnings;回應一律帶 check:{errors,warnings}。暫時不完整要硬寫時加 skip_check:true(回應 check.skipped)。靜態檢查看不到的(site 素材是否存在、載入時的狀態)仍要用 live_wait_report 確認。"

// checkedWriteTools 是會帶 skip_check 參數的寫入工具。
var checkedWriteTools = map[string]bool{
	"live_set_script": true, "live_add_step": true, "live_update_step": true, "live_remove_step": true,
	"live_move_step": true, "live_duplicate_step": true, "live_set_step_ms": true,
	"live_set_scene": true, "live_add_scene": true, "live_remove_scene": true,
	"live_set_cast": true, "live_set_scenery": true, "live_set_ask": true, "live_set_demo": true, "live_move_scene": true,
	"live_add_chapter": true, "live_set_chapter": true, "live_remove_chapter": true, "live_move_chapter": true,
}

// skipClient 讓這個管道送出的寫入請求都帶 skip_check=true。
type skipClient struct{ Client }

func (c skipClient) Do(method, path string, body any, out any) error {
	if method != "GET" {
		sep := "?"
		if strings.Contains(path, "?") {
			sep = "&"
		}
		path += sep + "skip_check=true"
	}
	return c.Client.Do(method, path, body, out)
}

func (c skipClient) WithTimeout(d time.Duration) Client { return skipClient{c.Client.WithTimeout(d)} }

// withSkipCheck 替寫入工具加上 skip_check 參數與說明(skip_check 不會傳給工具本身的參數檢查)。
func withSkipCheck(tools []Tool) []Tool {
	for i, t := range tools {
		if !checkedWriteTools[t.Name] {
			continue
		}
		props := map[string]any{}
		if old, ok := t.InputSchema["properties"].(map[string]any); ok {
			for k, v := range old {
				props[k] = v
			}
		}
		props["skip_check"] = map[string]any{"type": "boolean", "description": "選填:true = 略過寫入前的腳本檢查(腳本暫時不完整時用);回應 check.skipped"}
		schema := map[string]any{}
		for k, v := range t.InputSchema {
			schema[k] = v
		}
		schema["properties"] = props
		t.InputSchema = schema
		if !strings.Contains(t.Description, "scriptcheck") {
			t.Description += " " + checkNote
		}
		run := t.Run
		t.Run = func(c Client, args map[string]any) (string, error) {
			if v, ok := args["skip_check"]; ok {
				cp := map[string]any{}
				for k, x := range args {
					if k != "skip_check" {
						cp[k] = x
					}
				}
				args = cp
				if b, isBool := v.(bool); !isBool {
					return "", fmt.Errorf("skip_check 要是 true 或 false")
				} else if b {
					c = skipClient{c}
				}
			}
			return run(c, args)
		}
		tools[i] = t
	}
	return tools
}

func partTools() []Tool {
	obj := func(props map[string]any, required ...string) map[string]any {
		s := map[string]any{"type": "object", "properties": props}
		if len(required) > 0 {
			s["required"] = required
		}
		return s
	}
	str := func(desc string) map[string]any { return map[string]any{"type": "string", "description": desc} }
	boolean := func(desc string) map[string]any { return map[string]any{"type": "boolean", "description": desc} }
	object := func(desc string) map[string]any { return map[string]any{"type": "object", "description": desc} }
	// pick 把 args 裡指定的鍵放進 body;boolean 欄位型別不對回錯誤
	pick := func(toolName string, args map[string]any, body map[string]any, keys ...string) error {
		for _, k := range keys {
			v, ok := args[k]
			if !ok {
				continue
			}
			body[k] = v
		}
		return nil
	}
	checkBools := func(args map[string]any, names ...string) error {
		for _, n := range names {
			if v, ok := args[n]; ok {
				if _, isBool := v.(bool); !isBool {
					return fmt.Errorf("%s 要是 true 或 false", n)
				}
			}
		}
		return nil
	}
	query := func(path string, args map[string]any, keys ...string) string {
		q := url.Values{}
		for _, k := range keys {
			if v, ok := args[k].(string); ok && v != "" {
				q.Set(k, v)
			}
		}
		if len(q) > 0 {
			path += "?" + q.Encode()
		}
		return path
	}
	return []Tool{
		{
			Name:        "live_get_cast",
			Description: "只讀演員表(cast)。省略 actor = 列出所有演員:代號 code、演員種類 actor、props 有哪些鍵、hidden、有提問的演員附 asks 數量。給 actor(演員代號,不是種類)= 回該演員完整定義 definition。比整份 live_get_script 輕,不更新版本。範例:{} 或 {\"actor\":\"as\"}。",
			InputSchema: obj(map[string]any{"actor": str("選填:演員代號;省略 = 列出全部")}),
			Run: func(c Client, args map[string]any) (string, error) {
				return liveCall(c, "GET", query("/api/live-script/cast", args, "actor"), nil)
			},
		},
		{
			Name:        "live_get_ask",
			Description: "只讀 ai-assistant 演員的提問(cast.<代號>.props.asks.<askId>)。actor 預設是唯一的 ai-assistant(有多位要指定);省略 ask = 列出所有提問的 id、label、reply 筆數、autoApply、result 摘要(前 40 字);給 ask = 回完整定義(autoApply/label/prompt/reply[]/result/when…)。不更新版本。範例:{} 或 {\"ask\":\"q1\"}。",
			InputSchema: obj(map[string]any{"actor": str("選填:演員代號,預設唯一的 ai-assistant"), "ask": str("選填:提問 id;省略 = 列出全部")}),
			Run: func(c Client, args map[string]any) (string, error) {
				return liveCall(c, "GET", query("/api/live-script/asks", args, "actor", "ask"), nil)
			},
		},
		{
			Name:        "live_get_demo",
			Description: "只讀 demo 項目(steps[].demo[],項目 {id,say,ms,segment?,do:[…]})。省略參數 = 列出所有項目:id、所在步驟 step、segment、say 前 30 字、ms、do 筆數、所屬場景 scenes;給 id = 單一項目完整內容(含 do);給 from+to = 範圍內的完整項目(要在同一步驟)。不更新版本。範例:{\"id\":\"d3\"}、{\"from\":\"d1\",\"to\":\"d4\"}。",
			InputSchema: obj(map[string]any{"id": str("選填:單一項目 id"), "from": str("選填:範圍起點項目 id(與 to 一起)"), "to": str("選填:範圍終點項目 id")}),
			Run: func(c Client, args map[string]any) (string, error) {
				return liveCall(c, "GET", query("/api/live-script/demo", args, "id", "from", "to"), nil)
			},
		},
		{
			Name:        "live_set_cast",
			Description: "只改一位演員,不用整份上傳。set:要深度合併進該演員定義的物件(巢狀物件逐鍵合併,陣列整個取代,值 null = 刪掉該鍵);演員不存在就新增(set 要有 actor 演員種類)。remove:true 刪整位演員:先檢查是否仍被 demo/do(on、show、hide、focus、callout…)、layout、場景引用,有就拒絕(409 actor_in_use,訊息列出位置),force:true 才強制刪(回 references)。回傳 {version, check, actor, created, changed:{fields:[有變的路徑]}}。範例:{\"actor\":\"as\",\"set\":{\"props\":{\"title\":\"新標題\"}}};新增 {\"actor\":\"n\",\"set\":{\"actor\":\"notes\",\"props\":{}}};刪除 {\"actor\":\"n\",\"remove\":true}。",
			InputSchema: obj(map[string]any{
				"actor":  str("演員代號(cast 的鍵)"),
				"set":    object("要深度合併進演員定義的物件,值 null 刪鍵"),
				"remove": boolean("true = 刪整位演員(被引用時拒絕)"),
				"force":  boolean("remove 時:true = 被引用也刪"),
			}, "actor"),
			Run: func(c Client, args map[string]any) (string, error) {
				actor, _ := args["actor"].(string)
				if actor == "" {
					return "", fmt.Errorf("要寫 actor(演員代號),例:{\"actor\":\"as\",\"set\":{\"hidden\":true}}")
				}
				if err := checkBools(args, "remove", "force"); err != nil {
					return "", err
				}
				body := map[string]any{}
				_ = pick("live_set_cast", args, body, "set", "remove", "force")
				return liveCall(c, "PUT", "/api/live-script/cast/"+url.PathEscape(actor), body)
			},
		},
		{
			Name:        "live_set_ask",
			Description: "只改一個提問(cast.<代號>.props.asks.<askId>)。actor 預設唯一的 ai-assistant。三選一:set = 深度合併進該提問(reply 陣列整個取代,值 null 刪鍵,提問不存在就新增);definition = 整個取代;remove:true = 刪除,可加 cleanup:true 同一次寫入內清掉 asksOn/aiSend 對它的引用與孤兒提問(同 live_remove_scene 的 cleanup;不改旁白),不加 cleanup 只回 references(仍引用它的位置)。autoApply 為 true 必須有 result,reply 必須是陣列,否則拒絕並附範例。回傳 {version, check, actor, ask, created, changed:{fields}}。範例:{\"ask\":\"q1\",\"set\":{\"label\":\"問 AI\",\"reply\":[\"第一句\",\"第二句\"]}};刪除 {\"ask\":\"q1\",\"remove\":true,\"cleanup\":true}。",
			InputSchema: obj(map[string]any{
				"actor":      str("選填:演員代號,預設唯一的 ai-assistant"),
				"ask":        str("提問 id"),
				"set":        object("深度合併進該提問的物件(reply 整個取代,null 刪鍵)"),
				"definition": object("整個取代該提問的定義"),
				"remove":     boolean("true = 刪除提問"),
				"cleanup":    boolean("remove 時:true = 一併清 asksOn/aiSend 引用"),
			}, "ask"),
			Run: func(c Client, args map[string]any) (string, error) {
				if a, _ := args["ask"].(string); a == "" {
					return "", fmt.Errorf("要寫 ask(提問 id),例:{\"ask\":\"q1\",\"set\":{\"label\":\"…\",\"reply\":[\"…\"]}}")
				}
				if err := checkBools(args, "remove", "cleanup"); err != nil {
					return "", err
				}
				body := map[string]any{}
				_ = pick("live_set_ask", args, body, "actor", "ask", "set", "definition", "remove", "cleanup")
				return liveCall(c, "PUT", "/api/live-script/asks", body)
			},
		},
		{
			Name:        "live_set_demo",
			Description: "章節格式的項目內容寫 lines[](依時間順序,每行 {who,text} 一句話或 {who,do} 一個動作,或走位行 {blocking:{base,front,in,off,state}}(場景中途移動;場景開頭的走位寫在場景的 blocking 欄位);屬性 via/voice/to/at/with/re,預設在頂層 speakers.<who>;via=send 會產生試玩按鈕),改台詞用 set:{lines:[…]} 整組取代。只改一個 demo 項目。三種用法:(1) id + set:合併 say/ms/segment/do 等欄位進該項目(do 是整個取代,值 null 刪欄位,不能改 id);(2) insert_after 或 insert_before(錨點項目 id)+ item(完整新項目,id 要全腳本不重複):在錨點旁新增,插在某場景範圍中間會自然變成那個場景的一部分;(3) id + remove:true:刪項目——若它是某場景的 from/to 邊界就拒絕並說明,加 fix_scenes:true 會把那些場景的邊界移到鄰近項目(場景只剩這一項則仍拒絕);步驟的 demo 不能被刪空。do 陣列的局部補丁(在指定位置新增單一動作)這版沒做:先 live_get_demo 取 do 再整個送回。回傳 {version, check, changed:{…}}。範例:{\"id\":\"d3\",\"set\":{\"say\":\"新旁白\",\"ms\":3000}};新增 {\"insert_after\":\"d2\",\"item\":{\"id\":\"d2b\",\"say\":\"…\",\"ms\":2000,\"do\":[]}};刪除 {\"id\":\"d2b\",\"remove\":true,\"fix_scenes\":true}。",
			InputSchema: obj(map[string]any{
				"id":            str("要改或刪的項目 id"),
				"set":           object("合併進項目的欄位(do 整個取代,null 刪欄位)"),
				"insert_after":  str("新增:放在這個項目後面"),
				"insert_before": str("新增:放在這個項目前面"),
				"item":          object("新增:完整的新項目 {id, say, ms, segment?, do}"),
				"remove":        boolean("true = 刪除項目"),
				"fix_scenes":    boolean("remove 時:true = 場景 from/to 邊界移到鄰近項目"),
			}),
			Run: func(c Client, args map[string]any) (string, error) {
				if err := checkBools(args, "remove", "fix_scenes"); err != nil {
					return "", err
				}
				body := map[string]any{}
				_ = pick("live_set_demo", args, body, "id", "set", "insert_after", "insert_before", "item", "remove", "fix_scenes")
				if len(body) == 0 {
					return "", fmt.Errorf("要寫 id + set/remove,或 insert_after/insert_before + item,例:{\"id\":\"d3\",\"set\":{\"say\":\"…\"}}")
				}
				return liveCall(c, "PUT", "/api/live-script/demo", body)
			},
		},
		{
			Name:        "live_move_scene",
			Description: "重排場景:把場景連同它範圍內的 demo 項目整塊搬到新位置(after = 接在某場景後面、before = 放在某場景前面、index = 場景順序的第幾個位置(從 0 算起,以 live_list_scenes 的順序、不含自己)三選一)。場景定義的順序在同一個清單內也跟著調。拒絕的情況(訊息會說明):場景範圍與別的場景範圍重疊、目標位置落在別的場景範圍中間、搬走後原步驟 demo 變空、舊格式場景(storage=step)要搬去別的步驟。頂層場景可跨步驟搬。回傳 {version, check, scene, changed:{moved_demo, from_step, to_step, order_before, order_after}}。範例:{\"scene\":\"v030\",\"before\":\"v010\"}、{\"scene\":\"v030\",\"index\":0}。章節格式的腳本:場景連同內容搬到目標場景所在的章節;chapter = 搬進指定章節(單獨寫 = 放章末,搭配 after/before/index 時以該章內為準);原章節搬空會一併移除。回傳 {version, check, chapters, changed}。",
			InputSchema: obj(map[string]any{
				"scene":   str("要搬的場景 id"),
				"after":   str("接在這個場景後面"),
				"before":  str("放在這個場景前面"),
				"index":   map[string]any{"type": "integer", "minimum": 0, "description": "場景順序的第幾個位置(從 0 算起)"},
				"chapter": str("章節格式:搬進這個章節(id)"),
			}, "scene"),
			Run: func(c Client, args map[string]any) (string, error) {
				sc, _ := args["scene"].(string)
				if sc == "" {
					return "", fmt.Errorf("要寫 scene(場景 id),例:{\"scene\":\"v030\",\"before\":\"v010\"}")
				}
				body := map[string]any{}
				_ = pick("live_move_scene", args, body, "after", "before", "chapter")
				if v, ok := args["index"]; ok {
					n, err := intArg(map[string]any{"index": v}, "index")
					if err != nil {
						return "", err
					}
					body["index"] = n
				}
				return liveCall(c, "POST", "/api/live-script/scenes/by-id/"+url.PathEscape(sc)+"/move", body)
			},
		},
	}
}
