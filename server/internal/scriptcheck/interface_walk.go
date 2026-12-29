package scriptcheck

import (
	"fmt"
	"regexp"
	"slices"
	"sort"
	"strings"
	"sync"

	"github.com/tim72117/evoleap/internal/scriptcheck/ifacespec"
)

// 「演員介面」與「結構參照」規則共用一次走訪(對應 web/scripts/check-script-interface.mjs 的 checkStep):
// 走過 cast 與每個步驟(含 checkpoint 的 options / demo.do / scenes.initial 與其他巢狀 do/initial),
// 把各規則的問題依規則代號收進 memo,各規則的 Check 只取自己的那份。路徑用 JSON 指標風格:/steps[3]/browser/site。

type castItem struct {
	id     string
	actor  string         // 實際演員(browser + region 已改寫)
	props  map[string]any // 改寫後的 props(去掉 region)
	rawAct string
	spec   *ifacespec.Spec
}

type walker struct {
	s    *Script
	d    *ifacespec.Data
	cast map[string]*castItem
	has  bool // 腳本有 cast 物件(沒有 cast 的舊腳本不驗參照)
	ids  []string
	out  map[string][]Issue
}

func (w *walker) add(rule, path, msg, fix string) {
	w.out[rule] = append(w.out[rule], Issue{Path: path, Message: msg, Fix: fix})
}

// analyze 走訪一次並快取在 Script 上。
func analyze(s *Script) map[string][]Issue {
	if s.memo != nil {
		return s.memo
	}
	s.memo = map[string][]Issue{}
	d, err := ifacespec.Load()
	if err != nil {
		// 內嵌規範壞了(建置問題):不 panic,回報一則明確的錯誤;其他介面規則因為沒有規範可比,不產生誤報
		s.memo["unknown-actor"] = []Issue{{Path: "/", Message: "演員介面規範(ifacespec/spec.json)讀取失敗:" + err.Error(), Fix: "重新執行 node web/scripts/gen-interface-spec.mjs 產生規範再建置"}}
		return s.memo
	}
	w := &walker{s: s, d: d, cast: map[string]*castItem{}, out: s.memo}
	w.run()
	return s.memo
}

var identRe = regexp.MustCompile(`^[A-Za-z0-9_-]+$`)

func (w *walker) run() {
	raw := w.s.Raw
	if v, ok := raw["title"]; ok {
		if t, isStr := v.(string); !isStr || strings.TrimSpace(t) == "" {
			w.add("field-types", "/title", "title 要是非空字串", "")
		}
	}
	w.loadCast()
	if steps, ok := raw["steps"].([]any); ok {
		for i, st := range steps {
			if m, ok := st.(map[string]any); ok {
				w.step(m, fmt.Sprintf("/steps[%d]", i))
			}
		}
	}
	// 互動腳本的巢狀步驟:其他頂層欄位裡的 do / initial 陣列
	keys := make([]string, 0, len(raw))
	for k := range raw {
		if !slices.Contains([]string{"cast", "steps", "title", "lesson"}, k) {
			keys = append(keys, k)
		}
	}
	sort.Strings(keys)
	for _, k := range keys {
		w.nested(raw[k], "/"+k, 0)
	}
}

func (w *walker) loadCast() {
	v, present := w.s.Raw["cast"]
	if !present {
		return
	}
	cm, ok := v.(map[string]any)
	if !ok {
		w.add("cast-shape", "/cast", "cast 要是物件(演員代號 → 演員設定)", `"cast": { "b": { "actor": "browser" } }`)
		return
	}
	w.has = true
	ids := make([]string, 0, len(cm))
	for id := range cm {
		ids = append(ids, id)
	}
	sort.Strings(ids)
	w.ids = ids
	for _, id := range ids {
		p := "/cast/" + id
		c, ok := cm[id].(map[string]any)
		if !ok {
			w.add("cast-shape", p, fmt.Sprintf("cast 的「%s」要是物件 { actor, props?, place? }", id), "")
			continue
		}
		act, ok := c["actor"].(string)
		if !ok || act == "" {
			w.add("cast-shape", p+"/actor", fmt.Sprintf("cast 的「%s」缺少 actor(演員名稱字串)", id), "")
			continue
		}
		var props map[string]any
		if pv, has := c["props"]; has {
			pm, isMap := pv.(map[string]any)
			if !isMap {
				w.add("cast-shape", p+"/props", "props 要是物件", "")
			} else {
				props = pm
			}
		}
		if h, has := c["hidden"]; has {
			if _, isBool := h.(bool); !isBool {
				w.add("cast-shape", p+"/hidden", "hidden 要是 true 或 false", "")
			}
		}
		if st, has := c["stack"]; has {
			if sv, isStr := st.(string); !isStr || sv != "free" {
				w.add("cast-shape", p+"/stack", "stack 只能寫 free(字串):浮動工具(ai-assistant)不自動堆在基底之上、照 layout.place 的 z 字面意義;不需要時整個欄位拿掉", `"stack": "free"`)
			}
		}
		if pl, has := c["place"]; has {
			switch pl.(type) {
			case string, map[string]any:
			default:
				w.add("cast-shape", p+"/place", "place 要寫語意名稱(字串)、矩形 { x, y, w, h } 或 { landscape, portrait }", "")
			}
		}
		it := &castItem{id: id, actor: act, rawAct: act, props: props}
		w.cast[id] = it
		w.checkActorName(it, p)
		w.removedInside(c["props"], p+"/props")
		if it.actor == "svg" && props != nil {
			w.svgProps(props, p+"/props")
		}
		if it.spec != nil {
			w.checkProps(it, p)
			w.checkEnums(it, p)
			w.checkWrappedName(it.actor, it.props, p)
		}
	}
}

