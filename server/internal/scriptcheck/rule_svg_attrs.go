package scriptcheck

import (
	"fmt"
	"math"
	"regexp"
	"slices"
	"strings"
)

// svg 演員(web/src/live/actors/svg/actor.ts)的形狀屬性白名單檢查:寫入腳本時就一次列出所有錯誤,
// 不用等頁面演出才一個一個看到。屬性用標準 SVG 名稱(width、height、stroke-width、font-size…),
// 舊簡寫(w、h、strokeWidth、dash、size…)仍可用。表格要和 actor.ts 的 BY_TYPE / COMMON / STD_ALIAS 一致,
// rule_svg_attrs_test.go 的 TestSvgTablesMatchActor 會讀 actor.ts 比對。
//
// 檢查範圍:cast.<id>.props 的 shapes、defs;步驟裡 svg 演員的 draw、define、tween、snap(含形狀 onClick 裡的動作)。
// tween、snap 在靜態檢查時不知道目標形狀的種類,所以只查屬性名稱是否存在於任何形狀、值的型別;
// 「這種形狀沒有這個屬性」留給頁面演出時的檢查。

const (
	svgNum = "number"
	svgStr = "string"
)

// svgShapeAttrs:每種形狀自己的屬性(內部名稱)與型別。
var svgShapeAttrs = map[string]map[string]string{
	"rect":    {"x": svgNum, "y": svgNum, "w": svgNum, "h": svgNum, "rx": svgNum},
	"circle":  {"cx": svgNum, "cy": svgNum, "r": svgNum},
	"ellipse": {"cx": svgNum, "cy": svgNum, "rx": svgNum, "ry": svgNum},
	"line":    {"x1": svgNum, "y1": svgNum, "x2": svgNum, "y2": svgNum},
	"polygon": {"points": svgStr},
	"path":    {"d": svgStr},
	"text":    {"x": svgNum, "y": svgNum, "text": svgStr, "size": svgNum, "anchor": svgStr, "weight": svgNum},
	"g":       {},
}

// svgCommonAttrs:所有形狀都有的屬性。
var svgCommonAttrs = map[string]string{
	"fill": svgStr, "stroke": svgStr, "strokeWidth": svgNum, "linecap": svgStr, "linejoin": svgStr, "dash": svgStr,
	"blur": svgNum, "opacity": svgNum, "tx": svgNum, "ty": svgNum, "rotate": svgNum, "scale": svgNum,
	"scaleX": svgNum, "scaleY": svgNum, "origin": svgStr, "cls": svgStr,
}

type svgAlias struct {
	to   string
	only string // 只對這種形狀有效;空字串 = 全部
}

// svgStdAlias:標準 SVG 名稱 → 內部名稱(同 actor.ts 的 STD_ALIAS)。
var svgStdAlias = map[string]svgAlias{
	"width": {"w", "rect"}, "height": {"h", "rect"},
	"stroke-width": {"strokeWidth", ""}, "stroke-linecap": {"linecap", ""}, "stroke-linejoin": {"linejoin", ""},
	"stroke-dasharray": {"dash", ""}, "font-size": {"size", "text"}, "font-weight": {"weight", "text"},
	"text-anchor": {"anchor", "text"}, "class": {"cls", ""},
}

// svgCamelHint:AI 常把標準名稱寫成駝峰式,這些寫法不收,錯誤時指到標準寫法。
var svgCamelHint = map[string]string{
	"strokeLinecap": "stroke-linecap", "strokeLinejoin": "stroke-linejoin", "strokeDasharray": "stroke-dasharray",
	"fontSize": "font-size", "fontWeight": "font-weight", "textAnchor": "text-anchor", "className": "class",
	"strokewidth": "stroke-width", "stroke_width": "stroke-width",
}

var svgReserved = map[string]bool{"id": true, "type": true, "parent": true, "onClick": true, "ref": true}

