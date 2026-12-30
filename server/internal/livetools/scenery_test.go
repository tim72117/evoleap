package livetools

import (
	"strings"
	"testing"
)

func TestSceneryTools(t *testing.T) {
	set := findTool(t, "live_set_scenery")
	for _, want := range []string{"scenery_list", "scriptcheck"} {
		if !strings.Contains(set.Description, want) {
			t.Errorf("說明缺 %q", want)
		}
	}
	if !strings.Contains(findTool(t, "live_set_script").Description, "scenery") || !strings.Contains(Instructions, "scenery_list") {
		t.Error("腳本格式說明要提到 scenery 與場景組")
	}
	if !strings.Contains(Instructions, `"mid": true`) {
		t.Error("腳本格式說明要提到換景的 mid")
	}
	if IsEntry("live_set_scenery") || IsEntry("live_get_scenery") {
		t.Error("佈景工具屬於展開組")
	}
	c := &recClient{}
	for _, args := range []map[string]any{{"project": "p"}, {"project": "p", "set": "park"}, {"project": "p", "remove": "yes"}} {
		if _, err := set.Run(c, args); err == nil {
			t.Errorf("%v 要報錯", args)
		}
	}
	if len(c.calls) != 0 {
		t.Fatalf("參數錯不該打後端: %v", c.calls)
	}
	if _, err := set.Run(c, map[string]any{"project": "p1", "set": map[string]any{"set": "park"}}); err != nil {
		t.Fatal(err)
	}
	if _, err := findTool(t, "live_get_scenery").Run(c, map[string]any{"project": "p1"}); err != nil {
		t.Fatal(err)
	}
	want := []string{`PUT /api/live-script/scenery?project=p1 {"set":{"set":"park"}}`, `GET /api/live-script/scenery?project=p1 null`}
	if strings.Join(c.calls, "\n") != strings.Join(want, "\n") {
		t.Errorf("呼叫: %v", c.calls)
	}
}