// checkEnums:有固定選項的 props(例如 device 的 device)值不在選項內就報。
func (w *walker) checkEnums(it *castItem, p string) {
	for _, k := range sortedKeys(w.d.PropEnums[it.actor]) {
		v, has := it.props[k]
		if !has {
			continue
		}
		opts := w.d.PropEnums[it.actor][k]
		if s, ok := v.(string); !ok || !slices.Contains(opts, s) {
			w.add("unknown-prop", p+"/props/"+k, fmt.Sprintf("%s 的 %s 只能是 %s(目前是 %v)", it.actor, k, strings.Join(opts, "、"), v), "")
		}
	}
}

// checkWrappedName:包覆演員(device、ipad、phone-frame、player)裡被包的演員名稱要存在(已移除的由 removedInside 報)。
func (w *walker) checkWrappedName(actor string, props map[string]any, p string) {
	where, ok := w.d.Wrappers[actor]
	if !ok {
		return
	}
	path, m := p+"/props", props
	if where != "props" {
		path += "/" + where
		m = mapOf(props[where])
	}
	name, _ := m["actor"].(string)
	if name == "" {
		return
	}
	if _, bad := w.d.RemovedActors[name]; bad {
		return
	}
	if _, merged := w.d.MergedIntoBrowser[name]; merged {
		return
	}
	if !slices.Contains(w.d.KnownActors, name) {
		w.add("unknown-actor", path+"/actor", fmt.Sprintf("沒有演員「%s」", name), "演員清單見 web/src/live/actors/ 的資料夾名稱")
		return
	}
	w.checkWrappedName(name, mapOf(m["props"]), path)
}

