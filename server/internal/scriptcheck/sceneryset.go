package scriptcheck

// 場景組(存在資料庫的 "id@版本"):腳本引用的查詢(SetResolver),和整組內容的驗證(CheckSetDef)。
// 內容只在寫入時驗一次(store 的寫入都經過 CheckSetDef),前端信任存起來的資料,只把 svg 白名單再跑一次。

import (
	"encoding/json"
	"fmt"
	"math"
	"regexp"
	"slices"
	"strconv"
	"strings"

	"github.com/tim72117/evoleap/internal/scriptcheck/scenespec"
)

// SetResolver 依 id、版本取場景組內容。found = false 代表沒有(或這個人看不到);err 代表查不了(照「無法確認」處理)。
type SetResolver func(id string, version int) (content []byte, found bool, err error)

type setStatus int

const (
	setFound setStatus = iota
	setMissing
	// setUnverified:引用寫法對,但沒有辦法查(離線檢查自訂場景組或內建的新版本)
	setUnverified
)

type setLookup struct {
	set    *scenespec.Set
	status setStatus
}

// sceneSet 查腳本引用的場景組;同一次檢查裡同一個引用只查一次。
func (s *Script) sceneSet(ref string) (*scenespec.Set, setStatus) {
	if got, ok := s.setMemo[ref]; ok {
		return got.set, got.status
	}
	got := s.lookupSet(ref)
	if s.setMemo == nil {
		s.setMemo = map[string]setLookup{}
	}
	s.setMemo[ref] = got
	return got.set, got.status
}

func (s *Script) lookupSet(ref string) setLookup {
	id, version, ok := scenespec.ParseRef(ref)
	if !ok {
		return setLookup{status: setMissing}
	}
	// 查得到資料庫就以存的內容為準;查不到時,內建第 1 版用內嵌的種子
	builtin, isBuiltin := scenespec.Builtins[id]
	fallback := func(status setStatus) setLookup {
		if isBuiltin && version == 1 {
			return setLookup{set: &builtin, status: setFound}
		}
		return setLookup{status: status}
	}
	if s.sets == nil {
		return fallback(setUnverified)
	}
	content, found, err := s.sets(id, version)
	if err != nil {
		return fallback(setUnverified)
	}
	if !found {
		return fallback(setMissing)
	}
	set, err := scenespec.ParseSet(content)
	if err != nil {
		return setLookup{status: setUnverified}
	}
	return setLookup{set: &set, status: setFound}
}

func init() {
	Register(Rule{
		ID:       "scenery-set-unverified",
		Doc:      "引用了這次查不到內容的場景組(離線檢查自訂場景組):提醒,不算錯",
		Tags:     []string{"structure"},
		Severity: SeverityWarn,
		Check: func(s *Script) []Issue {
			var out []Issue
			for _, ref := range scenespec.CollectRefs(s.Raw) {
				if _, status := s.sceneSet(ref); status == setUnverified {
					out = append(out, Issue{Path: "scenery", Message: "場景組「" + ref + "」這次沒辦法確認(離線檢查查不到資料庫),跳過它的色調與物件檢查"})
				}
			}
			return out
		},
	})
}

// ---------- 整組內容的驗證 ----------

