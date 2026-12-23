package store

import (
	"context"
	"path/filepath"
	"strings"
	"testing"

	"gorm.io/gorm"
)

// openRaw 開一個空的 SQLite,不建任何資料表(測舊結構的轉換用)
func openRaw(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(dialector(filepath.Join(t.TempDir(), "raw.db")), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	return db
}

// 每一課都有唯一 key;舊格式的追蹤紀錄在連線時換成 lesson:<key>,同一人新舊都有時留新的
func TestLessonKeysMigrate(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	var lessons []lessonRow
	if err := st.db.Find(&lessons).Error; err != nil || len(lessons) == 0 {
		t.Fatal(err)
	}
	seen := map[string]bool{}
	var withScript lessonRow
	for _, l := range lessons {
		if l.Key == "" || seen[l.Key] {
			t.Fatalf("課 %s/%s 的 key 重複或是空的: %q", l.CourseID, l.ID, l.Key)
		}
		seen[l.Key] = true
		if l.Script != "" && l.CourseID != "kids" && withScript.Script == "" {
			withScript = l
		}
	}
	old := "live:" + withScript.Script
	key := LessonKeyPrefix + withScript.Key
	// 直接寫進舊格式(模擬轉換之前的資料):u1 只有舊的,u2 新舊都有
	st.db.Create(&progressRow{UserID: "u1", Lesson: old, PositionMs: 1, UpdatedAt: now()})
	st.db.Create(&progressRow{UserID: "u2", Lesson: old, PositionMs: 2, UpdatedAt: now()})
	st.db.Create(&progressRow{UserID: "u2", Lesson: key, PositionMs: 3, UpdatedAt: now()})
	st.db.Create(&guestViewRow{ID: "g1", GuestID: "g", Lesson: old, OpenedAt: now(), UpdatedAt: now()})
	st.db.Create(&guestViewRow{ID: "g2", GuestID: "g", Lesson: "page:/", OpenedAt: now(), UpdatedAt: now()})
	if err := migrateLessonKeys(st.db); err != nil {
		t.Fatal(err)
	}
	if p, err := st.ProgressOf(ctx, "u1", key, ""); err != nil || p.PositionMs != 1 {
		t.Errorf("u1 的舊進度要換成新格式: %+v %v", p, err)
	}
	if p, err := st.ProgressOf(ctx, "u2", key, ""); err != nil || p.PositionMs != 3 {
		t.Errorf("u2 新舊都有時留新的: %+v %v", p, err)
	}
	// 舊格式讀寫也對到同一筆
	if p, err := st.ProgressOf(ctx, "u1", old, ""); err != nil || p.PositionMs != 1 {
		t.Errorf("用舊格式讀: %+v %v", p, err)
	}
	if list, _ := st.ProgressList(ctx, "u2"); len(list) != 1 {
		t.Errorf("u2 只剩一筆: %+v", list)
	}
	views, _ := st.GuestViews(ctx, "g")
	got := map[string]bool{}
	for _, v := range views {
		got[v.Lesson] = true
	}
	if !got[key] || !got["page:/"] || got[old] {
		t.Errorf("訪客紀錄: %+v", views)
	}
	// 對不到任何一課的照原樣
	if k := st.TrackKey(ctx, "live:no/such.json"); k != "live:no/such.json" {
		t.Errorf("對不到的: %q", k)
	}
	if !strings.HasPrefix(newLessonKey(), "ls") || len(newLessonKey()) != 12 {
		t.Error("key 格式")
	}
}

// 中英文共用同一個 key,進度與紀錄另外記語言:進度分語言記,舊資料(沒有 lang 欄位)轉換時都當中文
func TestProgressLang(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	const old = "live:l0/0.0-tools.json"
	key := st.TrackKey(ctx, old)
	if err := st.SaveProgress(ctx, "u1", Progress{Lesson: old, PositionMs: 100, DurationMs: 1000}, 0); err != nil { // 沒帶語言 = 中文
		t.Fatal(err)
	}
	if err := st.SaveProgress(ctx, "u1", Progress{Lesson: old, Lang: "en", PositionMs: 700, DurationMs: 900}, 0); err != nil {
		t.Fatal(err)
	}
	if p, err := st.ProgressOf(ctx, "u1", key, "zh-Hant"); err != nil || p.PositionMs != 100 || p.Lang != "zh-Hant" || p.Lesson != key {
		t.Errorf("中文版: %+v %v", p, err)
	}
	if p, err := st.ProgressOf(ctx, "u1", key, "en"); err != nil || p.PositionMs != 700 || p.Lang != "en" {
		t.Errorf("英文版: %+v %v", p, err)
	}
	if list, _ := st.ProgressList(ctx, "u1"); len(list) != 2 {
		t.Errorf("兩個語言版各一筆: %+v", list)
	}
	// 統計:同一人同一課的各語言版只算一次,留看得最完整的
	rows := []progressRow{{UserID: "u1", Lesson: key, Lang: "zh-Hant", PositionMs: 100, DurationMs: 1000}, {UserID: "u1", Lesson: key, Lang: "en", PositionMs: 800, DurationMs: 900}}
	if got := collapseLangs(rows); len(got) != 1 || got[0].Lang != "en" {
		t.Errorf("合成一筆: %+v", got)
	}
	// 訪客紀錄記語言
	if _, err := st.OpenGuestView(ctx, "g1", old, GuestMeta{Lang: "en"}); err != nil {
		t.Fatal(err)
	}
	if v, _ := st.GuestViews(ctx, "g1"); len(v) != 1 || v[0].Lang != "en" || v[0].Lesson != key {
		t.Errorf("訪客的語言: %+v", v)
	}
	if l, ok := TrackLang("fr"); ok || l != "" {
		t.Error("不認得的語言要擋")
	}
}

// 舊的進度表(主鍵只有 user_id、lesson,沒有 lang)連線時重建:資料保留、都當中文,可重複執行
func TestAddLangToProgress(t *testing.T) {
	db := openRaw(t)
	for _, q := range []string{
		`CREATE TABLE progress (user_id TEXT, lesson TEXT, position_ms INTEGER NOT NULL, duration_ms INTEGER NOT NULL, updated_at DATETIME, PRIMARY KEY (user_id, lesson))`,
		`INSERT INTO progress VALUES ('u1','live:a.json',5,10,'2026-01-01'),('u2','live:a.json',6,10,'2026-01-02')`,
		`CREATE TABLE child_progress (child_id TEXT, lesson TEXT, position_ms INTEGER NOT NULL, duration_ms INTEGER NOT NULL, updated_at DATETIME, PRIMARY KEY (child_id, lesson))`,
		`INSERT INTO child_progress VALUES ('c1','kids:b.json',7,10,'2026-01-03')`,
	} {
		if err := db.Exec(q).Error; err != nil {
			t.Fatal(err)
		}
	}
	for i := 0; i < 2; i++ { // 第二次什麼都不做
		if err := addLangToProgress(db); err != nil {
			t.Fatal(err)
		}
	}
	var rows []progressRow
	if err := db.Order("user_id").Find(&rows).Error; err != nil || len(rows) != 2 || rows[0].Lang != "zh-Hant" || rows[1].PositionMs != 6 {
		t.Fatalf("進度: %+v %v", rows, err)
	}
	var kids []childProgressRow
	if err := db.Find(&kids).Error; err != nil || len(kids) != 1 || kids[0].Lang != "zh-Hant" || kids[0].PositionMs != 7 {
		t.Fatalf("兒童進度: %+v %v", kids, err)
	}
	// 同一人同一課可以有兩個語言版(主鍵含語言)
	if err := db.Create(&progressRow{UserID: "u1", Lesson: "live:a.json", Lang: "en", PositionMs: 1, DurationMs: 2}).Error; err != nil {
		t.Errorf("主鍵要含語言: %v", err)
	}
}
