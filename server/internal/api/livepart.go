package api

import (
	"encoding/json"
	"fmt"
	"net/http"
	"reflect"
	"sort"
	"strings"

	"github.com/tim72117/evoleap/internal/scriptscene"
	"github.com/tim72117/evoleap/internal/store"
)

// 即時腳本的局部讀寫:演員(cast)、提問(ai-assistant 的 props.asks)、demo 項目、搬場景。
// 讀取不改版本;寫入一律走 updateChecked(取鎖、改複本、腳本檢查器、版本 +1、推送頁面),回 {version, check, changed, …}。
// 改的是原始腳本 JSON(map[string]any),不認得的欄位原樣保留。

func (s *Server) liveEdit(w http.ResponseWriter, user store.User, pid string, skip bool, change func(script map[string]any) (map[string]any, error)) {
	var extra map[string]any
	snap, err := s.live.updateChecked(user.ID, pid, skip, func(sc map[string]any) (map[string]any, error) {
		var err error
		if extra, err = change(sc); err != nil {
			return nil, err
		}
		return sc, nil
	})
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	resp := map[string]any{"version": snap.Version, "check": snap.Check}
	for k, v := range extra {
		resp[k] = v
	}
	writeJSON(w, http.StatusOK, resp)
}

func notFound(format string, a ...any) error {
	return liveFail(http.StatusNotFound, "not_found", format, a...)
}

// mergeDeep 把 src 深度合併進 dst:值為 nil 刪掉該鍵;兩邊都是物件就遞迴;其他(含陣列)整個取代。
func mergeDeep(dst, src map[string]any) {
	for k, v := range src {
		if v == nil {
			delete(dst, k)
			continue
		}
		if sm, ok := v.(map[string]any); ok {
			if dm, ok := dst[k].(map[string]any); ok {
				mergeDeep(dm, sm)
				continue
			}
		}
		dst[k] = v
	}
}

// diffPaths 列出 a→b 值有變的路徑(物件逐鍵遞迴,陣列與純值整個比)。
func diffPaths(a, b any, prefix string, out *[]string) {
	am, aok := a.(map[string]any)
	bm, bok := b.(map[string]any)
	if aok && bok {
		keys := map[string]bool{}
		for k := range am {
			keys[k] = true
		}
		for k := range bm {
			keys[k] = true
		}
		sorted := make([]string, 0, len(keys))
		for k := range keys {
			sorted = append(sorted, k)
		}
		sort.Strings(sorted)
		for _, k := range sorted {
			p := k
			if prefix != "" {
				p = prefix + "." + k
			}
			diffPaths(am[k], bm[k], p, out)
		}
		return
	}
	if !reflect.DeepEqual(cloneAny(a), cloneAny(b)) {
		*out = append(*out, prefix)
	}
}

func changedPaths(a, b any) []string {
	out := []string{}
	diffPaths(a, b, "", &out)
	if len(out) > 50 {
		out = append(out[:50], fmt.Sprintf("…共 %d 處", len(out)))
	}
	return out
}

func castOf(script map[string]any) map[string]any {
	c, _ := script["cast"].(map[string]any)
	return c
}

func sortedKeys(m map[string]any) []string {
	ks := make([]string, 0, len(m))
	for k := range m {
		ks = append(ks, k)
	}
	sort.Strings(ks)
	return ks
}

// ---------- live_get_cast / live_set_cast ----------

func (s *Server) handleLiveCastGet(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, false, false)
	if !ok {
		return
	}
	snap, err := s.live.get(user.ID, pid)
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	cast := castOf(snap.Script)
	code := r.URL.Query().Get("actor")
	if code == "" {
		rows := []any{}
		for _, k := range sortedKeys(cast) {
			a, _ := cast[k].(map[string]any)
			props, _ := a["props"].(map[string]any)
			row := map[string]any{"code": k, "actor": a["actor"], "props": sortedKeys(props)}
			if a["hidden"] == true {
				row["hidden"] = true
			}
			if asks, ok := props["asks"].(map[string]any); ok {
				row["asks"] = len(asks)
			}
			rows = append(rows, row)
		}
		writeJSON(w, http.StatusOK, map[string]any{"version": snap.Version, "cast": rows})
		return
	}
	def, ok := cast[code]
	if !ok {
		writeLive(w, liveSnapshot{}, notFound("cast 沒有演員「%s」(有:%s)", code, strings.Join(sortedKeys(cast), "、")))
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"version": snap.Version, "code": code, "definition": def})
}

