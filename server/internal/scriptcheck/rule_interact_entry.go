package scriptcheck

import (
	"fmt"
	"strings"
)

// 互動場景「進場啟動流程」(scenes[].entry,規格 spec-interact-entry-flow.md):
//
//	"entry": {"flow":[{"show":"as"},{"on":"as","aiOpen":true},{"on":"as","asksOn":["changes"]}],
//	          "target":"as:ask:changes"}      // 或陣列;"<演員代號>:<目標名>" / "css:<選擇器>"
//
// 有 entry 的場景只走這裡的規則;沒有 entry 的舊格式走 interact-entry-legacy(warn)與 interact-scene-needs-attend。
func init() {
	Register(Rule{
		ID:       "interact-entry-missing",
		Doc:      "互動場景(interact:true)必須有 entry.target(進場提示呼吸停在哪);連舊格式 trigger 也沒有(沒有可遷移來源)才算缺",
		Tags:     []string{"interactive"},
		Severity: SeverityError,
		Check:    checkEntryMissing,
	})
	Register(Rule{
		ID:       "interact-entry-target-unknown",
		Doc:      "entry.target 的格式要是 <演員代號>:<目標名> 或 css:<選擇器>,演員代號要在 cast 裡(目標名是否被演員宣告,依 TargetResolver 資料來源)",
		Tags:     []string{"interactive"},
		Severity: SeverityError,
		Check:    checkEntryTargetUnknown,
	})
	Register(Rule{
		ID:       "interact-entry-flow-last",
		Doc:      "entry.flow 做完後,target 所屬演員要處於可見狀態:cast 隱藏的要有 show,最後不能 hide 掉,提示詞目標最後不能 aiClose、asksOn 要含該提示詞",
		Tags:     []string{"interactive"},
		Severity: SeverityError,
		Check:    checkEntryFlowLast,
	})
	Register(Rule{
		ID:       "interact-entry-legacy",
		Doc:      "互動場景還是舊格式(只有 initial/trigger、沒有 entry):載入時會自動遷移,但請逐課補上 entry.flow + entry.target",
		Tags:     []string{"interactive"},
		Severity: SeverityWarn,
		Check:    checkEntryLegacy,
	})
	Register(Rule{
		ID:       "interact-entry-no-reset",
		Doc:      "entry.flow 全是相對切換(toggle…)沒有絕對狀態:進場每次重跑,會被前一場景的狀態影響",
		Tags:     []string{"interactive"},
		Severity: SeverityWarn,
		Check:    checkEntryNoReset,
	})
}

// TargetResolver 是目標名稱驗證的資料來源擴充點(例如之後由 INTERFACE.md 產生的 attendTargets)。
// 回傳 known=false 表示該演員沒有宣告清單(不驗);known=true 時 ok 表示名稱有宣告。預設 nil = 不驗名稱。
var TargetResolver func(actorType, name string) (ok, known bool)

func hasEntry(sc map[string]any) bool { _, ok := sc["entry"]; return ok }

// eachInteractScene 走過所有 interact:true 的場景。
func eachInteractScene(s *Script, f func(path, id string, sc map[string]any)) {
	eachStep(s, func(i int, step map[string]any) {
		scenes, _ := step["scenes"].([]any)
		for si, raw := range scenes {
			sc, ok := raw.(map[string]any)
			if !ok || sc["interact"] != true {
				continue
			}
			id := strOf(sc["id"])
			f(fmt.Sprintf("%s.scenes[%d:%s]", stepPath(i, step), si, id), id, sc)
		}
	})
}

// entryTargets 取出 entry.target(字串或字串清單);ok=false 表示沒有或格式錯。
func entryTargets(sc map[string]any) ([]string, bool) {
	e, _ := sc["entry"].(map[string]any)
	if e == nil {
		return nil, false
	}
	t, has := e["target"]
	if !has {
		return nil, false
	}
	list, ok := toStrings(t)
	return list, ok && len(list) > 0
}

// migratable:舊格式有 trigger 可推導(非空),載入時可自動遷移成 entry。
func migratable(sc map[string]any) bool {
	list, ok := toStrings(sc["trigger"])
	return ok && len(list) > 0
}

