package scriptcheck

import (
	"strings"
	"testing"
)

// 小型內嵌腳本:一個互動點,場景用參數組出來
func script(scenes string) []byte {
	return []byte(`{"title":"t","steps":[{"card":"hi","narration":"嗨"},{"checkpoint":"試試","id":"play","live":true,"demo":[{"id":"a"},{"id":"b"}],"scenes":[` + scenes + `]}]}`)
}

const (
	okScene    = `{"id":"ask","title":"問","from":"a","to":"b","interact":true,"initial":[{"asksOn":["scan"],"on":"as"}],"trigger":["[data-t=\"af:ask:scan\"]"]}`
	noTrigger  = `{"id":"ask","title":"問","from":"a","to":"b","interact":true,"initial":[]}`
	emptyTrig  = `{"id":"ask","from":"a","to":"b","interact":true,"trigger":[]}`
	badTrig    = `{"id":"ask","from":"a","to":"b","interact":true,"trigger":[""]}`
	notInAsks  = `{"id":"ask","from":"a","to":"b","interact":true,"initial":{"asksOn":["other"]},"trigger":"[data-t=\"af:ask:scan\"]"}`
	plainScene = `{"id":"intro","from":"a","to":"a","initial":[]}`
)

func run(t *testing.T, data []byte, o Options) []Issue {
	t.Helper()
	got, err := Run(data, o)
	if err != nil {
		t.Fatal(err)
	}
	return got
}

func TestInteractAttend(t *testing.T) {
	only := Options{Tags: []string{"interactive"}}
	for name, c := range map[string]struct {
		scenes string
		want   string // 空 = 通過;否則訊息要含這段
	}{
		"有 trigger 與 asksOn 通過":         {okScene, ""},
		"沒有 trigger":                    {noTrigger, "沒有 entry"},
		"trigger 有空字串":                  {badTrig, "不能空字串"},
		"trigger 指向的提示詞不在 asksOn(物件寫法)": {notInAsks, "圈得到"},
		"非互動場景不檢查":                      {plainScene, ""},
		"沒有 scenes":                     {"", ""},
		"通過 + 缺 trigger 混合":             {okScene + "," + noTrigger, "沒有 entry"},
	} {
		t.Run(name, func(t *testing.T) {
			got := run(t, script(c.scenes), only)
			if c.want == "" {
				if len(onlyErrors(got)) != 0 {
					t.Fatalf("要通過:%+v", got)
				}
				return
			}
			wantRule := "interact-scene-needs-attend"
			if c.scenes == noTrigger || strings.Contains(c.scenes, noTrigger) {
				wantRule = "interact-entry-missing" // 沒 entry 也沒 trigger 改由 entry-missing 報
			}
			got = onlyErrors(got)
			if len(got) != 1 || got[0].Rule != wantRule || got[0].Severity != SeverityError || !strings.Contains(got[0].Message, c.want) {
				t.Fatalf("要含 %q:%+v", c.want, got)
			}
			if !strings.HasPrefix(got[0].Path, "steps[1]#play.scenes[") || got[0].Fix == "" || !strings.Contains(got[0].Message, "ask") {
				t.Fatalf("路徑、修法、場景名稱要齊:%+v", got[0])
			}
		})
	}
	// trigger: [] 不是 error,而是 empty-trigger 的 warn
	got := run(t, script(emptyTrig), only) // 規則只在 tags 篩選下
	if len(got) != 2 || got[0].Rule != "interact-entry-legacy" || got[1].Rule != "interact-scene-empty-trigger" || got[1].Severity != SeverityWarn || HasError(got) {
		t.Fatalf("trigger [] 要是 warn:%+v", got)
	}
	// trigger 列一串提示詞:只要第一批有一個在 asksOn 就通過;全都不在才報錯
	multi := `{"id":"m","from":"a","to":"b","interact":true,"initial":[{"asksOn":["q1"],"on":"as"}],"trigger":["[data-t=\"af:ask:q1\"]","[data-t=\"af:ask:q2\"]"]}`
	if got := onlyErrors(run(t, script(multi), only)); len(got) != 0 {
		t.Fatalf("多個提示詞要通過:%+v", got)
	}
	// 沒寫 scenes 的舊課(segment 區間)與沒有 checkpoint 的腳本略過
	if got := run(t, []byte(`{"steps":[{"checkpoint":"x","demo":[{"id":"a","segment":"s"}]}]}`), only); len(got) != 0 {
		t.Fatalf("舊課要略過:%+v", got)
	}
	// initial 沒有 asksOn 時不比對提示詞(看不出來)
	if got := onlyErrors(run(t, script(`{"id":"x","from":"a","to":"b","interact":true,"trigger":"[data-t=\"af:ask:scan\"]"}`), only)); len(got) != 0 {
		t.Fatalf("沒寫 asksOn 不比對:%+v", got)
	}
}

