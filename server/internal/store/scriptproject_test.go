package store

import (
	"context"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"testing"

	"github.com/tim72117/evoleap/internal/store/storetest/fixture"
	"gorm.io/gorm"
)

// scratchDSN 判斷連線字串是不是拋棄式資料庫:主機只能是本機,資料庫名稱要以 scratch_ 或 test_ 開頭(CI 的 Postgres service 用預設的 postgres)。
func scratchDSN(dsn string) bool {
	u, err := url.Parse(dsn)
	if err != nil || (u.Scheme != "postgres" && u.Scheme != "postgresql") {
		return false
	}
	if h := u.Hostname(); h != "localhost" && h != "127.0.0.1" && h != "::1" {
		return false
	}
	name := strings.TrimPrefix(u.Path, "/")
	return strings.HasPrefix(name, "scratch_") || strings.HasPrefix(name, "test_") || name == "postgres"
}

// openScriptStore 開乾淨的資料庫:設了 TEST_DATABASE_URL 就用 Postgres(只能是拋棄式的 scratch 資料庫:
// 連線字串裡要有 scratch 或 test,會清掉 public schema),否則用暫存的 SQLite。
func openScriptStore(t *testing.T) *Store {
	t.Helper()
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		dsn = filepath.Join(t.TempDir(), "test.db")
	} else {
		if !scratchDSN(dsn) {
			t.Skip("TEST_DATABASE_URL 不是拋棄式資料庫(主機要是 localhost/127.0.0.1,資料庫名稱要是 scratch_*、test_* 或 CI 的 postgres),測試會清掉 public schema,略過")
		}
		db, err := gorm.Open(dialector(dsn), &gorm.Config{})
		if err != nil {
			t.Fatal(err)
		}
		if err := db.Exec("DROP SCHEMA public CASCADE; CREATE SCHEMA public").Error; err != nil {
			t.Fatal(err)
		}
		sqlDB, _ := db.DB()
		sqlDB.Close()
	}
	st, err := Connect(dsn)
	if err != nil {
		t.Fatal(err)
	}
	if err := st.Seed(context.Background(), fixture.Topics, fixture.Courses, fixture.I18nEN); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	return st
}

// shadowSnapshot 把新表「現在」的狀態攤成排序後的文字(不含歷史版本、不含隨機 id),用來比較增量雙寫與整批投影。
func shadowSnapshot(t *testing.T, db *gorm.DB) string {
	t.Helper()
	var out []string
	var scripts []scriptRow
	if err := db.Order("id").Find(&scripts).Error; err != nil {
		t.Fatal(err)
	}
	hashOf := func(id *string) string {
		if id == nil {
			return "-"
		}
		var v scriptVersionRow
		if err := db.First(&v, "id = ?", *id).Error; err != nil {
			t.Fatalf("版本 %s: %v", *id, err)
		}
		line := v.Hash[:8] + "/" + v.Status
		var tracks []scriptTrackRow
		db.Where("script_version_id = ?", v.ID).Order("kind").Find(&tracks)
		for _, tr := range tracks {
			legacy := ""
			if tr.LegacyScriptID != nil {
				legacy = *tr.LegacyScriptID
			}
			line += fmt.Sprintf(" [%s %s reuse=%v legacy=%s src=%s]", tr.Kind, tr.Hash[:min(8, len(tr.Hash))], tr.ReusesTrackID != nil, legacy, tr.SourceHash[:8])
		}
		return line
	}
	for _, s := range scripts {
		out = append(out, fmt.Sprintf("script %s pub=%s draft=%s", s.ID, hashOf(s.PublishedVersionID), hashOf(s.DraftVersionID)))
	}
	var ls []lessonScriptRow
	db.Order("script_id, course_id, lesson_key, role").Find(&ls)
	for _, l := range ls {
		out = append(out, fmt.Sprintf("link %s %s/%s %s", l.ScriptID, l.CourseID, l.LessonKey, l.Role))
	}
	var cs []collectionScriptRow
	db.Order("script_id").Find(&cs)
	for _, c := range cs {
		out = append(out, fmt.Sprintf("coll %s %s", c.CollectionID, c.ScriptID))
	}
	var as []scriptAliasRow
	db.Order("path, script_id, track_kind").Find(&as)
	for _, a := range as {
		out = append(out, fmt.Sprintf("alias %s %s %q %s", a.Path, a.ScriptID, a.TrackKind, a.Source))
	}
	sort.Strings(out)
	return strings.Join(out, "\n")
}

