package api

import (
	"bufio"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"
)

// 延遲載入(mcplive.go):展開前只有入口;呼叫入口後推 list_changed 並展開;直接呼叫展開組工具放行;使用者互不影響。
func TestMCPLazyLiveTools(t *testing.T) {
	poll := mcpStreamPoll
	mcpStreamPoll = 10 * time.Millisecond
	t.Cleanup(func() { mcpStreamPoll = poll })
	e := newOAuthEnv(t, Config{MCP: true, LiveTools: true, AdminEmails: "boss@example.com,carl@example.com"})
	_, bossAccess, _ := e.grant(t, e.googleCookie(t, "boss@example.com"))
	_, carlAccess, _ := e.grant(t, e.googleCookie(t, "carl@example.com"))
	_, amyAccess, _ := e.grant(t, e.member(t, "amy@example.com"))

	size := func(access string) int {
		return len(e.rpc(access, "tools/list", `{}`).Body.Bytes())
	}
	before := e.toolNames(t, bossAccess)
	for _, want := range []string{"practice_current_lesson", "live_list_projects", "live_create_project", "live_load_draft_script", "live_rename_project", "live_delete_project", "live_list_actors", "docs", "doc_save"} {
		if !slices.Contains(before, want) {
			t.Errorf("入口工具缺 %s: %v", want, before)
		}
	}
	if slices.Contains(before, "live_get_script") || len(before) != 9 {
		t.Errorf("展開前只該有入口: %v", before)
	}
	smallSize := size(bossAccess)
	if smallSize > 15<<10 {
		t.Errorf("展開前 tools/list 太大: %d", smallSize)
	}
	// 一般會員:有即時腳本入口工具,但沒有讀寫站內草稿的工具
	amyTools := e.toolNames(t, amyAccess)
	if !slices.Contains(amyTools, "live_list_projects") || slices.Contains(amyTools, "live_load_draft_script") || slices.Contains(amyTools, "live_save_draft_script") {
		t.Errorf("一般會員的工具: %v", amyTools)
	}

	// boss 開 SSE
	srv := httptest.NewServer(withHost(e.h))
	t.Cleanup(srv.Close)
	open := func(token string) chan string {
		r, _ := http.NewRequest(http.MethodGet, srv.URL+"/mcp", nil)
		r.Header.Set("Accept", "text/event-stream")
		r.Header.Set("Authorization", "Bearer "+token)
		res, err := http.DefaultClient.Do(r)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { res.Body.Close() })
		ch := make(chan string, 32)
		go func() {
			defer close(ch)
			sc := bufio.NewScanner(res.Body)
			for sc.Scan() {
				if strings.HasPrefix(sc.Text(), "data: ") {
					ch <- sc.Text()
				}
			}
		}()
		return ch
	}
	wait := func(ch chan string, what string) {
		t.Helper()
		select {
		case line := <-ch:
			if !strings.Contains(line, "list_changed") {
				t.Fatalf("%s: %q", what, line)
			}
		case <-time.After(2 * time.Second):
			t.Fatalf("%s: 沒收到 list_changed", what)
		}
	}
	quiet := func(ch chan string, what string) {
		t.Helper()
		select {
		case line := <-ch:
			t.Errorf("%s: 不該有通知 %q", what, line)
		case <-time.After(100 * time.Millisecond):
		}
	}
	bossStream, carlStream := open(bossAccess), open(carlAccess)
	wait(bossStream, "boss 一連上")
	wait(carlStream, "carl 一連上")

	e.tool(t, bossAccess, "live_list_projects", `{}`)
	wait(bossStream, "呼叫 live_list_projects 後")
	after := e.toolNames(t, bossAccess)
	if len(after) < 40 || !slices.Contains(after, "live_get_script") {
		t.Errorf("展開後: %d 個", len(after))
	}
	t.Logf("tools/list:展開前 %d 位元組(%d 個),展開後 %d 位元組(%d 個)", smallSize, len(before), size(bossAccess), len(after))

	// 使用者互不影響
	quiet(carlStream, "carl 沒動")
	if got := e.toolNames(t, carlAccess); len(got) != 9 {
		t.Errorf("carl 不該被 boss 展開: %v", got)
	}

	// 展開後維持展開
	e.tool(t, bossAccess, "live_get_script", `{"project":"nope"}`)
	if got := e.toolNames(t, bossAccess); len(got) != len(after) {
		t.Errorf("展開後要維持: %d", len(got))
	}

	// carl 直接呼叫展開組工具:放行(不是「沒有這個工具」),順便展開並通知
	got := jsonOf(t, e.rpc(carlAccess, "tools/call", `{"name":"live_get_script","arguments":{"project":"nope"}}`), http.StatusOK)
	if got["error"] != nil {
		t.Errorf("直接呼叫要放行: %v", got["error"])
	}
	wait(carlStream, "直接呼叫後")
	if got := e.toolNames(t, carlAccess); len(got) < 40 {
		t.Errorf("直接呼叫後要展開: %d", len(got))
	}

	// 新連線(initialize)從精簡清單開始
	e.rpc(carlAccess, "initialize", `{"protocolVersion":"2025-06-18","clientInfo":{"name":"x"}}`)
	if got := e.toolNames(t, carlAccess); len(got) != 9 {
		t.Errorf("initialize 後要回到入口: %d", len(got))
	}
}
