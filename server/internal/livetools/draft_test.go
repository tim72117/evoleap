package livetools

import (
	"encoding/json"
	"strings"
	"testing"
	"time"
)

type recClient struct{ calls []string }

func (r *recClient) Do(method, path string, body any, out any) error {
	b, _ := json.Marshal(body)
	r.calls = append(r.calls, method+" "+path+" "+string(b))
	resp := `{"id":"p1","items":[]}`
	if out != nil {
		return json.Unmarshal([]byte(resp), out)
	}
	return nil
}
func (r *recClient) WithTimeout(time.Duration) Client { return r }

func findTool(t *testing.T, name string) Tool {
	t.Helper()
	for _, tl := range Tools() {
		if tl.Name == name {
			return tl
		}
	}
	t.Fatalf("沒有工具 %s", name)
	return Tool{}
}

func TestDraftTools(t *testing.T) {
	c := &recClient{}
	load := findTool(t, "live_load_draft_script")
	if !strings.Contains(load.Description, "不影響正式版本") || !strings.Contains(findTool(t, "live_save_draft_script").Description, "只寫草稿") {
		t.Fatal("說明要寫清楚只寫草稿")
	}
	if _, err := load.Run(c, map[string]any{}); err == nil {
		t.Fatal("沒給 path/id 要失敗")
	}
	if _, err := load.Run(c, map[string]any{"path": "a/b.json", "source": "published", "name": "X"}); err != nil {
		t.Fatal(err)
	}
	if got := c.calls[len(c.calls)-1]; got != `POST /api/live-projects/from-draft {"name":"X","path":"a/b.json","source":"published"}` {
		t.Fatalf("load 請求: %s", got)
	}
	if _, err := findTool(t, "live_save_draft_script").Run(c, map[string]any{"project": "p1", "force": true, "path": "a/c.json"}); err != nil {
		t.Fatal(err)
	}
	if got := c.calls[len(c.calls)-1]; got != `POST /api/live-projects/p1/save-draft {"force":true,"path":"a/c.json"}` {
		t.Fatalf("save 請求: %s", got)
	}
	if _, err := findTool(t, "live_save_draft_script").Run(c, map[string]any{}); err == nil || !strings.Contains(err.Error(), "project") {
		t.Fatalf("save 沒給 project 要失敗: %v", err)
	}
}
