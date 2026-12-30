// Package scenespec 是舞台佈景(腳本頂層 scenery)與場景組的共用規格。spec.json 是手寫的(白名單、上限、內建場景組名稱),
// 前端直接 import 同一個檔;seed/ 是內建場景組的內容(web/scripts/gen-scenery-spec.mjs 從 web/src/anim/data/sets 原樣複製)。
package scenespec

import (
	"embed"
	"encoding/json"
	"regexp"
	"slices"
	"strconv"
)

//go:embed spec.json
var raw []byte

// 內建場景組的完整內容,啟動時寫進資料庫。
//
//go:embed seed/*.json
var seeds embed.FS

// Seed 回傳內建場景組 name 的原始 JSON。
func Seed(name string) ([]byte, error) { return seeds.ReadFile("seed/" + name + ".json") }

// Set 是檢查腳本時需要知道的場景組資料:色調名稱、物件(名稱與動法)與散佈規則。
type Set struct {
	Moods   []string
	Objects map[string]any
	Scatter []any
}

// ParseSet 從一份場景組內容取出檢查腳本需要的部分。
func ParseSet(content []byte) (Set, error) {
	var d struct {
		Moods   map[string]any `json:"moods"`
		Objects map[string]any `json:"objects"`
		Scatter []any          `json:"scatter"`
	}
	if err := json.Unmarshal(content, &d); err != nil {
		return Set{}, err
	}
	s := Set{Objects: d.Objects, Scatter: d.Scatter}
	for name := range d.Moods {
		s.Moods = append(s.Moods, name)
	}
	slices.Sort(s.Moods)
	return s, nil
}

// Limits 是場景組的上限(只用在存進資料庫的場景組,不限制腳本自帶的 objects / scatter)。
type Limits struct {
	SetBytes              int     `json:"setBytes"`
	SVGBytes              int     `json:"svgBytes"`
	Layers                int     `json:"layers"`
	Props                 int     `json:"props"`
	Objects               int     `json:"objects"`
	Scatter               int     `json:"scatter"`
	Moods                 int     `json:"moods"`
	Anchors               int     `json:"anchors"`
	Motions               int     `json:"motions"`
	ElementsPerSVG        int     `json:"elementsPerSvg"`
	ElementsPerSet        int     `json:"elementsPerSet"`
	MinRepeat             float64 `json:"minRepeat"`
	MaxRepeat             float64 `json:"maxRepeat"`
	MaxCoord              float64 `json:"maxCoord"`
	MinSwayPeriod         float64 `json:"minSwayPeriod"`
	MaxTint               float64 `json:"maxTint"`
	BlurPx                float64 `json:"blurPx"`
	ShadowPx              float64 `json:"shadowPx"`
	FilterAmount          float64 `json:"filterAmount"`
	FiltersPerSet         int     `json:"filtersPerSet"`
	VersionsPerSet        int     `json:"versionsPerSet"`
	BytesPerMember        int     `json:"bytesPerMember"`
	SetsPerMember         int     `json:"setsPerMember"`
	ArchivedSetsPerMember int     `json:"archivedSetsPerMember"`
	TitleChars            int     `json:"titleChars"`
	DescriptionChars      int     `json:"descriptionChars"`
}

// Spec 是佈景規格。
type Spec struct {
	BuiltinSets   []string            `json:"builtinSets"`
	Moods         []string            `json:"moods"`
	Fields        []string            `json:"fields"`
	DefaultFade   float64             `json:"defaultFade"`
	DefaultBlur   float64             `json:"defaultBlur"`
	SVGTags       []string            `json:"svgTags"`
	SVGAttrs      []string            `json:"svgAttrs"`
	SVGStyleProps []string            `json:"svgStyleProps"`
	SVGFuncs      []string            `json:"svgFuncs"`
	SVGMaxParens  int                 `json:"svgMaxParens"`
	ObjectKeys    []string            `json:"objectKeys"`
	RuleKeys      []string            `json:"ruleKeys"`
	MotionKeys    map[string][]string `json:"motionKeys"`
	MaxCount      float64             `json:"maxCount"`
	MinEvery      float64             `json:"minEvery"`
	MinDepth      float64             `json:"minDepth"`
	Limits        Limits              `json:"limits"`
}

// Data 是解析好的規格(內嵌檔壞掉時啟動就 panic,測試抓得到)。
var Data = func() Spec {
	var s Spec
	if err := json.Unmarshal(raw, &s); err != nil {
		panic("scenespec: " + err.Error())
	}
	return s
}()

// Builtins 是內建場景組第 1 版(目前種子內容)的檢查資料。
var Builtins = func() map[string]Set {
	out := map[string]Set{}
	for _, name := range Data.BuiltinSets {
		content, err := Seed(name)
		if err != nil {
			panic("scenespec: " + err.Error())
		}
		if out[name], err = ParseSet(content); err != nil {
			panic("scenespec: " + name + ": " + err.Error())
		}
	}
	return out
}()

// SetNames 是內建場景組名稱(照前端順序)。
func SetNames() []string { return slices.Clone(Data.BuiltinSets) }

var refRe = regexp.MustCompile(`^([A-Za-z0-9_-]{1,64})(?:@([1-9][0-9]{0,8}))?$`)

// ParseRef 解析場景組引用(同前端 parseSetRef):"id@版本";只有內建可以寫裸名(第 1 版)。
func ParseRef(ref string) (id string, version int, ok bool) {
	m := refRe.FindStringSubmatch(ref)
	if m == nil {
		return "", 0, false
	}
	if m[2] == "" {
		return m[1], 1, slices.Contains(Data.BuiltinSets, m[1])
	}
	version, _ = strconv.Atoi(m[2])
	return m[1], version, true
}

// CollectRefs 走訪整份腳本,回傳所有 scenery.set 與 sceneryRefs 寫的引用(同前端 collectSetRefs;排序、不重複)。
func CollectRefs(script any) []string {
	seen := map[string]bool{}
	var walk func(any)
	walk = func(v any) {
		switch x := v.(type) {
		case []any:
			for _, e := range x {
				walk(e)
			}
		case map[string]any:
			for k, e := range x {
				if m, ok := e.(map[string]any); ok && k == "scenery" {
					if set, ok := m["set"].(string); ok {
						seen[set] = true
					}
				}
				if list, ok := e.([]any); ok && k == "sceneryRefs" {
					for _, r := range list {
						if s, ok := r.(string); ok {
							seen[s] = true
						}
					}
				}
				walk(e)
			}
		}
	}
	walk(script)
	out := make([]string, 0, len(seen))
	for s := range seen {
		out = append(out, s)
	}
	slices.Sort(out)
	return out
}
