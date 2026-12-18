package store

import (
	"context"
	"testing"
	"time"
)

// 第一次變成 open 才記開放時間;改回草稿再開、改課號都不變;回填只補空的、從修改紀錄找
func TestLessonOpenedAt(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	openedAt := func(id string) *time.Time {
		var l lessonRow
		if err := st.db.First(&l, "course_id = ? AND id = ?", "kids", id).Error; err != nil {
			t.Fatal(err)
		}
		return l.OpenedAt
	}
	draft, open := LessonDraft, LessonOpen
	if err := st.UpdateLesson(ctx, "a@b.c", "kids", "0.1", LessonPatch{Status: &draft}); err != nil {
		t.Fatal(err)
	}
	if openedAt("0.1") != nil {
		t.Fatal("草稿不該有開放時間")
	}
	if err := st.UpdateLesson(ctx, "a@b.c", "kids", "0.1", LessonPatch{Status: &open}); err != nil {
		t.Fatal(err)
	}
	first := openedAt("0.1")
	if first == nil {
		t.Fatal("開放後要有時間")
	}
	if m, _ := st.CourseMapOf(ctx, "kids", false); m.Units[0].Lessons[0].OpenedAt == "" {
		t.Error("課程地圖要帶 openedAt")
	}
	time.Sleep(5 * time.Millisecond)
	for _, s := range []*string{&draft, &open} {
		if err := st.UpdateLesson(ctx, "a@b.c", "kids", "0.1", LessonPatch{Status: s}); err != nil {
			t.Fatal(err)
		}
	}
	if got := openedAt("0.1"); got == nil || !got.Equal(*first) {
		t.Errorf("再開不該覆蓋: %v → %v", first, got)
	}

	// 回填:清空後從紀錄補;只有開放過的補得到,已有值的不動
	if err := st.db.Model(&lessonRow{}).Where("course_id = ?", "kids").Update("opened_at", nil).Error; err != nil {
		t.Fatal(err)
	}
	if err := st.db.Model(&lessonRow{}).Where("course_id = ? AND id = ?", "kids", "1.1").Update("opened_at", time.Unix(1000, 0).UTC()).Error; err != nil {
		t.Fatal(err)
	}
	if err := backfillOpenedAt(st.db); err != nil {
		t.Fatal(err)
	}
	got := openedAt("0.1")
	if got == nil || got.Before(first.Add(-time.Second)) || got.After(first.Add(time.Second)) {
		t.Errorf("回填 0.1 應是第一次開放 %v,得到 %v", first, got)
	}
	if g := openedAt("1.1"); g == nil || g.Unix() != 1000 {
		t.Errorf("已有值不該被覆蓋: %v", g)
	}
	if g := openedAt("3.1"); g != nil {
		t.Errorf("沒有紀錄的不補: %v", g)
	}
	if err := backfillOpenedAt(st.db); err != nil {
		t.Fatal(err)
	}
}

