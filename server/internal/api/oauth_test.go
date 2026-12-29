package api

import (
	"bytes"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/tim72117/evoleap/internal/auth"
)

const (
	testBase     = "http://localhost:8190"
	testVerifier = "verifier-verifier-verifier-verifier-verifier"
	testRedirect = "http://localhost:33418/callback"
)

type oauthEnv struct{ adminEnv }

// newOAuthEnv 同時掛上 /api 與 /mcp、/oauth、/.well-known(和 cmd/server 一樣)。
func newOAuthEnv(t *testing.T, cfg Config) oauthEnv {
	t.Helper()
	st := openTestStore(t)
	signer := auth.NewSigner("test-secret", time.Hour)
	cfg.Store, cfg.Signer = st, signer
	s := New(cfg)
	mux := http.NewServeMux()
	mux.Handle("/api/", s.Routes())
	mux.Handle("/", s.MCPRoutes())
	return oauthEnv{adminEnv{h: mux, st: st, signer: signer}}
}

type req struct {
	method, path, body, contentType string
	cookie                          *http.Cookie
	header                          map[string]string
	host, ip                        string
}

func (e oauthEnv) do(r req) *httptest.ResponseRecorder {
	q := httptest.NewRequest(r.method, r.path, strings.NewReader(r.body))
	q.Host = "localhost:8190"
	if r.host != "" {
		q.Host = r.host
	}
	if r.ip != "" {
		q.RemoteAddr = r.ip + ":1"
	}
	if r.contentType != "" {
		q.Header.Set("Content-Type", r.contentType)
	}
	for k, v := range r.header {
		q.Header.Set(k, v)
	}
	if r.cookie != nil {
		q.AddCookie(r.cookie)
	}
	rec := httptest.NewRecorder()
	e.h.ServeHTTP(rec, q)
	return rec
}

func jsonOf(t *testing.T, rec *httptest.ResponseRecorder, want int) map[string]any {
	t.Helper()
	if rec.Code != want {
		t.Fatalf("status %d, want %d: %s", rec.Code, want, rec.Body)
	}
	var m map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &m); err != nil {
		t.Fatalf("不是 JSON: %s", rec.Body)
	}
	return m
}

func (e oauthEnv) register(redirects ...string) *httptest.ResponseRecorder {
	b, _ := json.Marshal(map[string]any{"client_name": "測試工具", "redirect_uris": redirects})
	return e.do(req{method: "POST", path: "/oauth/register", body: string(b), contentType: "application/json"})
}

// registerFrom 換一個來源 IP 註冊,免得測試互相撞到限流
func (e oauthEnv) registerFrom(ip string, redirects ...string) *httptest.ResponseRecorder {
	b, _ := json.Marshal(map[string]any{"client_name": "測試工具", "redirect_uris": redirects})
	return e.do(req{method: "POST", path: "/oauth/register", body: string(b), contentType: "application/json", ip: ip})
}

func (e oauthEnv) client(t *testing.T) string {
	t.Helper()
	return jsonOf(t, e.register(testRedirect), http.StatusCreated)["client_id"].(string)
}

func authorizeValues(clientID string) map[string]string {
	sum := sha256.Sum256([]byte(testVerifier))
	return map[string]string{
		"response_type": "code", "client_id": clientID, "redirect_uri": testRedirect, "state": "xyz",
		"code_challenge": base64.RawURLEncoding.EncodeToString(sum[:]), "code_challenge_method": "S256", "resource": testBase + "/mcp",
	}
}

func query(m map[string]string) string {
	q := url.Values{}
	for k, v := range m {
		q.Set(k, v)
	}
	return q.Encode()
}

// consent 走同意頁:讀要求拿 CSRF token,再送出;回傳導回的網址。
func (e oauthEnv) consent(t *testing.T, cookie *http.Cookie, params map[string]string, approve bool) *url.URL {
	t.Helper()
	got := jsonOf(t, e.do(req{method: "GET", path: "/api/oauth/authorize?" + query(params), cookie: cookie}), http.StatusOK)
	body := map[string]any{"csrf": got["csrf"], "approve": approve, "admin_confirm": true}
	for k, v := range params {
		body[k] = v
	}
	b, _ := json.Marshal(body)
	out := jsonOf(t, e.do(req{method: "POST", path: "/api/oauth/authorize", body: string(b), contentType: "application/json", cookie: cookie, header: map[string]string{"Origin": testBase}}), http.StatusOK)
	u, err := url.Parse(out["redirect"].(string))
	if err != nil {
		t.Fatal(err)
	}
	return u
}

func (e oauthEnv) token(form map[string]string) *httptest.ResponseRecorder {
	return e.do(req{method: "POST", path: "/oauth/token", body: query(form), contentType: "application/x-www-form-urlencoded"})
}

func codeForm(clientID, code string) map[string]string {
	return map[string]string{"grant_type": "authorization_code", "client_id": clientID, "code": code, "redirect_uri": testRedirect, "code_verifier": testVerifier}
}

// grant 走完整個授權,回傳 client_id、access、refresh
func (e oauthEnv) grant(t *testing.T, cookie *http.Cookie) (string, string, string) {
	t.Helper()
	id := e.client(t)
	code := e.consent(t, cookie, authorizeValues(id), true).Query().Get("code")
	got := jsonOf(t, e.token(codeForm(id, code)), http.StatusOK)
	return id, got["access_token"].(string), got["refresh_token"].(string)
}

