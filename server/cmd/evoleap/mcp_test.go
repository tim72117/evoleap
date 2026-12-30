package main

import (
	"bufio"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/tim72117/evoleap/internal/livetools"
)

// 假的 API:記下收到的請求,回固定的腳本;report 在第二次讀取時才出現(模擬頁面晚一點回報)
func fakeLiveAPI(t *testing.T) (*httptest.Server, *[]string) {
	t.Helper()
	var got []string
	reads := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer evc_test" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		b, _ := io.ReadAll(r.Body)
		got = append(got, r.Method+" "+r.URL.Path+" "+string(b))
		w.Header().Set("Content-Type", "application/json")
		switch {
		case r.Method == http.MethodPatch && strings.HasSuffix(r.URL.Path, "/9"):
			w.WriteHeader(http.StatusBadRequest)
			w.Write([]byte(`{"error":"invalid_script","message":"沒有第 9 步(目前共 1 步,從 1 算起)"}`))
		case r.Method == http.MethodGet:
			reads++
			report := `null`
			if reads >= 2 {
				report = `{"version":3,"error":"第 1 步:演員表裡沒有「x」","at":"2026-01-01T00:00:00Z"}`
			}
			w.Write([]byte(`{"version":3,"script":{"cast":{},"steps":[]},"report":` + report + `}`))
		default:
			w.Write([]byte(`{"version":3,"script":{"cast":{},"steps":[{}]},"report":null}`))
		}
	}))
	t.Cleanup(srv.Close)
	return srv, &got
}

// 送一串 JSON-RPC 進 MCP,回傳每則回應(依 id)
func runLines(t *testing.T, c *client, lines ...string) map[string]map[string]any {
	t.Helper()
	var out strings.Builder
	if err := runMCP(c, strings.NewReader(strings.Join(lines, "\n")+"\n"), &out); err != nil {
		t.Fatal(err)
	}
	res := map[string]map[string]any{}
	sc := bufio.NewScanner(strings.NewReader(out.String()))
	// tools/list 的回應已超過 Scanner 預設的 64KB 一行上限(工具說明很長),放寬到 1MB
	sc.Buffer(make([]byte, 0, 64*1024), 1<<20)
	for sc.Scan() {
		var m map[string]any
		if err := json.Unmarshal(sc.Bytes(), &m); err != nil {
			t.Fatalf("stdout 只能有 JSON-RPC: %q", sc.Text())
		}
		id, _ := json.Marshal(m["id"])
		res[string(id)] = m
	}
	return res
}

func textOf(t *testing.T, r map[string]any) (string, bool) {
	t.Helper()
	result, _ := r["result"].(map[string]any)
	content, _ := result["content"].([]any)
	if len(content) != 1 {
		t.Fatalf("工具回應沒有內容: %v", r)
	}
	isErr, _ := result["isError"].(bool)
	return content[0].(map[string]any)["text"].(string), isErr
}

