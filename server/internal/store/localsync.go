package store

import (
	"bytes"
	"context"
	"fmt"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"
)

// LocalDB 是本機資料庫的連線與備份設定;只有本機資料庫才建得出來(見 NewLocalDB),匯入端點靠它開放。
type LocalDB struct {
	dsn string
	// postgres 是 nil 代表 SQLite(測試用)
	postgres *pgconn.Config
	// BackupDir 是備份放哪裡;Container 是 PATH 上沒有 pg_dump 時用的 Docker 容器
	BackupDir, Container string
}

// NewLocalDB 確認 dsn 是本機資料庫:SQLite 檔,或只會連到 127.0.0.1、localhost、[::1] 的 Postgres
// (含備援主機與 ?host= 之類的覆寫)。錯誤訊息不含連線字串。
func NewLocalDB(dsn, backupDir, container string) (*LocalDB, error) {
	l := &LocalDB{dsn: dsn, BackupDir: backupDir, Container: container}
	if !isPostgres(dsn) {
		if strings.Contains(dsn, "://") || strings.Contains(dsn, "=") {
			return nil, fmt.Errorf("只接受 SQLite 檔案路徑或 postgres:// 網址")
		}
		return l, nil
	}
	cfg, err := pgconn.ParseConfig(dsn)
	if err != nil {
		return nil, fmt.Errorf("DATABASE_URL 格式不對")
	}
	hosts := []string{cfg.Host}
	for _, f := range cfg.Fallbacks {
		hosts = append(hosts, f.Host)
	}
	for _, h := range hosts {
		if !slices.Contains([]string{"127.0.0.1", "localhost", "::1"}, h) {
			return nil, fmt.Errorf("資料庫主機 %q 不是本機", h)
		}
	}
	l.postgres = cfg
	return l, nil
}

// Name 是給人看的資料庫位置(不含帳號密碼)。
func (l *LocalDB) Name() string {
	if l.postgres == nil {
		return l.dsn
	}
	return fmt.Sprintf("%s:%d/%s", l.postgres.Host, l.postgres.Port, l.postgres.Database)
}

// Backup 把整個資料庫備份成一個新檔,回傳路徑。含使用者資料,檔案只給自己讀。
// Postgres 是 pg_dump 自訂格式(pg_restore 還原);SQLite 是一個完整的資料庫檔。
func (s *Store) Backup(ctx context.Context, l *LocalDB) (string, error) {
	dir, err := filepath.Abs(l.BackupDir)
	if err != nil {
		return "", err
	}
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return "", err
	}
	stamp := time.Now().Format("20060102-150405.000000")
	if isPG := s.db.Dialector.Name() == "postgres"; isPG != (l.postgres != nil) {
		return "", fmt.Errorf("本機資料庫設定與目前連線的資料庫種類不一致,不備份")
	}
	if l.postgres == nil {
		path := filepath.Join(dir, "sqlite-"+stamp+".db")
		if err := s.db.WithContext(ctx).Exec("VACUUM INTO ?", path).Error; err != nil {
			return "", err
		}
		return path, os.Chmod(path, 0o600)
	}
	cmd, err := l.dumpCommand(ctx)
	if err != nil {
		return "", err
	}
	path := filepath.Join(dir, l.postgres.Database+"-"+stamp+".dump")
	f, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		return "", err
	}
	var stderr bytes.Buffer
	cmd.Stdout, cmd.Stderr = f, &stderr
	runErr := cmd.Run()
	closeErr := f.Close()
	if runErr != nil || closeErr != nil {
		_ = os.Remove(path)
		return "", fmt.Errorf("pg_dump:%v %v %s", runErr, closeErr, strings.TrimSpace(stderr.String()))
	}
	return path, nil
}

func (l *LocalDB) dumpCommand(ctx context.Context) (*exec.Cmd, error) {
	cfg := l.postgres
	port := strconv.Itoa(int(cfg.Port))
	if bin, err := exec.LookPath("pg_dump"); err == nil {
		cmd := exec.CommandContext(ctx, bin, "-Fc", "-h", cfg.Host, "-p", port, "-U", cfg.User, "-d", cfg.Database)
		cmd.Env = append(os.Environ(), "PGPASSWORD="+cfg.Password)
		return cmd, nil
	}
	// 容器要真的是連線字串指的那一個,才不會備份到別的資料庫
	published, err := exec.CommandContext(ctx, "docker", "port", l.Container, "5432/tcp").Output()
	if err != nil {
		return nil, fmt.Errorf("沒有 pg_dump,也查不到容器 %s:%w", l.Container, err)
	}
	for _, line := range strings.Fields(string(published)) {
		if _, p, err := net.SplitHostPort(line); err == nil && p == port {
			return exec.CommandContext(ctx, "docker", "exec", l.Container, "pg_dump", "-Fc", "-U", cfg.User, "-d", cfg.Database), nil
		}
	}
	return nil, fmt.Errorf("容器 %s 對外的埠不是資料庫的 %s(伺服器用 -pg-container 指定)", l.Container, port)
}

