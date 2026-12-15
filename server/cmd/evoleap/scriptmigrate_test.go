package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

// script migrate-check、migrate、model-reset 各打對的 API(方法與路徑)
func TestScriptMigrateCommands(t *testing.T) {
	var got []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got = append(got, r.Method+" "+r.URL.Path)
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{"ok":true}`))
	}))
	defer srv.Close()
	c := newClient(srv.URL)
	cmdScriptMigrateCheck(c, nil)
	cmdScriptMigrate(c, nil)
	cmdScriptModelReset(c, nil)
	want := []string{"GET /api/admin/script-migrate-check", "POST /api/admin/script-migrate", "POST /api/admin/script-model-reset"}
	if len(got) != len(want) {
		t.Fatalf("請求: %v", got)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Errorf("第 %d 個請求 %q,應為 %q", i, got[i], want[i])
		}
	}
}
