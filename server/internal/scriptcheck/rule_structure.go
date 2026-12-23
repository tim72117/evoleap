package scriptcheck

import "fmt"

func init() {
	Register(Rule{
		ID:       "steps-is-array",
		Doc:      "腳本要有 steps 陣列,且每一步是物件",
		Tags:     []string{"structure"},
		Severity: SeverityError,
		Check: func(s *Script) []Issue {
			if _, ok := s.Raw["steps"].([]any); !ok {
				return []Issue{{Path: "steps", Message: "腳本沒有 steps 陣列", Fix: `加上 "steps": [ … ]`}}
			}
			var out []Issue
			for i, st := range s.Steps {
				if _, ok := st.(map[string]any); !ok {
					out = append(out, Issue{Path: fmt.Sprintf("steps[%d]", i), Message: "步驟不是物件", Fix: `步驟要寫成 {"動作": …, "narration": "…"}`})
				}
			}
			return out
		},
	})
	Register(Rule{
		ID:       "step-id-unique",
		Doc:      "步驟 id 與互動點 demo 項目 id 不可重複(學員進度靠 id 記)",
		Tags:     []string{"structure"},
		Severity: SeverityError,
		Check: func(s *Script) []Issue {
			var out []Issue
			seen := map[string]int{}
			eachStep(s, func(i int, step map[string]any) {
				if id, _ := step["id"].(string); id != "" {
					if first, dup := seen[id]; dup {
						out = append(out, Issue{Path: stepPath(i, step), Message: fmt.Sprintf("步驟 id「%s」和 steps[%d] 重複", id, first), Fix: "改成不重複的 id"})
					}
					seen[id] = i
				}
				demoSeen := map[string]int{}
				demo, _ := step["demo"].([]any)
				for di, d := range demo {
					m, _ := d.(map[string]any)
					id, _ := m["id"].(string)
					if id == "" {
						continue
					}
					if first, dup := demoSeen[id]; dup {
						out = append(out, Issue{Path: fmt.Sprintf("%s.demo[%d]", stepPath(i, step), di), Message: fmt.Sprintf("demo 項目 id「%s」和 demo[%d] 重複", id, first), Fix: "改成不重複的 id"})
					}
					demoSeen[id] = di
				}
			})
			return out
		},
	})
}
