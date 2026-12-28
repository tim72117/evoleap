package api

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

const partScript = `{"script":{"title":"t","cast":{"b":{"actor":"browser"},
"as":{"actor":"ai-assistant","props":{"title":"AI","asks":{"q1":{"label":"問一","reply":["r1","r2"],"result":"ok","autoApply":true},"q2":{"label":"二"}}}}},
"scenes":[{"id":"t1","from":"d1","to":"d2"},{"id":"t2","from":"d3","to":"d4"},{"id":"t3","from":"e1","to":"e2"}],
"steps":[{"show":"b"},
{"id":"cp1","checkpoint":"x","demo":[{"id":"d1","say":"第一段旁白,很長很長很長很長很長很長很長很長很長很長很長很長很長很長很長很長","ms":1000,"do":[{"on":"as","asksOn":["q1"]}]},{"id":"d2"},{"id":"d3","do":[{"on":"as","aiSend":"q2"}]},{"id":"d4"}]},
{"id":"cp2","checkpoint":"y","demo":[{"id":"e1"},{"id":"e2"}]},
{"wait":100}]}}`

func partEnv(t *testing.T) func(method, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	openPage(t, env, boss)
	do := func(method, path, body string) *httptest.ResponseRecorder {
		return call(env.h, method, path, body, boss)
	}
	liveSnap(t, do(http.MethodPut, "/api/live-script?skip_check=true", partScript))
	return do
}

func okMap(t *testing.T, rec *httptest.ResponseRecorder) map[string]any {
	t.Helper()
	var v map[string]any
	if rec.Code != http.StatusOK || json.Unmarshal(rec.Body.Bytes(), &v) != nil {
		t.Fatalf("要 200: %d %s", rec.Code, rec.Body)
	}
	return v
}

func wantFail(t *testing.T, rec *httptest.ResponseRecorder, code int, contains string) {
	t.Helper()
	if rec.Code != code || !strings.Contains(rec.Body.String(), contains) {
		t.Errorf("要 %d 含 %q: %d %s", code, contains, rec.Code, rec.Body)
	}
}

func versionOf(t *testing.T, do func(string, string, string) *httptest.ResponseRecorder) int {
	t.Helper()
	return int(okMap(t, do(http.MethodGet, "/api/live-script/cast", ""))["version"].(float64))
}

func TestLiveCast(t *testing.T) {
	do := partEnv(t)
	list := okMap(t, do(http.MethodGet, "/api/live-script/cast", ""))["cast"].([]any)
	if len(list) != 2 || list[1].(map[string]any)["code"] != "b" && list[0].(map[string]any)["code"] != "as" {
		t.Errorf("列表: %v", list)
	}
	as := list[0].(map[string]any)
	if as["code"] != "as" || as["asks"] != float64(2) {
		t.Errorf("as 摘要: %v", as)
	}
	def := okMap(t, do(http.MethodGet, "/api/live-script/cast?actor=as", ""))["definition"].(map[string]any)
	if def["actor"] != "ai-assistant" {
		t.Errorf("定義: %v", def)
	}
	wantFail(t, do(http.MethodGet, "/api/live-script/cast?actor=zz", ""), http.StatusNotFound, "not_found")

	// 深度合併:只改 props.title,asks 不動;null 刪鍵
	v := okMap(t, do(http.MethodPut, "/api/live-script/cast/as", `{"set":{"props":{"title":"新","extra":1}}}`))
	if ch := v["changed"].(map[string]any)["fields"].([]any); len(ch) != 2 || ch[0] != "props.extra" || ch[1] != "props.title" {
		t.Errorf("changed: %v", ch)
	}
	def = okMap(t, do(http.MethodGet, "/api/live-script/cast?actor=as", ""))["definition"].(map[string]any)
	props := def["props"].(map[string]any)
	if props["title"] != "新" || props["asks"] == nil {
		t.Errorf("深度合併: %v", props)
	}
	okMap(t, do(http.MethodPut, "/api/live-script/cast/as", `{"set":{"props":{"extra":null}}}`))

	// 新增:沒有 actor 失敗
	wantFail(t, do(http.MethodPut, "/api/live-script/cast/n", `{"set":{"props":{}}}`), http.StatusBadRequest, "actor")
	v = okMap(t, do(http.MethodPut, "/api/live-script/cast/n", `{"set":{"actor":"notes","props":{}}}`))
	if v["created"] != true {
		t.Errorf("created: %v", v)
	}
	// 刪除:被引用拒絕;沒被引用可刪;force 強刪
	ver := versionOf(t, do)
	wantFail(t, do(http.MethodPut, "/api/live-script/cast/b", `{"remove":true}`), http.StatusConflict, "actor_in_use")
	if versionOf(t, do) != ver {
		t.Error("被拒絕不該加版本")
	}
	okMap(t, do(http.MethodPut, "/api/live-script/cast/n", `{"remove":true}`))
	wantFail(t, do(http.MethodPut, "/api/live-script/cast/n", `{"remove":true}`), http.StatusNotFound, "not_found")
	v = okMap(t, do(http.MethodPut, "/api/live-script/cast/b?skip_check=true", `{"remove":true,"force":true}`))
	if len(v["references"].([]any)) == 0 {
		t.Errorf("force 要回 references: %v", v)
	}
}

