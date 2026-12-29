package api

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/tim72117/evoleap/internal/auth"
)

func newTestServer(t *testing.T) http.Handler {
	t.Helper()
	st := openTestStore(t)
	return New(Config{Store: st, Signer: auth.NewSigner("test-secret", time.Hour)}).Routes()
}

// call 送出請求;body 非空時以 JSON 送出,並帶上 cookie。
func call(h http.Handler, method, path, body string, cookie *http.Cookie) *httptest.ResponseRecorder {
	if needsLiveProject(path) {
		path = withLiveProject(path, liveTestProject(h, cookie, nil))
	}
	return callRaw(h, method, path, body, cookie)
}

// needsLiveProject 判斷這個路徑是不是要帶 ?project= 的即時腳本端點(沒帶 project 的測試請求自動補上該使用者的第一個專案;
// 要測「沒帶 project」就用 callRaw)。
func needsLiveProject(path string) bool {
	p := path
	if i := strings.IndexByte(p, '?'); i >= 0 {
		if strings.Contains(p[i:], "project=") {
			return false
		}
		p = p[:i]
	}
	return strings.HasPrefix(p, "/api/live-script") && p != "/api/live-script/auth" || p == "/api/live-project"
}

func withLiveProject(path, id string) string {
	if strings.Contains(path, "?") {
		return path + "&project=" + id
	}
	return path + "?project=" + id
}

// liveTestProject 回這個使用者的第一個專案 id,沒有就建一個(用 cookie 或 headers 認人)。
func liveTestProject(h http.Handler, cookie *http.Cookie, headers map[string]string) string {
	list := func() []struct {
		ID string `json:"id"`
	} { var out struct {
		Items []struct {
			ID string `json:"id"`
		} `json:"items"`
	}; req := httptest.NewRequest(http.MethodGet, "/api/live-projects", nil); if cookie != nil {
		req.AddCookie(cookie)
	}; for k, v := range headers {
		req.Header.Set(k, v)
	}; rec := httptest.NewRecorder(); h.ServeHTTP(rec, req); _ = json.Unmarshal(rec.Body.Bytes(), &out); return out.Items }
	if items := list(); len(items) > 0 {
		return items[0].ID
	}
	req := httptest.NewRequest(http.MethodPost, "/api/live-projects", strings.NewReader(`{}`))
	req.Header.Set("Content-Type", "application/json")
	if cookie != nil {
		req.AddCookie(cookie)
	}
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	h.ServeHTTP(httptest.NewRecorder(), req)
	if items := list(); len(items) > 0 {
		return items[0].ID
	}
	return ""
}

// callRaw 同 call,但不自動補 ?project=。
func callRaw(h http.Handler, method, path, body string, cookie *http.Cookie) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	if cookie != nil {
		req.AddCookie(cookie)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

// callHeader 同 call,但帶自訂標頭(例如 evoleap CLI 的 Authorization: Bearer)而不是 cookie
func callHeader(h http.Handler, method, path, body string, headers map[string]string) *httptest.ResponseRecorder {
	if needsLiveProject(path) {
		path = withLiveProject(path, liveTestProject(h, nil, headers))
	}
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func sessionFrom(t *testing.T, rec *httptest.ResponseRecorder) *http.Cookie {
	t.Helper()
	for _, c := range rec.Result().Cookies() {
		if c.Name == sessionCookie {
			if !c.HttpOnly {
				t.Error("session cookie is not HttpOnly")
			}
			return c
		}
	}
	t.Fatalf("no %s cookie in response (status %d, body %s)", sessionCookie, rec.Code, rec.Body)
	return nil
}

func TestHealth(t *testing.T) {
	rec := call(newTestServer(t), http.MethodGet, "/api/health", "", nil)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"ok"`) {
		t.Fatalf("health: %d %s", rec.Code, rec.Body)
	}
}

func TestPasswordAuthFlow(t *testing.T) {
	h := newTestServer(t)

	if rec := call(h, http.MethodGet, "/api/me", "", nil); rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"user":null`) {
		t.Fatalf("me before login: %d %s", rec.Code, rec.Body)
	}

	rec := call(h, http.MethodPost, "/api/auth/register", `{"email":" Amy@Example.com ","password":"secret123","name":"Amy"}`, nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("register: %d %s", rec.Code, rec.Body)
	}
	cookie := sessionFrom(t, rec)

	rec = call(h, http.MethodGet, "/api/me", "", cookie)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"email":"amy@example.com"`) {
		t.Fatalf("me after register: %d %s", rec.Code, rec.Body)
	}
	// password 只是「有沒有設定密碼」的布林,不能出現密碼本身或雜湊
	if strings.Contains(rec.Body.String(), `"password":"`) || strings.Contains(rec.Body.String(), "hash") || strings.Contains(rec.Body.String(), "secret123") {
		t.Fatal("me response leaks password fields")
	}

	if rec := call(h, http.MethodPost, "/api/auth/register", `{"email":"amy@example.com","password":"another123"}`, nil); rec.Code != http.StatusConflict {
		t.Fatalf("duplicate register: %d", rec.Code)
	}
	if rec := call(h, http.MethodPost, "/api/auth/login", `{"email":"amy@example.com","password":"wrong-pass"}`, nil); rec.Code != http.StatusUnauthorized {
		t.Fatalf("wrong password: %d", rec.Code)
	}
	if rec := call(h, http.MethodPost, "/api/auth/login", `{"email":"nobody@example.com","password":"secret123"}`, nil); rec.Code != http.StatusUnauthorized {
		t.Fatalf("unknown email: %d", rec.Code)
	}

	rec = call(h, http.MethodPost, "/api/auth/login", `{"email":"AMY@example.com","password":"secret123"}`, nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("login: %d %s", rec.Code, rec.Body)
	}
	sessionFrom(t, rec)

	rec = call(h, http.MethodPost, "/api/auth/logout", "", cookie)
	if rec.Code != http.StatusNoContent {
		t.Fatalf("logout: %d", rec.Code)
	}
	if c := sessionFrom(t, rec); c.MaxAge >= 0 {
		t.Fatalf("logout cookie MaxAge = %d, want < 0", c.MaxAge)
	}
}