func TestMCPProtocol(t *testing.T) {
	srv, got := fakeLiveAPI(t)
	c := &client{api: srv.URL, token: "evc_test", http: &http.Client{Timeout: 5 * time.Second}}
	res := runLines(t, c,
		`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"test"}}}`,
		`{"jsonrpc":"2.0","method":"notifications/initialized"}`,
		`{"jsonrpc":"2.0","id":2,"method":"tools/list"}`,
		`{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"live_set_script","arguments":{"project":"p1","script":{"cast":{"b":{"actor":"browser"}},"steps":[]}}}}`,
		`{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"live_add_step","arguments":{"project":"p1","step":{"show":"b"},"at":0}}}`,
		`{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"live_update_step","arguments":{"project":"p1","n":9,"set":{"ms":100}}}}`,
		`{"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"live_remove_step","arguments":{"project":"p1","project":"p1"}}}`,
		`{"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"nope"}}`,
		`{"jsonrpc":"2.0","id":8,"method":"nope"}`,
		`not json`,
	)
	init := res["1"]["result"].(map[string]any)
	if init["protocolVersion"] != "2025-03-26" || init["serverInfo"].(map[string]any)["name"] != "evoleap" {
		t.Errorf("initialize: %v", init)
	}
	if _, ok := res["null"]; !ok {
		t.Error("JSON 解析失敗要回 parse error")
	}
	tools := res["2"]["result"].(map[string]any)["tools"].([]any)
	var names []string
	for _, x := range tools {
		names = append(names, x.(map[string]any)["name"].(string))
	}
	// 延遲載入:還沒呼叫入口之前只列入口工具(+ git 工具)
	if strings.Join(names, ",") != "live_list_projects,live_create_project,live_rename_project,live_delete_project,live_list_actors,live_load_draft_script,docs,doc_save,"+
		"git_status,git_log,git_create_file,git_edit_file,git_delete_file,git_add,git_unstage,git_restore,git_commit,git_ignore_add,git_ignore_remove,git_branch,git_switch,git_merge,git_reset_playground,"+
		"browser_console,browser_elements,browser_network,browser_eval,browser_styles,browser_fix,browser_reload" {
		t.Errorf("tools: %v", names)
	}
	if text, isErr := textOf(t, res["3"]); isErr || !strings.Contains(text, `"version":3`) {
		t.Errorf("live_set_script: %s", text)
	}
	if text, isErr := textOf(t, res["5"]); !isErr || !strings.Contains(text, "沒有第 9 步") {
		t.Errorf("後端的錯誤訊息要原樣交給 AI(isError): %s", text)
	}
	if text, isErr := textOf(t, res["6"]); !isErr || !strings.Contains(text, "要寫 n") {
		t.Errorf("缺參數: %s", text)
	}
	if res["7"]["error"] == nil || res["8"]["error"].(map[string]any)["code"] != float64(-32601) {
		t.Errorf("不認得的工具與方法要回錯誤: %v %v", res["7"], res["8"])
	}
	want := []string{
		`PUT /api/live-script {"script":{"cast":{"b":{"actor":"browser"}},"steps":[]}}`,
		`POST /api/live-script/steps {"at":0,"step":{"show":"b"}}`,
		`PATCH /api/live-script/steps/9 {"set":{"ms":100}}`,
	}
	if strings.Join(*got, "\n") != strings.Join(want, "\n") {
		t.Errorf("送到後端的請求:\n%s\nwant\n%s", strings.Join(*got, "\n"), strings.Join(want, "\n"))
	}
}

func TestMCPWaitReport(t *testing.T) {
	srv, _ := fakeLiveAPI(t)
	c := &client{api: srv.URL, token: "evc_test", http: &http.Client{Timeout: 5 * time.Second}}
	res := runLines(t, c, `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"live_wait_report","arguments":{"project":"p1","timeout_ms":3000}}}`)
	text, isErr := textOf(t, res["1"])
	if isErr || !strings.Contains(text, `"ok":false`) || !strings.Contains(text, "演員表裡沒有") {
		t.Errorf("等到頁面回報: %s", text)
	}
	// 沒有登入:訊息叫人先 evoleap login
	res = runLines(t, &client{api: srv.URL, http: http.DefaultClient}, `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"live_get_script","arguments":{"project":"p1"}}}`)
	if text, isErr := textOf(t, res["1"]); !isErr || !strings.Contains(text, "evoleap login") {
		t.Errorf("沒登入: %s", text)
	}
}

