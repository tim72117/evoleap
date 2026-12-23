package store

import (
	"context"
	"errors"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// 即時腳本編輯器的專案(一支影片):屬於一位使用者,腳本、設定、風格選擇與素材都存在這裡。
// 這裡只存取,不認得內容格式(腳本、設定都是 JSON 字串,由 api 層驗證);報告、時間表、訂閱者是執行期狀態,不入庫。

// liveProjectRow 是一個專案。刪除是軟刪除(DeletedAt)。
type liveProjectRow struct {
	ID     string  `gorm:"primaryKey;size:32"`
	UserID string  `gorm:"size:32;not null;index:idx_live_projects_user"`
	User   userRow `gorm:"foreignKey:UserID;references:ID;constraint:OnDelete:RESTRICT"`
	Name   string  `gorm:"size:200;not null;default:''"`
	// Script、Settings、StyleChoice 都是 JSON 文字;StyleChoice 可為空字串
	Script      string `gorm:"type:text;not null"`
	Settings    string `gorm:"type:text;not null"`
	StyleChoice string `gorm:"type:text;not null;default:''"`
	// Version 是腳本版本、SettingsVersion 是設定版本(記憶體裡的計數,重啟後接著用)
	Version         int       `gorm:"not null;default:0"`
	SettingsVersion int       `gorm:"not null;default:0"`
	Position        int       `gorm:"not null;default:0"`
	CreatedAt       time.Time `gorm:"not null"`
	UpdatedAt       time.Time `gorm:"not null"`
	DeletedAt       *time.Time
}

func (liveProjectRow) TableName() string { return "live_projects" }

// liveProjectAssetRow 是專案的一個網頁素材。
type liveProjectAssetRow struct {
	ProjectID string         `gorm:"primaryKey;size:32"`
	Project   liveProjectRow `gorm:"foreignKey:ProjectID;references:ID;constraint:OnDelete:CASCADE"`
	Name      string         `gorm:"primaryKey;size:40"`
	Title     string         `gorm:"size:200;not null;default:''"`
	HTML      string         `gorm:"type:text;not null"`
	CSS       string         `gorm:"type:text;not null"`
	JS        string         `gorm:"type:text;not null"`
	UpdatedAt time.Time      `gorm:"not null"`
}

func (liveProjectAssetRow) TableName() string { return "live_project_assets" }

// liveUserStateRow 記一位使用者目前開著哪個專案。
type liveUserStateRow struct {
	UserID           string    `gorm:"primaryKey;size:32"`
	CurrentProjectID string    `gorm:"size:32;not null;default:''"`
	UpdatedAt        time.Time `gorm:"not null"`
}

func (liveUserStateRow) TableName() string { return "live_user_state" }

// LiveAsset 是專案的一個網頁素材。
type LiveAsset struct {
	Title string
	HTML  string
	CSS   string
	JS    string
}

// LiveProject 是存取用的專案資料;JSON 欄位原樣進出。
type LiveProject struct {
	ID              string
	UserID          string
	Name            string
	Script          string
	Settings        string
	StyleChoice     string
	Version         int
	SettingsVersion int
	Position        int
	CreatedAt       time.Time
	UpdatedAt       time.Time
	Assets          map[string]LiveAsset
}

// LoadLiveProjects 取回一位使用者所有未刪除的專案(依 Position、建立時間排序)與目前專案 id(沒記過是空字串)。
func (s *Store) LoadLiveProjects(ctx context.Context, userID string) ([]LiveProject, string, error) {
	db := s.db.WithContext(ctx)
	var rows []liveProjectRow
	if err := db.Where("user_id = ? AND deleted_at IS NULL", userID).Order("position, created_at, id").Find(&rows).Error; err != nil {
		return nil, "", err
	}
	out := make([]LiveProject, 0, len(rows))
	idx := map[string]int{}
	ids := make([]string, 0, len(rows))
	for _, r := range rows {
		idx[r.ID] = len(out)
		ids = append(ids, r.ID)
		out = append(out, LiveProject{ID: r.ID, UserID: r.UserID, Name: r.Name, Script: r.Script, Settings: r.Settings, StyleChoice: r.StyleChoice,
			Version: r.Version, SettingsVersion: r.SettingsVersion, Position: r.Position, CreatedAt: r.CreatedAt, UpdatedAt: r.UpdatedAt,
			Assets: map[string]LiveAsset{}})
	}
	if len(ids) > 0 {
		var as []liveProjectAssetRow
		if err := db.Where("project_id IN ?", ids).Find(&as).Error; err != nil {
			return nil, "", err
		}
		for _, a := range as {
			out[idx[a.ProjectID]].Assets[a.Name] = LiveAsset{Title: a.Title, HTML: a.HTML, CSS: a.CSS, JS: a.JS}
		}
	}
	var st liveUserStateRow
	err := db.First(&st, "user_id = ?", userID).Error
	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, "", err
	}
	return out, st.CurrentProjectID, nil
}

// SaveLiveProject 新增或整個取代一個專案(含素材),不動別人的:已存在的專案 user 對不上就拒絕。
func (s *Store) SaveLiveProject(ctx context.Context, p LiveProject) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var existing liveProjectRow
		err := tx.First(&existing, "id = ?", p.ID).Error
		switch {
		case err == nil:
			if existing.UserID != p.UserID {
				return errors.New("live project belongs to another user")
			}
		case errors.Is(err, gorm.ErrRecordNotFound):
		default:
			return err
		}
		row := liveProjectRow{ID: p.ID, UserID: p.UserID, Name: p.Name, Script: p.Script, Settings: p.Settings, StyleChoice: p.StyleChoice,
			Version: p.Version, SettingsVersion: p.SettingsVersion, Position: p.Position, CreatedAt: p.CreatedAt, UpdatedAt: p.UpdatedAt}
		if err := tx.Omit(clause.Associations).Clauses(clause.OnConflict{
			Columns: []clause.Column{{Name: "id"}},
			DoUpdates: clause.AssignmentColumns([]string{"name", "script", "settings", "style_choice", "version", "settings_version",
				"position", "updated_at"}),
		}).Create(&row).Error; err != nil {
			return err
		}
		if err := tx.Where("project_id = ?", p.ID).Delete(&liveProjectAssetRow{}).Error; err != nil {
			return err
		}
		for name, a := range p.Assets {
			if err := tx.Omit(clause.Associations).Create(&liveProjectAssetRow{ProjectID: p.ID, Name: name, Title: a.Title, HTML: a.HTML, CSS: a.CSS, JS: a.JS, UpdatedAt: p.UpdatedAt}).Error; err != nil {
				return err
			}
		}
		return nil
	})
}

// DeleteLiveProject 軟刪除一位使用者的專案(別人的或不存在的當作沒事)。
func (s *Store) DeleteLiveProject(ctx context.Context, userID, id string) error {
	return s.db.WithContext(ctx).Model(&liveProjectRow{}).Where("id = ? AND user_id = ? AND deleted_at IS NULL", id, userID).
		Update("deleted_at", now()).Error
}

// SetLiveCurrent 記下一位使用者目前開著的專案。
func (s *Store) SetLiveCurrent(ctx context.Context, userID, id string) error {
	return s.db.WithContext(ctx).Omit(clause.Associations).Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "user_id"}},
		DoUpdates: clause.AssignmentColumns([]string{"current_project_id", "updated_at"}),
	}).Create(&liveUserStateRow{UserID: userID, CurrentProjectID: id, UpdatedAt: now()}).Error
}
