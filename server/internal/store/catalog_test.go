package store

import (
	"context"
	"errors"
	"path/filepath"
	"reflect"
	"testing"
)

// 匯出的課程資訊與腳本寫進空資料庫後,再匯出要一樣;已經有課程時拒絕。
func TestCatalogRoundTrip(t *testing.T) {
	ctx := context.Background()
	src, err := Open(filepath.Join(t.TempDir(), "a.db"))
	if err != nil {
		t.Fatal(err)
	}
	cat, err := src.ExportCatalog(ctx)
	if err != nil {
		t.Fatal(err)
	}
	dst, err := Connect(filepath.Join(t.TempDir(), "b.db"))
	if err != nil {
		t.Fatal(err)
	}
	files := []ScriptExportFile{
		{Path: "a.json", CourseID: cat.Courses[0].ID, LessonID: "1", Content: "{}", ScriptID: "scimport0001"},
		{Path: "b.json", Content: "{}"},
	}
	if len(cat.Translations) == 0 {
		t.Fatal("匯出沒有譯文")
	}
	if err := dst.InitCatalog(ctx, cat, files); err != nil {
		t.Fatal(err)
	}
	got, err := dst.ExportCatalog(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(got, cat) {
		t.Fatal("寫回後匯出的課程資訊不同")
	}
	out, err := dst.ExportScripts(ctx)
	if err != nil || len(out) != 2 {
		t.Fatalf("腳本 %d 個,err %v", len(out), err)
	}
	if out[0].ScriptID != "scimport0001" || out[1].ScriptID == "" {
		t.Errorf("匯入保留給定的 script id、沒給的補發: %+v", out)
	}
	if err := dst.ReplaceCatalog(ctx, cat, out, nil); err != nil {
		t.Fatal(err)
	}
	if again, _ := dst.ExportScripts(ctx); len(again) != 2 || again[0].ScriptID != out[0].ScriptID || again[1].ScriptID != out[1].ScriptID {
		t.Errorf("db pull(ReplaceCatalog)之後 id 不變: %+v → %+v", out, again)
	}
	if err := dst.InitCatalog(ctx, cat, nil); !errors.Is(err, ErrCoursesExist) {
		t.Fatalf("已有課程要拒絕,得到 %v", err)
	}
}

// 已經有腳本(初始化前就上傳過)的空資料庫也要能初始化,內容以備份為準。
func TestInitCatalogOverExistingScripts(t *testing.T) {
	ctx := context.Background()
	src, err := Open(filepath.Join(t.TempDir(), "a.db"))
	if err != nil {
		t.Fatal(err)
	}
	cat, err := src.ExportCatalog(ctx)
	if err != nil {
		t.Fatal(err)
	}
	dst, err := Connect(filepath.Join(t.TempDir(), "b.db"))
	if err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"a.json", "b.json"} {
		if err := dst.PutScript(ctx, "boss@example.com", name, "", "", []byte(`{"from":"before"}`)); err != nil {
			t.Fatal(err)
		}
	}
	files := []ScriptExportFile{
		{Path: "a.json", CourseID: cat.Courses[0].ID, LessonID: "1", Content: `{"from":"backup"}`},
		{Path: "b.json", Content: `{"from":"backup"}`},
	}
	if err := dst.InitCatalog(ctx, cat, files); err != nil {
		t.Fatal(err)
	}
	out, err := dst.ExportScripts(ctx)
	if err != nil || len(out) != 2 {
		t.Fatalf("腳本 %d 個,err %v", len(out), err)
	}
	for _, f := range out {
		if f.Content != `{"from":"backup"}` {
			t.Fatalf("%s 沒有用備份的內容:%s", f.Path, f.Content)
		}
	}
}

// 匯入檔裡旁白檔排在主腳本前面、或主腳本根本不在清單:前者照樣寫入,後者略過旁白檔,整批不失敗。
func TestInitCatalogCompanionOrder(t *testing.T) {
	ctx := context.Background()
	src, err := Open(filepath.Join(t.TempDir(), "a.db"))
	if err != nil {
		t.Fatal(err)
	}
	cat, err := src.ExportCatalog(ctx)
	if err != nil {
		t.Fatal(err)
	}
	dst, err := Connect(filepath.Join(t.TempDir(), "b.db"))
	if err != nil {
		t.Fatal(err)
	}
	files := []ScriptExportFile{
		{Path: "lab/z.voice.json", Content: `{"v":1}`},
		{Path: "lab/z.json", Content: "{}"},
		{Path: "lab/orphan.voice.json", Content: `{"v":2}`},
	}
	if err := dst.InitCatalog(ctx, cat, files); err != nil {
		t.Fatalf("孤兒旁白不該讓整批匯入失敗: %v", err)
	}
	got, err := sb.getFiles(dst.db, fileFilter{Unowned: true})
	if err != nil {
		t.Fatal(err)
	}
	have := map[string]string{}
	for _, f := range got {
		have[f.Path] = f.Content
	}
	if have["lab/z.json"] != "{}" || have["lab/z.voice.json"] != `{"v":1}` {
		t.Errorf("主腳本與旁白都要寫入: %v", have)
	}
	if _, ok := have["lab/orphan.voice.json"]; ok {
		t.Errorf("沒有孤兒旁白,要略過: %v", have)
	}
}