// actorRefKeys:這些欄位的字串值等於演員代號(或「代號:目標」)就算引用。
var actorRefKeys = map[string]bool{"on": true, "show": true, "hide": true, "focus": true, "spotlight": true, "callout": true, "target": true}

func isActorRef(v, code string) bool { return v == code || strings.HasPrefix(v, code+":") }

// findActorRefs 掃整份腳本(略過 cast[code] 本身):actorRefKeys 的值、layout 裡出現的代號。
func findActorRefs(script map[string]any, code string) []sceneRef {
	out := []sceneRef{}
	var walk func(v any, path, key string, inLayout bool)
	walk = func(v any, path, key string, inLayout bool) {
		switch x := v.(type) {
		case string:
			if (actorRefKeys[key] && isActorRef(x, code)) || (inLayout && x == code) {
				out = append(out, sceneRef{Path: path, Key: key})
			}
		case []any:
			for i, e := range x {
				walk(e, fmt.Sprintf("%s[%d]", path, i), key, inLayout)
			}
		case map[string]any:
			for _, k := range sortedKeys(x) {
				p := k
				if path != "" {
					p = path + "." + k
				}
				if inLayout && k == code {
					out = append(out, sceneRef{Path: p, Key: k})
				}
				if cm, isMap := x[k].(map[string]any); path == "" && k == "cast" && isMap {
					// cast 本身:只看其他演員 props 裡的引用,略過這位自己
					for _, ck := range sortedKeys(cm) {
						if ck != code {
							walk(cm[ck], "cast."+ck, ck, false)
						}
					}
					continue
				}
				walk(x[k], p, k, inLayout || k == "layout")
			}
		}
	}
	walk(script, "", "", false)
	return out
}

func refText(refs []sceneRef) string {
	var parts []string
	for i, r := range refs {
		if i >= 15 {
			parts = append(parts, fmt.Sprintf("…共 %d 處", len(refs)))
			break
		}
		parts = append(parts, r.Path)
	}
	return strings.Join(parts, "、")
}

func (s *Server) handleLiveCastPut(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	var body struct {
		Set       map[string]any `json:"set"`
		Remove    bool           `json:"remove"`
		Force     bool           `json:"force"`
		SkipCheck bool           `json:"skip_check"`
	}
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	code := r.PathValue("actor")
	skip := body.SkipCheck || skipCheckQuery(r)
	if body.Remove && body.Set != nil {
		writeLive(w, liveSnapshot{}, badLive("remove 與 set 不能同時寫"))
		return
	}
	if !body.Remove && len(body.Set) == 0 {
		writeLive(w, liveSnapshot{}, badLive("要寫 set(要合併進演員定義的物件,值 null 刪鍵;例:{\"actor\":\"b\",\"set\":{\"hidden\":true}}),或 remove:true 刪整個演員"))
		return
	}
	s.liveEdit(w, user, pid, skip, func(sc map[string]any) (map[string]any, error) {
		cast := castOf(sc)
		if cast == nil {
			cast = map[string]any{}
			sc["cast"] = cast
		}
		cur, exists := cast[code].(map[string]any)
		if body.Remove {
			if !exists {
				return nil, notFound("cast 沒有演員「%s」(有:%s)", code, strings.Join(sortedKeys(cast), "、"))
			}
			refs := findActorRefs(sc, code)
			if len(refs) > 0 && !body.Force {
				return nil, liveFail(http.StatusConflict, "actor_in_use", "演員「%s」仍被引用,沒有刪除:%s。先改掉這些引用,或加 force:true 強制刪(引用會變成指到不存在的演員,腳本檢查器可能擋下,可再加 skip_check)", code, refText(refs))
			}
			delete(cast, code)
			return map[string]any{"changed": map[string]any{"removed": code}, "references": refs}, nil
		}
		before := map[string]any{}
		if exists {
			before = cloneJSON(cur)
		} else {
			if k, _ := body.Set["actor"].(string); k == "" {
				return nil, badLive("要新增演員「%s」,set 要寫 actor(演員種類),例:{\"actor\":\"%s\",\"set\":{\"actor\":\"notes\",\"props\":{…}}}", code, code)
			}
			cur = map[string]any{}
			cast[code] = cur
		}
		mergeDeep(cur, body.Set)
		if k, _ := cur["actor"].(string); k == "" {
			return nil, badLive("演員「%s」不能沒有 actor 欄位(演員種類)", code)
		}
		return map[string]any{"actor": code, "created": !exists, "changed": map[string]any{"fields": changedPaths(before, cur)}}, nil
	})
}

