package scriptcheck

import "fmt"

// 浮動工具退避(layout.yield)的起訖檢查:退避是有開始、有結束的一段(true 開始、false 結束,{ "fade": … } 在退避中開關淡化)。
// 範圍:頂層步驟(到下一個 checkpoint 為止)與每個 checkpoint 自己的 demo[].do[](依序);scenes 的 initial/entry 是進場的絕對狀態、
// 場景結束前端會自動結束退避,不參與這條規則。兩條都是警告(仍可通過):
//
//	yield-unclosed:開了沒有在同一個範圍內關閉(場景結束雖會自動結束,仍建議寫 false)
//	yield-unopened:關閉(或開關淡化)之前沒有開啟
func init() {
	for _, r := range []struct{ id, doc string }{
		{"yield-unclosed", "layout.yield 開了(true)卻沒有在同一個 checkpoint(或頂層段落)內關閉(false);場景結束雖會自動結束,仍建議明寫"},
		{"yield-unopened", "layout.yield 關閉(false)或開關淡化({ fade })之前沒有開啟(true)"},
	} {
		r := r
		Register(Rule{ID: r.id, Doc: r.doc, Tags: []string{"structure"}, Severity: SeverityWarn, Check: func(s *Script) []Issue { return yieldIssues(s)[r.id] }})
	}
}

type yieldScope struct {
	open     bool
	openPath string
	out      map[string][]Issue
}

func (sc *yieldScope) feed(v any, path string) {
	switch x := v.(type) {
	case bool:
		if x {
			sc.open, sc.openPath = true, path
			return
		}
		if !sc.open {
			sc.out["yield-unopened"] = append(sc.out["yield-unopened"], Issue{Path: path, Message: "layout.yield 關閉前沒有開啟", Fix: `先在前面寫 { "layout": { "yield": true } }`})
		}
		sc.open = false
	case map[string]any:
		if _, ok := x["fade"]; ok && !sc.open {
			sc.out["yield-unopened"] = append(sc.out["yield-unopened"], Issue{Path: path, Message: "layout.yield 的淡化開關前沒有開啟退避", Fix: `先在前面寫 { "layout": { "yield": true } }`})
		}
	}
}

func (sc *yieldScope) end() {
	if sc.open {
		sc.out["yield-unclosed"] = append(sc.out["yield-unclosed"], Issue{Path: sc.openPath, Message: "layout.yield 開了沒有在同一個 checkpoint 內關閉", Fix: `在這段結束前寫 { "layout": { "yield": false } }(場景結束雖會自動結束退避,仍建議明寫)`})
	}
	sc.open = false
}

func yieldOf(step map[string]any) (any, bool) {
	ly, ok := step["layout"].(map[string]any)
	if !ok {
		return nil, false
	}
	v, has := ly["yield"]
	return v, has
}

func yieldIssues(s *Script) map[string][]Issue {
	out := map[string][]Issue{}
	top := &yieldScope{out: out}
	eachStep(s, func(i int, st map[string]any) {
		p := stepPath(i, st)
		if _, isCp := st["checkpoint"]; isCp {
			top.end()
			cp := &yieldScope{out: out}
			demos, _ := st["demo"].([]any)
			for di, d := range demos {
				dm, _ := d.(map[string]any)
				dos, _ := dm["do"].([]any)
				for oi, o := range dos {
					om, _ := o.(map[string]any)
					if v, has := yieldOf(om); has {
						cp.feed(v, fmt.Sprintf("%s.demo[%d].do[%d].layout.yield", p, di, oi))
					}
				}
			}
			cp.end()
			return
		}
		if v, has := yieldOf(st); has {
			top.feed(v, p+".layout.yield")
		}
	})
	top.end()
	return out
}
