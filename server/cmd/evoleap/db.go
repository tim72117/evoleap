package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"time"

	"github.com/tim72117/evoleap/internal/store"
)

// cmdDBPull 讓本機以正式機的課程資訊為準:唯讀讀出 -api(預設 https://evoleap.io)的課程資訊與全部腳本,
// 把本機的 SQLite 檔改名備份,再建一個新的寫進去。只打 GET(catalog-export、script-export),不寫正式機。
// 本機的帳號、登入、學習紀錄跟著舊檔留在備份裡,新檔只有課程資料;管理員照 .env 的 ADMIN_BOOTSTRAP_EMAIL,重新登入即可。
// 後端在跑時還開著舊檔,換完要重啟 8190 才會讀到新資料。
func cmdDBPull(c *client, args []string) {
	fs := flag.NewFlagSet("db pull", flag.ExitOnError)
	dbPath := fs.String("db", "shuttle.db", "本機的 SQLite 檔(和 cmd/server 的 -db 相同,相對於執行目錄)")
	parse(fs, args)
	// 只換本機的 SQLite:設了 DATABASE_URL(例如 Postgres)就不碰,免得換掉不該換的資料庫
	if os.Getenv("DATABASE_URL") != "" {
		fatal("db pull 只換本機的 SQLite 檔;有設定 DATABASE_URL 時不執行")
	}

	var cat store.Catalog
	mustDo(c.do("GET", "/api/admin/catalog-export", nil, &cat))
	var res struct {
		Files []store.ScriptExportFile `json:"files"`
	}
	mustDo(c.do("GET", "/api/admin/script-export", nil, &res))
	if len(cat.Courses) == 0 {
		fatal("%s 沒有回傳課程,不換本機的資料庫", c.api)
	}

	// 舊檔(含 SQLite 的 -wal、-shm)改名備份
	backup := ""
	if _, err := os.Stat(*dbPath); err == nil {
		backup = fmt.Sprintf("%s.bak-%s", *dbPath, time.Now().Format("20060102-150405"))
		for _, suffix := range []string{"", "-wal", "-shm"} {
			if _, err := os.Stat(*dbPath + suffix); err == nil {
				mustDo(os.Rename(*dbPath+suffix, backup+suffix))
			}
		}
	}

	st, err := store.Connect(*dbPath)
	mustDo(err)
	if err := st.InitCatalog(context.Background(), cat, res.Files); err != nil {
		// 寫入失敗:刪掉寫到一半的新檔,舊檔改回來
		for _, suffix := range []string{"", "-wal", "-shm"} {
			_ = os.Remove(*dbPath + suffix)
			if backup != "" {
				_ = os.Rename(backup+suffix, *dbPath+suffix)
			}
		}
		fatal("寫入本機資料庫失敗(已還原舊檔):%v", err)
	}

	lessons, studio := 0, 0
	for _, f := range res.Files {
		if f.Source == store.ScriptSourceLesson {
			lessons++
		} else {
			studio++
		}
	}
	printJSON(map[string]any{
		"ok":           true,
		"from":         c.api,
		"db":           *dbPath,
		"backup":       backup,
		"topics":       len(cat.Topics),
		"courses":      len(cat.Courses),
		"translations": len(cat.Translations),
		"lessonFiles":  lessons,
		"studioFiles":  studio,
		"next":         "後端(8190)還開著舊檔,請重啟才會讀到新資料;本機登入要重新登入",
	})
}