// ---------- 提問(asks) ----------

// resolveAskActor 找提問所在的演員:有給 actor 就用它;沒給就找唯一的 ai-assistant。
func resolveAskActor(script map[string]any, actor string) (string, map[string]any, error) {
	cast := castOf(script)
	if actor != "" {
		a, ok := cast[actor].(map[string]any)
		if !ok {
			return "", nil, notFound("cast 沒有演員「%s」(有:%s)", actor, strings.Join(sortedKeys(cast), "、"))
		}
		return actor, a, nil
	}
	var codes []string
	for _, k := range sortedKeys(cast) {
		if a, _ := cast[k].(map[string]any); a["actor"] == "ai-assistant" {
			codes = append(codes, k)
		}
	}
	switch len(codes) {
	case 1:
		return codes[0], cast[codes[0]].(map[string]any), nil
	case 0:
		return "", nil, notFound("cast 沒有 ai-assistant 演員;要寫 actor 指定演員代號(或先用 live_set_cast 新增)")
	}
	return "", nil, badLive("有多位 ai-assistant(%s),要寫 actor 指定是哪一位", strings.Join(codes, "、"))
}

func asksOf(actor map[string]any, create bool) map[string]any {
	props, _ := actor["props"].(map[string]any)
	if props == nil {
		if !create {
			return nil
		}
		props = map[string]any{}
		actor["props"] = props
	}
	asks, _ := props["asks"].(map[string]any)
	if asks == nil && create {
		asks = map[string]any{}
		props["asks"] = asks
	}
	return asks
}

func summarize(v any, n int) string {
	if v == nil {
		return ""
	}
	if s, ok := v.(string); ok {
		return truncRunes(s, n)
	}
	b, _ := json.Marshal(v)
	return truncRunes(string(b), n)
}

func (s *Server) handleLiveAskGet(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, false, false)
	if !ok {
		return
	}
	snap, err := s.live.get(user.ID, pid)
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	q := r.URL.Query()
	code, a, err := resolveAskActor(snap.Script, q.Get("actor"))
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	asks := asksOf(a, false)
	id := q.Get("ask")
	if id == "" {
		rows := []any{}
		for _, k := range sortedKeys(asks) {
			d, _ := asks[k].(map[string]any)
			reply, _ := d["reply"].([]any)
			rows = append(rows, map[string]any{"id": k, "label": d["label"], "reply_count": len(reply), "autoApply": d["autoApply"] == true, "result": summarize(d["result"], 40)})
		}
		writeJSON(w, http.StatusOK, map[string]any{"version": snap.Version, "actor": code, "asks": rows})
		return
	}
	d, ok := asks[id]
	if !ok {
		writeLive(w, liveSnapshot{}, notFound("演員「%s」沒有提問「%s」(有:%s)", code, id, strings.Join(sortedKeys(asks), "、")))
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"version": snap.Version, "actor": code, "ask": id, "definition": d})
}

// stripAiSend 移除整份腳本裡 aiSend 指向 id 的引用(字串整個刪鍵;陣列拿掉該元素,空了刪鍵),回傳處理過的位置。
func stripAiSend(script map[string]any, id string) []string {
	paths := []string{}
	var walk func(v any, path string)
	walk = func(v any, path string) {
		switch x := v.(type) {
		case []any:
			for i, e := range x {
				walk(e, fmt.Sprintf("%s[%d]", path, i))
			}
		case map[string]any:
			for _, k := range sortedKeys(x) {
				p := k
				if path != "" {
					p = path + "." + k
				}
				if k == "aiSend" {
					switch a := x[k].(type) {
					case string:
						if a == id {
							delete(x, k)
							paths = append(paths, p)
						}
					case []any:
						keep := []any{}
						for _, y := range a {
							if str, _ := y.(string); str != id {
								keep = append(keep, y)
							}
						}
						if len(keep) != len(a) {
							paths = append(paths, p)
							if len(keep) == 0 {
								delete(x, k)
							} else {
								x[k] = keep
							}
						}
					}
					continue
				}
				walk(x[k], p)
			}
		}
	}
	walk(script, "")
	return paths
}

