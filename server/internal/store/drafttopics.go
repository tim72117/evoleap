package store

import (
	"context"
	"strings"

	"gorm.io/gorm"
)

// 未發佈(draft)的主題:主題本身與底下的課只有管理員看得到。公開的讀取路徑依它排除。

// DraftSet 是目前未發佈的主題,與屬於它們的課。
type DraftSet struct {
	Topics  map[string]bool // 主題 id
	Courses map[string]bool // 課程 id
	// Paths 是不能收錄的網址:未發佈主題的主題頁與它們的課程總覽(/courses/<id>,底下的網址也算)
	Paths map[string]bool
}

// Any 回報有沒有未發佈的主題(有的話公開回應會依看的人不同)。
func (d DraftSet) Any() bool { return len(d.Topics) > 0 }

// DraftTopics 讀出目前未發佈的主題與它們的課;不快取,發佈或收回立即生效。
func (s *Store) DraftTopics(ctx context.Context) (DraftSet, error) {
	db := s.db.WithContext(ctx)
	out := DraftSet{Topics: map[string]bool{}, Courses: map[string]bool{}, Paths: map[string]bool{}}
	var topics []topicRow
	if err := db.Select("id", "path").Where("draft = ?", true).Find(&topics).Error; err != nil || len(topics) == 0 {
		return out, err
	}
	ids := make([]string, len(topics))
	for i, t := range topics {
		ids[i], out.Topics[t.ID] = t.ID, true
		// 主題頁的網址由程式決定,主題沒填 path 時也要擋
		out.Paths["/topics/"+t.ID] = true
		if t.Path != "" {
			out.Paths[t.Path] = true
		}
	}
	var courses []string
	if err := db.Model(&courseRow{}).Where("topic_id IN ?", ids).Pluck("id", &courses).Error; err != nil {
		return out, err
	}
	for _, id := range courses {
		out.Courses[id], out.Paths["/courses/"+id] = true, true
	}
	return out, nil
}

// PublishedUseOf 找出用到 path 的已發佈課程的課:共用這支主腳本(或它的旁白、音軌清單),或共用擁有這個檔的那一課的主腳本(子腳本、開場、試做跟著主腳本走),回傳該照哪一課的狀態與存取方式把關
// (Content 是空的);腳本屬於未發佈主題的課時用。有好幾課共用時取限制最少的:開放且免費、開放且登入可看、其他。
func (s *Store) PublishedUseOf(ctx context.Context, path string, drafts DraftSet) (ScriptFile, bool, error) {
	db := s.db.WithContext(ctx)
	script := path
	for _, ext := range []string{".voice.json", ".mix.json"} {
		if base, ok := strings.CutSuffix(path, ext); ok {
			script = base + ".json"
		}
	}
	scripts := []string{script}
	owned, err := sb.getFiles(db, fileFilter{Owned: true, Path: path, Light: true})
	if err != nil {
		return ScriptFile{}, false, err
	}
	for _, f := range owned {
		var owner []lessonRow
		if err := db.Where("course_id = ? AND id = ?", f.CourseID, f.LessonID).Limit(1).Find(&owner).Error; err != nil {
			return ScriptFile{}, false, err
		}
		if len(owner) > 0 && owner[0].Script != "" {
			scripts = append(scripts, owner[0].Script)
		}
	}
	var lessons []lessonRow
	if err := db.Where("script IN ?", scripts).Order("course_id, position").Find(&lessons).Error; err != nil {
		return ScriptFile{}, false, err
	}
	var best ScriptFile
	bestRank := 0
	for _, l := range lessons {
		if drafts.Courses[l.CourseID] {
			continue
		}
		var courses []courseRow
		if err := db.Where("id = ?", l.CourseID).Limit(1).Find(&courses).Error; err != nil {
			return ScriptFile{}, false, err
		}
		if len(courses) == 0 {
			continue
		}
		f := ScriptFile{CourseID: l.CourseID, LessonID: l.ID, Status: l.Status, Access: effectiveAccess(l.Access, courses[0].Access)}
		rank := 1
		if f.Status == LessonOpen && f.Access == AccessFree {
			rank = 3
		} else if f.Status == LessonOpen && f.Access == AccessLoginFree {
			rank = 2
		}
		if rank > bestRank {
			best, bestRank = f, rank
		}
	}
	return best, bestRank > 0, nil
}

// DraftPaths 回傳不能收錄進 sitemap 的網址路徑(見 DraftSet.Paths)。
func (s *Store) DraftPaths(ctx context.Context) (map[string]bool, error) {
	d, err := s.DraftTopics(ctx)
	if err != nil {
		return nil, err
	}
	return d.Paths, nil
}

// addTopicDraft 替既有資料庫加上主題發布欄位,並把原本寫死不公開的主題標成未發布。
// 兩步在同一個交易:中途失敗連欄位一起退掉,重跑時會再做一次。空資料庫與已經有欄位的不做。
func addTopicDraft(db *gorm.DB) error {
	if !db.Migrator().HasTable(&topicRow{}) || db.Migrator().HasColumn(&topicRow{}, "draft") {
		return nil
	}
	return db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Migrator().AddColumn(&topicRow{}, "Draft"); err != nil {
			return err
		}
		return unpublishLegacyHiddenTopics(tx)
	})
}

// unpublishLegacyHiddenTopics 把加上發布欄位以前寫死在前端、不收錄的「如何獲利」標成未發布。
// 只在第一次加欄位時執行,之後的發布狀態以資料庫為準。
func unpublishLegacyHiddenTopics(db *gorm.DB) error {
	return db.Model(&topicRow{}).Where("id = ?", "profit").Update("draft", true).Error
}