// Git 練習場的工具:每個工具送出對應的 op,回給 AI 結果加上狀態
func TestMCPGitTools(t *testing.T) {
	var got []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		got = append(got, strings.TrimSpace(r.Method+" "+r.URL.Path+" "+string(b)))
		w.Header().Set("Content-Type", "application/json")
		if strings.Contains(string(b), `"commit"`) {
			w.WriteHeader(http.StatusBadRequest)
			w.Write([]byte(`{"error":"invalid_git_op","message":"commit:暫存區是空的,先用 git_add"}`))
			return
		}
		w.Write([]byte(`{"output":"結果","status":"On branch main"}`))
	}))
	defer srv.Close()
	c := &client{api: srv.URL, token: "evc_test", http: &http.Client{Timeout: 5 * time.Second}}
	var lines []string
	for i, x := range []string{
		`"name":"git_status"`,
		`"name":"git_create_file","arguments":{"path":"a.txt"}`,
		`"name":"git_add","arguments":{"path":"."}`,
		`"name":"git_commit","arguments":{"message":"m"}`,
		`"name":"git_switch","arguments":{"branch":"dev"}`,
		`"name":"git_log"`,
		`"name":"git_reset_playground"`,
		`"name":"git_merge","arguments":{}`,
	} {
		lines = append(lines, fmt.Sprintf(`{"jsonrpc":"2.0","id":%d,"method":"tools/call","params":{%s}}`, i+1, x))
	}
	res := runLines(t, c, lines...)
	for id, want := range map[string]struct {
		text  string
		isErr bool
	}{
		"1": {"On branch main", false},
		"2": {"結果\n\nOn branch main", false},
		"4": {"暫存區是空的", true},
		"6": {"結果", false},
		"8": {"要寫 branch", true},
	} {
		if text, isErr := textOf(t, res[id]); isErr != want.isErr || !strings.Contains(text, want.text) {
			t.Errorf("第 %s 則: %q isError=%v", id, text, isErr)
		}
	}
	want := []string{
		`GET /api/git-sandbox`,
		`POST /api/git-sandbox/ops {"op":"create","path":"a.txt"}`,
		`POST /api/git-sandbox/ops {"op":"add","path":"."}`,
		`POST /api/git-sandbox/ops {"message":"m","op":"commit"}`,
		`POST /api/git-sandbox/ops {"branch":"dev","op":"switch"}`,
		`POST /api/git-sandbox/ops {"op":"log"}`,
		`POST /api/git-sandbox/ops {"op":"reset"}`,
	}
	if strings.Join(got, "\n") != strings.Join(want, "\n") {
		t.Errorf("送到後端的請求:\n%s", strings.Join(got, "\n"))
	}
}