func checkAskDef(id string, d map[string]any) error {
	if reply, has := d["reply"]; has {
		if _, ok := reply.([]any); !ok {
			return badLive("提問「%s」的 reply 要是陣列,例:\"reply\":[\"第一段回覆\",\"第二段\"]", id)
		}
	}
	if d["autoApply"] == true {
		if res, has := d["result"]; !has || res == nil || res == "" {
			return badLive("提問「%s」autoApply 為 true 要有 result(自動套用的結果),例:{\"autoApply\":true,\"result\":{…}};沒有 result 就把 autoApply 設 false 或 null(刪掉)", id)
		}
	}
	return nil
}

func (s *Server) handleLiveAskPut(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	var body struct {
		Actor      string          `json:"actor"`
		Ask        string          `json:"ask"`
		Set        map[string]any  `json:"set"`
		Definition *map[string]any `json:"definition"`
		Remove     bool            `json:"remove"`
		Cleanup    bool            `json:"cleanup"`
		SkipCheck  bool            `json:"skip_check"`
	}
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	if body.Ask == "" {
		writeLive(w, liveSnapshot{}, badLive("要寫 ask(提問 id),例:{\"ask\":\"q1\",\"set\":{\"label\":\"…\",\"reply\":[\"…\"]}}"))
		return
	}
	skip := body.SkipCheck || skipCheckQuery(r)
	nOps := 0
	for _, b := range []bool{body.Set != nil, body.Definition != nil, body.Remove} {
		if b {
			nOps++
		}
	}
	if nOps != 1 {
		writeLive(w, liveSnapshot{}, badLive("set(深度合併)、definition(整個取代)、remove(刪除)三選一"))
		return
	}
	s.liveEdit(w, user, pid, skip, func(sc map[string]any) (map[string]any, error) {
		code, a, err := resolveAskActor(sc, body.Actor)
		if err != nil {
			return nil, err
		}
		id := body.Ask
		asks := asksOf(a, false)
		cur, exists := asks[id].(map[string]any)
		if body.Remove {
			if !exists {
				return nil, notFound("演員「%s」沒有提問「%s」(有:%s)", code, id, strings.Join(sortedKeys(asks), "、"))
			}
			delete(asks, id)
			resp := map[string]any{"actor": code, "changed": map[string]any{"removed": id}}
			if body.Cleanup {
				cleaned := cleanupAsks(sc, id, nil)
				cleaned["aiSend"] = stripAiSend(sc, id)
				resp["cleaned"] = cleaned
			}
			resp["references"] = findSceneRefs(sc, id)
			return resp, nil
		}
		if body.Definition != nil {
			def := *body.Definition
			if err := checkAskDef(id, def); err != nil {
				return nil, err
			}
			asks = asksOf(a, true)
			before := map[string]any{}
			if exists {
				before = cur
			}
			asks[id] = def
			return map[string]any{"actor": code, "ask": id, "created": !exists, "changed": map[string]any{"fields": changedPaths(before, def)}}, nil
		}
		asks = asksOf(a, true)
		before := map[string]any{}
		if exists {
			before = cloneJSON(cur)
		} else {
			if k, _ := a["actor"].(string); k != "ai-assistant" {
				return nil, badLive("演員「%s」的種類是 %q,不是 ai-assistant,不能新增提問", code, a["actor"])
			}
			cur = map[string]any{}
			asks[id] = cur
		}
		mergeDeep(cur, body.Set)
		if err := checkAskDef(id, cur); err != nil {
			return nil, err
		}
		return map[string]any{"actor": code, "ask": id, "created": !exists, "changed": map[string]any{"fields": changedPaths(before, cur)}}, nil
	})
}

// ---------- demo 項目 ----------

type sceneRange struct {
	id      string
	storage string
	step    int // steps 索引
	lo, hi  int
	scene   map[string]any
	listIdx int
}