func scriptByPath(t *testing.T, db *gorm.DB, path string) []scriptRow {
	t.Helper()
	var out []scriptRow
	err := db.Raw(`SELECT s.* FROM scripts s JOIN script_aliases a ON a.script_id = s.id WHERE a.path = ? AND a.track_kind = '' ORDER BY s.id`, path).Scan(&out).Error
	if err != nil {
		t.Fatal(err)
	}
	return out
}

func shadowCount(t *testing.T, db *gorm.DB, table, where string, args ...any) int64 {
	t.Helper()
	var n int64
	if err := db.Table(table).Where(where, args...).Count(&n).Error; err != nil {
		t.Fatal(err)
	}
	return n
}

const (
	scrA1  = `{"steps":[{"narration":"第一句"},{"narration":"第二句"}]}`
	scrA2  = `{"steps":[{"narration":"第一句"},{"narration":"改過的第二句"}]}`
	scrA3  = `{"steps":[{"narration":"第一句"},{"narration":"第三版"}]}`
	voice1 = `{"clips":{"第一句":{"file":"a.mp3","ms":1},"第二句":{"file":"b.mp3","ms":1}}}`
)

// 遷移:舊寫入點完全不碰新表;每次跑遷移指令,新表就跟上舊表目前的狀態(版本累加、旁白綁版本、歸屬、別名);重複執行冪等
func TestScriptMigrate(t *testing.T) {
	st := openScriptStore(t)
	ctx := context.Background()
	db := st.db
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	migrate := func() { must(st.MigrateScripts(ctx)) }
	must(st.PutScript(ctx, "u", "kids/a.json", "kids", "0.1", []byte(scrA1)))
	must(st.PutScript(ctx, "u", "kids/a.voice.json", "kids", "0.1", []byte(voice1)))
	// 舊寫入點不寫新表
	if n := shadowCount(t, db, "scripts", "1 = 1"); n != 0 {
		t.Fatalf("遷移之前新表要是空的: %d", n)
	}
	migrate()

	var lf lessonFileRow
	must(db.First(&lf, "path = ?", "kids/a.json").Error)
	var voiceFile lessonFileRow
	must(db.First(&voiceFile, "path = ?", "kids/a.voice.json").Error)
	got := scriptByPath(t, db, "kids/a.json")
	if len(got) != 1 || got[0].ID != lf.ScriptID {
		t.Fatalf("既有 script_id 要直接成為 scripts.id: %+v want %s", got, lf.ScriptID)
	}
	id := lf.ScriptID
	var v1 scriptVersionRow
	must(db.First(&v1, "id = ?", *got[0].PublishedVersionID).Error)
	if v1.Number != 1 || v1.Status != VersionPublished || v1.Hash != contentHash(scrA1) {
		t.Errorf("第一版: %+v", v1)
	}
	var tr scriptTrackRow
	must(db.First(&tr, "script_version_id = ? AND kind = ?", v1.ID, TrackVoice).Error)
	if tr.LegacyScriptID == nil || *tr.LegacyScriptID != voiceFile.ScriptID || tr.Content != voice1 {
		t.Errorf("旁白綁在第一版,保留舊檔的 id: %+v", tr)
	}
	if n := shadowCount(t, db, "script_aliases", "script_id = ? AND track_kind = ?", id, TrackVoice); n != 1 {
		t.Errorf("旁白路徑別名: %d", n)
	}
	// 旁白檔本身不是腳本
	if n := shadowCount(t, db, "scripts", "1 = 1"); n != 1 {
		t.Errorf("scripts 數: %d", n)
	}
	if n := shadowCount(t, db, "lesson_scripts", "script_id = ? AND role = ?", id, RoleExtra); n != 1 {
		t.Errorf("還不是主腳本,角色是 extra: %d", n)
	}
	script := "kids/a.json"
	must(st.UpdateLesson(ctx, "u", "kids", "0.1", LessonPatch{Script: &script}))
	migrate()
	if n := shadowCount(t, db, "lesson_scripts", "script_id = ? AND role = ?", id, RoleMain); n != 1 {
		t.Errorf("設成課的 script 後是 main: %d", n)
	}

	// 改內容:新版本,舊版本留著,旁白跟著新版(舊檔 id 只留在新版的軌上)
	must(st.PutScript(ctx, "u", "kids/a.json", "", "", []byte(scrA2)))
	migrate()
	var vs []scriptVersionRow
	must(db.Where("script_id = ?", id).Order("number").Find(&vs).Error)
	if len(vs) != 2 || vs[1].Number != 2 || vs[1].Hash != contentHash(scrA2) {
		t.Fatalf("兩個版本: %+v", vs)
	}
	var t1, t2 scriptTrackRow
	must(db.First(&t1, "script_version_id = ?", vs[0].ID).Error)
	must(db.First(&t2, "script_version_id = ?", vs[1].ID).Error)
	if t1.LegacyScriptID != nil || t2.LegacyScriptID == nil {
		t.Errorf("舊檔 id 只留在最新版: %v %v", t1.LegacyScriptID, t2.LegacyScriptID)
	}
	// 內容沒變不新增版本
	must(st.PutScript(ctx, "u", "kids/a.json", "", "", []byte(scrA2)))
	migrate()
	if n := shadowCount(t, db, "script_versions", "script_id = ?", id); n != 2 {
		t.Errorf("內容相同不新增版本: %d", n)
	}

	// 草稿:新的 draft 版本,旁白沿用已發布版的;發布時草稿版升格成已發布版本
	_, err := st.PutScriptDraft(ctx, "u", "kids/a.json", "", "", []byte(scrA3))
	must(err)
	migrate()
	var sc scriptRow
	must(db.First(&sc, "id = ?", id).Error)
	if sc.DraftVersionID == nil {
		t.Fatal("草稿要有 draft_version_id")
	}
	draftID := *sc.DraftVersionID
	var dt scriptTrackRow
	must(db.First(&dt, "script_version_id = ? AND kind = ?", draftID, TrackVoice).Error)
	if dt.ReusesTrackID == nil || *dt.ReusesTrackID != t2.ID {
		t.Errorf("草稿沒有自己的旁白,沿用已發布版: %+v", dt)
	}
	if _, err := st.PublishScriptDrafts(ctx, "u", []string{"kids/a.json"}, false); err != nil {
		t.Fatal(err)
	}
	migrate()
	must(db.First(&sc, "id = ?", id).Error)
	if sc.DraftVersionID != nil || sc.PublishedVersionID == nil || *sc.PublishedVersionID != draftID {
		t.Errorf("發布:草稿版升格成已發布版本,草稿指標清掉: %+v", sc)
	}
	if n := shadowCount(t, db, "script_tracks", "reuses_track_id IS NOT NULL"); n != 0 {
		t.Errorf("草稿沒了,沿用的軌也沒了: %d", n)
	}

	// 研發基地的檔與草稿專屬的腳本
	must(st.PutScript(ctx, "u", "lab/x.json", "", "", []byte(`{}`)))
	migrate()
	if n := shadowCount(t, db, "collection_scripts", "collection_id = ?", StudioCollectionID); n != 1 {
		t.Errorf("研發基地的檔進 studio 分組: %d", n)
	}
	_, err = st.PutScriptDraft(ctx, "u", "lab/only.json", "", "", []byte(`{"steps":[]}`))
	must(err)
	migrate()
	only := scriptByPath(t, db, "lab/only.json")
	if len(only) != 1 || only[0].PublishedVersionID != nil || only[0].DraftVersionID == nil {
		t.Fatalf("草稿專屬的腳本: %+v", only)
	}
	must(st.DropScriptDraft(ctx, "lab/only.json"))
	migrate()
	if len(scriptByPath(t, db, "lab/only.json")) != 0 {
		t.Error("草稿丟掉,草稿專屬的腳本也沒了")
	}

	// 孤兒旁白不進新表
	must(st.PutScript(ctx, "u", "lab/orphan.voice.json", "", "", []byte(`{"clips":{}}`)))
	migrate()
	if n := shadowCount(t, db, "script_aliases", "path = ?", "lab/orphan.voice.json"); n != 0 {
		t.Errorf("孤兒旁白沒有別名: %d", n)
	}
	var xf studioFileRow
	must(db.First(&xf, "path = ?", "lab/x.json").Error)
	must(st.DeleteScriptByID(ctx, "u", xf.ScriptID, false))
	migrate()
	if n := shadowCount(t, db, "scripts", "id = ?", xf.ScriptID); n != 0 {
		t.Errorf("刪除跟著刪: %d", n)
	}

	// 同路徑兩份:兩個 script
	must(db.Exec(`INSERT INTO studio_files (path, content, script_id) VALUES ('kids/a.json', '{}', 'scdup0000001')`).Error)
	must(st.MigrateScripts(ctx))
	if got := scriptByPath(t, db, "kids/a.json"); len(got) != 2 {
		t.Errorf("同路徑兩份投影成兩個 script: %+v", got)
	}

	// 一路增量遷移的結果,和重設後一次整批遷移的一樣(歷史版本除外)
	inc := shadowSnapshot(t, db)
	must(st.ResetScriptModel(ctx))
	if n := shadowCount(t, db, "scripts", "1 = 1"); n != 0 {
		t.Errorf("reset 要清空新表: %d", n)
	}
	migrate()
	if full := shadowSnapshot(t, db); full != inc {
		t.Errorf("增量與整批投影不同:\n--- 增量\n%s\n--- 整批\n%s", inc, full)
	}
	// 冪等:再跑一次不變
	must(st.MigrateScripts(ctx))
	if again := shadowSnapshot(t, db); again != inc {
		t.Errorf("重複執行要冪等:\n%s", again)
	}
}

