package scriptcheck

import (
	"strings"
	"testing"
)

// 用 chat / browser 兩個演員的真實規範寫最小腳本(規範來源是內嵌的 ifacespec/spec.json)。
func ifaceScript(cast, steps string) []byte {
	return []byte(`{"title":"t","cast":{` + cast + `},"steps":[` + steps + `]}`)
}

const (
	castChat    = `"c":{"actor":"chat","props":{"title":"甲"}}`
	castBrowser = `"b":{"actor":"browser","props":{"site":"x"}}`
)

func runRule(t *testing.T, data []byte, rule string) []Issue {
	t.Helper()
	got, err := Run(data, Options{RuleIDs: []string{rule}})
	if err != nil {
		t.Fatal(err)
	}
	return got
}

// 每條規則的正反例:反例要剛好一筆、路徑與訊息含指定文字;正例要沒有問題。
func TestInterfaceAndStructureRules(t *testing.T) {
	type tc struct {
		name, rule, cast, steps string
		wantPath, wantMsg, fix  string // 空 wantPath = 要通過
	}
	for _, c := range []tc{
		{"unknown-actor 通過", "unknown-actor", castChat, `{"show":"c"}`, "", "", ""},
		{"unknown-action 只有旁白/pause 的步驟不是動作", "unknown-action", castChat, `{"narration":"只有旁白"},{"pause":true},{"chapter":"章"}`, "", "", ""},
		{"unknown-actor 打錯字", "unknown-actor", `"b":{"actor":"brwser"}`, `{"show":"b"}`, "/cast/b/actor", "沒有演員「brwser」", "你是不是要寫「browser」"},
		{"unknown-actor 完全不存在", "unknown-actor", `"b":{"actor":"zzzzzz"}`, `{"show":"b"}`, "/cast/b/actor", "沒有演員", "演員清單"},
		{"device 包 photo-album 通過", "unknown-actor", `"ph":{"actor":"device","props":{"device":"iphone","actor":"photo-album"}}`, `{"show":"ph"}`, "", "", ""},
		{"device 包覆不存在的演員", "unknown-actor", `"ph":{"actor":"device","props":{"device":"iphone","actor":"zzzzzz"}}`, `{"show":"ph"}`, "/cast/ph/props/actor", "沒有演員", ""},
		{"device props 打錯字", "unknown-prop", `"ph":{"actor":"device","props":{"devce":"iphone","actor":"photo-album"}}`, `{"show":"ph"}`, "/cast/ph/props/devce", "device 不支援 props「devce」", ""},
		{"device 值不合法", "unknown-prop", `"ph":{"actor":"device","props":{"device":"watch","actor":"photo-album"}}`, `{"show":"ph"}`, "/cast/ph/props/device", "device", ""},
		{"removed-actor 通過", "removed-actor", castBrowser, `{"show":"b"}`, "", "", ""},
		{"removed-actor ai-float", "removed-actor", `"f":{"actor":"ai-float"}`, `{"show":"f"}`, "/cast/f/actor", "ai-float 已移除", ""},
		{"removed-actor 併入 browser 的 devtools", "removed-actor", `"d":{"actor":"devtools"}`, `{"show":"d"}`, "/cast/d/actor", "已經併入 browser", `"region": "devtools"`},
		{"removed-actor 寫在 props 裡", "removed-actor", `"p":{"actor":"player","props":{"base":{"actor":"ai-float"}}}`, `{"show":"p"}`, "/cast/p/props/base/actor", "ai-float", ""},
		{"unknown-prop 通過", "unknown-prop", castChat, `{"show":"c"}`, "", "", ""},
		{"unknown-prop 打錯字", "unknown-prop", `"c":{"actor":"chat","props":{"titel":"x"}}`, `{"show":"c"}`, "/cast/c/props/titel", "chat 不支援 props「titel」", "你是不是要寫「title」"},
		{"unknown-prop region 不合法", "unknown-prop", `"b":{"actor":"browser","props":{"region":"nope"}}`, `{"show":"b"}`, "/cast/b/props/region", "region 只能是", ""},
		{"unknown-prop region 合法改用區域規範", "unknown-prop", `"b":{"actor":"browser","props":{"region":"devtools"}}`, `{"show":"b"}`, "", "", ""},
		{"unknown-action 通過", "unknown-action", castChat, `{"receive":"嗨","from":"甲"}`, "", "", ""},
		{"unknown-action 打錯字", "unknown-action", castChat, `{"recieve":"嗨","from":"甲"}`, "/steps[0]/from", "沒有演員會這個動作", "你是不是要寫「receive」"},
		{"unknown-action 指定 on 的演員不會這個動作", "unknown-action", castChat + "," + castBrowser, `{"on":"c","site":"x"}`, "/steps[0]/site", "沒有演員會這個動作", ""},
		{"unknown-action-param 通過", "unknown-action-param", castChat, `{"receive":"嗨","from":"甲","narration":"旁白"}`, "", "", ""},
		{"unknown-action-param 打錯字", "unknown-action-param", castChat, `{"receive":"嗨","frm":"甲"}`, "/steps[0]/frm", "chat.receive 不支援欄位「frm」", "你是不是要寫「from」"},
		{"unknown-action-param show 帶動作", "unknown-action-param", castBrowser, `{"show":"b","site":"x","bogus":1}`, "/steps[0]/bogus", "browser.site 不支援欄位「bogus」", ""},
		{"unknown-action-param show 帶合法動作", "unknown-action-param", castBrowser, `{"show":"b","site":"x"}`, "", "", ""},
		{"unknown-target 通過", "unknown-target", castChat, `{"receive":"嗨","from":"甲","focus":"c:msg:last"}`, "", "", ""},
		{"unknown-target 不存在", "unknown-target", castChat, `{"receive":"嗨","from":"甲","focus":"c:bubble"}`, "/steps[0]/focus", "chat 沒有目標「bubble」", "可用的目標"},
		{"unknown-target callout", "unknown-target", castChat, `{"callout":"c:nope","text":"t"}`, "/steps[0]/callout", "沒有目標「nope」", ""},
		{"unknown-stage-field 通過", "unknown-stage-field", "", `{"card":"章","sub":"副","narration":"n"}`, "", "", ""},
		{"unknown-stage-field 打錯字", "unknown-stage-field", "", `{"card":"章","subb":"副"}`, "/steps[0]/subb", "舞台動作 card 不支援欄位「subb」", "你是不是要寫「sub」"},
		{"unknown-layout-key 通過(含 yield)", "unknown-layout-key", castChat, `{"layout":{"yield":true,"rail":false}}`, "", "", ""},
		{"unknown-layout-key 打錯字", "unknown-layout-key", castChat, `{"layout":{"yeild":true}}`, "/steps[0]/layout/yeild", "layout 不支援「yeild」", "你是不是要寫「yield」"},
		{"deprecated 不報(未棄用)", "deprecated-interface", castChat, `{"reply":"好"}`, "", "", ""},
		{"cast-shape 通過", "cast-shape", castChat, `{"show":"c"}`, "", "", ""},
		{"cast-shape 缺 actor", "cast-shape", `"c":{"props":{}}`, `{"show":"c"}`, "/cast/c/actor", "缺少 actor", ""},
		{"cast-shape props 不是物件", "cast-shape", `"c":{"actor":"chat","props":[1]}`, `{"show":"c"}`, "/cast/c/props", "props 要是物件", ""},
		{"cast-shape hidden 不是布林", "cast-shape", `"c":{"actor":"chat","hidden":"yes"}`, `{"show":"c"}`, "/cast/c/hidden", "hidden", ""},
		{"cast-shape stack free 通過", "cast-shape", `"c":{"actor":"chat","stack":"free"}`, `{"show":"c"}`, "", "", ""},
		{"cast-shape stack 大小寫", "cast-shape", `"c":{"actor":"chat","stack":"Free"}`, `{"show":"c"}`, "/cast/c/stack", "free", ""},
		{"cast-shape stack 布林", "cast-shape", `"c":{"actor":"chat","stack":true}`, `{"show":"c"}`, "/cast/c/stack", "free", ""},
		{"cast-shape place 型別", "cast-shape", `"c":{"actor":"chat","place":5}`, `{"show":"c"}`, "/cast/c/place", "place", ""},
		{"cast-ref-exists 通過", "cast-ref-exists", castChat, `{"show":"c"},{"on":"c","reply":"x"},{"move":{"c":"left"}}`, "", "", ""},
		{"cast-ref-exists on 不存在", "cast-ref-exists", castChat, `{"on":"cc","reply":"x"}`, "/steps[0]/on", "不存在的 cast 代號「cc」", "你是不是要寫「c」"},
		{"cast-ref-exists show 不存在", "cast-ref-exists", castChat, `{"show":"zz"}`, "/steps[0]/show", "「zz」", ""},
		{"cast-ref-exists focus 不存在", "cast-ref-exists", castChat, `{"callout":"x:window","text":"t"}`, "/steps[0]/callout", "不存在的 cast 代號「x」", ""},
		{"cast-ref-exists layout.place", "cast-ref-exists", castChat, `{"layout":{"place":{"q:base":{"slot":"base"}}}}`, "/steps[0]/layout/place/q:base", "「q」", ""},
		{"cast-ref-exists move 多位", "cast-ref-exists", castChat, `{"move":{"c":"left","q":"right"}}`, "/steps[0]/move/q", "「q」", ""},
		{"field-types ms 不是數字", "field-types", castChat, `{"show":"c","ms":"fast"}`, "/steps[0]/ms", "ms 要是", ""},
		{"field-types wait", "field-types", castChat, `{"wait":"1s"}`, "/steps[0]/wait", "wait", ""},
		{"field-types layout.yield 型別", "field-types", castChat, `{"layout":{"yield":"yes"}}`, "/steps[0]/layout/yield", "layout.yield 要寫", ""},
		{"field-types layout.yield {fade} 通過", "field-types", castChat, `{"layout":{"yield":{"fade":true}}}`, "", "", ""},
		{"field-types layout.yield {fade} 型別錯", "field-types", castChat, `{"layout":{"yield":{"fade":"x"}}}`, "/steps[0]/layout/yield/fade", "fade 要寫 true 或 false", ""},
		{"field-types layout.yield 物件多餘鍵", "field-types", castChat, `{"layout":{"yield":{"fade":true,"opacity":1}}}`, "/steps[0]/layout/yield/opacity", "物件只有 fade", ""},
		{"field-types layout.yield 通過", "field-types", castChat, `{"layout":{"yield":false}}`, "", "", ""},
		{"field-types demo 不是陣列", "field-types", castChat, `{"checkpoint":"x","demo":{"id":"a"}}`, "/steps[0]/demo", "demo 要是陣列", ""},
	} {
		t.Run(c.name, func(t *testing.T) {
			got := runRule(t, ifaceScript(c.cast, c.steps), c.rule)
			if c.wantPath == "" {
				if len(got) != 0 {
					t.Fatalf("要通過:%+v", got)
				}
				return
			}
			if len(got) != 1 {
				t.Fatalf("要剛好 1 筆:%+v", got)
			}
			g := got[0]
			if g.Rule != c.rule || g.Path != c.wantPath || !strings.Contains(g.Message, c.wantMsg) || !strings.Contains(g.Fix, c.fix) {
				t.Fatalf("不符:%+v(要 %s / %s / %s)", g, c.wantPath, c.wantMsg, c.fix)
			}
		})
	}
}

