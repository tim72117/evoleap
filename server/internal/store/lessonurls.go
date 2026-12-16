package store

import (
	"context"
	"encoding/json"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// 單課網址的歷史:改課號、刪課讓某個網址不再指向原本那一課時記一筆(舊網址、那一課的 key、時間),
// 舊網址才轉得到現在的位置,或回「已刪除」。移動單元、重排不改網址,不用記。
// 寫入:RenameLesson、DeleteLesson(和改動同一個交易);舊的紀錄在連線時由 backfillLessonURLs 從 course_changes 補。

type lessonURLHistoryRow struct {
	CourseID  string    `gorm:"primaryKey;size:64"`
	OldSlug   string    `gorm:"primaryKey;size:32"`
	LessonKey string    `gorm:"primaryKey;size:16"`
	At        time.Time `gorm:"primaryKey"`
}

func (lessonURLHistoryRow) TableName() string { return "lesson_url_history" }

// addLessonURL 記一筆舊網址;同一筆已經有了就不動(回填可重複執行)。
func addLessonURL(tx *gorm.DB, courseID, slug, key string, at time.Time) error {
	return tx.Clauses(clause.OnConflict{DoNothing: true}).
		Create(&lessonURLHistoryRow{CourseID: courseID, OldSlug: slug, LessonKey: key, At: at.UTC()}).Error
}

// LessonURLRedirect 查一個單課網址(slug 是網址裡的寫法,見 LessonSlug)要不要轉址:
//   - 現在有課用這個網址(不論狀態;包含課號對調、舊課號被別課重用):不轉。
//   - 否則看這個網址最新的一筆歷史:那一課還在就回它現在的 slug(改過幾次都一步到位);已經刪掉回 gone。
//   - 沒有歷史:不轉。
//
// 那一課還在但沒有公開(狀態不是 open,或單元先不公開)時也不轉:永久轉址會被瀏覽器與搜尋引擎記住,
// 而它之後可能再改課號;先當成一般找不到,公開後自然開始轉。
func (s *Store) LessonURLRedirect(ctx context.Context, courseID, slug string) (newSlug string, gone bool, err error) {
	db := s.db.WithContext(ctx)
	// 未發佈主題的課不轉址,不透露它存在
	if drafts, err := s.DraftTopics(ctx); err != nil || drafts.Courses[courseID] {
		return "", false, err
	}
	var lessons []lessonRow
	if err := db.Where("course_id = ?", courseID).Find(&lessons).Error; err != nil {
		return "", false, err
	}
	staged := courseID == stagedCourseID
	for _, l := range lessons {
		if LessonSlug(staged, l.ID) == slug {
			return "", false, nil
		}
	}
	var history []lessonURLHistoryRow
	if err := db.Where("course_id = ? AND old_slug = ?", courseID, slug).Order("at DESC").Limit(1).Find(&history).Error; err != nil || len(history) == 0 {
		return "", false, err
	}
	return slugOfKey(db, lessons, courseID, history[0].LessonKey)
}

// LessonURLMovedSince 給轉址表的目的地用:since(表寫成的時間)之後這個網址有改課號或刪課的紀錄時,
// 表指的是當時用這個網址的那一課(since 之後最早的一筆),即使現在別的課重用了這個課號。
// moved 是 false 表示沒有這種紀錄;否則 newSlug 是那一課現在的 slug,gone 表示已刪除,
// 兩者都是零值表示那一課還在但沒有公開。
func (s *Store) LessonURLMovedSince(ctx context.Context, courseID, slug string, since time.Time) (newSlug string, gone, moved bool, err error) {
	db := s.db.WithContext(ctx)
	if drafts, err := s.DraftTopics(ctx); err != nil || drafts.Courses[courseID] {
		return "", false, false, err
	}
	var history []lessonURLHistoryRow
	if err := db.Where("course_id = ? AND old_slug = ? AND at >= ?", courseID, slug, since.UTC()).Order("at ASC").Limit(1).Find(&history).Error; err != nil || len(history) == 0 {
		return "", false, false, err
	}
	var lessons []lessonRow
	if err := db.Where("course_id = ?", courseID).Find(&lessons).Error; err != nil {
		return "", false, false, err
	}
	newSlug, gone, err = slugOfKey(db, lessons, courseID, history[0].LessonKey)
	if err != nil {
		return "", false, false, err
	}
	return newSlug, gone, true, nil
}

// slugOfKey 找 key 那一課現在的公開網址:沒有公開時回空字串,已經不在回 gone。
func slugOfKey(db *gorm.DB, lessons []lessonRow, courseID, key string) (slug string, gone bool, err error) {
	for _, l := range lessons {
		if l.Key != key {
			continue
		}
		if l.Status != LessonOpen {
			return "", false, nil
		}
		hidden, err := exists(db, &unitRow{}, "course_id = ? AND id = ? AND hidden = ?", courseID, l.UnitID, true)
		if err != nil || hidden {
			return "", false, err
		}
		return LessonSlug(courseID == stagedCourseID, l.ID), false, nil
	}
	return "", true, nil
}

// backfillLessonURLs 從修改紀錄補 lesson_url_history。改課號的紀錄只有新舊課號,所以從現在的課往回重播,
// 推出每次改動當下那個課號是哪一課(key)。刪掉的課 key 在刪除紀錄裡;更早、沒有 key 的刪除紀錄用紀錄編號代替
// (查不到這一課,等於已刪除)。推不出是哪一課的改名(之後不經修改紀錄就消失的課)略過。
// 可重複執行:時間取自修改紀錄,和當初寫入的同一筆會撞主鍵而略過。
func backfillLessonURLs(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		var changes []courseChangeRow
		if err := tx.Where("action IN ?", []string{"lesson.create", "lesson.rename", "lesson.delete"}).Order("at DESC, id DESC").Find(&changes).Error; err != nil {
			return err
		}
		if len(changes) == 0 {
			return nil
		}
		var lessons []lessonRow
		if err := tx.Select("course_id", "id", "lesson_key").Find(&lessons).Error; err != nil {
			return err
		}
		keys := map[string]string{} // "課程 課號" → 重播到目前這個時間點,用這個課號的課的 key
		for _, l := range lessons {
			keys[l.CourseID+" "+l.ID] = l.Key
		}
		for _, c := range changes {
			course, id, _ := strings.Cut(c.Target, " ")
			staged := course == stagedCourseID
			switch c.Action {
			case "lesson.create": // 往回看:建立之前這個課號沒有課
				delete(keys, c.Target)
			case "lesson.delete":
				var l lessonRow
				if json.Unmarshal([]byte(c.Detail), &l) != nil || l.Key == "" {
					l.Key = "del-" + strconv.FormatUint(uint64(c.ID), 10)
				}
				keys[c.Target] = l.Key
				if err := addLessonURL(tx, course, LessonSlug(staged, id), l.Key, c.At); err != nil {
					return err
				}
			case "lesson.rename":
				var d struct{ From, To string }
				if json.Unmarshal([]byte(c.Detail), &d) != nil {
					continue
				}
				key := keys[course+" "+d.To]
				delete(keys, course+" "+d.To)
				if key == "" {
					delete(keys, course+" "+d.From)
					continue
				}
				keys[course+" "+d.From] = key
				if from := LessonSlug(staged, d.From); from != LessonSlug(staged, d.To) {
					if err := addLessonURL(tx, course, from, key, c.At); err != nil {
						return err
					}
				}
			}
		}
		return nil
	})
}
