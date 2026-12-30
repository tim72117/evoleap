// Package store 是資料存取層:正式環境用 Postgres(Cloud SQL),本機開發退回 SQLite 檔案。
package store

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/glebarez/sqlite" // 純 Go SQLite driver,免 CGO
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var (
	ErrNotFound      = errors.New("not found")
	ErrAlreadyExists = errors.New("already exists")
	// ErrGoogleConflict:這個 Email 的帳號已經綁了另一個 Google 帳號,不能被覆蓋
	ErrGoogleConflict = errors.New("email already linked to another google account")
	// ErrGoogleEmailUnverified:Google 沒有回傳已驗證的 Email,不能用來建立或綁定帳號
	ErrGoogleEmailUnverified = errors.New("google account email not verified")
)

// maxOpenConns 是每個行程對 Postgres 的連線上限。
const maxOpenConns = 3

type Store struct {
	db *gorm.DB
	// i18n 是各語言語言包的記憶體快取(見 LangPack)
	i18n i18nCache
}

// Connect 開啟資料庫並同步 schema,不寫新的課程資料(只把舊格式的主題內容一次性拆進新欄位,見 structureTopics)。Cloud Run 上的網站伺服器用:課程資料由部署時的同步工作
// (Cloud Run Job 執行 cmd/sync,見 SyncCourses)寫入一次,免得每台伺服器啟動都重寫、多台同時啟動互相衝突。
func Connect(dsn string) (*Store, error) {
	db, err := gorm.Open(dialector(dsn), &gorm.Config{
		Logger:         logger.Default.LogMode(logger.Silent),
		TranslateError: true,
	})
	if err != nil {
		return nil, fmt.Errorf("open db: %w", err)
	}
	// 進度表的主鍵加上語言(要在 AutoMigrate 之前:它會先把 lang 加成普通欄位;可重複執行,見 lessonkeys.go)
	if err := addLangToProgress(db); err != nil {
		return nil, fmt.Errorf("progress lang: %w", err)
	}
	// 主題發布欄位要在 AutoMigrate 之前自己加(見 drafttopics.go)
	if err := addTopicDraft(db); err != nil {
		return nil, fmt.Errorf("topic draft: %w", err)
	}
	if err := db.AutoMigrate(models()...); err != nil {
		return nil, fmt.Errorf("migrate: %w", err)
	}
	// 舊版投影遷移寫出的草稿版本補欄位(冪等、多實例同時啟動安全,見 scriptbackfill.go)
	if err := backfillScriptDraftFlags(db); err != nil {
		return nil, fmt.Errorf("script drafts backfill: %w", err)
	}
	if isPostgres(dsn) {
		sqlDB, err := db.DB()
		if err != nil {
			return nil, fmt.Errorf("db handle: %w", err)
		}
		// 與其他服務共用小型 Cloud SQL 實例,連線上限很低,每個 Cloud Run 實例只用少量連線。
		sqlDB.SetMaxOpenConns(maxOpenConns)
		sqlDB.SetMaxIdleConns(maxOpenConns)
		sqlDB.SetConnMaxIdleTime(5 * time.Minute)
	}
	// 預設語言(zh-TW、en)只補缺,幾列而已,所以網站伺服器連線時也補,不用等同步工作
	if err := ensureI18nLanguages(db); err != nil {
		return nil, fmt.Errorf("seed i18n languages: %w", err)
	}
	// 每一課的唯一 key 與追蹤紀錄的轉換(可重複執行,見 lessonkeys.go)
	if err := migrateLessonKeys(db); err != nil {
		return nil, fmt.Errorf("lesson keys: %w", err)
	}
	// 開放時間:已開放但還沒有 opened_at 的課,從修改紀錄補(可重複執行,不覆蓋已有的值,見 opened.go)
	if err := backfillOpenedAt(db); err != nil {
		return nil, fmt.Errorf("opened_at: %w", err)
	}
	// 舊的改課號、刪課紀錄補進單課網址歷史(可重複執行,要在 lesson key 都有了之後,見 lessonurls.go)
	if err := backfillLessonURLs(db); err != nil {
		return nil, fmt.Errorf("lesson url history: %w", err)
	}
	// 內建場景組寫進資料庫(只補缺,內容變了加新版本,見 scenerysets.go)
	if err := seedScenerySets(db); err != nil {
		return nil, fmt.Errorf("seed scenery sets: %w", err)
	}
	// 主題內容的一次性轉換(可重複執行);放在連線時,新版伺服器上線就讀得到,不用等同步工作
	err = db.Transaction(func(tx *gorm.DB) error {
		n, err := structureTopics(tx, nil)
		if err != nil || n == 0 {
			return err
		}
		return syncI18n(tx)
	})
	if err != nil {
		return nil, fmt.Errorf("structure topics: %w", err)
	}
	return &Store{db: db}, nil
}