// ImportDraft 是從別的資料庫抓回來的一份腳本草稿(evoleap db pull)。
type ImportDraft struct {
	Path      string    `json:"path"`
	CourseID  string    `json:"courseId,omitempty"`
	LessonID  string    `json:"lessonId,omitempty"`
	Content   string    `json:"content"`
	UpdatedBy string    `json:"updatedBy"`
	UpdatedAt time.Time `json:"updatedAt"`
	// Stale:來源資料庫裡,建立草稿之後已發布版本改過了
	Stale bool `json:"stale"`
}

// staleBaseHash 不是任何 SHA-256,讓草稿維持「已發布版本改過了」
const staleBaseHash = "stale"

// ReplaceCatalog 把課程資料整份換成給定的內容,只給本機用(evoleap db pull),全部在一個交易裡,失敗就完全不動。
// 換掉的是主題、課程、單元、課、腳本檔(含未歸屬的)、腳本草稿與譯文;使用者、登入、進度、兒童帳號、CLI token、
// 修改紀錄、譯文修改歷史與語言設定都不動。課的開放時間以匯出(正式機)為準;匯出沒有的(舊版正式機、沒有紀錄)才沿用本機同一個 lesson key 原本的值。
func (s *Store) ReplaceCatalog(ctx context.Context, cat Catalog, files []ScriptExportFile, drafts []ImportDraft) error {
	_, err := s.ReplaceCatalogReport(ctx, cat, files, drafts)
	return err
}

// ReplaceCatalogReport 同 ReplaceCatalog,另外回報略過與重複的檔。
func (s *Store) ReplaceCatalogReport(ctx context.Context, cat Catalog, files []ScriptExportFile, drafts []ImportDraft) (CatalogWriteReport, error) {
	write, report, err := catalogWriter(cat, files)
	if err != nil {
		return CatalogWriteReport{}, err
	}
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var opened []lessonRow
		if err := tx.Where("opened_at IS NOT NULL").Find(&opened).Error; err != nil {
			return err
		}
		for _, m := range []any{
			&topicRow{}, &topicItemRow{}, &topicSectionRow{}, &topicSectionDataRow{}, &topicBlockRow{},
			&courseRow{}, &unitRow{}, &lessonRow{},
			&i18nSourceRow{}, &i18nTranslationRow{},
		} {
			if err := tx.Where("1 = 1").Delete(m).Error; err != nil {
				return err
			}
		}
		if err := sb.clearAll(tx); err != nil {
			return err
		}
		if err := write(tx); err != nil {
			return err
		}
		for _, l := range opened {
			if l.Key == "" {
				continue
			}
			if err := tx.Model(&lessonRow{}).Where("lesson_key = ? AND status = ? AND opened_at IS NULL", l.Key, LessonOpen).Update("opened_at", l.OpenedAt).Error; err != nil {
				return err
			}
		}
		for _, d := range drafts {
			base := staleBaseHash
			if !d.Stale {
				h, err := publishedHash(tx, d.Path)
				if err != nil {
					return err
				}
				base = h
			}
			row := scriptDraftRow{Path: d.Path, CourseID: d.CourseID, LessonID: d.LessonID, Content: d.Content, BaseHash: base, UpdatedBy: d.UpdatedBy, UpdatedAt: d.UpdatedAt}
			// 一個路徑只能有一份草稿(putDraft 是整份取代,重複要自己擋)
			if dup, err := sb.getDrafts(tx, []string{d.Path}); err != nil {
				return err
			} else if len(dup) > 0 {
				return fmt.Errorf("草稿路徑重複:%s", d.Path)
			}
			if err := sb.putDraft(tx, row); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return CatalogWriteReport{}, err
	}
	s.i18n.clear()
	return *report, nil
}