// sceneRanges 回傳整份腳本(原始格式,頂層 scenes 與各步驟底下的 scenes)每個範圍可解析的場景。
func sceneRanges(script map[string]any) []sceneRange {
	steps, _ := script["steps"].([]any)
	var out []sceneRange
	top, _ := script["scenes"].([]any)
	for i, x := range top {
		m, ok := x.(map[string]any)
		if !ok {
			continue
		}
		from, _ := m["from"].(string)
		to, _ := m["to"].(string)
		fi, err1 := ownerStep(steps, from)
		ti, err2 := ownerStep(steps, to)
		if err1 != nil || err2 != nil || fi < 0 || fi != ti { // id 跨步驟重複(無法定位)的場景不列入範圍
			continue
		}
		items := demoItems(steps[fi].(map[string]any))
		lo, hi := demoIndex(items, from), demoIndex(items, to)
		if lo < 0 || lo > hi {
			continue
		}
		id, _ := m["id"].(string)
		out = append(out, sceneRange{id: id, storage: storageTop, step: fi, lo: lo, hi: hi, scene: m, listIdx: i})
	}
	for si, st := range steps {
		step, ok := st.(map[string]any)
		if !ok {
			continue
		}
		items := demoItems(step)
		for i, x := range sceneList(step) {
			m, ok := x.(map[string]any)
			if !ok {
				continue
			}
			from, _ := m["from"].(string)
			to, _ := m["to"].(string)
			lo, hi := demoIndex(items, from), demoIndex(items, to)
			if lo < 0 || hi < 0 || lo > hi {
				continue
			}
			id, _ := m["id"].(string)
			out = append(out, sceneRange{id: id, storage: storageStep, step: si, lo: lo, hi: hi, scene: m, listIdx: i})
		}
	}
	return out
}

func sceneOrder(rs []sceneRange) []string {
	c := append([]sceneRange{}, rs...)
	sort.SliceStable(c, func(i, j int) bool {
		if c[i].step != c[j].step {
			return c[i].step < c[j].step
		}
		return c[i].lo < c[j].lo
	})
	ids := make([]string, 0, len(c))
	for _, r := range c {
		ids = append(ids, r.id)
	}
	return ids
}

func itemID(it any) string {
	m, _ := it.(map[string]any)
	id, _ := m["id"].(string)
	return id
}

// findDemo 在整份腳本找 demo 項目:回傳步驟索引與項目索引(找不到 -1)。
func findDemo(script map[string]any, id string) (int, int) {
	steps, _ := script["steps"].([]any)
	for si, st := range steps {
		if m, ok := st.(map[string]any); ok {
			if i := demoIndex(demoItems(m), id); i >= 0 {
				return si, i
			}
		}
	}
	return -1, -1
}

func allDemoIDs(script map[string]any) []string {
	steps, _ := script["steps"].([]any)
	var out []string
	for _, st := range steps {
		if m, ok := st.(map[string]any); ok {
			for _, it := range demoItems(m) {
				if id := itemID(it); id != "" {
					out = append(out, id)
				}
			}
		}
	}
	return out
}

func (s *Server) handleLiveDemoGet(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, false, false)
	if !ok {
		return
	}
	snap, err := s.live.get(user.ID, pid)
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	script := stepsForm(snap.Script)
	steps, _ := script["steps"].([]any)
	ranges := sceneRanges(script)
	scenesOf := func(si, i int) []string {
		ids := []string{}
		for _, rg := range ranges {
			if rg.step == si && i >= rg.lo && i <= rg.hi {
				ids = append(ids, rg.id)
			}
		}
		return ids
	}
	q := r.URL.Query()
	id, from, to := q.Get("id"), q.Get("from"), q.Get("to")
	if id != "" && (from != "" || to != "") {
		writeLive(w, liveSnapshot{}, badLive("id(單一項目)與 from/to(範圍)只能擇一"))
		return
	}
	if (from == "") != (to == "") {
		writeLive(w, liveSnapshot{}, badLive("範圍要同時寫 from 和 to"))
		return
	}
	switch {
	case id != "":
		si, i := findDemo(script, id)
		if si < 0 {
			writeLive(w, liveSnapshot{}, notFound("找不到 demo 項目「%s」(不帶參數可列出全部項目)", id))
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"version": snap.Version, "step": si + 1, "scenes": scenesOf(si, i), "item": demoItems(steps[si].(map[string]any))[i]})
	case from != "":
		fs, fi := findDemo(script, from)
		ts, ti := findDemo(script, to)
		if fs < 0 || ts < 0 {
			writeLive(w, liveSnapshot{}, notFound("找不到 demo 項目「%s」", map[bool]string{true: from, false: to}[fs < 0]))
			return
		}
		if fs != ts || fi > ti {
			writeLive(w, liveSnapshot{}, badLive("from、to 要在同一個步驟的 demo 裡,且 from 在 to 前面(from 在第 %d 步、to 在第 %d 步)", fs+1, ts+1))
			return
		}
		items := append([]any{}, demoItems(steps[fs].(map[string]any))[fi:ti+1]...)
		writeJSON(w, http.StatusOK, map[string]any{"version": snap.Version, "step": fs + 1, "items": items})
	default:
		rows := []any{}
		for si, st := range steps {
			m, ok := st.(map[string]any)
			if !ok {
				continue
			}
			for i, it := range demoItems(m) {
				d, _ := it.(map[string]any)
				do, _ := d["do"].([]any)
				row := map[string]any{"id": d["id"], "step": si + 1, "segment": d["segment"], "say": truncRunes(fmt.Sprint(orEmpty(d["say"])), 30), "ms": d["ms"], "do_count": len(do), "scenes": scenesOf(si, i)}
				rows = append(rows, row)
			}
		}
		writeJSON(w, http.StatusOK, map[string]any{"version": snap.Version, "items": rows})
	}
}

