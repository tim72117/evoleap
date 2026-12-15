package store

import (
	"context"
	"errors"
	"github.com/tim72117/evoleap/internal/store/storetest/fixture"
	"testing"
)

// 新增、排序、搬移、刪除課程結構;刪除時腳本解除歸屬、保留;同步不會蓋掉
func TestStructure(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const u = "boss@example.com"
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	rejected := func(name string, err error) {
		t.Helper()
		if !errors.Is(err, ErrInvalidCourseData) {
			t.Errorf("%s 該被擋: %v", name, err)
		}
	}
	must(st.CreateCourse(ctx, u, NewCourse{ID: "demo", Title: "示範", Access: "free"}))
	rejected("重複的課程", st.CreateCourse(ctx, u, NewCourse{ID: "demo", Title: "x", Access: "free"}))
	must(st.CreateUnit(ctx, u, "demo", NewUnit{ID: "a", Title: "甲"}))
	must(st.CreateUnit(ctx, u, "demo", NewUnit{ID: "b", Title: "乙"}))
	must(st.CreateLesson(ctx, u, "demo", NewLesson{ID: "2.1", UnitID: "b", Title: "後"}))
	// 後加的課放在前面的單元,要排在它所屬單元裡
	must(st.CreateLesson(ctx, u, "demo", NewLesson{ID: "1.1", UnitID: "a", Title: "前", Status: "draft"}))
	rejected("找不到單元", st.CreateLesson(ctx, u, "demo", NewLesson{ID: "9", UnitID: "z", Title: "x"}))
	want := func(s string) {
		t.Helper()
		if got := lessonSummary(t, st, "demo"); got != s {
			t.Errorf("大綱: %s", got)
		}
	}
	want("a:甲[1.1=前(draft,)] b:乙[2.1=後(planned,)]")

	rejected("大綱少列一課", st.SetOutline(ctx, u, "demo", []OutlineUnit{{ID: "a", Lessons: []string{"1.1"}}, {ID: "b"}}))
	must(st.SetOutline(ctx, u, "demo", []OutlineUnit{{ID: "b", Lessons: []string{"1.1", "2.1"}}, {ID: "a"}}))
	want("b:乙[1.1=前(draft,) 2.1=後(planned,)] a:甲[]")

	// 換單元:排在新單元裡課號比它大的課前面
	must(st.CreateLesson(ctx, u, "demo", NewLesson{ID: "1.2", UnitID: "b", Title: "中"}))
	must(st.CreateLesson(ctx, u, "demo", NewLesson{ID: "3.1", UnitID: "a", Title: "移"}))
	unitA, unitB, unitZ := "a", "b", "z"
	must(st.UpdateLesson(ctx, u, "demo", "2.1", LessonPatch{Unit: &unitA}))
	want("b:乙[1.1=前(draft,) 1.2=中(planned,)] a:甲[2.1=後(planned,) 3.1=移(planned,)]")
	rejected("搬到不存在的單元", st.UpdateLesson(ctx, u, "demo", "2.1", LessonPatch{Unit: &unitZ}))
	must(st.UpdateLesson(ctx, u, "demo", "2.1", LessonPatch{Unit: &unitB}))
	want("b:乙[1.1=前(draft,) 1.2=中(planned,) 2.1=後(planned,)] a:甲[3.1=移(planned,)]")
	// 課號依數字比:2.9 在 2.10 前面
	must(st.CreateLesson(ctx, u, "demo", NewLesson{ID: "2.9", UnitID: "a", Title: "九"}))
	must(st.CreateLesson(ctx, u, "demo", NewLesson{ID: "2.10", UnitID: "a", Title: "十"}))
	must(st.UpdateLesson(ctx, u, "demo", "2.1", LessonPatch{Unit: &unitA}))
	want("b:乙[1.1=前(draft,) 1.2=中(planned,)] a:甲[3.1=移(planned,) 2.1=後(planned,) 2.9=九(planned,) 2.10=十(planned,)]")
	empty := " "
	rejected("空的單元", st.UpdateLesson(ctx, u, "demo", "2.1", LessonPatch{Unit: &empty}))
	must(st.UpdateLesson(ctx, u, "demo", "2.1", LessonPatch{Unit: &unitB}))
	must(st.DeleteLesson(ctx, u, "demo", "2.9"))
	must(st.DeleteLesson(ctx, u, "demo", "2.10"))
	must(st.DeleteLesson(ctx, u, "demo", "1.2"))
	must(st.DeleteLesson(ctx, u, "demo", "3.1"))
	want("b:乙[1.1=前(draft,) 2.1=後(planned,)] a:甲[]")

	title := "乙(改)"
	must(st.UpdateUnit(ctx, u, "demo", "b", UnitPatch{Title: &title}))
	rejected("單元還有課", st.DeleteUnit(ctx, u, "demo", "b"))
	rejected("課程還有單元", st.DeleteCourse(ctx, u, "demo"))
	must(st.PutScript(ctx, u, "demo/1.json", "demo", "1.1", []byte(`{"a":1}`)))
	// 一份腳本可以讓別一課共用(擁有它的還是 1.1),共用的那一課拿掉後腳本不受影響
	shared, draftStatus := "demo/1.json", "draft"
	must(st.UpdateLesson(ctx, u, "demo", "2.1", LessonPatch{Status: &draftStatus}))
	must(st.UpdateLesson(ctx, u, "demo", "2.1", LessonPatch{Script: &shared}))
	noScript := ""
	must(st.UpdateLesson(ctx, u, "demo", "2.1", LessonPatch{Script: &noScript}))
	planned := "planned"
	must(st.UpdateLesson(ctx, u, "demo", "2.1", LessonPatch{Status: &planned}))
	missing := "demo/none.json"
	rejected("腳本不存在", st.UpdateLesson(ctx, u, "demo", "2.1", LessonPatch{Script: &missing}))
	open := "open"
	must(st.UpdateLesson(ctx, u, "demo", "1.1", LessonPatch{Status: &open}))
	rejected("開放中的課", st.DeleteLesson(ctx, u, "demo", "1.1"))
	draft := "draft"
	must(st.UpdateLesson(ctx, u, "demo", "1.1", LessonPatch{Status: &draft}))
	must(st.DeleteLesson(ctx, u, "demo", "1.1"))
	if c, err := st.UnownedScriptOf(ctx, "demo/1.json"); err != nil || c != `{"a":1}` {
		t.Errorf("腳本解除歸屬、保留: %q %v", c, err)
	}

	// 簡介影片:未歸屬的檔改掛成課程的
	intro := "demo/1.json"
	must(st.UpdateCourse(ctx, u, "demo", CoursePatch{IntroScript: &intro}))
	if f, err := st.LessonFileOf(ctx, intro); err != nil || f.CourseID != "demo" || f.LessonID != "" {
		t.Errorf("簡介影片: %+v %v", f, err)
	}

	cs, err := st.AdminCourses(ctx)
	must(err)
	ids := []string{"demo"}
	for _, c := range cs {
		if c.ID != "demo" {
			ids = append(ids, c.ID)
		}
	}
	rejected("順序少列", st.OrderCourses(ctx, u, ids[1:]))
	must(st.OrderCourses(ctx, u, ids))

	must(st.Seed(ctx, fixture.Topics, fixture.Courses, fixture.I18nEN))
	want("b:乙(改)[2.1=後(planned,)] a:甲[]")

	must(st.DeleteLesson(ctx, u, "demo", "2.1"))
	must(st.DeleteUnit(ctx, u, "demo", "a"))
	must(st.DeleteUnit(ctx, u, "demo", "b"))
	must(st.DeleteCourse(ctx, u, "demo"))
	if _, err := courseAccess(ctx, st, "demo"); !errors.Is(err, ErrCourseNotFound) {
		t.Errorf("課程已刪: %v", err)
	}
}