// 瀏覽器練習場的工具:送出對應的 op,回給 AI 的就是後端給的 output(不再加狀態)
func TestMCPBrowserTools(t *testing.T) {
	var got []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		got = append(got, strings.TrimSpace(r.Method+" "+r.URL.Path+" "+string(b)))
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{"output":"Console(1 則)","status":"不該出現"}`))
	}))
	defer srv.Close()
	c := &client{api: srv.URL, token: "evc_test", http: &http.Client{Timeout: 5 * time.Second}}
	var lines []string
	for i, x := range []string{
		`"name":"browser_console"`,
		`"name":"browser_eval","arguments":{"expression":"document.querySelector('#cartBtn')"}`,
		`"name":"browser_eval","arguments":{}`,
		`"name":"browser_fix"`,
	} {
		lines = append(lines, fmt.Sprintf(`{"jsonrpc":"2.0","id":%d,"method":"tools/call","params":{%s}}`, i+1, x))
	}
	res := runLines(t, c, lines...)
	if text, isErr := textOf(t, res["1"]); isErr || text != "Console(1 則)" {
		t.Errorf("browser_console: %q", text)
	}
	if text, isErr := textOf(t, res["3"]); !isErr || !strings.Contains(text, "要寫 expression") {
		t.Errorf("缺參數: %q", text)
	}
	want := []string{
		`POST /api/git-sandbox/ops {"op":"console"}`,
		`POST /api/git-sandbox/ops {"expression":"document.querySelector('#cartBtn')","op":"eval"}`,
		`POST /api/git-sandbox/ops {"op":"fix"}`,
	}
	if strings.Join(got, "\n") != strings.Join(want, "\n") {
		t.Errorf("送到後端的請求:\n%s", strings.Join(got, "\n"))
	}
}

// 場景局部讀寫的工具:每個工具送出對應的 HTTP 請求(互動點與場景 id 要做路徑跳脫)
func TestMCPSceneTools(t *testing.T) {
	var got []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		got = append(got, strings.TrimSpace(r.Method+" "+r.URL.EscapedPath()+" "+string(b)))
		w.Header().Set("Content-Type", "application/json")
		if strings.HasSuffix(r.URL.Path, "/nope") {
			w.WriteHeader(http.StatusBadRequest)
			w.Write([]byte(`{"error":"invalid_script","message":"這個互動點沒有場景「nope」"}`))
			return
		}
		w.Write([]byte(`{"version":4,"scene":{"id":"sc1"},"demo":[],"hash":"abc"}`))
	}))
	defer srv.Close()
	c := &client{api: srv.URL, token: "evc_test", http: &http.Client{Timeout: 5 * time.Second}}
	var lines []string
	for i, x := range []string{
		`"name":"live_list_scenes","arguments":{"project":"p1"}`,
		`"name":"live_get_scene","arguments":{"project":"p1","checkpoint":"cp1","scene":"sc1"}`,
		`"name":"live_get_scene","arguments":{"project":"p1","checkpoint":"2","scene":"a b"}`,
		`"name":"live_get_scene","arguments":{"project":"p1","checkpoint":"cp1"}`,
		`"name":"live_set_scene","arguments":{"project":"p1","checkpoint":"cp1","scene":"sc1","set":{"title":"x","old":null},"demo":[{"id":"d1"}],"hash":"abc"}`,
		`"name":"live_set_scene","arguments":{"project":"p1","checkpoint":"cp1","scene":"nope","set":{"title":"x"}}`,
		`"name":"live_add_scene","arguments":{"project":"p1","checkpoint":"cp1","id":"sc9","title":"九","interact":true,"after":"sc1"}`,
		`"name":"live_add_scene","arguments":{"project":"p1","id":"sc9"}`,
		`"name":"live_get_scene","arguments":{"project":"p1","scene":"top 1"}`,
		`"name":"live_set_scene","arguments":{"project":"p1","scene":"top1","set":{"title":"x"},"hash":"abc"}`,
		`"name":"live_add_scene","arguments":{"project":"p1","id":"t9","from":"d1","to":"d2","title":"頂","after":"t1"}`,
		`"name":"live_add_scene","arguments":{"project":"p1","id":"t8","demo":[{"id":"n1"}]}`,
		`"name":"live_add_scene","arguments":{"project":"p1","id":"t7","demo":[{"id":"n2"}],"checkpoint":"cp2"}`,
		`"name":"live_add_scene","arguments":{"project":"p1","id":"t6","storage":"step"}`,
		`"name":"live_add_scene","arguments":{"project":"p1","id":"t5","from":"d1"}`,
	} {
		lines = append(lines, fmt.Sprintf(`{"jsonrpc":"2.0","id":%d,"method":"tools/call","params":{%s}}`, i+1, x))
	}
	res := runLines(t, c, lines...)
	for id, want := range map[string]struct {
		text  string
		isErr bool
	}{
		"1":  {`"version":4`, false},
		"4":  {"要寫 scene", true},
		"6":  {"沒有場景", true},
		"7":  {`"hash":"abc"`, false},
		"8":  {"頂層場景要寫 from 和 to", true},
		"9":  {`"hash":"abc"`, false},
		"10": {`"hash":"abc"`, false},
		"13": {`"hash":"abc"`, false},
		"14": {"storage=step", true},
		"15": {"頂層場景要寫 from 和 to", true},
	} {
		if text, isErr := textOf(t, res[id]); isErr != want.isErr || !strings.Contains(text, want.text) {
			t.Errorf("第 %s 則: %q isError=%v", id, text, isErr)
		}
	}
	want := []string{
		`GET /api/live-script/scenes`,
		`GET /api/live-script/scenes/cp1/sc1`,
		`GET /api/live-script/scenes/2/a%20b`,
		`PUT /api/live-script/scenes/cp1/sc1 {"demo":[{"id":"d1"}],"hash":"abc","scene":{"old":null,"title":"x"}}`,
		`PUT /api/live-script/scenes/cp1/nope {"scene":{"title":"x"}}`,
		`POST /api/live-script/scenes {"after":"sc1","checkpoint":"cp1","id":"sc9","interact":true,"title":"九"}`,
		`GET /api/live-script/scenes/by-id/top%201`,
		`PUT /api/live-script/scenes/by-id/top1 {"hash":"abc","scene":{"title":"x"}}`,
		`POST /api/live-script/scenes {"after":"t1","from":"d1","id":"t9","title":"頂","to":"d2"}`,
		`POST /api/live-script/scenes {"demo":[{"id":"n1"}],"id":"t8"}`,
		`POST /api/live-script/scenes {"checkpoint":"cp2","demo":[{"id":"n2"}],"id":"t7"}`,
	}
	if strings.Join(got, "\n") != strings.Join(want, "\n") {
		t.Errorf("送到後端的請求:\n%s", strings.Join(got, "\n"))
	}
}

// 時間表的假伺服器:依序回 responses(用完就一直回最後一個),並記下請求次數
func fakeTimelineAPI(t *testing.T, responses ...string) (*client, *int) {
	t.Helper()
	n := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		i := min(n, len(responses)-1)
		n++
		if strings.HasPrefix(responses[i], "!") { // "!504 訊息" = 非 2xx
			var code int
			var msg string
			fmt.Sscanf(responses[i], "!%d %s", &code, &msg)
			w.WriteHeader(code)
			w.Write([]byte(`{"error":"x","message":"` + msg + `"}`))
			return
		}
		w.Write([]byte(responses[i]))
	}))
	t.Cleanup(srv.Close)
	return &client{api: srv.URL, token: "evc_test", http: &http.Client{Timeout: 5 * time.Second}}, &n
}

func callTool(t *testing.T, c *client, name, args string) (string, bool) {
	t.Helper()
	res := runLines(t, c, `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"`+name+`","arguments":`+args+`}}`)
	return textOf(t, res["1"])
}

func TestMCPTimeline(t *testing.T) {
	ok := `{"version":3,"reportVersion":3,"stale":false,"duration":4000.4,"timeline":{"blocks":[{"index":0,"kind":"show","actor":"b","start":0,"dur":1500.6,"label":"出場"}],"narrations":[{"start":10,"text":"哈囉"}],"chapters":[{"at":0,"label":"開場"}]}}`
	c, _ := fakeTimelineAPI(t, ok)
	text, isErr := callTool(t, c, "live_get_timeline", `{"project":"p1"}`)
	if isErr || !strings.Contains(text, `"step":1`) || !strings.Contains(text, `"dur_ms":1501`) || !strings.Contains(text, `"duration_ms":4000`) || !strings.Contains(text, "哈囉") || !strings.Contains(text, "開場") {
		t.Errorf("時間表: %q isError=%v", text, isErr)
	}

	// 頁面已回報這一版載入失敗:立刻回錯誤,不空等
	old := livetools.TimelineWait
	livetools.TimelineWait = 5 * time.Second
	defer func() { livetools.TimelineWait = old }()
	c, n := fakeTimelineAPI(t, `{"version":4,"reportVersion":4,"stale":true,"error":"第 2 步:演員表裡沒有「x」"}`)
	start := time.Now()
	text, isErr = callTool(t, c, "live_get_timeline", `{"project":"p1"}`)
	if !isErr || !strings.Contains(text, "這一版腳本載入失敗") || !strings.Contains(text, "演員表裡沒有") {
		t.Errorf("載入失敗: %q isError=%v", text, isErr)
	}
	if time.Since(start) > 2*time.Second || *n != 1 {
		t.Errorf("載入失敗不該空等:%v,請求 %d 次", time.Since(start), *n)
	}

	// 頁面回報的是舊版(沒有 error):等到逾時才回錯誤,並說明最新回報是哪一版
	livetools.TimelineWait = 700 * time.Millisecond
	c, _ = fakeTimelineAPI(t, `{"version":5,"reportVersion":4,"stale":true,"error":"舊版的錯"}`)
	text, isErr = callTool(t, c, "live_get_timeline", `{"project":"p1"}`)
	if !isErr || !strings.Contains(text, "還沒有第 5 版") || !strings.Contains(text, "第 4 版") {
		t.Errorf("逾時: %q isError=%v", text, isErr)
	}

	// 先過期、之後頁面回報成功:等得到
	c, _ = fakeTimelineAPI(t, `{"version":3,"reportVersion":2,"stale":true}`, ok)
	if text, isErr = callTool(t, c, "live_get_timeline", `{"project":"p1"}`); isErr || !strings.Contains(text, `"step":1`) {
		t.Errorf("等到新版: %q isError=%v", text, isErr)
	}

	// 非 2xx:伺服器訊息原樣交給 AI
	c, _ = fakeTimelineAPI(t, `!502 頁面錯誤`)
	if text, isErr = callTool(t, c, "live_get_timeline", `{"project":"p1"}`); !isErr || !strings.Contains(text, "頁面錯誤") || !strings.Contains(text, "502") {
		t.Errorf("非 2xx: %q isError=%v", text, isErr)
	}
}

func TestFormatTimelineEmpty(t *testing.T) {
	out := livetools.FormatTimeline(livetools.TimelineResp{Version: 2, Error: "壞了"})
	if !strings.Contains(out, `"steps":[]`) || !strings.Contains(out, `"narrations":[]`) || !strings.Contains(out, `"load_error":"壞了"`) {
		t.Errorf("沒有時間表時 steps 等要是空陣列: %s", out)
	}
}

func TestMCPScreenshot(t *testing.T) {
	// 回圖片:附成 image 內容,文字說明不帶 base64
	c, _ := fakeTimelineAPI(t, `{"image":"aGVsbG8=","at":1200,"scope":"stage","truncated":false}`)
	res := runLines(t, c, `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"live_screenshot","arguments":{"project":"p1","at_ms":1200,"scope":"stage"}}}`)
	result := res["1"]["result"].(map[string]any)
	content := result["content"].([]any)
	if len(content) != 2 || result["isError"] == true {
		t.Fatalf("要有文字說明加一張圖: %v", result)
	}
	note := content[0].(map[string]any)["text"].(string)
	img := content[1].(map[string]any)
	if strings.Contains(note, "aGVsbG8") || !strings.Contains(note, `"scope":"stage"`) || img["type"] != "image" || img["data"] != "aGVsbG8=" || img["mimeType"] != "image/png" {
		t.Errorf("image 內容: note=%q img=%v", note, img)
	}

	// 沒有 image 欄位(或欄位不存在):維持純文字、不當成錯誤
	c, _ = fakeTimelineAPI(t, `{"ok":true}`)
	if text, isErr := callTool(t, c, "live_screenshot", `{"project":"p1"}`); isErr || !strings.Contains(text, `"ok":true`) {
		t.Errorf("無圖: %q isError=%v", text, isErr)
	}

	// 逾時 504 / 頁面錯誤 502 / 舊頁面不支援 409:訊息原樣回、isError
	for code, msg := range map[int]string{504: "頁面逾時沒有回應", 502: "頁面截圖失敗", 409: "舊頁面不支援"} {
		c, _ = fakeTimelineAPI(t, fmt.Sprintf(`!%d %s`, code, msg))
		text, isErr := callTool(t, c, "live_screenshot", `{"project":"p1","scope":"actor:b"}`)
		if !isErr || !strings.Contains(text, msg) || !strings.Contains(text, fmt.Sprintf("HTTP %d", code)) {
			t.Errorf("%d: %q isError=%v", code, text, isErr)
		}
	}
	// 非 2xx 且沒有 message:至少有狀態碼
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(504) }))
	defer srv.Close()
	c = &client{api: srv.URL, token: "evc_test", http: &http.Client{Timeout: 5 * time.Second}}
	if text, isErr := callTool(t, c, "live_screenshot", `{"project":"p1"}`); !isErr || !strings.Contains(text, "504") {
		t.Errorf("無訊息: %q isError=%v", text, isErr)
	}
}

func TestMCPAssetName(t *testing.T) {
	var got []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got = append(got, r.Method+" "+r.URL.Path)
		w.Write([]byte(`{"version":1}`))
	}))
	defer srv.Close()
	c := &client{api: srv.URL, token: "evc_test", http: &http.Client{Timeout: 5 * time.Second}}
	for _, call := range [][2]string{
		{"live_set_asset", `{"project":"p1","html":"<p>x</p>"}`},
		{"live_set_asset", `{"project":"p1","name":"  ","html":"<p>x</p>"}`},
		{"live_remove_asset", `{"project":"p1"}`},
		{"live_remove_asset", `{"project":"p1","name":""}`},
	} {
		if text, isErr := callTool(t, c, call[0], call[1]); !isErr || !strings.Contains(text, "要寫 name") {
			t.Errorf("%s %s: %q isError=%v", call[0], call[1], text, isErr)
		}
	}
	if len(got) != 0 {
		t.Errorf("沒給 name 不該打到後端: %v", got)
	}
	if _, isErr := callTool(t, c, "live_set_asset", `{"project":"p1","name":"v1","html":"<p>x</p>"}`); isErr {
		t.Error("有 name 要成功")
	}
	if _, isErr := callTool(t, c, "live_remove_asset", `{"project":"p1","name":"v1"}`); isErr {
		t.Error("有 name 要成功")
	}
	if strings.Join(got, ",") != "PUT /api/live-script/assets/v1,DELETE /api/live-script/assets/v1" {
		t.Errorf("請求: %v", got)
	}
	// 素材不收 js:說明要講清楚,參數也不能有 js
	for _, tool := range livetools.Tools() {
		if tool.Name != "live_set_asset" {
			continue
		}
		if !strings.Contains(tool.Description, "不接受 js") {
			t.Error("live_set_asset 說明要寫素材不接受 js")
		}
		if props, _ := tool.InputSchema["properties"].(map[string]any); props["js"] != nil {
			t.Error("live_set_asset 不能有 js 參數")
		}
	}
}

func TestMCPSelectStep(t *testing.T) {
	var got []string
	msg := ""
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		got = append(got, string(b))
		w.Header().Set("Content-Type", "application/json")
		if msg != "" {
			w.WriteHeader(http.StatusBadRequest)
			w.Write([]byte(`{"error":"invalid_script","message":"` + msg + `"}`))
			return
		}
		w.Write([]byte(`{"ok":true}`))
	}))
	defer srv.Close()
	c := &client{api: srv.URL, token: "evc_test", http: &http.Client{Timeout: 5 * time.Second}}
	if text, isErr := callTool(t, c, "live_select_step", `{"project":"p1","step":3}`); isErr || !strings.Contains(text, `"ok":true`) || got[0] != `{"op":"select","step":2}` {
		t.Errorf("1 起算轉 0 起算: %q %v", text, got)
	}
	if text, isErr := callTool(t, c, "live_select_step", `{"project":"p1","step":0}`); !isErr || !strings.Contains(text, "從 1 算起") {
		t.Errorf("step 0: %q", text)
	}
	msg = "step 要在 0 到 -1 之間(目前共 0 步)"
	text, isErr := callTool(t, c, "live_select_step", `{"project":"p1","step":1}`)
	if !isErr || strings.Contains(text, "-1") || !strings.Contains(text, "沒有任何步驟") {
		t.Errorf("空腳本: %q", text)
	}
	msg = "step 要在 0 到 1 之間(目前共 2 步)"
	text, isErr = callTool(t, c, "live_select_step", `{"project":"p1","step":5}`)
	if !isErr || !strings.Contains(text, "1 到 2") || !strings.Contains(text, "第 5 步") {
		t.Errorf("超出範圍: %q", text)
	}
	msg = "沒有開著的編輯器頁面"
	if text, isErr = callTool(t, c, "live_select_step", `{"project":"p1","step":1}`); !isErr || !strings.Contains(text, "沒有開著的編輯器頁面") {
		t.Errorf("其他錯誤原樣回: %q", text)
	}
}

// rawLines 送一串請求進 MCP,依輸出順序回傳每一行(含通知)。
func rawLines(t *testing.T, c *client, lines ...string) []map[string]any {
	t.Helper()
	var out strings.Builder
	if err := runMCP(c, strings.NewReader(strings.Join(lines, "\n")+"\n"), &out); err != nil {
		t.Fatal(err)
	}
	var all []map[string]any
	sc := bufio.NewScanner(strings.NewReader(out.String()))
	sc.Buffer(make([]byte, 0, 64*1024), 8<<20)
	for sc.Scan() {
		var m map[string]any
		if err := json.Unmarshal(sc.Bytes(), &m); err != nil {
			t.Fatalf("stdout 只能有 JSON-RPC: %q", sc.Text())
		}
		all = append(all, m)
	}
	return all
}

func toolCount(m map[string]any) int {
	return len(m["result"].(map[string]any)["tools"].([]any))
}

func TestMCPLazyExpand(t *testing.T) {
	srv, _ := fakeLiveAPI(t)
	c := &client{api: srv.URL, token: "evc_test", http: &http.Client{Timeout: 5 * time.Second}}
	out := rawLines(t, c,
		`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}`,
		`{"jsonrpc":"2.0","id":2,"method":"tools/list"}`,
		`{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"live_list_projects","arguments":{}}}`,
		`{"jsonrpc":"2.0","id":4,"method":"tools/list"}`,
	)
	// 順序:initialize、list(小)、call 結果、list_changed 通知、list(大)
	if len(out) != 5 {
		t.Fatalf("輸出行數 %d: %v", len(out), out)
	}
	caps := out[0]["result"].(map[string]any)["capabilities"].(map[string]any)["tools"].(map[string]any)
	if caps["listChanged"] != true {
		t.Errorf("要宣告 tools.listChanged: %v", caps)
	}
	if out[3]["method"] != "notifications/tools/list_changed" || out[3]["id"] != nil {
		t.Errorf("呼叫入口後要推 list_changed: %v", out[3])
	}
	small, big := toolCount(out[1]), toolCount(out[4])
	if small >= big || big < 40 {
		t.Errorf("展開前 %d、展開後 %d", small, big)
	}
}

func TestMCPLazyDirectCall(t *testing.T) {
	srv, _ := fakeLiveAPI(t)
	c := &client{api: srv.URL, token: "evc_test", http: &http.Client{Timeout: 5 * time.Second}}
	out := rawLines(t, c,
		`{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"live_get_script","arguments":{"project":"p1"}}}`,
		`{"jsonrpc":"2.0","id":2,"method":"tools/list"}`,
	)
	if len(out) != 3 || out[0]["error"] != nil {
		t.Fatalf("還沒展開的展開組工具要直接放行: %v", out)
	}
	if out[1]["method"] != "notifications/tools/list_changed" || toolCount(out[2]) < 40 {
		t.Errorf("直接呼叫也要展開並通知: %v", out[1:])
	}
}
