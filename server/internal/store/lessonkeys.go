package store

import (
	"context"
	"strings"
	"time"

	"gorm.io/gorm"
)

// 每一課的唯一 key(lessons.lesson_key):新增時產生、永遠不變,改課號、換腳本都不影響。
// 追蹤紀錄(會員進度、兒童進度與上課紀錄、訪客觀看)的課一律記成 lesson:<key>:
//   - 播放器送來舊格式 live:<腳本>、kids:<腳本> 時,照「哪一課用這個腳本」換成 lesson:<key>(TrackKey);對不到任何一課的照原樣。
//   - 舊資料在連線時一次轉好(migrateLessonKeys),可重複執行;沒有舊格式的紀錄時只是檢查。

// 語言:同一課的中文版、英文版共用同一個 key,紀錄另外記語言(lang 欄位:會員進度、兒童進度與上課紀錄、訪客觀看)。
// 進度的主鍵含語言(中英文版的長度不同,進度分開記);沒帶語言的(舊版前端、快取的頁面)當成中文。
const LangZH = "zh-Hant"

// TrackLang 把送來的語言整理成記錄用的寫法(zh-Hant、en):空的是中文;不認得的回 false。和 i18n 的 NormalizeLang 不同:這裡中文有自己的代碼
func TrackLang(l string) (string, bool) {
	switch strings.TrimSpace(l) {
	case "", LangZH:
		return LangZH, true
	case LangEN:
		return LangEN, true
	}
	return "", false
}

// LessonKeyPrefix 是追蹤紀錄裡課的前綴
const LessonKeyPrefix = "lesson:"

// newLessonKey 產生一課的 key(ls 加 10 個十六進位字元)
func newLessonKey() string { return "ls" + newID()[:10] }

// fillLessonKeys 替還沒有 key 的課產生 key;只寫還是空的(多個伺服器同時啟動時,後到的不會蓋掉先寫的)。
func fillLessonKeys(tx *gorm.DB) error {
	var rows []lessonRow
	if err := tx.Where("lesson_key IS NULL OR lesson_key = ''").Find(&rows).Error; err != nil {
		return err
	}
	for _, r := range rows {
		if err := tx.Model(&lessonRow{}).Where("course_id = ? AND id = ? AND (lesson_key IS NULL OR lesson_key = '')", r.CourseID, r.ID).
			Update("lesson_key", newLessonKey()).Error; err != nil {
			return err
		}
	}
	return nil
}

// legacyTrackKey 是這一課在舊格式追蹤紀錄裡的寫法:兒童課是 kids:<腳本>,其他是 live:<腳本>
func legacyTrackKey(courseID, script string) string {
	if courseID == "kids" {
		return "kids:" + script
	}
	return "live:" + script
}

// trackKeys 回傳舊格式 → lesson:<key> 的對照(有腳本、有 key 的課)
func trackKeys(tx *gorm.DB) (map[string]string, error) {
	var rows []lessonRow
	if err := tx.Where("script <> '' AND lesson_key <> ''").Order("course_id, position").Find(&rows).Error; err != nil {
		return nil, err
	}
	out := map[string]string{}
	for _, r := range rows {
		k := legacyTrackKey(r.CourseID, r.Script)
		if _, ok := out[k]; !ok { // 同一個腳本掛在好幾課時,取課程裡第一個
			out[k] = LessonKeyPrefix + r.Key
		}
	}
	return out, nil
}

// TrackKey 把播放器送來的課換成追蹤紀錄用的寫法:舊格式(live:、kids:<腳本>)對得到課時換成 lesson:<key>,其餘照原樣。
func (s *Store) TrackKey(ctx context.Context, lesson string) string {
	return trackKey(s.db.WithContext(ctx), lesson)
}

func trackKey(db *gorm.DB, lesson string) string {
	course, script, ok := strings.Cut(lesson, ":")
	if !ok || (course != "live" && course != "kids") || script == "" {
		return lesson
	}
	q := db.Model(&lessonRow{}).Where("script = ? AND lesson_key <> ''", script)
	if course == "kids" {
		q = q.Where("course_id = ?", "kids")
	} else {
		q = q.Where("course_id <> ?", "kids")
	}
	var keys []string
	if err := q.Order("course_id, position").Limit(1).Pluck("lesson_key", &keys).Error; err != nil || len(keys) == 0 {
		return lesson
	}
	return LessonKeyPrefix + keys[0]
}

