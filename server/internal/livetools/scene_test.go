package livetools

import (
	"strings"
	"testing"
)

func TestRemoveLiveSceneTool(t *testing.T) {
	names := []string{}
	for _, tl := range Tools() {
		names = append(names, tl.Name)
	}
	all := strings.Join(names, ",")
	if !strings.Contains(all, "live_add_scene,live_remove_scene,live_list_actors") {
		t.Errorf("工具清單: %s", all)
	}
	rm := findTool(t, "live_remove_scene")
	for _, w := range []string{"預設只刪場景定義", "demo:true", "references", "cleanup:true", "不會改任何旁白"} {
		if !strings.Contains(rm.Description, w) {
			t.Errorf("說明要寫「%s」", w)
		}
	}
	c := &recClient{}
	if _, err := rm.Run(c, map[string]any{"project": "p1", "scene": "s 1", "hash": "h1", "demo": true}); err != nil {
		t.Fatal(err)
	}
	if _, err := rm.Run(c, map[string]any{"project": "p1", "scene": "s1", "checkpoint": "cp1"}); err != nil {
		t.Fatal(err)
	}
	if _, err := rm.Run(c, map[string]any{"project": "p1", "scene": "s1", "demo": "yes"}); err == nil {
		t.Error("demo 不是 boolean 要報錯")
	}
	if _, err := rm.Run(c, map[string]any{"project": "p1", "scene": "s1", "cleanup": true}); err != nil {
		t.Fatal(err)
	}
	if _, err := rm.Run(c, map[string]any{"project": "p1", "scene": "s1", "cleanup": 1}); err == nil {
		t.Error("cleanup 不是 boolean 要報錯")
	}
	if _, err := rm.Run(c, map[string]any{"project": "p1"}); err == nil || !strings.Contains(err.Error(), "例") {
		t.Errorf("缺 scene 要帶範例: %v", err)
	}
	want := "DELETE /api/live-script/scenes/by-id/s%201?demo=true&hash=h1&project=p1 null|DELETE /api/live-script/scenes/cp1/s1?project=p1 null|DELETE /api/live-script/scenes/by-id/s1?cleanup=true&project=p1 null"
	if got := strings.Join(c.calls, "|"); got != want {
		t.Errorf("請求: %s", got)
	}
}

func TestSetLiveSceneParams(t *testing.T) {
	set := findTool(t, "live_set_scene")
	if !strings.Contains(set.Description, "set:{...}") {
		t.Error("說明要寫欄位放進 set")
	}
	c := &recClient{}
	// 頂層簡寫合併進 set,同欄位以 set 為準
	if _, err := set.Run(c, map[string]any{"project": "p1", "scene": "s1", "title": "頂", "interact": true, "set": map[string]any{"title": "裡"}}); err != nil {
		t.Fatal(err)
	}
	if got := c.calls[0]; got != `PUT /api/live-script/scenes/by-id/s1?project=p1 {"scene":{"interact":true,"title":"裡"}}` {
		t.Errorf("簡寫: %s", got)
	}
	// id 放頂層交給後端回「不能改」(不在這裡吞掉)
	if _, err := set.Run(c, map[string]any{"project": "p1", "scene": "s1", "id": "x"}); err != nil || !strings.Contains(c.calls[1], `"id":"x"`) {
		t.Errorf("id: %v %v", err, c.calls)
	}
	// 不認得的頂層參數報錯並說明正確寫法
	_, err := set.Run(c, map[string]any{"project": "p1", "scene": "s1", "note": "x"})
	if err == nil || !strings.Contains(err.Error(), "set:{...}") || !strings.Contains(err.Error(), "note") || len(c.calls) != 2 {
		t.Errorf("未知參數: %v", err)
	}
	if _, err := set.Run(c, map[string]any{"project": "p1", "title": "x"}); err == nil || !strings.Contains(err.Error(), `"scene"`) {
		t.Errorf("缺 scene: %v", err)
	}
}
