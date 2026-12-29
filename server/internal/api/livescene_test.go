package api

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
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
	bearer := map[string]string{"Authorization": "Bearer " + cliToken(t, env, boss)}
	paths := []struct{ method, path, body string }{
		{http.MethodGet, "/api/live-script/scenes", ""},
		{http.MethodPost, "/api/live-script/scenes/cp1", `{"id":"x"}`},
		{http.MethodGet, "/api/live-script/scenes/cp1/sc1", ""},
		{http.MethodGet, "/api/live-script/scenes/by-id/sc1", ""},
		{http.MethodPut, "/api/live-script/scenes/by-id/sc1", `{"scene":{"title":"x"}}`},
		{http.MethodPost, "/api/live-script/scenes", `{"id":"x"}`},
		{http.MethodPut, "/api/live-script/scenes/cp1/sc1", `{"scene":{"title":"x"}}`},
	}
	for _, p := range paths {
		if rec := call(env.h, p.method, p.path, p.body, nil); rec.Code != http.StatusUnauthorized {
			t.Errorf("訪客 %s %s: %d, want 401", p.method, p.path, rec.Code)
		}
		if rec := call(env.h, p.method, p.path, p.body, amy); rec.Code == http.StatusForbidden || rec.Code == http.StatusUnauthorized {
			t.Errorf("一般會員 %s %s: %d, 登入會員能用", p.method, p.path, rec.Code)
		}
		if p.method == http.MethodGet {
			continue // 讀取不需要頁面開著
		}
		if rec := callHeader(env.h, p.method, p.path, p.body, bearer); rec.Code != http.StatusConflict || !strings.Contains(rec.Body.String(), "page_not_open") {
			t.Errorf("沒開頁面(AI) %s %s: %d %s", p.method, p.path, rec.Code, rec.Body)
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
	liveSnap(t, do(http.MethodPut, "/api/live-script?skip_check=true", sceneScript))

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
	if sc := scs[0].(map[string]any); sc["storage"] != "step" || sc["id"] != "sc1" || sc["demo_count"] != float64(2) || sc["has_initial"] != true || sc["interact"] != false {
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
	if v["storage"] != "step" {
		t.Errorf("舊格式場景 storage 要是 step: %v", v["storage"])
	}
	if v2 := viewOf(t, do(http.MethodGet, "/api/live-script/scenes/2/sc2", "")); v2["hash"] != v["hash"] {
		t.Errorf("依步驟編號讀要同一份: %v", v2)
	}
	// 找不到互動點或場景 404;指到的步驟不是互動點 400
	for _, c := range []struct {
		path, want string
		code       int
	}{
		{"/api/live-script/scenes/zz/nope", "找不到互動點", http.StatusNotFound},
		{"/api/live-script/scenes/1/nope", "不是互動點", http.StatusBadRequest},
		{"/api/live-script/scenes/9/nope", "找不到互動點", http.StatusNotFound},
		{"/api/live-script/scenes/cp1/nope", "沒有場景", http.StatusNotFound},
		{"/api/live-script/scenes/by-id/nope", "找不到場景", http.StatusNotFound},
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
	v = viewOf(t, do(http.MethodPut, "/api/live-script/scenes/cp1/sc2?skip_check=true", `{"scene":{"title":"新標題","note":"n","trigger":null}}`))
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
	liveSnap(t, do(http.MethodPut, "/api/live-script?skip_check=true", sceneScript))

	// 放最後
	v := viewOf(t, do(http.MethodPost, "/api/live-script/scenes/cp1?skip_check=true", `{"id":"sc3","title":"三","interact":true}`))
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

// ---- 頂層場景(通用場景) ----

const topSceneScript = `{"script":{"title":"t","cast":{"b":{"actor":"browser"}},
"scenes":[{"id":"t1","title":"一","from":"d1","to":"d2","initial":[]},{"id":"t2","title":"二","from":"d3","to":"d4","interact":true},{"id":"t3","from":"e1","to":"e2"}],
"steps":[
{"show":"b"},
{"id":"cp1","checkpoint":"互動","demo":[{"id":"d1","segment":"s1"},{"id":"d2"},{"id":"d3","segment":"s2"},{"id":"d4"}]},
{"id":"cp2","checkpoint":"第二","demo":[{"id":"e1","segment":"s3"},{"id":"e2"}],"scenes":[{"id":"old1","from":"e1","to":"e1"}]},
{"id":"cp3","checkpoint":"空的"},
{"wait":100}]}}`

func topEnv(t *testing.T) (adminEnv, *http.Cookie, func(method, path, body string) *httptest.ResponseRecorder) {
	t.Helper()
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	openPage(t, env, boss)
	do := func(method, path, body string) *httptest.ResponseRecorder {
		return call(env.h, method, path, body, boss)
	}
	liveSnap(t, do(http.MethodPut, "/api/live-script?skip_check=true", topSceneScript))
	return env, boss, do
}

// 整份腳本最上層 scenes[] 的 "id:from-to" 清單,以及某互動點的 demo id
func topScenesOf(t *testing.T, env adminEnv, who *http.Cookie) string {
	t.Helper()
	snap := liveSnap(t, call(env.h, http.MethodGet, "/api/live-script", "", who))
	var out []string
	top, _ := snap.Script["scenes"].([]any)
	for _, x := range top {
		e := x.(map[string]any)
		out = append(out, e["id"].(string)+":"+e["from"].(string)+"-"+e["to"].(string))
	}
	return strings.Join(out, ",")
}

func TestLiveSceneTopListGet(t *testing.T) {
	_, _, do := topEnv(t)
	out := viewOf(t, do(http.MethodGet, "/api/live-script/scenes", ""))
	var rows []string
	for _, c := range out["checkpoints"].([]any) {
		cp := c.(map[string]any)
		for _, x := range cp["scenes"].([]any) {
			sc := x.(map[string]any)
			rows = append(rows, cp["checkpoint"].(string)+"/"+sc["id"].(string)+"/"+sc["storage"].(string))
		}
	}
	if got := strings.Join(rows, ","); got != "cp1/t1/top,cp1/t2/top,cp2/old1/step,cp2/t3/top" {
		t.Errorf("大綱: %s", got)
	}
	// 不帶互動點、帶正確互動點、帶錯的互動點(場景 id 唯一就依 id 找到)都讀得到同一份
	var hash string
	for _, path := range []string{"/api/live-script/scenes/by-id/t2", "/api/live-script/scenes/cp1/t2", "/api/live-script/scenes/zz/t2", "/api/live-script/scenes/cp2/t2", "/api/live-script/scenes/1/t2"} {
		v := viewOf(t, do(http.MethodGet, path, ""))
		if v["storage"] != "top" || v["checkpoint"] != "cp1" || v["step"] != float64(2) || demoIDs(v["demo"]) != "d3,d4" {
			t.Errorf("GET %s: %v", path, v)
		}
		if hash == "" {
			hash = v["hash"].(string)
		} else if v["hash"] != hash {
			t.Errorf("GET %s hash 不同", path)
		}
	}
	// 舊格式場景照舊
	if v := viewOf(t, do(http.MethodGet, "/api/live-script/scenes/by-id/old1", "")); v["storage"] != "step" || v["checkpoint"] != "cp2" || demoIDs(v["demo"]) != "e1" {
		t.Errorf("舊格式場景: %v", v)
	}
	if rec := do(http.MethodGet, "/api/live-script/scenes/by-id/nope", ""); rec.Code != http.StatusNotFound {
		t.Errorf("找不到場景: %d", rec.Code)
	}
	// 跨步驟的頂層場景讀取回 400
	liveSnap(t, do(http.MethodPut, "/api/live-script?skip_check=true", strings.Replace(topSceneScript, `"to":"d4"`, `"to":"e1"`, 1)))
	if rec := do(http.MethodGet, "/api/live-script/scenes/by-id/t2", ""); rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), "跨了") {
		t.Errorf("跨步驟: %d %s", rec.Code, rec.Body)
	}
	if rec := do(http.MethodGet, "/api/live-script/scenes", ""); rec.Code != http.StatusBadRequest {
		t.Errorf("大綱遇到壞的頂層場景要 400: %d", rec.Code)
	}
}

func TestLiveSceneTopSet(t *testing.T) {
	env, boss, do := topEnv(t)
	// 改設定:寫進頂層 scenes[] 那一項,步驟底下不會冒出 scenes
	v := viewOf(t, do(http.MethodPut, "/api/live-script/scenes/by-id/t2", `{"scene":{"title":"新","trigger":"x","interact":null}}`))
	sc := v["scene"].(map[string]any)
	if v["storage"] != "top" || sc["title"] != "新" || sc["trigger"] != "x" || sc["interact"] != nil {
		t.Errorf("改設定: %v", v)
	}
	snap := liveSnap(t, call(env.h, http.MethodGet, "/api/live-script", "", boss))
	top := snap.Script["scenes"].([]any)
	if top[1].(map[string]any)["title"] != "新" {
		t.Errorf("要寫回頂層 scenes: %v", top)
	}
	for _, s := range stepsOf(snap) {
		if m := s.(map[string]any); m["id"] == "cp1" && m["scenes"] != nil {
			t.Errorf("頂層場景不能被搬進步驟底下: %v", m["scenes"])
		}
	}
	// 整段取代 demo:from/to 跟著變,別的場景與範圍外的項目不動;可用舊路徑(互動點帶錯也行)
	v = viewOf(t, do(http.MethodPut, "/api/live-script/scenes/cp2/t1", `{"demo":[{"id":"a1","segment":"s1"},{"id":"a2"},{"id":"a3"}]}`))
	if demoIDs(v["demo"]) != "a1,a2,a3" || v["scene"].(map[string]any)["from"] != "a1" || v["scene"].(map[string]any)["to"] != "a3" {
		t.Errorf("取代 demo: %v", v)
	}
	if got := topScenesOf(t, env, boss); got != "t1:a1-a3,t2:d3-d4,t3:e1-e2" {
		t.Errorf("頂層場景: %s", got)
	}
	if demo, _ := checkpointDemoOnly(t, env, boss, "cp1"); demo != "a1,a2,a3,d3,d4" {
		t.Errorf("cp1 demo: %s", demo)
	}
	// demo id 全腳本不可重複(和別的互動點的項目撞也不行);被拒的修改不留痕跡
	for _, c := range []struct{ body, want string }{
		{`{"demo":[{"id":"e1"}]}`, "重複"},
		{`{"scene":{"title":"不該留下"},"demo":[{"id":"d4"}]}`, "重複"},
		{`{"demo":[]}`, "至少"},
		{`{"scene":{"from":"d1"}}`, "不能改"},
	} {
		if rec := do(http.MethodPut, "/api/live-script/scenes/by-id/t1", c.body); rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), c.want) {
			t.Errorf("%s: %d %s", c.body, rec.Code, rec.Body)
		}
	}
	if v := viewOf(t, do(http.MethodGet, "/api/live-script/scenes/by-id/t1", "")); v["scene"].(map[string]any)["title"] != "一" {
		t.Errorf("被拒的修改不能留下痕跡: %v", v["scene"])
	}
	// 舊格式場景就地改,不影響頂層
	viewOf(t, do(http.MethodPut, "/api/live-script/scenes/by-id/old1", `{"scene":{"title":"舊"}}`))
	if got := topScenesOf(t, env, boss); got != "t1:a1-a3,t2:d3-d4,t3:e1-e2" {
		t.Errorf("改舊場景不能動頂層: %s", got)
	}
	if _, scenes := checkpointDemo(t, env, boss, "cp2"); scenes != "old1:e1-e1" {
		t.Errorf("舊場景: %s", scenes)
	}
}