func (e oauthEnv) rpc(access, method, params string) *httptest.ResponseRecorder {
	body := fmt.Sprintf(`{"jsonrpc":"2.0","id":1,"method":%q,"params":%s}`, method, params)
	h := map[string]string{"Accept": "application/json, text/event-stream"}
	if access != "" {
		h["Authorization"] = "Bearer " + access
	}
	return e.do(req{method: "POST", path: "/mcp", body: body, contentType: "application/json", header: h})
}

func (e oauthEnv) tool(t *testing.T, access, name, args string) (string, bool) {
	t.Helper()
	got := jsonOf(t, e.rpc(access, "tools/call", fmt.Sprintf(`{"name":%q,"arguments":%s}`, name, args)), http.StatusOK)
	result := got["result"].(map[string]any)
	isErr, _ := result["isError"].(bool)
	return result["content"].([]any)[0].(map[string]any)["text"].(string), isErr
}

func (e oauthEnv) member(t *testing.T, email string) *http.Cookie {
	return registerCookie(t, withHost(e.h), email)
}

func withHost(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { r.Host = "localhost:8190"; h.ServeHTTP(w, r) })
}

func TestOAuthMCPFlow(t *testing.T) {
	e := newOAuthEnv(t, Config{MCP: true})
	amy := e.member(t, "amy@example.com")

	// 沒帶權杖:401 + resource_metadata
	rec := e.rpc("", "initialize", `{}`)
	if rec.Code != http.StatusUnauthorized || !strings.Contains(rec.Header().Get("WWW-Authenticate"), `resource_metadata="`+testBase+`/.well-known/oauth-protected-resource/mcp"`) {
		t.Fatalf("401: %d %s", rec.Code, rec.Header().Get("WWW-Authenticate"))
	}
	for _, p := range []string{"/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp"} {
		if m := jsonOf(t, e.do(req{method: "GET", path: p}), 200); m["resource"] != testBase+"/mcp" {
			t.Errorf("%s: %v", p, m)
		}
	}
	meta := jsonOf(t, e.do(req{method: "GET", path: "/.well-known/oauth-authorization-server"}), 200)
	if meta["issuer"] != testBase || meta["authorization_endpoint"] != testBase+"/connect/mcp" || fmt.Sprint(meta["code_challenge_methods_supported"]) != "[S256]" {
		t.Errorf("metadata: %v", meta)
	}

	id := e.client(t)
	back := e.consent(t, amy, authorizeValues(id), true)
	if back.Host != "localhost:33418" || back.Query().Get("state") != "xyz" || back.Query().Get("iss") != testBase {
		t.Fatalf("redirect: %s", back)
	}
	code := back.Query().Get("code")
	tokens := jsonOf(t, e.token(codeForm(id, code)), http.StatusOK)
	access, refresh := tokens["access_token"].(string), tokens["refresh_token"].(string)

	init := jsonOf(t, e.rpc(access, "initialize", `{"protocolVersion":"2025-06-18"}`), 200)["result"].(map[string]any)
	if init["protocolVersion"] != "2025-06-18" || !strings.Contains(init["instructions"].(string), "/practice/git") {
		t.Errorf("initialize: %v", init)
	}
	if rec := e.do(req{method: "POST", path: "/mcp", body: `{"jsonrpc":"2.0","method":"notifications/initialized"}`, contentType: "application/json", header: map[string]string{"Authorization": "Bearer " + access}}); rec.Code != http.StatusAccepted {
		t.Errorf("通知: %d", rec.Code)
	}
	if rec := e.do(req{method: "GET", path: "/mcp", header: map[string]string{"Authorization": "Bearer " + access}}); rec.Code != http.StatusMethodNotAllowed {
		t.Errorf("GET /mcp: %d", rec.Code)
	}
	if got := e.toolNames(t, access); len(got) != 1 || got[0] != "practice_current_lesson" {
		t.Errorf("沒停在任何頁面只列 practice_current_lesson: %v", got)
	}

	// 頁面沒開:告訴使用者開哪一頁
	if text, isErr := e.tool(t, access, "git_status", `{}`); !isErr || !strings.Contains(text, testBase+"/practice/git") || !strings.Contains(text, "amy@example.com") {
		t.Errorf("沒開頁面: %s", text)
	}
	defer openGitPage(t, adminEnv{h: e.h}, amy)()
	if got := e.toolNames(t, access); len(got) != 16 || got[0] != "practice_current_lesson" || got[1] != "git_status" {
		t.Errorf("停在練習頁: %v", got)
	}
	if text, isErr := e.tool(t, access, "git_create_file", `{"path":"a.txt"}`); isErr || !strings.Contains(text, "a.txt") {
		t.Errorf("git_create_file: %s", text)
	}
	if text, isErr := e.tool(t, access, "git_commit", `{"message":"m"}`); !isErr || !strings.Contains(text, "暫存區是空的") {
		t.Errorf("git_commit: %s", text)
	}
	if rec := e.do(req{method: "GET", path: "/api/git-sandbox", cookie: amy}); !strings.Contains(rec.Body.String(), "a.txt") {
		t.Errorf("網頁看到同一份: %s", rec.Body)
	}
	// 別人的權杖只碰自己的練習場
	bob := e.member(t, "bob@example.com")
	_, bobAccess, _ := e.grant(t, bob)
	defer openGitPage(t, adminEnv{h: e.h}, bob)()
	if text, isErr := e.tool(t, bobAccess, "git_status", `{}`); isErr || strings.Contains(text, "a.txt") {
		t.Errorf("帳號隔離: %s", text)
	}

	// refresh 輪替:舊的 access、refresh 作廢
	next := jsonOf(t, e.token(map[string]string{"grant_type": "refresh_token", "client_id": id, "refresh_token": refresh}), 200)
	access2, refresh2 := next["access_token"].(string), next["refresh_token"].(string)
	if access2 == access || refresh2 == refresh {
		t.Fatal("沒有輪替")
	}
	if rec := e.rpc(access, "ping", `{}`); rec.Code != 401 || !strings.Contains(rec.Header().Get("WWW-Authenticate"), "invalid_token") {
		t.Errorf("舊 access: %d", rec.Code)
	}
	if rec := e.rpc(access2, "ping", `{}`); rec.Code != 200 {
		t.Errorf("新 access: %d", rec.Code)
	}
	// 舊 refresh 又出現:整個授權撤銷
	if m := jsonOf(t, e.token(map[string]string{"grant_type": "refresh_token", "client_id": id, "refresh_token": refresh}), 400); m["error"] != "invalid_grant" {
		t.Errorf("重用: %v", m)
	}
	if rec := e.rpc(access2, "ping", `{}`); rec.Code != 401 {
		t.Errorf("重用舊 refresh 後要撤銷: %d", rec.Code)
	}

	// 撤銷端點
	id3, access3, refresh3 := e.grant(t, amy)
	if rec := e.do(req{method: "POST", path: "/oauth/revoke", body: query(map[string]string{"token": refresh3, "client_id": id3}), contentType: "application/x-www-form-urlencoded"}); rec.Code != 200 {
		t.Fatalf("revoke: %d %s", rec.Code, rec.Body)
	}
	if rec := e.rpc(access3, "ping", `{}`); rec.Code != 401 {
		t.Errorf("撤銷後: %d", rec.Code)
	}

	// 網頁上看、撤銷;只能撤銷自己的
	_, access4, refresh4 := e.grant(t, amy)
	conns := jsonOf(t, e.do(req{method: "GET", path: "/api/oauth/connections", cookie: amy}), 200)["connections"].([]any)
	if len(conns) != 1 || conns[0].(map[string]any)["name"] != "測試工具" {
		t.Fatalf("連線清單: %v", conns)
	}
	path := "/api/oauth/connections/" + conns[0].(map[string]any)["id"].(string)
	if rec := e.do(req{method: "DELETE", path: path, cookie: bob}); rec.Code != 404 {
		t.Errorf("撤銷別人的: %d", rec.Code)
	}
	if rec := e.do(req{method: "DELETE", path: path, cookie: amy, header: map[string]string{"Origin": "http://localhost:9999"}}); rec.Code != 403 {
		t.Errorf("跨站撤銷: %d", rec.Code)
	}
	if rec := e.do(req{method: "DELETE", path: path, cookie: amy, header: map[string]string{"Origin": testBase}}); rec.Code != 204 {
		t.Errorf("撤銷: %d %s", rec.Code, rec.Body)
	}
	if rec := e.rpc(access4, "ping", `{}`); rec.Code != 401 {
		t.Errorf("網頁撤銷後: %d", rec.Code)
	}
	_ = refresh4
}

