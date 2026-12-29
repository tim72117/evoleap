// chapters.go:章節格式(chapters[] → scenes[] → content[])。
//
// 檔案裡沒有 steps、demo、互動點步驟:
//
//	{ "player": {…選填,播放設定…},
//	  "chapters": [ { "id", "title", "scenes": [ { "id", "title", "interact", "entry", "initial", "trigger",
//	                  "content": [ { "id", "ms", "lines": […], "segment"? } ] } ] } ] }
//
// 項目的 lines 是依時間順序的台詞與動作(見 lines.go);舊寫法 say + do 照常可用。
//
// 執行端、檢查器與局部讀寫工具仍用內部結構(一個有 demo 與 scenes 的步驟):Expand 展開,Collapse 收回。
// 前端對應 web/src/studio/interactive/sceneNormalize.ts 的 expandChapters,行為與錯誤訊息要一致。
package scriptscene

import (
	"fmt"
	"maps"
	"reflect"
	"slices"
	"sort"
)

// marker 是 ExpandForEdit 放進展開結果的章節配置,Collapse 靠它把場景放回原章節。
const marker = "_chapters"

// HasChapters 回報腳本是不是章節格式。
func HasChapters(script map[string]any) bool {
	_, ok := script["chapters"]
	return ok
}

func defaultOptions() []any {
	return []any{map[string]any{"label": "完成了", "steps": []any{}}}
}

// Expand 把章節格式展開成內部結構;不是章節格式就原樣回傳。不改動輸入(巢狀內容共用)。
func Expand(script map[string]any) (map[string]any, error) {
	out, _, err := expand(script, false)
	return out, err
}

// ExpandForEdit 同 Expand,並附上章節配置,讓改完的結果能用 Collapse 收回章節格式。
func ExpandForEdit(script map[string]any) (map[string]any, error) {
	out, layout, err := expand(script, true)
	if err != nil || layout == nil {
		return out, err
	}
	out[marker] = layout
	return out, nil
}

