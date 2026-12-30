package scriptcheck

// 舞台佈景 scenery(選填):和前端 web/src/live/sceneryModel.ts 的 resolveScenery、web/src/anim/scenery.ts 的 sceneryErrors 同一套規則與訊息
// (場景組、色調、欄位等常數由 scenespec 內嵌)。改前端規則時這裡要跟著改,rule_scenery_test.go 會拿同一批案例比對兩邊。

import (
	"fmt"
	"maps"
	"math"
	"regexp"
	"slices"
	"strconv"
	"strings"

	"github.com/tim72117/evoleap/internal/scriptcheck/scenespec"
	"github.com/tim72117/evoleap/internal/scriptscene"
)

func init() {
	Register(Rule{
		ID:       "scenery-valid",
		Doc:      "舞台佈景 scenery(選填):場景組、色調、fade/blur、objects/scatter 參數要正確(和前端載入時的檢查一致)",
		Tags:     []string{"structure"},
		Severity: SeverityError,
		Check: func(s *Script) []Issue {
			c := &sceneryCheck{script: s, seen: map[string]bool{}}
			raw, has := s.Raw["scenery"]
			if has {
				c.report("scenery", "", sceneryErrors(raw, c.script.sceneSet))
			}
			base, _ := raw.(map[string]any)
			steps := s.Steps
			// 章節格式:檢查展開後的步驟(場景的 scenery 在那裡才變成步驟);展開失敗由別的地方報
			if scriptscene.HasChapters(s.Raw) {
				if flat, err := scriptscene.Expand(s.Raw); err == nil {
					steps, _ = flat["steps"].([]any)
				}
			}
			c.midSteps(steps)
			c.steps(base, steps, "steps")
			return c.out
		},
	})
}

// sceneryCheck 照順序把換景步驟疊到佈景上,每個結果都要合法;同一句訊息只報一次。
type sceneryCheck struct {
	script *Script
	out    []Issue
	seen   map[string]bool
}

func (c *sceneryCheck) report(path, where string, msgs []string) {
	for _, msg := range msgs {
		if c.seen[msg] {
			continue
		}
		c.seen[msg] = true
		c.out = append(c.out, Issue{Path: path, Message: "腳本的 scenery" + where + ":" + msg, Fix: `最短寫法 {"set": "park"};場景組:` + strings.Join(scenespec.SetNames(), "、")})
	}
}

func (c *sceneryCheck) midIssue(path, msg string) {
	c.out = append(c.out, Issue{Path: path, Message: "腳本的 scenery(" + path + "):" + msg, Fix: "mid 寫 true,只放在主時間軸、後面要接一步(例如 {\"go\": …});或拿掉 mid"})
}

func isMid(v any) bool {
	st, _ := v.(map[string]any)
	_, has := st["scenery"]
	return has && st["mid"] == true
}

// midSteps:主時間軸的 mid 要是布林,true 時後面要有不是 mid 的步驟(同前端 stage.ts 的載入檢查)。
func (c *sceneryCheck) midSteps(list []any) {
	for i, x := range list {
		st, _ := x.(map[string]any)
		v, has := st["mid"]
		if _, scenery := st["scenery"]; !scenery || !has {
			continue
		}
		path := fmt.Sprintf("steps[%d]", i)
		if _, ok := v.(bool); !ok {
			c.midIssue(path, "scenery 的 mid 只能是 true 或 false")
		} else if v == true && !slices.ContainsFunc(list[i+1:], func(y any) bool { return !isMid(y) }) {
			c.midIssue(path, "scenery 的 mid 要接著下一步,不能是最後一步")
		}
	}
}

// step:這一步有換景就套用並檢查,回傳套用後的佈景(nil = 沒有)。
func (c *sceneryCheck) step(state map[string]any, v any, path, where string) map[string]any {
	st, _ := v.(map[string]any)
	change, has := st["scenery"]
	if !has {
		return state
	}
	if change == false {
		return nil
	}
	patch, ok := change.(map[string]any)
	if !ok {
		return state // 型別錯由 field-types 報
	}
	next := mergeScenery(state, patch)
	c.report(path+"/scenery", where, sceneryErrors(next, c.script.sceneSet))
	return next
}

