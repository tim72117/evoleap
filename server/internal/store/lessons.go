package store

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// 一門課(courses)底下分單元(course_units),單元底下是一堂一堂的課(lessons)。
// 課程結構以資料庫為準,用 evoleap CLI 修改。
// 一堂課的存取方式(access)空的就照這門課,只有例外才填(例如依課程順序前五課免費預覽;存取規則由 api 的 TestScriptFileGateFollowsData 依資料判斷)。
// 狀態 draft(草稿)是公開與否的閘口:只有管理員看得到它是草稿、拿得到腳本路徑,其他人看到的是規劃中。

type unitRow struct {
	CourseID string `gorm:"primaryKey;size:64"`
	ID       string `gorm:"primaryKey;size:32"`
	Title    string `gorm:"size:200;not null"`
	// Subtitle 是課程地圖上單元標題下的小字(兒童課是解釋概念的比喻,網頁怎麼運作是這個單元回答的問題)
	Subtitle string `gorm:"size:500"`
	Position int    `gorm:"not null"`
	// Label 是單元的簡短名稱(「做出自己的軟體」的階段:起步、零基礎、基礎),空的用 Title
	Label string `gorm:"size:32"`
	// Hidden 先不公開:課程總覽、課程地圖與 sitemap 不列這個單元,單元裡各課的網址還打得開(noindex)
	Hidden bool `gorm:"not null;default:false"`
}

func (unitRow) TableName() string { return "course_units" }

type lessonRow struct {
	CourseID string `gorm:"primaryKey;size:64"`
	ID       string `gorm:"primaryKey;size:32"`
	UnitID   string `gorm:"size:32;not null"`
	Title    string `gorm:"size:200;not null"`
	// SEOTitle 是單課頁搜尋結果的標題(只接站名,不接課程名稱);空的就用課名接課程名稱。卡片與清單仍用 Title
	SEOTitle string `gorm:"size:200"`
	// Summary 是這一堂學會什麼(課程地圖上的一句話)
	Summary  string `gorm:"size:500"`
	Position int    `gorm:"not null"`
	// Access 空字串代表照這門課的存取方式
	Access string `gorm:"size:16"`
	// Status:open(已開放,可以上)、draft(草稿,只有管理員能上)、planned(規劃中)
	Status string `gorm:"size:16;not null"`
	// Script 是這一課課程頁要播的舞台腳本(web/src/content/live/ 底下的路徑,例如 launch/0.1.json);檔案內容在腳本資料表(見 scriptbackend.go)。
	// 沒有課程頁的課是空的
	Script string `gorm:"size:200"`
	// Minutes 是預估的學習時間(分鐘,含影片與跟做);0 代表還沒估
	Minutes int `gorm:"not null;default:0"`
	// Key 是這一課的唯一識別(見 lessonkeys.go):新增時產生、永遠不變,改課號、換腳本都不影響;追蹤紀錄一律用它
	Key string `gorm:"column:lesson_key;size:16;uniqueIndex:idx_lessons_key"`
	// OpenedAt 是這一課第一次變成 open 的時間(之後改回草稿再開也不變);沒有紀錄可補的舊課是空的(見 opened.go)
	OpenedAt *time.Time `gorm:"column:opened_at"`
}

func (lessonRow) TableName() string { return "lessons" }

// 一堂課的狀態。
const (
	LessonOpen    = "open"
	LessonDraft   = "draft"
	LessonPlanned = "planned"
)

// unitSeed、lessonSeed 是 課程資料 裡一門課的 units。
type unitSeed struct {
	ID       string       `json:"id"`
	Title    string       `json:"title"`
	Subtitle string       `json:"subtitle"`
	Label    string       `json:"label,omitempty"`
	Hidden   bool         `json:"hidden,omitempty"`
	Lessons  []lessonSeed `json:"lessons"`
}

type lessonSeed struct {
	ID       string `json:"id"`
	Title    string `json:"title"`
	SEOTitle string `json:"seoTitle,omitempty"`
	Summary  string `json:"summary"`
	Access   string `json:"access,omitempty"`
	Status   string `json:"status"`
	Script   string `json:"script,omitempty"`
	// Files 是 script 以外這一課要用的腳本檔(子腳本、開場、試做),和 script 一起讀進腳本資料表(見 scriptfiles.go)
	Files   []string `json:"files,omitempty"`
	Minutes int      `json:"minutes,omitempty"`
	// Key 是這一課的唯一識別(匯出時帶著,匯入時沿用;沒有的匯入後產生)
	Key string `json:"key,omitempty"`
	// OpenedAt 是第一次開放的時間(RFC3339):匯出帶著,evoleap db pull 匯入時以它為準;一般種子不寫
	OpenedAt string `json:"openedAt,omitempty"`
}