func orEmpty(v any) any {
	if v == nil {
		return ""
	}
	return v
}

func (s *Server) handleLiveDemoPut(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	var body struct {
		ID           string         `json:"id"`
		Set          map[string]any `json:"set"`
		InsertAfter  string         `json:"insert_after"`
		InsertBefore string         `json:"insert_before"`
		Item         map[string]any `json:"item"`
		Remove       bool           `json:"remove"`
		FixScenes    bool           `json:"fix_scenes"`
		SkipCheck    bool           `json:"skip_check"`
	}
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	skip := body.SkipCheck || skipCheckQuery(r)
	inserting := body.InsertAfter != "" || body.InsertBefore != ""
	switch {
	case inserting && (body.InsertAfter != "" && body.InsertBefore != ""):
		writeLive(w, liveSnapshot{}, badLive("insert_after 與 insert_before 只能擇一"))
		return
	case inserting:
		if body.Item == nil {
			writeLive(w, liveSnapshot{}, badLive("新增項目要寫完整的 item(要有全腳本不重複的 id),例:{\"insert_after\":\"d2\",\"item\":{\"id\":\"d2b\",\"say\":\"…\",\"ms\":2000,\"do\":[]}}"))
			return
		}
	case body.ID == "":
		writeLive(w, liveSnapshot{}, badLive("要寫 id(要改或刪的項目),或 insert_after/insert_before + item 新增項目"))
		return
	case body.Remove == (body.Set != nil):
		writeLive(w, liveSnapshot{}, badLive("改項目寫 set(合併 say/ms/segment/do,do 整個取代,值 null 刪鍵),刪項目寫 remove:true,二選一"))
		return
	}
	s.liveEdit(w, user, pid, skip, func(sc map[string]any) (map[string]any, error) {
		steps, _ := sc["steps"].([]any)
		if inserting {
			anchor := body.InsertAfter
			if anchor == "" {
				anchor = body.InsertBefore
			}
			si, i := findDemo(sc, anchor)
			if si < 0 {
				return nil, notFound("找不到錨點 demo 項目「%s」", anchor)
			}
			if err := checkDemoItems([]any{body.Item}, func() []any {
				var all []any
				for _, id := range allDemoIDs(sc) {
					all = append(all, map[string]any{"id": id})
				}
				return all
			}()); err != nil {
				return nil, err
			}
			step := steps[si].(map[string]any)
			items := demoItems(step)
			at := i
			if body.InsertAfter != "" {
				at = i + 1
			}
			step["demo"] = append(append(append([]any{}, items[:at]...), body.Item), items[at:]...)
			return map[string]any{"changed": map[string]any{"inserted": body.Item["id"], "step": si + 1, "position": at, "demo_count": map[string]any{"before": len(items), "after": len(items) + 1}}}, nil
		}
		si, i := findDemo(sc, body.ID)
		if si < 0 {
			return nil, notFound("找不到 demo 項目「%s」(不帶參數的 live_get_demo 可列出全部項目)", body.ID)
		}
		step := steps[si].(map[string]any)
		items := demoItems(step)
		if body.Remove {
			if len(items) <= 1 {
				return nil, badLive("第 %d 步的 demo 只剩這一項,不能刪(步驟至少要留一個 demo 項目)", si+1)
			}
			var fixed, blocked []string
			for _, rg := range sceneRanges(sc) {
				if rg.step != si {
					continue
				}
				from, _ := rg.scene["from"].(string)
				to, _ := rg.scene["to"].(string)
				if from != body.ID && to != body.ID {
					continue
				}
				if !body.FixScenes {
					blocked = append(blocked, rg.id)
					continue
				}
				if rg.lo == rg.hi {
					return nil, badLive("場景「%s」只有「%s」這一項,沒辦法把邊界移到鄰近項目;請先用 live_remove_scene 刪場景,或用 live_set_scene 換 demo", rg.id, body.ID)
				}
				if from == body.ID {
					rg.scene["from"] = itemID(items[rg.lo+1])
				}
				if to == body.ID {
					rg.scene["to"] = itemID(items[rg.hi-1])
				}
				fixed = append(fixed, rg.id)
			}
			if len(blocked) > 0 {
				return nil, badLive("「%s」是場景 %s 的 from/to 邊界,沒有刪除。加 fix_scenes:true 會把這些場景的邊界移到鄰近項目;或先用 live_set_scene / live_remove_scene 處理場景", body.ID, strings.Join(blocked, "、"))
			}
			step["demo"] = append(append([]any{}, items[:i]...), items[i+1:]...)
			return map[string]any{"changed": map[string]any{"removed": body.ID, "step": si + 1, "fixed_scenes": fixed, "demo_count": map[string]any{"before": len(items), "after": len(items) - 1}}}, nil
		}
		if _, hasID := body.Set["id"]; hasID {
			return nil, badLive("不能改項目的 id;要換 id 請新增新項目再刪舊的")
		}
		item, _ := items[i].(map[string]any)
		before := cloneJSON(item)
		for k, v := range body.Set {
			if v == nil {
				delete(item, k)
			} else {
				item[k] = v // do 等欄位整個取代
			}
		}
		return map[string]any{"id": body.ID, "changed": map[string]any{"fields": changedPaths(before, item), "step": si + 1}}, nil
	})
}