// 權杖只能用在 /mcp:打不了任何 /api,授權碼和 refresh token 也不能當 access token
func TestOAuthTokenScope(t *testing.T) {
	e := newOAuthEnv(t, Config{MCP: true, AdminEmails: "boss@example.com"})
	boss := e.googleCookie(t, "boss@example.com")
	_, access, refresh := e.grant(t, boss)
	for _, p := range []req{
		{method: "GET", path: "/api/progress"},
		{method: "GET", path: "/api/admin/me"},
		{method: "GET", path: "/api/admin/users"},
		{method: "GET", path: "/api/git-sandbox"},
		{method: "GET", path: "/api/kids/children"},
		{method: "GET", path: "/api/oauth/connections"},
		{method: "GET", path: "/api/oauth/authorize"},
		{method: "PATCH", path: "/api/me", body: `{"name":"x"}`, contentType: "application/json"},
	} {
		for _, token := range []string{access, refresh} {
			asBearer, asCookie := p, p
			asBearer.header = map[string]string{"Authorization": "Bearer " + token}
			asCookie.cookie = &http.Cookie{Name: sessionCookie, Value: token}
			for _, r := range []req{asBearer, asCookie} {
				if rec := e.do(r); rec.Code != http.StatusUnauthorized {
					t.Errorf("%s %s 用 OAuth 權杖: %d %s", p.method, p.path, rec.Code, rec.Body)
				}
			}
		}
	}
	if m := jsonOf(t, e.do(req{method: "GET", path: "/api/me", header: map[string]string{"Authorization": "Bearer " + access}}), 200); m["user"] != nil {
		t.Errorf("/api/me: %v", m)
	}
	if rec := e.rpc(refresh, "ping", `{}`); rec.Code != 401 {
		t.Errorf("refresh 當 access: %d", rec.Code)
	}
	// 網站登入的 cookie / JWT 也不能打 /mcp
	if rec := e.rpc(boss.Value, "ping", `{}`); rec.Code != 401 {
		t.Errorf("JWT 打 /mcp: %d", rec.Code)
	}
	// 權杖只認發給的網址
	if rec := e.do(req{method: "POST", path: "/mcp", host: "127.0.0.1:8190", body: `{}`, header: map[string]string{"Authorization": "Bearer " + access}}); rec.Code != 401 {
		t.Errorf("別的網址: %d", rec.Code)
	}
}

