package main

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestBuildOutline(t *testing.T) {
	src := `{"title":"T","lesson":"1.1","stage":"flat",
	"cast":{"ws":{"actor":"ai-float","hidden":true},"arch":{"actor":"arch-map"}},
	"phases":[{"label":"甲","from":"p"},{"label":"乙","from":"p/i2"}],
	"steps":[
	 {"show":"arch","narration":"這是一段很長很長很長很長很長很長很長很長很長很長的旁白文字"},
	 {"light":"phone","tone":"bad","narration":"短"},
	 {"checkpoint":"x","id":"p","options":[{"label":"完成","steps":[]}],
	  "demo":[{"id":"i0","say":"哈囉","ms":400,"do":[{"aiOpen":true}]},{"id":"i1","say":"再見"}]}
	]}`
	o, err := buildOutline([]byte(src), 10)
	if err != nil {
		t.Fatal(err)
	}
	if len(o.Steps) != 3 || len(o.Steps[2].Demo) != 2 {
		t.Fatalf("結構不對:%+v", o)
	}
	if got := o.Steps[0].Action; got != "show=arch" {
		t.Errorf("動作 = %q", got)
	}
	if got := o.Steps[1].Action; got != "light=phone tone=bad" {
		t.Errorf("動作順序應照 JSON 出現順序,拿到 %q", got)
	}
	if !strings.HasSuffix(o.Steps[0].Narration, "…") {
		t.Errorf("旁白應被截斷:%q", o.Steps[0].Narration)
	}
	if !strings.Contains(o.Steps[2].Action, "options[1]") || o.Steps[2].ID != "p" {
		t.Errorf("檢查點 = %+v", o.Steps[2])
	}
	d := o.Steps[2].Demo[0]
	if d.ID != "i0" || d.Narration != "哈囉" || d.Action != "do[…]" {
		t.Errorf("demo = %+v", d)
	}
	text := o.text()
	for _, want := range []string{"# T | lesson 1.1 | stage=flat | 3 步", "ws(ai-float,hidden) arch(arch-map)", "甲→p | 乙→p/i2", "2 #p", "2.1 #i1"} {
		if !strings.Contains(text, want) {
			t.Errorf("文字大綱缺 %q:\n%s", want, text)
		}
	}
}

func TestBuildOutlineBadInput(t *testing.T) {
	if _, err := buildOutline([]byte(`[1]`), 30); err == nil {
		t.Error("非物件應報錯")
	}
	if _, err := buildOutline([]byte(`{"steps":3}`), 30); err == nil {
		t.Error("steps 不是陣列應報錯")
	}
}

func TestOutlineSayNotDuplicated(t *testing.T) {
	// 動作本身是 say(旁白取自 say)時,動作裡不再重複列一次;有 narration 時 say 仍是動作
	src := `{"steps":[
	 {"on":"claude","say":"你好"},
	 {"on":"claude","say":"動作","narration":"旁白"}
	]}`
	o, err := buildOutline([]byte(src), 30)
	if err != nil {
		t.Fatal(err)
	}
	if a := o.Steps[0]; a.Action != "@claude" || a.Narration != "你好" {
		t.Errorf("step0 = %+v", a)
	}
	if a := o.Steps[1]; a.Action != "@claude say=動作" || a.Narration != "旁白" {
		t.Errorf("step1 = %+v", a)
	}
}

func TestOutlineNestedCounts(t *testing.T) {
	src := `{"steps":[
	 {"checkpoint":"q","options":[{"label":"甲","steps":[{"card":"a"},{"card":"b"}]},{"label":"乙","steps":[]}],
	  "skip":{"label":"看答案","steps":[{"card":"c"}]}},
	 {"checkpoint":"r","skip":false,"interact":{"spots":[{"steps":[{"x":1},{"x":2}]},{"steps":[{"x":3}]}]}}
	]}`
	o, err := buildOutline([]byte(src), 30)
	if err != nil {
		t.Fatal(err)
	}
	if got, want := o.Steps[0].Action, "checkpoint=q options[2](共 2 步) skip(1 步)"; got != want {
		t.Errorf("step0 = %q, want %q", got, want)
	}
	if got, want := o.Steps[1].Action, "checkpoint=r skip=false interact(spots 2,共 3 步)"; got != want {
		t.Errorf("step1 = %q, want %q", got, want)
	}
}

func TestOutlineNarrationLength(t *testing.T) {
	src := `{"steps":[{"show":"a","narration":"一二三四五六七八九十"}]}`
	full, _ := buildOutline([]byte(src), 0)
	if full.Steps[0].Narration != "一二三四五六七八九十" {
		t.Errorf("n=0 應顯示全文:%q", full.Steps[0].Narration)
	}
	short, _ := buildOutline([]byte(src), 3)
	if short.Steps[0].Narration != "一二三…" {
		t.Errorf("n=3 = %q", short.Steps[0].Narration)
	}
	neg, _ := buildOutline([]byte(src), -1)
	if neg.Steps[0].Narration != "一二三四五六七八九十" {
		t.Errorf("n<0 也應顯示全文:%q", neg.Steps[0].Narration)
	}
}

func TestOutlineJSONShape(t *testing.T) {
	o, _ := buildOutline([]byte(`{"title":"T","cast":{},"steps":[{"show":"a","ms":500}]}`), 30)
	b, err := json.Marshal(o)
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{`"title":"T"`, `"cast":[]`, `"index":"0"`, `"action":"show=a"`, `"ms":500`} {
		if !strings.Contains(string(b), want) {
			t.Errorf("JSON 缺 %s:%s", want, b)
		}
	}
	if strings.Contains(string(b), `"demo"`) || strings.Contains(string(b), `"id"`) {
		t.Errorf("沒有的欄位不該輸出:%s", b)
	}
}