// removedInside:已移除的演員寫在 props 裡(例如包覆演員的 actor)也要報。
func (w *walker) removedInside(v any, path string) {
	switch x := v.(type) {
	case map[string]any:
		if a, ok := x["actor"].(string); ok {
			if why, bad := w.d.RemovedActors[a]; bad {
				w.add("removed-actor", path+"/actor", why, "")
			} else if rep, merged := w.d.MergedIntoBrowser[a]; merged {
				w.add("removed-actor", path+"/actor", mergedMsg(a), mergedFix(rep))
			}
		}
		keys := make([]string, 0, len(x))
		for k := range x {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		for _, k := range keys {
			w.removedInside(x[k], path+"/"+k)
		}
	case []any:
		for i, e := range x {
			w.removedInside(e, fmt.Sprintf("%s[%d]", path, i))
		}
	}
}

func mergedMsg(a string) string {
	return fmt.Sprintf("演員「%s」已經併入 browser,不能直接當演員名稱", a)
}
func mergedFix(region string) string {
	return fmt.Sprintf(`改寫成 { "actor": "browser", "props": { "region": "%s", …原本的 props } }`, region)
}

func (w *walker) checkActorName(it *castItem, p string) {
	a := it.rawAct
	if why, bad := w.d.RemovedActors[a]; bad {
		w.add("removed-actor", p+"/actor", why, "")
		it.actor = ""
		return
	}
	if rep, merged := w.d.MergedIntoBrowser[a]; merged {
		w.add("removed-actor", p+"/actor", mergedMsg(a), mergedFix(rep))
		it.actor = ""
		return
	}
	if a == "browser" && it.props != nil {
		if rv, has := it.props["region"]; has {
			region, _ := rv.(string)
			target, ok := w.d.BrowserRegions[region]
			if !ok {
				w.add("unknown-prop", p+"/props/region", fmt.Sprintf("browser 的 region 只能是 %s(目前是 %v)", strings.Join(sortedKeys(w.d.BrowserRegions), "、"), rv), "")
				it.actor = ""
				return
			}
			np := map[string]any{}
			for k, v := range it.props {
				if k != "region" {
					np[k] = v
				}
			}
			it.props, it.actor = np, target
			a = target
		}
	}
	if !slices.Contains(w.d.KnownActors, a) {
		fix := "演員清單見 web/src/live/actors/ 的資料夾名稱"
		if s := suggest(a, w.d.KnownActors); s != "" {
			fix = fmt.Sprintf("你是不是要寫「%s」?", s)
		}
		w.add("unknown-actor", p+"/actor", fmt.Sprintf("沒有演員「%s」", a), fix)
		it.actor = ""
		return
	}
	it.spec = w.d.Specs[a]
}

func (w *walker) checkProps(it *castItem, p string) {
	sp := it.spec
	if sp.PropsOpen || sp.Status == "pending" {
		return
	}
	keys := sortedKeys(it.props)
	for _, k := range keys {
		st, ok := sp.Props[k]
		if !ok {
			fix := fmt.Sprintf("%s 可用的 props:%s", it.actor, strings.Join(sortedKeys(sp.Props), "、"))
			if s := suggest(k, sortedKeys(sp.Props)); s != "" {
				fix = fmt.Sprintf("你是不是要寫「%s」?", s)
			}
			w.add("unknown-prop", p+"/props/"+k, fmt.Sprintf("%s 不支援 props「%s」", it.actor, k), fix)
		} else if st == "deprecated" {
			w.add("deprecated-interface", p+"/props/"+k, fmt.Sprintf("%s 的 props「%s」已棄用", it.actor, k), "")
		}
	}
}

// ---------- 步驟 ----------

func (w *walker) isCommon(k string) bool { return slices.Contains(w.d.Common, k) }

func (w *walker) checkRef(ref any, path string) {
	if m, ok := ref.(map[string]any); ok {
		ref = m["target"]
	}
	s, ok := ref.(string)
	if !ok || !w.has {
		return
	}
	id, name, _ := strings.Cut(s, ":")
	it := w.cast[id]
	if it == nil {
		w.add("cast-ref-exists", path, fmt.Sprintf("目標「%s」指到不存在的 cast 代號「%s」", s, id), w.castHint(id))
		return
	}
	sp := it.spec
	if name == "" || sp == nil || sp.TargetsOpen || sp.Status == "pending" {
		return
	}
	for _, pat := range sp.Targets {
		if globMatch(pat, name) {
			return
		}
	}
	fix := fmt.Sprintf("%s 可用的目標:%s", it.actor, strings.Join(sp.Targets, "、"))
	w.add("unknown-target", path, fmt.Sprintf("%s 沒有目標「%s」(%s)", it.actor, name, s), fix)
}

func (w *walker) castHint(id string) string {
	if s := suggest(id, w.ids); s != "" {
		return fmt.Sprintf("你是不是要寫「%s」?(cast 有:%s)", s, strings.Join(w.ids, "、"))
	}
	return fmt.Sprintf("cast 有:%s", strings.Join(w.ids, "、"))
}

func (w *walker) needCast(id any, path string) {
	s, ok := id.(string)
	if !ok || !w.has {
		return
	}
	if w.cast[s] == nil {
		w.add("cast-ref-exists", path, fmt.Sprintf("指到不存在的 cast 代號「%s」", s), w.castHint(s))
	}
}

func (w *walker) step(st map[string]any, path string) {
	if v, ok := st["focus"]; ok {
		w.checkRef(v, path+"/focus")
	}
	if v, ok := st["callout"].(string); ok {
		w.checkRef(v, path+"/callout")
	}
	if on, ok := st["on"].(string); ok {
		w.needCast(on, path+"/on")
	}
	if v, ok := st["ms"]; ok {
		if n, isNum := v.(float64); !isNum || n < 0 {
			w.add("field-types", path+"/ms", "ms 要是 0 以上的數字(毫秒)", "")
		}
	}
	if v, ok := st["chapter"]; ok {
		if t, isStr := v.(string); !isStr || strings.TrimSpace(t) == "" {
			w.add("field-types", path+"/chapter", "chapter 要是非空字串", "")
		}
	}
	stageKind := ""
	for _, k := range w.d.Stage {
		if _, ok := st[k]; ok {
			stageKind = k
			break
		}
	}
	if stageKind != "" {
		w.stageStep(st, stageKind, path)
		// show / hide 可以同時帶該演員的動作(例如 { "show": "b", "site": "…" }):動作與參數照被 show 的演員檢查
		if slices.Contains(w.d.StagePresence, stageKind) {
			if id, ok := st[stageKind].(string); ok && w.cast[id] != nil {
				w.actorStep(st, path, id)
			}
		}
		return
	}
	w.actorStep(st, path, "")
}

func (w *walker) stageStep(st map[string]any, kind, path string) {
	if slices.Contains(w.d.StagePresence, kind) {
		if _, ok := st[kind].(string); !ok {
			w.add("field-types", path+"/"+kind, kind+" 要寫 cast 代號(字串)", "")
		} else {
			w.needCast(st[kind], path+"/"+kind)
		}
	}
	switch kind {
	case "card":
		if _, ok := st["card"].(string); !ok {
			w.add("field-types", path+"/card", "card 要是字串(章節卡文字)", "")
		}
	case "wait":
		if n, ok := st["wait"].(float64); !ok || n < 0 {
			w.add("field-types", path+"/wait", "wait 要是 0 以上的毫秒數", "")
		}
	case "move":
		switch mv := st["move"].(type) {
		case string:
			w.needCast(mv, path+"/move")
			if _, has := st["to"]; !has {
				w.add("field-types", path, "move 只寫一位演員時要有 \"to\"", `{ "move": "finder", "to": "center" }`)
			}
		case map[string]any:
			for _, id := range sortedKeys(mv) {
				w.needCast(id, path+"/move/"+id)
			}
		default:
			w.add("field-types", path+"/move", "move 要寫演員代號,或 { 演員代號: 位置 }", "")
		}
	case "spotlight":
		switch sp := st["spotlight"].(type) {
		case nil:
		case string:
			w.checkRef(strings.TrimSpace(sp), path+"/spotlight")
		default:
			w.add("field-types", path+"/spotlight", "spotlight 要寫「演員代號:目標」或 null(收起)", "")
		}
	case "layout":
		w.layoutStep(st["layout"], path+"/layout")
	case "scenery":
		// 合併後的內容由 scenery-valid 檢查
		if _, isMap := st["scenery"].(map[string]any); !isMap && st["scenery"] != false {
			w.add("field-types", path+"/scenery", `scenery 要寫成部分覆寫的物件(例如 { "mood": "night" }),或 false 關掉佈景`, "")
		}
	case "checkpoint":
		w.checkpoint(st, path)
	}
	// 舞台步驟可帶的欄位(checkpoint 欄位多且雜,由互動規則另行處理,這裡不查)
	if !slices.Contains(w.d.StageOpenFields, kind) {
		allowed := append(append([]string{kind}, w.d.Common...), w.d.StageFields[kind]...)
		for _, k := range sortedKeys(st) {
			if !slices.Contains(allowed, k) {
				fix := fmt.Sprintf("%s 可帶的欄位:%s", kind, strings.Join(append(append([]string{}, w.d.StageFields[kind]...), w.d.Common...), "、"))
				if s := suggest(k, allowed); s != "" {
					fix = fmt.Sprintf("你是不是要寫「%s」?", s)
				}
				w.add("unknown-stage-field", path+"/"+k, fmt.Sprintf("舞台動作 %s 不支援欄位「%s」", kind, k), fix)
			}
		}
	}
}

func (w *walker) layoutStep(v any, path string) {
	ly, ok := v.(map[string]any)
	if !ok {
		w.add("field-types", path, "layout 要寫成物件,例如 { \"rail\": false } 或 { \"yield\": true }", "")
		return
	}
	for _, k := range sortedKeys(ly) {
		if !slices.Contains(w.d.LayoutKeys, k) {
			fix := "layout 可用的鍵:" + strings.Join(w.d.LayoutKeys, "、")
			if s := suggest(k, w.d.LayoutKeys); s != "" {
				fix = fmt.Sprintf("你是不是要寫「%s」?", s)
			}
			w.add("unknown-layout-key", path+"/"+k, fmt.Sprintf("layout 不支援「%s」", k), fix)
			continue
		}
		x := ly[k]
		_, isBool := x.(bool)
		switch k {
		case "rail", "beside":
			if !isBool {
				w.add("field-types", path+"/"+k, fmt.Sprintf("layout.%s 要寫 true 或 false", k), "")
			}
		case "yield":
			w.yieldValue(x, path+"/yield")
		case "toolbar":
			if s, isStr := x.(string); !isBool && !(isStr && s == "used") {
				w.add("field-types", path+"/toolbar", `layout.toolbar 要寫 true、false 或 "used"`, "")
			}
		case "ms":
			if n, isNum := x.(float64); !isNum || n < 0 || n > 5000 {
				w.add("field-types", path+"/ms", "layout.ms 要寫 0 到 5000 的毫秒數", "")
			}
		case "inset":
			im, isMap := x.(map[string]any)
			if !isMap {
				w.add("field-types", path+"/inset", `layout.inset 要寫成物件,例如 { "bottom": 120 }`, "")
				break
			}
			for _, side := range sortedKeys(im) {
				if !slices.Contains([]string{"top", "right", "bottom", "left"}, side) {
					w.add("unknown-layout-key", path+"/inset/"+side, fmt.Sprintf("layout.inset 不支援「%s」", side), "只有 top、right、bottom、left")
				}
			}
		case "place":
			pm, isMap := x.(map[string]any)
			if !isMap {
				w.add("field-types", path+"/place", `layout.place 要寫成物件,例如 { "ws:player": { "slot": "base" } }`, "")
				break
			}
			for _, ref := range sortedKeys(pm) {
				id, _, _ := strings.Cut(ref, ":")
				w.needCast(id, path+"/place/"+ref)
			}
		}
	}
}

func (w *walker) checkpoint(st map[string]any, path string) {
	var focus string
	var withIDs []string
	if sg, ok := st["stage"].(map[string]any); ok {
		if f, ok := sg["focus"].(string); ok {
			focus, _, _ = strings.Cut(f, ":")
			w.checkRef(f, path+"/stage/focus")
		}
		if list, ok := sg["with"].([]any); ok {
			for i, x := range list {
				if id, ok := x.(string); ok {
					withIDs = append(withIDs, id)
					w.needCast(id, fmt.Sprintf("%s/stage/with[%d]", path, i))
				}
			}
		}
		if pl, ok := sg["place"].(map[string]any); ok {
			for _, ref := range sortedKeys(pl) {
				id, _, _ := strings.Cut(ref, ":")
				w.needCast(id, path+"/stage/place/"+ref)
			}
		}
	}
	if opts, ok := st["options"].([]any); ok {
		for j, o := range opts {
			om, _ := o.(map[string]any)
			steps, _ := om["steps"].([]any)
			for k, x := range steps {
				if xm, ok := x.(map[string]any); ok {
					w.step(xm, fmt.Sprintf("%s/options[%d]/steps[%d]", path, j, k))
				}
			}
		}
	} else if v, has := st["options"]; has && v != nil {
		w.add("field-types", path+"/options", "options 要是陣列", "")
	}
	// demo / scenes 的型別與範圍
	demoIDs := map[string]int{}
	if v, has := st["demo"]; has {
		demo, ok := v.([]any)
		if !ok {
			w.add("field-types", path+"/demo", "demo 要是陣列(每項 { id, at, do })", "")
		}
		for i, it := range demo {
			dm, ok := it.(map[string]any)
			if !ok {
				w.add("field-types", fmt.Sprintf("%s/demo[%d]", path, i), "demo 項目要是物件", "")
				continue
			}
			if id, ok := dm["id"].(string); ok && id != "" {
				if _, dup := demoIDs[id]; !dup {
					demoIDs[id] = i
				}
			}
			w.doSteps(dm["do"], fmt.Sprintf("%s/demo[%d]/do", path, i), focus, withIDs)
		}
	}
	if v, has := st["scenes"]; has {
		scenes, ok := v.([]any)
		if !ok {
			w.add("field-types", path+"/scenes", "scenes 要是陣列", "")
		}
		seen := map[string]int{}
		_, hasDemo := st["demo"]
		for i, it := range scenes {
			sp := fmt.Sprintf("%s/scenes[%d]", path, i)
			sc, ok := it.(map[string]any)
			if !ok {
				w.add("field-types", sp, "場景要是物件", "")
				continue
			}
			if id, ok := sc["id"].(string); ok && id != "" {
				if first, dup := seen[id]; dup {
					w.add("scene-id-unique", sp+"/id", fmt.Sprintf("場景 id「%s」和 scenes[%d] 重複", id, first), "改成不重複的 id")
				} else {
					seen[id] = i
				}
			}
			from, to := w.sceneEnd(sc, "from", sp, demoIDs, hasDemo), w.sceneEnd(sc, "to", sp, demoIDs, hasDemo)
			if from >= 0 && to >= 0 && from > to {
				w.add("scene-range-exists", sp, fmt.Sprintf("場景 from「%v」在 to「%v」後面", sc["from"], sc["to"]), "from 要在 to 之前(或相同)")
			}
			w.doSteps(sc["initial"], sp+"/initial", focus, withIDs)
		}
	}
}

// sceneEnd 驗證場景 from/to 指到存在的 demo 項目 id,回傳該項目的序號(不存在 -1)。
func (w *walker) sceneEnd(sc map[string]any, key, sp string, demoIDs map[string]int, hasDemo bool) int {
	v, has := sc[key]
	if !has {
		return -1 // 沒寫 from/to 的場景(只有 initial)不在這裡管
	}
	id, ok := v.(string)
	if !ok || id == "" {
		w.add("scene-range-exists", sp+"/"+key, fmt.Sprintf("場景的 %s 要是 demo 項目 id(字串)", key), "")
		return -1
	}
	idx, found := demoIDs[id]
	if !found {
		fix := "demo 項目 id 有:" + strings.Join(demoKeysByIndex(demoIDs), "、")
		if !hasDemo {
			fix = "這個互動點沒有 demo;場景的 from/to 要指到 demo 項目 id"
		} else if s := suggest(id, demoKeysByIndex(demoIDs)); s != "" {
			fix = fmt.Sprintf("你是不是要寫「%s」?", s)
		}
		w.add("scene-range-exists", sp+"/"+key, fmt.Sprintf("場景 %s「%s」不是這個互動點 demo 的項目 id", key, id), fix)
		return -1
	}
	return idx
}

func demoKeysByIndex(m map[string]int) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Slice(out, func(i, j int) bool { return m[out[i]] < m[out[j]] })
	return out
}