// parseOpenedAt 讀種子裡的開放時間;只有已開放(open)的課才有,格式不對當作沒有。
func parseOpenedAt(v, status string) *time.Time {
	if v == "" || status != LessonOpen {
		return nil
	}
	t, err := time.Parse(time.RFC3339, v)
	if err != nil {
		return nil
	}
	t = t.UTC()
	return &t
}

// validateLessonSEOTitle:長度限制和課程的 seoTitle 一樣;種子(unitRows)與 CLI(UpdateLesson)共用。
func validateLessonSEOTitle(seoTitle string) error {
	if len([]rune(seoTitle)) > 200 {
		return invalid("seoTitle 最多 200 字")
	}
	return nil
}

// validateLesson 檢查一課的狀態、存取方式,以及「規劃中的課不能有腳本」;種子(unitRows)與 CLI(UpdateLesson、PutScript)共用。
func validateLesson(status, access string, hasScript bool) error {
	switch status {
	case LessonOpen, LessonDraft:
	case LessonPlanned:
		if hasScript {
			return errors.New("規劃中的課不能有腳本(script 或 files),要先改成草稿(draft)")
		}
	default:
		return errors.New("status 要是 open、draft 或 planned")
	}
	switch Access(access) {
	case "", AccessFree, AccessLoginFree:
	default:
		return fmt.Errorf("不認得的 access %q(要是 free、login-free,或空字串照這門課)", access)
	}
	return nil
}

// unitRows 把種子的單元與課轉成資料列,並檢查狀態、存取方式與「規劃中的課不能有腳本」。
func unitRows(courseID string, units []unitSeed) ([]unitRow, []lessonRow, error) {
	var us []unitRow
	var ls []lessonRow
	for i, u := range units {
		us = append(us, unitRow{CourseID: courseID, ID: u.ID, Title: u.Title, Subtitle: u.Subtitle, Label: u.Label, Hidden: u.Hidden, Position: i})
		for _, l := range u.Lessons {
			if err := validateLesson(l.Status, l.Access, l.Script != "" || len(l.Files) > 0); err != nil {
				return nil, nil, fmt.Errorf("課程 %s 的 %s:%s", courseID, l.ID, err)
			}
			if err := validateLessonSEOTitle(l.SEOTitle); err != nil {
				return nil, nil, fmt.Errorf("課程 %s 的 %s:%w", courseID, l.ID, err)
			}
			ls = append(ls, lessonRow{CourseID: courseID, ID: l.ID, UnitID: u.ID, Title: l.Title, SEOTitle: l.SEOTitle, Summary: l.Summary, Position: len(ls), Access: l.Access, Status: l.Status, Script: l.Script, Minutes: l.Minutes, Key: keyOr(l.Key), OpenedAt: parseOpenedAt(l.OpenedAt, l.Status)})
		}
	}
	return us, ls, nil
}

// syncUnits 把一門課的單元與課整份換成給定的內容(ReplaceUnitsJSON 用,測試準備資料)。
func syncUnits(tx *gorm.DB, courseID string, units []unitSeed) error {
	us, ls, err := unitRows(courseID, units)
	if err != nil {
		return err
	}
	if err := tx.Delete(&lessonRow{}, "course_id = ?", courseID).Error; err != nil {
		return err
	}
	if err := tx.Delete(&unitRow{}, "course_id = ?", courseID).Error; err != nil {
		return err
	}
	if len(us) > 0 {
		if err := tx.Create(&us).Error; err != nil {
			return err
		}
	}
	if len(ls) > 0 {
		return tx.Create(&ls).Error
	}
	return nil
}

// upsertUnits 把種子的單元與課寫進資料庫(初始化時用):沒有的新增,已經有的更新,再刪掉種子沒有的。
func upsertUnits(tx *gorm.DB, courseID string, units []unitSeed) error {
	us, ls, err := unitRows(courseID, units)
	if err != nil {
		return err
	}
	key := []clause.Column{{Name: "course_id"}, {Name: "id"}}
	if len(us) > 0 {
		if err := tx.Clauses(clause.OnConflict{Columns: key, DoUpdates: clause.AssignmentColumns([]string{"title", "subtitle", "label", "hidden", "position"})}).Create(&us).Error; err != nil {
			return err
		}
	}
	if len(ls) > 0 {
		// 已經有、但還不是 open 的課,這次匯入若變成 open,就是它第一次開放(新增的課不填,見 opened.go)
		var notOpen []string
		if err := tx.Model(&lessonRow{}).Where("course_id = ? AND status <> ?", courseID, LessonOpen).Pluck("id", &notOpen).Error; err != nil {
			return err
		}
		if err := tx.Clauses(clause.OnConflict{Columns: key, DoUpdates: clause.AssignmentColumns([]string{"unit_id", "title", "seo_title", "summary", "position", "access", "status", "script", "minutes"})}).Create(&ls).Error; err != nil {
			return err
		}
		if len(notOpen) > 0 {
			if err := tx.Model(&lessonRow{}).Where("course_id = ? AND id IN ? AND status = ? AND opened_at IS NULL", courseID, notOpen, LessonOpen).Update("opened_at", now()).Error; err != nil {
				return err
			}
		}
	}
	unitIDs := make([]string, len(us))
	for i, u := range us {
		unitIDs[i] = u.ID
	}
	lessonIDs := make([]string, len(ls))
	for i, l := range ls {
		lessonIDs[i] = l.ID
	}
	if err := deleteOthers(tx, &lessonRow{}, courseID, lessonIDs); err != nil {
		return err
	}
	return deleteOthers(tx, &unitRow{}, courseID, unitIDs)
}