// 只含 demo 的互動點(沒有 scenes 欄位)
func checkpointDemoOnly(t *testing.T, env adminEnv, who *http.Cookie, id string) (string, bool) {
	t.Helper()
	for _, s := range stepsOf(liveSnap(t, call(env.h, http.MethodGet, "/api/live-script", "", who))) {
		if m := s.(map[string]any); m["id"] == id {
			return demoIDs(m["demo"]), true
		}
	}
	t.Fatalf("找不到互動點 %s", id)
	return "", false
}

func TestLiveSceneTopHash(t *testing.T) {
	_, _, do := topEnv(t)
	h := func(id string) string {
		return viewOf(t, do(http.MethodGet, "/api/live-script/scenes/by-id/"+id, ""))["hash"].(string)
	}
	h1, h2, h3 := h("t1"), h("t2"), h("t3")
	// 不同場景:寫 t1 之後,t2、t3 手上的 hash 仍然有效
	viewOf(t, do(http.MethodPut, "/api/live-script/scenes/by-id/t1", `{"demo":[{"id":"d1","segment":"s1"},{"id":"d2"},{"id":"d2b"}],"hash":"`+h1+`"}`))
	viewOf(t, do(http.MethodPut, "/api/live-script/scenes/by-id/t2", `{"scene":{"title":"二改"},"hash":"`+h2+`"}`))
	viewOf(t, do(http.MethodPut, "/api/live-script/scenes/by-id/t3", `{"scene":{"title":"三"},"hash":"`+h3+`"}`))
	// 同一場景:舊 hash 衝突
	for _, id := range []string{"t1", "t2", "t3"} {
		old := map[string]string{"t1": h1, "t2": h2, "t3": h3}[id]
		if rec := do(http.MethodPut, "/api/live-script/scenes/by-id/"+id, `{"scene":{"title":"x"},"hash":"`+old+`"}`); rec.Code != http.StatusConflict || !strings.Contains(rec.Body.String(), "scene_conflict") {
			t.Errorf("%s 舊 hash 要 409: %d %s", id, rec.Code, rec.Body)
		}
	}
	// 並行寫入不同場景(各帶自己的 hash):都成功
	cur := map[string]string{"t1": h("t1"), "t2": h("t2"), "t3": h("t3")}
	var wg sync.WaitGroup
	codes := make([]int, 3)
	for i, id := range []string{"t1", "t2", "t3"} {
		wg.Add(1)
		go func() {
			defer wg.Done()
			codes[i] = do(http.MethodPut, "/api/live-script/scenes/by-id/"+id, `{"scene":{"note":"`+id+`"},"hash":"`+cur[id]+`"}`).Code
		}()
	}
	wg.Wait()
	for i, c := range codes {
		if c != http.StatusOK {
			t.Errorf("並行寫入第 %d 個: %d", i, c)
		}
	}
	// 並行寫入同一場景(同一個 hash):剛好一個成功、其餘 409
	base := h("t2")
	codes = make([]int, 4)
	for i := range codes {
		wg.Add(1)
		go func() {
			defer wg.Done()
			codes[i] = do(http.MethodPut, "/api/live-script/scenes/by-id/t2", `{"scene":{"note":"w`+strconv.Itoa(i)+`"},"hash":"`+base+`"}`).Code
		}()
	}
	wg.Wait()
	ok, conflict := 0, 0
	for _, c := range codes {
		switch c {
		case http.StatusOK:
			ok++
		case http.StatusConflict:
			conflict++
		}
	}
	if ok != 1 || conflict != 3 {
		t.Errorf("同場景並行: ok=%d conflict=%d %v", ok, conflict, codes)
	}
}

