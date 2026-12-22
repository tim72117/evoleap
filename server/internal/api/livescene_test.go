package api

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

const sceneScript = `{"script":{"title":"t","cast":{"b":{"actor":"browser"}},"steps":[
{"show":"b"},
{"id":"cp1","checkpoint":"互動","demo":[{"id":"d1","segment":"s1"},{"id":"d2"},{"id":"d3","segment":"s2"},{"id":"d4"}],
 "scenes":[{"id":"sc1","title":"一","from":"d1","to":"d2","initial":[]},{"id":"sc2","title":"二","from":"d3","to":"d4","interact":true,"trigger":"x"}]},
{"id":"cp2","checkpoint":"空的"},
{"wait":100}]}}`

func viewOf(t *testing.T, rec *httptest.ResponseRecorder) map[string]any {
	t.Helper()
	var v map[string]any
	if rec.Code != http.StatusOK || json.Unmarshal(rec.Body.Bytes(), &v) != nil {
		t.Fatalf("回應不是場景: %d %s", rec.Code, rec.Body)
	}
	return v
}

func demoIDs(items any) string {
	var ids []string
	for _, it := range items.([]any) {
		ids = append(ids, it.(map[string]any)["id"].(string))
	}
	return strings.Join(ids, ",")
}

// 整份腳本裡某個互動點的 demo 與場景 id,用來確認沒被動到
func checkpointDemo(t *testing.T, env adminEnv, who *http.Cookie, id string) (demo string, scenes string) {
	t.Helper()
	for _, s := range stepsOf(liveSnap(t, call(env.h, http.MethodGet, "/api/live-script", "", who))) {
		m := s.(map[string]any)
		if m["id"] == id {
			var sc []string
			for _, x := range m["scenes"].([]any) {
				e := x.(map[string]any)
				sc = append(sc, e["id"].(string)+":"+e["from"].(string)+"-"+e["to"].(string))
			}
			return demoIDs(m["demo"]), strings.Join(sc, ",")
		}
	}
	t.Fatalf("找不到互動點 %s", id)
	return
}

func TestLiveSceneAccess(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	amy := registerCookie(t, env.h, "amy@example.com")
	paths := []struct{ method, path, body string }{
		{http.MethodGet, "/api/live-script/scenes", ""},
		{http.MethodPost, "/api/live-script/scenes/cp1", `{"id":"x"}`},
		{http.MethodGet, "/api/live-script/scenes/cp1/sc1", ""},
		{http.MethodPut, "/api/live-script/scenes/cp1/sc1", `{"scene":{"title":"x"}}`},
	}
	for _, p := range paths {
		if rec := call(env.h, p.method, p.path, p.body, nil); rec.Code != http.StatusUnauthorized {
			t.Errorf("訪客 %s %s: %d, want 401", p.method, p.path, rec.Code)
		}
		if rec := call(env.h, p.method, p.path, p.body, amy); rec.Code != http.StatusForbidden {
			t.Errorf("一般會員 %s %s: %d, want 403", p.method, p.path, rec.Code)
		}
		if rec := call(env.h, p.method, p.path, p.body, boss); rec.Code != http.StatusConflict || !strings.Contains(rec.Body.String(), "page_not_open") {
			t.Errorf("沒開頁面 %s %s: %d %s", p.method, p.path, rec.Code, rec.Body)
		}
	}
}