// 舊表動作不受新表影響:新表被清空時,舊的寫入點照常運作,MigrateScripts 能補回來
func TestScriptMigrateAfterReset(t *testing.T) {
	st := openScriptStore(t)
	ctx := context.Background()
	if err := st.PutScript(ctx, "u", "kids/b.json", "kids", "0.1", []byte(scrA1)); err != nil {
		t.Fatal(err)
	}
	if err := st.MigrateScripts(ctx); err != nil {
		t.Fatal(err)
	}
	before := shadowSnapshot(t, st.db)
	if err := st.ResetScriptModel(ctx); err != nil {
		t.Fatal(err)
	}
	// 新表空了還改腳本:舊表照常
	if err := st.PutScript(ctx, "u", "kids/b.json", "", "", []byte(scrA2)); err != nil {
		t.Fatal(err)
	}
	if c, err := st.LessonFileOf(ctx, "kids/b.json"); err != nil || c.Content != scrA2 {
		t.Fatalf("舊讀取路徑: %+v %v", c, err)
	}
	if err := st.MigrateScripts(ctx); err != nil {
		t.Fatal(err)
	}
	if shadowSnapshot(t, st.db) == before {
		t.Error("補投影後應該是新內容")
	}
	if got := scriptByPath(t, st.db, "kids/b.json"); len(got) != 1 {
		t.Errorf("補回: %+v", got)
	}
}

