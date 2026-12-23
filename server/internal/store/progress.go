package store

import (
	"context"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// Progress 是一位使用者在一課的播放進度(只有登入的會員才會儲存)。
type Progress struct {
	Lesson string `json:"lesson"`
	// Lang 是看的是哪個語言版(zh-Hant、en);同一課的各語言版共用同一個 lesson key
	Lang       string `json:"lang"`
	PositionMs int    `json:"positionMs"`
	DurationMs int    `json:"durationMs"`
	// WatchedMs 是這一課這個語言版累計的「實際播放」毫秒(跨多次造訪相加,拖曳位置不算);回傳用,舊資料是 0
	WatchedMs int       `json:"watchedMs"`
	UpdatedAt time.Time `json:"updatedAt"`
}

// 實際播放時間的上限:單次回報最多加 MaxWatchedDeltaMs;累計不超過全長的 MaxWatchedRatio 倍(全長未知時用 MaxWatchedCapMs),避免灌水或溢位
const (
	MaxWatchedDeltaMs = 120_000
	MaxWatchedRatio   = 20
	MaxWatchedCapMs   = 24 * 60 * 60 * 1000 * MaxWatchedRatio
)

// ClampWatchedDelta 把單次回報的實際播放毫秒夾在 0–MaxWatchedDeltaMs。
func ClampWatchedDelta(delta int) int {
	if delta < 0 {
		return 0
	}
	if delta > MaxWatchedDeltaMs {
		return MaxWatchedDeltaMs
	}
	return delta
}

// watchedCap 是這一課累計播放時間的上限。
func watchedCap(durationMs int) int {
	if durationMs <= 0 {
		return MaxWatchedCapMs
	}
	return durationMs * MaxWatchedRatio
}

// watchedAddExpr 回傳「watched_ms = MIN(watched_ms + delta, cap)」的 SQL 運算式(SQLite 與 Postgres 都能跑:用 CASE,不用 MIN/LEAST)。
func watchedAddExpr(table string, delta, capMs int) clause.Expr {
	return gorm.Expr("CASE WHEN "+table+".watched_ms + ? > ? THEN ? ELSE "+table+".watched_ms + ? END", delta, capMs, capMs, delta)
}

type progressRow struct {
	UserID     string `gorm:"primaryKey;size:32"`
	Lesson     string `gorm:"primaryKey;size:200"`
	Lang       string `gorm:"primaryKey;size:16;not null;default:'zh-Hant'"`
	PositionMs int    `gorm:"not null"`
	DurationMs int    `gorm:"not null"`
	WatchedMs  int    `gorm:"not null;default:0"`
	UpdatedAt  time.Time
}

func (progressRow) TableName() string { return "progress" }

func (r progressRow) toProgress() Progress {
	return Progress{Lesson: r.Lesson, Lang: r.Lang, PositionMs: r.PositionMs, DurationMs: r.DurationMs, WatchedMs: r.WatchedMs, UpdatedAt: r.UpdatedAt}
}

// SaveProgress 寫入(或覆蓋)使用者在某一課的進度;watchedDeltaMs 是這次新增的實際播放毫秒(夾在 0–MaxWatchedDeltaMs),累加到 watched_ms。
func (s *Store) SaveProgress(ctx context.Context, userID string, p Progress, watchedDeltaMs int) error {
	delta := ClampWatchedDelta(watchedDeltaMs)
	p.Lesson = s.TrackKey(ctx, p.Lesson)
	p.Lang, _ = TrackLang(p.Lang)
	row := progressRow{UserID: userID, Lesson: p.Lesson, Lang: p.Lang, PositionMs: p.PositionMs, DurationMs: p.DurationMs, WatchedMs: min(delta, watchedCap(p.DurationMs)), UpdatedAt: now()}
	return s.db.WithContext(ctx).Clauses(clause.OnConflict{
		Columns: []clause.Column{{Name: "user_id"}, {Name: "lesson"}, {Name: "lang"}},
		DoUpdates: append(clause.AssignmentColumns([]string{"position_ms", "duration_ms", "updated_at"}),
			clause.Assignment{Column: clause.Column{Name: "watched_ms"}, Value: watchedAddExpr("progress", delta, watchedCap(p.DurationMs))}),
	}).Create(&row).Error
}

// ProgressOf 回傳使用者在某一課某個語言版的進度;沒有紀錄時回 ErrNotFound。
func (s *Store) ProgressOf(ctx context.Context, userID, lesson, lang string) (Progress, error) {
	lesson = s.TrackKey(ctx, lesson)
	lang, _ = TrackLang(lang)
	var r progressRow
	if err := s.db.WithContext(ctx).First(&r, "user_id = ? AND lesson = ? AND lang = ?", userID, lesson, lang).Error; err != nil {
		return Progress{}, notFound(err)
	}
	return r.toProgress(), nil
}

// ProgressList 回傳使用者所有課的進度,最近看的在前。
func (s *Store) ProgressList(ctx context.Context, userID string) ([]Progress, error) {
	var rows []progressRow
	if err := s.db.WithContext(ctx).Where("user_id = ?", userID).Order("updated_at DESC").Find(&rows).Error; err != nil {
		return nil, err
	}
	out := make([]Progress, 0, len(rows))
	for _, r := range rows {
		out = append(out, r.toProgress())
	}
	return out, nil
}
