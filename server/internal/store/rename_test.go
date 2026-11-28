package store

import (
	"context"
	"errors"
	"testing"
)

// 改課號:課、腳本歸屬、英文譯文一起換到新課號,順序不變;撞到既有課號或網址相同的要擋
func TestRenameLesson(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const u = "boss@example.com"
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	must(st.CreateCourse(ctx, u, NewCourse{ID: "demo", Title: "示範", Access: "free"}))
	must(st.CreateUnit(ctx, u, "demo", NewUnit{ID: "a", Title: "甲"}))
	must(st.CreateLesson(ctx, u, "demo", NewLesson{ID: "4.3", UnitID: "a", Title: "前", Status: "draft"}))
	must(st.CreateLesson(ctx, u, "demo", NewLesson{ID: "5.2", UnitID: "a", Title: "後"}))
	must(st.PutScript(ctx, u, "demo/x.json", "demo", "4.3", []byte(`{"a":1}`)))
	if _, err := st.SetI18n(ctx, u, I18nSet{Kind: I18nLesson, Ref: "demo/4.3", Path: "title", Lang: "en", Value: "First", Status: I18nPublished}); err != nil {
		t.Fatal(err)
	}

	for name, to := range map[string]string{"已經存在": "5.2", "格式不對": "4 1", "一樣": "4.3"} {
		if err := st.RenameLesson(ctx, u, "demo", "4.3", to); !errors.Is(err, ErrInvalidCourseData) {
			t.Errorf("%s 該被擋: %v", name, err)
		}
	}
	if err := st.RenameLesson(ctx, u, "demo", "9.9", "9.8"); !errors.Is(err, ErrNotFound) {
		t.Errorf("找不到的課: %v", err)
	}

	must(st.RenameLesson(ctx, u, "demo", "4.3", "4.1"))
	if got := lessonSummary(t, st, "demo"); got != "a:甲[4.1=前(draft,) 5.2=後(planned,)]" {
		t.Errorf("大綱: %s", got)
	}
	if f, err := st.LessonFileOf(ctx, "demo/x.json"); err != nil || f.LessonID != "4.1" {
		t.Errorf("腳本要跟著搬: %+v %v", f, err)
	}
	item, _, err := st.GetI18n(ctx, I18nLesson, "demo/4.1", "title", "en")
	if err != nil || item.Value != "First" || item.Stale {
		t.Errorf("譯文要跟著搬、不算過時: %+v %v", item, err)
	}
	if _, _, err := st.GetI18n(ctx, I18nLesson, "demo/4.3", "title", "en"); err == nil {
		t.Error("舊課號不該還有譯文")
	}
	// 舊課號空出來之後可以再用
	must(st.RenameLesson(ctx, u, "demo", "5.2", "4.3"))
	if got := lessonSummary(t, st, "demo"); got != "a:甲[4.1=前(draft,) 4.3=後(planned,)]" {
		t.Errorf("大綱: %s", got)
	}
}
