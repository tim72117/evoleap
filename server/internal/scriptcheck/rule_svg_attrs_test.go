package scriptcheck

import (
	"os"
	"regexp"
	"slices"
	"strings"
	"testing"
)

const castSvg = `"v":{"actor":"svg"}`

func svgSteps(step string) []byte { return ifaceScript(castSvg, step) }

func svgMsgs(t *testing.T, data []byte) []string {
	t.Helper()
	var out []string
	for _, is := range runRule(t, data, "svg-attrs") {
		out = append(out, is.Path+" "+is.Message)
	}
	return out
}

func TestSvgAttrsAcceptsStandardAndLegacyNames(t *testing.T) {
	step := `{"draw":[` +
		`{"id":"a","type":"rect","x":1,"y":2,"width":30,"height":40,"stroke-width":2,"stroke-dasharray":"8 6","class":"k"},` +
		`{"id":"b","type":"rect","x":1,"y":2,"w":30,"h":40,"strokeWidth":2,"dash":"8 6","cls":"k"},` +
		`{"id":"c","type":"text","x":1,"y":2,"text":"hi","font-size":32,"font-weight":"bold","text-anchor":"middle","fill":"#fff"},` +
		`{"id":"d","type":"path","d":"M0 0L9 9","stroke":"grad:g","stroke-linecap":"round"}]}`
	if got := svgMsgs(t, svgSteps(step)); len(got) != 0 {
		t.Fatalf("合法寫法不該有問題:%v", got)
	}
}

func TestSvgAttrsReportsAllErrorsAtOnce(t *testing.T) {
	step := `{"draw":[` +
		`{"id":"t","type":"text","x":1,"cy":2,"text":"hi","weight":"heavy"},` +
		`{"id":"p","type":"path","d":"M0 0","strokeLinecap":"round"},` +
		`{"id":"r","type":"rect","x":1,"y":2,"width":"big","height":3}]}`
	got := strings.Join(svgMsgs(t, svgSteps(step)), "\n")
	for _, want := range []string{"沒有屬性「cy」", "要寫 y", "weight 要是數字", "沒有屬性「strokeLinecap」", "width 要是數字"} {
		if !strings.Contains(got, want) {
			t.Errorf("缺少「%s」:\n%s", want, got)
		}
	}
	// 駝峰式的標準名稱要指到連字號寫法
	for _, is := range runRule(t, svgSteps(step), "svg-attrs") {
		if strings.Contains(is.Message, "strokeLinecap") && !strings.Contains(is.Fix, "stroke-linecap") {
			t.Errorf("Fix 要指到標準寫法 stroke-linecap:%q", is.Fix)
		}
	}
}

func TestSvgAttrsDuplicateAndUnknownShape(t *testing.T) {
	got := strings.Join(svgMsgs(t, svgSteps(`{"draw":[{"id":"r","type":"rect","x":0,"y":0,"width":1,"w":2,"h":3},{"id":"z","type":"star"},{"type":"circle","cx":1,"cy":1,"r":1}]}`)), "\n")
	for _, want := range []string{"重複出現", "type 要是", "要有 id"} {
		if !strings.Contains(got, want) {
			t.Errorf("缺少「%s」:\n%s", want, got)
		}
	}
}

func TestSvgAttrsTweenSnapDefineProps(t *testing.T) {
	cast := `"v":{"actor":"svg","props":{"shapes":[{"id":"a","type":"circle","cx":1,"cy":1,"r":1,"fill":"purple-ish"}],"defs":{"bot":[{"id":"h","type":"rect","x":0,"y":0,"width":1}]}}}`
	step := `{"tween":{"a":{"cx":5,"nope":1,"stroke-width":"x"}},"ms":100},{"snap":{"a":{"opacity":"1"}}}`
	got := strings.Join(svgMsgs(t, ifaceScript(cast, step)), "\n")
	for _, want := range []string{"props/shapes", "fill 不接受", "props/defs/bot", "要寫 height", "沒有屬性「nope」", "stroke-width 要是數字", "opacity 要是數字"} {
		if !strings.Contains(got, want) {
			t.Errorf("缺少「%s」:\n%s", want, got)
		}
	}
}

func TestSvgAttrsOnClickAndOtherActorsUntouched(t *testing.T) {
	step := `{"draw":[{"id":"a","type":"circle","cx":1,"cy":1,"r":1,"onClick":{"tween":{"a":{"fillx":"#fff"}}}}]}`
	if got := strings.Join(svgMsgs(t, svgSteps(step)), "\n"); !strings.Contains(got, "onClick") {
		t.Errorf("onClick 裡的動作也要檢查:%s", got)
	}
	// 別的演員的 draw(例如 chat 沒有 draw,用不認得的欄位)不該被 svg 規則誤報
	if got := svgMsgs(t, ifaceScript(castChat, `{"say":"hi"}`)); len(got) != 0 {
		t.Errorf("非 svg 演員不該被檢查:%v", got)
	}
}

// 表格要和前端 actor.ts 一致:屬性集合、別名表都從 actor.ts 讀出來比對。
func TestSvgTablesMatchActor(t *testing.T) {
	src, err := os.ReadFile("../../../web/src/live/actors/svg/actor.ts")
	if err != nil {
		t.Skip("找不到 actor.ts:", err)
	}
	text := strings.ReplaceAll(string(src), "\r\n", "\n")
	keysOf := func(block string) []string {
		var out []string
		for _, m := range regexp.MustCompile(`([A-Za-z0-9]+):\s*(?:NUM|STR)`).FindAllStringSubmatch(block, -1) {
			out = append(out, m[1])
		}
		slices.Sort(out)
		return out
	}
	common := regexp.MustCompile(`const COMMON[^\n]*\{([^\n]*)\}`).FindStringSubmatch(text)
	if common == nil {
		t.Fatal("actor.ts 找不到 COMMON")
	}
	if got, want := keysOf(common[1]), sortedKeys(svgCommonAttrs); !slices.Equal(got, want) {
		t.Errorf("COMMON 不一致:actor.ts=%v go=%v", got, want)
	}
	for typ, attrs := range svgShapeAttrs {
		m := regexp.MustCompile(`(?m)^\s*` + typ + `:\s*\{([^}]*)\}`).FindStringSubmatch(text[strings.Index(text, "const BY_TYPE"):])
		if m == nil {
			t.Errorf("actor.ts 找不到 BY_TYPE.%s", typ)
			continue
		}
		if got, want := keysOf(m[1]), sortedKeys(attrs); !slices.Equal(got, want) {
			t.Errorf("BY_TYPE.%s 不一致:actor.ts=%v go=%v", typ, got, want)
		}
	}
	block := text[strings.Index(text, "const STD_ALIAS"):]
	block = block[:strings.Index(block, "}\n")+1]
	n := 0
	for _, m := range regexp.MustCompile(`'?([a-z-]+)'?:\s*\{\s*to:\s*'([A-Za-z]+)'(?:,\s*only:\s*'([a-z]+)')?`).FindAllStringSubmatch(block, -1) {
		n++
		a, ok := svgStdAlias[m[1]]
		if !ok || a.to != m[2] || a.only != m[3] {
			t.Errorf("STD_ALIAS %s 不一致:actor.ts=%v go=%+v", m[1], m[1:], a)
		}
	}
	if n != len(svgStdAlias) {
		t.Errorf("STD_ALIAS 數量不一致:actor.ts=%d go=%d", n, len(svgStdAlias))
	}
}
