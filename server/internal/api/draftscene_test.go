package api

import (
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"testing"
)

const draftSceneScript = `{"title":"t","cast":{"b":{"actor":"browser"}},"steps":[
{"show":"b"},
{"id":"cp1","checkpoint":"互動","demo":[{"id":"d1","segment":"s1"},{"id":"d2"},{"id":"d3","segment":"s2"},{"id":"d4"}],
 "scenes":[{"id":"sc1","title":"一","from":"d1","to":"d2","initial":[]},{"id":"sc2","title":"二","from":"d3","to":"d4","initial":[]}]},
{"wait":100}]}`

func TestDraftSceneReadWrite(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	amy := registerCookie(t, env.h, "amy@example.com")
	const base = "/api/admin/script-draft-scenes"
	const q = "?path=lab/ds.json"

	if rec := call(env.h, http.MethodGet, base+q, "", nil); rec.Code != http.StatusUnauthorized {
		t.Fatalf("訪客: %d", rec.Code)
	}
	if rec := call(env.h, http.MethodGet, base+q, "", amy); rec.Code != http.StatusForbidden {
		t.Fatalf("一般會員: %d", rec.Code)
	}
	// 草稿不存在 → 404(即使有已發布版本也不自動建立)
	if rec := call(env.h, http.MethodPut, "/api/admin/scripts/lab/ds.json", draftSceneScript, boss); rec.Code != http.StatusOK {
		t.Fatalf("發布版本: %d %s", rec.Code, rec.Body)
	}
	for _, c := range []struct{ m, p, b string }{
		{http.MethodGet, base + q, ""},
		{http.MethodGet, base + "/sc1" + q, ""},
		{http.MethodPut, base + "/sc1" + q, `{"scene":{"title":"x"}}`},
		{http.MethodPost, base + q, `{"id":"n","from":"d1","to":"d1"}`},
	} {
		if rec := call(env.h, c.m, c.p, c.b, boss); rec.Code != http.StatusNotFound {
			t.Fatalf("草稿不存在 %s %s: %d %s", c.m, c.p, rec.Code, rec.Body)
		}
	}
	if rec := call(env.h, http.MethodGet, base, "", boss); rec.Code != http.StatusBadRequest {
		t.Fatalf("沒帶 path: %d", rec.Code)
	}

	if rec := call(env.h, http.MethodPut, "/api/admin/script-drafts/lab/ds.json", draftSceneScript, boss); rec.Code != http.StatusOK {
		t.Fatalf("草稿: %d %s", rec.Code, rec.Body)
	}
	// 列出
	rec := call(env.h, http.MethodGet, base+q, "", boss)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"sc1"`) || !strings.Contains(rec.Body.String(), `"sc2"`) {
		t.Fatalf("列出: %d %s", rec.Code, rec.Body)
	}
	// 讀
	v := viewOf(t, call(env.h, http.MethodGet, base+"/sc1"+q, "", boss))
	hash := v["hash"].(string)
	if hash == "" || demoIDs(v["demo"]) != "d1,d2" {
		t.Fatalf("讀 sc1: %v", v)
	}
	// 改:帶 hash
	body := `{"hash":"` + hash + `","scene":{"title":"新一"},"demo":[{"id":"d1","segment":"s1"},{"id":"d2"},{"id":"d2b"}]}`
	v2 := viewOf(t, call(env.h, http.MethodPut, base+"/sc1"+q, body, boss))
	if v2["hash"] == hash || demoIDs(v2["demo"]) != "d1,d2,d2b" || v2["scene"].(map[string]any)["title"] != "新一" {
		t.Fatalf("改後: %v", v2)
	}
	if _, ok := v2["checkErrors"]; !ok {
		t.Fatalf("要有 checkErrors: %v", v2)
	}
	// 舊 hash → 409
	rec = call(env.h, http.MethodPut, base+"/sc1"+q, body, boss)
	if rec.Code != http.StatusConflict || !strings.Contains(rec.Body.String(), "scene_conflict") {
		t.Fatalf("舊 hash: %d %s", rec.Code, rec.Body)
	}
	// sc2 沒被動到
	v3 := viewOf(t, call(env.h, http.MethodGet, base+"/sc2"+q, "", boss))
	if demoIDs(v3["demo"]) != "d3,d4" {
		t.Fatalf("sc2 被動到: %v", v3)
	}
	// 新增頂層場景(用已存在的項目)
	v4 := viewOf(t, call(env.h, http.MethodPost, base+q, `{"id":"top1","from":"d3","to":"d3"}`, boss))
	if v4["storage"] != "top" {
		t.Fatalf("新增: %v", v4)
	}
	// 用 id 指定草稿
	var list struct {
		Drafts []struct{ ScriptID, Path string } `json:"drafts"`
	}
	_ = json.Unmarshal(call(env.h, http.MethodGet, "/api/admin/script-drafts", "", boss).Body.Bytes(), &list)
	if len(list.Drafts) != 1 || list.Drafts[0].ScriptID == "" {
		t.Fatalf("草稿清單: %+v", list)
	}
	if rec := call(env.h, http.MethodGet, base+"/top1?id="+list.Drafts[0].ScriptID, "", boss); rec.Code != http.StatusOK {
		t.Fatalf("by id: %d %s", rec.Code, rec.Body)
	}
	// 已發布版本完全沒變
	pub := call(env.h, http.MethodGet, "/api/scripts/lab/ds.json", "", boss)
	if pub.Code != http.StatusOK || strings.Contains(pub.Body.String(), "新一") || strings.Contains(pub.Body.String(), "top1") {
		t.Fatalf("已發布版本被動到: %d %s", pub.Code, pub.Body)
	}
}

// 兩個代理同時寫不同場景:都成功且互不覆蓋
func TestDraftSceneConcurrentWrites(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	const base = "/api/admin/script-draft-scenes"
	const q = "?path=lab/cc.json"
	if rec := call(env.h, http.MethodPut, "/api/admin/script-drafts/lab/cc.json", draftSceneScript, boss); rec.Code != http.StatusOK {
		t.Fatalf("草稿: %d %s", rec.Code, rec.Body)
	}
	for round := 0; round < 5; round++ {
		var wg sync.WaitGroup
		codes := make([]int, 2)
		for i, sc := range []string{"sc1", "sc2"} {
			wg.Add(1)
			go func() {
				defer wg.Done()
				title := sc + "-r" + string(rune('0'+round))
				codes[i] = call(env.h, http.MethodPut, base+"/"+sc+q, `{"scene":{"title":"`+title+`"}}`, boss).Code
			}()
		}
		wg.Wait()
		if codes[0] != http.StatusOK || codes[1] != http.StatusOK {
			t.Fatalf("第 %d 輪並行寫入: %v", round, codes)
		}
		for _, sc := range []string{"sc1", "sc2"} {
			v := viewOf(t, call(env.h, http.MethodGet, base+"/"+sc+q, "", boss))
			if want := sc + "-r" + string(rune('0'+round)); v["scene"].(map[string]any)["title"] != want {
				t.Fatalf("第 %d 輪 %s 被蓋掉: %v", round, sc, v["scene"])
			}
		}
	}
}