// list 依序走一串步驟(單一物件也算一步)。
func (c *sceneryCheck) list(state map[string]any, v any, path, where string) map[string]any {
	if one, ok := v.(map[string]any); ok {
		c.noMid(one, path)
		return c.step(state, one, path, where)
	}
	items, _ := v.([]any)
	for i, x := range items {
		p := fmt.Sprintf("%s[%d]", path, i)
		c.noMid(x, p)
		state = c.step(state, x, p, where)
	}
	return state
}

// noMid:回應裡的步驟(示範、選項、場景)沒有「下一步的中點」可言,不能寫 mid。
func (c *sceneryCheck) noMid(v any, path string) {
	st, _ := v.(map[string]any)
	if _, has := st["mid"]; has {
		if _, scenery := st["scenery"]; scenery {
			c.midIssue(path, "scenery 的 mid 只能寫在主時間軸")
		}
	}
}

// steps 走主時間軸;互動點裡的選項步驟、示範與場景從互動點當下的佈景疊起。
func (c *sceneryCheck) steps(state map[string]any, list []any, path string) {
	for i, x := range list {
		st, _ := x.(map[string]any)
		p := fmt.Sprintf("%s[%d]", path, i)
		state = c.step(state, st, p, "("+p+")")
		options, _ := st["options"].([]any)
		for j, o := range options {
			op, _ := o.(map[string]any)
			sub, _ := op["steps"].([]any)
			optionPath := fmt.Sprintf("%s/options[%d].steps", p, j)
			for k, y := range sub {
				c.noMid(y, fmt.Sprintf("%s[%d]", optionPath, k))
			}
			c.steps(state, sub, optionPath)
		}
		// before[項目 id]:那一項開始前的佈景(場景的進場動作從這裡疊起)
		before := map[string]map[string]any{}
		demo, _ := st["demo"].([]any)
		now := state
		for j, d := range demo {
			item, _ := d.(map[string]any)
			id, _ := item["id"].(string)
			before[id] = now
			now = c.list(now, item["do"], fmt.Sprintf("%s/demo[%d].do", p, j), "(項目 "+id+")")
		}
		scenes, _ := st["scenes"].([]any)
		for j, raw := range scenes {
			sc, _ := raw.(map[string]any)
			from, _ := sc["from"].(string)
			start, ok := before[from]
			if !ok {
				start = state
			}
			id, _ := sc["id"].(string)
			where := "(場景 " + id + ")"
			c.list(start, sc["initial"], fmt.Sprintf("%s/scenes[%d].initial", p, j), where)
			entry, _ := sc["entry"].(map[string]any)
			c.list(start, entry["flow"], fmt.Sprintf("%s/scenes[%d].entry.flow", p, j), where)
		}
	}
}

// mergeScenery 同前端的 mergeSceneryPatch:物件深度合併、陣列整個取代、null 刪鍵;不改到傳入的值。
func mergeScenery(base, patch map[string]any) map[string]any {
	out := maps.Clone(base)
	if out == nil {
		out = map[string]any{}
	}
	for k, v := range patch {
		switch x := v.(type) {
		case nil:
			delete(out, k)
		case map[string]any:
			at, _ := out[k].(map[string]any)
			out[k] = mergeScenery(at, x)
		default:
			out[k] = v
		}
	}
	return out
}

// jsNum 模擬前端比大小時的型別轉換(null → 0、布林 → 0/1、數字字串 → 數字),轉不了是 NaN。
func jsNum(v any) float64 {
	switch x := v.(type) {
	case nil:
		return 0
	case bool:
		if x {
			return 1
		}
		return 0
	case float64:
		return x
	case string:
		if strings.TrimSpace(x) == "" {
			return 0
		}
		if f, err := strconv.ParseFloat(strings.TrimSpace(x), 64); err == nil {
			return f
		}
	}
	return math.NaN()
}

func jsText(v any, has bool) string {
	switch {
	case !has:
		return "undefined"
	case v == nil:
		return "null"
	}
	return fmt.Sprint(v)
}