func TestSceneRules(t *testing.T) {
	mk := func(scenes string) []byte {
		return []byte(`{"cast":{` + castChat + `},"steps":[{"checkpoint":"x","id":"p","live":true,"demo":[{"id":"a"},{"id":"b"},{"id":"c"}],"scenes":[` + scenes + `]}]}`)
	}
	for name, c := range map[string]struct {
		scenes, rule, path, msg string
	}{
		"通過":           {`{"id":"s1","from":"a","to":"b"},{"id":"s2","from":"c","to":"c"}`, "scene-range-exists", "", ""},
		"from 不存在":     {`{"id":"s1","from":"zz","to":"b"}`, "scene-range-exists", "/steps[0]/scenes[0]/from", "不是這個互動點 demo 的項目 id"},
		"to 打錯字有建議":    {`{"id":"s1","from":"a","to":"bb"}`, "scene-range-exists", "/steps[0]/scenes[0]/to", "「bb」"},
		"from 在 to 後面": {`{"id":"s1","from":"c","to":"a"}`, "scene-range-exists", "/steps[0]/scenes[0]", "在 to"},
		"場景 id 重複":     {`{"id":"s1","from":"a","to":"a"},{"id":"s1","from":"b","to":"b"}`, "scene-id-unique", "/steps[0]/scenes[1]/id", "重複"},
		"場景 id 不重複":    {`{"id":"s1","from":"a","to":"a"},{"id":"s2","from":"b","to":"b"}`, "scene-id-unique", "", ""},
		"scenes 不是陣列":  {`1`, "field-types", "", ""},
	} {
		t.Run(name, func(t *testing.T) {
			got := runRule(t, mk(c.scenes), c.rule)
			if name == "scenes 不是陣列" {
				got = runRule(t, []byte(`{"cast":{},"steps":[{"checkpoint":"x","scenes":{"id":"s"}}]}`), "field-types")
				if len(got) != 1 || got[0].Path != "/steps[0]/scenes" {
					t.Fatalf("%+v", got)
				}
				return
			}
			if c.path == "" {
				if len(got) != 0 {
					t.Fatalf("要通過:%+v", got)
				}
				return
			}
			if len(got) != 1 || got[0].Path != c.path || !strings.Contains(got[0].Message, c.msg) {
				t.Fatalf("不符:%+v", got)
			}
		})
	}
	t.Run("沒有 demo 的互動點", func(t *testing.T) {
		got := runRule(t, []byte(`{"cast":{},"steps":[{"checkpoint":"x","scenes":[{"id":"s","from":"a","to":"a"}]}]}`), "scene-range-exists")
		if len(got) != 2 || !strings.Contains(got[0].Fix, "沒有 demo") {
			t.Fatalf("%+v", got)
		}
	})
}

