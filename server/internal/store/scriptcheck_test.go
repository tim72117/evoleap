package store

import (
	"context"
	"testing"
)

func mustExec(t *testing.T, st *Store, sql string, args ...any) {
	t.Helper()
	if err := st.db.Exec(sql, args...).Error; err != nil {
		t.Fatalf("%s: %v", sql, err)
	}
}

func checkReport(t *testing.T, st *Store) ScriptCheckReport {
	t.Helper()
	rep, err := st.ScriptMigrationCheck(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	return rep
}

// 遷移對帳:雙寫之後新舊一致;弄壞新表會被偵測;資料本身的問題(同路徑兩份、孤兒旁白、旁白過期)另列、不影響 ok
func TestScriptMigrationCheck(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const u = "boss@example.com"
	put := func(path, course, lesson, body string) {
		t.Helper()
		if err := st.PutScript(ctx, u, path, course, lesson, []byte(body)); err != nil {
			t.Fatal(err)
		}
	}
	main1 := `{"steps":[{"narration":"第一句"},{"narration":"第二句"},{"say":"第三句"}]}`
	put("kids/a.json", "kids", "0.1", main1)
	put("kids/a.voice.json", "kids", "0.1", `{"clips":{"第一句":{},"舊的一句":{}}}`) // 缺第二、第三句,多一句舊的
	put("kids/a.mix.json", "kids", "0.1", `{"chapters":[{"clips":[{"text":"第一句"}]}]}`)
	put("lab/b.json", "", "", `{"steps":[]}`)
	put("lab/orphan.voice.json", "", "", `{"clips":{}}`) // 沒有主腳本
	if _, err := st.PutScriptDraft(ctx, u, "kids/a.json", "", "", []byte(`{"steps":[{"narration":"改過"}]}`)); err != nil {
		t.Fatal(err)
	}
	if _, err := st.PutScriptDraft(ctx, u, "lab/draftonly.json", "", "", []byte(`{"steps":[]}`)); err != nil {
		t.Fatal(err)
	}
	// 同路徑兩份:研發基地再塞一份同路徑(直接寫舊表,再投影)
	mustExec(t, st, `INSERT INTO studio_files (path, content, script_id) VALUES (?, ?, ?)`, "kids/a.json", `{"steps":[]}`, "scdup0000001")
	// 還沒遷移:新表是空的,對帳要報缺少
	if rep := checkReport(t, st); rep.OK || rep.MissingInNew.Count == 0 || rep.Summary.Scripts != 0 {
		t.Fatalf("未遷移時 missingInNew 要有值: %+v", rep.Summary)
	}
	if err := st.MigrateScripts(ctx); err != nil {
		t.Fatal(err)
	}

	rep := checkReport(t, st)
	if !rep.OK {
		t.Fatalf("雙寫後要一致: %+v", rep)
	}
	if rep.DuplicatePaths.Count != 1 || rep.DuplicatePaths.Items[0].Path != "kids/a.json" || rep.DuplicatePaths.Items[0].SameContent {
		t.Errorf("同路徑兩份: %+v", rep.DuplicatePaths)
	}
	if rep.OrphanTracks.Count != 1 || rep.OrphanTracks.Items[0].Path != "lab/orphan.voice.json" || rep.OrphanTracks.Items[0].Table != "studio_files" {
		t.Errorf("孤兒旁白: %+v", rep.OrphanTracks)
	}
	if rep.StaleTracks.Count != 4 { // 課程那份的 voice、mix,加上同路徑研發基地那份沿用同一組旁白
		t.Fatalf("旁白過期筆數: %+v", rep.StaleTracks)
	}
	for _, s := range rep.StaleTracks.Items {
		if s.ScriptID == "scdup0000001" {
			continue
		}
		if s.TrackKind == TrackVoice && (s.Missing != 2 || s.Extra != 1 || len(s.MissingExamples) != 2 || s.ExtraExamples[0] != "舊的一句") {
			t.Errorf("voice 過期內容不對: %+v", s)
		}
	}
	if rep.Summary.LegacyDraftOnly != 1 || rep.Summary.Scripts != rep.Summary.LegacyScripts || rep.Summary.Scripts < 4 {
		t.Errorf("摘要: %+v", rep.Summary)
	}

	// 弄壞新表:刪一筆別名
	mustExec(t, st, `DELETE FROM script_aliases WHERE path = ? AND track_kind = ''`, "lab/b.json")
	rep = checkReport(t, st)
	if rep.OK || rep.AliasMissing.Count == 0 || rep.AliasMissing.Items[0].Path != "lab/b.json" {
		t.Errorf("刪別名要被偵測: %+v", rep.AliasMissing)
	}
	if err := st.MigrateScripts(ctx); err != nil {
		t.Fatal(err)
	}
	if rep = checkReport(t, st); !rep.OK {
		t.Fatalf("重新投影後要回到一致: %+v", rep)
	}

	// 改已發布版本的 hash
	mustExec(t, st, `UPDATE script_versions SET hash = 'bad' WHERE status = 'published' AND id = (SELECT published_version_id FROM scripts s JOIN script_aliases a ON a.script_id = s.id WHERE a.path = 'lab/b.json' AND a.track_kind = '')`)
	rep = checkReport(t, st)
	if rep.OK || rep.ContentMismatch.Count == 0 {
		t.Errorf("改 hash 要被偵測: %+v", rep.ContentMismatch)
	}
	if err := st.MigrateScripts(ctx); err != nil {
		t.Fatal(err)
	}
	if !checkReport(t, st).OK {
		t.Fatal("重新投影後要回到一致")
	}

	// 清掉草稿指標、刪旁白軌、改課關聯、指標指到不存在的版本、多出一支腳本
	mustExec(t, st, `UPDATE scripts SET draft_version_id = NULL WHERE id IN (SELECT script_id FROM script_aliases WHERE path = 'kids/a.json' AND source = 'lesson')`)
	rep = checkReport(t, st)
	if rep.DraftMismatch.Count != 1 {
		t.Errorf("草稿指標被清掉要被偵測: %+v", rep.DraftMismatch)
	}
	mustExec(t, st, `DELETE FROM script_tracks WHERE kind = 'mix' AND reuses_track_id IS NULL AND legacy_path = 'kids/a.mix.json'`)
	mustExec(t, st, `DELETE FROM lesson_scripts`)
	mustExec(t, st, `UPDATE scripts SET published_version_id = 'svnone' WHERE id = 'scdup0000001'`)
	mustExec(t, st, `INSERT INTO scripts (id, kind, title, created_at) VALUES ('scextra00001', 'stage', 'x', CURRENT_TIMESTAMP)`)
	rep = checkReport(t, st)
	if rep.TrackMismatch.Count == 0 || rep.LessonLinksMismatch.Count == 0 || rep.DanglingPointers.Count == 0 || rep.ExtraInNew.Count != 1 || rep.ExtraInNew.Items[0].ScriptID != "scextra00001" {
		t.Errorf("多項破壞要都被偵測: track=%d links=%d dangling=%d extra=%d", rep.TrackMismatch.Count, rep.LessonLinksMismatch.Count, rep.DanglingPointers.Count, rep.ExtraInNew.Count)
	}

	// 舊表有、新表沒有
	mustExec(t, st, `DELETE FROM script_aliases WHERE script_id = 'scdup0000001'`)
	mustExec(t, st, `UPDATE scripts SET published_version_id = NULL, draft_version_id = NULL WHERE id = 'scdup0000001'`)
	mustExec(t, st, `DELETE FROM script_versions WHERE script_id = 'scdup0000001'`)
	mustExec(t, st, `DELETE FROM scripts WHERE id = 'scdup0000001'`)
	rep = checkReport(t, st)
	if rep.MissingInNew.Count != 1 || rep.MissingInNew.Items[0].ScriptID != "scdup0000001" || rep.OK {
		t.Errorf("新表缺腳本: %+v", rep.MissingInNew)
	}

	// 對帳是唯讀:再跑一次,新表的列數不變
	before := checkReport(t, st).Summary
	after := checkReport(t, st).Summary
	if before != after {
		t.Errorf("對帳不該改資料: %+v vs %+v", before, after)
	}
}

// 清空新表(回退)只動新表,舊表不變;之後再遷移可回到一致
func TestScriptModelReset(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	if err := st.PutScript(ctx, "boss@example.com", "lab/r.json", "", "", []byte(`{"steps":[]}`)); err != nil {
		t.Fatal(err)
	}
	if err := st.MigrateScripts(ctx); err != nil {
		t.Fatal(err)
	}
	if err := st.ResetScriptModel(ctx); err != nil {
		t.Fatal(err)
	}
	rep := checkReport(t, st)
	if rep.Summary.Scripts != 0 || rep.Summary.LegacyStudioFiles != 1 || rep.MissingInNew.Count != 1 {
		t.Errorf("清空後: %+v", rep.Summary)
	}
	if err := st.MigrateScripts(ctx); err != nil {
		t.Fatal(err)
	}
	if !checkReport(t, st).OK {
		t.Error("再遷移要一致")
	}
}

// 空資料庫(只有種子):對帳 ok,清單是空陣列(JSON 不是 null)
func TestScriptMigrationCheckEmpty(t *testing.T) {
	rep := checkReport(t, openSeeded(t))
	if !rep.OK || rep.MissingInNew.Items == nil || rep.OrphanTracks.Items == nil {
		t.Errorf("%+v", rep)
	}
}