// 管理員授權要多一道確認(admin_confirm);非管理員不需要;同意頁資料標出未驗證、轉址網域、本機與是否管理員
func TestOAuthAdminConfirm(t *testing.T) {
	e := newOAuthEnv(t, Config{MCP: true, AdminEmails: "boss@example.com"})
	boss := e.googleCookie(t, "boss@example.com")
	amy := e.member(t, "amy@example.com")
	post := func(cookie *http.Cookie, confirm *bool, approve bool) *httptest.ResponseRecorder {
		params := authorizeValues(e.client(t))
		got := jsonOf(t, e.do(req{method: "GET", path: "/api/oauth/authorize?" + query(params), cookie: cookie}), 200)
		body := map[string]any{"csrf": got["csrf"], "approve": approve}
		if confirm != nil {
			body["admin_confirm"] = *confirm
		}
		for k, v := range params {
			body[k] = v
		}
		b, _ := json.Marshal(body)
		return e.do(req{method: "POST", path: "/api/oauth/authorize", body: string(b), contentType: "application/json", cookie: cookie, header: map[string]string{"Origin": testBase}})
	}
	yes, no := true, false
	for name, c := range map[string]*bool{"沒帶": nil, "false": &no} {
		if rec := post(boss, c, true); rec.Code != 400 || !strings.Contains(rec.Body.String(), "admin_confirm_required") {
			t.Errorf("管理員%s確認: %d %s", name, rec.Code, rec.Body)
		}
	}
	if rec := post(boss, &yes, true); rec.Code != 200 {
		t.Errorf("管理員有確認: %d %s", rec.Code, rec.Body)
	}
	if rec := post(boss, nil, false); rec.Code != 200 {
		t.Errorf("管理員拒絕不需要確認: %d %s", rec.Code, rec.Body)
	}
	if rec := post(amy, nil, true); rec.Code != 200 {
		t.Errorf("非管理員不需要確認: %d %s", rec.Code, rec.Body)
	}

	params := authorizeValues(e.client(t))
	info := jsonOf(t, e.do(req{method: "GET", path: "/api/oauth/authorize?" + query(params), cookie: boss}), 200)
	if info["verified"] != false || info["local"] != true || info["isAdmin"] != true || info["redirectHost"] == "" {
		t.Errorf("同意頁資料(管理員): %v", info)
	}
	if info := jsonOf(t, e.do(req{method: "GET", path: "/api/oauth/authorize?" + query(params), cookie: amy}), 200); info["isAdmin"] != false {
		t.Errorf("同意頁資料(非管理員): %v", info)
	}
	// 本機 loopback 轉址
	b, _ := json.Marshal(map[string]any{"client_name": "Claude", "redirect_uris": []string{"http://127.0.0.1:9/cb"}})
	id := jsonOf(t, e.do(req{method: "POST", path: "/oauth/register", body: string(b), contentType: "application/json", ip: "10.9.9.9"}), 201)["client_id"].(string)
	lp := authorizeValues(id)
	lp["redirect_uri"] = "http://127.0.0.1:9/cb"
	if info := jsonOf(t, e.do(req{method: "GET", path: "/api/oauth/authorize?" + query(lp), cookie: amy}), 200); info["local"] != true || info["verified"] != false {
		t.Errorf("loopback: %v", info)
	}
}

