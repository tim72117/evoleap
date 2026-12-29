package scriptcheck

import (
	"fmt"
	"strings"
)

func init() {
	Register(Rule{
		ID:       "scene-structure",
		Doc:      "腳本頂層 scenes(通用場景)要能分配回步驟:id 不重複、from/to 是 demo 項目 id 且在同一個步驟、被場景指到的 demo 項目 id 不跨步驟重複",
		Tags:     []string{"structure"},
		Severity: SeverityError,
		Check: func(s *Script) []Issue {
			if s.SceneErr == nil {
				return nil
			}
			return []Issue{{
				Path:    sceneErrPath(s),
				Message: s.SceneErr.Error(),
				Fix:     `頂層 scenes 的 from、to 要填同一個步驟 demo 裡的項目 id(被指到的 id 不可跨步驟重複),場景 id 也不可重複;要跨步驟就拆成兩個場景,例如 {"id":"s1","from":"a","to":"b"}`,
			}}
		},
	})
}

// sceneErrPath 盡量把 Normalize 的錯誤指到頂層場景:訊息裡「id」對得上哪個場景就指它(scenes[0:id]),
// 對不上(整體問題)就指 scenes。
func sceneErrPath(s *Script) string {
	top, _ := s.Raw["scenes"].([]any)
	msg := s.SceneErr.Error()
	// 由後往前找:id 重複時,指到後出現的那個
	for i := len(top) - 1; i >= 0; i-- {
		x := top[i]
		m, ok := x.(map[string]any)
		if !ok {
			if strings.Contains(msg, "每一項必須是物件") {
				return fmt.Sprintf("scenes[%d]", i)
			}
			continue
		}
		id, _ := m["id"].(string)
		if id == "" {
			if strings.Contains(msg, "缺 id") {
				return fmt.Sprintf("scenes[%d]", i)
			}
			continue
		}
		if strings.Contains(msg, "「"+id+"」") && strings.Contains(msg, "場景") {
			return fmt.Sprintf("scenes[%d:%s]", i, id)
		}
	}
	return "scenes"
}
