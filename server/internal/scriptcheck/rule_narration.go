package scriptcheck

import (
	"fmt"
	"strings"
)

func init() {
	Register(Rule{
		ID:       "narration-is-text",
		Doc:      "narration 寫了就要是非空字串",
		Tags:     []string{"narration"},
		Severity: SeverityWarn,
		Check: func(s *Script) []Issue {
			var out []Issue
			eachStep(s, func(i int, step map[string]any) {
				v, has := step["narration"]
				if !has {
					return
				}
				if t, ok := v.(string); !ok || strings.TrimSpace(t) == "" {
					out = append(out, Issue{Path: fmt.Sprintf("%s.narration", stepPath(i, step)), Message: "narration 不是非空字串", Fix: "寫成字串,或整個欄位拿掉"})
				}
			})
			return out
		},
	})
}