func TestOAuthRejects(t *testing.T) {
	// -open-studio:匿名身分也不能授權、拿權杖
	e := newOAuthEnv(t, Config{MCP: true, OpenAdmin: true})
	amy := e.member(t, "amy@example.com")
	id := e.client(t)
	params := authorizeValues(id)
	for _, path := range []string{"/api/oauth/authorize?" + query(params), "/api/oauth/connections"} {
		if rec := e.do(req{method: "GET", path: path}); rec.Code != 401 {
			t.Errorf("匿名 %s: %d", path, rec.Code)
		}
	}
	if rec := e.do(req{method: "POST", path: "/api/oauth/authorize", body: `{"approve":true}`, contentType: "application/json", header: map[string]string{"Origin": testBase}}); rec.Code != 401 {
		t.Errorf("匿名同意: %d", rec.Code)
	}

	for i, bad := range []string{"http://example.com/cb", "myapp://cb", "javascript:alert(1)", "https://a.com/cb#x", "http://localhost.evil.com/cb", "http://u@localhost/cb", "https:///cb", ""} {
		if m := jsonOf(t, e.registerFrom("10.0.1."+strconv.Itoa(i), bad), 400); m["error"] != "invalid_redirect_uri" {
			t.Errorf("redirect %q: %v", bad, m)
		}
	}
	for _, ok := range []string{"https://claude.ai/api/mcp/auth_callback", "http://127.0.0.1:1/cb", "http://[::1]:5/cb"} {
		jsonOf(t, e.registerFrom("10.0.2.1", ok), 201)
	}

	// 授權要求
	for name, change := range map[string][2]string{
		"redirect 埠不同":  {"redirect_uri", "http://localhost:1/callback"},
		"redirect 多了查詢": {"redirect_uri", testRedirect + "?a=1"},
		"沒有 PKCE":       {"code_challenge", ""},
		"plain":         {"code_challenge_method", "plain"},
		"token 流程":      {"response_type", "token"},
		"別的資源":          {"resource", "http://localhost:8190/api"},
		"沒註冊的用戶端":       {"client_id", "nope"},
	} {
		p := authorizeValues(id)
		p[change[0]] = change[1]
		if rec := e.do(req{method: "GET", path: "/api/oauth/authorize?" + query(p), cookie: amy}); rec.Code != 400 {
			t.Errorf("%s: %d %s", name, rec.Code, rec.Body)
		}
	}

	// 同意的 CSRF
	got := jsonOf(t, e.do(req{method: "GET", path: "/api/oauth/authorize?" + query(params), cookie: amy}), 200)
	post := func(csrf any, origin, contentType string, cookie *http.Cookie, changed map[string]string) int {
		body := map[string]any{"csrf": csrf, "approve": true}
		for k, v := range params {
			body[k] = v
		}
		for k, v := range changed {
			body[k] = v
		}
		b, _ := json.Marshal(body)
		h := map[string]string{}
		if origin != "" {
			h["Origin"] = origin
		}
		return e.do(req{method: "POST", path: "/api/oauth/authorize", body: string(b), contentType: contentType, cookie: cookie, header: h}).Code
	}
	bob := e.member(t, "bob@example.com")
	for name, code := range map[string]int{
		"沒有 CSRF":    post("", testBase, "application/json", amy, nil),
		"亂填 CSRF":    post("99999999999.abc", testBase, "application/json", amy, nil),
		"別人的 CSRF":   post(got["csrf"], testBase, "application/json", bob, nil),
		"改了 state":   post(got["csrf"], testBase, "application/json", amy, map[string]string{"state": "other"}),
		"沒有 Origin":  post(got["csrf"], "", "application/json", amy, nil),
		"別的埠 Origin": post(got["csrf"], "http://localhost:3000", "application/json", amy, nil),
	} {
		if code != 403 {
			t.Errorf("%s: %d, want 403", name, code)
		}
	}
	if code := post(got["csrf"], testBase, "text/plain", amy, nil); code != 415 {
		t.Errorf("表單送出: %d", code)
	}
	if back := e.consent(t, amy, params, false); back.Query().Get("error") != "access_denied" || back.Query().Get("code") != "" {
		t.Errorf("拒絕: %s", back)
	}

	// 授權碼:綁 client、redirect_uri、verifier;一次性
	newCode := func() string { return e.consent(t, amy, params, true).Query().Get("code") }
	other := e.client(t)
	for name, change := range map[string][2]string{
		"別的 client":   {"client_id", other},
		"別的 redirect": {"redirect_uri", "http://localhost:1/callback"},
		"verifier 錯":  {"code_verifier", strings.Repeat("x", 43)},
		"別的資源":        {"resource", "http://localhost:8190/other"},
	} {
		code := newCode()
		form := codeForm(id, code)
		form[change[0]] = change[1]
		if rec := e.token(form); rec.Code != 400 {
			t.Errorf("%s: %d %s", name, rec.Code, rec.Body)
		}
		if name != "別的資源" { // 參數在進到授權碼之前就擋掉的不算用過
			if rec := e.token(codeForm(id, code)); rec.Code != 400 {
				t.Errorf("%s 之後授權碼要作廢: %d", name, rec.Code)
			}
		}
	}
	code := newCode()
	access := jsonOf(t, e.token(codeForm(id, code)), 200)["access_token"].(string)
	jsonOf(t, e.token(codeForm(id, code)), 400)
	if rec := e.rpc(access, "ping", `{}`); rec.Code != 401 {
		t.Errorf("授權碼重用要撤銷換出的權杖: %d", rec.Code)
	}

	// /mcp:Origin、Host、大小、協定版本
	_, access, _ = e.grant(t, amy)
	h := map[string]string{"Authorization": "Bearer " + access, "Origin": "http://evil.example"}
	if rec := e.do(req{method: "POST", path: "/mcp", body: `{}`, contentType: "application/json", header: h}); rec.Code != 403 {
		t.Errorf("Origin: %d", rec.Code)
	}
	for _, p := range []string{"/mcp", "/.well-known/oauth-authorization-server"} {
		if rec := e.do(req{method: "GET", path: p, host: "evil.example"}); rec.Code != 403 {
			t.Errorf("Host %s: %d", p, rec.Code)
		}
	}
	h = map[string]string{"Authorization": "Bearer " + access}
	if rec := e.do(req{method: "POST", path: "/mcp", body: `{"x":"` + strings.Repeat("a", mcpMaxBody) + `"}`, contentType: "application/json", header: h}); rec.Code != 413 {
		t.Errorf("太大: %d", rec.Code)
	}
	if rec := e.do(req{method: "OPTIONS", path: "/mcp"}); rec.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Error("不開 CORS")
	}
	if rec := e.do(req{method: "POST", path: "/oauth/register", body: `{"redirect_uris":["https://a.com/` + strings.Repeat("a", oauthMaxBody) + `"]}`, contentType: "application/json", ip: "10.0.0.9"}); rec.Code != 400 {
		t.Errorf("註冊太大: %d", rec.Code)
	}
}