func TestLiveAsk(t *testing.T) {
	do := partEnv(t)
	rows := okMap(t, do(http.MethodGet, "/api/live-script/asks", ""))["asks"].([]any)
	r0 := rows[0].(map[string]any)
	if len(rows) != 2 || r0["id"] != "q1" || r0["reply_count"] != float64(2) || r0["result"] != "ok" {
		t.Errorf("列表: %v", rows)
	}
	d := okMap(t, do(http.MethodGet, "/api/live-script/asks?ask=q2", ""))["definition"].(map[string]any)
	if d["label"] != "二" {
		t.Errorf("定義: %v", d)
	}
	wantFail(t, do(http.MethodGet, "/api/live-script/asks?ask=zz", ""), http.StatusNotFound, "not_found")
	wantFail(t, do(http.MethodGet, "/api/live-script/asks?actor=zz", ""), http.StatusNotFound, "not_found")

	// set:reply 整個取代
	okMap(t, do(http.MethodPut, "/api/live-script/asks", `{"ask":"q1","set":{"reply":["only"]}}`))
	d = okMap(t, do(http.MethodGet, "/api/live-script/asks?ask=q1", ""))["definition"].(map[string]any)
	if r := d["reply"].([]any); len(r) != 1 || d["label"] != "問一" {
		t.Errorf("reply 取代、其他保留: %v", d)
	}
	// 驗證失敗
	wantFail(t, do(http.MethodPut, "/api/live-script/asks", `{"ask":"q1","set":{"reply":"x"}}`), http.StatusBadRequest, "reply 要是陣列")
	wantFail(t, do(http.MethodPut, "/api/live-script/asks", `{"ask":"q3","set":{"autoApply":true}}`), http.StatusBadRequest, "result")
	wantFail(t, do(http.MethodPut, "/api/live-script/asks", `{"ask":"q1"}`), http.StatusBadRequest, "三選一")
	// 新增與整個取代
	v := okMap(t, do(http.MethodPut, "/api/live-script/asks", `{"ask":"q3","set":{"label":"三"}}`))
	if v["created"] != true {
		t.Errorf("created: %v", v)
	}
	okMap(t, do(http.MethodPut, "/api/live-script/asks", `{"ask":"q3","definition":{"label":"全換"}}`))
	// 刪除 + cleanup:asksOn 與 aiSend 的引用一起清
	v = okMap(t, do(http.MethodPut, "/api/live-script/asks", `{"ask":"q2","remove":true,"cleanup":true}`))
	cl := v["cleaned"].(map[string]any)
	if len(cl["aiSend"].([]any)) != 1 {
		t.Errorf("aiSend 要清掉: %v", cl)
	}
	if refs := v["references"].([]any); len(refs) != 0 {
		t.Errorf("清完不該有引用: %v", refs)
	}
	v = okMap(t, do(http.MethodPut, "/api/live-script/asks", `{"ask":"q1","remove":true}`))
	if len(v["references"].([]any)) != 1 { // d1 的 asksOn
		t.Errorf("沒 cleanup 只回 references: %v", v["references"])
	}
	wantFail(t, do(http.MethodPut, "/api/live-script/asks", `{"ask":"q1","remove":true}`), http.StatusNotFound, "not_found")
}

