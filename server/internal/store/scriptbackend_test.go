package store

import (
	"context"
	"errors"
	"testing"
)

// 腳本資料表的語意:已發布版本不可變(改內容新增版本)、旁白不被主腳本的更新覆蓋、草稿是獨立的草稿版本、沒有主腳本的旁白不能寫、課被刪時腳本保留
func TestScriptBackendSemantics(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const u = "boss@example.com"
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	content := func(path string) string {
		fs, err := sb.getFiles(st.db, fileFilter{Path: path})
		must(err)
		if len(fs) != 1 {
			t.Fatalf("%s 有 %d 份", path, len(fs))
		}
		return fs[0].Content
	}
	// 沒有主腳本的旁白不能寫
	if err := st.PutScript(ctx, u, "kids/s.voice.json", "kids", "1.1", []byte(`[]`)); !errors.Is(err, ErrInvalidCourseData) {
		t.Errorf("孤兒旁白: %v", err)
	}
	must(st.PutScript(ctx, u, "kids/s.json", "kids", "1.1", []byte(`{"v":1}`)))
	must(st.PutScript(ctx, u, "kids/s.voice.json", "kids", "1.1", []byte(`["旁白"]`)))
	// 主腳本改內容:新增已發布版本,旁白軌跟過去、內容不變
	must(st.PutScript(ctx, u, "kids/s.json", "kids", "1.1", []byte(`{"v":2}`)))
	if content("kids/s.json") != `{"v":2}` || content("kids/s.voice.json") != `["旁白"]` {
		t.Errorf("旁白不能被主腳本的更新蓋掉")
	}
	var versions int64
	st.db.Model(&scriptVersionRow{}).Where("status = ?", VersionPublished).Count(&versions)
	if versions < 2 {
		t.Errorf("已發布版本只增不改: %d", versions)
	}
	// 草稿:不動已發布內容;發布後才換
	if _, err := st.PutScriptDraft(ctx, u, "kids/s.json", "", "", []byte(`{"v":3}`)); err != nil {
		t.Fatal(err)
	}
	if content("kids/s.json") != `{"v":2}` {
		t.Error("草稿不能改已發布版本")
	}
	if got, err := st.ScriptDraftContent(ctx, "kids/s.json"); err != nil || got != `{"v":3}` {
		t.Errorf("草稿內容: %q %v", got, err)
	}
	if _, err := st.PublishScriptDrafts(ctx, u, []string{"kids/s.json"}, false); err != nil {
		t.Fatal(err)
	}
	if content("kids/s.json") != `{"v":3}` || content("kids/s.voice.json") != `["旁白"]` {
		t.Error("發布後主腳本換成草稿、旁白不變")
	}
	if _, err := st.ScriptDraftContent(ctx, "kids/s.json"); !errors.Is(err, ErrDraftNotFound) {
		t.Errorf("發布後草稿消失: %v", err)
	}
	// 刪課:腳本保留成未歸屬
	draft := "draft"
	must(st.UpdateLesson(ctx, u, "kids", "1.1", LessonPatch{Status: &draft}))
	must(st.DeleteLesson(ctx, u, "kids", "1.1"))
	fs, _ := sb.getFiles(st.db, fileFilter{Unowned: true, Paths: []string{"kids/s.json", "kids/s.voice.json"}})
	if len(fs) != 2 {
		t.Errorf("刪課後腳本與旁白都保留成未歸屬: %+v", fs)
	}
}