const allInteractive = "interact-entry-flow-last,interact-entry-legacy,interact-entry-missing,interact-entry-no-reset,interact-entry-target-unknown,interact-scene-empty-trigger,interact-scene-needs-attend"

func onlyErrors(is []Issue) []Issue {
	out := []Issue{}
	for _, i := range is {
		if i.Severity == SeverityError {
			out = append(out, i)
		}
	}
	return out
}

func TestRegistryAndSelect(t *testing.T) {
	ids := map[string]bool{}
	for _, r := range Rules() {
		ids[r.ID] = true
		for _, tag := range r.Tags {
			if _, ok := tagDocs[tag]; !ok {
				t.Fatalf("%s 用了未定義的標籤 %s", r.ID, tag)
			}
		}
	}
	for _, id := range []string{"interact-scene-needs-attend", "steps-is-array", "step-id-unique", "narration-is-text", "interact-scene-empty-trigger"} {
		if !ids[id] {
			t.Fatalf("少了規則 %s", id)
		}
	}
	// 重複登記、沒標籤、未知標籤都 panic
	for name, r := range map[string]Rule{
		"重複":   {ID: "steps-is-array", Doc: "d", Tags: []string{"structure"}, Severity: SeverityError, Check: func(*Script) []Issue { return nil }},
		"沒標籤":  {ID: "x1", Doc: "d", Severity: SeverityError, Check: func(*Script) []Issue { return nil }},
		"未知標籤": {ID: "x2", Doc: "d", Tags: []string{"nope"}, Severity: SeverityWarn, Check: func(*Script) []Issue { return nil }},
	} {
		func() {
			defer func() {
				if recover() == nil {
					t.Fatalf("%s 要 panic", name)
				}
			}()
			Register(r)
		}()
	}

	names := func(o Options) string {
		rs, err := Select(o)
		if err != nil {
			t.Fatal(err)
		}
		var out []string
		for _, r := range rs {
			out = append(out, r.ID)
		}
		return strings.Join(out, ",")
	}
	if got := names(Options{Tags: []string{"structure"}}); got != "cast-ref-exists,cast-shape,cover-valid,field-types,lesson-page,scene-id-unique,scene-range-exists,scene-structure,scenery-set-unverified,scenery-valid,step-id-unique,steps-is-array,yield-unclosed,yield-unopened" {
		t.Fatalf("tags 篩選:%s", got)
	}
	if got := names(Options{SkipTags: []string{"structure", "narration", "interface"}}); got != allInteractive {
		t.Fatalf("skip:%s", got)
	}
	if got := names(Options{RuleIDs: []string{"narration-is-text"}}); got != "narration-is-text" {
		t.Fatalf("rules:%s", got)
	}
	if got := names(Options{Tags: []string{"interactive", "narration"}, SkipTags: []string{"narration"}}); got != allInteractive {
		t.Fatalf("tags+skip:%s", got)
	}
	if got := names(Options{Tags: []string{"voice"}}); got != "" { // 骨架標籤:沒有規則
		t.Fatalf("骨架標籤:%s", got)
	}
	if len(names(Options{})) == 0 {
		t.Fatal("不給選項要跑全部")
	}
	for _, o := range []Options{{Tags: []string{"typo"}}, {SkipTags: []string{"typo"}}, {RuleIDs: []string{"nope"}}} {
		if _, err := Select(o); err == nil {
			t.Fatalf("未知標籤/規則要報錯:%+v", o)
		}
	}
}

