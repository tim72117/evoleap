// Package scriptscene 處理腳本頂層 scenes(通用場景)。
//
// 格式:腳本最上層可以有 scenes[],每項 {id,title,from,to,interact,initial,entry,trigger…},
// from/to 是 demo 項目的 id(被場景指到的 id 整份腳本內不可跨步驟重複)。舊格式(互動點步驟底下的 scenes[])仍然有效。
// 執行端與檢查規則一律讀「互動點底下的 scenes」,所以載入時先用 Normalize 把頂層場景分配回
// 包住 from 的那個步驟。限制:一個場景的 from、to 必須在同一個步驟的 demo 裡(執行端以單一互動點的時間軸算範圍)。
package scriptscene

import "fmt"

func refName(ref, from string) string {
	if ref == from {
		return "from"
	}
	return "to"
}

// Normalize 回傳淺拷貝的腳本:頂層 scenes 依 from 所在步驟分配進該步驟的 scenes[](接在舊的後面),
// 頂層 scenes 欄位不保留。沒有頂層 scenes 就原樣回傳(不拷貝)。同一場景 id 在頂層與步驟重複、
// from/to 找不到或不在同一個步驟、被 from/to 指到的 demo 項目 id 跨步驟重複,都回錯誤(沒被場景指到的重複 id 放行)。
func Normalize(script map[string]any) (map[string]any, error) {
	if HasChapters(script) {
		return Expand(script)
	}
	top, has := script["scenes"]
	if !has {
		return script, nil
	}
	list, ok := top.([]any)
	if !ok {
		return nil, fmt.Errorf("頂層 scenes 必須是陣列")
	}
	steps, _ := script["steps"].([]any)
	owner := map[string]int{} // demo 項目 id → 第一個出現的步驟索引
	dupAt := map[string]int{} // demo 項目 id → 另一個也出現該 id 的步驟索引(跨步驟重複)
	for i, s := range steps {
		st, _ := s.(map[string]any)
		demo, _ := st["demo"].([]any)
		for _, d := range demo {
			dm, _ := d.(map[string]any)
			id, _ := dm["id"].(string)
			if id == "" {
				continue
			}
			if j, dup := owner[id]; dup {
				if j != i {
					if _, had := dupAt[id]; !had {
						dupAt[id] = i
					}
				}
				continue
			}
			owner[id] = i
		}
	}
	seen := map[string]bool{}
	for _, s := range steps {
		st, _ := s.(map[string]any)
		sc, _ := st["scenes"].([]any)
		for _, x := range sc {
			xm, _ := x.(map[string]any)
			if id, _ := xm["id"].(string); id != "" {
				seen[id] = true
			}
		}
	}
	out := make(map[string]any, len(script))
	for k, v := range script {
		if k != "scenes" {
			out[k] = v
		}
	}
	newSteps := make([]any, len(steps))
	copy(newSteps, steps)
	cloned := map[int]bool{}
	for _, x := range list {
		sc, ok := x.(map[string]any)
		if !ok {
			return nil, fmt.Errorf("頂層 scenes 的每一項必須是物件")
		}
		id, _ := sc["id"].(string)
		from, _ := sc["from"].(string)
		to, _ := sc["to"].(string)
		if id == "" {
			return nil, fmt.Errorf("頂層場景缺 id")
		}
		if seen[id] {
			return nil, fmt.Errorf("場景 id「%s」重複", id)
		}
		seen[id] = true
		// 只有被場景 from/to 實際指到、又跨步驟重複的 id 才無法定位;沒被指到的重複 id 放行
		for _, ref := range []string{from, to} {
			if k, dup := dupAt[ref]; dup {
				return nil, fmt.Errorf("場景「%s」的 %s 指到的 demo 項目 id「%s」在第 %d 步與第 %d 步重複,無法定位", id, refName(ref, from), ref, owner[ref]+1, k+1)
			}
		}
		fi, ok1 := owner[from]
		ti, ok2 := owner[to]
		if !ok1 || !ok2 {
			return nil, fmt.Errorf("場景「%s」的 from「%s」或 to「%s」不是任何 demo 項目 id", id, from, to)
		}
		if fi != ti {
			return nil, fmt.Errorf("場景「%s」跨了第 %d 步與第 %d 步:from、to 必須在同一個步驟的 demo 裡", id, fi+1, ti+1)
		}
		if !cloned[fi] {
			old, _ := newSteps[fi].(map[string]any)
			cp := make(map[string]any, len(old)+1)
			for k, v := range old {
				cp[k] = v
			}
			prev, _ := cp["scenes"].([]any)
			cp["scenes"] = append([]any{}, prev...)
			newSteps[fi] = cp
			cloned[fi] = true
		}
		cp := newSteps[fi].(map[string]any)
		cp["scenes"] = append(cp["scenes"].([]any), sc)
	}
	out["steps"] = newSteps
	return out, nil
}
