package api

import (
	"bufio"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func (e oauthEnv) presence(t *testing.T, who *http.Cookie, body string) map[string]any {
	t.Helper()
	return jsonOf(t, e.do(req{method: "POST", path: "/api/mcp/presence", body: body, contentType: "application/json", cookie: who}), http.StatusOK)
}

// /api/mcp/status:不用登入;遠端 MCP 開著才是 true(預設沒開)
func TestMCPStatusPublic(t *testing.T) {
	on := newOAuthEnv(t, Config{MCP: true})
	if m := jsonOf(t, on.do(req{method: "GET", path: "/api/mcp/status"}), http.StatusOK); m["mcp"] != true {
		t.Errorf("開著: %v", m)
	}
	off := newOAuthEnv(t, Config{})
	if m := jsonOf(t, off.do(req{method: "GET", path: "/api/mcp/status"}), http.StatusOK); m["mcp"] != false {
		t.Errorf("沒開: %v", m)
	}
}

func TestMCPLocationTools(t *testing.T) {
	e := newOAuthEnv(t, Config{MCP: true})
	amy := e.member(t, "amy@example.com")
	const lesson = `{"page":"p1","course":"launch","lesson":"0.1","active":true}`

	// 沒授權的人不追蹤
	if m := jsonOf(t, e.do(req{method: "GET", path: "/api/mcp/presence", cookie: amy}), 200); m["mcp"] != true || m["track"] != false {
		t.Errorf("授權前: %v", m)
	}
	if m := e.presence(t, amy, lesson); m["track"] != false {
		t.Errorf("授權前回報: %v", m)
	}
	_, access, _ := e.grant(t, amy)
	current := func() string {
		t.Helper()
		text, isErr := e.tool(t, access, "practice_current_lesson", `{}`)
		if isErr {
			t.Fatal(text)
		}
		return text
	}
	if text := current(); !strings.Contains(text, "沒有停在任何課程頁") || !strings.Contains(text, "/courses/launch/0-3") {
		t.Errorf("沒在任何頁: %s", text)
	}
	if m := jsonOf(t, e.do(req{method: "GET", path: "/api/mcp/presence", cookie: amy}), 200); m["track"] != true {
		t.Errorf("授權後: %v", m)
	}
	if rec := e.do(req{method: "POST", path: "/api/mcp/presence", body: `{"page":"p1","course":"launch","lesson":"9.9"}`, contentType: "application/json", cookie: amy}); rec.Code != 400 {
		t.Errorf("沒有這一課: %d %s", rec.Code, rec.Body)
	}

	// 在沒有互動區的課:只有 practice_current_lesson
	e.presence(t, amy, lesson)
	if text := current(); !strings.Contains(text, "第 0.1 課") || !strings.Contains(text, "在可操作的互動區:否") || !strings.Contains(text, "測試課五") {
		t.Errorf("0.1: %s", text)
	}
	if got := e.toolNames(t, access); len(got) != 1 {
		t.Errorf("不在互動區: %v", got)
	}
	if text, isErr := e.tool(t, access, "git_status", `{}`); !isErr || !strings.Contains(text, "第 0.1 課") || !strings.Contains(text, "/courses/launch/0-3") {
		t.Errorf("清單外的工具: %s", text)
	}

	// 0.3 互動區連著(後開的)
	leave := openGitPage(t, adminEnv{h: e.h}, amy, "?scene="+gitCourseScene)
	if got := e.toolNames(t, access); len(got) != 16 {
		t.Errorf("互動區: %v", got)
	}
	if text := current(); !strings.Contains(text, "第 0.3 課") || !strings.Contains(text, "在可操作的互動區:是") || !strings.Contains(text, "git_commit") {
		t.Errorf("互動區: %s", text)
	}
	// 後來切回另一課:以它為準;心跳不改順序
	e.presence(t, amy, lesson)
	if text := current(); !strings.Contains(text, "第 0.1 課") || len(e.toolNames(t, access)) != 1 {
		t.Errorf("另一課: %s", text)
	}
	// 在互動區點按:又換回 0.3,之後另一頁的心跳不影響
	if rec := e.do(req{method: "POST", path: "/api/git-sandbox/ops?scene=" + gitCourseScene, body: `{"op":"add","path":"app.js"}`, contentType: "application/json", cookie: amy}); rec.Code != 200 {
		t.Fatalf("點按: %d %s", rec.Code, rec.Body)
	}
	e.presence(t, amy, strings.Replace(lesson, `"active":true`, `"active":false`, 1))
	if len(e.toolNames(t, access)) != 16 {
		t.Error("點按後應該又有 git 工具")
	}
	if text, isErr := e.tool(t, access, "git_status", `{}`); isErr || !strings.Contains(text, "課程練習場") {
		t.Errorf("git_status: %s", text)
	}

	// 帳號隔離
	bob := e.member(t, "bob@example.com")
	_, bobAccess, _ := e.grant(t, bob)
	if got := e.toolNames(t, bobAccess); len(got) != 1 {
		t.Errorf("bob: %v", got)
	}

	// 離開就清掉
	leave()
	e.presence(t, amy, `{"page":"p1","gone":true}`)
	if text := current(); !strings.Contains(text, "沒有停在任何課程頁") {
		t.Errorf("離開後: %s", text)
	}
}

func TestMCPPresenceExpires(t *testing.T) {
	g := newGitSandboxes()
	g.report("u", "p", mcpPlace{"launch", "0.1"}, true)
	if !g.location("u").found || g.location("x").found {
		t.Fatal("location")
	}
	g.report("u", "p3", mcpPlace{"launch", "0.3"}, true)
	if loc := g.location("u"); loc.interactive || loc.scene != gitCourseScene || len(toolsAt(loc)) != 1 {
		t.Errorf("0.3 但不在互動區: %+v", loc)
	}
	g.leave("u", "p3")
	g.mu.Lock()
	g.pages["u"]["p"].expires = time.Now().Add(-time.Second)
	g.mu.Unlock()
	if g.location("u").found || len(g.pages) != 0 {
		t.Error("逾時要清掉")
	}
}

func TestMCPStream(t *testing.T) {
	poll, recheck := mcpStreamPoll, mcpStreamRecheck
	mcpStreamPoll, mcpStreamRecheck = 10*time.Millisecond, 20*time.Millisecond
	t.Cleanup(func() { mcpStreamPoll, mcpStreamRecheck = poll, recheck })
	e := newOAuthEnv(t, Config{MCP: true})
	amy := e.member(t, "amy@example.com")
	bob := e.member(t, "bob@example.com")
	id, access, refresh := e.grant(t, amy)
	srv := httptest.NewServer(withHost(e.h))
	t.Cleanup(srv.Close)
	open := func(token, origin string) *http.Response {
		t.Helper()
		r, _ := http.NewRequest(http.MethodGet, srv.URL+"/mcp", nil)
		r.Header.Set("Accept", "text/event-stream")
		if token != "" {
			r.Header.Set("Authorization", "Bearer "+token)
		}
		if origin != "" {
			r.Header.Set("Origin", origin)
		}
		res, err := http.DefaultClient.Do(r)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { res.Body.Close() })
		return res
	}
	if res := open("", ""); res.StatusCode != 401 {
		t.Errorf("沒權杖: %d", res.StatusCode)
	}
	if res := open(access, "http://evil.example"); res.StatusCode != 403 {
		t.Errorf("跨站: %d", res.StatusCode)
	}
	res := open(access, "")
	if res.StatusCode != 200 || !strings.HasPrefix(res.Header.Get("Content-Type"), "text/event-stream") {
		t.Fatalf("stream: %d", res.StatusCode)
	}
	events := make(chan string, 32)
	go func() {
		defer close(events)
		lines := bufio.NewScanner(res.Body)
		for lines.Scan() {
			if strings.HasPrefix(lines.Text(), "data: ") {
				events <- lines.Text()
			}
		}
	}()
	next := func(what string) {
		t.Helper()
		select {
		case line, ok := <-events:
			if !ok || !strings.Contains(line, "notifications/tools/list_changed") {
				t.Fatalf("%s: %q %v", what, line, ok)
			}
		case <-time.After(2 * time.Second):
			t.Fatalf("%s: 沒收到通知", what)
		}
	}
	quiet := func(what string) {
		t.Helper()
		select {
		case line := <-events:
			t.Errorf("%s: 不該有通知 %q", what, line)
		case <-time.After(80 * time.Millisecond):
		}
	}
	next("一連上")
	defer openGitPage(t, adminEnv{h: e.h}, bob)()
	quiet("別人的位置")
	leave := openGitPage(t, adminEnv{h: e.h}, amy)
	next("進互動區")
	leave()
	next("離開")
	// 授權撤銷後串流關掉
	e.do(req{method: "POST", path: "/oauth/revoke", body: query(map[string]string{"token": refresh, "client_id": id}), contentType: "application/x-www-form-urlencoded"})
	select {
	case line, ok := <-events:
		if ok {
			t.Errorf("撤銷後: %q", line)
		}
	case <-time.After(2 * time.Second):
		t.Error("撤銷後串流沒有關掉")
	}
}
