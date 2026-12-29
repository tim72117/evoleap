package livetools

import (
	"fmt"
	"net/url"
	"strings"
)

// 課程腳本草稿 ⇄ 即時腳本專案的工具(後端見 internal/api/livedraft.go)。
// 這裡只寫草稿;發布要另外用發布流程(POST /api/admin/script-publish 或 evoleap 的發布指令)。
func draftTools() []Tool {
	obj := func(props map[string]any, required ...string) map[string]any {
		s := map[string]any{"type": "object", "properties": props}
		if len(required) > 0 {
			s["required"] = required
		}
		return s
	}
	return []Tool{
		{
			Name: "live_load_draft_script",
			Description: "把一份課程腳本載入成新的即時腳本專案(不會切換編輯器畫面;回傳新專案的 id,之後 live_get_script、live_set_script 等工具用它當 project)。用 path(腳本路徑,如 profit/1.15-ai.json)或 id(script id)擇一指定。" +
				"source 預設 draft:有草稿就載入草稿,沒有草稿就退回已發布版本(載入的是複本,不影響正式版本);source=published 一律載入已發布版本。專案名預設是腳本標題。" +
				"專案會記住來源與載入當下的內容雜湊,之後用 live_save_draft_script 寫回草稿。腳本超過即時腳本大小上限(512 KB)或不是合法腳本會失敗並說明。成功回 {id(新專案 id), items(專案清單), source};你建立的專案可直接寫入,不需要授權。",
			InputSchema: obj(map[string]any{
				"path":   map[string]any{"type": "string", "description": "腳本路徑,例如 profit/1.15-ai.json(與 id 擇一)"},
				"id":     map[string]any{"type": "string", "description": "腳本 id(與 path 擇一)"},
				"source": map[string]any{"type": "string", "enum": []string{"draft", "published"}, "description": "draft(預設,沒有草稿就退回已發布版本)或 published"},
				"name":   map[string]any{"type": "string", "maxLength": 60, "description": "專案名稱(省略 = 腳本標題)"},
			}),
			Run: func(c Client, args map[string]any) (string, error) {
				body := map[string]any{}
				for _, k := range []string{"path", "id", "source", "name"} {
					if v, ok := args[k].(string); ok && strings.TrimSpace(v) != "" {
						body[k] = strings.TrimSpace(v)
					}
				}
				if body["path"] == nil && body["id"] == nil {
					return "", fmt.Errorf("要寫 path(腳本路徑)或 id(腳本 id)")
				}
				return liveCall(c, "POST", "/api/live-projects/from-draft", body)
			},
		},
		{
			Name: "live_save_draft_script",
			Description: "把 project 指定的即時腳本專案寫回課程腳本「草稿」(只寫草稿,不會動正式版本;要上線必須另外用發布流程)。" +
				"path 省略就寫回專案載入時記住的來源路徑;專案不是從腳本載入、又沒給 path 會失敗。寫入前會檢查頂層 scenes(有錯就不寫入並說明);頂層 scenes 照原樣寫入。" +
				"若草稿在載入(或上次寫回)之後被別人改過,會回 draft_conflict 且不寫入:請重新 live_load_draft_script,或確定要覆蓋時加 force=true。成功回 {path, draft, hash}。",
			InputSchema: obj(map[string]any{
				"project": projectProp(),
				"path":    map[string]any{"type": "string", "description": "要寫入的草稿路徑(省略 = 專案記住的來源路徑)"},
				"force":   map[string]any{"type": "boolean", "description": "true = 草稿被改過也強制覆寫"},
				"course":  map[string]any{"type": "string", "description": "新草稿要掛到哪門課(選填)"},
				"lesson":  map[string]any{"type": "string", "description": "新草稿要掛到哪一課(選填)"},
			}, "project"),
			Run: func(c Client, args map[string]any) (string, error) {
				id, err := projectIDArg(args, "project")
				if err != nil {
					return "", err
				}
				body := map[string]any{}
				for _, k := range []string{"path", "course", "lesson"} {
					if v, ok := args[k].(string); ok && strings.TrimSpace(v) != "" {
						body[k] = strings.TrimSpace(v)
					}
				}
				if v, ok := args["force"].(bool); ok && v {
					body["force"] = true
				}
				out, err := liveCall(c, "POST", "/api/live-projects/"+url.PathEscape(id)+"/save-draft", body)
				return out, explainError(err, id)
			},
		},
	}
}
