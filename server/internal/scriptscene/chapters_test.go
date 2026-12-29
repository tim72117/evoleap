package scriptscene

import (
	"encoding/json"
	"reflect"
	"testing"
)

const chaptersJSON = `{"title":"課","cast":{"b":{"actor":"browser"}},"chapters":[
 {"id":"c1","title":"第一章","scenes":[{"id":"dev","title":"開發","content":[{"id":"a","say":"一","ms":1000},{"id":"b","say":"二","ms":1000}]},
   {"id":"try","title":"試用","interact":true,"content":[{"id":"c","say":"三","ms":1000}]}]},
 {"id":"c2","title":"第二章","scenes":[{"id":"end","content":[{"id":"d","say":"四","ms":1000}]}]}]}`

func parseJSON(t *testing.T, s string) map[string]any {
	t.Helper()
	var m map[string]any
	if err := json.Unmarshal([]byte(s), &m); err != nil {
		t.Fatal(err)
	}
	return m
}

func TestExpandCollapseRoundTrip(t *testing.T) {
	src := parse(t, chaptersJSON)
	flat, err := ExpandForEdit(src)
	if err != nil {
		t.Fatal(err)
	}
	step := flat["steps"].([]any)[0].(map[string]any)
	if len(step["demo"].([]any)) != 4 || len(step["scenes"].([]any)) != 3 || step["checkpoint"] != "課" {
		t.Fatalf("展開結果不對:%v", step)
	}
	back, err := Collapse(flat)
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(back, parse(t, chaptersJSON)) {
		b, _ := json.Marshal(back)
		t.Fatalf("收回後不一致:%s", b)
	}
}

// 局部工具在場景裡加一個項目、再加一個頂層場景,收回時都留在對的章節。
func TestCollapseAfterEdit(t *testing.T) {
	flat, _ := ExpandForEdit(parse(t, chaptersJSON))
	step := flat["steps"].([]any)[0].(map[string]any)
	demo := step["demo"].([]any)
	step["demo"] = append(append(append([]any{}, demo[:2]...), map[string]any{"id": "b2", "say": "插"}), demo[2:]...)
	back, err := Collapse(flat)
	if err != nil {
		t.Fatal(err)
	}
	first := back["chapters"].([]any)[0].(map[string]any)["scenes"].([]any)[0].(map[string]any)
	if n := len(first["content"].([]any)); n != 3 {
		t.Fatalf("插入的項目要併進前一個場景,content=%d", n)
	}
	flat, _ = ExpandForEdit(parse(t, chaptersJSON))
	flat["steps"] = append(flat["steps"].([]any), map[string]any{"wait": 1})
	if _, err := Collapse(flat); err == nil {
		t.Fatal("章節格式加步驟要回錯誤")
	}
}

func TestExpandErrors(t *testing.T) {
	for name, s := range map[string]string{
		"同時有 steps":  `{"chapters":[{"id":"c","scenes":[{"id":"s","content":[{"id":"a"}]}]}],"steps":[]}`,
		"空場景":        `{"chapters":[{"id":"c","scenes":[{"id":"s","content":[]}]}]}`,
		"項目 id 重複":   `{"chapters":[{"id":"c","scenes":[{"id":"s","content":[{"id":"a"},{"id":"a"}]}]}]}`,
		"chapters 空": `{"chapters":[]}`,
	} {
		if _, err := Normalize(parse(t, s)); err == nil {
			t.Errorf("%s:應該回錯誤", name)
		}
	}
}
