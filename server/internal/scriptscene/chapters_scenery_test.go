package scriptscene

import (
	"encoding/json"
	"reflect"
	"testing"
)

func TestChaptersScenery(t *testing.T) {
	var script map[string]any
	if err := json.Unmarshal([]byte(`{"title":"t","chapters":[{"id":"c","scenes":[{"id":"s","scenery":false,"initial":[{"spotlight":null}],"content":[{"id":"a","do":{"wait":1}}]}]}]}`), &script); err != nil {
		t.Fatal(err)
	}
	flat, err := Expand(script)
	if err != nil {
		t.Fatal(err)
	}
	got, _ := json.Marshal(flat["steps"].([]any)[0].(map[string]any))
	var step map[string]any
	_ = json.Unmarshal(got, &step)
	demo := step["demo"].([]any)[0].(map[string]any)["do"]
	scene := step["scenes"].([]any)[0].(map[string]any)
	if want := []any{map[string]any{"scenery": false, "at": 0.0}, map[string]any{"wait": 1.0}}; !reflect.DeepEqual(demo, want) {
		t.Fatalf("demo.do = %v", demo)
	}
	if want := []any{map[string]any{"scenery": false}, map[string]any{"spotlight": nil}}; !reflect.DeepEqual(scene["initial"], want) {
		t.Fatalf("initial = %v", scene["initial"])
	}
	if _, has := scene["scenery"]; has {
		t.Fatal("展開結果的場景不該留 scenery")
	}
	edit, err := ExpandForEdit(script)
	if err != nil {
		t.Fatal(err)
	}
	back, err := Collapse(edit)
	if err != nil {
		t.Fatal(err)
	}
	a, _ := json.Marshal(back)
	b, _ := json.Marshal(script)
	if string(a) != string(b) {
		t.Fatalf("往返不一致:\n%s\n%s", a, b)
	}
}
