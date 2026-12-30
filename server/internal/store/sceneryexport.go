package store

// 場景組的整批匯出與匯入(備份、還原、db pull):全部的組、全部版本,含會員的私人組,所以只有管理員的端點能呼叫。
// 匯入要在腳本之前做:發布閘(scenerygate.go)要先看得到引用的版本。版本一律只增不改。

import (
	"context"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/tim72117/evoleap/internal/scriptcheck/scenespec"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// ScenerySetExport 是匯出的一個版本,連同它那一組的資料。
type ScenerySetExport struct {
	ID          string     `json:"id"`
	OwnerID     string     `json:"ownerId,omitempty"`
	Title       string     `json:"title"`
	Description string     `json:"description,omitempty"`
	Visibility  string     `json:"visibility"`
	ArchivedAt  *time.Time `json:"archivedAt,omitempty"`
	Version     int        `json:"version"`
	CreatedBy   string     `json:"createdBy,omitempty"`
	// Mine:匯出的人自己的(db pull 匯入本機時改掛在本機匯入者名下)
	Mine bool `json:"mine,omitempty"`
	// Content 用字串:中途經過任何 JSON 工具都原樣保留,雜湊才對得上
	Content string `json:"content"`
}

// sceneryExportPage 是一頁匯出的內容位元組上限(至少給一筆)。
var sceneryExportPage = 4 << 20

// ExportScenerySets 依 id、版本的順序讀出一頁;after 是上一頁回的 next(空字串從頭),next 空字串代表讀完了。
func (s *Store) ExportScenerySets(ctx context.Context, viewerID, after string) (out []ScenerySetExport, next string, err error) {
	db := s.db.WithContext(ctx)
	afterID, afterVersion := "", 0
	if after != "" {
		id, v, ok := strings.Cut(after, "@")
		if afterVersion, err = strconv.Atoi(v); !ok || err != nil {
			return nil, "", invalid("不合法的 after %q", after)
		}
		afterID = id
	}
	var sets []scenerySetRow
	if err := db.Where("id >= ?", afterID).Order("id").Find(&sets).Error; err != nil {
		return nil, "", err
	}
	out = []ScenerySetExport{}
	size := 0
	for _, set := range sets {
		from := 0
		if set.ID == afterID {
			from = afterVersion
		}
		var versions []scenerySetVersionRow
		if err := db.Where("set_id = ? AND version > ?", set.ID, from).Order("version").Find(&versions).Error; err != nil {
			return nil, "", err
		}
		for _, v := range versions {
			if len(out) > 0 && size+len(v.Content) > sceneryExportPage {
				last := out[len(out)-1]
				return out, fmt.Sprintf("%s@%d", last.ID, last.Version), nil
			}
			size += len(v.Content)
			out = append(out, ScenerySetExport{ID: set.ID, OwnerID: set.OwnerID, Title: set.Title, Description: set.Description, Visibility: set.Visibility,
				ArchivedAt: set.ArchivedAt, Version: v.Version, CreatedBy: v.CreatedBy, Mine: viewerID != "" && set.OwnerID == viewerID, Content: v.Content})
		}
	}
	return out, "", nil
}

// ImportScenerySets 寫入匯出的版本,版本號照原本的,全部在一個交易裡。已經有的版本內容相同就略過,不同就整批失敗(永遠不改寫);
// 本機其他的場景組不動。onlyEmpty:只准寫進還沒有任何課程的資料庫(還原用,和 InitCatalog 同一個前提)。
func (s *Store) ImportScenerySets(ctx context.Context, sets []ScenerySetExport, onlyEmpty bool) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if onlyEmpty {
			if empty, err := noCourses(tx); err != nil {
				return err
			} else if !empty {
				return ErrCoursesExist
			}
		}
		return importScenerySets(tx, sets)
	})
}

func importScenerySets(tx *gorm.DB, sets []ScenerySetExport) error {
	for _, in := range sets {
		id, _, ok := scenespec.ParseRef(fmt.Sprintf("%s@%d", in.ID, in.Version))
		if !ok || (in.Visibility != ScenerySetPrivate && in.Visibility != ScenerySetOfficial) {
			return invalid("不合法的場景組 %q 第 %d 版", in.ID, in.Version)
		}
		content, hash, err := scenerySetContent([]byte(in.Content))
		if err != nil {
			return invalid("場景組 %s@%d:%v", id, in.Version, err)
		}
		var have scenerySetVersionRow
		err = tx.Where("set_id = ? AND version = ?", id, in.Version).Take(&have).Error
		switch {
		case err == nil && have.Hash != hash:
			return invalid("場景組 %s@%d 這裡已經有不同內容的同一版,版本不能改寫", id, in.Version)
		case err != nil && !errors.Is(err, gorm.ErrRecordNotFound):
			return err
		}
		exists := err == nil
		if !exists {
			// 已經存在的版本不重驗(規則之後變嚴也能重複匯入)
			if _, _, err := checkScenerySet([]byte(content)); err != nil {
				return invalid("場景組 %s@%d:%v", id, in.Version, err)
			}
		}
		set := scenerySetRow{ID: id, OwnerID: in.OwnerID, Title: in.Title, Description: in.Description, Visibility: in.Visibility, ArchivedAt: in.ArchivedAt, LatestVersion: in.Version}
		if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&set).Error; err != nil {
			return err
		}
		// 已經有的組:名稱、說明、封存以匯入的為準;official 不會改回 private
		changes := map[string]any{"title": in.Title, "description": in.Description, "archived_at": in.ArchivedAt}
		if in.Visibility == ScenerySetOfficial {
			changes["visibility"] = in.Visibility
		}
		if err := tx.Model(&scenerySetRow{}).Where("id = ?", id).Updates(changes).Error; err != nil {
			return err
		}
		if exists {
			continue
		}
		if err := tx.Model(&scenerySetRow{}).Where("id = ? AND latest_version < ?", id, in.Version).Update("latest_version", in.Version).Error; err != nil {
			return err
		}
		if err := tx.Create(&scenerySetVersionRow{SetID: id, Version: in.Version, Content: content, Hash: hash, CreatedBy: in.CreatedBy}).Error; err != nil {
			return err
		}
	}
	return nil
}
