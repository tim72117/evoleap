package livetools

import (
	"errors"
	"fmt"
	"net/url"
	"strings"
	"time"
)

// 沒有「目前專案」:作用在專案內容的工具都要帶 project(專案 id),這裡統一處理:
//   - 工具 schema 加必填 project、說明加一句;
//   - 執行前取出 project(不傳給工具本身的參數檢查),把它變成每個請求的 ?project=<id>;
//   - 後端回的 page_not_open / not_authorized / project_not_displayed 等,補上 AI 看得懂的處理建議。

// noProjectTools 是不需要 project 參數的工具:專案本身的管理(用 id 或不指定),或完全不打後端。
// live_save_draft_script 自己處理 project(路徑帶 id,不用 query)。
var noProjectTools = map[string]bool{
	"live_list_projects": true, "live_create_project": true, "live_load_draft_script": true,
	"live_rename_project": true, "live_delete_project": true, "live_list_actors": true,
	"live_save_draft_script": true,
	// 課程編制文件,和即時腳本專案無關
	"docs": true, "doc_save": true,
	// 場景組存在資料庫,不屬於專案(scenery_preview 要編輯器頁面畫,所以仍要 project)
	"scenery_list": true, "scenery_get": true, "scenery_create": true, "scenery_update": true, "scenery_archive": true, "scenery_set_visibility": true,
}

const projectDesc = "專案 id(必填;先用 live_list_projects 取得,或用 live_create_project / live_load_draft_script 建立後回傳的 id)"

func projectProp() map[string]any {
	return map[string]any{"type": "string", "description": projectDesc}
}

// withProject 替專案內容工具加上必填的 project 參數。
func withProject(tools []Tool) []Tool {
	for i, t := range tools {
		if noProjectTools[t.Name] {
			continue
		}
		t.InputSchema = withProjectSchema(t.InputSchema)
		t.Description += " 要帶 project(專案 id):先用 live_list_projects 取得;沒有「目前專案」。"
		run := t.Run
		t.Run = func(c Client, args map[string]any) (string, error) {
			id, err := projectIDArg(args, "project")
			if err != nil {
				return "", err
			}
			cp := make(map[string]any, len(args))
			for k, v := range args {
				if k != "project" {
					cp[k] = v
				}
			}
			return run(projectClient{Client: c, id: id}, cp)
		}
		tools[i] = t
	}
	return tools
}

// withProjectSchema 複製 schema 並加入必填 project(放在 required 最前面)。
func withProjectSchema(schema map[string]any) map[string]any {
	out := map[string]any{}
	for k, v := range schema {
		out[k] = v
	}
	props := map[string]any{}
	if old, ok := schema["properties"].(map[string]any); ok {
		for k, v := range old {
			props[k] = v
		}
	}
	props["project"] = projectProp()
	out["properties"] = props
	req := []string{"project"}
	switch r := schema["required"].(type) {
	case []string:
		req = append(req, r...)
	case []any:
		for _, x := range r {
			if s, ok := x.(string); ok {
				req = append(req, s)
			}
		}
	}
	out["required"] = req
	return out
}

// projectIDArg 取專案 id 參數,沒給就回清楚的錯誤。
func projectIDArg(args map[string]any, name string) (string, error) {
	id, _ := args[name].(string)
	id = strings.TrimSpace(id)
	if id == "" {
		return "", fmt.Errorf("要寫 %s(專案 id):先用 live_list_projects 取得專案 id;沒有「目前專案」,每次都要指定", name)
	}
	return id, nil
}

// projectClient 讓這個管道送出的每個請求都帶 ?project=<id>,並把後端的錯誤代碼補上處理建議。
type projectClient struct {
	Client
	id string
}

func (c projectClient) Do(method, path string, body any, out any) error {
	sep := "?"
	if strings.Contains(path, "?") {
		sep = "&"
	}
	err := c.Client.Do(method, path+sep+"project="+url.QueryEscape(c.id), body, out)
	return explainError(err, c.id)
}

func (c projectClient) WithTimeout(d time.Duration) Client {
	return projectClient{Client: c.Client.WithTimeout(d), id: c.id}
}

// errorCoder 讓管道的錯誤帶出後端的 error 代碼(stdio 版的 httpError 有實作)。
type errorCoder interface{ ErrorCode() string }

// 後端授權與專案指定相關的錯誤代碼。
var knownCodes = []string{"page_not_open", "not_authorized", "project_not_displayed", "project_required", "project_not_found"}

// CodeHint 回傳錯誤代碼對應的處理建議(AI 看得懂該怎麼辦);不認得回空字串。
func CodeHint(code, project string) string {
	p := project
	if p == "" {
		p = "(專案 id)"
	}
	switch code {
	case "page_not_open":
		return "使用者目前沒有開著影片編輯器頁面(/member/editor),所以改別的專案需要的授權提示送不出去。請使用者用同一個帳號打開編輯器頁面後再試。"
	case "not_authorized":
		return "使用者在編輯器拒絕了這次對專案 " + p + " 的寫入,或 60 秒內沒有回應。請使用者在編輯器跳出的授權提示按「允許」(授權在那個頁面開著期間有效)後再重試;使用者拒絕時不要自行反覆重試。"
	case "project_not_displayed":
		return "這個動作(截圖、時間表、播放控制、等頁面回報)需要編輯器正在顯示專案 " + p + "。請使用者在編輯器打開這個專案後再試。"
	case "project_required":
		return "沒有帶專案 id。沒有「目前專案」,每個工具都要寫 project;先用 live_list_projects 取得 id。"
	case "project_not_found":
		return "找不到專案 " + p + "(id 不存在或不是你的)。先用 live_list_projects 確認現有專案的 id。"
	}
	return ""
}

// explainError 在錯誤後面補上處理建議(已經有就不重複)。
func explainError(err error, project string) error {
	if err == nil {
		return nil
	}
	code := ""
	var ec errorCoder
	if errors.As(err, &ec) {
		code = ec.ErrorCode()
	}
	if code == "" {
		for _, k := range knownCodes {
			if strings.Contains(err.Error(), k) {
				code = k
				break
			}
		}
	}
	hint := CodeHint(code, project)
	if hint == "" || strings.Contains(err.Error(), hint) {
		return err
	}
	return fmt.Errorf("%w。%s", err, hint)
}