func TestRunSeverityAndStructure(t *testing.T) {
	data := []byte(`{"steps":[{"id":"a","narration":""},{"id":"a","narration":"ok"}]}`)
	all := run(t, data, Options{})
	if len(all) != 2 || !HasError(all) {
		t.Fatalf("要有 1 個 error(id 重複)與 1 個 warn(空旁白):%+v", all)
	}
	errOnly := run(t, data, Options{MinSeverity: SeverityError})
	if len(errOnly) != 1 || errOnly[0].Rule != "step-id-unique" || errOnly[0].Path != "steps[1]#a" {
		t.Fatalf("門檻 error:%+v", errOnly)
	}
	if got := run(t, []byte(`{"title":"x"}`), Options{Tags: []string{"structure"}}); len(got) != 1 || got[0].Rule != "steps-is-array" {
		t.Fatalf("沒有 steps:%+v", got)
	}
	if got := run(t, []byte(`{"steps":[1]}`), Options{Tags: []string{"structure"}}); len(got) != 1 {
		t.Fatalf("步驟不是物件:%+v", got)
	}
	// demo id 重複
	if got := run(t, []byte(`{"steps":[{"checkpoint":"c","demo":[{"id":"x"},{"id":"x"}]}]}`), Options{Tags: []string{"structure"}}); len(got) != 1 || !strings.Contains(got[0].Path, "demo[1]") {
		t.Fatalf("demo id 重複:%+v", got)
	}
	if _, err := Run([]byte(`[1]`), Options{}); err == nil {
		t.Fatal("頂層不是物件要報錯")
	}
	if _, err := Run([]byte(`{}`), Options{Tags: []string{"typo"}}); err == nil {
		t.Fatal("未知標籤要報錯")
	}
	if len(Tags()) != len(tagDocs) {
		t.Fatal("Tags() 要列出全部標籤")
	}
}

func TestCoverValidOrderStable(t *testing.T) {
	only := Options{RuleIDs: []string{"cover-valid"}}
	src := []byte(`{"title":"t","cover":{"zz":"x","art":"kids-tree","play":1,"aa":"x","title":2,"label":3},"steps":[{"card":"hi"}]}`)
	want := "cover.label,cover.title,cover.play,cover.aa,cover.zz"
	for i := 0; i < 30; i++ {
		var paths []string
		for _, is := range run(t, src, only) {
			paths = append(paths, is.Path)
		}
		if got := strings.Join(paths, ","); got != want {
			t.Fatalf("第 %d 次順序不固定:%s", i, got)
		}
	}
}

func TestCoverValid(t *testing.T) {
	only := Options{RuleIDs: []string{"cover-valid"}}
	base := func(cover string) []byte {
		c := ""
		if cover != "" {
			c = `"cover":` + cover + `,`
		}
		return []byte(`{"title":"t",` + c + `"steps":[{"card":"hi"}]}`)
	}
	for name, c := range map[string]struct{ cover, want string }{
		"沒有 cover 照舊通過": {"", ""},
		"完整封面通過":        {`{"art":"kids-tree","label":"第 0.2 課","title":"t","subtitle":"s","play":"開始"}`, ""},
		"只有 art 通過":     {`{"art":"kids-tree"}`, ""},
		"cover 不是物件":    {`"kids-tree"`, "不是物件"},
		"沒有 art":        {`{"title":"t"}`, "沒有 art"},
		"插圖代號不認得":       {`{"art":"nope"}`, "沒有「nope」"},
		"不認得的欄位":        {`{"art":"kids-tree","image":"x"}`, "不認得的欄位"},
		"欄位不是文字":        {`{"art":"kids-tree","title":3}`, "文字"},
	} {
		got := run(t, base(c.cover), only)
		if c.want == "" {
			if len(got) != 0 {
				t.Errorf("%s:應通過,得到 %v", name, got)
			}
			continue
		}
		if len(got) == 0 || !strings.Contains(got[0].Message, c.want) {
			t.Errorf("%s:要含「%s」,得到 %v", name, c.want, got)
		}
	}
}
