package scriptscene

import (
	"encoding/json"
	"strings"
	"testing"
)

func parse(t *testing.T, s string) map[string]any {
	t.Helper()
	var m map[string]any
	if err := json.Unmarshal([]byte(s), &m); err != nil {
		t.Fatal(err)
	}
	return m
}

func TestNormalizeMovesTopLevelScenes(t *testing.T) {
	in := parse(t, `{"scenes":[{"id":"s2","from":"b1","to":"b2"}],"steps":[{"checkpoint":"c1","demo":[{"id":"a1"}],"scenes":[{"id":"s1","from":"a1","to":"a1"}]},{"checkpoint":"c2","demo":[{"id":"b1"},{"id":"b2"}]}]}`)
	out, err := Normalize(in)
	if err != nil {
		t.Fatal(err)
	}
	if _, has := out["scenes"]; has {
		t.Fatal("頂層 scenes 應被移除")
	}
	b, _ := json.Marshal(out)
	if !strings.Contains(string(b), `"checkpoint":"c2","demo":[{"id":"b1"},{"id":"b2"}],"scenes":[{"from":"b1","id":"s2","to":"b2"}]`) && !strings.Contains(string(b), `"scenes":[{"from":"b1","id":"s2","to":"b2"}]`) {
		t.Fatalf("場景沒分配到第 2 步: %s", b)
	}
	if _, has := in["scenes"]; !has {
		t.Fatal("不可改動輸入")
	}
}

func TestNormalizeNoTopLevelReturnsSame(t *testing.T) {
	in := parse(t, `{"steps":[]}`)
	out, err := Normalize(in)
	if err != nil || len(out) != len(in) {
		t.Fatal(out, err)
	}
}

func TestNormalizeErrors(t *testing.T) {
	cases := map[string]string{
		"跨步驟":    `{"scenes":[{"id":"s","from":"a1","to":"b1"}],"steps":[{"demo":[{"id":"a1"}]},{"demo":[{"id":"b1"}]}]}`,
		"找不到":    `{"scenes":[{"id":"s","from":"x","to":"x"}],"steps":[{"demo":[{"id":"a1"}]}]}`,
		"缺 id":   `{"scenes":[{"from":"a1","to":"a1"}],"steps":[{"demo":[{"id":"a1"}]}]}`,
		"id 重複":  `{"scenes":[{"id":"s","from":"a1","to":"a1"}],"steps":[{"demo":[{"id":"a1"}],"scenes":[{"id":"s","from":"a1","to":"a1"}]}]}`,
		"demo 重複": `{"scenes":[{"id":"s","from":"a1","to":"a1"}],"steps":[{"demo":[{"id":"a1"}]},{"demo":[{"id":"a1"}]}]}`,
	}
	for name, js := range cases {
		if _, err := Normalize(parse(t, js)); err == nil {
			t.Errorf("%s 應報錯", name)
		}
	}
}

func TestNormalizeDuplicateIDNotReferencedPasses(t *testing.T) {
	// 複製互動點:步驟 1、2 都有 id「x」,但場景只指到 a1/b1
	in := parse(t, `{"scenes":[{"id":"s1","from":"a1","to":"a1"}],"steps":[{"demo":[{"id":"a1"},{"id":"x"}]},{"demo":[{"id":"x"},{"id":"b1"}]}]}`)
	out, err := Normalize(in)
	if err != nil {
		t.Fatalf("沒被場景指到的重複 id 應放行: %v", err)
	}
	b, _ := json.Marshal(out)
	if !strings.Contains(string(b), `"scenes":[{"from":"a1","id":"s1","to":"a1"}]`) {
		t.Fatalf("場景沒分配到第 1 步: %s", b)
	}
}

func TestNormalizeDuplicateIDReferencedFails(t *testing.T) {
	in := parse(t, `{"scenes":[{"id":"s1","from":"x","to":"b1"}],"steps":[{"demo":[{"id":"x"}]},{"demo":[{"id":"x"},{"id":"b1"}]}]}`)
	_, err := Normalize(in)
	if err == nil {
		t.Fatal("被場景指到的重複 id 應報錯")
	}
	for _, want := range []string{"s1", "from", "「x」", "第 1 步", "第 2 步"} {
		if !strings.Contains(err.Error(), want) {
			t.Fatalf("錯誤訊息缺「%s」: %v", want, err)
		}
	}
	in = parse(t, `{"scenes":[{"id":"s9","from":"a1","to":"x"}],"steps":[{"demo":[{"id":"a1"},{"id":"x"}]},{"demo":[{"id":"x"}]}]}`)
	if _, err := Normalize(in); err == nil || !strings.Contains(err.Error(), "to") {
		t.Fatalf("to 指到重複 id 應報錯並指出 to: %v", err)
	}
}