func TestLiveSceneTopAdd(t *testing.T) {
	env, boss, do := topEnv(t)
	// from/to 指向已存在的項目:寫進頂層 scenes[] 最後
	v := viewOf(t, do(http.MethodPost, "/api/live-script/scenes?skip_check=true", `{"id":"n1","title":"新","interact":true,"from":"d2","to":"d3"}`))
	if v["storage"] != "top" || demoIDs(v["demo"]) != "d2,d3" || v["checkpoint"] != "cp1" || v["scene"].(map[string]any)["interact"] != true {
		t.Errorf("from/to 新增: %v", v)
	}
	if got := topScenesOf(t, env, boss); got != "t1:d1-d2,t2:d3-d4,t3:e1-e2,n1:d2-d3" {
		t.Errorf("頂層: %s", got)
	}
	// after:接在頂層場景後面
	viewOf(t, do(http.MethodPost, "/api/live-script/scenes", `{"id":"n2","from":"d4","to":"d4","after":"t1"}`))
	if got := topScenesOf(t, env, boss); got != "t1:d1-d2,n2:d4-d4,t2:d3-d4,t3:e1-e2,n1:d2-d3" {
		t.Errorf("after: %s", got)
	}
	// 帶新 demo 項目:預設放最後一個有 demo 的步驟(cp2);checkpoint 指定放 cp1;after 場景所在步驟並插在它範圍後
	v = viewOf(t, do(http.MethodPost, "/api/live-script/scenes", `{"id":"n3","demo":[{"id":"n3a"},{"id":"n3b"}]}`))
	if v["checkpoint"] != "cp2" || demoIDs(v["demo"]) != "n3a,n3b" || v["storage"] != "top" {
		t.Errorf("預設放最後有 demo 的步驟: %v", v)
	}
	v = viewOf(t, do(http.MethodPost, "/api/live-script/scenes", `{"id":"n4","demo":[{"id":"n4a"}],"checkpoint":"cp1"}`))
	if v["checkpoint"] != "cp1" || v["storage"] != "top" {
		t.Errorf("checkpoint 指定 demo 放哪: %v", v)
	}
	v = viewOf(t, do(http.MethodPost, "/api/live-script/scenes", `{"id":"n5","demo":[{"id":"n5a"}],"after":"t1"}`))
	if v["checkpoint"] != "cp1" {
		t.Errorf("after 場景所在步驟: %v", v)
	}
	if demo, _ := checkpointDemoOnly(t, env, boss, "cp1"); demo != "d1,d2,n5a,d3,d4,n4a" {
		t.Errorf("cp1 demo 順序: %s", demo)
	}
	// demo 為空的互動點,第一項補 segment
	v = viewOf(t, do(http.MethodPost, "/api/live-script/scenes", `{"id":"n6","demo":[{"id":"n6a"}],"checkpoint":"cp3"}`))
	if v["demo"].([]any)[0].(map[string]any)["segment"] != "n6" {
		t.Errorf("第一項補 segment: %v", v["demo"])
	}
	// 拒絕
	for _, c := range []struct{ body, want string }{
		{`{"id":"t1","from":"d1","to":"d1"}`, "已經有"},
		{`{"id":"old1","from":"d1","to":"d1"}`, "已經有"},
		{`{"id":"x"}`, "from"},
		{`{"id":"x","from":"d1"}`, "from"},
		{`{"id":"x","from":"nope","to":"d1"}`, "不是任何 demo"},
		{`{"id":"x","from":"d1","to":"e1"}`, "同一個步驟"},
		{`{"id":"x","from":"d4","to":"d1"}`, "前面"},
		{`{"id":"x","demo":[{"id":"d1"}]}`, "重複"},
		{`{"id":"x","demo":[{"id":"y"}],"from":"d1","to":"d2"}`, "擇一"},
		{`{"id":"x","from":"d1","to":"d2","after":"old1"}`, "不是頂層場景"},
		{`{"id":"x","from":"d1","to":"d2","after":"nope"}`, "after"},
		{`{"id":"x","storage":"step","from":"d1","to":"d2"}`, "checkpoint"},
		{`{"id":"x","storage":"weird","from":"d1","to":"d2"}`, "storage"},
		{`{"id":"x","checkpoint":"zz","demo":[{"id":"q"}]}`, "找不到互動點"},
	} {
		if rec := do(http.MethodPost, "/api/live-script/scenes", c.body); rec.Code < 400 || !strings.Contains(rec.Body.String(), c.want) {
			t.Errorf("POST %s: %d %s, want 錯誤含 %q", c.body, rec.Code, rec.Body, c.want)
		}
	}
	// 舊用法:路徑帶互動點 → 掛在互動點底下的空場景(storage=step),頂層不變
	before := topScenesOf(t, env, boss)
	v = viewOf(t, do(http.MethodPost, "/api/live-script/scenes/cp1", `{"id":"leg","title":"舊"}`))
	if v["storage"] != "step" || demoIDs(v["demo"]) != "leg-1" {
		t.Errorf("舊用法: %v", v)
	}
	if topScenesOf(t, env, boss) != before {
		t.Error("舊用法不能動頂層")
	}
	// 舊用法也不能和頂層場景同 id
	if rec := do(http.MethodPost, "/api/live-script/scenes/cp1", `{"id":"t1"}`); rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), "已經有") {
		t.Errorf("舊用法撞頂層 id: %d %s", rec.Code, rec.Body)
	}
	// 沒有 scenes 欄位的腳本:新增會建出頂層 scenes
	liveSnap(t, do(http.MethodPut, "/api/live-script?skip_check=true", sceneScript))
	v = viewOf(t, do(http.MethodPost, "/api/live-script/scenes", `{"id":"fresh","from":"d1","to":"d2"}`))
	if v["storage"] != "top" || topScenesOf(t, env, boss) != "fresh:d1-d2" {
		t.Errorf("建出頂層 scenes: %v", v)
	}
	// 同 id 出現在多個互動點(複製互動點):只靠 id 要 400,帶互動點就能定位
	liveSnap(t, do(http.MethodPut, "/api/live-script?skip_check=true", sceneScript))
	liveSnap(t, do(http.MethodPost, "/api/live-script/steps/2/duplicate", ""))
	if rec := do(http.MethodGet, "/api/live-script/scenes/by-id/sc1", ""); rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), "checkpoint") {
		t.Errorf("同 id 多處: %d %s", rec.Code, rec.Body)
	}
	if v := viewOf(t, do(http.MethodGet, "/api/live-script/scenes/cp1-copy/sc1", "")); v["checkpoint"] != "cp1-copy" {
		t.Errorf("帶互動點定位: %v", v)
	}
}

