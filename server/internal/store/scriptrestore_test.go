package store

import (
	"context"
	"encoding/json"
	"os"
	"testing"
)

// 在還原的正式站資料副本(scratch 資料庫)上跑完整遷移與對帳,印出報告摘要:
//
//	SCRIPT_RESTORE_DSN='postgres://postgres:pw@127.0.0.1:55433/scratch_restore?sslmode=disable' go test ./internal/store -run ScriptMigrateRestored -v
//
// 沒設就略過;連線字串要含 scratch(會跑 AutoMigrate 與遷移,只能是拋棄式副本)。
func TestScriptMigrateRestoredCopy(t *testing.T) {
	dsn := os.Getenv("SCRIPT_RESTORE_DSN")
	if dsn == "" {
		t.Skip("沒設 SCRIPT_RESTORE_DSN")
	}
	if !scratchDSN(dsn) {
		t.Skip("SCRIPT_RESTORE_DSN 不是拋棄式副本(主機要是本機、資料庫名稱要是 scratch_* 或 test_*),略過")
	}
	st, err := Connect(dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	ctx := context.Background()
	show := func(label string, r ScriptCheckReport) {
		b, _ := json.MarshalIndent(map[string]any{"ok": r.OK, "summary": r.Summary, "duplicatePaths": r.DuplicatePaths.Count, "orphanTracks": r.OrphanTracks.Count, "staleTracks": r.StaleTracks.Count}, "", " ")
		t.Logf("%s:\n%s", label, b)
	}
	r0, err := st.ScriptMigrationCheck(ctx)
	if err != nil {
		t.Fatal(err)
	}
	show("遷移前", r0)
	if err := st.MigrateScripts(ctx); err != nil {
		t.Fatal(err)
	}
	r1, err := st.ScriptMigrationCheck(ctx)
	if err != nil {
		t.Fatal(err)
	}
	show("遷移後", r1)
	snap1 := shadowSnapshot(t, st.db)
	if err := st.MigrateScripts(ctx); err != nil {
		t.Fatal(err)
	}
	if shadowSnapshot(t, st.db) != snap1 {
		t.Error("重複執行結果不同")
	}
	if !r1.OK {
		b, _ := json.MarshalIndent(r1, "", " ")
		t.Errorf("遷移錯誤:%s", b)
	}
	if os.Getenv("SCRIPT_RESTORE_DUMP") != "" {
		b, _ := json.MarshalIndent(r1, "", " ")
		_ = os.WriteFile(os.Getenv("SCRIPT_RESTORE_DUMP"), b, 0o644)
	}
}