var (
	svgHex   = regexp.MustCompile(`(?i)^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$`)
	svgRGB   = regexp.MustCompile(`(?i)^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\)$`)
	svgNamed = []string{"none", "black", "white", "red", "green", "blue", "yellow", "orange", "purple", "pink", "gray", "grey", "brown", "cyan", "magenta", "transparent"}
	svgDash  = regexp.MustCompile(`^[0-9eE+\-., \n\t]*$`)
	svgActs  = []string{"draw", "tween", "snap", "undraw", "define"}
)

const svgLimit = 100000

func init() {
	Register(Rule{
		ID:       "svg-attrs",
		Doc:      "svg 演員的形狀屬性:type 要是支援的形狀、id 要有、必填屬性要寫、屬性名稱要在白名單(標準 SVG 名稱,舊簡寫也行)、值的型別與格式要對",
		Tags:     []string{"interface"},
		Severity: SeverityError,
		Check:    func(s *Script) []Issue { return analyze(s)["svg-attrs"] },
	})
}

// svgProps 檢查 cast.<id>.props 的 shapes 與 defs。
func (w *walker) svgProps(props map[string]any, path string) {
	if v, ok := props["shapes"]; ok {
		w.svgShapes(v, path+"/shapes")
	}
	if defs, ok := props["defs"].(map[string]any); ok {
		for _, name := range sortedKeys(defs) {
			w.svgShapes(defs[name], path+"/defs/"+name)
		}
	}
}

// svgOwns 判斷這個步驟的 draw、tween、snap、define 是不是 svg 演員的:
// 有 on 就看 on 指的演員;沒寫 on 時,cast 只有一位 svg 演員、而且沒有別的演員(有規範的)也會這些動作才算。
func (w *walker) svgOwns(st map[string]any, only string) bool {
	has := false
	for _, k := range svgActs {
		if _, ok := st[k]; ok {
			has = true
		}
	}
	if !has {
		return false
	}
	target := only
	if target == "" {
		target, _ = st["on"].(string)
	}
	if target != "" {
		it := w.cast[target]
		return it != nil && it.actor == "svg"
	}
	var svgs []string
	for _, id := range w.ids {
		it := w.cast[id]
		if it.actor == "svg" {
			svgs = append(svgs, id)
		} else if it.spec != nil && len(kindsIn(it.spec, st)) > 0 {
			return false // 別的演員也會這個動作,歸屬不明(由 ambiguous-action 處理)
		}
	}
	return len(svgs) == 1
}

// svgStep 檢查一個步驟裡 svg 演員的動作。
func (w *walker) svgStep(st map[string]any, path string) {
	for _, k := range svgActs {
		v, ok := st[k]
		if !ok {
			continue
		}
		w.svgAction(k, v, path+"/"+k)
	}
}

func (w *walker) svgAction(kind string, v any, path string) {
	switch kind {
	case "draw":
		w.svgShapes(v, path)
	case "define":
		if m, ok := v.(map[string]any); ok {
			for _, name := range sortedKeys(m) {
				w.svgShapes(m[name], path+"/"+name)
			}
		}
	case "tween", "snap":
		m, ok := v.(map[string]any)
		if !ok {
			w.svgAdd(path, kind+" 要寫成 { \"<形狀id>\": { 屬性… } }", "")
			return
		}
		for _, id := range sortedKeys(m) {
			attrs, ok := m[id].(map[string]any)
			if !ok {
				w.svgAdd(path+"/"+id, fmt.Sprintf("%s:「%s」的值要是物件", kind, id), "")
				continue
			}
			w.svgAttrs("", attrs, path+"/"+id, nil)
		}
	}
}