const removeSceneScript = `{"script":{"title":"t","cast":{"b":{"actor":"browser"}},
"scenes":[{"id":"a","from":"d1","to":"d3"},{"id":"b","from":"d3","to":"d4","entry":{"flow":[{"on":"x","aiSend":"a"}]}},{"id":"c","from":"d5","to":"d5"}],
"steps":[
{"show":"b"},
{"id":"cp1","checkpoint":"互動","demo":[{"id":"d1","segment":"s1"},{"id":"d2"},{"id":"d3"},{"id":"d4"},{"id":"d5","asksOn":["a"]}]},
{"id":"cp2","checkpoint":"舊格式","demo":[{"id":"e1","segment":"s2"},{"id":"e2"}],"scenes":[{"id":"old","from":"e1","to":"e2"}]},
{"wait":100}]}}`

func TestLiveSceneRemove(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	openPage(t, env, boss)
	do := func(method, path, body string) *httptest.ResponseRecorder {
		return call(env.h, method, path, body, boss)
	}
	reset := func() { liveSnap(t, do(http.MethodPut, "/api/live-script?skip_check=true", removeSceneScript)) }
	reset()

	// 404
	if rec := do(http.MethodDelete, "/api/live-script/scenes/nope", ""); rec.Code != http.StatusNotFound {
		t.Errorf("找不到場景要 404: %d %s", rec.Code, rec.Body)
	}
	// hash 過期 409,且沒刪
	if rec := do(http.MethodDelete, "/api/live-script/scenes/by-id/c?hash=stale", ""); rec.Code != http.StatusConflict || !strings.Contains(rec.Body.String(), "scene_conflict") {
		t.Errorf("hash 過期: %d %s", rec.Code, rec.Body)
	}
	if got := topScenesOf(t, env, boss); got != "a:d1-d3,b:d3-d4,c:d5-d5" {
		t.Errorf("409 後不能有變動: %s", got)
	}
	// 頂層、demo=false(預設):demo 保留;references 回報 asksOn(demo 項目)與 aiSend(別的場景的 entry)
	v := viewOf(t, do(http.MethodDelete, "/api/live-script/scenes/a", ""))
	if got := topScenesOf(t, env, boss); got != "b:d3-d4,c:d5-d5" {
		t.Errorf("刪頂層場景: %s", got)
	}
	if demo, _ := checkpointDemo2(t, env, boss, "cp1"); demo != "d1,d2,d3,d4,d5" {
		t.Errorf("預設不能動 demo: %s", demo)
	}
	rm := v["removed"].(map[string]any)
	if rm["scene"] != "a" || len(rm["demoRemoved"].([]any)) != 0 || v["version"] == nil || v["checkpoints"] == nil {
		t.Errorf("回應: %v", v)
	}
	var refs []string
	for _, x := range v["references"].([]any) {
		r := x.(map[string]any)
		refs = append(refs, r["key"].(string)+"@"+r["path"].(string))
	}
	if strings.Join(refs, ",") != "aiSend@scenes[0].entry.flow[0].aiSend,asksOn@steps[1].demo[4].asksOn[0]" {
		t.Errorf("references: %v", refs)
	}

	// demo=true + 範圍重疊:d3 同時屬於 b,不刪
	reset()
	v = viewOf(t, do(http.MethodDelete, "/api/live-script/scenes/a", `{"demo":true}`))
	if ids := v["removed"].(map[string]any)["demoRemoved"]; strings.Join(strs(ids), ",") != "d1,d2" {
		t.Errorf("demoRemoved: %v", ids)
	}
	if demo, _ := checkpointDemo2(t, env, boss, "cp1"); demo != "d3,d4,d5" {
		t.Errorf("重疊的 d3 要保留: %s", demo)
	}
	// 用 query demo=true 刪沒重疊的 c
	v = viewOf(t, do(http.MethodDelete, "/api/live-script/scenes/c?demo=true", ""))
	if strings.Join(strs(v["removed"].(map[string]any)["demoRemoved"]), ",") != "d5" {
		t.Errorf("c: %v", v["removed"])
	}

	// 舊格式(步驟底下)demo=false:只刪定義;demo=true 會讓 cp2 的 demo 變空 → 400 且沒動
	reset()
	if rec := do(http.MethodDelete, "/api/live-script/scenes/cp2/old?demo=true", ""); rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), "變成空的") {
		t.Errorf("demo 變空: %d %s", rec.Code, rec.Body)
	}
	if demo, scenes := checkpointDemo2(t, env, boss, "cp2"); demo != "e1,e2" || scenes != "1" {
		t.Errorf("400 後不能有變動: %s %s", demo, scenes)
	}
	viewOf(t, do(http.MethodDelete, "/api/live-script/scenes/cp2/old", ""))
	if demo, scenes := checkpointDemo2(t, env, boss, "cp2"); demo != "e1,e2" || scenes != "0" {
		t.Errorf("舊格式只刪定義: %s %q", demo, scenes)
	}
	// 正確 hash 可刪
	reset()
	h := viewOf(t, do(http.MethodGet, "/api/live-script/scenes/by-id/c", ""))["hash"].(string)
	viewOf(t, do(http.MethodDelete, "/api/live-script/scenes/by-id/c?hash="+h, ""))
	if got := topScenesOf(t, env, boss); got != "a:d1-d3,b:d3-d4" {
		t.Errorf("正確 hash: %s", got)
	}
}

