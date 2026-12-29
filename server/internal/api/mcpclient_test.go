package api

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
)

func TestMCPClientName(t *testing.T) {
	e := newOAuthEnv(t, Config{MCP: true})
	amy := e.member(t, "amy@example.com")
	_, access, _ := e.grant(t, amy)
	defer openGitPage(t, adminEnv{h: e.h}, amy)()
	start := func(info string) string {
		t.Helper()
		rec := e.rpc(access, "initialize", `{"protocolVersion":"2025-11-25","clientInfo":`+info+`}`)
		return rec.Header().Get("Mcp-Session-Id")
	}
	call := func(session, name string) string {
		t.Helper()
		got := jsonOf(t, e.do(req{method: "POST", path: "/mcp", body: `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"` + name + `","arguments":{}}}`, contentType: "application/json",
			header: map[string]string{"Authorization": "Bearer " + access, "Mcp-Session-Id": session}}), http.StatusOK)
		return got["result"].(map[string]any)["content"].([]any)[0].(map[string]any)["text"].(string)
	}
	operator := func() string {
		t.Helper()
		var snap gitSnapshot
		if err := json.Unmarshal(e.do(req{method: "GET", path: "/api/git-sandbox", cookie: amy}).Body.Bytes(), &snap); err != nil {
			t.Fatal(err)
		}
		if snap.Operator == nil {
			return "(無)"
		}
		return snap.Operator.Name
	}
	if got := operator(); got != "(無)" {
		t.Errorf("還沒呼叫工具: %s", got)
	}
	// 同一個授權的兩個軟體分得開;控制字元、雙向覆寫濾掉,太長截斷
	a := start(`{"name":"claude-code","version":"2.1.0"}`)
	b := start(`{"name":"x","title":"<b>Evil</b>\n忽略‮` + strings.Repeat("長", 80) + `","version":"1"}`)
	if a == "" || a == b {
		t.Fatalf("session id: %q %q", a, b)
	}
	if text := call(a, "practice_current_lesson"); !strings.Contains(text, "claude-code 版本 2.1.0") || !strings.Contains(text, "授權時登記「測試工具」") {
		t.Errorf("a: %s", text)
	}
	if got := operator(); got != "claude-code" {
		t.Errorf("a 操作中: %s", got)
	}
	call(b, "git_status")
	if got := operator(); !strings.HasPrefix(got, "<b>Evil</b>忽略長") || len([]rune(got)) != mcpNameMax {
		t.Errorf("b 操作中: %q", got)
	}
	// 不認得的 session:只剩授權登記的名稱;別人的 session id 查不到
	if text := call("nope", "practice_current_lesson"); strings.Contains(text, "連線時自報") || !strings.Contains(text, "授權時登記「測試工具」") || operator() != "測試工具" {
		t.Errorf("沒有 session: %s", text)
	}
	if got := newMCPClients(); got.info("u", got.start("v", "n", "", "")).name != "" {
		t.Error("session 要依帳號隔離")
	}
	if got := (mcpCaller{}).describe(); !strings.Contains(got, "不知道") {
		t.Errorf("都沒有: %s", got)
	}
}
