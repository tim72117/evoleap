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
	files := []ScriptExportFile{{Path: "demo/a.json", Content: `{}`}}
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

// 開放時間以匯出為準(正式機的值蓋過本機);匯出沒有的才沿用本機原本的值
func TestReplaceCatalogOpenedAt(t *testing.T) {
	st, err := Connect(filepath.Join(t.TempDir(), "o.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = st.Close() })
	ctx := context.Background()
	mk := func(opened1 string) Catalog {
		return Catalog{Courses: []courseSeedRow{{ID: "c", Title: "課", Access: "free", Units: []unitSeed{{ID: "u", Title: "單元", Lessons: []lessonSeed{
			{ID: "1", Key: "lsaaaaaaaaaa", Title: "一", Status: LessonOpen, OpenedAt: opened1},
			{ID: "2", Key: "lsbbbbbbbbbb", Title: "二", Status: LessonOpen},
		}}}}}}
	}
	openedOf := func(id string) string {
		t.Helper()
		var r lessonRow
		if err := st.db.Where("course_id = ? AND id = ?", "c", id).First(&r).Error; err != nil {
			t.Fatal(err)
		}
		if r.OpenedAt == nil {
			return ""
		}
		return r.OpenedAt.UTC().Format("2006-01-02T15:04:05Z")
	}
	// 本機原本:1 是 2026-01-01,2 是 2026-02-02
	if err := st.ReplaceCatalog(ctx, mk("2026-01-01T00:00:00Z"), nil, nil); err != nil {
		t.Fatal(err)
	}
	if err := st.db.Model(&lessonRow{}).Where("course_id = ? AND id = ?", "c", "2").Update("opened_at", "2026-02-02T00:00:00Z").Error; err != nil {
		t.Fatal(err)
	}
	// 正式機:1 改成 2026-03-03,2 沒有紀錄
	if err := st.ReplaceCatalog(ctx, mk("2026-03-03T00:00:00Z"), nil, nil); err != nil {
		t.Fatal(err)
	}
	if got := openedOf("1"); got != "2026-03-03T00:00:00Z" {
		t.Fatalf("匯出有值要以匯出為準: %s", got)
	}
	if got := openedOf("2"); got != "2026-02-02T00:00:00Z" {
		t.Fatalf("匯出沒有才沿用本機: %s", got)
	}
}