const cleanupSceneScript = `{"script":{"title":"t","cast":{"b":{"actor":"browser"},"ai":{"actor":"ai","props":{"asks":{"a":{"q":"A"},"q1":{"q":"1"},"q2":{"q":"2"},"keep":{"q":"K"}}}}},
"scenes":[{"id":"a","from":"d1","to":"d2"},{"id":"b","from":"d3","to":"d4","entry":{"flow":[{"asksOn":["q2","keep"],"on":"as"}]}}],
"steps":[
{"id":"cp1","checkpoint":"互動","demo":[{"id":"d1","asksOn":["a","keep"]},{"id":"d2","do":[{"on":"as","aiSend":"q1"},{"on":"as","aiSend":"q2"}],"narration":"原旁白"},{"id":"d3","asksOn":["q1"]},{"id":"d4"}]}]}}`

func TestLiveSceneRemoveCleanup(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	openPage(t, env, boss)
	do := func(method, path, body string) *httptest.ResponseRecorder {
		return call(env.h, method, path, body, boss)
	}
	asksOf := func() string {
		sn := liveSnap(t, do(http.MethodGet, "/api/live-script", ""))
		b, _ := json.Marshal(sn.Script)
		return string(b)
	}
	reset := func() { liveSnap(t, do(http.MethodPut, "/api/live-script?skip_check=true", cleanupSceneScript)) }

	// cleanup=false:什麼都不動,references 照舊列出
	reset()
	v := viewOf(t, do(http.MethodDelete, "/api/live-script/scenes/a?demo=true", ""))
	if v["cleaned"] != nil {
		t.Errorf("預設不該有 cleaned: %v", v["cleaned"])
	}
	if sc := asksOf(); !strings.Contains(sc, `"q1":`) || !strings.Contains(sc, `"a":{`) || !strings.Contains(sc, `"asksOn":["q1"]`) {
		t.Errorf("cleanup=false 不能動: %s", sc)
	}

	// cleanup=true:刪場景 a(連 demo d1,d2)。q1 孤兒(只有 d2 送過)→ 刪;q2 別處(場景 b 之外?)——q2 只有 d2 送 → 也是孤兒;
	// 提問 a(id 等於場景 id)刪;keep 沒人送也不在候選,保留。
	reset()
	v = viewOf(t, do(http.MethodDelete, "/api/live-script/scenes/a?demo=true&cleanup=true", ""))
	cl, _ := v["cleaned"].(map[string]any)
	if cl == nil || strings.Join(strs(cl["asks"]), ",") != "a,q1,q2" {
		t.Fatalf("cleaned: %v", v["cleaned"])
	}
	// asksOn 位置(清理前索引):d3 的 q1;場景 b entry.flow[0] 的 q2
	if strings.Join(strs(cl["asksOn"]), ",") != "scenes[0].entry.flow[0].asksOn[0],steps[0].demo[0].asksOn[0]" {
		t.Errorf("asksOn 位置: %v", cl["asksOn"])
	}
	sc := asksOf()
	if strings.Contains(sc, `"q1":`) || strings.Contains(sc, `"q2":`) || strings.Contains(sc, `"a":{"q"`) || !strings.Contains(sc, `"keep":{"q":"K"}`) {
		t.Errorf("提問定義: %s", sc)
	}
	if !strings.Contains(sc, `"asksOn":["keep"]`) || strings.Contains(sc, `"asksOn":["q1"]`) {
		t.Errorf("asksOn: %s", sc)
	}
	if refs, _ := v["references"].([]any); len(refs) != 0 {
		t.Errorf("references 只剩殘留: %v", refs)
	}

	// 仍有別處 aiSend 的提問保留:刪 b 以外的場景 a(demo=true),d2 的 q1 在 d3 還有 aiSend → 保留
	liveSnap(t, do(http.MethodPut, "/api/live-script?skip_check=true", strings.Replace(cleanupSceneScript, `{"id":"d3","asksOn":["q1"]}`, `{"id":"d3","do":[{"on":"as","aiSend":"q1"}],"narration":"銜接"}`, 1)))
	v = viewOf(t, do(http.MethodDelete, "/api/live-script/scenes/a?demo=true&cleanup=true", ""))
	cl, _ = v["cleaned"].(map[string]any)
	if strings.Join(strs(cl["asks"]), ",") != "a,q2" {
		t.Errorf("仍被別處 aiSend 的 q1 要保留: %v", cl)
	}
	sc = asksOf()
	if !strings.Contains(sc, `"q1":{"q":"1"}`) || !strings.Contains(sc, `"narration":"銜接"`) {
		t.Errorf("q1 與旁白要在: %s", sc)
	}
}