// demo / scenes 裡的動作照 stage.focus 的演員檢查(沒寫 on 屬於 focus 演員);巢狀路徑要帶位置。
func TestInterfaceInsideCheckpoint(t *testing.T) {
	data := []byte(`{"cast":{` + castChat + `},"steps":[{"checkpoint":"x","stage":{"focus":"c:window"},
	 "demo":[{"id":"a","do":[{"at":0,"recieve":"嗨","from":"甲"}]}],
	 "scenes":[{"id":"s","from":"a","to":"a","initial":[{"reply":"好","bad":1}]}]}]}`)
	got := runRule(t, data, "unknown-action")
	if len(got) != 1 || got[0].Path != "/steps[0]/demo[0]/do[0]/from" {
		t.Fatalf("%+v", got)
	}
	got = runRule(t, data, "unknown-action-param")
	if len(got) != 1 || got[0].Path != "/steps[0]/scenes[0]/initial[0]/bad" {
		t.Fatalf("%+v", got)
	}
	bad := []byte(`{"cast":{` + castChat + `},"steps":[{"checkpoint":"x","stage":{"focus":"zz:window"}}]}`)
	if got := runRule(t, bad, "cast-ref-exists"); len(got) != 1 || got[0].Path != "/steps[0]/stage/focus" {
		t.Fatalf("%+v", got)
	}
}