func demoSeq(t *testing.T, do func(string, string, string) *httptest.ResponseRecorder) string {
	t.Helper()
	var ids []string
	for _, x := range okMap(t, do(http.MethodGet, "/api/live-script/demo", ""))["items"].([]any) {
		ids = append(ids, x.(map[string]any)["id"].(string))
	}
	return strings.Join(ids, ",")
}

func TestLiveDemo(t *testing.T) {
	do := partEnv(t)
	items := okMap(t, do(http.MethodGet, "/api/live-script/demo", ""))["items"].([]any)
	i0 := items[0].(map[string]any)
	if len(items) != 6 || i0["do_count"] != float64(1) || len([]rune(i0["say"].(string))) != 30 || i0["scenes"].([]any)[0] != "t1" {
		t.Errorf("列表: %v", i0)
	}
	one := okMap(t, do(http.MethodGet, "/api/live-script/demo?id=d3", ""))
	if one["item"].(map[string]any)["do"] == nil || one["step"] != float64(2) {
		t.Errorf("單一: %v", one)
	}
	rng := okMap(t, do(http.MethodGet, "/api/live-script/demo?from=d2&to=d3", ""))["items"].([]any)
	if len(rng) != 2 {
		t.Errorf("範圍: %v", rng)
	}
	wantFail(t, do(http.MethodGet, "/api/live-script/demo?id=zz", ""), http.StatusNotFound, "not_found")
	wantFail(t, do(http.MethodGet, "/api/live-script/demo?from=d1&to=e1", ""), http.StatusBadRequest, "同一個步驟")

	// set
	v := okMap(t, do(http.MethodPut, "/api/live-script/demo", `{"id":"d1","set":{"ms":2000,"say":null}}`))
	if f := v["changed"].(map[string]any)["fields"].([]any); len(f) != 2 {
		t.Errorf("changed: %v", f)
	}
	wantFail(t, do(http.MethodPut, "/api/live-script/demo", `{"id":"d1","set":{"id":"x"}}`), http.StatusBadRequest, "不能改項目的 id")
	wantFail(t, do(http.MethodPut, "/api/live-script/demo", `{"id":"zz","set":{"ms":1}}`), http.StatusNotFound, "not_found")
	// insert
	okMap(t, do(http.MethodPut, "/api/live-script/demo", `{"insert_after":"d1","item":{"id":"d1b","ms":500}}`))
	if got := demoSeq(t, do); got != "d1,d1b,d2,d3,d4,e1,e2" {
		t.Errorf("插入後: %s", got)
	}
	wantFail(t, do(http.MethodPut, "/api/live-script/demo", `{"insert_before":"d1","item":{"id":"e1"}}`), http.StatusBadRequest, "重複")
	wantFail(t, do(http.MethodPut, "/api/live-script/demo", `{"insert_before":"d1"}`), http.StatusBadRequest, "item")
	// remove:邊界拒絕、fix_scenes 移邊界、內部項目直接刪
	wantFail(t, do(http.MethodPut, "/api/live-script/demo", `{"id":"d2","remove":true}`), http.StatusBadRequest, "fix_scenes")
	v = okMap(t, do(http.MethodPut, "/api/live-script/demo", `{"id":"d2","remove":true,"fix_scenes":true}`))
	if f := v["changed"].(map[string]any)["fixed_scenes"].([]any); len(f) != 1 || f[0] != "t1" {
		t.Errorf("fixed: %v", f)
	}
	one = okMap(t, do(http.MethodGet, "/api/live-script/demo?id=d1b", ""))
	if one["scenes"].([]any)[0] != "t1" {
		t.Errorf("t1 邊界移到 d1b: %v", one)
	}
	okMap(t, do(http.MethodPut, "/api/live-script/demo", `{"id":"d1b","remove":true,"fix_scenes":true}`))
	// 場景只剩一項時 fix 也不行
	wantFail(t, do(http.MethodPut, "/api/live-script/demo", `{"id":"d1","remove":true,"fix_scenes":true}`), http.StatusBadRequest, "remove_live_scene")
	wantFail(t, do(http.MethodPut, "/api/live-script/demo", `{"id":"d1"}`), http.StatusBadRequest, "二選一")
}

