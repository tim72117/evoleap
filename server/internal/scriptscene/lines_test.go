package scriptscene

import (
	"encoding/json"
	"os"
	"reflect"
	"strconv"
	"strings"
	"testing"
)

const lineScript = `{"title":"t","cast":{"as":{"actor":"ai-assistant","props":{}},"web":{"actor":"browser"}},
"speakers":{"narrator":{"via":"narration","voice":true},"user":{"via":"send","to":"as"}},
"page":{"stages":[{"v":"v1","promptsFrom":"dev"}]},
"chapters":[{"id":"c","scenes":[{"id":"dev","interact":true,"entry":{"flow":[{"who":1,"site":"a"}]},"content":[
{"id":"i1","segment":"s","ms":20000,"lines":[
{"who":"narrator","text":"旁白","voice":false},
{"who":"web","do":{"site":"a"}},
{"who":"user","text":"第一段","label":"一","voice":true},
{"who":"as","text":"好","ms":900},
{"who":"as","do":{"thinking":true},"re":"reply","ms":100},
{"who":"user","text":"第二段","label":"二"},
{"who":"web","do":{"site":"b"},"re":"done"},
{"who":"web","do":{"site":"c"},"with":true}]}]}]}]}`

func lineJSON(t *testing.T, s string) map[string]any {
	t.Helper()
	var m map[string]any
	if err := json.Unmarshal([]byte(s), &m); err != nil {
		t.Fatal(err)
	}
	return m
}

func mustJSON(v any) string { b, _ := json.Marshal(v); return string(b) }

func TestLinesExpandAndRoundTrip(t *testing.T) {
	src := lineJSON(t, lineScript)
	flat, err := Expand(src)
	if err != nil {
		t.Fatal(err)
	}
	b := mustJSON(flat)
	for _, want := range []string{
		`"say":"旁白"`, `"voice":false`, `"aiSend":"i1-p1","at":800`, `"aiSend":"i1-p2","at":7800`,
		`"at":7800,"on":"web","site":"c"`, `"asksOn":["i1-p1","i1-p2"]`, `"reply":[{"ms":900,"say":"好"},{"ms":100,"thinking":true}]`,
		`"result":[{"on":"web","site":"b"}]`, `"spoken":[{"at":800,"text":"第一段","who":"user"}]`, `"prompts":["第一段","第二段"]`,
	} {
		if !strings.Contains(b, want) {
			t.Errorf("缺 %s\n%s", want, b)
		}
	}
	edit, err := ExpandForEdit(src)
	if err != nil {
		t.Fatal(err)
	}
	back, err := Collapse(lineJSON(t, mustJSON(edit)))
	if err != nil {
		t.Fatal(err)
	}
	again, err := Expand(lineJSON(t, mustJSON(back)))
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(lineJSON(t, mustJSON(again)), lineJSON(t, b)) {
		t.Errorf("收回再展開不同:\n%s\n%s", mustJSON(again), b)
	}
	if s := mustJSON(back); strings.Contains(s, `"asks"`) || strings.Contains(s, `"say"`) || strings.Contains(s, "_line") {
		t.Errorf("收回後不該有 asks/say/記號: %s", s)
	}
}

// 整組換掉某項目的 lines(MCP 改台詞):舊的提示詞不留、不重複。
func TestLinesReplacedByEdit(t *testing.T) {
	edit, err := ExpandForEdit(lineJSON(t, lineScript))
	if err != nil {
		t.Fatal(err)
	}
	flat := lineJSON(t, mustJSON(edit))
	item := flat["steps"].([]any)[0].(map[string]any)["demo"].([]any)[0].(map[string]any)
	item["lines"] = []any{map[string]any{"who": "user", "text": "新的一句"}}
	back, err := Collapse(flat)
	if err != nil {
		t.Fatal(err)
	}
	out, err := Expand(lineJSON(t, mustJSON(back)))
	if err != nil {
		t.Fatalf("%v\n%s", err, mustJSON(back))
	}
	s := mustJSON(out)
	if strings.Contains(s, "第一段") || !strings.Contains(s, `"asksOn":["i1-p1"]`) {
		t.Errorf("舊台詞還在或選單不對: %s", s)
	}
}

// 轉換工具:LINES_IN=章節格式舊寫法 LINES_OUT=新寫法,印出展開差異。
func TestConvertLines(t *testing.T) {
	in, out := os.Getenv("LINES_IN"), os.Getenv("LINES_OUT")
	if in == "" {
		t.Skip("沒給 LINES_IN")
	}
	raw, err := os.ReadFile(in)
	if err != nil {
		t.Fatal(err)
	}
	old := lineJSON(t, string(raw))
	next, err := RaiseLines(old, lineJSON(t, `{"narrator":{"name":"Lena","via":"narration","voice":true},"user":{"name":"使用者","via":"send","to":"as","voice":false},"as":{"name":"AI","voice":false}}`))
	if err != nil {
		t.Fatal(err)
	}
	b, _ := json.MarshalIndent(next, "", " ")
	if err := os.WriteFile(out, b, 0o600); err != nil {
		t.Fatal(err)
	}
	a, err := Expand(old)
	if err != nil {
		t.Fatal(err)
	}
	c, err := Expand(lineJSON(t, string(b)))
	if err != nil {
		t.Fatal(err)
	}
	n := 0
	var diff func(path string, x, y any)
	diff = func(path string, x, y any) {
		if reflect.DeepEqual(x, y) {
			return
		}
		if xm, ok := x.(map[string]any); ok {
			if ym, ok := y.(map[string]any); ok {
				for k := range xm {
					diff(path+"."+k, xm[k], ym[k])
				}
				for k := range ym {
					if _, ok := xm[k]; !ok {
						diff(path+"."+k, nil, ym[k])
					}
				}
				return
			}
		}
		if xl, ok := x.([]any); ok {
			if yl, ok := y.([]any); ok && len(xl) == len(yl) {
				for i := range xl {
					diff(path+"["+strconv.Itoa(i)+"]", xl[i], yl[i])
				}
				return
			}
		}
		n++
		t.Logf("差異 %s: %.200s → %.200s", path, mustJSON(x), mustJSON(y))
	}
	diff("", lineJSON(t, mustJSON(a)), lineJSON(t, mustJSON(c)))
	t.Logf("差異數 %d", n)
}