func isNum(v any) bool { _, ok := v.(float64); return ok }

func isInt(v any) bool {
	f, ok := v.(float64)
	return ok && f == math.Trunc(f)
}

// numRange:數字,或 [最小, 最大];回傳最小值。
func numRange(v any) (float64, bool) {
	if f, ok := v.(float64); ok {
		return f, true
	}
	a, ok := v.([]any)
	if !ok || len(a) != 2 || !isNum(a[0]) || !isNum(a[1]) || a[0].(float64) > a[1].(float64) {
		return 0, false
	}
	return a[0].(float64), true
}

// SVG 白名單檢查:和前端 sceneryModel.ts 的 unsafeSvg 同一套寫法與訊息(清單由 scenespec 內嵌)。
// 只收一小部分寫得完整的 SVG,確保「這裡讀到的」和「瀏覽器讀到的」一樣。
const svgSpace = `[\t\n\f\r ]`

var (
	sceneryOpenRe  = regexp.MustCompile(`^<([A-Za-z]+)`)
	sceneryCloseRe = regexp.MustCompile(`^</([A-Za-z]+)` + svgSpace + `*>`)
	sceneryAttrRe  = regexp.MustCompile(`^` + svgSpace + `+([A-Za-z_:][A-Za-z0-9_:.-]*)(?:` + svgSpace + `*=` + svgSpace + `*(?:"([^"<]*)"|'([^'<]*)'|([^\t\n\f\r "'=<>` + "`" + `]+)))?`)
	sceneryEndRe   = regexp.MustCompile(`^` + svgSpace + `*/?>`)
	// 屬性值裡不准的東西:控制字元、HTML 實體、CSS 跳脫與註解(瀏覽器解碼後會變成別的字)
	sceneryBadRe   = regexp.MustCompile(`[\x00-\x08\x0b\x0e-\x1f&\\@]|/\*`)
	sceneryLocalRe = regexp.MustCompile(`^` + svgSpace + `*(?:#[A-Za-z0-9_.:-]+|'#[A-Za-z0-9_.:-]+'|"#[A-Za-z0-9_.:-]+")` + svgSpace + `*\)`)
	sceneryPropRe  = regexp.MustCompile(`^` + svgSpace + `*([A-Za-z-]+)` + svgSpace + `*:`)
	sceneryIDRe    = regexp.MustCompile(`^[A-Za-z0-9_.:-]*$`)
)

const (
	svgExternal  = "不能有事件屬性、連結或外部資源"
	svgMalformed = "svg 寫法不完整(屬性之間要空格、引號要成對;文字裡的 < 請寫 &lt;)"
)

// funcBefore 回傳 value[:at] 結尾的函式名(小寫;名字和括號之間可以有空白)。只往回看名字本身:
// 用「以結尾對齊」的正規式會每次從頭掃,括號很多時是平方時間。
func funcBefore(value string, at int) string {
	end := at
	for end > 0 && strings.IndexByte("\t\n\f\r ", value[end-1]) >= 0 {
		end--
	}
	start := end
	for start > 0 {
		if c := value[start-1]; c == '-' || (c|0x20 >= 'a' && c|0x20 <= 'z') {
			start--
			continue
		}
		break
	}
	// 再長就不可能在白名單裡,不用整段轉小寫
	if end-start > 32 {
		return ""
	}
	return strings.ToLower(value[start:end])
}

// shorten 把引用進錯誤訊息的內容截短。
func shorten(s string, max int) string {
	n := 0
	for i := range s {
		if n == max {
			return s[:i] + "…"
		}
		n++
	}
	return s
}