func sceneSeq(t *testing.T, do func(string, string, string) *httptest.ResponseRecorder) string {
	t.Helper()
	var ids []string
	for _, x := range okMap(t, do(http.MethodGet, "/api/live-script/scenes", ""))["checkpoints"].([]any) {
		for _, s := range x.(map[string]any)["scenes"].([]any) {
			ids = append(ids, s.(map[string]any)["id"].(string))
		}
	}
	return strings.Join(ids, ",")
}

func TestLiveSceneMove(t *testing.T) {
	do := partEnv(t)
	v := okMap(t, do(http.MethodPost, "/api/live-script/scenes/by-id/t2/move", `{"before":"t1"}`))
	ch := v["changed"].(map[string]any)
	if strings.Join(strs(ch["order_after"]), ",") != "t2,t1,t3" || strings.Join(strs(ch["moved_demo"]), ",") != "d3,d4" {
		t.Errorf("changed: %v", ch)
	}
	if got := demoSeq(t, do); got != "d3,d4,d1,d2,e1,e2" {
		t.Errorf("demo 區塊要連帶搬: %s", got)
	}
	if got := topScenesOf2(t, do); got != "t2,t1,t3" {
		t.Errorf("場景定義順序: %s", got)
	}
	okMap(t, do(http.MethodPost, "/api/live-script/scenes/by-id/t2/move", `{"after":"t1"}`))
	if got := demoSeq(t, do); got != "d1,d2,d3,d4,e1,e2" {
		t.Errorf("搬回來: %s", got)
	}
	okMap(t, do(http.MethodPost, "/api/live-script/scenes/by-id/t1/move", `{"index":1}`))
	if got := demoSeq(t, do); got != "d3,d4,d1,d2,e1,e2" {
		t.Errorf("index=1: %s", got)
	}
	// 頂層場景跨步驟:t3(cp2 裡 e1,e2)搬到 t2 前面,cp2 會被搬空 → 拒絕
	do(http.MethodPut, "/api/live-script?skip_check=true", partScript)
	ver := versionOf(t, do)
	wantFail(t, do(http.MethodPost, "/api/live-script/scenes/by-id/t3/move", `{"before":"t2"}`), http.StatusBadRequest, "變空")
	// 其他失敗
	wantFail(t, do(http.MethodPost, "/api/live-script/scenes/by-id/zz/move", `{"before":"t1"}`), http.StatusNotFound, "not_found")
	wantFail(t, do(http.MethodPost, "/api/live-script/scenes/by-id/t1/move", `{"before":"zz"}`), http.StatusNotFound, "not_found")
	wantFail(t, do(http.MethodPost, "/api/live-script/scenes/by-id/t1/move", `{"before":"t1"}`), http.StatusBadRequest, "自己")
	wantFail(t, do(http.MethodPost, "/api/live-script/scenes/by-id/t1/move", `{}`), http.StatusBadRequest, "三選一")
	wantFail(t, do(http.MethodPost, "/api/live-script/scenes/by-id/t1/move", `{"index":9}`), http.StatusBadRequest, "index")
	if versionOf(t, do) != ver {
		t.Error("失敗不該加版本")
	}
	// 重疊:讓 t1 範圍包住 t2 的一項後不能搬
	do(http.MethodPost, "/api/live-script/scenes?skip_check=true", `{"id":"ov","from":"d2","to":"d3"}`)
	wantFail(t, do(http.MethodPost, "/api/live-script/scenes/by-id/ov/move", `{"before":"t3"}`), http.StatusBadRequest, "重疊")
}