func TestInterfaceSkipsPendingAndNoSpec(t *testing.T) {
	// claude-desktop 規範是 pending:不查動作與 props;fx 沒有規範(只查名稱存在)
	data := ifaceScript(`"d":{"actor":"claude-desktop","props":{"whatever":1}},"f":{"actor":"fx","props":{"x":1}}`, `{"on":"d","bogus":1},{"on":"f","bogus":2}`)
	for _, r := range []string{"unknown-prop", "unknown-action", "unknown-action-param", "unknown-actor"} {
		if got := runRule(t, data, r); len(got) != 0 {
			t.Fatalf("%s 要略過:%+v", r, got)
		}
	}
}

func TestInterfaceTagSelectsRules(t *testing.T) {
	rules, err := Select(Options{Tags: []string{"interface"}})
	if err != nil || len(rules) < 9 {
		t.Fatalf("%v %d", err, len(rules))
	}
	// 沒有 cast 的舊腳本:不驗參照也不誤報
	got, err := Run([]byte(`{"steps":[{"show":"x"},{"on":"y","foo":1}]}`), Options{Tags: []string{"interface", "structure"}})
	if err != nil || len(got) != 0 {
		t.Fatalf("%v %+v", err, got)
	}
}

func TestSuggest(t *testing.T) {
	for in, want := range map[string]string{"brwser": "browser", "titel": "title", "yeild": "yield", "zzzzzz": "", "ab": ""} {
		if got := suggest(in, []string{"browser", "title", "yield", "chat"}); got != want {
			t.Errorf("suggest(%q)=%q 要 %q", in, got, want)
		}
	}
}
