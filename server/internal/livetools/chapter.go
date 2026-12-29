package livetools

import (
	"fmt"
	"net/url"
)

// 章節格式腳本的章節操作。

func chapterTools() []Tool {
	obj := func(props map[string]any, required ...string) map[string]any {
		s := map[string]any{"type": "object", "properties": props}
		if len(required) > 0 {
			s["required"] = required
		}
		return s
	}
	str := func(desc string) map[string]any { return map[string]any{"type": "string", "description": desc} }
	pos := func(extra map[string]any) map[string]any {
		extra["after"] = str("接在這個章節後面")
		extra["before"] = str("放在這個章節前面")
		extra["index"] = map[string]any{"type": "integer", "minimum": 0, "description": "章節順序的第幾個位置(從 0 算起)"}
		return extra
	}
	// run 檢查 chapter,組出路徑與內容後呼叫。
	run := func(method, suffix string, keys ...string) func(Client, map[string]any) (string, error) {
		return func(c Client, args map[string]any) (string, error) {
			id, _ := args["chapter"].(string)
			if id == "" {
				return "", fmt.Errorf("要寫 chapter(章節 id,live_list_scenes 的 chapters 看得到)")
			}
			path := "/api/live-script/chapters/" + url.PathEscape(id) + suffix
			var body map[string]any
			if method != "DELETE" {
				body = map[string]any{}
				for _, k := range keys {
					if v, ok := args[k]; ok {
						body[k] = v
					}
				}
			} else if v, ok := args["cleanup"].(bool); ok && v {
				path += "?cleanup=true"
			}
			if body == nil {
				return liveCall(c, method, path, nil)
			}
			return liveCall(c, method, path, body)
		}
	}
	return []Tool{
		{
			Name:        "live_add_chapter",
			Description: "章節格式腳本:新增章節(至少含一個場景,不寫 scene 就建 <章節 id>-1 的空場景)。位置用 after/before/index,不寫放最後。",
			InputSchema: obj(pos(map[string]any{
				"chapter": str("新章節 id"),
				"title":   str("章節名稱"),
				"scene":   map[string]any{"type": "object", "description": "選填:第一個場景 {id,title,interact,content,initial,entry,trigger}"},
			}), "chapter"),
			Run: func(c Client, args map[string]any) (string, error) {
				id, _ := args["chapter"].(string)
				if id == "" {
					return "", fmt.Errorf("要寫 chapter(新章節 id)")
				}
				body := map[string]any{"id": id}
				for _, k := range []string{"title", "scene", "after", "before", "index"} {
					if v, ok := args[k]; ok {
						body[k] = v
					}
				}
				return liveCall(c, "POST", "/api/live-script/chapters", body)
			},
		},
		{
			Name:        "live_set_chapter",
			Description: "章節格式腳本:改章節名稱。",
			InputSchema: obj(map[string]any{"chapter": str("章節 id"), "title": str("新名稱")}, "chapter", "title"),
			Run:         run("PUT", "", "title"),
		},
		{
			Name:        "live_move_chapter",
			Description: "章節格式腳本:整章搬移(after、before、index 三選一)。",
			InputSchema: obj(pos(map[string]any{"chapter": str("章節 id")}), "chapter"),
			Run:         run("POST", "/move", "after", "before", "index"),
		},
		{
			Name:        "live_remove_chapter",
			Description: "章節格式腳本:刪除整章(含裡面的場景與內容;至少要留一章)。cleanup:true 連同孤兒提問一起清。回傳 changed.references 是仍引用被刪場景的位置。",
			InputSchema: obj(map[string]any{"chapter": str("章節 id"), "cleanup": map[string]any{"type": "boolean", "description": "清孤兒提問"}}, "chapter"),
			Run:         run("DELETE", ""),
		},
	}
}