func TestLiveSceneReadWrite(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	openPage(t, env, boss)
	do := func(method, path, body string) *httptest.ResponseRecorder {
		return call(env.h, method, path, body, boss)
	}
	liveSnap(t, do(http.MethodPut, "/api/live-script", sceneScript))

	// 大綱:沒有 demo 也沒有場景的互動點不列
	out := viewOf(t, do(http.MethodGet, "/api/live-script/scenes", ""))
	cps := out["checkpoints"].([]any)
	if len(cps) != 1 {
		t.Fatalf("大綱: %v", cps)
	}
	cp := cps[0].(map[string]any)
	scs := cp["scenes"].([]any)
	if cp["checkpoint"] != "cp1" || cp["step"] != float64(2) || cp["demo_count"] != float64(4) || len(scs) != 2 {
		t.Errorf("互動點大綱: %v", cp)
	}
	if sc := scs[0].(map[string]any); sc["id"] != "sc1" || sc["demo_count"] != float64(2) || sc["has_initial"] != true || sc["interact"] != false {
		t.Errorf("場景 sc1 大綱: %v", sc)
	}
	if sc := scs[1].(map[string]any); sc["id"] != "sc2" || sc["has_initial"] != false || sc["interact"] != true {
		t.Errorf("場景 sc2 大綱: %v", sc)
	}

	// 讀單一場景:依 id、依步驟編號都行
	v := viewOf(t, do(http.MethodGet, "/api/live-script/scenes/cp1/sc2", ""))
	if demoIDs(v["demo"]) != "d3,d4" || v["checkpoint"] != "cp1" || v["step"] != float64(2) || v["hash"] == "" {
		t.Errorf("讀 sc2: %v", v)
	}
	if v2 := viewOf(t, do(http.MethodGet, "/api/live-script/scenes/2/sc2", "")); v2["hash"] != v["hash"] {
		t.Errorf("依步驟編號讀要同一份: %v", v2)
	}
	// 找不到互動點或場景 404;指到的步驟不是互動點 400
	for _, c := range []struct {
		path, want string
		code       int
	}{
		{"/api/live-script/scenes/zz/sc1", "找不到互動點", http.StatusNotFound},
		{"/api/live-script/scenes/1/sc1", "不是互動點", http.StatusBadRequest},
		{"/api/live-script/scenes/9/sc1", "找不到互動點", http.StatusNotFound},
		{"/api/live-script/scenes/cp1/nope", "沒有場景", http.StatusNotFound},
	} {
		if rec := do(http.MethodGet, c.path, ""); rec.Code != c.code || !strings.Contains(rec.Body.String(), c.want) {
			t.Errorf("GET %s: %d %s, want %d 含 %q", c.path, rec.Code, rec.Body, c.code, c.want)
		}
	}
	if rec := do(http.MethodPut, "/api/live-script/scenes/cp1/nope", `{"scene":{"title":"x"}}`); rec.Code != http.StatusNotFound || !strings.Contains(rec.Body.String(), "not_found") {
		t.Errorf("PUT 不存在的場景要 404: %d %s", rec.Code, rec.Body)
	}

	// 只改設定:加欄位、null 刪欄位,demo 與其他場景不變
	before1, _ := checkpointDemo(t, env, boss, "cp1")
	v = viewOf(t, do(http.MethodPut, "/api/live-script/scenes/cp1/sc2", `{"scene":{"title":"新標題","note":"n","trigger":null}}`))
	sc := v["scene"].(map[string]any)
	if sc["title"] != "新標題" || sc["note"] != "n" || sc["id"] != "sc2" {
		t.Errorf("改設定: %v", sc)
	}
	if _, ok := sc["trigger"]; ok {
		t.Error("null 要刪掉欄位")
	}
	if after, scenes := checkpointDemo(t, env, boss, "cp1"); after != before1 || scenes != "sc1:d1-d2,sc2:d3-d4" {
		t.Errorf("只改設定不能動 demo: %s %s", after, scenes)
	}
	for _, body := range []string{`{"scene":{"id":"x"}}`, `{"scene":{"from":"d1"}}`, `{"scene":{"to":"d1"}}`} {
		if rec := do(http.MethodPut, "/api/live-script/scenes/cp1/sc2", body); rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), "不能改") {
			t.Errorf("%s: %d %s", body, rec.Code, rec.Body)
		}
	}
	if rec := do(http.MethodPut, "/api/live-script/scenes/cp1/sc2", `{}`); rec.Code != http.StatusBadRequest {
		t.Errorf("什麼都沒寫: %d", rec.Code)
	}

	// 整段取代 demo:from/to 跟著變,其他場景與範圍外的項目不動
	v = viewOf(t, do(http.MethodPut, "/api/live-script/scenes/cp1/sc1", `{"demo":[{"id":"a1","segment":"s1"},{"id":"a2"},{"id":"a3"}]}`))
	sc = v["scene"].(map[string]any)
	if demoIDs(v["demo"]) != "a1,a2,a3" || sc["from"] != "a1" || sc["to"] != "a3" {
		t.Errorf("取代 demo: %v", v)
	}
	if demo, scenes := checkpointDemo(t, env, boss, "cp1"); demo != "a1,a2,a3,d3,d4" || scenes != "sc1:a1-a3,sc2:d3-d4" {
		t.Errorf("取代後整份: %s %s", demo, scenes)
	}
	// 範圍外的 id 重複、場景內重複、空陣列、沒 id 都被拒,而且不留下半套修改
	for _, c := range []struct{ body, want string }{
		{`{"demo":[{"id":"d3"}]}`, "重複"},
		{`{"demo":[{"id":"a1"},{"id":"a1"}]}`, "重複"},
		{`{"demo":[]}`, "至少"},
		{`{"demo":[{"x":1}]}`, "id"},
		{`{"scene":{"title":"不該留下"},"demo":[{"id":"d4"}]}`, "重複"},
	} {
		if rec := do(http.MethodPut, "/api/live-script/scenes/cp1/sc1", c.body); rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), c.want) {
			t.Errorf("%s: %d %s, want 400 含 %q", c.body, rec.Code, rec.Body, c.want)
		}
	}
	if v := viewOf(t, do(http.MethodGet, "/api/live-script/scenes/cp1/sc1", "")); v["scene"].(map[string]any)["title"] != "一" {
		t.Errorf("被拒的修改不能留下痕跡: %v", v["scene"])
	}

	// hash:不符被拒(409),符合通過
	v = viewOf(t, do(http.MethodGet, "/api/live-script/scenes/cp1/sc1", ""))
	hash := v["hash"].(string)
	if rec := do(http.MethodPut, "/api/live-script/scenes/cp1/sc1", `{"scene":{"title":"x"},"hash":"000000000000"}`); rec.Code != http.StatusConflict || !strings.Contains(rec.Body.String(), "scene_conflict") || !strings.Contains(rec.Body.String(), "hash") {
		t.Errorf("hash 不符: %d %s", rec.Code, rec.Body)
	}
	v = viewOf(t, do(http.MethodPut, "/api/live-script/scenes/cp1/sc1", `{"scene":{"title":"x"},"hash":"`+hash+`"}`))
	if v["scene"].(map[string]any)["title"] != "x" || v["hash"] == hash {
		t.Errorf("hash 符合要通過且 hash 更新: %v", v)
	}
	// 舊 hash 再用就被拒
	if rec := do(http.MethodPut, "/api/live-script/scenes/cp1/sc1", `{"scene":{"title":"y"},"hash":"`+hash+`"}`); rec.Code != http.StatusConflict {
		t.Errorf("舊 hash: %d", rec.Code)
	}
}