func badSVGValue(name, value string) string {
	why := func(m string) string { return "屬性「" + name + "」" + m + "(" + svgExternal + ")" }
	if sceneryBadRe.MatchString(value) {
		return why("的值不能用 &、反斜線、@、註解或控制字元")
	}
	if strings.Count(value, "(") > scenespec.Data.SVGMaxParens {
		return why("的括號太多")
	}
	for at := range len(value) {
		if value[at] != '(' {
			continue
		}
		fn := funcBefore(value, at)
		if !slices.Contains(scenespec.Data.SVGFuncs, fn) {
			return why("用了不支援的函式")
		}
		if fn == "url" && !sceneryLocalRe.MatchString(value[at+1:]) {
			return why("的 url() 只能寫 url(#id)")
		}
	}
	if name == "id" && !sceneryIDRe.MatchString(value) {
		return why("只能用英數、底線、連字號、點、冒號")
	}
	if name == "style" {
		for _, decl := range strings.Split(value, ";") {
			if strings.Trim(decl, "\t\n\f\r ") == "" {
				continue
			}
			m := sceneryPropRe.FindStringSubmatch(decl)
			if m == nil || !slices.Contains(scenespec.Data.SVGStyleProps, strings.ToLower(m[1])) {
				return why("只能寫畫圖用的樣式")
			}
		}
	}
	return ""
}

// unsafeSVG 回傳一段 svg 不能用的原因;沒問題回空字串。
func unsafeSVG(svg string) string { return scanSVG(svg, nil, nil) }

// scanSVG 做同一套白名單檢查,順便把每個開始標籤與屬性(名稱轉小寫)交給呼叫端(場景組的額外檢查)。
func scanSVG(svg string, onTag func(), onAttr func(name, value string)) string {
	at := 0
	for {
		next := strings.IndexByte(svg[at:], '<')
		if next < 0 {
			return ""
		}
		at += next
		tag := sceneryCloseRe.FindStringSubmatch(svg[at:])
		closing := tag != nil
		if !closing {
			tag = sceneryOpenRe.FindStringSubmatch(svg[at:])
		}
		if tag == nil {
			return svgMalformed
		}
		if !slices.Contains(scenespec.Data.SVGTags, strings.ToLower(tag[1])) {
			return "不能用 <" + shorten(tag[1], 40) + ">(只能用畫圖的元素)"
		}
		at += len(tag[0])
		if closing {
			continue
		}
		if onTag != nil {
			onTag()
		}
		for {
			m := sceneryAttrRe.FindStringSubmatch(svg[at:])
			if m == nil {
				break
			}
			at += len(m[0])
			name := strings.ToLower(m[1])
			if !slices.Contains(scenespec.Data.SVGAttrs, name) {
				return "不能用屬性「" + shorten(m[1], 40) + "」(" + svgExternal + ")"
			}
			// 三種引號寫法只會有一個有值
			if onAttr != nil {
				onAttr(name, m[2]+m[3]+m[4])
			}
			if bad := badSVGValue(name, m[2]+m[3]+m[4]); bad != "" {
				return bad
			}
		}
		end := sceneryEndRe.FindString(svg[at:])
		if end == "" {
			return svgMalformed
		}
		at += len(end)
	}
}

