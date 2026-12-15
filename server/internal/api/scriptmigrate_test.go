package api

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
)

// 腳本遷移對帳:只給管理員;GET 唯讀(未遷移時 ok=false),POST migrate 投影後一致,POST model-reset 清空新表
func TestScriptMigrateCheck(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	amy := registerCookie(t, env.h, "amy@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	if err := env.st.PutScript(t.Context(), "boss@example.com", "lab/x.json", "", "", []byte(`{"steps":[]}`)); err != nil {
		t.Fatal(err)
	}
	type report struct {
		OK      bool
		Summary struct{ Scripts, LegacyScripts int }
		Missing struct {
			Count int
			Items []any
		} `json:"missingInNew"`
	}
	get := func(method, path string) (report, string) {
		t.Helper()
		rec := call(env.h, method, path, "", boss)
		if rec.Code != http.StatusOK {
			t.Fatalf("管理員 %s %s: %d %s", method, path, rec.Code, rec.Body)
		}
		var r report
		if err := json.Unmarshal(rec.Body.Bytes(), &r); err != nil {
			t.Fatal(err)
		}
		return r, rec.Body.String()
	}

	for _, c := range []struct{ method, path string }{
		{http.MethodGet, "/api/admin/script-migrate-check"}, {http.MethodPost, "/api/admin/script-migrate"}, {http.MethodPost, "/api/admin/script-model-reset"},
	} {
		if rec := call(env.h, c.method, c.path, "", nil); rec.Code != http.StatusUnauthorized && rec.Code != http.StatusForbidden {
			t.Errorf("訪客 %s: %d", c.path, rec.Code)
		}
		if rec := call(env.h, c.method, c.path, "", amy); rec.Code != http.StatusForbidden {
			t.Errorf("會員 %s: %d", c.path, rec.Code)
		}
	}
	if r, _ := get(http.MethodGet, "/api/admin/script-migrate-check"); r.OK || r.Missing.Count != 1 || r.Summary.LegacyScripts != 1 || r.Summary.Scripts != 0 {
		t.Errorf("未遷移: %+v", r)
	}
	if r, body := get(http.MethodPost, "/api/admin/script-migrate"); !r.OK || r.Summary.Scripts != 1 || r.Missing.Items == nil || !strings.Contains(body, `"ok":true`) {
		t.Errorf("遷移後: %s", body)
	}
	if r, _ := get(http.MethodGet, "/api/admin/script-migrate-check"); !r.OK {
		t.Errorf("GET 對帳: %+v", r)
	}
	if _, body := get(http.MethodPost, "/api/admin/script-model-reset"); !strings.Contains(body, `"ok":true`) {
		t.Errorf("清空: %s", body)
	}
	if r, _ := get(http.MethodGet, "/api/admin/script-migrate-check"); r.OK || r.Summary.Scripts != 0 {
		t.Errorf("清空後: %+v", r)
	}
}