// deleteOthers 刪掉一門課在這張表(單元或課)裡 id 不在 keep 的列;keep 是空的就整門課的都刪
// (NOT IN 空清單在 SQL 裡不會成立,不能直接交給 NOT IN)。
func deleteOthers(tx *gorm.DB, model any, courseID string, keep []string) error {
	q := tx.Where("course_id = ?", courseID)
	if len(keep) > 0 {
		q = q.Where("id NOT IN ?", keep)
	}
	return q.Delete(model).Error
}

// CourseMap 是一門課的課程地圖:課程、單元與每一堂課(依順序)。
type CourseMap struct {
	ID     string `json:"id"`
	Title  string `json:"title"`
	Access Access `json:"access"`
	// 課程資訊:課程總覽頁顯示的簡介、說明段落、搜尋結果的標題與描述、插圖樣式(見 courseRow)
	Summary     string    `json:"summary,omitempty"`
	About       []string  `json:"about,omitempty"`
	SEOTitle    string    `json:"seoTitle,omitempty"`
	Description string    `json:"description,omitempty"`
	Art         string    `json:"art,omitempty"`
	IntroScript string    `json:"introScript,omitempty"`
	TopicID     string    `json:"topicId,omitempty"`
	Topic       string    `json:"topic,omitempty"`
	TopicSlogan string    `json:"topicSlogan,omitempty"`
	TopicPath   string    `json:"topicPath,omitempty"`
	Overview    *bool     `json:"overview,omitempty"`
	Units       []MapUnit `json:"units"`
	// hasDrafts:這門課有沒有草稿的課(不論看的人能不能看到),或所屬主題還沒發佈
	hasDrafts bool
}

type MapUnit struct {
	ID       string `json:"id"`
	Title    string `json:"title"`
	Subtitle string `json:"subtitle"`
	// Label 是單元的簡短名稱(階段名稱);Hidden 是先不公開的單元(前端不列,各課網址還打得開)
	Label   string      `json:"label,omitempty"`
	Hidden  bool        `json:"hidden,omitempty"`
	Lessons []MapLesson `json:"lessons"`
}

type MapLesson struct {
	ID    string `json:"id"`
	Title string `json:"title"`
	// SEOTitle 是單課頁搜尋結果的標題(見 lessonRow);沒有設定就沒有這個欄位
	SEOTitle string `json:"seoTitle,omitempty"`
	Summary  string `json:"summary"`
	// Access 是這一堂實際的存取方式(沒有例外時就是這門課的)
	Access Access `json:"access"`
	Status string `json:"status"`
	// Script 是課程頁要播的腳本;只有看得到這一課的人才有(草稿只給管理員)
	Script string `json:"script,omitempty"`
	// Minutes 是預估的學習時間(分鐘);還沒估的課沒有這個欄位
	Minutes int `json:"minutes,omitempty"`
	// Key 是這一課的唯一識別;追蹤紀錄記成 lesson:<key>
	Key string `json:"key,omitempty"`
	// OpenedAt 是第一次開放的時間(RFC3339);只有已開放(open)的課、而且有紀錄時才有
	OpenedAt string `json:"openedAt,omitempty"`
	// Page:這一課有專頁(腳本寫了 page),卡片封面連到專頁;由 MarkLessonPages 標
	Page bool `json:"page,omitempty"`
}

