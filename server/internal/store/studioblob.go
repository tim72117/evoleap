package store

import (
	"context"
	"errors"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// 研發基地的私有資料:內容不放進(公開的)程式碼庫,只存在資料庫裡,由管理員 API 讀寫。一個名稱一列,內容是整份 JSON。

// StudioBlobMaxBytes 是一份私有資料的大小上限。
const StudioBlobMaxBytes = 2 << 20

type studioBlobRow struct {
	Name      string `gorm:"primaryKey;size:64"`
	Body      string `gorm:"type:text;not null"`
	UpdatedAt time.Time
}

func (studioBlobRow) TableName() string { return "studio_blobs" }

// StudioBlob 回傳名稱對應的內容與最後更新時間;沒有時回 ErrNotFound。
func (s *Store) StudioBlob(ctx context.Context, name string) (string, time.Time, error) {
	var r studioBlobRow
	if err := s.db.WithContext(ctx).First(&r, "name = ?", name).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return "", time.Time{}, ErrNotFound
		}
		return "", time.Time{}, err
	}
	return r.Body, r.UpdatedAt, nil
}

// SetStudioBlob 寫入(覆蓋)名稱對應的內容。
func (s *Store) SetStudioBlob(ctx context.Context, name, body string) error {
	return s.db.WithContext(ctx).Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "name"}},
		DoUpdates: clause.AssignmentColumns([]string{"body", "updated_at"}),
	}).Create(&studioBlobRow{Name: name, Body: body, UpdatedAt: time.Now()}).Error
}
