package main

import "testing"

// 舊格式備份同一路徑在 lesson/ 與 studio/(或 unowned/)各有一筆:有歸屬的優先,不被後面的覆蓋;其餘維持順序。
func TestPickBackupFiles(t *testing.T) {
	owned := backupFile{Source: "lesson", Path: "a.json", CourseID: "kids", LessonID: "1.1", ScriptID: "sc1"}
	studio := backupFile{Source: "studio", Path: "a.json", ScriptID: "sc2"}
	other := backupFile{Source: "studio", Path: "b.json"}
	for name, in := range map[string][]backupFile{
		"有歸屬的在前": {owned, studio, other},
		"有歸屬的在後": {studio, other, owned},
	} {
		got := pickBackupFiles(in)
		if len(got) != 2 {
			t.Fatalf("%s: 要剩 2 筆: %+v", name, got)
		}
		for _, f := range got {
			if f.Path == "a.json" && (f.CourseID != "kids" || f.Source != "lesson" || f.ScriptID != "sc1") {
				t.Errorf("%s: a.json 要留有歸屬的那筆: %+v", name, f)
			}
		}
	}
	if got := pickBackupFiles([]backupFile{studio, {Source: "unowned", Path: "a.json"}}); len(got) != 1 || got[0].ScriptID != "sc2" {
		t.Errorf("都沒有歸屬時留先出現的: %+v", got)
	}
}