var (
	setColorRe  = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)
	setIDRe     = regexp.MustCompile(`^[A-Za-z0-9_.-]{1,64}$`)
	setNameRe   = regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_-]{0,31}$`)
	setURLRefRe = regexp.MustCompile(`(?i)url\([\t\n\f\r ]*['"]?#([A-Za-z0-9_.:-]+)`)
	setURLGapRe = regexp.MustCompile(`(?i)url[\t\n\f\r ]+\(`)
	setFilterRe = regexp.MustCompile(`(?i)(blur|brightness|contrast|saturate|grayscale|sepia|hue-rotate|drop-shadow)[\t\n\f\r ]*\(`)
	setColorFn  = regexp.MustCompile(`(?i)(rgba?|hsla?)\([^()]*\)|#[0-9a-f]+`)
	setAmountRe = regexp.MustCompile(`^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)(px|deg|%)?$`)
	setWordRe   = regexp.MustCompile(`^[A-Za-z]+$`)
)

// reservedNames 是當作物件鍵會在前端出事的名字
var reservedNames = []string{"constructor", "prototype", "toString", "valueOf", "hasOwnProperty"}

// 錯誤清單與每一條訊息的上限:訊息會引用呼叫端給的內容(欄位名、id),不能整段丟回去。
const maxProblems, maxProblemChars = 50, 200

// filtersExceeded:濾鏡函式超過整組上限之後就不用再往下看了。
func (c *setCheck) filtersExceeded() bool { return c.filters > scenespec.Data.Limits.FiltersPerSet }

type setCheck struct {
	out      []string
	ids      map[string]bool
	refs     []string
	elements int
	filters  int
}

func (c *setCheck) add(format string, a ...any) {
	if len(c.out) < maxProblems {
		c.out = append(c.out, shorten(fmt.Sprintf(format, a...), maxProblemChars))
	}
}

func (c *setCheck) object(v any, where string, allowed ...string) (map[string]any, bool) {
	m, ok := v.(map[string]any)
	if !ok {
		c.add("%s:要是物件", where)
		return nil, false
	}
	for _, k := range sortedMapKeys(m) {
		if !slices.Contains(allowed, k) {
			c.add("%s:不認得的欄位「%s」(有:%s)", where, k, strings.Join(allowed, "、"))
		}
	}
	return m, true
}

func (c *setCheck) number(v any, where string, lo, hi float64) {
	if f, ok := v.(float64); !ok || !(f >= lo && f <= hi) {
		c.add("%s:要是 %s 到 %s 的數字", where, strconv.FormatFloat(lo, 'f', -1, 64), strconv.FormatFloat(hi, 'f', -1, 64))
	}
}

func (c *setCheck) pair(v any, where string) {
	a, ok := v.([]any)
	if !ok || len(a) != 2 || !isNum(a[0]) || !isNum(a[1]) || !(a[0].(float64) < a[1].(float64)) {
		c.add("%s:要是 [小, 大]", where)
	}
}

func (c *setCheck) color(v any, where string, none bool) {
	s, ok := v.(string)
	if ok && (setColorRe.MatchString(s) || (none && s == "none")) {
		return
	}
	tail := ""
	if none {
		tail = " 或 none"
	}
	c.add("%s:顏色要寫 #rrggbb%s", where, tail)
}

func (c *setCheck) list(v any, where string, max int) []any {
	a, ok := v.([]any)
	if !ok {
		c.add("%s:要是陣列", where)
		return nil
	}
	if len(a) > max {
		c.add("%s:最多 %d 個(現在 %d)", where, max, len(a))
		return nil
	}
	return a
}

func (c *setCheck) table(v any, where string, max int) map[string]any {
	m, ok := v.(map[string]any)
	if !ok {
		c.add("%s:要是物件", where)
		return nil
	}
	if len(m) > max {
		c.add("%s:最多 %d 個(現在 %d)", where, max, len(m))
		return nil
	}
	for _, k := range sortedMapKeys(m) {
		if !setNameRe.MatchString(k) || slices.Contains(reservedNames, k) {
			c.add("%s:名稱「%s」不能用(英文字母開頭,英數、底線、連字號,最多 32 字)", where, k)
		}
	}
	return m
}

// filterProblem 檢查一個屬性值裡的濾鏡函式參數。
func (c *setCheck) filterProblem(value, where string) {
	l := scenespec.Data.Limits
	// 括號太多的值整個會被白名單擋掉,這裡不必再掃(每個濾鏡要往後找右括號)
	if c.filtersExceeded() || strings.Count(value, "(") > scenespec.Data.SVGMaxParens {
		return
	}
	for _, at := range setFilterRe.FindAllStringSubmatchIndex(value, l.FiltersPerSet+1) {
		name := strings.ToLower(value[at[2]:at[3]])
		if c.filters++; c.filtersExceeded() {
			c.add("%s:整組濾鏡函式最多 %d 個", where, l.FiltersPerSet)
			return
		}
		depth, end := 1, -1
		for i := at[1]; i < len(value); i++ {
			if value[i] == '(' {
				depth++
			} else if value[i] == ')' {
				if depth--; depth == 0 {
					end = i
					break
				}
			}
		}
		if end < 0 {
			c.add("%s:濾鏡 %s() 括號不成對", where, name)
			continue
		}
		args := setColorFn.ReplaceAllString(value[at[1]:end], " ")
		for _, tok := range strings.FieldsFunc(args, func(r rune) bool { return strings.ContainsRune(" \t\n\f\r,", r) }) {
			m := setAmountRe.FindStringSubmatch(tok)
			if m == nil {
				if name == "drop-shadow" && setWordRe.MatchString(tok) {
					continue // 顏色名稱
				}
				c.add("%s:濾鏡 %s() 的參數「%s」不能用(只收數字、px、deg、%%)", where, name, tok)
				continue
			}
			n, err := strconv.ParseFloat(m[1], 64)
			if m[2] == "%" {
				n /= 100
			}
			top := l.FilterAmount
			switch name {
			case "blur":
				top = l.BlurPx
			case "drop-shadow":
				top = l.ShadowPx
			case "hue-rotate":
				top = 360
			}
			if err != nil || !(math.Abs(n) <= top) {
				c.add("%s:濾鏡 %s() 的參數「%s」超過上限 %s", where, name, tok, strconv.FormatFloat(top, 'f', -1, 64))
			}
		}
	}
}

func (c *setCheck) svg(v any, where string) {
	l := scenespec.Data.Limits
	// 已經確定不收了,不用再掃
	if c.filtersExceeded() || len(c.out) >= maxProblems {
		return
	}
	svg, ok := v.(string)
	if !ok || svg == "" {
		c.add("%s:要有 svg 字串", where)
		return
	}
	if len(svg) > l.SVGBytes {
		c.add("%s:svg 超過 %d KB", where, l.SVGBytes/1024)
		return
	}
	elements := 0
	bad := scanSVG(svg, func() { elements++ }, func(name, value string) {
		if name == "id" {
			if c.ids[value] {
				c.add("%s:id「%s」重複(整組裡要唯一)", where, value)
			}
			c.ids[value] = true
			return
		}
		if setURLGapRe.MatchString(value) {
			c.add("%s:url( 中間不能有空白", where)
		}
		for _, m := range setURLRefRe.FindAllStringSubmatch(value, -1) {
			c.refs = append(c.refs, m[1])
		}
		c.filterProblem(value, where)
	})
	if bad != "" {
		c.add("%s:%s", where, bad)
	}
	if elements > l.ElementsPerSVG {
		c.add("%s:元素最多 %d 個(現在 %d)", where, l.ElementsPerSVG, elements)
	}
	c.elements += elements
}

// numbersWithin:整份內容裡的數字絕對值都不能超過上限(擋掉讓瀏覽器算到爆的值)。
func (c *setCheck) numbersWithin(v any, where string) {
	switch x := v.(type) {
	case float64:
		if math.Abs(x) > scenespec.Data.Limits.MaxCoord {
			c.add("%s:數字超過上限 %v", where, scenespec.Data.Limits.MaxCoord)
		}
	case []any:
		for i, e := range x {
			c.numbersWithin(e, fmt.Sprintf("%s[%d]", where, i))
		}
	case map[string]any:
		for _, k := range sortedMapKeys(x) {
			c.numbersWithin(x[k], where+"."+k)
		}
	}
}

// items 檢查 layers(layer = true)或 props。
func (c *setCheck) items(v any, field string, max int, layer bool) {
	l := scenespec.Data.Limits
	allowed := []string{"id", "x", "depth", "svg", "repeat", "aspect"}
	if layer {
		allowed = []string{"id", "depth", "span", "svg", "repeat", "aspect", "moods", "sway"}
	}
	seen := map[string]bool{}
	for i, raw := range c.list(v, field, max) {
		where := fmt.Sprintf("%s[%d]", field, i)
		m, ok := c.object(raw, where, allowed...)
		if !ok {
			continue
		}
		id, _ := m["id"].(string)
		if !setIDRe.MatchString(id) {
			c.add("%s:要有 id(英數、底線、連字號、點)", where)
		} else {
			where = field + "「" + id + "」"
			if seen[id] {
				c.add("%s:id 重複", where)
			}
			seen[id] = true
		}
		c.number(m["depth"], where+" depth", scenespec.Data.MinDepth, l.MaxCoord)
		if r, has := m["repeat"]; has {
			c.number(r, where+" repeat", l.MinRepeat, l.MaxRepeat)
		}
		if a, has := m["aspect"]; has && a != "landscape" && a != "portrait" {
			c.add("%s:aspect 只能是 landscape 或 portrait", where)
		}
		if layer {
			c.pair(m["span"], where+" span")
			if v, has := m["moods"]; has {
				for _, name := range c.list(v, where+" moods", l.Moods+len(scenespec.Data.Moods)) {
					if _, ok := name.(string); !ok {
						c.add("%s:moods 要是色調名稱", where)
					}
				}
			}
			if v, has := m["sway"]; has {
				if sway, ok := c.object(v, where+" sway", "x", "y", "angle", "period"); ok {
					c.number(sway["x"], where+" sway.x", -l.MaxCoord, l.MaxCoord)
					c.number(sway["y"], where+" sway.y", -l.MaxCoord, l.MaxCoord)
					c.number(sway["angle"], where+" sway.angle", -360, 360)
					c.number(sway["period"], where+" sway.period", l.MinSwayPeriod, l.MaxCoord)
				}
			}
		} else {
			c.number(m["x"], where+" x", -l.MaxCoord, l.MaxCoord)
		}
		c.svg(m["svg"], where)
	}
}

// CheckSetDef 檢查一份場景組內容(SetDef JSON),回傳所有問題;沒問題回空。
func CheckSetDef(content []byte) []string {
	l := scenespec.Data.Limits
	if len(content) > l.SetBytes {
		return []string{fmt.Sprintf("場景組超過 %d KB", l.SetBytes/1024)}
	}
	var raw any
	if err := json.Unmarshal(content, &raw); err != nil {
		return []string{"場景組不是合法的 JSON:" + err.Error()}
	}
	d, ok := raw.(map[string]any)
	if !ok {
		return []string{"場景組要是 JSON 物件"}
	}
	c := &setCheck{ids: map[string]bool{}}
	if _, has := d["controls"]; has {
		c.add("controls 是保留欄位,還不能用")
		delete(d, "controls")
	}
	c.object(d, "場景組", "schemaVersion", "sky", "ground", "layers", "props", "objects", "scatter", "anchors", "walkable", "moods")
	if v, has := d["schemaVersion"]; has && v != float64(1) {
		c.add("schemaVersion 只能是 1")
	}
	c.numbersWithin(d, "場景組")
	c.color(d["sky"], "sky", false)
	c.color(d["ground"], "ground", true)
	c.items(d["layers"], "layers", l.Layers, true)
	c.items(d["props"], "props", l.Props, false)

	objects := map[string]any{}
	if v, has := d["objects"]; has {
		if m := c.table(v, "objects", l.Objects); m != nil {
			objects = m
		}
	}
	for _, name := range sortedMapKeys(objects) {
		o, ok := objects[name].(map[string]any)
		if !ok {
			continue // mergedSceneryErrors 會報
		}
		c.svg(o["svg"], "物件「"+name+"」")
		if motion, _ := o["motion"].([]any); len(motion) > l.Motions {
			c.add("物件「%s」:motion 最多 %d 個", name, l.Motions)
		}
	}
	var scatter []any
	if v, has := d["scatter"]; has {
		scatter = c.list(v, "scatter", l.Scatter)
	}
	for _, msg := range mergedSceneryErrors(objects, sortedMapKeys(objects), scatter) {
		c.add("%s", msg)
	}
	for i, raw := range scatter {
		rule, _ := raw.(map[string]any)
		if scale, has := rule["scale"]; has {
			list, ok := scale.([]any)
			if !ok {
				list = []any{scale}
			}
			for _, v := range list {
				c.number(v, fmt.Sprintf("scatter[%d] scale", i), 0, 20)
			}
		}
	}

	if v, has := d["moods"]; has {
		moods := c.table(v, "moods", l.Moods)
		for _, name := range sortedMapKeys(moods) {
			where := "色調「" + name + "」"
			m, ok := c.object(moods[name], where, "sky", "ground", "tint")
			if !ok {
				continue
			}
			if sky, has := m["sky"]; has {
				c.color(sky, where+" sky", false)
			}
			if ground, has := m["ground"]; has {
				c.color(ground, where+" ground", true)
			}
			if tint, has := m["tint"]; has {
				a, ok := tint.([]any)
				if !ok || len(a) != 3 {
					c.add("%s:tint 要是三個數字", where)
					continue
				}
				for _, v := range a {
					c.number(v, where+" tint", 0, l.MaxTint)
				}
			}
		}
	}
	if v, has := d["anchors"]; has {
		anchors := c.table(v, "anchors", l.Anchors)
		for _, name := range sortedMapKeys(anchors) {
			if m, ok := c.object(anchors[name], "anchors."+name, "x", "depth"); ok {
				c.number(m["x"], "anchors."+name+".x", -l.MaxCoord, l.MaxCoord)
				c.number(m["depth"], "anchors."+name+".depth", -l.MaxCoord, l.MaxCoord)
			}
		}
	}
	if v, has := d["walkable"]; has {
		if m, ok := c.object(v, "walkable", "x", "depth"); ok {
			c.pair(m["x"], "walkable.x")
			c.pair(m["depth"], "walkable.depth")
		}
	}

	for _, ref := range c.refs {
		if !c.ids[ref] {
			c.add("url(#%s) 在這組場景裡找不到對應的 id", ref)
		}
	}
	if c.elements > l.ElementsPerSet {
		c.add("整組元素最多 %d 個(現在 %d)", l.ElementsPerSet, c.elements)
	}
	return c.out
}