func checkEntryMissing(s *Script) []Issue {
	var out []Issue
	eachInteractScene(s, func(path, id string, sc map[string]any) {
		if hasEntry(sc) {
			if _, ok := entryTargets(sc); !ok {
				out = append(out, Issue{Path: path,
					Message: fmt.Sprintf("互動場景「%s」的 entry 沒有 target(或不是字串/字串清單),進場提示呼吸不知道要停在哪", id),
					Fix:     `entry 加 "target": "<演員代號>:<目標名>",例如 "as:ask:changes"`})
			}
			return
		}
		if _, has := sc["trigger"]; has {
			return // 有舊 trigger(含 []):interact-entry-legacy 警告
		}
		out = append(out, Issue{Path: path,
			Message: fmt.Sprintf("互動場景「%s」沒有 entry,也沒有舊格式 trigger 可遷移,進場沒有指定的提示呼吸", id),
			Fix:     `加 "entry": {"flow":[{"on":"as","aiOpen":true},{"on":"as","asksOn":["<提示詞id>"]}],"target":"as:ask:<提示詞id>"}`})
	})
	return out
}

func checkEntryLegacy(s *Script) []Issue {
	var out []Issue
	eachInteractScene(s, func(path, id string, sc map[string]any) {
		if hasEntry(sc) {
			return
		}
		if _, has := sc["trigger"]; !has {
			return // 無法遷移:interact-entry-missing(error)
		}
		out = append(out, Issue{Path: path,
			Message: fmt.Sprintf("互動場景「%s」還是舊格式(initial/trigger),沒有 entry;載入時自動遷移,但進場狀態與提示目標沒有明確宣告", id),
			Fix:     `把 initial 搬成 "entry":{"flow":[…],"target":"<演員代號>:<目標名>"},trigger 可保留`})
	})
	return out
}

// parseTarget 拆 "<前綴>:<其餘>";前綴是演員代號或 css。
func parseTarget(t string) (prefix, rest string, ok bool) {
	i := strings.Index(t, ":")
	if i <= 0 || strings.TrimSpace(t[i+1:]) == "" {
		return "", "", false
	}
	return t[:i], t[i+1:], true
}

func castOf(s *Script) map[string]map[string]any {
	c, _ := s.Raw["cast"].(map[string]any)
	if c == nil {
		return nil
	}
	out := map[string]map[string]any{}
	for k, v := range c {
		m, _ := v.(map[string]any)
		out[k] = m
	}
	return out
}

func checkEntryTargetUnknown(s *Script) []Issue {
	var out []Issue
	cast := castOf(s)
	eachInteractScene(s, func(path, id string, sc map[string]any) {
		targets, ok := entryTargets(sc)
		if !ok {
			return // 缺 target 由 interact-entry-missing 處理
		}
		for _, t := range targets {
			prefix, rest, ok := parseTarget(t)
			switch {
			case !ok:
				out = append(out, Issue{Path: path, Message: fmt.Sprintf("互動場景「%s」的 entry.target「%s」格式無效,要是 <演員代號>:<目標名> 或 css:<選擇器>", id, t),
					Fix: `例如 "as:ask:changes"、"ws:sel:.btn"、"css:[data-t=\"x\"]"`})
			case prefix == "css":
			case cast == nil:
				// 腳本沒有 cast 資訊,看不出代號是否存在
			default:
				a, in := cast[prefix]
				if !in {
					out = append(out, Issue{Path: path, Message: fmt.Sprintf("互動場景「%s」的 entry.target「%s」的演員代號「%s」不在 cast 裡", id, t, prefix),
						Fix: "改成 cast 裡有的演員代號,或用 css:<選擇器>"})
				} else if TargetResolver != nil {
					if okName, known := TargetResolver(strOf(a["actor"]), rest); known && !okName {
						out = append(out, Issue{Path: path, Message: fmt.Sprintf("互動場景「%s」的 entry.target「%s」:演員 %s 沒有宣告目標「%s」", id, t, strOf(a["actor"]), rest),
							Fix: "改用演員 INTERFACE 宣告的 attendTargets,或用 css:<選擇器>"})
					}
				}
			}
		}
	})
	return out
}

// flowActions 取 entry.flow 的動作清單(單一物件也接受)。
func flowActions(sc map[string]any) (acts []map[string]any, ok bool) {
	e, _ := sc["entry"].(map[string]any)
	if e == nil {
		return nil, false
	}
	switch x := e["flow"].(type) {
	case []any:
		for _, a := range x {
			m, _ := a.(map[string]any)
			if m == nil {
				return nil, false
			}
			acts = append(acts, m)
		}
		return acts, true
	case map[string]any:
		return []map[string]any{x}, true
	}
	return nil, false
}