// doSteps 檢查 demo[].do / scenes[].initial 裡的步驟(可以是物件或陣列;每項可帶 at、afterPrev,沒寫 on 的演員動作屬於 stage.focus)。
func (w *walker) doSteps(v any, path, focus string, with []string) {
	var list []any
	switch x := v.(type) {
	case nil:
		return
	case []any:
		list = x
	default:
		list = []any{x}
	}
	for i, raw := range list {
		m, ok := raw.(map[string]any)
		if !ok {
			continue
		}
		x := map[string]any{}
		for k, v := range m {
			if k != "at" && k != "afterPrev" {
				x[k] = v
			}
		}
		if _, ok := m["asksOn"]; ok {
			continue
		}
		isStage := false
		for _, k := range w.d.Stage {
			if _, ok := x[k]; ok {
				isStage = true
			}
		}
		if !isStage && focus != "" {
			if _, has := x["on"]; !has {
				x["on"] = focus
			}
		}
		w.step(x, fmt.Sprintf("%s[%d]", path, i))
	}
}

func (w *walker) nested(v any, path string, depth int) {
	if depth > 6 {
		return
	}
	switch x := v.(type) {
	case []any:
		for i, e := range x {
			w.nested(e, fmt.Sprintf("%s[%d]", path, i), depth+1)
		}
	case map[string]any:
		for _, k := range sortedKeys(x) {
			e := x[k]
			if (k == "do" || k == "initial") && isList(e) {
				w.doSteps(e, path+"/"+k, "", nil)
			} else if k != "cast" && k != "steps" && k != "props" {
				w.nested(e, path+"/"+k, depth+1)
			}
		}
	}
}

