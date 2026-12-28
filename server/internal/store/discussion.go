package store

import (
	"context"
	"errors"
	"time"

	"gorm.io/gorm"
)

// 公開頁面的討論區(discussion_posts):一個 board 一區,回覆只有一層(ParentID 指向主文)。內容是純文字。
// 有回覆的主文由作者刪除時只清掉內容(別人的回覆留著),沒有回覆就整列刪掉;管理員刪除是整串拿掉。

const (
	// DiscussionPageSize 是一頁列出的主文數(最新的在前)。
	DiscussionPageSize = 20
	// MaxDiscussionReplies 是一串最多的回覆數。
	MaxDiscussionReplies = 50
)

// ErrDiscussionFull 表示這串回覆已達上限。
var ErrDiscussionFull = errors.New("discussion thread is full")

type discussionRow struct {
	ID        string `gorm:"primaryKey;size:32"`
	Board     string `gorm:"index;size:64;not null"`
	ParentID  string `gorm:"index;size:32;not null;default:''"`
	UserID    string `gorm:"index;size:32;not null"`
	Body      string `gorm:"type:text;not null;default:''"`
	Deleted   bool   `gorm:"not null;default:false"`
	CreatedAt time.Time
}

func (discussionRow) TableName() string { return "discussion_posts" }

// DiscussionPost 是一則主文或回覆。AuthorName、AuthorEmail 只給伺服器組回應用,Email 不得送到前端。
type DiscussionPost struct {
	ID, ParentID, UserID, Body string
	Deleted                    bool
	CreatedAt                  time.Time
	AuthorName, AuthorEmail    string
	AuthorGoogleVerified       bool
}

// CreateDiscussionPost 新增主文(parentID 空字串)或回覆。回覆的對象必須是同一區、還在的主文,否則回 ErrNotFound。
func (s *Store) CreateDiscussionPost(ctx context.Context, board, parentID, userID, body string) (string, error) {
	row := discussionRow{ID: newID(), Board: board, ParentID: parentID, UserID: userID, Body: body, CreatedAt: now()}
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if parentID != "" {
			var n int64
			if err := tx.Model(&discussionRow{}).Where("id = ? AND board = ? AND parent_id = '' AND deleted = ?", parentID, board, false).Count(&n).Error; err != nil {
				return err
			}
			if n == 0 {
				return ErrNotFound
			}
			if err := tx.Model(&discussionRow{}).Where("parent_id = ?", parentID).Count(&n).Error; err != nil {
				return err
			}
			if n >= MaxDiscussionReplies {
				return ErrDiscussionFull
			}
		}
		return tx.Create(&row).Error
	})
	if err != nil {
		return "", err
	}
	return row.ID, nil
}

// CountDiscussionPostsSince 回傳會員在某時間之後發的主文與回覆數(各討論區合計)。
func (s *Store) CountDiscussionPostsSince(ctx context.Context, userID string, since time.Time) (int64, error) {
	var n int64
	err := s.db.WithContext(ctx).Model(&discussionRow{}).Where("user_id = ? AND created_at > ?", userID, since.UTC()).Count(&n).Error
	return n, err
}

// DiscussionPosts 回傳某一區從第 offset 則起的一頁主文與它們的回覆(主文新到舊,回覆舊到新,混在同一個清單),
// more 表示後面還有更舊的主文。
func (s *Store) DiscussionPosts(ctx context.Context, board string, offset int) (posts []DiscussionPost, more bool, err error) {
	db := s.db.WithContext(ctx)
	var threads, replies []discussionRow
	if err := db.Where("board = ? AND parent_id = ''", board).Order("created_at DESC, id DESC").Offset(offset).Limit(DiscussionPageSize + 1).Find(&threads).Error; err != nil {
		return nil, false, err
	}
	if len(threads) == 0 {
		return []DiscussionPost{}, false, nil
	}
	if more = len(threads) > DiscussionPageSize; more {
		threads = threads[:DiscussionPageSize]
	}
	for _, t := range threads {
		var part []discussionRow
		if err := db.Where("parent_id = ?", t.ID).Order("created_at, id").Limit(MaxDiscussionReplies).Find(&part).Error; err != nil {
			return nil, false, err
		}
		replies = append(replies, part...)
	}
	rows := append(threads, replies...)
	userIDs := make([]string, len(rows))
	for i, r := range rows {
		userIDs[i] = r.UserID
	}
	var users []userRow
	if err := db.Where("id IN ?", userIDs).Find(&users).Error; err != nil {
		return nil, false, err
	}
	byID := map[string]userRow{}
	for _, u := range users {
		byID[u.ID] = u
	}
	out := make([]DiscussionPost, len(rows))
	for i, r := range rows {
		u := byID[r.UserID]
		out[i] = DiscussionPost{ID: r.ID, ParentID: r.ParentID, UserID: r.UserID, Body: r.Body, Deleted: r.Deleted, CreatedAt: r.CreatedAt,
			AuthorName: u.Name, AuthorEmail: u.Email, AuthorGoogleVerified: u.GoogleSub != nil}
	}
	return out, more, nil
}

// DeleteDiscussionPost 刪除一則。admin 可刪任何一則(主文連回覆);其他人只能刪自己的,不是自己的回 ErrNotFound。
func (s *Store) DeleteDiscussionPost(ctx context.Context, board, id, userID string, admin bool) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		q := tx.Where("id = ? AND board = ?", id, board)
		if !admin {
			q = q.Where("user_id = ? AND deleted = ?", userID, false)
		}
		var row discussionRow
		res := q.Limit(1).Find(&row)
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected == 0 {
			return ErrNotFound
		}
		if admin {
			return tx.Where("id = ? OR parent_id = ?", id, id).Delete(&discussionRow{}).Error
		}
		var replies int64
		if err := tx.Model(&discussionRow{}).Where("parent_id = ?", id).Count(&replies).Error; err != nil {
			return err
		}
		if replies > 0 {
			return tx.Model(&row).Updates(map[string]any{"deleted": true, "body": ""}).Error
		}
		if err := tx.Delete(&row).Error; err != nil {
			return err
		}
		// 主文已被作者刪掉、這是最後一則回覆:空殼一起清掉
		if row.ParentID != "" {
			return tx.Where("id = ? AND deleted = ? AND NOT EXISTS (SELECT 1 FROM discussion_posts c WHERE c.parent_id = ?)", row.ParentID, true, row.ParentID).Delete(&discussionRow{}).Error
		}
		return nil
	})
}
