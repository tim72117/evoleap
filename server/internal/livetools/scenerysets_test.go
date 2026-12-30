package livetools

import (
	"strings"
	"testing"
)

func TestScenerySetTools(t *testing.T) {
	for _, name := range []string{"scenery_list", "scenery_get", "scenery_create", "scenery_update", "scenery_archive", "scenery_set_visibility", "scenery_preview"} {
		tool := findTool(t, name)
		if IsEntry(name) {
			t.Errorf("%s 屬於展開組", name)
		}
		props := tool.InputSchema["properties"].(map[string]any)
		if _, has := props["project"]; has != (name == "scenery_preview") {
			t.Errorf("%s 的 project 參數不對", name)
		}
		if strings.Contains(tool.Description, "park、classroom") {
			t.Errorf("%s 說明寫死了場景組名稱", name)
		}
	}
	c := &recClient{}
	for name, args := range map[string]map[string]any{
		"scenery_create": {"title": "x"},
		"scenery_update": {"id": "ss1", "base_version": float64(1)},
		"scenery_get":    {},
	} {
		if _, err := findTool(t, name).Run(c, args); err == nil {
			t.Errorf("%s %v 要報錯", name, args)
		}
	}
	if len(c.calls) != 0 {
		t.Errorf("參數錯誤不該打後端: %v", c.calls)
	}
}