func strs(v any) []string {
	var out []string
	for _, x := range v.([]any) {
		out = append(out, x.(string))
	}
	return out
}

// checkpointDemo 的寬鬆版:互動點沒有 scenes 欄位時回空字串。
func checkpointDemo2(t *testing.T, env adminEnv, who *http.Cookie, id string) (string, string) {
	t.Helper()
	for _, s := range stepsOf(liveSnap(t, call(env.h, http.MethodGet, "/api/live-script", "", who))) {
		m := s.(map[string]any)
		if m["id"] == id {
			sc, _ := m["scenes"].([]any)
			return demoIDs(m["demo"]), strconv.Itoa(len(sc))
		}
	}
	t.Fatalf("找不到互動點 %s", id)
	return "", ""
}

func TestLiveSceneSetChanged(t *testing.T) {
	_, _, do := topEnv(t)
	v := viewOf(t, do(http.MethodPut, "/api/live-script/scenes/by-id/t1", `{"scene":{"title":"新"},"demo":[{"id":"d1","segment":"s1","narration":"哈"},{"id":"d2"},{"id":"d2b","ms":500}]}`))
	ch := v["changed"].(map[string]any)
	if strings.Join(strs(ch["scene_fields"]), ",") != "title,to" || strings.Join(strs(ch["demo_text_items"]), ",") != "d1,d2b" {
		t.Errorf("changed: %v", ch)
	}
	if dc := ch["demo_count"].(map[string]any); dc["before"] != float64(2) || dc["after"] != float64(3) {
		t.Errorf("demo_count: %v", dc)
	}
}