// CourseMapOf 回傳一門課的課程地圖;課程不存在時回 ErrCourseNotFound。
// drafts 為 false 時(不是管理員),草稿的課當成規劃中:狀態改成 planned、不給腳本路徑;
// 所屬主題還沒發佈的整門課當成不存在。
func (s *Store) CourseMapOf(ctx context.Context, id string, drafts bool) (CourseMap, error) {
	db := s.db.WithContext(ctx)
	var c courseRow
	if err := db.First(&c, "id = ?", id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return CourseMap{}, ErrCourseNotFound
		}
		return CourseMap{}, err
	}
	var units []unitRow
	if err := db.Where("course_id = ?", id).Order("position").Find(&units).Error; err != nil {
		return CourseMap{}, err
	}
	var lessons []lessonRow
	if err := db.Where("course_id = ?", id).Order("position").Find(&lessons).Error; err != nil {
		return CourseMap{}, err
	}
	m := CourseMap{ID: c.ID, Title: c.Title, Access: Access(c.Access), Summary: c.Summary, About: splitAbout(c.About), SEOTitle: c.SEOTitle, Description: c.Description, Art: c.Art, IntroScript: c.IntroScript, TopicID: c.TopicID, Units: make([]MapUnit, 0, len(units))}
	if !c.Overview {
		f := false
		m.Overview = &f
	}
	if c.TopicID != "" {
		var t topicRow
		if err := db.First(&t, "id = ?", c.TopicID).Error; err == nil {
			if t.Draft {
				if !drafts {
					return CourseMap{}, ErrCourseNotFound
				}
				m.hasDrafts = true // 回應依看的人不同
			}
			m.Topic, m.TopicSlogan, m.TopicPath = t.Name, t.Slogan, t.Path
		} else if !errors.Is(err, gorm.ErrRecordNotFound) {
			return CourseMap{}, err
		}
	}
	index := map[string]int{}
	for _, u := range units {
		index[u.ID] = len(m.Units)
		m.Units = append(m.Units, MapUnit{ID: u.ID, Title: u.Title, Subtitle: u.Subtitle, Label: u.Label, Hidden: u.Hidden, Lessons: []MapLesson{}})
	}
	for _, l := range lessons {
		i, ok := index[l.UnitID]
		if !ok {
			continue
		}
		access := Access(l.Access)
		if access == "" {
			access = m.Access
		}
		status, script := l.Status, l.Script
		if status == LessonDraft {
			m.hasDrafts = true
		}
		if status == LessonDraft && !drafts {
			status, script = LessonPlanned, ""
		}
		ml := MapLesson{ID: l.ID, Title: l.Title, SEOTitle: l.SEOTitle, Summary: l.Summary, Access: access, Status: status, Script: script, Minutes: l.Minutes, Key: l.Key}
		if status == LessonOpen && l.OpenedAt != nil {
			ml.OpenedAt = l.OpenedAt.UTC().Format(time.RFC3339)
		}
		m.Units[i].Lessons = append(m.Units[i].Lessons, ml)
	}
	return m, nil
}

// HasDrafts 回報這門課有沒有草稿的課,不論看的人能不能看到(有的話,回應會依看的人不同,不能共用快取)。
func (m CourseMap) HasDrafts() bool { return m.hasDrafts }

// ReplaceUnitsJSON 把一門課的單元與課換成給定的 JSON(格式同固定測試資料 fixture.Courses 的 units);給測試準備資料用,測試不該依賴種子目前的內容。
func (s *Store) ReplaceUnitsJSON(courseID, units string) error {
	var us []unitSeed
	if err := json.Unmarshal([]byte(units), &us); err != nil {
		return err
	}
	return s.db.Transaction(func(tx *gorm.DB) error { return syncUnits(tx, courseID, us) })
}

// OpenLessonKeys 回傳已開放(status 為 open)、且單元沒有先不公開(hidden)的課,key 是「課程 id/課號」(例如 launch/0.1);
// sitemap 依它決定哪些課頁要收錄。
func (s *Store) OpenLessonKeys(ctx context.Context) (map[string]bool, error) {
	var rows []lessonRow
	if err := s.db.WithContext(ctx).Select("course_id", "id", "unit_id").Where("status = ? AND script <> ''", LessonOpen).Find(&rows).Error; err != nil {
		return nil, err
	}
	var units []unitRow
	if err := s.db.WithContext(ctx).Select("course_id", "id").Where("hidden = ?", true).Find(&units).Error; err != nil {
		return nil, err
	}
	hidden := make(map[string]bool, len(units))
	for _, u := range units {
		hidden[u.CourseID+"/"+u.ID] = true
	}
	drafts, err := s.DraftTopics(ctx)
	if err != nil {
		return nil, err
	}
	open := make(map[string]bool, len(rows))
	for _, r := range rows {
		if !hidden[r.CourseID+"/"+r.UnitID] && !drafts.Courses[r.CourseID] {
			open[r.CourseID+"/"+r.ID] = true
		}
	}
	return open, nil
}

// keyOr 沿用匯入資料帶的課 key;沒有的(舊格式)產生一個
func keyOr(k string) string {
	if k == "" {
		return newLessonKey()
	}
	return k
}
