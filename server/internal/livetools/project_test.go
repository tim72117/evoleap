package livetools

import (
	"errors"
	"strings"
	"testing"
	"time"
)

type codedErr struct{ code, msg string }

func (e codedErr) Error() string     { return e.msg }
func (e codedErr) ErrorCode() string { return e.code }

type errClient struct{ err error }

func (e errClient) Do(string, string, any, any) error { return e.err }
func (e errClient) WithTimeout(time.Duration) Client  { return e }

// 專案內容工具:schema 有必填 project、沒給就失敗且不打後端、給了就轉成 ?project=
func TestProjectParam(t *testing.T) {
	for _, tl := range Tools() {
		_, has := tl.InputSchema["properties"].(map[string]any)["project"]
		req, _ := tl.InputSchema["required"].([]string)
		isReq := false
		for _, r := range req {
			if r == "project" {
				isReq = true
			}
		}
		if noProjectTools[tl.Name] && tl.Name != "live_save_draft_script" {
			if has {
				t.Errorf("%s 不該有 project 參數", tl.Name)
			}
			continue
		}
		if !has || !isReq {
			t.Errorf("%s 要有必填 project", tl.Name)
		}
	}
	for _, tl := range Tools() {
		if tl.Name == "open_live_project" {
			t.Error("open_live_project 要移除")
		}
	}
	c := &recClient{}
	if _, err := findTool(t, "live_get_script").Run(c, map[string]any{}); err == nil || !strings.Contains(err.Error(), "live_list_projects") || len(c.calls) != 0 {
		t.Fatalf("沒給 project: %v %v", err, c.calls)
	}
	for _, tc := range []struct {
		tool string
		args map[string]any
		want string
	}{
		{"live_get_script", map[string]any{"project": "p 1"}, "GET /api/live-script?project=p+1 null"},
		{"live_set_script", map[string]any{"project": "p1", "script": map[string]any{}}, `PUT /api/live-script?project=p1 {"script":{}}`},
		{"live_set_project", map[string]any{"project": "p1", "set": map[string]any{"notes": "x"}}, `PATCH /api/live-project?project=p1 {"set":{"notes":"x"}}`},
		{"live_set_step_ms", map[string]any{"project": "p1", "step": float64(2), "ms": float64(500)}, `PATCH /api/live-script/steps/2?project=p1 {"set":{"ms":500}}`},
		{"live_play", map[string]any{"project": "p1"}, `POST /api/live-script/control?project=p1 {"op":"play"}`},
		{"live_remove_chapter", map[string]any{"project": "p1", "chapter": "c1", "cleanup": true}, `DELETE /api/live-script/chapters/c1?cleanup=true&project=p1 null`},
		{"live_rename_project", map[string]any{"id": "p9", "new_name": "新"}, `PATCH /api/live-projects/p9 {"name":"新"}`},
		{"live_delete_project", map[string]any{"id": "p9"}, `DELETE /api/live-projects/p9 null`},
		{"live_list_projects", map[string]any{}, `GET /api/live-projects null`},
	} {
		c := &recClient{}
		if _, err := findTool(t, tc.tool).Run(c, tc.args); err != nil {
			t.Fatalf("%s: %v", tc.tool, err)
		}
		if len(c.calls) == 0 || c.calls[len(c.calls)-1] != tc.want {
			t.Errorf("%s 請求: %v 要 %s", tc.tool, c.calls, tc.want)
		}
	}
	if _, err := findTool(t, "live_delete_project").Run(&recClient{}, map[string]any{}); err == nil {
		t.Error("delete 沒給 id 要失敗")
	}
}

// live_create_project 不切換;inherit_from 在用戶端把來源專案的風格、對象、品牌寫進新專案
func TestCreateLiveProjectInherit(t *testing.T) {
	c := &recClient{}
	if _, err := findTool(t, "live_create_project").Run(c, map[string]any{"name": "新"}); err != nil {
		t.Fatal(err)
	}
	if len(c.calls) != 1 || c.calls[0] != `POST /api/live-projects {"name":"新"}` {
		t.Fatalf("請求: %v", c.calls)
	}
	c = &recClient{}
	if _, err := findTool(t, "live_create_project").Run(c, map[string]any{"inherit_from": "src"}); err != nil {
		t.Fatal(err)
	}
	if len(c.calls) != 2 || !strings.HasPrefix(c.calls[1], "GET /api/live-project?project=src") {
		t.Fatalf("請求: %v", c.calls)
	}
}

func TestErrorHints(t *testing.T) {
	for code, want := range map[string]string{
		"page_not_open":         "打開編輯器頁面",
		"not_authorized":        "按「允許」",
		"project_not_displayed": "打開這個專案",
		"project_not_found":     "live_list_projects",
	} {
		tl := findTool(t, "live_get_script")
		_, err := tl.Run(errClient{codedErr{code, "HTTP 409"}}, map[string]any{"project": "p1"})
		if err == nil || !strings.Contains(err.Error(), want) || !strings.Contains(err.Error(), "HTTP 409") {
			t.Errorf("%s: %v", code, err)
		}
	}
	// 沒有 ErrorCode 時,訊息裡有代碼也認得
	_, err := findTool(t, "live_set_script").Run(errClient{errors.New("not_authorized(HTTP 403)")}, map[string]any{"project": "p1", "script": map[string]any{}})
	if err == nil || !strings.Contains(err.Error(), "授權") {
		t.Errorf("文字比對: %v", err)
	}
	if err := explainError(errors.New("別的錯誤"), "p1"); err.Error() != "別的錯誤" {
		t.Errorf("不認得的錯誤要原樣: %v", err)
	}
}