// ---------- live_move_scene ----------

func (s *Server) handleLiveSceneMove(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	var body struct {
		After     string `json:"after"`
		Before    string `json:"before"`
		Index     *int   `json:"index"`
		Chapter   string `json:"chapter"`
		SkipCheck bool   `json:"skip_check"`
	}
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	if scriptscene.HasChapters(s.liveScript(user.ID, pid)) {
		id := r.PathValue("scene")
		s.editChapters(w, user, pid, body.SkipCheck || skipCheckQuery(r), func(sc map[string]any) (map[string]any, error) {
			changed, err := scriptscene.MoveScene(sc, id, body.Chapter, scriptscene.Pos{After: body.After, Before: body.Before, Index: body.Index})
			if err != nil {
				return nil, chapterErr(err)
			}
			changed["scene"] = id
			return changed, nil
		})
		return
	}
	if body.Chapter != "" {
		writeLive(w, liveSnapshot{}, badLive("chapter 只給章節格式的腳本"))
		return
	}
	n := 0
	for _, b := range []bool{body.After != "", body.Before != "", body.Index != nil} {
		if b {
			n++
		}
	}
	if n != 1 {
		writeLive(w, liveSnapshot{}, badLive("要寫 after(接在某場景後面)、before(放在某場景前面)、index(第幾個位置,從 0 算起)三選一,例:{\"scene\":\"v030\",\"before\":\"v010\"}"))
		return
	}
	id := r.PathValue("scene")
	skip := body.SkipCheck || skipCheckQuery(r)
	s.liveEdit(w, user, pid, skip, func(sc map[string]any) (map[string]any, error) {
		changed, err := moveScene(sc, id, body.After, body.Before, body.Index)
		if err != nil {
			return nil, err
		}
		return map[string]any{"scene": id, "changed": changed}, nil
	})
}

