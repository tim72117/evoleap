package livetools

import (
	"strings"
	"testing"
)

func TestPartToolsRequests(t *testing.T) {
	c := &recClient{}
	run := func(name string, args map[string]any) error {
		args["project"] = "p1"
		_, err := findTool(t, name).Run(c, args)
		return err
	}
	for name, args := range map[string]map[string]any{
		"live_get_cast": {"actor": "as"}, "live_get_ask": {"ask": "q 1"}, "live_get_demo": {"from": "d1", "to": "d2"},
		"live_set_cast": {"actor": "as", "set": map[string]any{"hidden": true}}, "live_set_ask": {"ask": "q1", "remove": true, "cleanup": true},
		"live_set_demo": {"id": "d1", "set": map[string]any{"ms": 1}}, "live_move_scene": {"scene": "s 1", "index": float64(0)},
	} {
		if err := run(name, args); err != nil {
			t.Fatalf("%s: %v", name, err)
		}
	}
	want := []string{
		"GET /api/live-script/cast?actor=as&project=p1 null",
		"GET /api/live-script/asks?ask=q+1&project=p1 null",
		"GET /api/live-script/demo?from=d1&to=d2&project=p1 null",
		`PUT /api/live-script/cast/as?project=p1 {"set":{"hidden":true}}`,
		`PUT /api/live-script/asks?project=p1 {"ask":"q1","cleanup":true,"remove":true}`,
		`PUT /api/live-script/demo?project=p1 {"id":"d1","set":{"ms":1}}`,
		`POST /api/live-script/scenes/by-id/s%201/move?project=p1 {"index":0}`,
	}
	if len(c.calls) != len(want) {
		t.Fatalf("請求數: %v", c.calls)
	}
	// map 迭代順序不固定,逐條比對是否存在
	got := strings.Join(c.calls, "\n")
	for _, w := range want {
		if !strings.Contains(got, w) {
			t.Errorf("缺請求 %s\n實際:\n%s", w, got)
		}
	}
}

func TestPartToolsErrors(t *testing.T) {
	c := &recClient{}
	for name, args := range map[string]map[string]any{
		"live_set_cast":   {"project": "p1"},
		"live_set_ask":    {"project": "p1", "ask": "q1", "remove": "yes"},
		"live_set_demo":   {"project": "p1"},
		"live_move_scene": {"project": "p1"},
	} {
		if _, err := findTool(t, name).Run(c, args); err == nil || !strings.Contains(err.Error(), "要寫") && !strings.Contains(err.Error(), "true 或 false") {
			t.Errorf("%s 錯誤要可行動: %v", name, err)
		}
	}
	if len(c.calls) != 0 {
		t.Errorf("參數錯誤不該打後端: %v", c.calls)
	}
}

func TestSkipCheckParam(t *testing.T) {
	c := &recClient{}
	set := findTool(t, "live_set_scene")
	if _, ok := set.InputSchema["properties"].(map[string]any)["skip_check"]; !ok {
		t.Error("寫入工具要有 skip_check 參數")
	}
	if !strings.Contains(set.Description, "scriptcheck") || !strings.Contains(findTool(t, "live_set_cast").Description, "skip_check") {
		t.Error("說明要寫腳本檢查")
	}
	if _, ok := findTool(t, "live_get_cast").InputSchema["properties"].(map[string]any)["skip_check"]; ok {
		t.Error("讀取工具不該有 skip_check")
	}
	if _, err := set.Run(c, map[string]any{"project": "p1", "scene": "s1", "set": map[string]any{"title": "x"}, "skip_check": true}); err != nil {
		t.Fatal(err)
	}
	if _, err := set.Run(c, map[string]any{"project": "p1", "scene": "s1", "set": map[string]any{"title": "x"}}); err != nil {
		t.Fatal(err)
	}
	if _, err := set.Run(c, map[string]any{"project": "p1", "scene": "s1", "skip_check": "y"}); err == nil {
		t.Error("skip_check 不是 boolean 要報錯")
	}
	if !strings.Contains(c.calls[0], "PUT /api/live-script/scenes/by-id/s1?skip_check=true&project=p1 ") || strings.Contains(c.calls[1], "skip_check") {
		t.Errorf("請求: %v", c.calls)
	}
}
