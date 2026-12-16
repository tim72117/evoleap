package store

import (
	"context"
	"errors"
	"os"
	"sync"
	"strings"
	"testing"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// 腳本只走新表之後的修正:v0.86.1 遷移資料的啟動回填、簡介影片草稿、草稿專屬腳本原地發布、旁白先於主腳本、旁白歸屬、查詢數上限、課改名與刪課時的草稿目標。

// legacyShape 用 v0.86.1 遷移的資料形狀建腳本:新欄位(is_draft_main、base_hash、draft_course_id、draft_lesson_key、flags_backfilled、軌的 base_hash、updated_by、updated_at)都留預設值。
type legacyShape struct {
	t  *testing.T
	st *Store
}

func (l legacyShape) must(err error) {
	l.t.Helper()
	if err != nil {
		l.t.Fatal(err)
	}
}

func (l legacyShape) script(id, path, source string) {
	l.must(l.st.db.Omit(clause.Associations).Create(&scriptRow{ID: id, Kind: "stage", Title: path, CreatedAt: now()}).Error)
	l.must(l.st.db.Omit(clause.Associations).Create(&scriptAliasRow{Path: path, ScriptID: id, Source: source}).Error)
}

func (l legacyShape) version(id, script string, n int, content, status string) {
	v := scriptVersionRow{ID: id, ScriptID: script, Number: n, Content: content, Hash: contentHash(content), SentenceHashes: "[]", Status: status,
		CreatedBy: "ed@example.com", CreatedAt: time.Date(2026, 12, 1, 10, n, 0, 0, time.UTC)}
	if status == VersionPublished {
		t := v.CreatedAt
		v.PublishedAt = &t
	}
	l.must(l.st.db.Omit(clause.Associations).Create(&v).Error)
	col := "published_version_id"
	if status == VersionDraft {
		col = "draft_version_id"
	}
	l.must(l.st.db.Model(&scriptRow{}).Where("id = ?", script).Update(col, id).Error)
}

// track 建旁白軌;legacyID 不是空的是已發布的軌(同時建別名),空的是草稿的軌;reuses 不是空的是沿用已發布軌(內容留空)
func (l legacyShape) track(id, version, script, path, content, legacyID, reuses string) {
	t := scriptTrackRow{ID: id, ScriptVersionID: version, Kind: TrackVoice, Lang: DefaultLang, Content: content, Hash: contentHash(content), SourceHash: "x", LegacyPath: path}
	if reuses != "" {
		t.Content, t.Hash, t.LegacyPath = "", "", ""
		t.ReusesTrackID = &reuses
	}
	if legacyID != "" {
		t.LegacyScriptID = &legacyID
		l.must(l.st.db.Omit(clause.Associations).Create(&scriptAliasRow{Path: path, ScriptID: script, TrackKind: TrackVoice, Source: aliasPublished}).Error)
	}
	l.must(l.st.db.Omit(clause.Associations).Create(&t).Error)
}

func (l legacyShape) owner(script, course, lesson string) {
	key := ""
	if lesson != "" {
		var keys []string
		l.must(l.st.db.Model(&lessonRow{}).Where("course_id = ? AND id = ?", course, lesson).Pluck("lesson_key", &keys).Error)
		if len(keys) != 1 || keys[0] == "" {
			l.t.Fatalf("找不到課 %s %s 的 key", course, lesson)
		}
		key = keys[0]
	}
	l.must(l.st.db.Omit(clause.Associations).Create(&lessonScriptRow{ScriptID: script, CourseID: course, LessonKey: key, Role: RoleExtra}).Error)
}

// seedLegacy 建五支腳本:
//
//	scA1 已發布主腳本與旁白,草稿改了主腳本與旁白
//	scB1 草稿專屬(沒有已發布版本)
//	scC1 已發布,草稿只有旁白(草稿版本的主腳本內容是已發布內容的副本)
//	scE1 已發布主腳本與旁白,草稿改了主腳本、旁白沿用已發布的
//	scD1 課程簡介影片(kids,課號空)已發布,草稿改了主腳本
func seedLegacy(t *testing.T, st *Store) legacyShape {
	l := legacyShape{t, st}
	// A
	l.script("scA1", "kids/a.json", aliasPublished)
	l.version("svA1", "scA1", 1, `{"v":1}`, VersionPublished)
	l.track("stA1", "svA1", "scA1", "kids/a.voice.json", `["a"]`, "scA1voice", "")
	l.version("svA2", "scA1", 2, `{"v":2}`, VersionDraft)
	l.track("stA2", "svA2", "scA1", "kids/a.voice.json", `["a2"]`, "", "")
	l.owner("scA1", "kids", "1.1")
	// B
	l.script("scB1", "kids/b.json", aliasDraft)
	l.version("svB1", "scB1", 1, `{"b":1}`, VersionDraft)
	l.owner("scB1", "kids", "1.1")
	// C
	l.script("scC1", "kids/c.json", aliasPublished)
	l.version("svC1", "scC1", 1, `{"c":1}`, VersionPublished)
	l.track("stC1", "svC1", "scC1", "kids/c.voice.json", `["c"]`, "scC1voice", "")
	l.version("svC2", "scC1", 2, `{"c":1}`, VersionDraft)
	l.track("stC2", "svC2", "scC1", "kids/c.voice.json", `["c2"]`, "", "")
	l.owner("scC1", "kids", "1.1")
	// E
	l.script("scE1", "kids/e.json", aliasPublished)
	l.version("svE1", "scE1", 1, `{"e":1}`, VersionPublished)
	l.track("stE1", "svE1", "scE1", "kids/e.voice.json", `["e"]`, "scE1voice", "")
	l.version("svE2", "scE1", 2, `{"e":2}`, VersionDraft)
	l.track("stE2", "svE2", "scE1", "", "", "", "stE1")
	l.owner("scE1", "kids", "1.1")
	// D(kids 的簡介影片是 guide/kids.json)
	l.script("scD1", "guide/kids.json", aliasPublished)
	l.version("svD1", "scD1", 1, `{"d":1}`, VersionPublished)
	l.version("svD2", "scD1", 2, `{"d":2}`, VersionDraft)
	l.owner("scD1", "kids", "")
	return l
}

func draftPaths(t *testing.T, st *Store) map[string]ScriptDraft {
	t.Helper()
	ds, err := st.ScriptDrafts(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	out := map[string]ScriptDraft{}
	for _, d := range ds {
		out[d.Path] = d
	}
	return out
}

func published(t *testing.T, st *Store, path string) fileRow {
	t.Helper()
	fs, err := sb.getFiles(st.db, fileFilter{Path: path})
	if err != nil || len(fs) != 1 {
		t.Fatalf("%s 已發布的檔: %+v %v", path, fs, err)
	}
	return fs[0]
}

func scriptOf(t *testing.T, st *Store, id string) scriptRow {
	t.Helper()
	var sc scriptRow
	if err := st.db.First(&sc, "id = ?", id).Error; err != nil {
		t.Fatalf("腳本 %s: %v", id, err)
	}
	return sc
}

// v0.86.1 遷移的資料(新欄位都是預設值)在啟動回填之後:草稿列得出來、取得到內容、丟得掉、發布不被當過時、再送草稿是更新同一個草稿版本。
func TestBackfillLegacyDraftShape(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	seedLegacy(t, st)
	const u = "boss@example.com"

	// 回填之前新版看不到草稿(重現問題),回填之後才有
	before := draftPaths(t, st)
	for _, p := range []string{"kids/a.json", "kids/b.json", "kids/e.json", "guide/kids.json"} {
		if _, ok := before[p]; ok {
			t.Fatalf("回填之前看不到主腳本草稿 %s: %v", p, before)
		}
	}
	for i := 0; i < 2; i++ { // 重複執行(重啟)結果相同
		if err := backfillScriptDraftFlags(st.db); err != nil {
			t.Fatal(err)
		}
	}
	got := draftPaths(t, st)
	want := []string{"kids/a.json", "kids/a.voice.json", "kids/b.json", "kids/c.voice.json", "kids/e.json", "guide/kids.json"}
	if len(got) != len(want) {
		t.Fatalf("草稿 %d 份,要 %d 份: %v", len(got), len(want), got)
	}
	for _, p := range want {
		d, ok := got[p]
		if !ok {
			t.Fatalf("少了草稿 %s: %v", p, got)
		}
		if d.Stale {
			t.Errorf("%s 不該被當成過時: %+v", p, d)
		}
		if d.New != (p == "kids/b.json") {
			t.Errorf("%s New = %v", p, d.New)
		}
		if d.UpdatedBy != "ed@example.com" {
			t.Errorf("%s UpdatedBy = %q", p, d.UpdatedBy)
		}
	}
	if _, ok := got["kids/c.json"]; ok {
		t.Error("只有旁白草稿的腳本,主腳本不算草稿")
	}
	if c, err := st.ScriptDraftContent(ctx, "kids/a.json"); err != nil || c != `{"v":2}` {
		t.Errorf("draft-get: %q %v", c, err)
	}
	if got["guide/kids.json"].CourseID != "kids" || got["guide/kids.json"].LessonID != "" {
		t.Errorf("簡介影片草稿的歸屬: %+v", got["guide/kids.json"])
	}

	// 對既有草稿再送草稿:更新同一個草稿版本,已發布內容不動
	if _, err := st.PutScriptDraft(ctx, u, "kids/a.json", "", "", []byte(`{"v":3}`)); err != nil {
		t.Fatal(err)
	}
	if sc := scriptOf(t, st, "scA1"); sc.DraftVersionID == nil || *sc.DraftVersionID != "svA2" {
		t.Errorf("要更新同一個草稿版本: %+v", sc.DraftVersionID)
	}
	var n int64
	st.db.Model(&scriptVersionRow{}).Where("script_id = ? AND status = ?", "scA1", VersionDraft).Count(&n)
	if n != 1 {
		t.Errorf("草稿版本 %d 個", n)
	}
	if published(t, st, "kids/a.json").Content != `{"v":1}` {
		t.Error("草稿不能蓋掉已發布內容")
	}

	// 丟草稿:沿用已發布旁白軌的草稿也能丟(不違反外鍵)
	if err := st.DropScriptDraft(ctx, "kids/e.json"); err != nil {
		t.Fatalf("丟 e 的草稿: %v", err)
	}
	if sc := scriptOf(t, st, "scE1"); sc.DraftVersionID != nil {
		t.Errorf("e 的草稿版本要拿掉: %v", *sc.DraftVersionID)
	}
	if err := st.DropScriptDraft(ctx, "kids/c.voice.json"); err != nil {
		t.Fatalf("丟 c 的旁白草稿: %v", err)
	}
	if sc := scriptOf(t, st, "scC1"); sc.DraftVersionID != nil {
		t.Error("c 只剩旁白草稿,丟掉後草稿版本要拿掉")
	}

	// 發布:不被當過時;主腳本連旁白一起
	if _, err := st.PublishScriptDrafts(ctx, u, []string{"kids/a.json"}, false); err != nil {
		t.Fatalf("發布 a: %v", err)
	}
	if published(t, st, "kids/a.json").Content != `{"v":3}` || published(t, st, "kids/a.voice.json").Content != `["a2"]` {
		t.Error("a 發布後主腳本與旁白都換成草稿")
	}
	// 草稿專屬腳本發布:script id 不變(原地)
	if _, err := st.PublishScriptDrafts(ctx, u, []string{"kids/b.json"}, false); err != nil {
		t.Fatalf("發布 b: %v", err)
	}
	if f := published(t, st, "kids/b.json"); f.ScriptID != "scB1" || f.CourseID != "kids" || f.LessonID != "1.1" || f.Content != `{"b":1}` {
		t.Errorf("b 發布後: %+v", f)
	}
	// 課程簡介影片(課號空)發布
	if _, err := st.PublishScriptDrafts(ctx, u, []string{"guide/kids.json"}, false); err != nil {
		t.Fatalf("發布簡介影片: %v", err)
	}
	if f := published(t, st, "guide/kids.json"); f.Content != `{"d":2}` || f.CourseID != "kids" || f.LessonID != "" || f.ScriptID != "scD1" {
		t.Errorf("簡介影片發布後: %+v", f)
	}
	if left := draftPaths(t, st); len(left) != 0 {
		t.Errorf("都處理完了不該還有草稿: %v", left)
	}
}

// 回填只處理一次:新版建立的草稿版本(含只送旁白草稿的)重啟後不會被改動
func TestBackfillDoesNotTouchNewDrafts(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const u = "boss@example.com"
	if err := st.PutScript(ctx, u, "kids/n.json", "kids", "1.1", []byte(`{"n":1}`)); err != nil {
		t.Fatal(err)
	}
	if err := st.PutScript(ctx, u, "kids/n.voice.json", "kids", "1.1", []byte(`["x"]`)); err != nil {
		t.Fatal(err)
	}
	if _, err := st.PutScriptDraft(ctx, u, "kids/n.voice.json", "", "", []byte(`["y"]`)); err != nil {
		t.Fatal(err)
	}
	// 之後主腳本直接改版:只有旁白草稿的草稿版本內容跟著已發布內容走
	if err := st.PutScript(ctx, u, "kids/n.json", "kids", "1.1", []byte(`{"n":2}`)); err != nil {
		t.Fatal(err)
	}
	before := draftPaths(t, st)
	if err := backfillScriptDraftFlags(st.db); err != nil {
		t.Fatal(err)
	}
	after := draftPaths(t, st)
	if len(before) != 1 || len(after) != 1 || after["kids/n.voice.json"].Stale {
		t.Fatalf("回填前 %v 後 %v", before, after)
	}
}

// 課程簡介影片(課號是空的)的草稿:送草稿、再送草稿、發布都成功。
func TestIntroScriptDraftTwiceAndPublish(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const u = "boss@example.com"
	intro := "guide/kids.json"
	if err := st.PutScript(ctx, u, intro, "", "", []byte(`{"v":1}`)); err != nil {
		t.Fatal(err)
	}
	if f := published(t, st, intro); f.CourseID != "kids" || f.LessonID != "" {
		t.Fatalf("簡介影片應該掛在 kids 課程底下: %+v", f)
	}
	if _, err := st.PutScriptDraft(ctx, u, intro, "", "", []byte(`{"v":2}`)); err != nil {
		t.Fatalf("第一次送草稿: %v", err)
	}
	d, err := st.PutScriptDraft(ctx, u, intro, "", "", []byte(`{"v":3}`))
	if err != nil {
		t.Fatalf("第二次送草稿: %v", err)
	}
	if d.CourseID != "kids" || d.LessonID != "" {
		t.Errorf("草稿的歸屬: %+v", d)
	}
	// 明確帶 course、不帶課號也行(CLI 的寫法)
	if _, err := st.PutScriptDraft(ctx, u, intro, "kids", "", []byte(`{"v":4}`)); err != nil {
		t.Fatalf("明確指定課程: %v", err)
	}
	if _, err := st.PublishScriptDrafts(ctx, u, []string{intro}, false); err != nil {
		t.Fatalf("發布: %v", err)
	}
	if f := published(t, st, intro); f.Content != `{"v":4}` || f.CourseID != "kids" || f.LessonID != "" {
		t.Errorf("發布後: %+v", f)
	}
	// 別門課的簡介影片不能拿來掛(課號空只能用在那門課自己的簡介影片)
	if _, err := st.PutScriptDraft(ctx, u, intro, "web", "", []byte(`{}`)); !errors.Is(err, ErrInvalidCourseData) {
		t.Errorf("別門課: %v", err)
	}
}

// 草稿專屬的腳本第一次發布:script id、版本、課關聯原地保留,旁白草稿一起變成已發布。
func TestDraftOnlyPublishKeepsScriptID(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const u = "boss@example.com"
	const p = "kids/fresh.json"
	if _, err := st.PutScriptDraft(ctx, u, p, "kids", "3.1", []byte(`{"f":1}`)); err != nil {
		t.Fatal(err)
	}
	if _, err := st.PutScriptDraft(ctx, u, "kids/fresh.voice.json", "", "", []byte(`["旁白"]`)); err != nil {
		t.Fatal(err)
	}
	mains, err := nbMains(st.db, p)
	if err != nil || len(mains) != 1 {
		t.Fatalf("草稿專屬腳本: %+v %v", mains, err)
	}
	id, draftVer := mains[0].sc.ID, *mains[0].sc.DraftVersionID
	var scripts int64
	st.db.Model(&scriptRow{}).Count(&scripts)

	if _, err := st.PublishScriptDrafts(ctx, u, []string{p}, false); err != nil {
		t.Fatal(err)
	}
	f := published(t, st, p)
	if f.ScriptID != id || f.CourseID != "kids" || f.LessonID != "3.1" || f.Content != `{"f":1}` {
		t.Errorf("發布後: %+v(原 id %s)", f, id)
	}
	sc := scriptOf(t, st, id)
	if sc.PublishedVersionID == nil || *sc.PublishedVersionID != draftVer || sc.DraftVersionID != nil {
		t.Errorf("草稿版本要原地升為已發布: %+v", sc)
	}
	var after int64
	st.db.Model(&scriptRow{}).Count(&after)
	if after != scripts {
		t.Errorf("不能新建腳本再刪舊的: %d → %d", scripts, after)
	}
	var al scriptAliasRow
	if err := st.db.First(&al, "script_id = ? AND track_kind = ''", id).Error; err != nil || al.Source != aliasPublished {
		t.Errorf("別名來源要改成已發布: %+v %v", al, err)
	}
	if v := published(t, st, "kids/fresh.voice.json"); v.Content != `["旁白"]` {
		t.Errorf("旁白一起發布: %+v", v)
	}
	if len(draftPaths(t, st)) != 0 {
		t.Error("發布後草稿要消失")
	}
	var vers int64
	st.db.Model(&scriptVersionRow{}).Where("script_id = ?", id).Count(&vers)
	if vers != 1 {
		t.Errorf("版本歷史 %d 個", vers)
	}
	// 直接用 PutScript 發布也一樣原地
	if _, err := st.PutScriptDraft(ctx, u, "kids/fresh2.json", "kids", "3.1", []byte(`{"g":1}`)); err != nil {
		t.Fatal(err)
	}
	m2, _ := nbMains(st.db, "kids/fresh2.json")
	if err := st.PutScript(ctx, u, "kids/fresh2.json", "kids", "3.1", []byte(`{"g":2}`)); err != nil {
		t.Fatal(err)
	}
	if f := published(t, st, "kids/fresh2.json"); f.ScriptID != m2[0].sc.ID || f.Content != `{"g":2}` {
		t.Errorf("PutScript 發布草稿專屬腳本: %+v", f)
	}
}

// 旁白先於主腳本:主腳本只有草稿時旁白存進草稿,主腳本發布時一起發布;連草稿都沒有的孤兒旁白才拒絕。
func TestCompanionBeforeMain(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const u = "boss@example.com"
	if err := st.PutScript(ctx, u, "zz/orphan.voice.json", "", "", []byte(`{}`)); !errors.Is(err, ErrInvalidCourseData) {
		t.Fatalf("孤兒旁白要拒絕: %v", err)
	}
	if _, err := st.PutScriptDraft(ctx, u, "zz/m.json", "", "", []byte(`{"m":1}`)); err != nil {
		t.Fatal(err)
	}
	if err := st.PutScript(ctx, u, "zz/m.voice.json", "", "", []byte(`{"clips":{}}`)); err != nil {
		t.Fatalf("主腳本只有草稿時旁白能先上傳: %v", err)
	}
	if err := st.PutScript(ctx, u, "zz/m.mix.json", "", "", []byte(`{"chapters":[]}`)); err != nil {
		t.Fatalf("音軌也能: %v", err)
	}
	ds := draftPaths(t, st)
	if _, ok := ds["zz/m.voice.json"]; !ok || len(ds) != 3 {
		t.Fatalf("旁白、音軌存成草稿的軌: %v", ds)
	}
	if _, err := st.PublishScriptDrafts(ctx, u, []string{"zz/m.json"}, false); err != nil {
		t.Fatal(err)
	}
	for _, p := range []string{"zz/m.json", "zz/m.voice.json", "zz/m.mix.json"} {
		published(t, st, p)
	}
	// 主腳本與旁白都發布之後,主腳本先、旁白後的原本順序也照舊
	if err := st.PutScript(ctx, u, "zz/n.json", "", "", []byte(`{}`)); err != nil {
		t.Fatal(err)
	}
	if err := st.PutScript(ctx, u, "zz/n.voice.json", "", "", []byte(`{}`)); err != nil {
		t.Fatal(err)
	}
}

// 旁白檔的歸屬跟著主腳本:帶了和主腳本不一致的課要回錯誤,也不會把整支腳本改掛到別課。
func TestCompanionOwnerFollowsMain(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const u = "boss@example.com"
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	must(st.PutScript(ctx, u, "kids/o.json", "kids", "1.1", []byte(`{}`)))
	must(st.PutScript(ctx, u, "kids/o.voice.json", "kids", "1.1", []byte(`{"v":1}`)))
	if err := st.PutScript(ctx, u, "kids/o.voice.json", "kids", "3.1", []byte(`{"v":2}`)); !errors.Is(err, ErrInvalidCourseData) {
		t.Errorf("旁白帶別課: %v", err)
	}
	// 新旁白帶了別課也一樣
	if err := st.PutScript(ctx, u, "kids/o.mix.json", "kids", "3.1", []byte(`{}`)); !errors.Is(err, ErrInvalidCourseData) {
		t.Errorf("新音軌帶別課: %v", err)
	}
	// 主腳本是未歸屬的,旁白不能自己指定歸屬(不會把整支腳本掛走)
	must(st.PutScript(ctx, u, "lab/u.json", "", "", []byte(`{}`)))
	must(st.PutScript(ctx, u, "lab/u.voice.json", "", "", []byte(`{}`)))
	if err := st.PutScript(ctx, u, "lab/u.voice.json", "kids", "1.1", []byte(`{"x":1}`)); !errors.Is(err, ErrInvalidCourseData) {
		t.Errorf("未歸屬主腳本的旁白帶課: %v", err)
	}
	for _, c := range []struct{ path, course, lesson string }{{"kids/o.json", "kids", "1.1"}, {"lab/u.json", "", ""}} {
		if f := published(t, st, c.path); f.CourseID != c.course || f.LessonID != c.lesson {
			t.Errorf("%s 的歸屬不能被旁白改掉: %+v", c.path, f)
		}
	}
	// 一致時照常換內容
	must(st.PutScript(ctx, u, "kids/o.voice.json", "kids", "1.1", []byte(`{"v":3}`)))
	if published(t, st, "kids/o.voice.json").Content != `{"v":3}` {
		t.Error("旁白內容要更新")
	}
}

// 批次匯入:旁白沒有主腳本時略過並回報,同一路徑兩筆時有歸屬的優先(不管順序)。
func TestCatalogReportSkippedAndDuplicates(t *testing.T) {
	ctx := context.Background()
	src := openSeeded(t)
	cat, err := src.ExportCatalog(ctx)
	if err != nil {
		t.Fatal(err)
	}
	course := cat.Courses[0].ID
	var lesson string
	for _, u := range cat.Courses[0].Units {
		if len(u.Lessons) > 0 && lesson == "" {
			lesson = u.Lessons[0].ID
		}
	}
	for _, order := range []string{"unowned-first", "owned-first"} {
		dst := openSeededEmpty(t)
		unowned := ScriptExportFile{Path: "dup/a.json", Content: `{"from":"studio"}`}
		owned := ScriptExportFile{Path: "dup/a.json", CourseID: course, LessonID: lesson, Content: `{"from":"lesson"}`}
		files := []ScriptExportFile{unowned, owned}
		if order == "owned-first" {
			files = []ScriptExportFile{owned, unowned}
		}
		files = append(files, ScriptExportFile{Path: "lab/orphan.voice.json", Content: `{}`})
		rep, err := dst.InitCatalogReport(ctx, cat, files)
		if err != nil {
			t.Fatal(err)
		}
		if len(rep.Skipped) != 1 || rep.Skipped[0] != "lab/orphan.voice.json" {
			t.Errorf("%s 略過的路徑要回報: %+v", order, rep)
		}
		if len(rep.Duplicates) != 1 || rep.Duplicates[0] != "dup/a.json" {
			t.Errorf("%s 重複的路徑要回報: %+v", order, rep)
		}
		f := published(t, dst, "dup/a.json")
		if f.CourseID != course || f.LessonID != lesson || f.Content != `{"from":"lesson"}` {
			t.Errorf("%s 要留有歸屬的那筆: %+v", order, f)
		}
	}
}

func openSeededEmpty(t *testing.T) *Store {
	t.Helper()
	st, err := Connect(t.TempDir() + "/e.db")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	return st
}

// 單檔取用的查詢數有上限,而且不整張讀 lessons。
func TestSingleFileQueryCount(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const u = "boss@example.com"
	if err := st.PutScript(ctx, u, "kids/q.json", "kids", "1.1", []byte(`{}`)); err != nil {
		t.Fatal(err)
	}
	if err := st.PutScript(ctx, u, "kids/q.voice.json", "kids", "1.1", []byte(`{}`)); err != nil {
		t.Fatal(err)
	}
	var sqls []string
	record := func(db *gorm.DB) { sqls = append(sqls, db.Statement.SQL.String()) }
	st.db.Callback().Query().After("gorm:query").Register("test:count_query", record)
	st.db.Callback().Row().After("gorm:row").Register("test:count_row", record)
	t.Cleanup(func() {
		st.db.Callback().Query().Remove("test:count_query")
		st.db.Callback().Row().Remove("test:count_row")
	})
	check := func(name string, limit int, fn func()) {
		t.Helper()
		sqls = nil
		fn()
		if len(sqls) > limit {
			t.Errorf("%s 查了 %d 次,上限 %d:\n%s", name, len(sqls), limit, strings.Join(sqls, "\n"))
		}
		for _, q := range sqls {
			if strings.Contains(q, "FROM `lessons`") || strings.Contains(q, `FROM "lessons"`) {
				if !strings.Contains(q, "WHERE") {
					t.Errorf("%s 不該整張讀 lessons: %s", name, q)
				}
			}
		}
	}
	check("getFiles 主腳本", 8, func() {
		if fs, err := sb.getFiles(st.db, fileFilter{Path: "kids/q.json"}); err != nil || len(fs) != 1 {
			t.Fatalf("%v %v", fs, err)
		}
	})
	check("getFiles 旁白", 8, func() {
		if fs, err := sb.getFiles(st.db, fileFilter{Owned: true, Path: "kids/q.voice.json"}); err != nil || len(fs) != 1 {
			t.Fatalf("%v %v", fs, err)
		}
	})
	check("ScriptFileOf", 8, func() {
		if _, err := st.ScriptFileOf(ctx, "kids/q.json"); err != nil {
			t.Fatal(err)
		}
	})
	check("ScriptPaths", 6, func() {
		if ps, err := st.ScriptPaths(ctx); err != nil || len(ps) < 2 {
			t.Fatalf("%v %v", ps, err)
		}
	})
}

// 課改名、刪課:草稿指定的課跟著改、刪課後清掉。
func TestDraftTargetFollowsLessonRenameAndDelete(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const u = "boss@example.com"
	const p = "kids/t.json"
	if _, err := st.PutScriptDraft(ctx, u, p, "kids", "3.1", []byte(`{"t":1}`)); err != nil {
		t.Fatal(err)
	}
	// 課號改名:草稿掛的是 lesson_key,仍然指到同一課
	if err := st.RenameLesson(ctx, u, "kids", "3.1", "3.2"); err != nil {
		t.Fatal(err)
	}
	if d := draftPaths(t, st)[p]; d.CourseID != "kids" || d.LessonID != "3.2" {
		t.Errorf("改名後草稿的課: %+v", d)
	}
	// 暫存成 "?課號" 的(送草稿時 lessons 表查不到)改名時跟著改
	st.db.Model(&scriptVersionRow{}).Where("draft_course_id = ?", "kids").Update("draft_lesson_key", "?3.2")
	st.db.Model(&lessonScriptRow{}).Where("course_id = ? AND lesson_key <> ''", "kids").Update("lesson_key", "?3.2")
	if err := st.RenameLesson(ctx, u, "kids", "3.2", "3.3"); err != nil {
		t.Fatal(err)
	}
	var v scriptVersionRow
	if err := st.db.Where("draft_course_id = ?", "kids").First(&v).Error; err != nil || strings.HasPrefix(v.DraftLessonKey, nbUnknownPrefix) || v.DraftLessonKey == "" {
		t.Errorf("草稿的 draft_lesson_key 要跟著改: %+v %v", v.DraftLessonKey, err)
	}
	if d := draftPaths(t, st)[p]; d.LessonID != "3.3" {
		t.Errorf("改名後草稿的課: %+v", d)
	}
	// 刪課:草稿保留、指定的目標清掉
	draft := "draft"
	if err := st.UpdateLesson(ctx, u, "kids", "3.3", LessonPatch{Status: &draft}); err != nil {
		t.Fatal(err)
	}
	if err := st.DeleteLesson(ctx, u, "kids", "3.3"); err != nil {
		t.Fatal(err)
	}
	d, ok := draftPaths(t, st)[p]
	if !ok || d.CourseID != "" || d.LessonID != "" {
		t.Errorf("刪課後草稿要保留、目標清掉: %+v %v", d, ok)
	}
	var left int64
	st.db.Model(&scriptVersionRow{}).Where("draft_course_id <> '' OR draft_lesson_key <> ''").Count(&left)
	if left != 0 {
		t.Errorf("還有 %d 個草稿版本指著已刪的課", left)
	}
}

// 兩個實例同時啟動(都跑回填):在 Postgres 上都成功,結果和只跑一次相同。
func TestPostgresBackfillConcurrent(t *testing.T) {
	if os.Getenv("PG_TEST_DSN") == "" {
		t.Skip("沒設 PG_TEST_DSN")
	}
	st := openSeeded(t)
	seedLegacy(t, st)
	var wg sync.WaitGroup
	errs := make([]error, 4)
	for i := range errs {
		wg.Add(1)
		go func() {
			defer wg.Done()
			errs[i] = backfillScriptDraftFlags(st.db)
		}()
	}
	wg.Wait()
	for _, err := range errs {
		if err != nil {
			t.Fatal(err)
		}
	}
	got := draftPaths(t, st)
	if len(got) != 6 {
		t.Fatalf("草稿 %d 份: %v", len(got), got)
	}
	for p, d := range got {
		if d.Stale {
			t.Errorf("%s 不該過時", p)
		}
	}
}