func isList(v any) bool { _, ok := v.([]any); return ok }

// actorStep:非舞台步驟,找出這步屬於哪位演員,再查動作與欄位。
func (w *walker) actorStep(st map[string]any, path, only string) {
	if !w.has {
		return
	}
	if w.svgOwns(st, only) {
		w.svgStep(st, path)
	}
	var cand []string
	if only != "" {
		cand = []string{only}
	} else if on, ok := st["on"].(string); ok {
		if w.cast[on] != nil {
			cand = []string{on}
		}
	} else {
		cand = w.ids
	}
	var owners []string
	anyNoSpec := false
	for _, id := range cand {
		it := w.cast[id]
		if it.spec == nil || it.spec.Kinds == nil {
			anyNoSpec = true
			continue
		}
		if len(kindsIn(it.spec, st)) > 0 {
			owners = append(owners, id)
		}
	}
	if len(owners) > 1 {
		names := make([]string, len(owners))
		for i, id := range owners {
			names[i] = w.cast[id].actor
		}
		w.add("ambiguous-action", path, fmt.Sprintf("%s 都會這個動作,需要用 on 指定演員", strings.Join(names, "、")), `加上 "on": "<cast 代號>"`)
		return
	}
	if len(owners) == 0 {
		if anyNoSpec || len(cand) == 0 || only != "" {
			return
		}
		var extra, all []string
		for _, k := range sortedKeys(st) {
			if !w.isCommon(k) {
				extra = append(extra, k)
			}
		}
		for _, id := range cand {
			for k := range w.cast[id].spec.Kinds {
				all = append(all, k)
			}
		}
		sort.Strings(all)
		fix := "這些演員的動作:" + strings.Join(dedupe(all), "、")
		for _, k := range extra {
			if s := suggest(k, all); s != "" {
				fix = fmt.Sprintf("你是不是要寫「%s」?", s)
				break
			}
		}
		if sp := w.cast[cand[0]].spec; len(cand) == 1 && sp.Status == "pending" {
			return
		}
		if len(extra) == 0 {
			return // 只有共通欄位(旁白、pause…)的步驟不是動作
		}
		w.add("unknown-action", path+"/"+firstOr(extra, ""), fmt.Sprintf("沒有演員會這個動作(欄位:%s)", strings.Join(extra, "、")), fix)
		return
	}
	it := w.cast[owners[0]]
	sp := it.spec
	if sp.Status == "pending" {
		return
	}
	kinds := kindsIn(sp, st)
	for _, k := range kinds {
		if sp.Kinds[k].Status == "deprecated" {
			msg := fmt.Sprintf("%s 的動作「%s」已棄用", it.actor, k)
			if u := sp.Kinds[k].Use; u != "" {
				msg += ",改用 " + u
			}
			w.add("deprecated-interface", path+"/"+k, msg, "")
		}
	}
	allowed := w.allowedFor(sp, kinds)
	for _, k := range sortedKeys(st) {
		if !allowed[k] {
			fix := fmt.Sprintf("%s.%s 可帶的欄位:%s", it.actor, kinds[0], strings.Join(w.fieldList(sp, kinds), "、"))
			if s := suggest(k, keysOf(allowed)); s != "" {
				fix = fmt.Sprintf("你是不是要寫「%s」?", s)
			}
			w.add("unknown-action-param", path+"/"+k, fmt.Sprintf("%s.%s 不支援欄位「%s」", it.actor, kinds[0], k), fix)
		}
	}
	if slices.Contains(kinds, "inner") {
		w.inner(st["inner"], w.wrapped(it.actor, it.props), path+"/inner")
	}
}