// svgShapes 檢查一批形狀(draw / shapes / define 的陣列)。
func (w *walker) svgShapes(v any, path string) {
	list, ok := v.([]any)
	if !ok {
		if m, isMap := v.(map[string]any); isMap {
			list = []any{m}
		} else {
			w.svgAdd(path, "形狀要是物件或物件陣列", "")
			return
		}
	}
	for i, item := range list {
		p := fmt.Sprintf("%s[%d]", path, i)
		o, ok := item.(map[string]any)
		if !ok {
			w.svgAdd(p, "每個形狀要是物件", "")
			continue
		}
		id, _ := o["id"].(string)
		if id == "" {
			w.svgAdd(p, "形狀要有 id(英數、底線、連字號、點,最長 64 字)", "")
		} else {
			p = fmt.Sprintf("%s[%d:%s]", path, i, id)
			if !svgIDRe.MatchString(id) {
				w.svgAdd(p, fmt.Sprintf("形狀 id「%s」不合法(英數、底線、連字號、點,最長 64 字)", id), "")
			}
		}
		typ, _ := o["type"].(string)
		if typ == "use" {
			if _, ok := o["ref"].(string); !ok {
				w.svgAdd(p, fmt.Sprintf("use「%s」要有 ref(已經 define 的範本名稱)", id), "")
			}
			w.svgAttrs("g", o, p, nil)
			continue
		}
		if _, ok := svgShapeAttrs[typ]; !ok {
			w.svgAdd(p+"/type", fmt.Sprintf("形狀「%s」的 type 要是 %s", id, strings.Join(sortedKeys(svgShapeAttrs), "、")), "")
			continue
		}
		seen := w.svgAttrs(typ, o, p, svgReserved)
		for _, need := range svgRequired[typ] {
			if !seen[need] {
				w.svgAdd(p, fmt.Sprintf("%s「%s」要寫 %s", typ, id, svgStdOr(typ, need)), fmt.Sprintf("%s 必填:%s", typ, strings.Join(svgStdList(typ, svgRequired[typ]), "、")))
			}
		}
		if click, ok := o["onClick"].(map[string]any); ok {
			for _, k := range svgActs {
				if cv, has := click[k]; has {
					w.svgAction(k, cv, p+"/onClick/"+k)
				}
			}
		}
	}
}

var svgIDRe = regexp.MustCompile(`^[A-Za-z0-9_.-]{1,64}$`)

var svgRequired = map[string][]string{
	"rect": {"x", "y", "w", "h"}, "circle": {"cx", "cy", "r"}, "ellipse": {"cx", "cy", "rx", "ry"},
	"line": {"x1", "y1", "x2", "y2"}, "polygon": {"points"}, "path": {"d"}, "text": {"x", "y", "text"},
}

// svgAttrs 檢查一個物件裡的屬性;typ 為空字串(tween、snap)時,名稱用「任何形狀都有的」聯集比對。
// 回傳這個物件寫了哪些內部名稱(給必填檢查用)。
func (w *walker) svgAttrs(typ string, o map[string]any, path string, skip map[string]bool) map[string]bool {
	seen := map[string]bool{}
	for _, k := range sortedKeys(o) {
		if skip[k] {
			continue
		}
		key, kind, ok := svgResolve(typ, k)
		if !ok {
			msg, fix := svgUnknown(typ, k)
			w.svgAdd(path+"/"+k, msg, fix)
			continue
		}
		if seen[key] {
			w.svgAdd(path+"/"+k, fmt.Sprintf("「%s」和同義的另一個寫法重複出現,只能寫一個", k), "")
			continue
		}
		seen[key] = true
		w.svgValue(key, kind, o[k], path+"/"+k, k)
	}
	return seen
}

// svgResolve 把屬性名稱換成內部名稱;回傳型別。typ 為空 = 查所有形狀的聯集。
func svgResolve(typ, k string) (key, kind string, ok bool) {
	key = k
	if a, has := svgStdAlias[k]; has && (typ == "" || a.only == "" || a.only == typ) {
		key = a.to
	}
	if kd, has := svgCommonAttrs[key]; has {
		return key, kd, true
	}
	if typ != "" {
		kd, has := svgShapeAttrs[typ][key]
		return key, kd, has
	}
	for _, attrs := range svgShapeAttrs {
		if kd, has := attrs[key]; has {
			return key, kd, true
		}
	}
	return key, "", false
}