func TestLiveSceneAdd(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	openPage(t, env, boss)
	do := func(method, path, body string) *httptest.ResponseRecorder {
		return call(env.h, method, path, body, boss)
	}
	liveSnap(t, do(http.MethodPut, "/api/live-script", sceneScript))

	// 放最後
	v := viewOf(t, do(http.MethodPost, "/api/live-script/scenes/cp1", `{"id":"sc3","title":"三","interact":true}`))
	sc := v["scene"].(map[string]any)
	if sc["from"] != "sc3-1" || sc["to"] != "sc3-1" || sc["title"] != "三" || sc["interact"] != true || demoIDs(v["demo"]) != "sc3-1" {
		t.Errorf("新增場景: %v", v)
	}
	if init, ok := sc["initial"].([]any); !ok || len(init) != 0 {
		t.Errorf("initial 要是空陣列: %v", sc["initial"])
	}
	if demo, scenes := checkpointDemo(t, env, boss, "cp1"); demo != "d1,d2,d3,d4,sc3-1" || scenes != "sc1:d1-d2,sc2:d3-d4,sc3:sc3-1-sc3-1" {
		t.Errorf("放最後: %s %s", demo, scenes)
	}
	// after:接在 sc1 後面(demo 也插在 sc1 範圍之後),其他場景不動
	do(http.MethodPost, "/api/live-script/scenes/cp1", `{"id":"mid","after":"sc1"}`)
	if demo, scenes := checkpointDemo(t, env, boss, "cp1"); demo != "d1,d2,mid-1,d3,d4,sc3-1" || scenes != "sc1:d1-d2,mid:mid-1-mid-1,sc2:d3-d4,sc3:sc3-1-sc3-1" {
		t.Errorf("after: %s %s", demo, scenes)
	}
	// 依步驟編號新增
	if rec := do(http.MethodPost, "/api/live-script/scenes/2", `{"id":"byno"}`); rec.Code != http.StatusOK {
		t.Errorf("依步驟編號新增: %d %s", rec.Code, rec.Body)
	}
	// 拒絕:id 重複、沒 id、after 不存在(請求參數不對,400)、不是互動點;互動點不存在 404
	for _, c := range []struct {
		path, body, want string
		code             int
	}{
		{"/api/live-script/scenes/cp1", `{"id":"sc1"}`, "已經有", http.StatusBadRequest},
		{"/api/live-script/scenes/cp1", `{}`, "id", http.StatusBadRequest},
		{"/api/live-script/scenes/cp1", `{"id":"q","after":"nope"}`, "沒有場景", http.StatusBadRequest},
		{"/api/live-script/scenes/1", `{"id":"q"}`, "不是互動點", http.StatusBadRequest},
		{"/api/live-script/scenes/zz", `{"id":"q"}`, "找不到互動點", http.StatusNotFound},
	} {
		if rec := do(http.MethodPost, c.path, c.body); rec.Code != c.code || !strings.Contains(rec.Body.String(), c.want) {
			t.Errorf("POST %s %s: %d %s, want %d 含 %q", c.path, c.body, rec.Code, rec.Body, c.code, c.want)
		}
	}

	// demo 為空的互動點:第一項補 segment
	v = viewOf(t, do(http.MethodPost, "/api/live-script/scenes/cp2", `{"id":"first"}`))
	item := v["demo"].([]any)[0].(map[string]any)
	if item["id"] != "first-1" || item["segment"] != "first" {
		t.Errorf("第一項要補 segment: %v", item)
	}
	// 第二個場景的項目不需要 segment
	v = viewOf(t, do(http.MethodPost, "/api/live-script/scenes/cp2", `{"id":"second"}`))
	if _, ok := v["demo"].([]any)[0].(map[string]any)["segment"]; ok {
		t.Errorf("非第一項不補 segment: %v", v["demo"])
	}
}
