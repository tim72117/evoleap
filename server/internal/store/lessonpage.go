package store

import (
	"context"
	"encoding/json"
	"errors"
	"strings"

	"gorm.io/gorm"
)

// 課程專頁與它的討論區用到的單課查詢(api/lessonpage.go)。

// LessonRef 是一課的識別與腳本路徑。
type LessonRef struct {
	CourseID, ID, Key, Title, Status, Script string
}

func (s *Store) lessonRef(ctx context.Context, query string, args ...any) (LessonRef, error) {
	var l lessonRow
	if err := s.db.WithContext(ctx).Where(query, args...).First(&l).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return LessonRef{}, ErrNotFound
		}
		return LessonRef{}, err
	}
	return LessonRef{CourseID: l.CourseID, ID: l.ID, Key: l.Key, Title: l.Title, Status: l.Status, Script: l.Script}, nil
}

// LessonByID 依課程與課號找一課;沒有回 ErrNotFound。
func (s *Store) LessonByID(ctx context.Context, courseID, lessonID string) (LessonRef, error) {
	return s.lessonRef(ctx, "course_id = ? AND id = ?", courseID, lessonID)
}

// LessonByKey 依固定 key 找一課;沒有回 ErrNotFound。
func (s *Store) LessonByKey(ctx context.Context, key string) (LessonRef, error) {
	if key == "" {
		return LessonRef{}, ErrNotFound
	}
	return s.lessonRef(ctx, "lesson_key = ?", key)
}

// MarkLessonPages 在課程地圖標出有專頁(腳本寫了 page 物件)的課,卡片封面連到專頁。
// 看哪一版和專頁 API 同一個規則:開放的課看已發布版本;草稿課(只有 admin 看得到)與還沒發布過的看草稿,沒有草稿看已發布。
func (s *Store) MarkLessonPages(ctx context.Context, m *CourseMap, admin bool) error {
	if m.ID == "kids" {
		return nil
	}
	var paths []string
	for _, u := range m.Units {
		for _, l := range u.Lessons {
			if l.Script != "" {
				paths = append(paths, l.Script)
			}
		}
	}
	if len(paths) == 0 {
		return nil
	}
	db := s.db.WithContext(ctx)
	// 先用資料庫挑出內容提到 "page" 的版本,不必把整門課的腳本都讀回來
	q := db.Table("script_aliases AS a").
		Joins("JOIN scripts AS s ON s.id = a.script_id").
		Where("a.path IN ? AND a.track_kind = ''", paths)
	var published []struct {
		Path, Content string
	}
	err := q.Session(&gorm.Session{}).Joins("JOIN script_versions AS v ON v.id = s.published_version_id").
		Where("a.source <> ? AND v.content LIKE ?", aliasDraft, `%"page"%`).
		Select("a.path, v.content").Scan(&published).Error
	if err != nil {
		return err
	}
	has := map[string]bool{}
	for _, r := range published {
		has[r.Path] = hasLessonPage(r.Content)
	}
	if admin {
		var drafts []struct {
			Path, Status, Content string
		}
		// 有草稿版本的腳本:草稿課、或還沒發布過的,以草稿為準(草稿拿掉 page 也算沒有)
		err := q.Session(&gorm.Session{}).Joins("JOIN script_versions AS v ON v.id = s.draft_version_id").
			Select("a.path, CASE WHEN s.published_version_id IS NULL THEN 'new' ELSE '' END AS status, CASE WHEN v.content LIKE ? THEN v.content ELSE '' END AS content", `%"page"%`).
			Scan(&drafts).Error
		if err != nil {
			return err
		}
		draftLesson := map[string]bool{}
		for _, u := range m.Units {
			for _, l := range u.Lessons {
				draftLesson[l.Script] = l.Status == LessonDraft
			}
		}
		for _, d := range drafts {
			if d.Status == "new" || draftLesson[d.Path] {
				has[d.Path] = hasLessonPage(d.Content)
			}
		}
	}
	for i := range m.Units {
		for j := range m.Units[i].Lessons {
			l := &m.Units[i].Lessons[j]
			l.Page = l.Status != "planned" && has[l.Script]
		}
	}
	return nil
}

func hasLessonPage(content string) bool {
	if !strings.Contains(content, `"page"`) {
		return false
	}
	var v struct {
		Page json.RawMessage `json:"page"`
	}
	return json.Unmarshal([]byte(content), &v) == nil && len(v.Page) > 0 && v.Page[0] == '{'
}