func svgUnknown(typ, k string) (string, string) {
	where := typ
	if where == "" {
		where = "形狀"
	}
	fix := fmt.Sprintf("%s 可用的屬性:%s", where, strings.Join(svgAvailable(typ), "、"))
	if std, ok := svgCamelHint[k]; ok {
		fix = fmt.Sprintf("標準寫法是「%s」(連字號);%s 可用的屬性:%s", std, where, strings.Join(svgAvailable(typ), "、"))
	} else if s := suggest(k, svgAvailable(typ)); s != "" {
		fix = fmt.Sprintf("你是不是要寫「%s」?", s)
	}
	return fmt.Sprintf("svg:%s 沒有屬性「%s」", where, k), fix
}

// svgAvailable 列出一種形狀可用的屬性(標準名稱)。
func svgAvailable(typ string) []string {
	var internal []string
	if typ == "" {
		set := map[string]bool{}
		for _, attrs := range svgShapeAttrs {
			for k := range attrs {
				set[k] = true
			}
		}
		internal = keysOf(set)
	} else {
		internal = sortedKeys(svgShapeAttrs[typ])
	}
	internal = append(internal, sortedKeys(svgCommonAttrs)...)
	out := make([]string, 0, len(internal))
	for _, k := range internal {
		out = append(out, svgStdOr(typ, k))
	}
	return out
}

// svgStdOr 內部名稱 → 標準名稱(沒有對應就原樣)。
func svgStdOr(typ, key string) string {
	names := sortedKeys(svgStdAlias)
	for _, std := range names {
		a := svgStdAlias[std]
		if a.to == key && (a.only == "" || typ == "" || a.only == typ) {
			return std
		}
	}
	return key
}

func svgStdList(typ string, keys []string) []string {
	out := make([]string, len(keys))
	for i, k := range keys {
		out[i] = svgStdOr(typ, k)
	}
	return out
}

func (w *walker) svgValue(key, kind string, v any, path, written string) {
	if kind == svgNum {
		if key == "weight" {
			if s, ok := v.(string); ok {
				t := strings.ToLower(strings.TrimSpace(s))
				if t == "bold" || t == "normal" || regexp.MustCompile(`^[1-9]00$`).MatchString(t) {
					return
				}
				w.svgAdd(path, fmt.Sprintf("%s 要是數字 100–900,或 bold、normal", written), "")
				return
			}
		}
		f, ok := v.(float64)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) {
			w.svgAdd(path, fmt.Sprintf("%s 要是數字", written), "")
			return
		}
		if math.Abs(f) > svgLimit {
			w.svgAdd(path, fmt.Sprintf("%s 超出範圍(±%d)", written, svgLimit), "")
		}
		return
	}
	s, ok := v.(string)
	if !ok {
		w.svgAdd(path, fmt.Sprintf("%s 要是字串", written), "")
		return
	}
	switch key {
	case "fill", "stroke":
		if !svgColorOK(s) {
			w.svgAdd(path, fmt.Sprintf("%s 不接受「%s」,只能用 #rrggbb、rgb()、none、基本顏色名稱或 grad:<漸層名稱>", written, s), "")
		}
	case "linecap":
		w.svgEnum(path, written, s, []string{"butt", "round", "square"})
	case "linejoin":
		w.svgEnum(path, written, s, []string{"miter", "round", "bevel"})
	case "anchor":
		w.svgEnum(path, written, s, []string{"start", "middle", "end"})
	case "dash":
		if len(s) > 40 || !svgDash.MatchString(s) {
			w.svgAdd(path, fmt.Sprintf("%s 只能放數字與空格,例如 \"8 6\"", written), "")
		}
	}
}

func (w *walker) svgEnum(path, written, s string, ok []string) {
	if !slices.Contains(ok, s) {
		w.svgAdd(path, fmt.Sprintf("%s 只能是 %s", written, strings.Join(ok, "、")), "")
	}
}

func svgColorOK(s string) bool {
	c := strings.TrimSpace(s)
	if strings.HasPrefix(c, "grad:") {
		return len(c) > 5
	}
	return svgHex.MatchString(c) || svgRGB.MatchString(c) || slices.Contains(svgNamed, strings.ToLower(c))
}

func (w *walker) svgAdd(path, msg, fix string) {
	w.add("svg-attrs", path, msg, fix)
}
