package api

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
)

// 草稿:存了不影響正式版本;只有管理員用 ?draft=1 看得到;主腳本連旁白清單一起發布;正式版本被改過就擋下
func TestScriptDrafts(t *testing.T) {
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

	expect("PUT", "/api/admin/scripts/lab/a.json", `{"v":"live"}`, boss, 200, "")
	expect("PUT", "/api/admin/script-drafts/lab/a.json", `{"v":"draft"}`, amy, 403, "")
	expect("PUT", "/api/admin/script-drafts/lab/a.json", `{"v":"draft"}`, boss, 200, `"stale":false`)
	expect("PUT", "/api/admin/script-drafts/lab/a.voice.json", `{"v":"voice"}`, boss, 200, `"new":true`)

	expect("GET", "/api/scripts/lab/a.json", "", boss, 200, "live")
	expect("GET", "/api/scripts/lab/a.json?draft=1", "", boss, 200, "draft")
	expect("GET", "/api/scripts/lab/a.json?draft=1", "", amy, 404, "")

	// 正式版本在草稿之後改過:整組都不發布
	expect("PUT", "/api/admin/scripts/lab/a.json", `{"v":"other"}`, boss, 200, "")
	expect("GET", "/api/admin/script-drafts", "", boss, 200, `"stale":true`)
	expect("POST", "/api/admin/script-publish", `{"paths":["lab/a.json"]}`, boss, 409, "lab/a.json")
	expect("GET", "/api/scripts/lab/a.voice.json", "", boss, 200, "null")

	expect("POST", "/api/admin/script-publish", `{"paths":["lab/a.json"],"force":true}`, boss, 200, "lab/a.voice.json")
	expect("GET", "/api/scripts/lab/a.json", "", boss, 200, "draft")
	expect("GET", "/api/scripts/lab/a.voice.json", "", boss, 200, "voice")
	expect("GET", "/api/admin/script-drafts", "", boss, 200, `"drafts":[]`)

	// 丟掉草稿不影響正式版本
	expect("PUT", "/api/admin/script-drafts/lab/a.json", `{"v":"x"}`, boss, 200, "")
	expect("DELETE", "/api/admin/script-drafts/lab/a.json", "", boss, 200, "")
	expect("DELETE", "/api/admin/script-drafts/lab/a.json", "", boss, 404, "")
	expect("GET", "/api/scripts/lab/a.json?draft=1", "", boss, 200, "draft")

	// 草稿指定的課不存在
	expect("PUT", "/api/admin/script-drafts/lab/b.json?course=software&lesson=nope", `{}`, boss, 400, "")
	// 刪除已發布版本:只有管理員;刪過再刪回 404
	expect("DELETE", "/api/admin/scripts/lab/a.json", "", amy, 403, "")
	expect("DELETE", "/api/admin/scripts/lab/a.json", "", boss, 200, "")
	expect("DELETE", "/api/admin/scripts/lab/a.json", "", boss, 404, "")
	expect("GET", "/api/scripts/lab/a.json", "", boss, 404, "")
}

// 依 script id 刪除:兩份都有時依路徑刪回 400 並列出 id、都不刪;by-id 只刪那一份;companion 要 force;匯出每筆有 scriptId
func TestAdminScriptDeleteByID(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	expect := func(method, url, body string, code int, contains string) string {
		t.Helper()
		rec := call(env.h, method, url, body, boss)
		if rec.Code != code || !strings.Contains(rec.Body.String(), contains) {
			t.Fatalf("%s %s: %d %s(要 %d、含 %q)", method, url, rec.Code, rec.Body, code, contains)
		}
		return rec.Body.String()
	}
	expect("PUT", "/api/admin/scripts/kids/d.json?course=kids&lesson=0.1", `{"a":1}`, 200, "")
	insertStudioFileRaw(t, "kids/d.json", `{"a":1}`, "scstudio0001")
	var exp struct {
		Files []struct{ Source, Path, ScriptID string }
	}
	if err := json.Unmarshal([]byte(expect("GET", "/api/admin/script-export", "", 200, "scriptId")), &exp); err != nil {
		t.Fatal(err)
	}
	ids := map[string]string{}
	for _, f := range exp.Files {
		if f.ScriptID == "" {
			t.Fatalf("匯出沒有 scriptId: %+v", f)
		}
		ids[f.Source+":"+f.Path] = f.ScriptID
	}
	lid, sid := ids["lesson:kids/d.json"], ids["studio:kids/d.json"]
	if lid == "" || sid != "scstudio0001" {
		t.Fatalf("ids = %v", ids)
	}
	expect("DELETE", "/api/admin/scripts/kids/d.json", "", 400, sid)
	expect("DELETE", "/api/admin/scripts/by-id/"+sid, "", 200, "deleted")
	expect("DELETE", "/api/admin/scripts/by-id/"+sid, "", 404, "")
	expect("GET", "/api/scripts/kids/d.json", "", 200, `"a"`)
	expect("DELETE", "/api/admin/scripts/by-id/"+lid, "", 200, "deleted")
	expect("GET", "/api/scripts/kids/d.json", "", 404, "")

	// 旁白清單:主腳本還是那一課的 script 時要 force
	expect("PUT", "/api/admin/scripts/kids/e.json?course=kids&lesson=0.1", `{}`, 200, "")
	expect("PUT", "/api/admin/scripts/kids/e.voice.json?course=kids&lesson=0.1", `{}`, 200, "")
	expect("PATCH", "/api/admin/courses/kids/lessons/0.1", `{"script":"kids/e.json"}`, 200, "")
	var exp2 struct {
		Files []struct{ Path, ScriptID string }
	}
	json.Unmarshal([]byte(expect("GET", "/api/admin/script-export", "", 200, "")), &exp2)
	var vid string
	for _, f := range exp2.Files {
		if f.Path == "kids/e.voice.json" {
			vid = f.ScriptID
		}
	}
	expect("DELETE", "/api/admin/scripts/by-id/"+vid, "", 400, "force")
	expect("DELETE", "/api/admin/scripts/by-id/"+vid+"?force=1", "", 200, "deleted")
}
