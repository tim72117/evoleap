package api

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"github.com/tim72117/evoleap/internal/store"
)

func TestScenerySetReadAnonymous(t *testing.T) {
	st, err := store.Connect(filepath.Join(t.TempDir(), "s.db"))
	if err != nil {
		t.Fatal(err)
	}
	h := New(Config{Store: st}).Routes()
	rec := call(h, http.MethodGet, "/api/scenery-sets/park@1", "", nil)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Header().Get("Cache-Control"), "immutable") || !strings.Contains(rec.Body.String(), `"schemaVersion":1`) {
		t.Fatalf("park@1: %d %s", rec.Code, rec.Header().Get("Cache-Control"))
	}
	for _, path := range []string{"/api/scenery-sets/park@9", "/api/scenery-sets/park", "/api/scenery-sets/nope@1"} {
		if rec := call(h, http.MethodGet, path, "", nil); rec.Code != http.StatusNotFound || !strings.Contains(rec.Body.String(), "scenery_set_not_found") {
			t.Fatalf("%s: %d %s", path, rec.Code, rec.Body.String())
		}
	}
	if rec := call(h, http.MethodGet, "/api/scenery-sets", "", nil); rec.Code != http.StatusOK || strings.Count(rec.Body.String(), `"official"`) != 4 {
		t.Fatalf("list: %d %s", rec.Code, rec.Body.String())
	}
}

const apiSet = `{"sky":"#000000","ground":"none","layers":[],"props":[]}`

func TestScenerySetWriteAPI(t *testing.T) {
	env := newAdminEnv(t, "boss@x.io")
	admin, member := env.googleCookie(t, "boss@x.io"), env.googleCookie(t, "m@x.io")
	body := `{"title":"t","content":` + apiSet + `}`
	if rec := call(env.h, http.MethodPost, "/api/scenery-sets", body, nil); rec.Code != http.StatusUnauthorized {
		t.Fatalf("匿名建立: %d", rec.Code)
	}
	rec := call(env.h, http.MethodPost, "/api/scenery-sets", body, member)
	var made store.ScenerySetVersion
	if rec.Code != http.StatusCreated || json.Unmarshal(rec.Body.Bytes(), &made) != nil {
		t.Fatalf("建立: %d %s", rec.Code, rec.Body.String())
	}
	path := "/api/scenery-sets/" + made.ID
	expect := func(method, p, body string, cookie *http.Cookie, code int, want string) {
		t.Helper()
		if rec := call(env.h, method, p, body, cookie); rec.Code != code || !strings.Contains(rec.Body.String(), want) {
			t.Fatalf("%s %s: %d %s", method, p, rec.Code, rec.Body.String())
		}
	}
	// 私人的只有自己讀得到、不快取
	expect(http.MethodGet, path+"@1", "", nil, http.StatusNotFound, "scenery_set_not_found")
	expect(http.MethodGet, path+"@1", "", admin, http.StatusNotFound, "scenery_set_not_found")
	if cc := call(env.h, http.MethodGet, path+"@1", "", member).Header().Get("Cache-Control"); cc != "private, no-store" {
		t.Fatal(cc)
	}
	expect(http.MethodPost, path+"/versions", `{"baseVersion":1,"patch":{"sky":"#111111"}}`, member, http.StatusOK, `"version":2`)
	expect(http.MethodPost, path+"/versions", `{"baseVersion":1,"patch":{"sky":"#222222"}}`, member, http.StatusConflict, "version_conflict")
	expect(http.MethodPost, path+"/versions", `{"baseVersion":2,"patch":{"sky":"red"}}`, member, http.StatusBadRequest, "invalid_scenery_set")
	expect(http.MethodPost, "/api/scenery-sets", `{"title":"t","visibility":"official","content":`+apiSet+`}`, member, http.StatusForbidden, "forbidden")
	expect(http.MethodPatch, path, `{"archived":true}`, member, http.StatusOK, made.ID)
	expect(http.MethodPost, "/api/scenery-sets", `{"title":"t","visibility":"official","content":`+apiSet+`}`, admin, http.StatusCreated, `"official"`)
	// 不是 JSON 的 Content-Type(跨站表單)
	req := httptest.NewRequest(http.MethodPost, "/api/scenery-sets", strings.NewReader(body))
	req.Header.Set("Content-Type", "text/plain")
	req.AddCookie(member)
	rr := httptest.NewRecorder()
	env.h.ServeHTTP(rr, req)
	if rr.Code != http.StatusUnsupportedMediaType {
		t.Fatal(rr.Code)
	}
}

// 全量匯出含會員私人組:只有管理員能走;匯入端點也是。
func TestSceneryExportAdminOnly(t *testing.T) {
	env := newAdminEnv(t, "boss@x.io")
	admin, member := env.googleCookie(t, "boss@x.io"), env.googleCookie(t, "m@x.io")
	if rec := call(env.h, http.MethodPost, "/api/scenery-sets", `{"title":"私","content":`+apiSet+`}`, member); rec.Code != http.StatusCreated {
		t.Fatal(rec.Code, rec.Body.String())
	}
	for _, c := range []struct{ method, path, body string }{
		{http.MethodGet, "/api/admin/scenery-export", ""},
		{http.MethodPost, "/api/admin/scenery-import", `{"sets":[]}`},
	} {
		if rec := call(env.h, c.method, c.path, c.body, nil); rec.Code != http.StatusUnauthorized {
			t.Errorf("匿名 %s: %d", c.path, rec.Code)
		}
		if rec := call(env.h, c.method, c.path, c.body, member); rec.Code != http.StatusForbidden {
			t.Errorf("會員 %s: %d", c.path, rec.Code)
		}
	}
	rec := call(env.h, http.MethodGet, "/api/admin/scenery-export", "", admin)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"title":"私"`) {
		t.Fatal(rec.Code, rec.Body.String())
	}
}

func TestScenerySetWriteRateLimit(t *testing.T) {
	env := newAdminEnv(t, "boss@x.io")
	member := env.googleCookie(t, "m@x.io")
	var last int
	for range sceneryWriteLimit + 1 {
		last = call(env.h, http.MethodPost, "/api/scenery-sets", `{}`, member).Code
	}
	if last != http.StatusTooManyRequests {
		t.Fatal(last)
	}
}
