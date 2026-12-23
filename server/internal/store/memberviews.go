package store

import (
	"context"
	"time"
)

// 會員每次造訪的明細(member_views):欄位與訪客的 guest_views 相同(打開時間、實際播放、前景時間、載入時間、錯誤、足跡),
// 但是另開一張表、用 user_id 記是哪位會員,不和訪客代號(guest_id)產生關聯,登入前後的造訪不接。
// 兒童模式的造訪也記在這裡:user_id 是家長帳號,child_id 是孩子。沒有 outcome(那是訪客登入頁的結果)。
// 超過 GuestRetention(180 天)的紀錄由 PruneMemberViews 清掉(和訪客紀錄同一個觸發點);累計值 progress.watched_ms 不刪。
// 回報的欄位規則、打開時的資料(GuestMeta)、回報內容(GuestReport)、足跡(GuestEvent)與訪客共用,見 guest.go。

// MemberView 是會員打開一課的一筆紀錄。
type MemberView struct {
	ID        string       `json:"id"`
	UserID    string       `json:"userId"`
	ChildID   string       `json:"childId"`
	Lesson    string       `json:"lesson"`
	Lang      string       `json:"lang"`
	WatchedMs int          `json:"watchedMs"`
	Device    string       `json:"device"`
	Source    string       `json:"source"`
	ReadyMs   int          `json:"readyMs"`
	LoadError string       `json:"loadError"`
	VisibleMs int          `json:"visibleMs"`
	Events    []GuestEvent `json:"events"`
	OpenedAt  time.Time    `json:"openedAt"`
	UpdatedAt time.Time    `json:"updatedAt"`
}

type memberViewRow struct {
	ID        string    `gorm:"primaryKey;size:32"`
	UserID    string    `gorm:"index;size:32;not null"`
	ChildID   string    `gorm:"size:32;not null;default:''"`
	Lesson    string    `gorm:"size:200;not null"`
	Lang      string    `gorm:"size:16;not null;default:'zh-Hant'"`
	WatchedMs int       `gorm:"not null"`
	Device    string    `gorm:"size:16;not null;default:''"`
	Source    string    `gorm:"size:100;not null;default:''"`
	ReadyMs   int       `gorm:"not null;default:0"`
	LoadError string    `gorm:"size:200;not null;default:''"`
	VisibleMs int       `gorm:"not null;default:0"`
	Events    string    `gorm:"type:text;not null;default:''"`
	OpenedAt  time.Time `gorm:"index"`
	UpdatedAt time.Time
}

func (memberViewRow) TableName() string { return "member_views" }

func (r memberViewRow) toView() MemberView {
	return MemberView{
		ID: r.ID, UserID: r.UserID, ChildID: r.ChildID, Lesson: r.Lesson, Lang: r.Lang, WatchedMs: r.WatchedMs,
		Device: r.Device, Source: r.Source, ReadyMs: r.ReadyMs, LoadError: r.LoadError, VisibleMs: r.VisibleMs,
		Events: parseEvents(r.Events), OpenedAt: r.OpenedAt, UpdatedAt: r.UpdatedAt,
	}
}

// OpenMemberView 記一筆「會員打開了這一課」,回傳編號(之後用它累計)。childID 是兒童模式的孩子,沒有就空字串。
func (s *Store) OpenMemberView(ctx context.Context, userID, childID, lesson string, meta GuestMeta) (string, error) {
	t := now()
	lang, _ := TrackLang(meta.Lang)
	row := memberViewRow{ID: NewGuestID(), UserID: userID, ChildID: childID, Lesson: s.TrackKey(ctx, lesson), Lang: lang, Device: meta.Device, Source: meta.Source, OpenedAt: t, UpdatedAt: t}
	if err := s.db.WithContext(ctx).Create(&row).Error; err != nil {
		return "", err
	}
	return row.ID, nil
}

// ReportMemberView 更新這筆紀錄(規則同 ReportGuestView)。紀錄不存在或不屬於這位會員時回 ErrNotFound。
func (s *Store) ReportMemberView(ctx context.Context, userID, viewID string, rep GuestReport) error {
	fields, err := viewReportFields(rep)
	if err != nil {
		return err
	}
	res := s.db.WithContext(ctx).Model(&memberViewRow{}).Where("id = ? AND user_id = ?", viewID, userID).Updates(fields)
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return ErrNotFound
	}
	return nil
}

// MemberViews 回傳某位會員最近的造訪(最近打開的在前),limit <= 0 用 100。
func (s *Store) MemberViews(ctx context.Context, userID string, limit int) ([]MemberView, error) {
	if limit <= 0 {
		limit = 100
	}
	var rows []memberViewRow
	if err := s.db.WithContext(ctx).Where("user_id = ?", userID).Order("opened_at DESC").Limit(limit).Find(&rows).Error; err != nil {
		return nil, err
	}
	out := make([]MemberView, 0, len(rows))
	for _, r := range rows {
		out = append(out, r.toView())
	}
	return out, nil
}

// PruneMemberViews 刪掉打開時間早於 before 的會員造訪紀錄,回傳刪掉幾筆。
func (s *Store) PruneMemberViews(ctx context.Context, before time.Time) (int64, error) {
	res := s.db.WithContext(ctx).Where("opened_at < ?", before.UTC()).Delete(&memberViewRow{})
	return res.RowsAffected, res.Error
}