func TestOAuthRateLimit(t *testing.T) {
	e := newOAuthEnv(t, Config{MCP: true})
	for range oauthRegisterLimit {
		jsonOf(t, e.register(testRedirect), 201)
	}
	if rec := e.register(testRedirect); rec.Code != 429 {
		t.Errorf("註冊限流: %d", rec.Code)
	}
	for range oauthTokenLimit {
		e.token(map[string]string{"grant_type": "x"})
	}
	if rec := e.token(map[string]string{}); rec.Code != 429 {
		t.Errorf("token 限流: %d", rec.Code)
	}
	for range mcpIPLimit {
		e.rpc("", "ping", `{}`)
	}
	if rec := e.rpc("", "ping", `{}`); rec.Code != 429 {
		t.Errorf("mcp 限流: %d", rec.Code)
	}
}

// 沒啟用(正式環境)時全部 404
func TestOAuthDisabled(t *testing.T) {
	e := newOAuthEnv(t, Config{})
	for _, p := range []string{"/mcp", "/.well-known/oauth-authorization-server", "/api/oauth/connections"} {
		if rec := e.do(req{method: "GET", path: p}); rec.Code != 404 {
			t.Errorf("%s: %d", p, rec.Code)
		}
	}
	if rec := e.register(testRedirect); rec.Code != 404 {
		t.Errorf("register: %d", rec.Code)
	}
}

func TestGitSandboxLimits(t *testing.T) {
	g := newGitSandboxes()
	var cancels []func()
	for range gitMaxPages {
		_, _, cancel, ok := g.subscribe("u", "")
		if !ok {
			t.Fatal("subscribe")
		}
		cancels = append(cancels, cancel)
	}
	if _, _, _, ok := g.subscribe("u", ""); ok {
		t.Error("同一帳號的頁面數要有上限")
	}
	g.mu.Lock()
	for i := range gitMaxSandboxes + 10 {
		g.doc(fmt.Sprint("x", i), "")
	}
	n := len(g.docs)
	g.mu.Unlock()
	if n > gitMaxSandboxes || !g.watching("u", "") {
		t.Errorf("上限: %d,有人在用的不能丟", n)
	}
	for _, c := range cancels {
		c()
	}
	g.mu.Lock()
	for _, d := range g.docs {
		d.used = time.Now().Add(-gitIdleTTL - time.Minute)
	}
	g.doc("new", "")
	n = len(g.docs)
	g.mu.Unlock()
	if n != 1 {
		t.Errorf("閒置清除後剩 %d", n)
	}
}

// 指定的對外網址:Host 完全相符才接受,組出來的是 https;其他非本機 Host 照樣拒絕
func TestMCPPublicURL(t *testing.T) {
	s := &Server{cfg: Config{MCPPublicURL: "https://box.example.ts.net:8443"}}
	for host, want := range map[string]string{
		"box.example.ts.net:8443": "https://box.example.ts.net:8443",
		"localhost:8191":          "http://localhost:8191",
		"box.example.ts.net":      "",
		"evil.example.com:8443":   "",
	} {
		r := httptest.NewRequest(http.MethodGet, "http://x/", nil)
		r.Host = host
		base, ok := s.publicBase(r)
		if base != want || ok != (want != "") {
			t.Errorf("%s: %q %v, want %q", host, base, ok, want)
		}
	}
}

// CLI 權杖(evoleap login)不能打 /mcp:401 invalid_token;OAuth 權杖照常可用
func TestMCPRejectsCliToken(t *testing.T) {
	e := newOAuthEnv(t, Config{MCP: true, AdminEmails: "boss@example.com"})
	boss := e.googleCookie(t, "boss@example.com")
	cli := cliToken(t, e.adminEnv, boss)
	for _, body := range []struct{ method, params string }{{"initialize", `{}`}, {"tools/list", `{}`}, {"tools/call", `{"name":"practice_current_lesson","arguments":{}}`}} {
		rec := e.rpc(cli, body.method, body.params)
		if rec.Code != http.StatusUnauthorized || !strings.Contains(rec.Header().Get("WWW-Authenticate"), `error="invalid_token"`) {
			t.Errorf("CLI 權杖 %s: %d %s", body.method, rec.Code, rec.Header().Get("WWW-Authenticate"))
		}
	}
	if rec := e.do(req{method: "GET", path: "/mcp", header: map[string]string{"Authorization": "Bearer " + cli, "Accept": "text/event-stream"}}); rec.Code != http.StatusUnauthorized {
		t.Errorf("CLI 權杖開 SSE: %d", rec.Code)
	}
	// 同一個管理員用 OAuth 授權的權杖仍可用
	_, access, _ := e.grant(t, boss)
	if rec := e.rpc(access, "ping", `{}`); rec.Code != http.StatusOK {
		t.Errorf("OAuth 權杖: %d %s", rec.Code, rec.Body)
	}
}

