package scriptcheck

import (
	"fmt"
	"regexp"
	"slices"
	"strings"
)

// 互動場景的提示呼吸(前端 .attend-ring,見 web/src/studio/interactive/attend.ts):
// 進入互動場景(scenes[].interact: true)時,播放器先圈場景的 trigger(觸發互動的按鈕),
// trigger 還沒出現才退回演員自己的共用目標(依畫面狀態而定,腳本看不出來)。
// 所以腳本裡「這個場景要提示哪裡」的唯一欄位是 scenes[].trigger:沒寫,進場就沒有指定的提示。
//
// 沒寫 scenes 的舊課(用 segment 當互動區間)沒有這個欄位可寫,提示完全靠演員的 DOM,靜態看不出來,規則略過。
func init() {
	Register(Rule{
		ID:       "interact-scene-needs-attend",
		Doc:      "互動場景(scenes 裡 interact:true,沒有 entry 的舊格式)用 trigger 指定提示呼吸圈住的按鈕;trigger 指向的 AI 提示詞至少一個要在場景開場 asksOn 裡",
		Tags:     []string{"interactive"},
		Severity: SeverityError,
		Check:    checkInteractAttend,
	})
	Register(Rule{
		ID:       "interact-scene-empty-trigger",
		Doc:      "互動場景 trigger 寫 [](沒有按鈕觸發):提示呼吸只剩演員內建目標(data-attend、.hot…),靜態看不出來,提醒用 e2e 確認",
		Tags:     []string{"interactive"},
		Severity: SeverityWarn,
		Check:    checkEmptyTrigger,
	})
}

const triggerExample = `"trigger": ["[data-t=\"af:ask:<提示詞id>\"]"]  // 同時在 initial 寫 {"asksOn":["<提示詞id>"],"on":"as"}`

var askTrigger = regexp.MustCompile(`af:ask:([A-Za-z0-9_-]+)`)

func checkInteractAttend(s *Script) []Issue {
	var out []Issue
	eachStep(s, func(i int, step map[string]any) {
		if _, ok := step["checkpoint"]; !ok {
			return
		}
		scenes, _ := step["scenes"].([]any)
		for si, raw := range scenes {
			sc, ok := raw.(map[string]any)
			if !ok || sc["interact"] != true || hasEntry(sc) {
				continue // 有 entry 的場景改走 interact-entry-*
			}
			id, _ := sc["id"].(string)
			path := fmt.Sprintf("%s.scenes[%d:%s]", stepPath(i, step), si, id)
			title := strings.TrimSpace(strOf(sc["title"]))
			if title != "" {
				title += ","
			}
			who := fmt.Sprintf("互動場景「%s」(%s第 %d 個步驟的互動點 %s)", id, title, i, strOf(step["id"]))
			bad := func(msg, fix string) {
				out = append(out, Issue{Path: path, Message: who + msg, Fix: fix})
			}
			trig, has := sc["trigger"]
			if !has {
				continue // 沒 entry 也沒 trigger:由 interact-entry-missing(error)處理
			}
			list, ok := toStrings(trig)
			if !ok {
				bad("的 trigger 要是 CSS 選擇器字串或字串清單(不能空字串)", "改成 "+triggerExample)
				continue
			}
			if len(list) == 0 {
				continue // trigger: [] 由 interact-scene-empty-trigger(warn)處理
			}
			// 指向 AI 提示詞(af:ask:<id>)時,場景開場要真的把它放出來(asksOn),否則進場圈不到
			asks, declared := lastAsksOn(sc["initial"])
			var ids []string
			for _, sel := range list {
				if m := askTrigger.FindStringSubmatch(sel); m != nil {
					ids = append(ids, m[1])
				}
			}
			// trigger 常列一串提示詞(後面的在前面的問完才出現),所以只要第一批裡有一個在 asksOn 就算有圈得到的
			if declared && len(ids) == len(list) && !slices.ContainsFunc(ids, func(id string) bool { return slices.Contains(asks, id) }) {
				bad(fmt.Sprintf("的 trigger 指向提示詞 %v,但 initial 的 asksOn 是 %v,進場時沒有任何一個圈得到", ids, asks),
					fmt.Sprintf(`在 initial 的 asksOn 放進第一個要問的提示詞:{"asksOn":["%s"],"on":"as"}`, ids[0]))
			}
		}
	})
	return out
}

func strOf(v any) string { s, _ := v.(string); return s }

// toStrings 把字串或字串清單轉成清單;有非字串或空字串時 ok=false。
func toStrings(v any) ([]string, bool) {
	switch x := v.(type) {
	case string:
		return []string{x}, strings.TrimSpace(x) != ""
	case []any:
		out := []string{}
		for _, e := range x {
			s, isStr := e.(string)
			if !isStr || strings.TrimSpace(s) == "" {
				return nil, false
			}
			out = append(out, s)
		}
		return out, true
	}
	return nil, false
}

// lastAsksOn 找場景 initial(動作或動作清單)裡最後一個 asksOn;declared=false 表示沒寫。
func lastAsksOn(initial any) (ids []string, declared bool) {
	var actions []any
	switch x := initial.(type) {
	case []any:
		actions = x
	case map[string]any:
		actions = []any{x}
	}
	for _, a := range actions {
		m, _ := a.(map[string]any)
		if v, ok := m["asksOn"].([]any); ok {
			declared, ids = true, nil
			for _, e := range v {
				if s, ok := e.(string); ok {
					ids = append(ids, s)
				}
			}
		}
	}
	return ids, declared
}

func checkEmptyTrigger(s *Script) []Issue {
	var out []Issue
	eachStep(s, func(i int, step map[string]any) {
		scenes, _ := step["scenes"].([]any)
		for si, raw := range scenes {
			sc, ok := raw.(map[string]any)
			if !ok || sc["interact"] != true || hasEntry(sc) {
				continue
			}
			if list, isList := sc["trigger"].([]any); isList && len(list) == 0 {
				id := strOf(sc["id"])
				out = append(out, Issue{
					Path:    fmt.Sprintf("%s.scenes[%d:%s]", stepPath(i, step), si, id),
					Message: fmt.Sprintf("互動場景「%s」的 trigger 是 [],進入互動的提示呼吸只能靠演員內建目標(演示網頁的 data-attend、.hot,或 AI 工具鈕),腳本裡看不出有沒有", id),
					Fix:     "能指定按鈕就寫 trigger 選擇器;確定只靠演員內建目標,用 COURSE=… npm run e2e:course 確認進場有 .attend-ring",
				})
			}
		}
	})
	return out
}
