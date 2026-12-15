package api

import (
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/tim72117/evoleap/internal/auth"
	"github.com/tim72117/evoleap/internal/store"
)

func TestLocalImport(t *testing.T) {
	dir := t.TempDir()
	st := openTestStore(t)
	signer := auth.NewSigner("test-secret", time.Hour)
	// 備份要跟測試用的資料庫同一種:SQLite 用 VACUUM INTO;Postgres(TEST_DATABASE_URL)用 pg_dump,
	// PATH 上沒有就用 TEST_PG_CONTAINER 指的 Docker 容器,兩者都沒有就跳過要備份的部分。
	dsn, canBackup := filepath.Join(dir, "x.db"), true
	if pg := os.Getenv("TEST_DATABASE_URL"); pg != "" {
		dsn = pg
		_, err := exec.LookPath("pg_dump")
		canBackup = err == nil || os.Getenv("TEST_PG_CONTAINER") != ""
	}
	local, err := store.NewLocalDB(dsn, filepath.Join(dir, "backups"), os.Getenv("TEST_PG_CONTAINER"))
	if err != nil {
		t.Fatal(err)
	}
	env := adminEnv{st: st, signer: signer, h: New(Config{Store: st, Signer: signer, AdminEmails: "boss@example.com", LocalImport: local}).Routes()}
	admin := env.googleCookie(t, "boss@example.com")
	const body = `{"courses":[{"id":"c","title":"課","access":"free","units":[]}],"files":[{"source":"studio","path":"demo/a.json","content":"{}"}],"drafts":[]}`

	send := func(h http.Handler, cookie *http.Cookie, change func(*http.Request)) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodPost, "http://localhost:8190/api/admin/local-import", strings.NewReader(body))
		req.RemoteAddr = "127.0.0.1:50000"
		req.Header.Set("Content-Type", "application/json")
		if cookie != nil {
			req.AddCookie(cookie)
		}
		if change != nil {
			change(req)
		}
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		return rec
	}
	expect := func(name string, rec *httptest.ResponseRecorder, want int) {
		t.Helper()
		if rec.Code != want {
			t.Errorf("%s: %d %s, want %d", name, rec.Code, rec.Body, want)
		}
	}

	expect("沒開本機匯入", send(New(Config{Store: st, Signer: signer, OpenAdmin: true}).Routes(), nil, nil), http.StatusNotFound)
	expect("沒登入", send(env.h, nil, nil), http.StatusUnauthorized)
	expect("不是管理員", send(env.h, env.googleCookie(t, "other@example.com"), nil), http.StatusForbidden)
	expect("別台電腦", send(env.h, admin, func(r *http.Request) { r.RemoteAddr = "192.168.1.5:1" }), http.StatusForbidden)
	expect("別的 Host", send(env.h, admin, func(r *http.Request) { r.Host = "evil.example.com" }), http.StatusForbidden)
	expect("網頁送的", send(env.h, admin, func(r *http.Request) { r.Header.Set("Origin", "http://evil.example.com") }), http.StatusForbidden)
	expect("不是 JSON", send(env.h, admin, func(r *http.Request) { r.Header.Set("Content-Type", "text/plain") }), http.StatusUnsupportedMediaType)

	if !canBackup {
		t.Skip("Postgres 沒有 pg_dump 也沒有 TEST_PG_CONTAINER,略過要備份的部分")
	}
	expect("管理員", send(env.h, admin, nil), http.StatusOK)
	backups, _ := os.ReadDir(filepath.Join(dir, "backups"))
	if len(backups) != 1 {
		t.Errorf("要有一份備份: %v", backups)
	}
	expect("登入還有效", send(env.h, admin, nil), http.StatusOK)
}