func expand(script map[string]any, mark bool) (map[string]any, []any, error) {
	top, has := script["chapters"]
	if !has {
		return script, nil, nil
	}
	chapters, ok := top.([]any)
	if !ok || len(chapters) == 0 {
		return nil, nil, fmt.Errorf("chapters 必須是非空陣列")
	}
	for _, k := range []string{"steps", "scenes"} {
		if _, dup := script[k]; dup {
			return nil, nil, fmt.Errorf("章節格式(chapters)不能同時寫頂層 %s", k)
		}
	}
	var demo, scenes, layout []any
	sceneIDs, itemIDs := map[string]bool{}, map[string]bool{}
	speakers, _ := script["speakers"].(map[string]any)
	lined := newLowered(speakers)
	lined.cast, _ = script["cast"].(map[string]any)
	lined.block = newBlockState(script)
	var opening map[string]any
	for ci, c := range chapters {
		ch, ok := c.(map[string]any)
		if !ok {
			return nil, nil, fmt.Errorf("第 %d 章必須是物件", ci+1)
		}
		chID, _ := ch["id"].(string)
		if chID == "" {
			return nil, nil, fmt.Errorf("第 %d 章缺 id", ci+1)
		}
		list, ok := ch["scenes"].([]any)
		if !ok || len(list) == 0 {
			return nil, nil, fmt.Errorf("章節「%s」要有 scenes(非空陣列)", chID)
		}
		ids := []any{}
		for _, x := range list {
			sc, ok := x.(map[string]any)
			if !ok {
				return nil, nil, fmt.Errorf("章節「%s」的場景必須是物件", chID)
			}
			id, _ := sc["id"].(string)
			if id == "" {
				return nil, nil, fmt.Errorf("章節「%s」有場景缺 id", chID)
			}
			if sceneIDs[id] {
				return nil, nil, fmt.Errorf("場景 id「%s」重複", id)
			}
			sceneIDs[id] = true
			content, ok := sc["content"].([]any)
			if !ok || len(content) == 0 {
				return nil, nil, fmt.Errorf("場景「%s」要有 content(非空陣列)", id)
			}
			var first, last string
			var acts []any
			if delta, has := sc["blocking"]; has {
				var err error
				if acts, err = lined.block.apply(delta, lined.cast, fmt.Sprintf("場景「%s」", id)); err != nil {
					return nil, nil, err
				}
			}
			blocked := lined.block.declared && !mark
			if blocked && len(demo) == 0 {
				opening = lined.block.opening(lined.cast)
			}
			// scenery:這個場景開始時換佈景(部分覆寫或 false),展開成開場步驟;編輯用的展開保留欄位
			scenery, changes := sc["scenery"]
			changes = changes && !mark
			flat := map[string]any{}
			for k, v := range sc {
				if k != "content" && (k != "blocking" || mark) && (k != "scenery" || mark) {
					flat[k] = v
				}
			}
			var start obj
			if blocked {
				start = lined.block.layout()
			}
			var head obj
			for i, it := range content {
				m, ok := it.(map[string]any)
				if !ok {
					return nil, nil, fmt.Errorf("場景「%s」的 content 第 %d 項必須是物件", id, i+1)
				}
				iid, _ := m["id"].(string)
				if iid == "" {
					return nil, nil, fmt.Errorf("場景「%s」的 content 第 %d 項缺 id", id, i+1)
				}
				if itemIDs[iid] {
					return nil, nil, fmt.Errorf("content 項目 id「%s」重複", iid)
				}
				itemIDs[iid] = true
				if i == 0 {
					first = iid
				}
				last = iid
				item, err := lowerItem(m, id, lined, mark)
				if err != nil {
					return nil, nil, err
				}
				if i == 0 && (blocked || changes) {
					item = maps.Clone(item)
					head = item
				}
				demo = append(demo, item)
			}
			if head != nil {
				var opening []any
				if changes {
					opening = append(opening, obj{"scenery": scenery})
				}
				if blocked {
					opening = append(append(opening, start), acts...)
				}
				openScene(flat, head, opening)
			}
			flat["from"], flat["to"] = first, last
			scenes = append(scenes, flat)
			ids = append(ids, id)
		}
		entry := map[string]any{"scenes": ids}
		for k, v := range ch {
			if k != "scenes" {
				entry[k] = v
			}
		}
		layout = append(layout, entry)
	}
	title, _ := script["title"].(string)
	step := map[string]any{"checkpoint": title, "id": "lesson", "live": true, "options": defaultOptions()}
	if p, has := script["player"]; has {
		pm, ok := p.(map[string]any)
		if !ok {
			return nil, nil, fmt.Errorf("player 必須是物件")
		}
		for k, v := range pm {
			if k == "title" {
				k = "checkpoint"
			}
			step[k] = v
		}
	}
	step["demo"], step["scenes"] = demo, scenes
	out := map[string]any{}
	for k, v := range script {
		if k != "chapters" && k != "player" {
			out[k] = v
		}
	}
	out["steps"] = []any{step}
	if opening != nil {
		out["cast"] = opening
	}
	if err := finishLines(out, scenes, lined, mark); err != nil {
		return nil, nil, err
	}
	return out, layout, nil
}