func TestOwnerStepAmbiguous(t *testing.T) {
	var script map[string]any
	if err := json.Unmarshal([]byte(`{"steps":[{"demo":[{"id":"a"},{"id":"x"}]},{"demo":[{"id":"x"},{"id":"y"}]},{"demo":[{"id":"x"}]}]}`), &script); err != nil {
		t.Fatal(err)
	}
	steps := script["steps"].([]any)
	if i, err := ownerStep(steps, "a"); err != nil || i != 0 {
		t.Fatalf("唯一的 id: %d %v", i, err)
	}
	if i, err := ownerStep(steps, "none"); err != nil || i != -1 {
		t.Fatalf("找不到: %d %v", i, err)
	}
	if i, err := ownerStep(steps, ""); err != nil || i != -1 {
		t.Fatalf("空 id: %d %v", i, err)
	}
	_, err := ownerStep(steps, "x")
	if err == nil || !strings.Contains(err.Error(), "[1 2 3]") {
		t.Fatalf("重複 id 要回錯誤並列出步驟: %v", err)
	}
}

// demo id 跨步驟重複時,新增場景(from/to)不猜,回 400 並列出步驟
func TestLiveSceneAddAmbiguousFromTo(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	openPage(t, env, boss)
	do := func(method, path, body string) *httptest.ResponseRecorder {
		return call(env.h, method, path, body, boss)
	}
	dupScript := `{"script":{"title":"t","cast":{"b":{"actor":"browser"}},"steps":[
{"id":"cp1","checkpoint":"一","demo":[{"id":"d1","segment":"s1"},{"id":"x"}]},
{"id":"cp2","checkpoint":"二","demo":[{"id":"x","segment":"s2"},{"id":"d2"}]}]}}`
	liveSnap(t, do(http.MethodPut, "/api/live-script?skip_check=true", dupScript))
	rec := do(http.MethodPost, "/api/live-script/scenes/cp1?skip_check=true", `{"id":"n1","from":"x","to":"x"}`)
	if rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), "[1 2]") {
		t.Fatalf("重複 id 要 400 並列出步驟: %d %s", rec.Code, rec.Body)
	}
	// 沒重複的 id 照常
	if rec := do(http.MethodPost, "/api/live-script/scenes/cp1?skip_check=true", `{"id":"n2","from":"d1","to":"d1"}`); rec.Code != http.StatusOK {
		t.Fatalf("唯一 id 要成功: %d %s", rec.Code, rec.Body)
	}
}
