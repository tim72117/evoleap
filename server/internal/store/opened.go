package store

import (
	"context"
	"encoding/json"
	"strings"
	"time"

	"gorm.io/gorm"
)

// 課的開放時間(lessons.opened_at):第一次變成 open 的時間,之後改回草稿再開也不變。
// 寫入:UpdateLesson、NewLesson(帶 status open)、upsertUnits(匯入把非 open 的課改成 open);改課號(rename)只改 id,時間跟著走。
// 新資料庫的種子(固定測試資料、InitCatalog)直接是 open 的課不填:那不是「新開放」。
// 舊資料在連線時由 backfillOpenedAt 從 course_changes 補。

// backfillOpenedAt 替已開放、但還沒有 opened_at 的課,從修改紀錄找出第一次變成 open 的時間補上;找不到的維持空。
// 可重複執行,不覆蓋已有的值。依時間順序重播紀錄:lesson.create 或 lesson.update 把「已知的前一個狀態」換成 open 才算開放(更早沒有紀錄、無法確定的課留空,不猜);lesson.rename 時間跟著搬到新課號;lesson.delete 清掉。
func backfillOpenedAt(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		var todo []lessonRow
		if err := tx.Select("course_id", "id").Where("status = ? AND opened_at IS NULL", LessonOpen).Find(&todo).Error; err != nil {
			return err
		}
		if len(todo) == 0 {
			return nil
		}
		var changes []courseChangeRow
		if err := tx.Where("action IN ?", []string{"lesson.create", "lesson.update", "lesson.rename", "lesson.delete"}).Order("at, id").Find(&changes).Error; err != nil {
			return err
		}
		first := map[string]time.Time{} // "課程 課號" → 第一次開放
		state := map[string]string{}    // 重放到目前已知的狀態;沒有紀錄的(種子、匯入的課)沒有這一項
		unsure := map[string]bool{}     // 更早就可能是 open、但沒有紀錄的課:不猜,一律留空
		move := func(m map[string]string, from, to string) {
			if v, ok := m[from]; ok {
				delete(m, from)
				m[to] = v
			}
		}
		for _, c := range changes {
			switch c.Action {
			case "lesson.delete":
				delete(first, c.Target)
				delete(state, c.Target)
				delete(unsure, c.Target)
			case "lesson.rename":
				var d struct{ From, To string }
				if json.Unmarshal([]byte(c.Detail), &d) != nil {
					continue
				}
				course, _, _ := strings.Cut(c.Target, " ")
				from, to := course+" "+d.From, course+" "+d.To
				move(state, from, to)
				if t, ok := first[from]; ok {
					delete(first, from)
					first[to] = t
				}
				if unsure[from] {
					delete(unsure, from)
					unsure[to] = true
				}
			default:
				var d struct {
					Status string `json:"status"`
				}
				if json.Unmarshal([]byte(c.Detail), &d) != nil || d.Status == "" {
					continue
				}
				prev, known := state[c.Target]
				state[c.Target] = d.Status
				if d.Status != LessonOpen || prev == LessonOpen || unsure[c.Target] {
					continue
				}
				if c.Action == "lesson.update" && !known {
					unsure[c.Target] = true // 之前的狀態不明,可能早就是 open
					continue
				}
				if _, ok := first[c.Target]; !ok {
					first[c.Target] = c.At
				}
			}
		}
		for _, l := range todo {
			t, ok := first[l.CourseID+" "+l.ID]
			if !ok {
				continue
			}
			if err := tx.Model(&lessonRow{}).Where("course_id = ? AND id = ? AND opened_at IS NULL", l.CourseID, l.ID).Update("opened_at", t.UTC()).Error; err != nil {
				return err
			}
		}
		return nil
	})
}

// TopicOpened 回傳每個主題最近一次開放的時間:底下各課(只算 open 的、有 opened_at 的)opened_at 的最大值。沒有的主題不出現。
func (s *Store) TopicOpened(ctx context.Context) (map[string]time.Time, error) {
	var rows []struct {
		TopicID  string
		OpenedAt time.Time
	}
	err := s.db.WithContext(ctx).Table("lessons l").
		Select("c.topic_id AS topic_id, l.opened_at AS opened_at").
		Joins("JOIN courses c ON c.id = l.course_id").
		Where("l.status = ? AND l.opened_at IS NOT NULL AND c.topic_id IS NOT NULL AND c.topic_id <> ''", LessonOpen).
		Scan(&rows).Error
	if err != nil {
		return nil, err
	}
	out := map[string]time.Time{}
	for _, r := range rows {
		if r.OpenedAt.After(out[r.TopicID]) {
			out[r.TopicID] = r.OpenedAt.UTC()
		}
	}
	return out, nil
}
