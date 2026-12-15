package store

import (
	"context"
	"path/filepath"
	"testing"
)

// 整份換掉課程資料:本機多的內容不見、草稿照抄(含過期狀態)、使用者資料留著;寫入失敗時完全不動
func TestReplaceCatalog(t *testing.T) {
	st, err := Connect(filepath.Join(t.TempDir(), "r.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = st.Close() })
	ctx := context.Background()
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	must(st.CreateCourse(ctx, "t", NewCourse{ID: "old", Title: "舊課", Access: "free"}))
	must(st.db.Create(&progressRow{UserID: "u1", Lesson: "x", Lang: "zh-Hant", PositionMs: 1, DurationMs: 2}).Error)

	cat := Catalog{Courses: []courseSeedRow{{ID: "new", Title: "新課", Access: "free", Units: []unitSeed{}}}}
	files := []ScriptExportFile{{Source: ScriptSourceStudio, Path: "demo/a.json", Content: `{}`}}
	drafts := []ImportDraft{
		{Path: "demo/a.json", Content: `{"v":1}`, UpdatedBy: "a", UpdatedAt: now()},
		{Path: "demo/b.json", Content: `{}`, UpdatedBy: "a", UpdatedAt: now(), Stale: true},
	}
	must(st.ReplaceCatalog(ctx, cat, files, drafts))

	check := func() {
		t.Helper()
		got, err := st.ExportCatalog(ctx)
		must(err)
		if len(got.Courses) != 1 || got.Courses[0].ID != "new" {
			t.Fatalf("課程要整份換掉: %+v", got.Courses)
		}
		ds, err := st.ScriptDrafts(ctx)
		must(err)
		if len(ds) != 2 || ds[0].Stale || ds[0].New || !ds[1].Stale {
			t.Fatalf("草稿狀態: %+v", ds)
		}
		var n int64
		must(st.db.Model(&progressRow{}).Count(&n).Error)
		if n != 1 {
			t.Fatalf("進度要留著: %d", n)
		}
	}
	check()

	// 草稿路徑重複讓交易在最後失敗:前面的刪除與寫入都要退回
	cat.Courses[0].ID = "other"
	if err := st.ReplaceCatalog(ctx, cat, files, []ImportDraft{drafts[0], drafts[0]}); err == nil {
		t.Fatal("要失敗")
	}
	check()
}

func TestNewLocalDB(t *testing.T) {
	for _, dsn := range []string{
		"postgres://u:p@127.0.0.1:5442/db?sslmode=disable",
		"postgresql://u:p@localhost/db",
		"postgres://u:p@[::1]:5442/db",
		"shuttle.db",
	} {
		if _, err := NewLocalDB(dsn, "b", "c"); err != nil {
			t.Errorf("%s 要接受:%v", dsn, err)
		}
	}
	for _, dsn := range []string{
		"postgres://u:p@db.example.com/db",
		"postgres://u:p@127.0.0.1/db?host=db.example.com",
		"postgres://u:p@127.0.0.1,db.example.com/db",
		"postgresql://u:p@/db?host=/cloudsql/project:region:name",
		"host=db.example.com dbname=db",
	} {
		if _, err := NewLocalDB(dsn, "b", "c"); err == nil {
			t.Errorf("%s 要拒絕", dsn)
		}
	}
}