func sceneryErrors(raw any, lookup func(ref string) (*scenespec.Set, setStatus)) []string {
	d := scenespec.Data
	spec, ok := raw.(map[string]any)
	if !ok {
		return []string{`scenery 要寫成物件,例如 { "set": "park" }`}
	}
	var errs []string
	add := func(format string, a ...any) { errs = append(errs, fmt.Sprintf(format, a...)) }
	for _, k := range sortedMapKeys(spec) {
		if !slices.Contains(d.Fields, k) {
			add("不認得的欄位「%s」(有:%s)", k, strings.Join(d.Fields, "、"))
		}
	}
	var set *scenespec.Set
	setRaw, hasSet := spec["set"]
	// 查不到內容(離線檢查自訂場景組):跳過需要場景組內容的檢查,由 scenery-set-unverified 提醒
	unverified := false
	if hasSet {
		name, _ := setRaw.(string)
		var status setStatus
		if set, status = lookup(name); status == setMissing {
			add("找不到場景組「%s」(有:%s)", jsText(setRaw, true), strings.Join(scenespec.SetNames(), "、"))
		}
		unverified = status == setUnverified
	}
	moods := slices.Clone(d.Moods)
	if set != nil {
		for _, m := range set.Moods {
			if !slices.Contains(moods, m) {
				moods = append(moods, m)
			}
		}
	}
	var mood any = "day"
	if v := spec["mood"]; v != nil {
		mood = v
	}
	if name, _ := mood.(string); !unverified && !slices.Contains(moods, name) {
		add("找不到色調「%s」(有:%s)", jsText(mood, true), strings.Join(moods, "、"))
	}
	within := func(key string, fallback, top float64) bool {
		v := spec[key]
		if v == nil {
			v = fallback
		}
		f, ok := v.(float64)
		return ok && f >= 0 && f <= top
	}
	if !within("fade", d.DefaultFade, 1) {
		add("fade 要在 0–1")
	}
	if !within("blur", d.DefaultBlur, 20) {
		add("blur 要在 0–20(px)")
	}
	var own []any
	switch v := spec["scatter"].(type) {
	case []any:
		own = v
	case map[string]any: // 前端的 flatMap 把單一物件當成一條規則
		own = []any{v}
	case nil:
	default:
		add("scatter 要是陣列")
	}
	if list, _ := spec["scatter"].([]any); !hasSet && len(list) == 0 {
		add("要寫 set(場景組)或 scatter(散佈物件)")
	}
	ownObjects, isObj := spec["objects"].(map[string]any)
	if !isObj && spec["objects"] != nil {
		add("objects 要是物件")
	}

	if len(errs) == 0 && !unverified {
		objects := map[string]any{}
		var order []string
		var scatter []any
		if set != nil {
			for _, k := range sortedMapKeys(set.Objects) {
				objects[k] = set.Objects[k]
				order = append(order, k)
			}
			scatter = append(scatter, set.Scatter...)
		}
		for _, k := range sortedMapKeys(ownObjects) {
			if _, dup := objects[k]; !dup {
				order = append(order, k)
			}
			objects[k] = ownObjects[k]
		}
		errs = append(errs, mergedSceneryErrors(objects, order, append(scatter, own...))...)
	}
	for _, name := range sortedMapKeys(ownObjects) {
		o, _ := ownObjects[name].(map[string]any)
		if svg, ok := o["svg"].(string); ok && svg != "" {
			if bad := unsafeSVG(svg); bad != "" {
				add("物件「%s」:%s", name, bad)
			}
		}
	}
	return errs
}

func sortedMapKeys(m map[string]any) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	slices.Sort(out)
	return out
}