// Collapse 把 ExpandForEdit 的結果(可能被改過)收回章節格式;沒有章節配置就原樣回傳。
func Collapse(flat map[string]any) (map[string]any, error) {
	layout, has := flat[marker].([]any)
	if !has {
		return flat, nil
	}
	in := map[string]any{}
	for k, v := range flat {
		if k != marker && k != keysMark {
			in[k] = v
		}
	}
	// 局部工具新增的頂層場景先併回步驟
	norm, err := Normalize(in)
	if err != nil {
		return nil, err
	}
	steps, _ := norm["steps"].([]any)
	if len(steps) != 1 {
		return nil, fmt.Errorf("章節格式沒有步驟清單,不能新增或刪除步驟;請改場景內容")
	}
	step, _ := steps[0].(map[string]any)
	demo, _ := step["demo"].([]any)
	scenes, _ := step["scenes"].([]any)
	index := map[string]int{}
	for i, d := range demo {
		m, _ := d.(map[string]any)
		id, _ := m["id"].(string)
		index[id] = i
	}
	type rng struct {
		sc       map[string]any
		from, to int
	}
	var ranges []rng
	for _, x := range scenes {
		sc, _ := x.(map[string]any)
		id, _ := sc["id"].(string)
		from, _ := sc["from"].(string)
		to, _ := sc["to"].(string)
		a, ok1 := index[from]
		b, ok2 := index[to]
		if !ok1 || !ok2 || a > b {
			return nil, fmt.Errorf("場景「%s」的範圍 %s→%s 無效", id, from, to)
		}
		ranges = append(ranges, rng{sc, a, b})
	}
	if len(ranges) == 0 {
		return nil, fmt.Errorf("章節格式至少要有一個場景")
	}
	sort.SliceStable(ranges, func(i, j int) bool { return ranges[i].from < ranges[j].from })
	for i := 1; i < len(ranges); i++ {
		if ranges[i].from <= ranges[i-1].to {
			return nil, fmt.Errorf("章節格式的場景不能重疊:「%v」與「%v」", ranges[i-1].sc["id"], ranges[i].sc["id"])
		}
	}
	chapterOf := map[string]int{}
	for ci, c := range layout {
		m, _ := c.(map[string]any)
		ids, _ := m["scenes"].([]any)
		for _, id := range ids {
			s, _ := id.(string)
			chapterOf[s] = ci
		}
	}
	buckets := make([][]any, len(layout))
	cur := 0
	for i, r := range ranges {
		id, _ := r.sc["id"].(string)
		if ci, ok := chapterOf[id]; ok && ci >= cur {
			cur = ci
		}
		// 沒被任何場景涵蓋的項目併進前一個場景(開頭的併進第一個)
		start, end := r.from, len(demo)
		if i == 0 {
			start = 0
		}
		if i+1 < len(ranges) {
			end = ranges[i+1].from
		}
		sc := map[string]any{}
		for k, v := range r.sc {
			if k != "from" && k != "to" {
				sc[k] = v
			}
		}
		sc["content"] = append([]any{}, demo[start:end]...)
		buckets[cur] = append(buckets[cur], sc)
	}
	// 原本寫 lines 的項目收回 lines
	lineKeys, _ := flat[keysMark].(obj)
	speakers, _ := norm["speakers"].(obj)
	cast, _ := norm["cast"].(obj)
	r := newRaiser(speakers, cast, func(actor, key string) bool {
		m, _ := lineKeys[actor].(obj)
		return m[key] == true
	})
	var all []obj
	for _, b := range buckets {
		for _, x := range b {
			sc := x.(obj)
			id, _ := sc["id"].(string)
			content := sc["content"].([]any)
			for i, it := range content {
				m, _ := it.(obj)
				if _, written := m["lines"]; written { // 工具整組換了 lines:以它為準
					m = maps.Clone(m)
					for _, k := range []string{"do", "say", "spoken", linedMark} {
						delete(m, k)
					}
					delete(m, "muted")
					r.written(m, id)
					content[i] = m
				} else if m[linedMark] == true {
					content[i] = r.item(m, id)
				}
			}
			all = append(all, sc)
		}
	}
	for _, sc := range all {
		r.dropMenu(sc)
	}
	for _, actor := range slices.Sorted(maps.Keys(lineKeys)) {
		keys, _ := lineKeys[actor].(obj)
		for _, key := range slices.Sorted(maps.Keys(keys)) {
			r.keepUnplayed(all, actor, key)
		}
	}
	chapters := []any{}
	for ci, c := range layout {
		if len(buckets[ci]) == 0 {
			continue
		}
		m, _ := c.(map[string]any)
		ch := map[string]any{}
		for k, v := range m {
			ch[k] = v
		}
		ch["scenes"] = buckets[ci]
		chapters = append(chapters, ch)
	}
	out := map[string]any{}
	for k, v := range norm {
		if k != "steps" {
			out[k] = v
		}
	}
	out["chapters"] = chapters
	if len(r.used) > 0 {
		out["cast"] = r.cleanCast(cast)
	}
	dropPagePrompts(out)
	player := map[string]any{}
	for k, v := range step {
		switch {
		case k == "demo" || k == "scenes":
			continue
		case k == "checkpoint":
			if v != norm["title"] {
				player["title"] = v
			}
		case k == "id" && v == "lesson", k == "live" && v == true:
		case k == "options" && reflect.DeepEqual(v, defaultOptions()):
		default:
			player[k] = v
		}
	}
	if len(player) > 0 {
		out["player"] = player
	}
	return out, nil
}
