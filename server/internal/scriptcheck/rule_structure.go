package scriptcheck

import (
	"fmt"
	"slices"
	"strings"
)

// coverArts 是課前封面可用的內建插圖代號(與 web/src/live/cover.ts 的 COVER_ART_NAMES 同步)
var coverArts = []string{"kids-tree"}

// coverFields 是 cover 可寫的欄位
var coverFields = []string{"art", "label", "title", "subtitle", "play"}

func init() {
	Register(Rule{
		ID:       "cover-valid",
		Doc:      "課前封面 cover(選填)要是物件:art 必填且是內建插圖代號,label、title、subtitle、play 選填且是文字,不認得的欄位報錯",
		Tags:     []string{"structure"},
		Severity: SeverityError,
		Check: func(s *Script) []Issue {
			raw, has := s.Raw["cover"]
			if !has {
				return nil
			}
			c, ok := raw.(map[string]any)
			if !ok {
				return []Issue{{Path: "cover", Message: "cover 不是物件", Fix: `寫成 {"art": "kids-tree", "label": "第 0.2 課", "subtitle": "一句話"}`}}
			}
			var out []Issue
			art, _ := c["art"].(string)
			if art == "" {
				out = append(out, Issue{Path: "cover.art", Message: "cover 沒有 art(插圖代號)", Fix: "art 寫內建插圖代號:" + strings.Join(coverArts, "、")})
			} else if !slices.Contains(coverArts, art) {
				out = append(out, Issue{Path: "cover.art", Message: fmt.Sprintf("沒有「%s」這張封面插圖", art), Fix: "可用的插圖:" + strings.Join(coverArts, "、")})
			}
			// 依 coverFields 順序,其餘不認得的欄位排序後接在後面,回報順序固定
			keys := make([]string, 0, len(c))
			for _, k := range coverFields {
				if _, ok := c[k]; ok {
					keys = append(keys, k)
				}
			}
			var extra []string
			for k := range c {
				if !slices.Contains(coverFields, k) {
					extra = append(extra, k)
				}
			}
			slices.Sort(extra)
			keys = append(keys, extra...)
			for _, k := range keys {
				v := c[k]
				if !slices.Contains(coverFields, k) {
					out = append(out, Issue{Path: "cover." + k, Message: "cover 不認得的欄位", Fix: "cover 只有 " + strings.Join(coverFields, "、")})
				} else if _, isStr := v.(string); !isStr {
					out = append(out, Issue{Path: "cover." + k, Message: "要寫成文字", Fix: "改成字串"})
				}
			}
			return out
		},
	})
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