// SyncCourses 是部署與本機啟動時的同步(建表在 Connect):不寫主題、課程、單元、課與腳本,只重算翻譯的登記表。
// 內容一律以資料庫為準;空資料庫手動初始化(node server/backup/gcs.mjs init,見 InitCatalog)。
func (s *Store) SyncCourses(ctx context.Context) error {
	if err := s.db.WithContext(ctx).Transaction(syncI18n); err != nil {
		return err
	}
	s.i18n.clear()
	return nil
}

// InitFromSeed 用給定的主題、課程資料與 dir 的腳本檔初始化空資料庫,只給測試用(server -seed、e2e);正式的初始化見 InitCatalog。
func (s *Store) InitFromSeed(ctx context.Context, topicsJSON, coursesJSON, i18nEN []byte, dir string) ([]string, error) {
	return s.syncSeeds(ctx, topicsJSON, coursesJSON, i18nEN, dir)
}

// syncSeeds 把主題種子與課程種子由參數給(測試用)寫進資料庫。
func (s *Store) syncSeeds(ctx context.Context, topicSeedJSON, seed, i18nEN []byte, dir string) ([]string, error) {
	seeds, err := parseCourseSeed(seed)
	if err != nil {
		return nil, err
	}
	topics, err := parseTopicSeed(topicSeedJSON)
	if err != nil {
		return nil, err
	}
	var warnings []string
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		warnings = nil
		// 主題先於課程(課程引用主題),種子沒有的主題在課程之後刪(見 pruneTopics)
		if err := seedTopics(tx, topics); err != nil {
			return err
		}
		empty, err := noCourses(tx)
		if err != nil {
			return err
		}
		if empty {
			files, err := readScriptFiles(seeds, dir)
			if err != nil {
				return err
			}
			if err := seedCourses(tx, seeds); err != nil {
				return fmt.Errorf("seed courses: %w", err)
			}
			if err := syncScriptFiles(tx, seeds, files); err != nil {
				return err
			}
		}
		if _, err := structureTopics(tx, nil); err != nil {
			return err
		}
		w, err := pruneTopics(tx, topics)
		if err != nil {
			return err
		}
		warnings = w
		// 原表都寫完才重算翻譯的登記表,並把測試譯文補進資料庫(只補缺,見 syncI18n)
		return syncI18nSeeded(tx, topicSeedJSON, seed, i18nEN)
	})
	if err != nil {
		return nil, err
	}
	s.i18n.clear()
	return warnings, nil
}

func isPostgres(dsn string) bool {
	return strings.HasPrefix(dsn, "postgres://") || strings.HasPrefix(dsn, "postgresql://")
}

func dialector(dsn string) gorm.Dialector {
	if isPostgres(dsn) {
		return postgres.Open(dsn)
	}
	return sqlite.Open(withBusyTimeout(dsn))
}

// withBusyTimeout 讓 SQLite 遇到別的連線正在寫入時等一下再試(最多 5 秒),
// 不要馬上回 SQLITE_BUSY(database is locked);交易一開始就拿寫鎖(_txlock=immediate),
// 避免「先讀後寫」的交易在升級寫鎖時被別的寫入搶先而立刻失敗(busy_timeout 對這種情況無效)。記憶體資料庫與已指定的不動。
func withBusyTimeout(dsn string) string {
	if dsn == "" || strings.Contains(dsn, ":memory:") || strings.Contains(dsn, "mode=memory") || strings.Contains(dsn, "busy_timeout") {
		return dsn
	}
	sep := "?"
	if strings.Contains(dsn, "?") {
		sep = "&"
	}
	return dsn + sep + "_pragma=busy_timeout(5000)&_txlock=immediate"
}

// Ping 確認資料庫連線,供健康檢查使用。
func (s *Store) Ping(ctx context.Context) error {
	sqlDB, err := s.db.DB()
	if err != nil {
		return err
	}
	return sqlDB.PingContext(ctx)
}

func now() time.Time { return time.Now().UTC() }

// Close 關閉資料庫連線。
func (s *Store) Close() error {
	sqlDB, err := s.db.DB()
	if err != nil {
		return err
	}
	return sqlDB.Close()
}
