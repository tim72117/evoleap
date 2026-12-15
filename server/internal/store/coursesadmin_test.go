package store

import (
	"context"
	"errors"
	"github.com/tim72117/evoleap/internal/store/storetest/fixture"
	"path/filepath"
	"strings"
	"testing"

	"gorm.io/gorm"
)

func openSeeded(t *testing.T) *Store {
	t.Helper()
	st, err := Open(filepath.Join(t.TempDir(), "test.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	return st
}

// 管理員改一課:檢查規則、記一筆修改紀錄;種子再同步一次不會蓋掉(課程結構以資料庫為準)
func TestUpdateLessonKeptAfterSeed(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	minutes := 12
	bad := "hidden"
	if err := st.UpdateLesson(ctx, "boss@example.com", "kids", "0.1", LessonPatch{Status: &bad}); !errors.Is(err, ErrInvalidCourseData) {
		t.Errorf("不認得的 status: %v", err)
	}
	if err := st.UpdateLesson(ctx, "boss@example.com", "kids", "9.9", LessonPatch{Minutes: &minutes}); !errors.Is(err, ErrNotFound) {
		t.Errorf("沒有這一課: %v", err)
	}
	draft := "draft"
	if err := st.UpdateLesson(ctx, "boss@example.com", "kids", "0.1", LessonPatch{Status: &draft, Minutes: &minutes}); err != nil {
		t.Fatal(err)
	}
	if m, err := st.CourseMapOf(ctx, "kids", true); err != nil || m.Units[0].Lessons[0].Status != LessonDraft || m.Units[0].Lessons[0].Minutes != 12 {
		t.Fatalf("改了之後: %+v %v", m.Units[0].Lessons[0], err)
	}
	if err := st.Seed(ctx, fixture.Topics, fixture.Courses, fixture.I18nEN); err != nil {
		t.Fatal(err)
	}
	m, err := st.CourseMapOf(ctx, "kids", true)
	if err != nil {
		t.Fatal(err)
	}
	if l := m.Units[0].Lessons[0]; l.Status != LessonDraft || l.Minutes != 12 {
		t.Errorf("同步後要保留改過的內容: %+v", l)
	}
	changes, err := st.CourseChanges(ctx, 10)
	if err != nil || len(changes) == 0 || changes[0].Action != "lesson.update" || changes[0].Target != "kids 0.1" || changes[0].User != "boss@example.com" {
		t.Errorf("修改紀錄: %+v %v", changes, err)
	}
}

// 管理員改一門課自己的存取方式與課名:檢查規則、沒寫 access 的課跟著變、記一筆修改紀錄;種子再同步一次不會蓋掉
func TestUpdateCourseKeptAfterSeed(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	if err := st.ReplaceUnitsJSON("kids", `[{"id":"u","title":"U","lessons":[
		{"id":"1","title":"一","status":"open","access":"free"},
		{"id":"2","title":"二","status":"open"}]}]`); err != nil {
		t.Fatal(err)
	}
	if err := st.PutScript(ctx, "boss@example.com", "kids/course-set.json", "kids", "2", []byte(`{}`)); err != nil {
		t.Fatal(err)
	}
	bad, inherit, empty := "hidden", "", "  "
	if err := st.UpdateCourse(ctx, "boss@example.com", "kids", CoursePatch{Access: &bad}); !errors.Is(err, ErrInvalidCourseData) {
		t.Errorf("不認得的 access: %v", err)
	}
	if err := st.UpdateCourse(ctx, "boss@example.com", "kids", CoursePatch{Access: &inherit}); !errors.Is(err, ErrInvalidCourseData) {
		t.Errorf("課程不能沒有 access: %v", err)
	}
	if err := st.UpdateCourse(ctx, "boss@example.com", "kids", CoursePatch{Title: &empty}); !errors.Is(err, ErrInvalidCourseData) {
		t.Errorf("空的課名: %v", err)
	}
	sub := "free"
	if err := st.UpdateCourse(ctx, "boss@example.com", "nope", CoursePatch{Access: &sub}); !errors.Is(err, ErrCourseNotFound) {
		t.Errorf("沒有這門課: %v", err)
	}
	title := "兒童課(改)"
	if err := st.UpdateCourse(ctx, "boss@example.com", "kids", CoursePatch{Access: &sub, Title: &title}); err != nil {
		t.Fatal(err)
	}
	m, err := st.CourseMapOf(ctx, "kids", true)
	if err != nil {
		t.Fatal(err)
	}
	if m.Access != AccessFree || m.Title != title {
		t.Errorf("改了之後的課程: %s %s", m.Access, m.Title)
	}
	if ls := m.Units[0].Lessons; ls[0].Access != AccessFree || ls[1].Access != AccessFree {
		t.Errorf("自己寫了 access 的課不變,沒寫的跟著課程: %+v", ls)
	}
	if a, err := courseAccess(ctx, st, "kids"); err != nil || a != AccessFree {
		t.Errorf("CourseAccess: %s %v", a, err)
	}
	// 腳本的把關(GET /api/scripts)每次都讀資料庫,改了立刻生效
	if f, err := st.LessonFileOf(ctx, "kids/course-set.json"); err != nil || f.Access != AccessFree {
		t.Errorf("腳本照課程的存取方式: %+v %v", f.Access, err)
	}
	changes, err := st.CourseChanges(ctx, 10)
	if err != nil || len(changes) == 0 || changes[0].Action != "course.update" || changes[0].Target != "kids" || changes[0].User != "boss@example.com" ||
		!strings.Contains(string(changes[0].Detail), `"access":"free"`) {
		t.Errorf("修改紀錄: %+v %v", changes, err)
	}
	if len(changes) != 2 {
		t.Errorf("不合規則的修改不該留紀錄(腳本一筆、課程一筆): %d 筆", len(changes))
	}
	if err := st.Seed(ctx, fixture.Topics, fixture.Courses, fixture.I18nEN); err != nil {
		t.Fatal(err)
	}
	if m, err := st.CourseMapOf(ctx, "kids", true); err != nil || m.Access != AccessFree || m.Title != title {
		t.Errorf("同步後要保留改過的內容: %s %s %v", m.Access, m.Title, err)
	}
}

// 上傳腳本:掛在某一課底下、只換內容、研發基地的檔;一個檔只能屬於一課;內容要是 JSON
func TestPutScript(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	if err := st.PutScript(ctx, "boss@example.com", "kids/new.json", "kids", "0.1", []byte(`{"a":1}`)); err != nil {
		t.Fatal(err)
	}
	if f, err := st.LessonFileOf(ctx, "kids/new.json"); err != nil || f.LessonID != "0.1" || f.Content != `{"a":1}` {
		t.Errorf("掛在 kids 0.1: %+v %v", f, err)
	}
	if err := st.PutScript(ctx, "boss@example.com", "kids/new.json", "", "", []byte(`{"a":2}`)); err != nil {
		t.Fatal(err)
	}
	if f, _ := st.LessonFileOf(ctx, "kids/new.json"); f.Content != `{"a":2}` || f.LessonID != "0.1" {
		t.Errorf("只換內容,還是 kids 0.1 的: %+v", f)
	}
	if err := st.PutScript(ctx, "boss@example.com", "kids/new.json", "kids", "1.1", []byte(`{}`)); !errors.Is(err, ErrInvalidCourseData) {
		t.Errorf("一個檔只能屬於一課: %v", err)
	}
	if err := st.PutScript(ctx, "boss@example.com", "lab/x.json", "", "", []byte(`{}`)); err != nil {
		t.Fatal(err)
	}
	if c, err := st.StudioFileOf(ctx, "lab/x.json"); err != nil || c != `{}` {
		t.Errorf("研發基地的檔: %q %v", c, err)
	}
	for _, c := range []struct{ path, body string }{{"x.txt", `{}`}, {"../x.json", `{}`}, {"x.json", `not json`}} {
		if err := st.PutScript(ctx, "boss@example.com", c.path, "", "", []byte(c.body)); !errors.Is(err, ErrInvalidCourseData) {
			t.Errorf("%s: %v", c.path, err)
		}
	}
}

// 用 CLI 指定腳本:要已經上傳,而且屬於某一課(可以和別一課共用)
func TestUpdateLessonScriptMustExist(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	missing, other := "kids/nope.json", "kids/1.1.json"
	if err := st.UpdateLesson(ctx, "boss@example.com", "kids", "0.1", LessonPatch{Script: &missing}); !errors.Is(err, ErrInvalidCourseData) {
		t.Errorf("沒上傳的腳本: %v", err)
	}
	if err := st.PutScript(ctx, "boss@example.com", other, "kids", "1.1", []byte(`{}`)); err != nil {
		t.Fatal(err)
	}
	if err := st.UpdateLesson(ctx, "boss@example.com", "kids", "0.1", LessonPatch{Script: &other}); err != nil {
		t.Errorf("別一課的腳本(共用): %v", err)
	}
	mine := "kids/mine.json"
	if err := st.PutScript(ctx, "boss@example.com", mine, "kids", "0.1", []byte(`{}`)); err != nil {
		t.Fatal(err)
	}
	if err := st.UpdateLesson(ctx, "boss@example.com", "kids", "0.1", LessonPatch{Script: &mine}); err != nil {
		t.Errorf("自己的腳本: %v", err)
	}
}

// 種子中間插入新課:順序照種子重排,不會撞號;既有的課內容也照種子
func TestUpsertUnitsReorders(t *testing.T) {
	st := openSeeded(t)
	lesson := func(id string) lessonSeed { return lessonSeed{ID: id, Title: id, Status: LessonPlanned} }
	if err := st.db.Transaction(func(tx *gorm.DB) error {
		return syncUnits(tx, "software", []unitSeed{{ID: "0", Title: "u", Lessons: []lessonSeed{lesson("a"), lesson("c")}}})
	}); err != nil {
		t.Fatal(err)
	}
	if err := st.db.Model(&lessonRow{}).Where("course_id = ? AND id = ?", "software", "c").Update("title", "改過的").Error; err != nil {
		t.Fatal(err)
	}
	if err := st.db.Transaction(func(tx *gorm.DB) error {
		return upsertUnits(tx, "software", []unitSeed{{ID: "0", Title: "u", Lessons: []lessonSeed{lesson("a"), lesson("b"), lesson("c")}}})
	}); err != nil {
		t.Fatal(err)
	}
	m, err := st.CourseMapOf(context.Background(), "software", true)
	if err != nil {
		t.Fatal(err)
	}
	var got []string
	for _, l := range m.Units[0].Lessons {
		got = append(got, l.ID+":"+l.Title)
	}
	if strings.Join(got, ",") != "a:a,b:b,c:c" {
		t.Errorf("順序與內容照種子: %v", got)
	}
}

// 規劃中的課不能上傳腳本(要先改成草稿)
func TestPutScriptRefusesPlannedLesson(t *testing.T) {
	st := openSeeded(t)
	if err := st.PutScript(context.Background(), "boss@example.com", "web/x.json", "web", "4.1", []byte(`{}`)); !errors.Is(err, ErrInvalidCourseData) {
		t.Errorf("規劃中的課: %v", err)
	}
}

// 種子把課搬到別的單元:課跟著搬(結構照種子)
func TestUpsertUnitsMovesLesson(t *testing.T) {
	st := openSeeded(t)
	lesson := func(id string) lessonSeed { return lessonSeed{ID: id, Title: id, Status: LessonPlanned} }
	if err := st.db.Transaction(func(tx *gorm.DB) error {
		return syncUnits(tx, "software", []unitSeed{{ID: "1", Title: "u1", Lessons: []lessonSeed{lesson("a"), lesson("b")}}, {ID: "2", Title: "u2"}})
	}); err != nil {
		t.Fatal(err)
	}
	if err := st.db.Transaction(func(tx *gorm.DB) error {
		return upsertUnits(tx, "software", []unitSeed{{ID: "1", Title: "u1", Lessons: []lessonSeed{lesson("a")}}, {ID: "2", Title: "u2", Lessons: []lessonSeed{lesson("b")}}})
	}); err != nil {
		t.Fatal(err)
	}
	m, err := st.CourseMapOf(context.Background(), "software", true)
	if err != nil {
		t.Fatal(err)
	}
	if len(m.Units) != 2 || len(m.Units[1].Lessons) != 1 || m.Units[1].Lessons[0].ID != "b" {
		t.Errorf("b 要搬到單元 2: %+v", m.Units)
	}
}

// 腳本刪除:每一份有自己的 script id;同一路徑兩份都有時依路徑刪會拒絕(列出兩個 id)、什麼都不刪,依 id 只刪那一份
func TestDeleteScriptByID(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const u, p = "boss@example.com", "kids/dup.json"
	setup := func() (lessonID, studioID string) {
		t.Helper()
		if err := st.PutScript(ctx, u, p, "kids", "0.1", []byte(`{"a":1}`)); err != nil {
			t.Fatal(err)
		}
		if err := st.db.Create(&studioFileRow{Path: p, Content: `{"a":1}`}).Error; err != nil {
			t.Fatal(err)
		}
		var l lessonFileRow
		var sr studioFileRow
		st.db.First(&l, "path = ?", p)
		st.db.First(&sr, "path = ?", p)
		return l.ScriptID, sr.ScriptID
	}
	has := func() (lesson, studio bool) {
		var a, b int64
		st.db.Model(&lessonFileRow{}).Where("path = ?", p).Count(&a)
		st.db.Model(&studioFileRow{}).Where("path = ?", p).Count(&b)
		return a > 0, b > 0
	}
	lid, sid := setup()
	if !strings.HasPrefix(lid, "sc") || len(lid) != 12 || lid == sid || sid == "" {
		t.Fatalf("新增的檔自動有 id: %q %q", lid, sid)
	}
	err := st.DeleteScript(ctx, u, p, false)
	if !errors.Is(err, ErrInvalidCourseData) || !strings.Contains(err.Error(), lid) || !strings.Contains(err.Error(), sid) {
		t.Fatalf("兩份都有依路徑刪要拒絕並列出兩個 id: %v", err)
	}
	if l, s := has(); !l || !s {
		t.Fatalf("拒絕時不能刪任何一份: %v %v", l, s)
	}
	if err := st.DeleteScriptByID(ctx, u, "scnope", false); !errors.Is(err, ErrLessonFileNotFound) {
		t.Errorf("沒有這個 id: %v", err)
	}
	if err := st.DeleteScriptByID(ctx, u, sid, false); err != nil {
		t.Fatal(err)
	}
	if l, s := has(); !l || s {
		t.Fatalf("只刪研發基地那份: lesson=%v studio=%v", l, s)
	}
	// 只剩一份:依路徑照舊刪
	if err := st.DeleteScript(ctx, u, p, false); err != nil {
		t.Fatal(err)
	}
	if err := st.DeleteScript(ctx, u, p, false); !errors.Is(err, ErrLessonFileNotFound) {
		t.Errorf("都沒了: %v", err)
	}
	lid, sid = setup()
	if err := st.DeleteScriptByID(ctx, u, lid, false); err != nil {
		t.Fatal(err)
	}
	if l, s := has(); l || !s {
		t.Fatalf("只刪課程那份: lesson=%v studio=%v", l, s)
	}
	var n int64
	st.db.Model(&courseChangeRow{}).Where("action = ?", "script.delete").Count(&n)
	if n != 3 {
		t.Errorf("每次刪除記一筆修改紀錄: %d", n)
	}
}

// 刪課程那份的旁白/音軌清單,而主腳本還是那一課的 script:拒絕,除非 force;研發基地那份不受限;主腳本本身 force 也刪不掉
func TestDeleteScriptCompanionGuard(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const u = "boss@example.com"
	for _, f := range []string{"kids/c.json", "kids/c.voice.json", "kids/c.mix.json"} {
		if err := st.PutScript(ctx, u, f, "kids", "0.1", []byte(`{}`)); err != nil {
			t.Fatal(err)
		}
	}
	main := "kids/c.json"
	if err := st.UpdateLesson(ctx, u, "kids", "0.1", LessonPatch{Script: &main}); err != nil {
		t.Fatal(err)
	}
	if err := st.db.Create(&studioFileRow{Path: "kids/c.voice.json", Content: `{}`}).Error; err != nil {
		t.Fatal(err)
	}
	idOf := func(path string, studio bool) string {
		var ids []string
		tbl := "lesson_files"
		if studio {
			tbl = "studio_files"
		}
		st.db.Table(tbl).Where("path = ?", path).Pluck("script_id", &ids)
		return ids[0]
	}
	for _, f := range []string{"kids/c.voice.json", "kids/c.mix.json"} {
		if err := st.DeleteScriptByID(ctx, u, idOf(f, false), false); !errors.Is(err, ErrInvalidCourseData) || !strings.Contains(err.Error(), "force") {
			t.Errorf("%s 要被保護: %v", f, err)
		}
	}
	if err := st.DeleteScriptByID(ctx, u, idOf("kids/c.voice.json", true), false); err != nil {
		t.Errorf("研發基地那份不用保護: %v", err)
	}
	if err := st.DeleteScriptByID(ctx, u, idOf("kids/c.voice.json", false), true); err != nil {
		t.Errorf("force 可以刪: %v", err)
	}
	if err := st.DeleteScriptByID(ctx, u, idOf(main, false), true); !errors.Is(err, ErrInvalidCourseData) {
		t.Errorf("在用的主腳本 force 也不能刪: %v", err)
	}
}

// 旁白清單屬於課 A,但它的主腳本被課 B 用:播放器照主腳本路徑載入,所以不論哪一課在用都要拒絕,除非 force
func TestDeleteScriptCompanionGuardAnyLesson(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const u = "boss@example.com"
	if err := st.PutScript(ctx, u, "kids/d.json", "kids", "0.1", []byte(`{}`)); err != nil {
		t.Fatal(err)
	}
	if err := st.PutScript(ctx, u, "kids/d.voice.json", "kids", "1.1", []byte(`{}`)); err != nil {
		t.Fatal(err)
	}
	main := "kids/d.json"
	if err := st.UpdateLesson(ctx, u, "kids", "0.1", LessonPatch{Script: &main}); err != nil {
		t.Fatal(err)
	}
	var f lessonFileRow
	st.db.First(&f, "path = ?", "kids/d.voice.json")
	err := st.DeleteScriptByID(ctx, u, f.ScriptID, false)
	if !errors.Is(err, ErrInvalidCourseData) || !strings.Contains(err.Error(), "force") || !strings.Contains(err.Error(), "0.1") {
		t.Fatalf("別課在用主腳本也要拒絕: %v", err)
	}
	if err := st.DeleteScriptByID(ctx, u, f.ScriptID, true); err != nil {
		t.Errorf("force 可以刪: %v", err)
	}
}

// script id 在檔案於研發基地與課程之間搬動、草稿發布覆蓋時都不能變
func TestScriptIDKeptAcrossMoves(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const u = "boss@example.com"
	idOf := func(path string, studio bool) string {
		var ids []string
		tbl := "lesson_files"
		if studio {
			tbl = "studio_files"
		}
		st.db.Table(tbl).Where("path = ?", path).Pluck("script_id", &ids)
		if len(ids) == 0 {
			return ""
		}
		return ids[0]
	}
	// push:研發基地的檔掛到某一課
	if err := st.PutScript(ctx, u, "lab/m.json", "", "", []byte(`{}`)); err != nil {
		t.Fatal(err)
	}
	sid := idOf("lab/m.json", true)
	if sid == "" {
		t.Fatal("研發基地的檔要有 id")
	}
	if err := st.PutScript(ctx, u, "lab/m.json", "kids", "0.1", []byte(`{"a":1}`)); err != nil {
		t.Fatal(err)
	}
	if got := idOf("lab/m.json", false); got != sid || idOf("lab/m.json", true) != "" {
		t.Errorf("搬到課程 id 要不變: %q vs %q", got, sid)
	}
	// 草稿發布覆蓋課程已有的檔
	if _, err := st.PutScriptDraft(ctx, u, "lab/m.json", "", "", []byte(`{"a":2}`)); err != nil {
		t.Fatal(err)
	}
	if _, err := st.PublishScriptDrafts(ctx, u, []string{"lab/m.json"}, true); err != nil {
		t.Fatal(err)
	}
	if got := idOf("lab/m.json", false); got != sid {
		t.Errorf("草稿發布後 id 要不變: %q vs %q", got, sid)
	}
	// 草稿發布時把研發基地的檔掛到某一課
	if err := st.PutScript(ctx, u, "lab/n.json", "", "", []byte(`{}`)); err != nil {
		t.Fatal(err)
	}
	nid := idOf("lab/n.json", true)
	if _, err := st.PutScriptDraft(ctx, u, "lab/n.json", "kids", "1.1", []byte(`{"b":1}`)); err != nil {
		t.Fatal(err)
	}
	if _, err := st.PublishScriptDrafts(ctx, u, []string{"lab/n.json"}, true); err != nil {
		t.Fatal(err)
	}
	if got := idOf("lab/n.json", false); got != nid || idOf("lab/n.json", true) != "" {
		t.Errorf("發布到課程 id 要不變: %q vs %q", got, nid)
	}
	// 簡介影片的檔:研發基地的旁白清單掛到課程
	if err := st.PutScript(ctx, u, "kids/intro.voice.json", "", "", []byte(`{}`)); err != nil {
		t.Fatal(err)
	}
	vid := idOf("kids/intro.voice.json", true)
	if err := st.db.Model(&courseRow{}).Where("id = ?", "kids").Update("intro_script", "kids/intro.json").Error; err != nil {
		t.Fatal(err)
	}
	if err := st.PutScript(ctx, u, "kids/intro.voice.json", "", "", []byte(`{"v":1}`)); err != nil {
		t.Fatal(err)
	}
	if got := idOf("kids/intro.voice.json", false); got != vid {
		t.Errorf("簡介旁白搬到課程 id 要不變: %q vs %q", got, vid)
	}
}

// script_id 遷移:補發給沒有 id 的列、不覆蓋已有的、可重複執行;搬到研發基地時 id 跟著走
func TestScriptIDsBackfillIdempotent(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	if err := st.PutScript(ctx, "boss@example.com", "kids/m.json", "kids", "0.1", []byte(`{}`)); err != nil {
		t.Fatal(err)
	}
	if err := st.PutScript(ctx, "boss@example.com", "lab/m.json", "", "", []byte(`{}`)); err != nil {
		t.Fatal(err)
	}
	var keep lessonFileRow
	st.db.First(&keep, "path = ?", "kids/m.json")
	// 模擬舊資料:studio 那列沒有 id
	st.db.Model(&studioFileRow{}).Where("path = ?", "lab/m.json").Update("script_id", nil)
	for i := 0; i < 2; i++ {
		if err := fillScriptIDs(st.db); err != nil {
			t.Fatal(err)
		}
	}
	var l lessonFileRow
	var sr studioFileRow
	st.db.First(&l, "path = ?", "kids/m.json")
	st.db.First(&sr, "path = ?", "lab/m.json")
	if l.ScriptID != keep.ScriptID || sr.ScriptID == "" {
		t.Errorf("補發只補沒有的: %q→%q、%q", keep.ScriptID, l.ScriptID, sr.ScriptID)
	}
	first := sr.ScriptID
	fillScriptIDs(st.db)
	st.db.First(&sr, "path = ?", "lab/m.json")
	if sr.ScriptID != first {
		t.Errorf("再跑一次 id 不變: %q→%q", first, sr.ScriptID)
	}
	files, err := st.ExportScripts(ctx, "")
	if err != nil {
		t.Fatal(err)
	}
	for _, f := range files {
		if f.ScriptID == "" {
			t.Errorf("匯出要帶 id: %+v", f)
		}
	}
}
