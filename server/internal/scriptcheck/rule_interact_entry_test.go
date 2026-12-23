package scriptcheck

import (
	"strings"
	"testing"
)

// 規格範例:launch/0.3 場景 2(AI 面板開著圈提示詞)、claude-code/24-know compare(檔案樹目標)
func entryScript(scenes string) []byte {
	return []byte(`{"title":"t","cast":{"as":{"actor":"ai-assistant","hidden":true},"code":{"actor":"editor"},"ws":{"actor":"editor"}},` +
		`"steps":[{"checkpoint":"試","id":"play","demo":[{"id":"status"},{"id":"k5"}],"scenes":[` + scenes + `]}]}`)
}

const (
	launchStatus = `{"id":"status","interact":true,"from":"status","to":"status","entry":{"flow":[{"show":"as"},{"on":"code","view":"scm"},{"on":"as","aiOpen":true},{"on":"as","asksOn":["changes"]}],"target":"as:ask:changes"},"trigger":["[data-t=\"af:ask:changes\"]"]}`
	knowCompare  = `{"id":"compare","interact":true,"from":"k5","to":"k5","entry":{"flow":[{"on":"as","aiClose":true},{"show":"as"},{"on":"ws","open":"SKILL.md"}],"target":"ws:file:CLAUDE.md"},"trigger":[]}`
)

func TestInteractEntry(t *testing.T) {
	only := Options{Tags: []string{"interactive"}}
	for name, c := range map[string]struct {
		scene string
		rule  string // 空 = 完全沒問題
		sev   Severity
		want  string
	}{
		"合法 entry(launch 場景2)":      {launchStatus, "", "", ""},
		"合法 entry(24-know compare)": {knowCompare, "", "", ""},
		"css 目標只驗語法":                {strings.Replace(knowCompare, `ws:file:CLAUDE.md`, `css:.tree .hot`, 1), "", "", ""},
		"缺 target":                  {strings.Replace(launchStatus, `,"target":"as:ask:changes"`, ``, 1), "interact-entry-missing", SeverityError, "沒有 target"},
		"沒有 entry 也沒 trigger":       {`{"id":"x","interact":true,"from":"a","to":"a"}`, "interact-entry-missing", SeverityError, "可遷移"},
		"未知演員":                      {strings.Replace(launchStatus, `"as:ask:changes"`, `"zz:ask:changes"`, 1), "interact-entry-target-unknown", SeverityError, "不在 cast"},
		"格式無效":                      {strings.Replace(launchStatus, `"as:ask:changes"`, `"changes"`, 1), "interact-entry-target-unknown", SeverityError, "格式無效"},
		"flow 最後關掉演員":               {strings.Replace(launchStatus, `{"on":"as","asksOn":["changes"]}`, `{"hide":"as"}`, 1), "interact-entry-flow-last", SeverityError, "退場"},
		"hidden 演員沒 show":           {strings.Replace(launchStatus, `{"show":"as"},`, ``, 1), "interact-entry-flow-last", SeverityError, "沒有 show"},
		"提示詞目標最後 aiClose":           {strings.Replace(launchStatus, `"aiOpen":true`, `"aiClose":true`, 1), "interact-entry-flow-last", SeverityError, "aiClose"},
		"asksOn 不含目標":               {strings.Replace(launchStatus, `"asksOn":["changes"]}`, `"asksOn":["other"]}`, 1), "interact-entry-flow-last", SeverityError, "不含"},
		"舊格式可遷移":                    {`{"id":"s","interact":true,"from":"a","to":"a","initial":[{"asksOn":["x"],"on":"as"}],"trigger":["[data-t=\"af:ask:x\"]"]}`, "interact-entry-legacy", SeverityWarn, "舊格式"},
		"只有相對切換":                    {strings.Replace(launchStatus, `[{"show":"as"},{"on":"code","view":"scm"},{"on":"as","aiOpen":true},{"on":"as","asksOn":["changes"]}]`, `[{"on":"as","aiToggle":true},{"show":"as"}]`, 1), "", "", ""},
	} {
		t.Run(name, func(t *testing.T) {
			got := run(t, entryScript(c.scene), only)
			if c.rule == "" {
				if name == "只有相對切換" {
					// show 是絕對動作,不報 no-reset(但 aiToggle 不影響提示詞檢查)
					for _, i := range got {
						if i.Rule == "interact-entry-no-reset" {
							t.Fatalf("有絕對動作不該報:%+v", i)
						}
					}
					return
				}
				if len(got) != 0 {
					t.Fatalf("要通過:%+v", got)
				}
				return
			}
			var hit []Issue
			for _, i := range got {
				if i.Rule == c.rule {
					hit = append(hit, i)
				}
			}
			if len(hit) != 1 || hit[0].Severity != c.sev || !strings.Contains(hit[0].Message, c.want) || hit[0].Fix == "" || !strings.HasPrefix(hit[0].Path, "steps[0]#play.scenes[0:") {
				t.Fatalf("要有一筆 %s 含 %q:%+v", c.rule, c.want, got)
			}
			if c.rule == "interact-entry-legacy" && HasError(got) {
				t.Fatalf("舊格式只能是 warn:%+v", got)
			}
		})
	}
}

func TestInteractEntryNoResetAndOldRulesSkip(t *testing.T) {
	rel := `{"id":"r","interact":true,"from":"a","to":"a","entry":{"flow":[{"on":"as","aiToggle":true}],"target":"css:.x"}}`
	got := run(t, entryScript(rel), Options{RuleIDs: []string{"interact-entry-no-reset"}})
	if len(got) != 1 || got[0].Severity != SeverityWarn {
		t.Fatalf("相對切換要 warn:%+v", got)
	}
	// 有 entry 的場景:舊規則略過(trigger 指向不在 asksOn 的提示詞、trigger:[] 都不報)
	odd := `{"id":"o","interact":true,"from":"a","to":"a","entry":{"flow":[{"show":"as"},{"on":"as","aiOpen":true},{"on":"as","asksOn":["a"]}],"target":"as:ask:a"},"initial":{"asksOn":["z"]},"trigger":["[data-t=\"af:ask:q\"]"]}`
	if got := run(t, entryScript(odd), only(t)); len(got) != 0 {
		t.Fatalf("舊規則要略過 entry 場景:%+v", got)
	}
	empty := strings.Replace(odd, `"trigger":["[data-t=\"af:ask:q\"]"]`, `"trigger":[]`, 1)
	if got := run(t, entryScript(empty), only(t)); len(got) != 0 {
		t.Fatalf("trigger [] + entry 不報:%+v", got)
	}
	// 沒有 cast 的腳本不驗演員代號;TargetResolver 擴充點
	nocast := []byte(`{"steps":[{"checkpoint":"c","scenes":[{"id":"s","interact":true,"entry":{"flow":[],"target":"zz:foo"}}]}]}`)
	if got := run(t, nocast, only(t)); len(got) != 0 {
		t.Fatalf("沒 cast 不驗:%+v", got)
	}
	TargetResolver = func(actor, name string) (bool, bool) { return name == "ok", actor == "editor" }
	defer func() { TargetResolver = nil }()
	if got := run(t, entryScript(knowCompare), only(t)); len(got) != 1 || got[0].Rule != "interact-entry-target-unknown" || !strings.Contains(got[0].Message, "沒有宣告") {
		t.Fatalf("resolver 要擋未宣告目標:%+v", got)
	}
}

func only(t *testing.T) Options { t.Helper(); return Options{Tags: []string{"interactive"}} }
