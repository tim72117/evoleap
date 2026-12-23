package scriptcheck

import "testing"

func TestYieldBalanceRules(t *testing.T) {
	mk := func(steps string) []byte { return []byte(`{"cast":{` + castChat + `},"steps":[` + steps + `]}`) }
	cp := func(do string) string {
		return `{"checkpoint":"x","id":"k","live":true,"demo":[{"id":"a","do":[` + do + `]}]}`
	}
	y := func(v string) string { return `{"layout":{"yield":` + v + `}}` }
	for name, c := range map[string]struct {
		steps, rule, path string
	}{
		"頂層開關成對通過": {y("true") + "," + y(`{"fade":true}`) + "," + y("false"), "yield-unclosed", ""},
		"頂層沒關":     {y("true"), "yield-unclosed", "steps[0].layout.yield"},
		"頂層沒關但遇到 checkpoint 才結束段落": {y("true") + "," + cp(""), "yield-unclosed", "steps[0].layout.yield"},
		"checkpoint 內成對通過":         {cp(y("true") + "," + y("false")), "yield-unclosed", ""},
		"checkpoint 內沒關":           {cp(y("true")), "yield-unclosed", "steps[0]#k.demo[0].do[0].layout.yield"},
		"關閉前沒開":                    {y("false"), "yield-unopened", "steps[0].layout.yield"},
		"淡化前沒開":                    {y(`{"fade":true}`), "yield-unopened", "steps[0].layout.yield"},
		"淡化在退避中通過":                 {y("true") + "," + y(`{"fade":false}`) + "," + y("false"), "yield-unopened", ""},
		"checkpoint 範圍各自獨立":        {cp(y("true")) + "," + cp(y("false")), "yield-unopened", "steps[1]#k.demo[0].do[0].layout.yield"},
		"沒寫 yield 的舊腳本":            {cp(`{"show":"c"}`), "yield-unclosed", ""},
	} {
		t.Run(name, func(t *testing.T) {
			got := runRule(t, mk(c.steps), c.rule)
			if c.path == "" {
				if len(got) != 0 {
					t.Fatalf("要通過:%+v", got)
				}
				return
			}
			if len(got) != 1 || got[0].Path != c.path || got[0].Severity != SeverityWarn {
				t.Fatalf("要 1 筆警告在 %s:%+v", c.path, got)
			}
		})
	}
}