// 明確設定對外網址:metadata、resource、WWW-Authenticate 都用它;Host 不符被拒;未設定時 Host 不是本機一律拒絕
func TestMCPPublicBaseConfig(t *testing.T) {
	const pub = "https://box.example.ts.net:8443"
	const pubHost = "box.example.ts.net:8443"
	on := newOAuthEnv(t, Config{MCP: true, MCPPublicURL: pub})
	m := jsonOf(t, on.do(req{method: "GET", path: "/.well-known/oauth-protected-resource/mcp", host: pubHost}), 200)
	if m["resource"] != pub+"/mcp" || fmt.Sprint(m["authorization_servers"]) != "["+pub+"]" {
		t.Errorf("resource metadata: %v", m)
	}
	meta := jsonOf(t, on.do(req{method: "GET", path: "/.well-known/oauth-authorization-server", host: pubHost}), 200)
	if meta["issuer"] != pub || meta["token_endpoint"] != pub+"/oauth/token" || meta["registration_endpoint"] != pub+"/oauth/register" {
		t.Errorf("server metadata: %v", meta)
	}
	rec := on.do(req{method: "POST", path: "/mcp", host: pubHost, body: `{}`, contentType: "application/json"})
	if rec.Code != 401 || !strings.Contains(rec.Header().Get("WWW-Authenticate"), `resource_metadata="`+pub+`/.well-known/`) {
		t.Errorf("challenge: %d %s", rec.Code, rec.Header().Get("WWW-Authenticate"))
	}
	// 對外網址的 Origin 才算同源;本機的 Origin 打對外網址是跨站
	if rec := on.do(req{method: "POST", path: "/mcp", host: pubHost, body: `{}`, contentType: "application/json", header: map[string]string{"Origin": testBase}}); rec.Code != 403 {
		t.Errorf("對外網址收到本機 Origin: %d", rec.Code)
	}
	for _, host := range []string{"evil.example.com", "evil.example.com:8443", "box.example.ts.net", "box.example.ts.net:9999"} {
		for _, p := range []string{"/mcp", "/.well-known/oauth-authorization-server", "/.well-known/oauth-protected-resource"} {
			if rec := on.do(req{method: "GET", path: p, host: host}); rec.Code != 403 {
				t.Errorf("Host %s %s: %d", host, p, rec.Code)
			}
		}
	}
	// 設了對外網址,本機位址照常可用,基底網址仍是本機的
	if m := jsonOf(t, on.do(req{method: "GET", path: "/.well-known/oauth-protected-resource"}), 200); m["resource"] != testBase+"/mcp" {
		t.Errorf("本機: %v", m)
	}
	// 授權時 resource 要和請求的基底網址一致:對外網址上要求本機的 resource 被拒
	id := on.client(t)
	p := authorizeValues(id)
	if rec := on.do(req{method: "GET", path: "/api/oauth/authorize?" + query(p), host: pubHost, cookie: on.member(t, "amy@example.com")}); rec.Code != 400 {
		t.Errorf("對外網址收到本機 resource: %d", rec.Code)
	}

	// 沒設定:對外網址的 Host 一律拒絕
	off := newOAuthEnv(t, Config{MCP: true})
	if rec := off.do(req{method: "GET", path: "/.well-known/oauth-authorization-server", host: pubHost}); rec.Code != 403 {
		t.Errorf("未設定: %d", rec.Code)
	}
	if m := jsonOf(t, off.do(req{method: "GET", path: "/.well-known/oauth-authorization-server"}), 200); m["issuer"] != testBase {
		t.Errorf("未設定的本機: %v", m)
	}
}

func (e oauthEnv) toolNames(t *testing.T, access string) []string {
	t.Helper()
	list := jsonOf(t, e.rpc(access, "tools/list", `{}`), http.StatusOK)["result"].(map[string]any)["tools"].([]any)
	var out []string
	for _, x := range list {
		out = append(out, x.(map[string]any)["name"].(string))
		if x.(map[string]any)["inputSchema"] == nil {
			t.Errorf("缺 inputSchema: %v", x)
		}
	}
	return out
}

// Cloud Run 模式:只認設定的對外網址,本機位址、其他 Host、偽造的 X-Forwarded-* 全部 403;Origin 必須等於基底網址
func TestMCPCloudRunMode(t *testing.T) {
	const pub = "https://evoleap.example"
	const pubHost = "evoleap.example"
	on := newOAuthEnv(t, Config{MCP: true, CloudRun: true, MCPPublicURL: pub})
	m := jsonOf(t, on.do(req{method: "GET", path: "/.well-known/oauth-protected-resource/mcp", host: pubHost}), 200)
	if m["resource"] != pub+"/mcp" || fmt.Sprint(m["authorization_servers"]) != "["+pub+"]" {
		t.Errorf("resource metadata: %v", m)
	}
	meta := jsonOf(t, on.do(req{method: "GET", path: "/.well-known/oauth-authorization-server", host: "EvoLeap.Example"}), 200)
	if meta["issuer"] != pub || meta["authorization_endpoint"] != pub+"/connect/mcp" {
		t.Errorf("server metadata: %v", meta)
	}
	for _, host := range []string{"localhost:8190", "127.0.0.1:8080", "[::1]:8080", "localhost", "evil.example", "evoleap.example:8443", "shuttle-server-abc.a.run.app"} {
		for _, p := range []string{"/mcp", "/.well-known/oauth-authorization-server", "/.well-known/oauth-protected-resource"} {
			// 偽造的轉送標頭也不能讓 Host 通過
			rec := on.do(req{method: "GET", path: p, host: host, header: map[string]string{"X-Forwarded-Host": pubHost, "X-Forwarded-Proto": "https"}})
			if rec.Code != 403 {
				t.Errorf("Host %s %s: %d", host, p, rec.Code)
			}
		}
		if rec := on.do(req{method: "POST", path: "/oauth/register", host: host, body: `{}`, contentType: "application/json"}); rec.Code != 403 {
			t.Errorf("Host %s register: %d", host, rec.Code)
		}
	}
	// 設定值的 Host + 偽造的 Origin:/mcp 403;Origin 等於基底網址才往下走(沒權杖 → 401)
	post := func(origin string) int {
		h := map[string]string{}
		if origin != "" {
			h["Origin"] = origin
		}
		return on.do(req{method: "POST", path: "/mcp", host: pubHost, body: `{}`, contentType: "application/json", header: h}).Code
	}
	if c := post("http://evoleap.example"); c != 403 {
		t.Errorf("http Origin: %d", c)
	}
	if c := post("https://evil.example"); c != 403 {
		t.Errorf("跨站 Origin: %d", c)
	}
	if c := post(pub); c != 401 {
		t.Errorf("同源 Origin: %d", c)
	}
	if c := post(""); c != 401 {
		t.Errorf("無 Origin: %d", c)
	}
}