func kindsIn(sp *ifacespec.Spec, st map[string]any) []string {
	var out []string
	for _, k := range sortedKeys(sp.Kinds) {
		if _, ok := st[k]; ok {
			out = append(out, k)
		}
	}
	return out
}

func (w *walker) allowedFor(sp *ifacespec.Spec, kinds []string) map[string]bool {
	a := map[string]bool{}
	for _, l := range [][]string{w.d.Common, w.d.Stage, sp.StepFields} {
		for _, k := range l {
			a[k] = true
		}
	}
	for k := range sp.Kinds {
		a[k] = true
	}
	for _, k := range kinds {
		for _, f := range sp.Kinds[k].Fields {
			a[f] = true
		}
	}
	return a
}

func (w *walker) fieldList(sp *ifacespec.Spec, kinds []string) []string {
	var out []string
	for _, k := range kinds {
		out = append(out, sp.Kinds[k].Fields...)
	}
	out = append(out, sp.StepFields...)
	return dedupe(append(out, w.d.Common...))
}

// wrapped 取出包覆演員(device、ipad、phone-frame 包 props.actor;player 的基底在 props.base)裡被包的 { actor, props }。
func (w *walker) wrapped(actor string, props map[string]any) map[string]any {
	where, ok := w.d.Wrappers[actor]
	if !ok {
		return nil
	}
	if where == "props" {
		return props
	}
	m, _ := props[where].(map[string]any)
	return m
}