func moveScene(sc map[string]any, id, after, before string, index *int) (map[string]any, error) {
	steps, _ := sc["steps"].([]any)
	ranges := sceneRanges(sc)
	var src *sceneRange
	for i := range ranges {
		if ranges[i].id == id {
			if src != nil {
				return nil, badLive("場景 id「%s」不只一個,沒辦法確定搬哪個", id)
			}
			src = &ranges[i]
		}
	}
	if src == nil {
		return nil, notFound("找不到場景「%s」,或它的 from/to 範圍指不到 demo 項目(live_list_scenes 看有哪些場景)", id)
	}
	orderBefore := sceneOrder(ranges)
	// 決定目標場景與方向
	var tgtID string
	placeAfter := false
	switch {
	case after != "":
		tgtID, placeAfter = after, true
	case before != "":
		tgtID = before
	default:
		var rest []string
		for _, o := range orderBefore {
			if o != id {
				rest = append(rest, o)
			}
		}
		if *index < 0 || *index > len(rest) {
			return nil, badLive("index 要在 0 到 %d 之間(場景順序:%s)", len(rest), strings.Join(orderBefore, "、"))
		}
		if len(rest) == 0 {
			return nil, badLive("只有這一個場景,沒有可搬的位置")
		}
		if *index == len(rest) {
			tgtID, placeAfter = rest[len(rest)-1], true
		} else {
			tgtID = rest[*index]
		}
	}
	if tgtID == id {
		return nil, badLive("不能相對於自己搬(after/before 要寫另一個場景 id)")
	}
	var tgt *sceneRange
	for i := range ranges {
		if ranges[i].id == tgtID {
			tgt = &ranges[i]
			break
		}
	}
	if tgt == nil {
		return nil, notFound("找不到目標場景「%s」(場景順序:%s)", tgtID, strings.Join(orderBefore, "、"))
	}
	if src.storage == storageStep && src.step != tgt.step {
		return nil, badLive("舊格式場景(storage=step)只能在同一個互動點內搬,不能搬到別的步驟;要跨步驟請先改成頂層場景")
	}
	for _, o := range ranges {
		if o.id != id && o.step == src.step && o.lo <= src.hi && src.lo <= o.hi {
			return nil, badLive("場景「%s」的範圍與要搬的場景「%s」重疊(都用到同一些 demo 項目),沒辦法整塊搬;先用 live_set_scene 調整其中一個的 demo 範圍", o.id, id)
		}
	}
	srcStep := steps[src.step].(map[string]any)
	srcItems := demoItems(srcStep)
	block := append([]any{}, srcItems[src.lo:src.hi+1]...)
	rest := append(append([]any{}, srcItems[:src.lo]...), srcItems[src.hi+1:]...)
	if len(rest) == 0 {
		return nil, badLive("搬走後第 %d 步的 demo 會變空(步驟至少要留一個 demo 項目)", src.step+1)
	}
	tgtStep := steps[tgt.step].(map[string]any)
	tgtItems := rest
	if tgt.step != src.step {
		tgtItems = demoItems(tgtStep)
	}
	anchor, _ := tgt.scene["from"].(string)
	if placeAfter {
		anchor, _ = tgt.scene["to"].(string)
	}
	ai := demoIndex(tgtItems, anchor)
	if ai < 0 {
		return nil, badLive("目標場景「%s」的邊界項目「%s」不在目標步驟的 demo 裡", tgtID, anchor)
	}
	at := ai
	if placeAfter {
		at = ai + 1
	}
	newTgt := append(append(append([]any{}, tgtItems[:at]...), block...), tgtItems[at:]...)
	srcStep["demo"] = rest
	tgtStep["demo"] = newTgt
	// 場景定義的順序:同一個清單裡跟著目標場景
	if src.storage == tgt.storage {
		var list []any
		if src.storage == storageTop {
			list, _ = sc["scenes"].([]any)
		} else {
			list = sceneList(srcStep)
		}
		def := list[src.listIdx]
		without := append(append([]any{}, list[:src.listIdx]...), list[src.listIdx+1:]...)
		ti := -1
		for i, x := range without {
			if m, ok := x.(map[string]any); ok && sameStep(m, tgt.scene) {
				ti = i
			}
		}
		if ti >= 0 {
			pos := ti
			if placeAfter {
				pos = ti + 1
			}
			moved := append(append(append([]any{}, without[:pos]...), def), without[pos:]...)
			if src.storage == storageTop {
				sc["scenes"] = moved
			} else {
				srcStep["scenes"] = moved
			}
		}
	}
	// 驗證:所有場景範圍還在、別的場景沒有被新位置切開
	after2 := sceneRanges(sc)
	if len(after2) != len(ranges) {
		return nil, badLive("搬完有場景的範圍失效,已取消")
	}
	blockIDs := map[string]bool{}
	for _, it := range block {
		blockIDs[itemID(it)] = true
	}
	for _, o := range after2 {
		if o.id == id {
			continue
		}
		items := demoItems(steps[o.step].(map[string]any))
		for i := o.lo; i <= o.hi; i++ {
			if blockIDs[itemID(items[i])] {
				return nil, badLive("目標位置落在場景「%s」的範圍中間,搬進去會切開它;換一個 after/before(例如別的場景邊界)", o.id)
			}
		}
	}
	moved := []string{}
	for _, it := range block {
		moved = append(moved, itemID(it))
	}
	return map[string]any{
		"moved_demo":   moved,
		"from_step":    src.step + 1,
		"to_step":      tgt.step + 1,
		"order_before": orderBefore,
		"order_after":  sceneOrder(after2),
	}, nil
}