// 只有旁白草稿、沒有主腳本草稿:不建腳本(不會有內容為空的草稿版),只在對帳報告列為孤兒旁白
func TestScriptMigrateCompanionOnlyDraft(t *testing.T) {
	st := openScriptStore(t)
	ctx := context.Background()
	if _, err := st.PutScriptDraft(ctx, "u", "lab/z.voice.json", "", "", []byte(`{"clips":{}}`)); err != nil {
		t.Fatal(err)
	}
	if err := st.MigrateScripts(ctx); err != nil {
		t.Fatal(err)
	}
	if n := shadowCount(t, st.db, "scripts", "1 = 1"); n != 0 {
		t.Errorf("不該建腳本: %d", n)
	}
	if n := shadowCount(t, st.db, "script_versions", "content = ''"); n != 0 {
		t.Errorf("不該有空內容的版本: %d", n)
	}
	rep, err := st.ScriptMigrationCheck(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if !rep.OK || rep.OrphanTracks.Count != 1 {
		t.Errorf("要列為孤兒旁白、遷移沒有錯誤: ok=%v orphan=%d", rep.OK, rep.OrphanTracks.Count)
	}
	// 之後補上主腳本草稿,才有腳本,旁白草稿跟著
	if _, err := st.PutScriptDraft(ctx, "u", "lab/z.json", "", "", []byte(scrA1)); err != nil {
		t.Fatal(err)
	}
	if err := st.MigrateScripts(ctx); err != nil {
		t.Fatal(err)
	}
	if got := scriptByPath(t, st.db, "lab/z.json"); len(got) != 1 || got[0].DraftVersionID == nil {
		t.Errorf("補上主腳本草稿後: %+v", got)
	}
}

// 內容改回舊版本:已發布版本只增不改,舊版本的旁白不被改寫
func TestScriptMigrateRevertKeepsOldTracks(t *testing.T) {
	st := openScriptStore(t)
	ctx := context.Background()
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	voice2 := `{"clips":{"第一句":{"file":"a.mp3","ms":1},"改過的第二句":{"file":"c.mp3","ms":1}}}`
	put := func(path, body string) {
		must(st.PutScript(ctx, "u", path, "kids", "0.1", []byte(body)))
		must(st.MigrateScripts(ctx))
	}
	put("kids/r.json", scrA1)
	put("kids/r.voice.json", voice1)
	put("kids/r.json", scrA2)
	put("kids/r.voice.json", voice2)
	put("kids/r.json", scrA1) // 改回第一版的內容,旁白檔還是第二版的

	sc := scriptByPath(t, st.db, "kids/r.json")[0]
	var vs []scriptVersionRow
	must(st.db.Where("script_id = ?", sc.ID).Order("number").Find(&vs).Error)
	if len(vs) != 3 {
		t.Fatalf("改回舊內容要新增一個版本: %d", len(vs))
	}
	trackHash := func(vid string) string {
		var tr scriptTrackRow
		if err := st.db.First(&tr, "script_version_id = ? AND kind = ?", vid, TrackVoice).Error; err != nil {
			return ""
		}
		return tr.Hash
	}
	if trackHash(vs[0].ID) != contentHash(voice1) {
		t.Error("第一版的旁白不能被改寫")
	}
	if vs[2].Hash != contentHash(scrA1) || trackHash(vs[2].ID) != contentHash(voice2) || *sc.PublishedVersionID != vs[2].ID {
		t.Errorf("新版本:內容是第一版、旁白是現在的檔: %+v", vs[2])
	}
	// 再遷移一次不再新增版本
	must(st.MigrateScripts(ctx))
	if n := shadowCount(t, st.db, "script_versions", "script_id = ?", sc.ID); n != 3 {
		t.Errorf("冪等: %d", n)
	}
	rep, err := st.ScriptMigrationCheck(ctx)
	if err != nil || !rep.OK {
		t.Errorf("對帳: %v %+v", err, rep.Summary)
	}
}

// 對帳要能獨立抓到空內容的草稿版(投影有錯時不能用同一套規則自證 ok)
func TestScriptCheckCatchesEmptyDraftVersion(t *testing.T) {
	st := openScriptStore(t)
	ctx := context.Background()
	if err := st.db.Exec(`INSERT INTO scripts (id, kind, title, created_at) VALUES ('scbad0000001', 'stage', 'z.json', ?)`, now()).Error; err != nil {
		t.Fatal(err)
	}
	if err := st.db.Exec(`INSERT INTO script_versions (id, script_id, number, content, hash, sentence_hashes, status, created_by, created_at) VALUES ('svbad0000001', 'scbad0000001', 1, '', ?, '[]', 'draft', '', ?)`, contentHash(""), now()).Error; err != nil {
		t.Fatal(err)
	}
	if err := st.db.Exec(`UPDATE scripts SET draft_version_id = 'svbad0000001' WHERE id = 'scbad0000001'`).Error; err != nil {
		t.Fatal(err)
	}
	rep, err := st.ScriptMigrationCheck(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if rep.OK || rep.ContentMismatch.Count == 0 || rep.ExtraInNew.Count == 0 {
		t.Errorf("要抓到空內容版本與多出來的腳本: ok=%v content=%d extra=%d", rep.OK, rep.ContentMismatch.Count, rep.ExtraInNew.Count)
	}
}