func TestTopicOpened(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	if err := st.db.Model(&courseRow{}).Where("id = ?", "kids").Update("topic_id", "web").Error; err != nil {
		t.Skip("沒有 web 主題:", err)
	}
	when := time.Date(2026, 12, 1, 3, 4, 5, 0, time.UTC)
	if err := st.db.Model(&lessonRow{}).Where("course_id = ? AND id = ? AND status = ?", "kids", "0.1", LessonOpen).Update("opened_at", when).Error; err != nil {
		t.Fatal(err)
	}
	got, err := st.TopicOpened(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if g, ok := got["web"]; !ok || !g.Equal(when) {
		t.Errorf("web 應為 %v: %v", when, got)
	}
}

// 更早就是 open(沒有紀錄)的課,之後的修改即使帶 status open 也不能被當成第一次開放
func TestBackfillOpenedAtNoGuess(t *testing.T) {
	st := openSeeded(t)
	if err := st.db.Model(&lessonRow{}).Where("course_id = ?", "kids").Update("opened_at", nil).Error; err != nil {
		t.Fatal(err)
	}
	if err := st.db.Where("1 = 1").Delete(&courseChangeRow{}).Error; err != nil {
		t.Fatal(err)
	}
	at := time.Date(2026, 12, 1, 0, 0, 0, 0, time.UTC)
	for i, c := range []courseChangeRow{
		{Action: "lesson.update", Target: "kids 0.1", Detail: `{"status":"open","title":"x"}`}, // 之前不明
		{Action: "lesson.update", Target: "kids 0.1", Detail: `{"status":"draft"}`},
		{Action: "lesson.update", Target: "kids 0.1", Detail: `{"status":"open"}`}, // 可能早就開放過
		{Action: "lesson.create", Target: "kids 1.1", Detail: `{"status":"draft"}`},
		{Action: "lesson.update", Target: "kids 1.1", Detail: `{"status":"open"}`},
	} {
		c.At, c.UserEmail = at.Add(time.Duration(i)*time.Hour), "a@b.c"
		if err := st.db.Create(&c).Error; err != nil {
			t.Fatal(err)
		}
	}
	if err := backfillOpenedAt(st.db); err != nil {
		t.Fatal(err)
	}
	var ls []lessonRow
	st.db.Where("course_id = ?", "kids").Find(&ls)
	for _, l := range ls {
		switch {
		case l.ID == "0.1" && l.OpenedAt != nil:
			t.Errorf("0.1 狀態不明,要留空: %v", l.OpenedAt)
		case l.ID == "1.1" && (l.OpenedAt == nil || !l.OpenedAt.Equal(at.Add(4*time.Hour))):
			t.Errorf("1.1 應是 create 之後第一次 open: %v", l.OpenedAt)
		}
	}
}

// 只有草稿、還沒發布的腳本:課不是 open 時可以先掛上(課程頁用 ?draft=1 預覽);課要開放時腳本一定要已發布
func TestLessonScriptDraftOnly(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	draft, open := LessonDraft, LessonOpen
	if err := st.UpdateLesson(ctx, "a@b.c", "kids", "0.1", LessonPatch{Status: &draft}); err != nil {
		t.Fatal(err)
	}
	path := "kids/only-draft.json"
	script := path
	// 完全不存在:照舊拒絕
	if err := st.UpdateLesson(ctx, "a@b.c", "kids", "0.1", LessonPatch{Script: &script}); err == nil {
		t.Fatal("腳本連草稿都沒有,應該拒絕")
	}
	if _, err := st.PutScriptDraft(ctx, "a@b.c", path, "kids", "0.1", []byte(`{"title":"t","cast":{},"steps":[]}`)); err != nil {
		t.Fatal(err)
	}
	if err := st.UpdateLesson(ctx, "a@b.c", "kids", "0.1", LessonPatch{Script: &script}); err != nil {
		t.Fatalf("草稿狀態的課要能掛只有草稿的腳本: %v", err)
	}
	// 課要開放,腳本還沒發布:拒絕
	if err := st.UpdateLesson(ctx, "a@b.c", "kids", "0.1", LessonPatch{Status: &open}); err == nil {
		t.Fatal("腳本只有草稿,課不能開放")
	}
	// 發布腳本後就可以開放
	if _, err := st.PublishScriptDrafts(ctx, "a@b.c", []string{path}, false); err != nil {
		t.Fatal(err)
	}
	if err := st.UpdateLesson(ctx, "a@b.c", "kids", "0.1", LessonPatch{Status: &open}); err != nil {
		t.Fatalf("腳本發布後課可以開放: %v", err)
	}
}

func TestLessonOpenedAtReset(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	draft, open := LessonDraft, LessonOpen
	now1 := "now"
	if err := st.UpdateLesson(ctx, "a@b.c", "kids", "0.1", LessonPatch{Status: &draft}); err != nil {
		t.Fatal(err)
	}
	if err := st.UpdateLesson(ctx, "a@b.c", "kids", "0.1", LessonPatch{OpenedAt: &now1}); err == nil {
		t.Fatal("草稿的課不能設開放時間")
	}
	if err := st.UpdateLesson(ctx, "a@b.c", "kids", "0.1", LessonPatch{Status: &open}); err != nil {
		t.Fatal(err)
	}
	bad := "昨天"
	if err := st.UpdateLesson(ctx, "a@b.c", "kids", "0.1", LessonPatch{OpenedAt: &bad}); err == nil {
		t.Fatal("格式錯誤要拒絕")
	}
	at := "2026-12-01T00:00:00Z"
	if err := st.UpdateLesson(ctx, "a@b.c", "kids", "0.1", LessonPatch{OpenedAt: &at}); err != nil {
		t.Fatal(err)
	}
	if err := st.UpdateLesson(ctx, "a@b.c", "kids", "0.1", LessonPatch{OpenedAt: &now1}); err != nil {
		t.Fatal(err)
	}
	var l lessonRow
	if err := st.db.First(&l, "course_id = ? AND id = ?", "kids", "0.1").Error; err != nil {
		t.Fatal(err)
	}
	if l.OpenedAt == nil || l.OpenedAt.Year() < 2026 || l.OpenedAt.Format("2006-01-02") == "2026-12-01" {
		t.Fatalf("opened_at 應該被重設成現在,實際 %v", l.OpenedAt)
	}
}