// mergedSceneryErrors 檢查合併後(場景組 + 腳本自帶)的 objects 與 scatter;order 是物件名稱的列出順序。
func mergedSceneryErrors(objects map[string]any, order []string, scatter []any) []string {
	d := scenespec.Data
	var out []string
	add := func(format string, a ...any) { out = append(out, fmt.Sprintf(format, a...)) }
	unknown := func(where string, given map[string]any, allowed []string) {
		for _, k := range sortedMapKeys(given) {
			if !slices.Contains(allowed, k) {
				add("%s:不認得的參數「%s」(有:%s)", where, k, strings.Join(allowed, "、"))
			}
		}
	}
	motionNames := []string{"drift", "sway", "bob", "fall"}
	falls := map[string]bool{}
	for _, name := range order {
		where := "物件「" + name + "」"
		o, ok := objects[name].(map[string]any)
		if !ok {
			add("%s:要是物件", where)
			continue
		}
		unknown(where, o, d.ObjectKeys)
		if svg, _ := o["svg"].(string); svg == "" {
			add("%s:要有 svg 字串", where)
		}
		if w, has := o["width"]; has && !(jsNum(w) > 0) {
			add("%s:width 要大於 0", where)
		}
		motion, isList := o["motion"].([]any)
		if !isList && o["motion"] != nil {
			add("%s:motion 要是陣列", where)
		}
		for _, raw := range motion {
			m, _ := raw.(map[string]any)
			do, hasDo := m["do"]
			kind, _ := do.(string)
			if kind == "fall" {
				falls[name] = true
			}
			keys, known := d.MotionKeys[kind]
			if !known {
				add("%s:不認得的動法「%s」(有:%s)", where, jsText(do, hasDo), strings.Join(motionNames, "、"))
				continue
			}
			unknown(where+" "+kind, m, append([]string{"do"}, keys...))
			for _, k := range sortedMapKeys(m) {
				if k == "do" || !slices.Contains(keys, k) {
					continue
				}
				v := m[k]
				ok := isNum(v)
				if kind == "drift" {
					_, ok = numRange(v)
				}
				if !ok {
					tail := ""
					if kind == "drift" {
						tail = "或 [最小,最大]"
					}
					add("%s %s:%s 要是數字%s", where, kind, k, tail)
				} else if (k == "period" || (k == "speed" && kind == "fall")) && !(jsNum(v) > 0) {
					add("%s %s:%s 要大於 0", where, kind, k)
				}
			}
			if _, has := m["speed"]; kind == "drift" && !has {
				add("%s drift:要給 speed(px/秒)", where)
			}
		}
	}
	for i, raw := range scatter {
		where := fmt.Sprintf("scatter[%d]", i)
		rule, ok := raw.(map[string]any)
		if !ok {
			add("%s:要是物件", where)
			continue
		}
		unknown(where, rule, d.RuleKeys)
		names, isList := rule["object"].([]any)
		if !isList {
			names = []any{rule["object"]}
		}
		allText := len(names) > 0
		anyFall := false
		for _, n := range names {
			s, ok := n.(string)
			allText = allText && ok
			anyFall = anyFall || falls[s]
		}
		if !allText {
			add("%s:object 要寫物件名稱", where)
		} else {
			list := strings.Join(order, "、")
			if list == "" {
				list = "無,先寫 objects"
			}
			for _, n := range names {
				if objects[n.(string)] == nil {
					add("%s:找不到物件「%s」(有:%s)", where, n, list)
				}
			}
		}
		count, hasCount := rule["count"]
		every, hasEvery := rule["every"]
		if hasCount == hasEvery {
			add("%s:count 和 every 要給其中一個", where)
		}
		if hasCount && !(isInt(count) && jsNum(count) >= 1 && jsNum(count) <= d.MaxCount) {
			add("%s:count 要是 1–%v 的整數", where, d.MaxCount)
		}
		if hasEvery && !(jsNum(every) >= d.MinEvery) {
			add("%s:every 至少 %v", where, d.MinEvery)
		}
		if x, has := rule["x"]; has {
			a, isArr := x.([]any)
			if _, ok := numRange(x); !isArr || !ok || !(a[0].(float64) < a[1].(float64)) {
				add("%s:x 要是 [左,右]", where)
			}
		}
		if y, has := rule["y"]; has {
			pair, _ := y.([]any)
			var a, b any
			if len(pair) > 0 {
				a = pair[0]
			}
			if len(pair) > 1 {
				b = pair[1]
			}
			okB := b == "ground"
			if isNum(b) {
				okB = isNum(a) && a.(float64) <= b.(float64)
			}
			if !isNum(a) || !okB {
				add(`%s:y 要是 [上,下],落下的物件可寫 [高度,"ground"]`, where)
			} else if b == "ground" && !anyFall {
				add(`%s:只有 fall 的物件能用 "ground";地面物件不要寫 y`, where)
			}
		} else if anyFall {
			add(`%s:fall 的物件要給 y(例 [300,"ground"])`, where)
		}
		if v, has := rule["depth"]; has {
			if low, ok := numRange(v); !ok || low < d.MinDepth {
				add("%s:depth 要是數字或 [近,遠],最小 %v", where, d.MinDepth)
			}
		}
		if v, has := rule["scale"]; has {
			if low, ok := numRange(v); !ok || !(low > 0) {
				add("%s:scale 要是大於 0 的數字或 [最小,最大]", where)
			}
		}
		if v, has := rule["jitter"]; has && !(jsNum(v) >= 0 && jsNum(v) <= 1) {
			add("%s:jitter 要在 0–1", where)
		}
		if v, has := rule["seed"]; has && !isInt(v) {
			add("%s:seed 要是整數", where)
		}
	}
	return out
}
