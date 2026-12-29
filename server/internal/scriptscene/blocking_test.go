package scriptscene

import (
	"encoding/json"
	"strings"
	"testing"
)

const blockingScript = `{"title":"t","speakers":{"n":{"via":"narration"}},"cast":{"web":{},"desk":{}},"player":{"stage":{"focus":"web"}},
"chapters":[{"id":"c","scenes":[
{"id":"a","blocking":{"base":"desk"},"content":[{"id":"i1","lines":[{"who":"n","text":"hi"},{"blocking":{"base":"web"},"at":500}]}]},
{"id":"b","content":[{"id":"i2","lines":[]}]}]}]}`

func TestBlocking(t *testing.T) {
	var in map[string]any
	if err := json.Unmarshal([]byte(blockingScript), &in); err != nil {
		t.Fatal(err)
	}
	out, err := Expand(in)
	if err != nil {
		t.Fatal(err)
	}
	step := out["steps"].([]any)[0].(obj)
	second := step["scenes"].([]any)[1].(obj)
	got, _ := json.Marshal(second["initial"])
	// 第二個場景沒寫走位,沿用中途那一行之後的狀態
	want := `[{"layout":{"place":{"desk":{"hold":true,"show":false,"slot":"base"},"web":{"hold":true,"show":true,"slot":"base"}}}}]`
	if string(got) != strings.Replace(want, `,"slot":"base"},"web"`, `},"web"`, 1) {
		t.Fatalf("initial = %s", got)
	}
	edit, err := ExpandForEdit(in)
	if err != nil {
		t.Fatal(err)
	}
	back, err := Collapse(edit)
	if err != nil {
		t.Fatal(err)
	}
	a, _ := json.Marshal(in)
	b, _ := json.Marshal(back)
	if string(a) != string(b) {
		t.Fatalf("round trip\n%s\n%s", a, b)
	}
	in["cast"] = obj{"web": obj{}}
	if _, err := Expand(in); err == nil || !strings.Contains(err.Error(), "desk") {
		t.Fatalf("應該指出 desk 不在 cast:%v", err)
	}
}