func (w *walker) inner(v any, wrapped map[string]any, path string) {
	inner, ok := v.(map[string]any)
	if !ok {
		w.add("field-types", path, "inner 要寫成被包覆(或基底)演員的動作(物件)", "")
		return
	}
	name, _ := wrapped["actor"].(string)
	sp := w.d.Specs[name]
	if sp == nil {
		return
	}
	kinds := kindsIn(sp, inner)
	if len(kinds) == 0 {
		var extra []string
		for _, k := range sortedKeys(inner) {
			if !w.isCommon(k) {
				extra = append(extra, k)
			}
		}
		if len(extra) == 0 {
			return
		}
		w.add("unknown-action", path, fmt.Sprintf("%s 沒有這個動作(欄位:%s)", name, strings.Join(extra, "、")), "")
		return
	}
	allowedInner := map[string]bool{}
	for _, l := range [][]string{w.d.Common, sp.StepFields} {
		for _, k := range l {
			allowedInner[k] = true
		}
	}
	for k := range sp.Kinds {
		allowedInner[k] = true
	}
	for _, k := range kinds {
		for _, f := range sp.Kinds[k].Fields {
			allowedInner[f] = true
		}
	}
	for _, k := range sortedKeys(inner) {
		if !allowedInner[k] {
			w.add("unknown-action-param", path+"/"+k, fmt.Sprintf("%s.%s 不支援欄位「%s」", name, kinds[0], k), "")
		}
	}
	if slices.Contains(kinds, "inner") {
		w.inner(inner["inner"], w.wrapped(name, mapOf(wrapped["props"])), path+"/inner")
	}
}