// migrateLessonKeys 替每一課補上 key,再把追蹤紀錄裡的舊格式換成 lesson:<key>。
// 進度表(同一人同一課同一語言只有一列)若新舊兩種都有,保留新格式那一列、刪掉舊的(新格式是轉換之後才寫的,比較新)。
func migrateLessonKeys(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		if err := fillLessonKeys(tx); err != nil {
			return err
		}
		legacy := "lesson LIKE 'live:%' OR lesson LIKE 'kids:%'"
		pending := false
		for _, m := range []any{&progressRow{}, &childProgressRow{}, &childLessonRow{}, &guestViewRow{}, &memberViewRow{}} {
			if ok, err := exists(tx, m, legacy); err != nil {
				return err
			} else if ok {
				pending = true
			}
		}
		if !pending {
			return nil
		}
		keys, err := trackKeys(tx)
		if err != nil {
			return err
		}
		for old, key := range keys {
			// 進度:同一人已有新格式的,舊的刪掉
			if err := tx.Exec(`DELETE FROM progress WHERE lesson = ? AND EXISTS (SELECT 1 FROM progress p2 WHERE p2.user_id = progress.user_id AND p2.lang = progress.lang AND p2.lesson = ?)`, old, key).Error; err != nil {
				return err
			}
			if err := tx.Exec(`DELETE FROM child_progress WHERE lesson = ? AND EXISTS (SELECT 1 FROM child_progress p2 WHERE p2.child_id = child_progress.child_id AND p2.lang = child_progress.lang AND p2.lesson = ?)`, old, key).Error; err != nil {
				return err
			}
			for _, m := range []any{&progressRow{}, &childProgressRow{}, &childLessonRow{}, &guestViewRow{}, &memberViewRow{}} {
				if err := tx.Model(m).Where("lesson = ?", old).Update("lesson", key).Error; err != nil {
					return err
				}
			}
		}
		return nil
	})
}

// addLangToProgress 把進度表的主鍵加上語言(user_id, lesson → user_id, lesson, lang):舊的資料都是中文。
//   - Postgres(正式環境):在交易裡先 LOCK TABLE(ACCESS EXCLUSIVE),鎖到之後才重新確認有沒有 lang 欄位(兩個實例同時啟動時,
//     後到的等先到的做完就會看到已經轉過、直接略過),再 ALTER TABLE 加欄位、換主鍵。資料不動,不會漏掉鎖之前寫入的進度。
//   - SQLite(本機開發):不能直接改主鍵,所以整張表讀出來、重建、寫回,一樣在一個交易裡。
//
// 已經有 lang 欄位的(新資料庫、轉換過的)不動。要在 AutoMigrate 之前跑,免得它先把 lang 加成普通欄位。
// 舊版本的程式(部署期間還在服務的舊 revision)用 ON CONFLICT (user_id, lesson) 存進度,換了主鍵之後那個語法會失敗(回 500),
// 直到舊 revision 下線;前端存進度失敗是靜默略過,只是那段時間沒存到。
func addLangToProgress(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		type old struct {
			UserID     string
			ChildID    string
			Lesson     string
			PositionMs int
			DurationMs int
			UpdatedAt  time.Time
		}
		for _, t := range []struct {
			name  string
			owner string // 主鍵裡的人(會員或孩子)欄位
			model any
			put   func(o old) any
		}{
			{"progress", "user_id", &progressRow{}, func(o old) any {
				return &progressRow{UserID: o.UserID, Lesson: o.Lesson, Lang: LangZH, PositionMs: o.PositionMs, DurationMs: o.DurationMs, UpdatedAt: o.UpdatedAt}
			}},
			{"child_progress", "child_id", &childProgressRow{}, func(o old) any {
				return &childProgressRow{ChildID: o.ChildID, Lesson: o.Lesson, Lang: LangZH, PositionMs: o.PositionMs, DurationMs: o.DurationMs, UpdatedAt: o.UpdatedAt}
			}},
		} {
			m := tx.Migrator()
			if !m.HasTable(t.name) {
				continue
			}
			if tx.Dialector.Name() == "postgres" {
				if err := tx.Exec("LOCK TABLE " + t.name + " IN ACCESS EXCLUSIVE MODE").Error; err != nil {
					return err
				}
			}
			// 鎖到之後才確認(別的實例可能剛轉完)
			if m.HasColumn(t.name, "lang") {
				continue
			}
			if tx.Dialector.Name() == "postgres" {
				var pk string
				if err := tx.Raw("SELECT conname FROM pg_constraint WHERE conrelid = ?::regclass AND contype = 'p'", t.name).Scan(&pk).Error; err != nil {
					return err
				}
				stmts := []string{"ALTER TABLE " + t.name + " ADD COLUMN lang varchar(16) NOT NULL DEFAULT 'zh-Hant'"}
				if pk != "" {
					stmts = append(stmts, "ALTER TABLE "+t.name+` DROP CONSTRAINT "`+pk+`"`)
				}
				stmts = append(stmts, "ALTER TABLE "+t.name+" ADD PRIMARY KEY ("+t.owner+", lesson, lang)")
				for _, q := range stmts {
					if err := tx.Exec(q).Error; err != nil {
						return err
					}
				}
				continue
			}
			var rows []old
			if err := tx.Table(t.name).Find(&rows).Error; err != nil {
				return err
			}
			if err := m.DropTable(t.name); err != nil {
				return err
			}
			if err := m.CreateTable(t.model); err != nil {
				return err
			}
			for _, r := range rows {
				if err := tx.Create(t.put(r)).Error; err != nil {
					return err
				}
			}
		}
		return nil
	})
}
