package store

import (
	"context"
	"os"
	"sync"
	"testing"
	"time"

	"gorm.io/gorm"
)

// 在真的 Postgres 上跑進度表加語言的轉換(正式環境用的是 Postgres,SQLite 的測試走的是另一條路):
//
//	docker run -d --rm --name evoleap-pgtest -e POSTGRES_PASSWORD=pw -p 127.0.0.1:55433:5432 postgres:16-alpine
//	PG_TEST_DSN='postgres://postgres:pw@127.0.0.1:55433/postgres?sslmode=disable' go test ./internal/store -run Postgres
//
// 沒設 PG_TEST_DSN 就略過。測試會清掉那個資料庫裡的所有資料表,只能指向拋棄式的資料庫。
func pgDB(t *testing.T) *gorm.DB {
	t.Helper()
	dsn := os.Getenv("PG_TEST_DSN")
	if dsn == "" {
		t.Skip("沒設 PG_TEST_DSN")
	}
	db, err := gorm.Open(dialector(dsn), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	if err := db.Exec("DROP SCHEMA public CASCADE; CREATE SCHEMA public").Error; err != nil {
		t.Fatal(err)
	}
	return db
}

func pkOf(t *testing.T, db *gorm.DB, table string) string {
	t.Helper()
	var cols string
	err := db.Raw(`SELECT string_agg(a.attname, ',' ORDER BY a.attname) FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey) WHERE i.indrelid = ?::regclass AND i.indisprimary`, table).Scan(&cols).Error
	if err != nil {
		t.Fatal(err)
	}
	return cols
}

func TestPostgresAddLangToProgress(t *testing.T) {
	db := pgDB(t)
	for _, q := range []string{
		`CREATE TABLE progress (user_id varchar(32), lesson varchar(200), position_ms bigint NOT NULL, duration_ms bigint NOT NULL, updated_at timestamptz, PRIMARY KEY (user_id, lesson))`,
		`INSERT INTO progress VALUES ('u1','live:a.json',5,10,now()),('u2','live:a.json',6,10,now())`,
		`CREATE TABLE child_progress (child_id varchar(32), lesson varchar(200), position_ms bigint NOT NULL, duration_ms bigint NOT NULL, updated_at timestamptz, PRIMARY KEY (child_id, lesson))`,
		`INSERT INTO child_progress VALUES ('c1','kids:b.json',7,10,now())`,
	} {
		if err := db.Exec(q).Error; err != nil {
			t.Fatal(err)
		}
	}
	// 兩個實例同時啟動:都會跑轉換,後到的要等先到的做完並看到已經轉過
	var wg sync.WaitGroup
	errs := make([]error, 2)
	for i := range errs {
		wg.Add(1)
		go func() { defer wg.Done(); errs[i] = addLangToProgress(db) }()
	}
	wg.Wait()
	for _, err := range errs {
		if err != nil {
			t.Fatal(err)
		}
	}
	if got := pkOf(t, db, "progress"); got != "lang,lesson,user_id" {
		t.Errorf("progress 主鍵: %q", got)
	}
	if got := pkOf(t, db, "child_progress"); got != "child_id,lang,lesson" {
		t.Errorf("child_progress 主鍵: %q", got)
	}
	// 舊表沒有 watched_ms:AutoMigrate 加上欄位,舊列預設 0、資料不掉
	if err := db.AutoMigrate(&progressRow{}, &childProgressRow{}); err != nil {
		t.Fatal(err)
	}
	var rows []progressRow
	if err := db.Order("user_id").Find(&rows).Error; err != nil || len(rows) != 2 || rows[0].Lang != "zh-Hant" || rows[1].PositionMs != 6 || rows[0].WatchedMs != 0 {
		t.Fatalf("資料要保留、都是中文: %+v %v", rows, err)
	}
	// 新主鍵:同一人同一課可以有兩個語言版,同一語言 upsert 是覆蓋
	if err := db.Create(&progressRow{UserID: "u1", Lesson: "live:a.json", Lang: "en", PositionMs: 1, DurationMs: 2, UpdatedAt: time.Now()}).Error; err != nil {
		t.Errorf("主鍵要含語言: %v", err)
	}
	// 之後再跑一次什麼都不做
	if err := addLangToProgress(db); err != nil {
		t.Fatal(err)
	}
}

// 整個連線流程(AutoMigrate、課 key、追蹤紀錄轉換)在 Postgres 上跑一遍,舊結構的資料不能掉
func TestPostgresConnectMigrates(t *testing.T) {
	db := pgDB(t)
	dsn := os.Getenv("PG_TEST_DSN")
	st, err := Connect(dsn) // 先建出新結構
	if err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	must(st.CreateCourse(ctx, "t", NewCourse{ID: "demo", Title: "示範", Access: "free"}))
	must(st.CreateUnit(ctx, "t", "demo", NewUnit{ID: "a", Title: "甲"}))
	must(st.CreateLesson(ctx, "t", "demo", NewLesson{ID: "1.1", UnitID: "a", Title: "課", Status: "draft"}))
	must(st.PutScript(ctx, "t", "demo/x.json", "demo", "1.1", []byte(`{}`)))
	script := "demo/x.json"
	must(st.UpdateLesson(ctx, "t", "demo", "1.1", LessonPatch{Script: &script}))
	// 退回舊結構:進度表沒有 lang、舊格式的紀錄、課沒有 key
	for _, q := range []string{
		`DROP TABLE progress`,
		`CREATE TABLE progress (user_id varchar(32), lesson varchar(200), position_ms bigint NOT NULL, duration_ms bigint NOT NULL, updated_at timestamptz, PRIMARY KEY (user_id, lesson))`,
		`INSERT INTO progress VALUES ('u1','live:demo/x.json',5,10,now()),('u2','live:demo/x.json',6,10,now())`,
		`UPDATE lessons SET lesson_key = NULL`,
	} {
		must(db.Exec(q).Error)
	}
	st2, err := Connect(dsn) // 模擬新版本啟動
	if err != nil {
		t.Fatal(err)
	}
	var key string
	must(st2.db.Raw(`SELECT lesson_key FROM lessons WHERE course_id='demo' AND id='1.1'`).Scan(&key).Error)
	if key == "" {
		t.Fatal("課要補上 key")
	}
	p, err := st2.ProgressOf(ctx, "u1", LessonKeyPrefix+key, "zh-Hant")
	if err != nil || p.PositionMs != 5 || p.Lang != "zh-Hant" {
		t.Errorf("舊進度要換成 lesson:<key> 並標成中文: %+v %v", p, err)
	}
	if got := pkOf(t, st2.db, "progress"); got != "lang,lesson,user_id" {
		t.Errorf("主鍵: %q", got)
	}
	_ = st
}
