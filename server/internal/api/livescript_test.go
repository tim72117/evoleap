package api

import (
	"bufio"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync"
	"testing"
	"time"
)

// cliToken 走一次 CLI 登入(start → 管理員核准 → exchange),回傳 evc_ token。
func cliToken(t *testing.T, env adminEnv, admin *http.Cookie) string {
	t.Helper()
	rec := call(env.h, http.MethodPost, "/api/cli-auth/start", `{"redirect_uri":"http://127.0.0.1:5555/callback"}`, nil)
	var start struct{ ID string }
	if json.Unmarshal(rec.Body.Bytes(), &start) != nil || start.ID == "" {
		t.Fatalf("start: %d %s", rec.Code, rec.Body)
	}
	rec = call(env.h, http.MethodPost, "/api/cli-auth/"+start.ID+"/approve", "", admin)
	var approved struct{ Redirect string }
	if json.Unmarshal(rec.Body.Bytes(), &approved) != nil {
		t.Fatalf("approve: %d %s", rec.Code, rec.Body)
	}
	u, _ := url.Parse(approved.Redirect)
	rec = call(env.h, http.MethodPost, "/api/cli-auth/exchange", `{"id":"`+start.ID+`","code":"`+u.Query().Get("code")+`"}`, nil)
	var ex struct{ Token string }
	if json.Unmarshal(rec.Body.Bytes(), &ex) != nil || ex.Token == "" {
		t.Fatalf("exchange: %d %s", rec.Code, rec.Body)
	}
	return ex.Token
}

func liveSnap(t *testing.T, rec *httptest.ResponseRecorder) liveSnapshot {
	t.Helper()
	var s liveSnapshot
	if rec.Code != http.StatusOK || json.Unmarshal(rec.Body.Bytes(), &s) != nil {
		t.Fatalf("回應不是腳本: %d %s", rec.Code, rec.Body)
	}
	return s
}

// openPage 模擬這個帳號切到即時腳本頁(連上 SSE);回傳的函式是離開。
func openPage(t *testing.T, env adminEnv, who *http.Cookie) func() {
	t.Helper()
	srv := httptest.NewServer(env.h)
	req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/live-script/events?project="+liveTestProject(env.h, who, nil), nil)
	req.AddCookie(who)
	res, err := http.DefaultClient.Do(req)
	if err != nil || res.StatusCode != http.StatusOK {
		t.Fatalf("開頁面: %v", err)
	}
	// 收到第一行代表訂閱好了
	if _, err := bufio.NewReader(res.Body).ReadString('\n'); err != nil {
		t.Fatal(err)
	}
	var once sync.Once
	leave := func() {
		once.Do(func() {
			res.Body.Close()
			srv.Close() // 等處理中的請求結束,訂閱也就拿掉了
		})
	}
	t.Cleanup(leave)
	return leave
}

func stepsOf(s liveSnapshot) []any { steps, _ := s.Script["steps"].([]any); return steps }

