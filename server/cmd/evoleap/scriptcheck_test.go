package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"strings"
	"testing"

	"github.com/tim72117/evoleap/internal/scriptcheck"
)

const (
	goodScript = `{"steps":[{"checkpoint":"c","id":"p","demo":[{"id":"a"}],"scenes":[{"id":"s","from":"a","to":"a","interact":true,"entry":{"flow":[{"on":"as","aiOpen":true},{"on":"as","asksOn":["x"]}],"target":"as:ask:x"}}]}]}`
	badScript  = `{"steps":[{"checkpoint":"c","id":"p","demo":[{"id":"a"}],"scenes":[{"id":"s","from":"a","to":"a","interact":true}]}]}`
)

func src(name, body string) checkSource {
	return checkSource{name: name, load: func() ([]byte, error) { return []byte(body), nil }}
}

func TestScriptCheckJSONOutput(t *testing.T) {
	var out bytes.Buffer
	code := runScriptCheck(&out, []checkSource{src("good.json", goodScript), src("bad.json", badScript)}, scriptcheck.Options{Tags: []string{"interactive"}}, true)
	if code != 1 {
		t.Fatalf("有 error 結束碼要 1,得 %d", code)
	}
	var got struct {
		Results []struct {
			Source string
			Issues []struct{ Rule, Severity, Path, Message, Fix string }
		}
		Summary checkSummary
	}
	if err := json.Unmarshal(out.Bytes(), &got); err != nil {
		t.Fatalf("要是合法 JSON:%v\n%s", err, out.String())
	}
	if len(got.Results) != 2 || len(got.Results[0].Issues) != 0 || len(got.Results[1].Issues) != 1 {
		t.Fatalf("結果:%+v", got.Results)
	}
	is := got.Results[1].Issues[0]
	if is.Rule != "interact-entry-missing" || is.Severity != "error" || is.Path != "steps[0]#p.scenes[0:s]" || is.Fix == "" {
		t.Fatalf("issue:%+v", is)
	}
	if got.Summary.Scripts != 2 || got.Summary.Errors != 1 {
		t.Fatalf("summary:%+v", got.Summary)
	}
}

func TestScriptCheckExitCodesAndText(t *testing.T) {
	var out bytes.Buffer
	if code := runScriptCheck(&out, []checkSource{src("good.json", goodScript)}, scriptcheck.Options{}, false); code != 0 || !strings.Contains(out.String(), "✓ good.json") {
		t.Fatalf("通過:%d %s", code, out.String())
	}
	out.Reset()
	if code := runScriptCheck(&out, []checkSource{src("bad.json", badScript)}, scriptcheck.Options{}, false); code != 1 || !strings.Contains(out.String(), "interact-entry-missing") || !strings.Contains(out.String(), "修法:") {
		t.Fatalf("失敗:%d %s", code, out.String())
	}
	// 只有 warn:結束碼 0;-severity error 時 warn 不出現
	warnOnly := `{"steps":[{"narration":""}]}`
	out.Reset()
	if code := runScriptCheck(&out, []checkSource{src("w.json", warnOnly)}, scriptcheck.Options{}, false); code != 0 || !strings.Contains(out.String(), "1 個 warn") {
		t.Fatalf("warn:%d %s", code, out.String())
	}
	out.Reset()
	runScriptCheck(&out, []checkSource{src("w.json", warnOnly)}, scriptcheck.Options{MinSeverity: scriptcheck.SeverityError}, false)
	if !strings.Contains(out.String(), "0 個 warn") {
		t.Fatalf("門檻 error:%s", out.String())
	}
	// 讀取失敗結束碼 1;-all 時不是腳本的檔略過
	out.Reset()
	fail := checkSource{name: "x.json", load: func() ([]byte, error) { return nil, errors.New("HTTP 404") }}
	if code := runScriptCheck(&out, []checkSource{fail}, scriptcheck.Options{}, false); code != 1 || !strings.Contains(out.String(), "讀取失敗") {
		t.Fatalf("讀取失敗:%d %s", code, out.String())
	}
	out.Reset()
	voice := src("a.voice.json", `{"clips":{}}`)
	voice.quiet = true
	if code := runScriptCheck(&out, []checkSource{voice}, scriptcheck.Options{}, false); code != 0 || !strings.Contains(out.String(), "略過 1") {
		t.Fatalf("略過:%d %s", code, out.String())
	}
}

func TestScriptCheckList(t *testing.T) {
	var out bytes.Buffer
	listChecks(&out, true)
	var got struct {
		Rules []struct{ ID string }
		Tags  []struct{ Name string }
	}
	if err := json.Unmarshal(out.Bytes(), &got); err != nil || len(got.Rules) < 4 || len(got.Tags) < 6 {
		t.Fatalf("list json:%v %s", err, out.String())
	}
	var l listFlag
	_ = l.Set("a,b")
	_ = l.Set("c")
	if strings.Join(l, "|") != "a|b|c" {
		t.Fatalf("listFlag:%v", l)
	}
}
