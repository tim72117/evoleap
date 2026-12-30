package scriptcheck

import (
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"testing"

	"github.com/tim72117/evoleap/internal/scriptcheck/scenespec"
)

func TestCheckSetDefBuiltins(t *testing.T) {
	for _, name := range scenespec.SetNames() {
		raw, err := scenespec.Seed(name)
		if err != nil {
			t.Fatal(err)
		}
		if p := CheckSetDef(raw); len(p) != 0 {
			t.Errorf("%s: %q", name, p)
		}
	}
}

const minimalSet = `{"sky":"#000000","ground":"none","layers":[{"id":"a","depth":0,"span":[0,100],"svg":"<g id=\"g1\"/><rect fill=\"url(#g1)\"/>"}],"props":[]}`

// with 把最小場景組改一下
func setWith(t *testing.T, change func(d, layer map[string]any)) []byte {
	var d map[string]any
	if err := json.Unmarshal([]byte(minimalSet), &d); err != nil {
		t.Fatal(err)
	}
	change(d, d["layers"].([]any)[0].(map[string]any))
	out, _ := json.Marshal(d)
	return out
}

func TestCheckSetDefRejects(t *testing.T) {
	if p := CheckSetDef([]byte(minimalSet)); len(p) != 0 {
		t.Fatal(p)
	}
	svg := func(s string) func(d, l map[string]any) { return func(_, l map[string]any) { l["svg"] = s } }
	many := func(n int, v any) []any {
		out := make([]any, n)
		for i := range out {
			out[i] = v
		}
		return out
	}
	cases := map[string]struct {
		change func(d, l map[string]any)
		want   string
	}{
		"controls": {func(d, _ map[string]any) { d["controls"] = map[string]any{} }, "保留欄位"},
		"未知欄位":     {func(d, _ map[string]any) { d["js"] = "x" }, "不認得的欄位"},
		"顏色名稱":     {func(d, _ map[string]any) { d["sky"] = "red" }, "#rrggbb"},
		"顏色注入":     {func(d, _ map[string]any) { d["ground"] = "url(https://a/b)" }, "#rrggbb"},
		"tint 超過": {func(d, _ map[string]any) {
			d["moods"] = map[string]any{"night": map[string]any{"tint": []any{1, 1, 9}}}
		}, "tint"},
		"repeat 太小":   {func(_, l map[string]any) { l["repeat"] = 1 }, "repeat"},
		"script":      {svg(`<script>alert(1)</script>`), "不能用 <script>"},
		"事件屬性":        {svg(`<g onload="x()"/>`), "不能用屬性"},
		"外部 url":      {svg(`<rect fill="URL(https://a/b)"/>`), "url(#id)"},
		"url 找不到":     {svg(`<rect fill="url(#nope)"/>`), "找不到對應的 id"},
		"url 空白":      {svg(`<g id="x"/><rect fill="url (#x)"/>`), "不能有空白"},
		"id 重複(大小寫)":  {svg(`<g id="x"/><g ID="x"/>`), "重複"},
		"模糊太大":        {svg(`<g style="filter: blur(9999px)"/>`), "超過上限"},
		"模糊科學記號":      {svg(`<g filter="blur(1e9px)"/>`), "超過上限"},
		"模糊用 em":      {svg(`<g filter="blur(10em)"/>`), "不能用"},
		"陰影太大":        {svg(`<g filter="drop-shadow(0 0 500px rgb(1,2,3))"/>`), "超過上限"},
		"元素太多":        {svg(strings.Repeat("<g/>", 600)), "元素最多"},
		"svg 太大":      {svg(`<path d="` + strings.Repeat("M0 0", 10000) + `"/>`), "svg 超過"},
		"整份太大":        {func(d, _ map[string]any) { d["sky"] = strings.Repeat("x", 300<<10) }, "超過 256 KB"},
		"圖層太多":        {func(d, l map[string]any) { d["layers"] = many(41, l) }, "最多 40"},
		"景物太多":        {func(d, _ map[string]any) { d["props"] = many(41, map[string]any{}) }, "最多 40"},
		"散佈太多":        {func(d, _ map[string]any) { d["scatter"] = many(17, map[string]any{}) }, "最多 16"},
		"depth 太近":    {func(_, l map[string]any) { l["depth"] = -1e9 }, "depth"},
		"數字爆掉":        {func(_, l map[string]any) { l["span"] = []any{0, 1e12} }, "超過上限"},
		"物件 svg 也要檢查": {func(d, _ map[string]any) { d["objects"] = map[string]any{"a": map[string]any{"svg": "<image/>"}} }, "不能用 <image>"},
		"景物 svg 也要檢查": {func(d, _ map[string]any) {
			d["props"] = []any{map[string]any{"id": "p", "x": 0, "depth": 0, "svg": "<a href=\"x\"/>"}}
		}, "不能用 <a>"},
		"危險名稱": {func(d, _ map[string]any) { d["moods"] = map[string]any{"__proto__": map[string]any{}} }, "不能用"},
		"moods 太多": {func(d, _ map[string]any) {
			m := map[string]any{}
			for i := range 9 {
				m[fmt.Sprintf("m%d", i)] = map[string]any{}
			}
			d["moods"] = m
		}, "最多 8"},
	}
	for name, c := range cases {
		got := strings.Join(CheckSetDef(setWith(t, c.change)), ";")
		if !strings.Contains(got, c.want) {
			t.Errorf("%s:%q,要有 %q", name, got, c.want)
		}
	}
	if p := CheckSetDef([]byte(`{"sky":1e999}`)); len(p) == 0 {
		t.Error("超大數字要拒絕")
	}
}

func TestSetResolver(t *testing.T) {
	custom := []byte(`{"moods":{"rain":{}}}`)
	run := func(script string, r SetResolver) []string {
		issues, err := Run([]byte(script), Options{RuleIDs: []string{"scenery-valid", "scenery-set-unverified"}, Sets: r})
		if err != nil {
			t.Fatal(err)
		}
		var out []string
		for _, i := range issues {
			out = append(out, string(i.Severity)+" "+i.Message)
		}
		return out
	}
	resolver := func(id string, v int) ([]byte, bool, error) { return custom, id == "mine" && v == 1, nil }
	if got := run(`{"scenery":{"set":"mine@1","mood":"rain"},"steps":[]}`, resolver); len(got) != 0 {
		t.Error(got)
	}
	for _, bad := range []string{"mine@2", "other@1", "park@2", "mine"} {
		if got := run(`{"scenery":{"set":"`+bad+`"},"steps":[]}`, resolver); len(got) != 1 || !strings.HasPrefix(got[0], "error ") {
			t.Error(bad, got)
		}
	}
	// 離線、查詢失敗:只提醒
	offline := []SetResolver{nil, func(string, int) ([]byte, bool, error) { return nil, false, errors.New("x") }}
	for _, r := range offline {
		for _, ref := range []string{"mine@1", "park@2"} {
			if got := run(`{"scenery":{"set":"`+ref+`","mood":"rain"},"steps":[]}`, r); len(got) != 1 || !strings.HasPrefix(got[0], "warn ") {
				t.Error(ref, got)
			}
		}
	}
}
