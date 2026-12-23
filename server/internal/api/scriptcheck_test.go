package api

import (
	"net/http"
	"strings"
	"testing"
)

// 腳本檢查 API:只有管理員;可直接給腳本內容,也可給已發布路徑
func TestScriptCheckAPI(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	amy := registerCookie(t, env.h, "amy@example.com")
	expect := func(method, url, body string, cookie *http.Cookie, code int, contains string) {
		t.Helper()
		rec := call(env.h, method, url, body, cookie)
		if rec.Code != code || !strings.Contains(rec.Body.String(), contains) {
			t.Fatalf("%s %s: %d %s(要 %d、含 %q)", method, url, rec.Code, rec.Body, code, contains)
		}
	}
	bad := `{"steps":[{"checkpoint":"c","id":"p","scenes":[{"id":"s","from":"a","to":"a","interact":true}]}]}`
	expect("GET", "/api/admin/script-check/rules", "", nil, 401, "")
	expect("GET", "/api/admin/script-check/rules", "", amy, 403, "")
	expect("GET", "/api/admin/script-check/rules", "", boss, 200, "interact-entry-flow-last")
	expect("POST", "/api/admin/script-check", `{"script":`+bad+`}`, amy, 403, "")
	expect("POST", "/api/admin/script-check", `{"script":`+bad+`}`, boss, 200, `"ok":false`)
	expect("POST", "/api/admin/script-check", `{"script":`+bad+`,"skipTags":["interactive","structure"]}`, boss, 200, `"ok":true`)
	expect("POST", "/api/admin/script-check", `{"script":`+bad+`,"tags":["typo"]}`, boss, 400, "typo")
	expect("POST", "/api/admin/script-check", `{"script":`+bad+`}`, boss, 200, "interact-entry-missing")
	legacy := `{"steps":[{"checkpoint":"c","scenes":[{"id":"s","interact":true,"trigger":["[data-t=\"af:ask:x\"]"]}]}]}`
	expect("POST", "/api/admin/script-check", `{"script":`+legacy+`,"tags":["interactive"]}`, boss, 200, "interact-entry-legacy")
	expect("POST", "/api/admin/script-check", `{"script":`+legacy+`,"tags":["interactive"]}`, boss, 200, `"ok":true`)
	expect("POST", "/api/admin/script-check", `{}`, boss, 400, "")
	expect("POST", "/api/admin/script-check", `{"script":{},"path":"a.json"}`, boss, 400, "")

	expect("PUT", "/api/admin/scripts/lab/c.json", bad, boss, 200, "")
	expect("POST", "/api/admin/script-check", `{"path":"lab/c.json","tags":["interactive"]}`, boss, 200, `"errors":1`)
	expect("POST", "/api/admin/script-check", `{"path":"lab/none.json"}`, boss, 404, "")
	expect("PUT", "/api/admin/script-drafts/lab/c.json", `{"steps":[]}`, boss, 200, "")
	expect("POST", "/api/admin/script-check", `{"path":"lab/c.json","draft":true}`, boss, 200, `"ok":true`)
}