func TestLiveScriptAccess(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	amy := registerCookie(t, env.h, "amy@example.com")

	for _, p := range []struct{ method, path, body string }{
		{http.MethodGet, "/api/live-script", ""},
		{http.MethodPut, "/api/live-script", `{"script":{}}`},
		{http.MethodPost, "/api/live-script/steps?skip_check=true", `{"step":{}}`},
		{http.MethodGet, "/api/live-script/events", ""},
	} {
		if rec := call(env.h, p.method, p.path, p.body, nil); rec.Code != http.StatusUnauthorized {
			t.Errorf("訪客 %s %s: %d, want 401", p.method, p.path, rec.Code)
		}
		if strings.HasSuffix(p.path, "/events") {
			continue // 會員能連 SSE(串流不會結束,不在這裡打)
		}
		if rec := call(env.h, p.method, p.path, p.body, amy); rec.Code == http.StatusForbidden || rec.Code == http.StatusUnauthorized {
			t.Errorf("一般會員 %s %s: %d, 登入會員能用(各用自己的專案庫)", p.method, p.path, rec.Code)
		}
	}
	// 沒切到頁面:AI(CLI 權杖,bearer)不能改;讀不需要頁面;網站登入(cookie)的人視為使用者本人,不擋
	token := cliToken(t, env, boss)
	bearer := map[string]string{"Authorization": "Bearer " + token}
	if rec := call(env.h, http.MethodGet, "/api/live-script", "", boss); rec.Code != http.StatusOK {
		t.Errorf("沒開頁面讀取: %d %s", rec.Code, rec.Body)
	}
	for _, p := range []struct{ method, path, body string }{
		{http.MethodPut, "/api/live-script", `{"script":{}}`},
		{http.MethodPost, "/api/live-script/steps?skip_check=true", `{"step":{"x":1}}`},
		{http.MethodPatch, "/api/live-script/steps/1", `{"set":{"x":1}}`},
		{http.MethodDelete, "/api/live-script/steps/1", ""},
	} {
		if rec := callHeader(env.h, p.method, p.path, p.body, bearer); rec.Code != http.StatusConflict || !strings.Contains(rec.Body.String(), "page_not_open") {
			t.Errorf("沒開頁面 %s %s: %d %s", p.method, p.path, rec.Code, rec.Body)
		}
	}
	// 沒帶 project:400 project_required;不存在的:404 project_not_found
	if rec := callRaw(env.h, http.MethodGet, "/api/live-script", "", boss); rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), "project_required") {
		t.Errorf("沒帶 project: %d %s", rec.Code, rec.Body)
	}
	if rec := callRaw(env.h, http.MethodGet, "/api/live-script?project=nope", "", boss); rec.Code != http.StatusNotFound || !strings.Contains(rec.Body.String(), "project_not_found") {
		t.Errorf("不存在的 project: %d %s", rec.Code, rec.Body)
	}
	leave := openPage(t, env, boss)
	if s := liveSnap(t, call(env.h, http.MethodGet, "/api/live-script", "", boss)); s.Version != 0 || len(stepsOf(s)) != 0 {
		t.Errorf("一開始是空的第 0 版: %+v", s)
	}

	// CLI token(evoleap mcp 用的)和網站登入的管理員是同一個人,看到同一份
	rec := callHeader(env.h, http.MethodPost, "/api/live-script/steps?skip_check=true", `{"step":{"show":"browser"}}`, bearer)
	if s := liveSnap(t, rec); s.Version != 1 {
		t.Errorf("CLI 加一步: %+v", s)
	}
	if s := liveSnap(t, call(env.h, http.MethodGet, "/api/live-script", "", boss)); s.Version != 1 || len(stepsOf(s)) != 1 {
		t.Errorf("網站看到 CLI 改的版本: %+v", s)
	}
	// 離開頁面後又不能用
	leave()
	if rec := callHeader(env.h, http.MethodPost, "/api/live-script/steps?skip_check=true", `{"step":{"show":"browser"}}`, bearer); rec.Code != http.StatusConflict {
		t.Errorf("離開後: %d %s", rec.Code, rec.Body)
	}
}

func TestLiveScriptEdits(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	openPage(t, env, boss)
	do := func(method, path, body string) *httptest.ResponseRecorder {
		return call(env.h, method, path, body, boss)
	}

	script := `{"script":{"title":"t","cast":{"b":{"actor":"browser"}},"steps":[{"show":"b"},{"wait":500}]}}`
	if s := liveSnap(t, do(http.MethodPut, "/api/live-script?skip_check=true", script)); s.Version != 1 || len(stepsOf(s)) != 2 {
		t.Fatalf("整份取代: %+v", s)
	}
	// 插在第 0 個位置
	s := liveSnap(t, do(http.MethodPost, "/api/live-script/steps?skip_check=true", `{"step":{"card":"開場"},"at":0}`))
	if steps := stepsOf(s); len(steps) != 3 || steps[0].(map[string]any)["card"] != "開場" {
		t.Errorf("插入: %v", steps)
	}
	// 改第 3 步:加欄位、null 刪欄位
	s = liveSnap(t, do(http.MethodPatch, "/api/live-script/steps/3", `{"set":{"wait":800,"narration":"等一下"}}`))
	if st := stepsOf(s)[2].(map[string]any); st["wait"] != float64(800) || st["narration"] != "等一下" {
		t.Errorf("改欄位: %v", st)
	}
	s = liveSnap(t, do(http.MethodPatch, "/api/live-script/steps/3", `{"set":{"narration":null}}`))
	if _, ok := stepsOf(s)[2].(map[string]any)["narration"]; ok {
		t.Error("null 要刪掉欄位")
	}
	s = liveSnap(t, do(http.MethodDelete, "/api/live-script/steps/1", ""))
	if len(stepsOf(s)) != 2 || s.Version != 5 {
		t.Errorf("刪第 1 步: %+v", s)
	}

	// 不合規則的修改回 400,訊息說清楚,版本不變
	for _, c := range []struct{ method, path, body, want string }{
		{http.MethodPut, "/api/live-script", `{"script":{"cast":{},"steps":[]}}`, "cast"},
		{http.MethodPut, "/api/live-script", `{"script":{"cast":{"b":{}},"steps":[]}}`, "actor"},
		{http.MethodPut, "/api/live-script", `{"script":{"cast":{"b":{"actor":"browser"}},"steps":[1]}}`, "第 1 步"},
		{http.MethodPut, "/api/live-script", `not json`, "JSON"},
		{http.MethodPost, "/api/live-script/steps?skip_check=true", `{"step":{"x":1},"at":9}`, "at"},
		{http.MethodPatch, "/api/live-script/steps/9", `{"set":{"x":1}}`, "第 9 步"},
		{http.MethodPatch, "/api/live-script/steps/1", `{"set":{"show":null}}`, "刪光"},
		{http.MethodDelete, "/api/live-script/steps/0", "", "第 0 步"},
	} {
		rec := do(c.method, c.path, c.body)
		if rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), c.want) {
			t.Errorf("%s %s %s: %d %s, want 400 含 %q", c.method, c.path, c.body, rec.Code, rec.Body, c.want)
		}
	}
	if s := liveSnap(t, do(http.MethodGet, "/api/live-script", "")); s.Version != 5 {
		t.Errorf("錯誤的修改不能改到版本: %d", s.Version)
	}

	// 頁面回報載入結果:只收目前的版本,讀腳本時一起回傳
	if rec := do(http.MethodPost, "/api/live-script/report", `{"version":4,"error":"舊的"}`); rec.Code != http.StatusConflict {
		t.Errorf("舊版的回報: %d", rec.Code)
	}
	// 長度可能有小數(舞台算出來的毫秒)
	if rec := do(http.MethodPost, "/api/live-script/report", `{"version":5,"duration":7912.5}`); rec.Code != http.StatusNoContent {
		t.Fatalf("回報長度: %d %s", rec.Code, rec.Body)
	}
	if rec := do(http.MethodPost, "/api/live-script/report", `{"version":5,"error":"第 2 步:演員表裡沒有「x」"}`); rec.Code != http.StatusNoContent {
		t.Fatalf("回報: %d %s", rec.Code, rec.Body)
	}
	if s := liveSnap(t, do(http.MethodGet, "/api/live-script", "")); s.Report == nil || s.Report.Version != 5 || !strings.Contains(s.Report.Error, "演員表") {
		t.Errorf("讀腳本要帶回報: %+v", s.Report)
	}
}