func checkEntryFlowLast(s *Script) []Issue {
	var out []Issue
	cast := castOf(s)
	eachInteractScene(s, func(path, id string, sc map[string]any) {
		if !hasEntry(sc) {
			return
		}
		acts, ok := flowActions(sc)
		if !ok {
			out = append(out, Issue{Path: path, Message: fmt.Sprintf("互動場景「%s」的 entry.flow 要是動作清單(陣列,每項是物件)", id),
				Fix: `"flow":[{"on":"as","aiOpen":true}]`})
			return
		}
		targets, _ := entryTargets(sc)
		for _, t := range targets {
			prefix, rest, ok := parseTarget(t)
			if !ok || prefix == "css" {
				continue
			}
			bad := func(msg, fix string) {
				out = append(out, Issue{Path: path, Message: fmt.Sprintf("互動場景「%s」target「%s」:%s", id, t, msg), Fix: fix})
			}
			// 這個演員在 flow 裡最後一次出場/退場
			state, shown := "", false // state: show / hide
			for _, a := range acts {
				if strOf(a["show"]) == prefix || strOf(a["focus"]) == prefix {
					state, shown = "show", true
				}
				if strOf(a["hide"]) == prefix || strOf(a["close"]) == prefix {
					state = "hide"
				}
			}
			if state == "hide" {
				bad(fmt.Sprintf("flow 最後讓演員 %s 退場(hide/close),進場時圈不到", prefix), fmt.Sprintf(`移除 hide,改成 {"show":"%s"}`, prefix))
				continue
			}
			if a := cast[prefix]; a != nil && a["hidden"] == true && !shown {
				bad(fmt.Sprintf("演員 %s 在 cast 是 hidden,flow 沒有 show/focus 讓它出場", prefix), fmt.Sprintf(`flow 開頭加 {"show":"%s"}`, prefix))
				continue
			}
			// AI 提示詞目標:ask:<id>
			if name, found := strings.CutPrefix(rest, "ask:"); found {
				open, hasOpen := true, false
				var asks []string
				declared := false
				for _, a := range acts {
					if strOf(a["on"]) != prefix {
						continue
					}
					if a["aiOpen"] != nil {
						open, hasOpen = true, true
					}
					if a["aiClose"] != nil {
						open, hasOpen = false, true
					}
					if v, ok := a["asksOn"].([]any); ok {
						declared, asks = true, nil
						for _, e := range v {
							if x, ok := e.(string); ok {
								asks = append(asks, x)
							}
						}
					}
				}
				if hasOpen && !open {
					bad("提示詞在 AI 面板裡,但 flow 最後是 aiClose,面板關著看不到", fmt.Sprintf(`最後改成 {"on":"%s","aiOpen":true};若要圈 AI 工具鈕,target 改 %s:fab`, prefix, prefix))
				} else if declared && !containsStr(asks, name) {
					bad(fmt.Sprintf("flow 最後的 asksOn 是 %v,不含「%s」", asks, name), fmt.Sprintf(`加 {"on":"%s","asksOn":["%s"]}`, prefix, name))
				}
			}
		}
	})
	return out
}

func containsStr(l []string, s string) bool {
	for _, x := range l {
		if x == s {
			return true
		}
	}
	return false
}

// 相對切換的動作名稱(每次執行結果取決於前一狀態)。
func isRelativeAction(key string) bool {
	k := strings.ToLower(key)
	return strings.HasPrefix(k, "toggle") || strings.HasSuffix(k, "toggle") || k == "flip" || k == "next" || k == "prev"
}

func checkEntryNoReset(s *Script) []Issue {
	var out []Issue
	eachInteractScene(s, func(path, id string, sc map[string]any) {
		acts, ok := flowActions(sc)
		if !ok || len(acts) == 0 {
			return
		}
		rel, abs := false, false
		for _, a := range acts {
			for k := range a {
				switch {
				case k == "on" || k == "ms":
				case isRelativeAction(k):
					rel = true
				default:
					abs = true
				}
			}
		}
		if rel && !abs {
			out = append(out, Issue{Path: path,
				Message: fmt.Sprintf("互動場景「%s」的 entry.flow 只有相對切換動作(toggle…),沒有絕對狀態;進場每次重跑,結果會受前一場景影響", id),
				Fix:     `改用絕對動作,例如 {"on":"as","aiOpen":true} 而不是 toggle`})
		}
	})
	return out
}