func topScenesOf2(t *testing.T, do func(string, string, string) *httptest.ResponseRecorder) string {
	t.Helper()
	var snap liveSnapshot
	rec := do(http.MethodGet, "/api/live-script", "")
	if err := json.Unmarshal(rec.Body.Bytes(), &snap); err != nil {
		t.Fatal(err)
	}
	var out []string
	for _, x := range snap.Script["scenes"].([]any) {
		out = append(out, x.(map[string]any)["id"].(string))
	}
	return strings.Join(out, ",")
}

// 寫入時的腳本檢查:新增 error 擋下、舊有 error 不擋、skip_check 略過、warning 放行
func TestLiveWriteCheck(t *testing.T) {
	do := partEnv(t)
	ver := versionOf(t, do)
	bad := `{"id":"d2","set":{"do":[{"on":"ghost","aiOpen":true}]}}`
	rec := do(http.MethodPut, "/api/live-script/demo", bad)
	wantFail(t, rec, http.StatusBadRequest, "script_check_failed")
	if !strings.Contains(rec.Body.String(), "cast-ref-exists") || !strings.Contains(rec.Body.String(), "skip_check") {
		t.Errorf("錯誤要列規則名與逃生口: %s", rec.Body)
	}
	if versionOf(t, do) != ver {
		t.Error("被擋的寫入不該加版本")
	}
	// 其他寫入路徑(整份腳本、步驟、場景)同樣擋
	wantFail(t, do(http.MethodPost, "/api/live-script/steps", `{"step":{"show":"ghost"}}`), http.StatusBadRequest, "script_check_failed")
	wantFail(t, do(http.MethodPut, "/api/live-script/scenes/by-id/t1", `{"demo":[{"id":"d1","do":[{"on":"ghost","aiOpen":true}]}]}`), http.StatusBadRequest, "script_check_failed")
	// skip_check 略過,回應註明
	v := okMap(t, do(http.MethodPut, "/api/live-script/demo?skip_check=true", bad))
	chk := v["check"].(map[string]any)
	if chk["skipped"] != true || chk["note"] == nil {
		t.Errorf("skip: %v", chk)
	}
	// 舊有 error 不擋:d2 已經有 ghost 的 error,改別處(旁白)照寫,舊問題列在 warnings(existing)
	v = okMap(t, do(http.MethodPut, "/api/live-script/demo", `{"id":"d1","set":{"say":"改旁白"}}`))
	chk = v["check"].(map[string]any)
	if len(chk["errors"].([]any)) != 0 {
		t.Errorf("舊有錯誤不該擋: %v", chk)
	}
	found := false
	for _, w := range chk["warnings"].([]any) {
		if w.(map[string]any)["existing"] == true {
			found = true
		}
	}
	if !found {
		t.Errorf("舊有 error 要列在 warnings 並標 existing: %v", chk)
	}
	// 沒問題的寫入回 check 且 errors 是空陣列
	do2 := partEnv(t)
	v = okMap(t, do2(http.MethodPut, "/api/live-script/demo", `{"id":"d1","set":{"ms":1500}}`))
	chk = v["check"].(map[string]any)
	if chk["errors"] == nil || len(chk["errors"].([]any)) != 0 || chk["warnings"] == nil {
		t.Errorf("check 結構: %v", chk)
	}
}