// SSE:連上先收到目前版本,之後每次修改都收到新版本
func TestLiveScriptEvents(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	srv := httptest.NewServer(env.h)
	defer srv.Close()

	req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/live-script/events?project="+liveTestProject(env.h, boss, nil), nil)
	req.AddCookie(boss)
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK || !strings.HasPrefix(res.Header.Get("Content-Type"), "text/event-stream") {
		t.Fatalf("events: %d %s", res.StatusCode, res.Header.Get("Content-Type"))
	}
	lines := make(chan string, 16)
	go func() {
		sc := bufio.NewScanner(res.Body)
		sc.Buffer(make([]byte, 1<<20), 1<<20)
		for sc.Scan() {
			if d, ok := strings.CutPrefix(sc.Text(), "data: "); ok {
				lines <- d
			}
		}
		close(lines)
	}()
	next := func() liveSnapshot {
		t.Helper()
		select {
		case d := <-lines:
			var s liveSnapshot
			if err := json.Unmarshal([]byte(d), &s); err != nil {
				t.Fatalf("推播內容: %s", d)
			}
			return s
		case <-time.After(3 * time.Second):
			t.Fatal("等不到推播")
		}
		return liveSnapshot{}
	}
	if s := next(); s.Version != 0 {
		t.Errorf("連上先收到目前版本: %+v", s)
	}
	if rec := call(env.h, http.MethodPost, "/api/live-script/steps?skip_check=true", `{"step":{"show":"browser"}}`, boss); rec.Code != http.StatusOK {
		t.Fatalf("加一步: %d", rec.Code)
	}
	if s := next(); s.Version != 1 || len(stepsOf(s)) != 1 {
		t.Errorf("修改後推新版本: %+v", s)
	}
}

