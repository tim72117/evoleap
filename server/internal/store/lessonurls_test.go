package store

import (
	"context"
	"slices"
	"testing"
	"time"
)

func checkURL(t *testing.T, st *Store, slug, want string, wantGone bool) {
	t.Helper()
	got, gone, err := st.LessonURLRedirect(context.Background(), "kids", slug)
	if err != nil {
		t.Fatal(err)
	}
	if got != want || gone != wantGone {
		t.Errorf("%s: 得到 (%q, %v),要 (%q, %v)", slug, got, gone, want, wantGone)
	}
}

func urlHistory(t *testing.T, st *Store) []lessonURLHistoryRow {
	t.Helper()
	var rows []lessonURLHistoryRow
	if err := st.db.Order("at, course_id, old_slug").Find(&rows).Error; err != nil {
		t.Fatal(err)
	}
	for i := range rows {
		rows[i].At = rows[i].At.UTC()
	}
	return rows
}

// 清掉歷史後從修改紀錄回填,要和當下寫的一樣;再跑一次不增加
func checkBackfill(t *testing.T, st *Store) {
	t.Helper()
	want := urlHistory(t, st)
	if err := backfillLessonURLs(st.db); err != nil {
		t.Fatal(err)
	}
	if got := urlHistory(t, st); !slices.Equal(got, want) {
		t.Errorf("已有資料時回填不該增加: %v → %v", want, got)
	}
	if err := st.db.Where("1 = 1").Delete(&lessonURLHistoryRow{}).Error; err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if err := backfillLessonURLs(st.db); err != nil {
			t.Fatal(err)
		}
		if got := urlHistory(t, st); !slices.Equal(got, want) {
			t.Errorf("回填結果不同:\n要 %v\n得 %v", want, got)
		}
	}
}

func TestLessonURLRedirect(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const u = "a@b.c"
	rename := func(from, to string) {
		t.Helper()
		if err := st.RenameLesson(ctx, u, "kids", from, to); err != nil {
			t.Fatal(err)
		}
	}
	setStatus := func(id, status string) {
		t.Helper()
		if err := st.UpdateLesson(ctx, u, "kids", id, LessonPatch{Status: &status}); err != nil {
			t.Fatal(err)
		}
	}
	setStatus("0.1", LessonOpen)
	setStatus("1.1", LessonOpen)

	checkURL(t, st, "0-1", "", false) // 現在的網址
	checkURL(t, st, "9-9", "", false) // 沒有歷史

	rename("0.1", "7.1")
	checkURL(t, st, "0-1", "7-1", false)
	rename("7.1", "7.2")
	checkURL(t, st, "0-1", "7-2", false)
	checkURL(t, st, "7-1", "7-2", false)

	// 沒公開的不轉,公開後恢復
	setStatus("7.2", LessonDraft)
	checkURL(t, st, "0-1", "", false)
	setStatus("7.2", LessonOpen)

	// 對調 7.2 和 1.1:兩個網址都有課,不轉
	rename("7.2", "8.8")
	rename("1.1", "7.2")
	rename("8.8", "1.1")
	checkURL(t, st, "7-2", "", false)
	checkURL(t, st, "1-1", "", false)
	checkURL(t, st, "8-8", "1-1", false) // 暫用的課號
	checkURL(t, st, "0-1", "1-1", false)

	// 舊課號被新的課重用:不轉;新的課改名後照最新一筆;刪掉後是 gone
	if err := st.CreateLesson(ctx, u, "kids", NewLesson{ID: "0.1", UnitID: unitOf(t, st, "7.2"), Title: "新的", Status: LessonOpen}); err != nil {
		t.Fatal(err)
	}
	checkURL(t, st, "0-1", "", false)
	rename("0.1", "6.1")
	checkURL(t, st, "0-1", "6-1", false)
	setStatus("6.1", LessonDraft)
	if err := st.DeleteLesson(ctx, u, "kids", "6.1"); err != nil {
		t.Fatal(err)
	}
	checkURL(t, st, "6-1", "", true)
	checkURL(t, st, "0-1", "", true)
	checkURL(t, st, "8-8", "1-1", false)

	checkBackfill(t, st)
	checkURL(t, st, "0-1", "", true)
}

// since 之後的第一筆紀錄才是當時用這個網址的那一課,課號被重用也一樣
func TestLessonURLMovedSince(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const u = "a@b.c"
	check := func(slug string, since time.Time, want string, wantGone, wantMoved bool) {
		t.Helper()
		got, gone, moved, err := st.LessonURLMovedSince(ctx, "kids", slug, since)
		if err != nil {
			t.Fatal(err)
		}
		if got != want || gone != wantGone || moved != wantMoved {
			t.Errorf("%s: 得到 (%q, %v, %v),要 (%q, %v, %v)", slug, got, gone, moved, want, wantGone, wantMoved)
		}
	}
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	open, draft := LessonOpen, LessonDraft
	must(st.UpdateLesson(ctx, u, "kids", "0.1", LessonPatch{Status: &open}))
	before := time.Now().Add(-time.Hour)
	check("0-1", before, "", false, false)

	must(st.RenameLesson(ctx, u, "kids", "0.1", "7.1"))
	check("0-1", before, "7-1", false, true)
	check("0-1", time.Now().Add(time.Hour), "", false, false) // 紀錄在 since 之前

	// 課號被新的課重用又改走:仍然跟原本那一課
	must(st.CreateLesson(ctx, u, "kids", NewLesson{ID: "0.1", UnitID: unitOf(t, st, "7.1"), Title: "新的", Status: LessonOpen}))
	check("0-1", before, "7-1", false, true)
	must(st.RenameLesson(ctx, u, "kids", "0.1", "6.1"))
	check("0-1", before, "7-1", false, true)

	must(st.UpdateLesson(ctx, u, "kids", "7.1", LessonPatch{Status: &draft}))
	check("0-1", before, "", false, true)
	must(st.DeleteLesson(ctx, u, "kids", "7.1"))
	check("0-1", before, "", true, true)
}

func unitOf(t *testing.T, st *Store, id string) string {
	t.Helper()
	var l lessonRow
	if err := st.db.First(&l, "course_id = ? AND id = ?", "kids", id).Error; err != nil {
		t.Fatal(err)
	}
	return l.UnitID
}
