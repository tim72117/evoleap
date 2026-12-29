package scriptcheck

import (
	"strings"
	"testing"
)

// 頂層 scenes:互動場景沒寫 trigger 時,頂層寫法與舊寫法要報一樣的問題
func topScript(top string) []byte {
	return []byte(`{"title":"t","cast":{"as":{"actor":"ai-assistant","hidden":true}},"steps":[` +
		`{"card":"hi"},{"checkpoint":"試","id":"play","demo":[{"id":"a"},{"id":"b"}]},` +
		`{"checkpoint":"試2","id":"p2","demo":[{"id":"c"}]}],"scenes":[` + top + `]}`)
}

func TestTopLevelScenesSeenByRules(t *testing.T) {
	got := run(t, topScript(`{"id":"ask","from":"a","to":"b","interact":true,"initial":[]}`), Options{RuleIDs: []string{"interact-entry-missing", "interact-scene-needs-attend"}})
	if len(got) == 0 {
		t.Fatal("頂層互動場景沒被互動規則檢查到")
	}
	for _, is := range got {
		if !strings.HasPrefix(is.Path, "steps[1]#play.scenes[0:ask]") {
			t.Errorf("路徑 = %q,應指到分配後的步驟", is.Path)
		}
	}
	// 通過的頂層場景:沒有問題
	ok := run(t, topScript(`{"id":"intro","from":"a","to":"b"}`), Options{})
	for _, is := range ok {
		if is.Rule == "scene-structure" || strings.HasPrefix(is.Rule, "scene-") || strings.HasPrefix(is.Rule, "interact-") {
			t.Errorf("合法頂層場景不該有問題:%+v", is)
		}
	}
}

func TestSceneStructure(t *testing.T) {
	for name, c := range map[string]struct {
		top, path, msg string
	}{
		"跨步驟":      {`{"id":"x","from":"a","to":"c"}`, "scenes[0:x]", "跨了"},
		"from 找不到": {`{"id":"ok","from":"a","to":"b"},{"id":"y","from":"zz","to":"b"}`, "scenes[1:y]", "不是任何 demo 項目 id"},
		"缺 id":     {`{"from":"a","to":"b"}`, "scenes[0]", "缺 id"},
		"場景 id 重複": {`{"id":"s","from":"a","to":"a"},{"id":"s","from":"b","to":"b"}`, "scenes[1:s]", "重複"},
	} {
		t.Run(name, func(t *testing.T) {
			var hit []Issue
			for _, is := range run(t, topScript(c.top), Options{}) {
				if is.Rule == "scene-structure" {
					hit = append(hit, is)
				}
			}
			if len(hit) != 1 || hit[0].Severity != SeverityError || hit[0].Path != c.path || !strings.Contains(hit[0].Message, c.msg) || hit[0].Fix == "" {
				t.Fatalf("結果 = %+v", hit)
			}
		})
	}
	// demo id 跨步驟重複:只有被場景 from/to 指到才算錯,指到那個場景;沒被指到的放行
	for name, c := range map[string]struct {
		scene string
		want  int
	}{
		"指到重複 id": {`{"id":"s","from":"a","to":"a"}`, 1},
		"沒指到":     {`{"id":"s","from":"b","to":"b"}`, 0},
	} {
		dup := []byte(`{"steps":[{"demo":[{"id":"a"},{"id":"b"}]},{"demo":[{"id":"a"}]}],"scenes":[` + c.scene + `]}`)
		n := 0
		for _, is := range run(t, dup, Options{}) {
			if is.Rule == "scene-structure" && is.Path == "scenes[0:s]" && strings.Contains(is.Message, "重複") {
				n++
			}
		}
		if n != c.want {
			t.Errorf("%s:應報 %d 筆 scene-structure,拿到 %d", name, c.want, n)
		}
	}
}

func TestLegacySceneUnchanged(t *testing.T) {
	// 舊格式(沒有頂層 scenes):不報 scene-structure,結果與原本一致
	for _, is := range run(t, script(okScene), Options{}) {
		if is.Rule == "scene-structure" {
			t.Errorf("舊格式不該報 scene-structure:%+v", is)
		}
	}
	got := run(t, script(noTrigger), Options{Tags: []string{"interactive"}})
	if len(got) == 0 || !strings.HasPrefix(got[0].Path, "steps[1]#play.scenes[0:ask]") {
		t.Errorf("舊格式互動規則應照舊:%+v", got)
	}
}