// 時間表:超量截斷、文字截短、型別錯誤回 400;過期的回報標記 stale
func TestLiveTimelineReport(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	openPage(t, env, boss)
	do := func(method, path, body string) *httptest.ResponseRecorder {
		return call(env.h, method, path, body, boss)
	}
	getTL := func() liveTimelineResp {
		rec := do(http.MethodGet, "/api/live-script/timeline", "")
		var r liveTimelineResp
		if rec.Code != http.StatusOK || json.Unmarshal(rec.Body.Bytes(), &r) != nil {
			t.Fatalf("timeline: %d %s", rec.Code, rec.Body)
		}
		return r
	}
	if r := getTL(); !r.Stale || r.ReportVersion != -1 {
		t.Errorf("沒回報過要是 stale: %+v", r)
	}

	long := strings.Repeat("字", 300)
	var blocks, narrs, chaps []string
	for i := 0; i < liveTimelineMaxBlocks+5; i++ {
		blocks = append(blocks, `{"index":1,"kind":"show","actor":"b","start":0,"dur":100,"label":"`+long+`"}`)
	}
	for i := 0; i < liveTimelineMaxTexts+5; i++ {
		narrs = append(narrs, `{"start":1,"text":"`+long+`"}`)
		chaps = append(chaps, `{"at":1,"label":"`+long+`"}`)
	}
	body := `{"version":0,"duration":1000,"timeline":{"blocks":[` + strings.Join(blocks, ",") + `],"narrations":[` + strings.Join(narrs, ",") + `],"chapters":[` + strings.Join(chaps, ",") + `]}}`
	if rec := do(http.MethodPost, "/api/live-script/report", body); rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"truncated":true`) {
		t.Fatalf("回報時間表(有截斷要回 truncated): %d %s", rec.Code, rec.Body)
	}
	r := getTL()
	if r.Stale || r.Timeline == nil || !r.Truncated {
		t.Fatalf("應該不是 stale、且標記 truncated: %+v", r)
	}
	// 時間表不放進腳本快照(GET 與推播),只由 /timeline 回傳
	if rec := do(http.MethodGet, "/api/live-script", ""); strings.Contains(rec.Body.String(), "timeline") || strings.Contains(rec.Body.String(), "blocks") {
		t.Errorf("GET /api/live-script 不能帶時間表: %.200s", rec.Body)
	}
	if len(r.Timeline.Blocks) != liveTimelineMaxBlocks || len(r.Timeline.Narrations) != liveTimelineMaxTexts || len(r.Timeline.Chapters) != liveTimelineMaxTexts {
		t.Errorf("要截斷: %d %d %d", len(r.Timeline.Blocks), len(r.Timeline.Narrations), len(r.Timeline.Chapters))
	}
	if n := len([]rune(r.Timeline.Blocks[0].Label)); n != liveTimelineMaxRunes {
		t.Errorf("文字要截成 %d 字: %d", liveTimelineMaxRunes, n)
	}
	// 型別錯誤
	if rec := do(http.MethodPost, "/api/live-script/report", `{"version":0,"timeline":{"blocks":[{"index":"x"}]}}`); rec.Code != http.StatusBadRequest {
		t.Errorf("型別錯誤: %d", rec.Code)
	}
	// 腳本改版後,舊的回報變 stale
	do(http.MethodPost, "/api/live-script/steps?skip_check=true", `{"step":{"show":"b"}}`)
	if r := getTL(); !r.Stale || r.Version != 1 || r.ReportVersion != 0 {
		t.Errorf("改版後要 stale: %+v", r)
	}
	// 沒有 timeline 的回報(舊頁面)也是 stale
	if rec := do(http.MethodPost, "/api/live-script/report", `{"version":1,"duration":5}`); rec.Code != http.StatusNoContent {
		t.Errorf("沒截斷的回報回 204: %d %s", rec.Code, rec.Body)
	}
	if r := getTL(); !r.Stale || r.Duration != 5 || r.Failed {
		t.Errorf("沒有 timeline 要 stale: %+v", r)
	}
	// 這一版載入失敗:stale 但呼叫端立刻看得到錯誤(ReportVersion >= Version 且 Error 有值)
	do(http.MethodPost, "/api/live-script/report", `{"version":1,"error":"第 1 步:演員表裡沒有「b」","timeline":{"blocks":[],"narrations":[],"chapters":[]}}`)
	if r := getTL(); !r.Stale || !r.Failed || r.ReportVersion < r.Version || !strings.Contains(r.Error, "演員表") || r.Timeline != nil {
		t.Errorf("載入失敗要 stale+failed 並帶錯誤: %+v", r)
	}
	// 改版後舊版的錯誤不算這一版失敗
	do(http.MethodPost, "/api/live-script/steps?skip_check=true", `{"step":{"show":"b"}}`)
	if r := getTL(); !r.Stale || r.Failed || r.ReportVersion >= r.Version {
		t.Errorf("舊版的錯誤不算 failed: %+v", r)
	}
}

func TestLiveControl(t *testing.T) {
	// 驗證
	f := func(v float64) *float64 { return &v }
	i := func(v int) *int { return &v }
	for _, c := range []struct {
		op   string
		at   *float64
		step *int
		n    int
		ok   bool
	}{
		{"play", nil, nil, 0, true},
		{"pause", nil, nil, 0, true},
		{"seek", f(1500), nil, 0, true},
		{"seek", nil, nil, 0, false},
		{"seek", f(-1), nil, 0, false},
		{"seek", f(liveControlMaxMs + 1), nil, 0, false},
		{"select", nil, i(0), 3, true},
		{"select", nil, i(2), 3, true},
		{"select", nil, i(3), 3, false},
		{"select", nil, i(-1), 3, false},
		{"select", nil, nil, 3, false},
		{"rm -rf", nil, nil, 3, false},
		{"", nil, nil, 3, false},
	} {
		if err := checkLiveControl(c.op, c.at, c.step, c.n); (err == nil) != c.ok {
			t.Errorf("checkLiveControl(%q,%v,%v,%d) = %v, ok=%v", c.op, c.at, c.step, c.n, err, c.ok)
		}
	}

	// 推播:訂閱者收到 control,版本不變;無效指令不推
	l := newLiveScripts()
	id := mustDoc(t, l, "u")
	sub, _, _, cancel, _ := l.subscribe("u", id)
	defer cancel()
	if _, err := l.update("u", id, func(s map[string]any) (map[string]any, error) {
		s["steps"] = []any{map[string]any{"show": "browser"}}
		return s, nil
	}); err != nil {
		t.Fatal(err)
	}
	<-sub.scripts
	if err := l.control("u", id, "seek", f(2000), nil); err != nil {
		t.Fatal(err)
	}
	snap := <-sub.events
	if snap.Control == nil || snap.Control.Op != "seek" || *snap.Control.At != 2000 || snap.Control.ID == "" || snap.Version != 1 || snap.Capture != nil {
		t.Errorf("control 推播: %+v", snap)
	}
	if err := l.control("u", id, "select", nil, i(5)); err == nil {
		t.Error("超出步數要拒絕")
	}
	select {
	case s := <-sub.events:
		t.Errorf("無效指令不該推播: %+v", s)
	case s := <-sub.scripts:
		t.Errorf("無效指令不該推播: %+v", s)
	default:
	}
	if got, _ := l.get("u", id); got.Control != nil {
		t.Error("control 不能留在文件快照裡")
	}
}

func TestLiveControlAndScopeHTTP(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	amy := registerCookie(t, env.h, "amy@example.com")
	if rec := call(env.h, http.MethodPost, "/api/live-script/control", `{"op":"play"}`, amy); rec.Code == http.StatusForbidden {
		t.Errorf("一般會員能用: %d", rec.Code)
	}
	if rec := call(env.h, http.MethodPost, "/api/live-script/control", `{"op":"play"}`, boss); rec.Code != http.StatusConflict {
		t.Errorf("沒開頁面: %d", rec.Code)
	}
	openPage(t, env, boss)
	for _, c := range []struct {
		body string
		code int
	}{
		{`{"op":"play"}`, http.StatusNoContent},
		{`{"op":"seek","at":100}`, http.StatusNoContent},
		{`{"op":"seek"}`, http.StatusBadRequest},
		{`{"op":"explode"}`, http.StatusBadRequest},
		{`{"op":"select","step":0}`, http.StatusBadRequest}, // 空腳本沒有步驟
	} {
		if rec := call(env.h, http.MethodPost, "/api/live-script/control", c.body, boss); rec.Code != c.code {
			t.Errorf("control %s: %d %s, want %d", c.body, rec.Code, rec.Body, c.code)
		}
	}
	// 訊息用 1 起算,空腳本說清楚
	if rec := call(env.h, http.MethodPost, "/api/live-script/control", `{"op":"select","step":0}`, boss); !strings.Contains(rec.Body.String(), "還沒有任何步驟") || strings.Contains(rec.Body.String(), "-1") {
		t.Errorf("空腳本 select 訊息: %s", rec.Body)
	}
	if err := checkLiveControl("select", nil, func(v int) *int { return &v }(3), 3); err == nil || !strings.Contains(err.Error(), "第 4 步") || !strings.Contains(err.Error(), "第 1 到第 3 步") {
		t.Errorf("select 超出的訊息要 1 起算: %v", err)
	}
	// scope 白名單(格式不對在送去頁面前就擋掉)
	for _, sc := range []string{`"a b"`, `"actor:"`, `"actor:x y"`, `"all"`, `"stage;"`} {
		if rec := call(env.h, http.MethodPost, "/api/live-script/capture", `{"scope":`+sc+`}`, boss); rec.Code != http.StatusBadRequest {
			t.Errorf("scope %s: %d %s", sc, rec.Code, rec.Body)
		}
	}
	for _, sc := range []string{"svg", "stage", "actor:b", "actor:my_actor-1"} {
		if !liveScope.MatchString(sc) {
			t.Errorf("scope %q 應該合法", sc)
		}
	}
}

func TestLiveMoveDuplicateStep(t *testing.T) {
	steps := func() []any { return []any{"a", "b", "c", "d"} }
	str := func(s []any) string {
		out := ""
		for _, v := range s {
			out += v.(string)
		}
		return out
	}
	for _, c := range []struct {
		from, to int
		want     string
		ok       bool
	}{
		{1, 3, "bcad", true},
		{4, 1, "dabc", true},
		{2, 2, "abcd", true},
		{3, 4, "abdc", true},
		{0, 1, "", false},
		{5, 1, "", false},
		{1, 5, "", false},
		{1, 0, "", false},
	} {
		in := steps()
		out, err := moveStep(in, c.from, c.to)
		if (err == nil) != c.ok || (c.ok && str(out) != c.want) {
			t.Errorf("moveStep(%d,%d) = %v %v, want %q ok=%v", c.from, c.to, out, err, c.want, c.ok)
		}
		if str(in) != "abcd" {
			t.Errorf("不能改到輸入: %v", in)
		}
	}

	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	openPage(t, env, boss)
	do := func(method, path, body string) *httptest.ResponseRecorder {
		return call(env.h, method, path, body, boss)
	}
	do(http.MethodPut, "/api/live-script?skip_check=true", `{"script":{"cast":{"b":{"actor":"browser"}},"steps":[{"card":"A"},{"card":"B"},{"card":"C"}]}}`)
	cards := func(s liveSnapshot) string {
		out := ""
		for _, st := range stepsOf(s) {
			out += st.(map[string]any)["card"].(string)
		}
		return out
	}
	if s := liveSnap(t, do(http.MethodPost, "/api/live-script/steps/3/move", `{"to":1}`)); cards(s) != "CAB" {
		t.Errorf("move: %s", cards(s))
	}
	if rec := do(http.MethodPost, "/api/live-script/steps/1/move", `{"to":9}`); rec.Code != http.StatusBadRequest {
		t.Errorf("move 超出: %d", rec.Code)
	}
	s := liveSnap(t, do(http.MethodPost, "/api/live-script/steps/2/duplicate", ""))
	if cards(s) != "CAAB" {
		t.Errorf("duplicate: %s", cards(s))
	}
	// 副本是獨立的:改第 2 步不影響第 3 步
	s = liveSnap(t, do(http.MethodPatch, "/api/live-script/steps/2", `{"set":{"ms":900}}`))
	if _, ok := stepsOf(s)[2].(map[string]any)["ms"]; ok {
		t.Error("副本要獨立")
	}
	if rec := do(http.MethodPost, "/api/live-script/steps/9/duplicate", ""); rec.Code != http.StatusBadRequest {
		t.Errorf("duplicate 超出: %d", rec.Code)
	}
}

// 複製互動點:頂層 id 加 -copy(撞名再加數字),用新 id 定位得到副本的場景,改副本不影響原本
func TestLiveDuplicateCheckpoint(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	openPage(t, env, boss)
	do := func(method, path, body string) *httptest.ResponseRecorder {
		return call(env.h, method, path, body, boss)
	}
	liveSnap(t, do(http.MethodPut, "/api/live-script?skip_check=true", sceneScript))
	s := liveSnap(t, do(http.MethodPost, "/api/live-script/steps/2/duplicate", ""))
	ids := func(s liveSnapshot) string {
		var out []string
		for _, st := range stepsOf(s) {
			id, _ := st.(map[string]any)["id"].(string)
			out = append(out, id)
		}
		return strings.Join(out, ",")
	}
	if got := ids(s); got != ",cp1,cp1-copy,cp2," {
		t.Fatalf("副本的 id: %s", got)
	}
	// 再複製一次原本的:cp1-copy 已經有了,變 cp1-copy2;複製副本也不撞名
	s = liveSnap(t, do(http.MethodPost, "/api/live-script/steps/2/duplicate", ""))
	if got := ids(s); got != ",cp1,cp1-copy2,cp1-copy,cp2," {
		t.Fatalf("第二份副本的 id: %s", got)
	}
	// 沒有 id 的步驟照舊複製
	s = liveSnap(t, do(http.MethodPost, "/api/live-script/steps/1/duplicate", ""))
	if got := ids(s); got != ",,cp1,cp1-copy2,cp1-copy,cp2," {
		t.Fatalf("沒有 id 的副本: %s", got)
	}
	// 用新 id 讀得到副本的場景;改副本不影響原本
	v := viewOf(t, do(http.MethodGet, "/api/live-script/scenes/cp1-copy/sc2", ""))
	if v["checkpoint"] != "cp1-copy" || demoIDs(v["demo"]) != "d3,d4" {
		t.Errorf("副本的場景: %v", v)
	}
	viewOf(t, do(http.MethodPut, "/api/live-script/scenes/cp1-copy/sc1", `{"scene":{"title":"副本"}}`))
	if v := viewOf(t, do(http.MethodGet, "/api/live-script/scenes/cp1/sc1", "")); v["scene"].(map[string]any)["title"] != "一" {
		t.Errorf("改副本不能動到原本: %v", v["scene"])
	}
	if v := viewOf(t, do(http.MethodGet, "/api/live-script/scenes/cp1-copy/sc1", "")); v["scene"].(map[string]any)["title"] != "副本" {
		t.Errorf("副本要改到: %v", v["scene"])
	}
}

// 通道:腳本只留最新一版(不會丟掉最新的);控制/截圖有自己的佇列,滿了回 503,不默默丟掉
func TestLiveChannels(t *testing.T) {
	l := newLiveScripts()
	id := mustDoc(t, l, "u")
	sub, _, _, cancel, _ := l.subscribe("u", id)
	defer cancel()
	for i := 0; i < 3; i++ {
		if _, err := l.update("u", id, func(s map[string]any) (map[string]any, error) {
			s["steps"] = append(s["steps"].([]any), map[string]any{"wait": 1})
			return s, nil
		}); err != nil {
			t.Fatal(err)
		}
	}
	if snap := <-sub.scripts; snap.Version != 3 || len(stepsOf(snap)) != 3 {
		t.Errorf("頁面來不及收時要拿到最新的第 3 版: %d", snap.Version)
	}
	select {
	case s := <-sub.scripts:
		t.Errorf("中間版本要丟掉: %d", s.Version)
	default:
	}
	// 控制佇列:排得下的都成功,滿了回 503
	for i := 0; i < liveEventQueue; i++ {
		if err := l.control("u", id, "play", nil, nil); err != nil {
			t.Fatalf("第 %d 個控制: %v", i+1, err)
		}
	}
	err := l.control("u", id, "pause", nil, nil)
	if err == nil || liveStatus(err) != http.StatusServiceUnavailable {
		t.Fatalf("佇列滿了要回 503: %v", err)
	}
	// 截圖也走同一個佇列:滿了立刻 503,不會等到逾時,也不留下等待中的請求
	if _, err := l.capture("u", id, nil, ""); err == nil || liveStatus(err) != http.StatusServiceUnavailable {
		t.Fatalf("截圖佇列滿了要回 503: %v", err)
	}
	unlock := l.lockUser("u")
	d, _ := l.docOf("u", id)
	n := len(d.captures)
	unlock()
	if n != 0 {
		t.Errorf("失敗的截圖請求要清掉: %d", n)
	}
	// 控制不改版本、不帶素材全文;腳本更新仍然照常送到(不受控制佇列影響)
	if ev := <-sub.events; ev.Control == nil || ev.Version != 3 || ev.Assets != nil {
		t.Errorf("控制事件: %+v", ev)
	}
	if _, err := l.update("u", id, func(s map[string]any) (map[string]any, error) { return s, nil }); err != nil {
		t.Fatal(err)
	}
	if snap := <-sub.scripts; snap.Version != 4 || snap.Assets == nil {
		t.Errorf("佇列滿時腳本更新照常送,且帶素材: %+v", snap)
	}
}

// sseData 連上 SSE,回傳每一筆 data 的通道。
func sseData(t *testing.T, env adminEnv, who *http.Cookie) <-chan string {
	t.Helper()
	srv := httptest.NewServer(env.h)
	req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/live-script/events?project="+liveTestProject(env.h, who, nil), nil)
	req.AddCookie(who)
	res, err := http.DefaultClient.Do(req)
	if err != nil || res.StatusCode != http.StatusOK {
		t.Fatalf("開頁面: %v", err)
	}
	lines := make(chan string, 64)
	go func() {
		sc := bufio.NewScanner(res.Body)
		sc.Buffer(make([]byte, 1<<20), 1<<20)
		for sc.Scan() {
			if d, ok := strings.CutPrefix(sc.Text(), "data: "); ok {
				lines <- d
			}
		}
		close(lines)
	}()
	t.Cleanup(func() { res.Body.Close(); srv.Close() })
	<-lines // 第一筆是目前版本:收到代表訂閱好了
	return lines
}

// 截圖往返:MCP 要圖 → 頁面收到 capture 事件 → 頁面交回 → MCP 拿到;頁面回報錯誤 502、逾時 504、空的交付 400
func TestLiveCaptureRoundTrip(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	lines := sseData(t, env, boss)
	nextCapture := func() string {
		t.Helper()
		for {
			select {
			case d := <-lines:
				var s liveSnapshot
				if json.Unmarshal([]byte(d), &s) != nil {
					t.Fatalf("推播內容: %s", d)
				}
				if s.Capture != nil {
					if s.Script == nil {
						t.Errorf("capture 事件仍要帶 script(前端 parseSnapshot 要): %s", d)
					}
					return s.Capture.ID
				}
			case <-time.After(3 * time.Second):
				t.Fatal("等不到截圖請求")
			}
		}
	}
	type result struct {
		code int
		body string
	}
	ask := func(body string) <-chan result {
		out := make(chan result, 1)
		go func() {
			rec := call(env.h, http.MethodPost, "/api/live-script/capture", body, boss)
			out <- result{rec.Code, rec.Body.String()}
		}()
		return out
	}

	// 成功
	done := ask(`{"at":1200,"scope":"stage"}`)
	id := nextCapture()
	if rec := call(env.h, http.MethodPost, "/api/live-script/capture/"+id, `{}`, boss); rec.Code != http.StatusBadRequest {
		t.Errorf("image 與 error 都空要拒絕: %d %s", rec.Code, rec.Body)
	}
	if rec := call(env.h, http.MethodPost, "/api/live-script/capture/"+id, `{"image":"iVBOR","width":10,"height":20,"at":1200,"duration":5000}`, boss); rec.Code != http.StatusNoContent {
		t.Fatalf("交回截圖: %d %s", rec.Code, rec.Body)
	}
	if r := <-done; r.code != http.StatusOK || !strings.Contains(r.body, `"image":"iVBOR"`) || !strings.Contains(r.body, `"width":10`) {
		t.Errorf("MCP 拿到截圖: %d %s", r.code, r.body)
	}
	if rec := call(env.h, http.MethodPost, "/api/live-script/capture/"+id, `{"image":"x"}`, boss); rec.Code != http.StatusGone {
		t.Errorf("已結束的請求: %d", rec.Code)
	}

	// 頁面回報截不到:502
	done = ask(`{}`)
	id = nextCapture()
	call(env.h, http.MethodPost, "/api/live-script/capture/"+id, `{"error":"舊頁面不支援 stage"}`, boss)
	if r := <-done; r.code != http.StatusBadGateway || !strings.Contains(r.body, "capture_failed") || !strings.Contains(r.body, "舊頁面不支援") {
		t.Errorf("頁面回報錯誤要 502: %d %s", r.code, r.body)
	}

	// 逾時:504
	old := liveCaptureTimeout
	liveCaptureTimeout = 50 * time.Millisecond
	defer func() { liveCaptureTimeout = old }()
	done = ask(`{}`)
	nextCapture()
	if r := <-done; r.code != http.StatusGatewayTimeout || !strings.Contains(r.body, "capture_timeout") {
		t.Errorf("逾時要 504: %d %s", r.code, r.body)
	}
}

// 素材端點:PUT 新增/取代、DELETE 刪除;修改的回應只帶名稱,GET 帶全文
func TestLiveAssets(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	amy := registerCookie(t, env.h, "amy@example.com")
	if rec := call(env.h, http.MethodPut, "/api/live-script/assets/my-page", `{"html":"<p>x</p>"}`, amy); rec.Code != http.StatusForbidden || !strings.Contains(rec.Body.String(), "html_admin_only") {
		t.Errorf("一般會員不能建立 html 素材: %d %s", rec.Code, rec.Body)
	}
	if rec := call(env.h, http.MethodPut, "/api/live-script/assets/my-page", `{"html":"<p>x</p>"}`, nil); rec.Code != http.StatusUnauthorized {
		t.Errorf("沒開頁面: %d", rec.Code)
	}
	openPage(t, env, boss)
	do := func(method, path, body string) *httptest.ResponseRecorder {
		return call(env.h, method, path, body, boss)
	}
	rec := do(http.MethodPut, "/api/live-script/assets/my-page", `{"title":"T","html":"<p>x</p>","css":"p{}","js":""}`)
	s := liveSnap(t, rec)
	if s.Version != 1 || strings.Join(s.AssetNames, ",") != "my-page" || s.Assets != nil || strings.Contains(rec.Body.String(), "<p>x</p>") {
		t.Errorf("PUT 的回應只帶名稱: %s", rec.Body)
	}
	do(http.MethodPut, "/api/live-script/assets/another", `{"html":"<b>y</b>"}`)
	g := liveSnap(t, do(http.MethodGet, "/api/live-script", ""))
	if g.Assets == nil || (*g.Assets)["my-page"].HTML != "<p>x</p>" || (*g.Assets)["my-page"].Title != "T" || strings.Join(g.AssetNames, ",") != "another,my-page" {
		t.Errorf("GET 帶素材全文: %+v %v", g.Assets, g.AssetNames)
	}
	// 取代
	do(http.MethodPut, "/api/live-script/assets/my-page", `{"html":"<p>z</p>"}`)
	if g := liveSnap(t, do(http.MethodGet, "/api/live-script", "")); (*g.Assets)["my-page"].HTML != "<p>z</p>" {
		t.Errorf("取代: %+v", g.Assets)
	}
	for _, c := range []struct{ path, body, want string }{
		{"/api/live-script/assets/Bad_Name", `{"html":"x"}`, "名稱"},
		{"/api/live-script/assets/ok", `{"css":"p{}"}`, "html"},
		{"/api/live-script/assets/big", `{"html":"` + strings.Repeat("x", liveAssetMaxBytes+1) + `"}`, "太大"},
	} {
		if rec := do(http.MethodPut, c.path, c.body); rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), c.want) {
			t.Errorf("PUT %s: %d %.200s, want 400 含 %q", c.path, rec.Code, rec.Body, c.want)
		}
	}
	s = liveSnap(t, do(http.MethodDelete, "/api/live-script/assets/my-page", ""))
	if strings.Join(s.AssetNames, ",") != "another" {
		t.Errorf("DELETE 後的名稱: %v", s.AssetNames)
	}
	if g := liveSnap(t, do(http.MethodGet, "/api/live-script", "")); g.Assets == nil || len(*g.Assets) != 1 {
		t.Errorf("DELETE 後 GET: %+v", g.Assets)
	}
	if rec := do(http.MethodDelete, "/api/live-script/assets/Bad_Name", ""); rec.Code != http.StatusBadRequest {
		t.Errorf("DELETE 名稱不對: %d", rec.Code)
	}
}