func TestRegisterValidation(t *testing.T) {
	h := newTestServer(t)
	cases := map[string]string{
		"bad email":      `{"email":"not-an-email","password":"secret123"}`,
		"short password": `{"email":"a@example.com","password":"short"}`,
	}
	for name, body := range cases {
		if rec := call(h, http.MethodPost, "/api/auth/register", body, nil); rec.Code != http.StatusBadRequest {
			t.Errorf("%s: status %d, want 400", name, rec.Code)
		}
	}
	req := httptest.NewRequest(http.MethodPost, "/api/auth/register", strings.NewReader(`{}`))
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req) // 沒有 Content-Type: application/json
	if rec.Code != http.StatusUnsupportedMediaType {
		t.Errorf("non-JSON: status %d, want 415", rec.Code)
	}
}

func TestTamperedCookie(t *testing.T) {
	h := newTestServer(t)
	rec := call(h, http.MethodPost, "/api/auth/register", `{"email":"b@example.com","password":"secret123"}`, nil)
	c := sessionFrom(t, rec)
	c.Value += "x"
	if rec := call(h, http.MethodGet, "/api/me", "", c); !strings.Contains(rec.Body.String(), `"user":null`) {
		t.Fatalf("tampered cookie: %d", rec.Code)
	}
}

func TestGoogleDisabled(t *testing.T) {
	h := newTestServer(t)
	if rec := call(h, http.MethodGet, "/api/auth/config", "", nil); !strings.Contains(rec.Body.String(), `"googleClientId":""`) {
		t.Fatalf("config: %s", rec.Body)
	}
	if rec := call(h, http.MethodPost, "/api/auth/google", `{"credential":"x"}`, nil); rec.Code != http.StatusNotFound {
		t.Fatalf("google disabled: %d", rec.Code)
	}
}

func TestAuthDisabledWithoutStore(t *testing.T) {
	h := New(Config{}).Routes()
	if rec := call(h, http.MethodGet, "/api/health", "", nil); rec.Code != http.StatusOK {
		t.Fatalf("health: %d", rec.Code)
	}
	if rec := call(h, http.MethodGet, "/api/auth/config", "", nil); !strings.Contains(rec.Body.String(), `"enabled":false`) {
		t.Fatalf("config: %s", rec.Body)
	}
	if rec := call(h, http.MethodGet, "/api/me", "", nil); !strings.Contains(rec.Body.String(), `"user":null`) {
		t.Fatalf("me: %s", rec.Body)
	}
	for _, path := range []string{"/api/auth/register", "/api/auth/login", "/api/auth/google"} {
		if rec := call(h, http.MethodPost, path, `{}`, nil); rec.Code != http.StatusServiceUnavailable {
			t.Errorf("%s: status %d, want 503", path, rec.Code)
		}
	}
}