// Cloud Run 上沒啟用(MCP=false,main 在沒設對外網址時就是這樣):所有端點 404
func TestMCPCloudRunDisabled(t *testing.T) {
	off := newOAuthEnv(t, Config{CloudRun: true})
	for _, p := range []string{"/mcp", "/.well-known/oauth-authorization-server", "/.well-known/oauth-protected-resource"} {
		if rec := off.do(req{method: "GET", path: p, host: "evoleap.example"}); rec.Code != 404 {
			t.Errorf("%s: %d", p, rec.Code)
		}
	}
	if rec := off.do(req{method: "POST", path: "/oauth/token", host: "evoleap.example"}); rec.Code != 404 {
		t.Errorf("token: %d", rec.Code)
	}
}

// CloudRun 模式但沒設 MCPPublicURL(不應發生,main 不會這樣開):每個端點都 403,不退回本機位址
func TestMCPCloudRunWithoutPublicURL(t *testing.T) {
	e := newOAuthEnv(t, Config{MCP: true, CloudRun: true})
	if rec := e.do(req{method: "GET", path: "/.well-known/oauth-authorization-server"}); rec.Code != 403 {
		t.Errorf("localhost: %d", rec.Code)
	}
}

// CSRF 金鑰:有 secret 就固定(多實例一致)且不等於 secret 本身;沒有就每次不同
func TestCSRFKeyFor(t *testing.T) {
	a, b := csrfKeyFor("s1"), csrfKeyFor("s1")
	if !bytes.Equal(a, b) || len(a) != 32 || bytes.Equal(a, []byte("s1")) {
		t.Error("同一個 secret 應導出相同的 32 byte 金鑰")
	}
	if bytes.Equal(a, csrfKeyFor("s2")) {
		t.Error("不同 secret 應不同")
	}
	if bytes.Equal(csrfKeyFor(""), csrfKeyFor("")) {
		t.Error("沒有 secret 時應隨機")
	}
}

// 限流用的來源 IP:只取最後一筆 X-Forwarded-For(Google 前端附加的),用戶端自帶的前面幾筆不採信
func TestClientIPForwardedFor(t *testing.T) {
	r := httptest.NewRequest(http.MethodGet, "/", nil)
	r.RemoteAddr = "169.254.8.129:5555"
	r.Header.Set("X-Forwarded-For", "6.6.6.6, 1.2.3.4")
	if got := clientIP(r); got != "1.2.3.4" {
		t.Errorf("clientIP = %q", got)
	}
	r.Header.Del("X-Forwarded-For")
	if got := clientIP(r); got != "169.254.8.129" {
		t.Errorf("沒有 XFF: %q", got)
	}
}

// Gemini 一次註冊 6 個 Google 中繼網址;超過上限才拒絕
func TestOAuthRegisterManyRedirects(t *testing.T) {
	e := newOAuthEnv(t, Config{MCP: true})
	mk := func(n int) []string {
		out := make([]string, n)
		for i := range out {
			out[i] = fmt.Sprintf("https://oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-%d", i)
		}
		return out
	}
	if rec := e.registerFrom("10.1.0.1", mk(6)...); rec.Code != 201 {
		t.Fatalf("6 個 redirect_uri 應該通過,拿到 %d:%s", rec.Code, rec.Body.String())
	}
	if rec := e.registerFrom("10.1.0.2", mk(maxRedirectURIs)...); rec.Code != 201 {
		t.Fatalf("%d 個 redirect_uri 應該通過,拿到 %d", maxRedirectURIs, rec.Code)
	}
	if rec := e.registerFrom("10.1.0.3", mk(maxRedirectURIs+1)...); rec.Code != 400 {
		t.Fatalf("超過上限應該 400,拿到 %d", rec.Code)
	}
}

// Gemini 的 state 很長(加密內容);到上限內都要放行,超過才拒絕
func TestOAuthAuthorizeLongState(t *testing.T) {
	e := newOAuthEnv(t, Config{MCP: true})
	cookie := e.member(t, "amy@example.com")
	for _, c := range []struct {
		n    int
		code int
	}{{2000, 200}, {maxStateLen, 200}, {maxStateLen + 1, 400}} {
		params := authorizeValues(e.client(t))
		params["state"] = strings.Repeat("s", c.n)
		if rec := e.do(req{method: "GET", path: "/api/oauth/authorize?" + query(params), cookie: cookie}); rec.Code != c.code {
			t.Errorf("state %d 字:想要 %d,拿到 %d", c.n, c.code, rec.Code)
		}
	}
}