func mapOf(v any) map[string]any { m, _ := v.(map[string]any); return m }
func firstOr(l []string, d string) string {
	if len(l) > 0 {
		return l[0]
	}
	return d
}

// ---------- 小工具 ----------

func sortedKeys[V any](m map[string]V) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

func keysOf(m map[string]bool) []string { return sortedKeys(m) }

func dedupe(l []string) []string {
	seen := map[string]bool{}
	var out []string
	for _, x := range l {
		if !seen[x] {
			seen[x] = true
			out = append(out, x)
		}
	}
	return out
}

// globMatch:規範的目標寫法用 * 當萬用字元(例如 file:*)。
func globMatch(pattern, name string) bool {
	if v, ok := globCache.Load(pattern); ok {
		return v.(*regexp.Regexp).MatchString(name)
	}
	re := regexp.MustCompile("^" + strings.ReplaceAll(regexp.QuoteMeta(pattern), `\*`, ".*") + "$")
	globCache.Store(pattern, re)
	return re.MatchString(name)
}

var globCache sync.Map // 規範的目標寫法 → 編譯好的 regexp

// suggest 回傳最像 name 的候選(編輯距離 ≤ 2 且不超過長度 1/3 以上,或互為前綴);沒有回傳空字串。
func suggest(name string, cands []string) string {
	best, bestD := "", 1<<30
	for _, c := range cands {
		if c == name || c == "" {
			continue
		}
		d := levenshtein(strings.ToLower(name), strings.ToLower(c))
		if len(name) >= 3 && len(c) >= 3 && (strings.HasPrefix(c, name) || strings.HasPrefix(name, c)) && d > 2 {
			d = 2
		}
		if d < bestD {
			best, bestD = c, d
		}
	}
	limit := 2
	if n := len([]rune(name)); n <= 3 {
		limit = 1
	}
	if bestD <= limit {
		return best
	}
	return ""
}

func levenshtein(a, b string) int {
	ra, rb := []rune(a), []rune(b)
	prev := make([]int, len(rb)+1)
	for j := range prev {
		prev[j] = j
	}
	for i := 1; i <= len(ra); i++ {
		cur := make([]int, len(rb)+1)
		cur[0] = i
		for j := 1; j <= len(rb); j++ {
			cost := 1
			if ra[i-1] == rb[j-1] {
				cost = 0
			}
			cur[j] = min(prev[j]+1, cur[j-1]+1, prev[j-1]+cost)
		}
		prev = cur
	}
	return prev[len(rb)]
}

// yieldValue 檢查 layout.yield:true(開始退避)、false(結束)或 { "fade": true|false }(退避中開關淡化;物件只認 fade)。
func (w *walker) yieldValue(x any, path string) {
	switch v := x.(type) {
	case bool:
	case map[string]any:
		for _, k := range sortedKeys(v) {
			if k != "fade" {
				w.add("field-types", path+"/"+k, fmt.Sprintf("layout.yield 不支援「%s」(物件只有 fade)", k), "")
			}
		}
		if _, isBool := v["fade"].(bool); !isBool {
			w.add("field-types", path+"/fade", "layout.yield.fade 要寫 true 或 false", `{ "layout": { "yield": { "fade": true } } }`)
		}
	default:
		w.add("field-types", path, `layout.yield 要寫 true、false 或 { "fade": true|false }`, "")
	}
}
