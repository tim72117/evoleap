package store

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// 管理員改課程資料(evoleap CLI 經 /api/admin/courses/*、/api/admin/scripts/*)。
// 課程結構與腳本都以資料庫為準,空資料庫手動初始化(見 catalog.go)。新增、刪除、排序見 structure.go。
// 每次修改都記一筆 course_changes:誰、什麼時候、改了什麼。

// courseChangeRow 是一筆課程資料的修改紀錄。
type courseChangeRow struct {
	ID        uint      `gorm:"primaryKey"`
	At        time.Time `gorm:"not null;index"`
	UserEmail string    `gorm:"size:320;not null"`
	// Action 例如 lesson.update、script.put
	Action string `gorm:"size:32;not null"`
	// Target 例如 tools 0.1、l0/0.0-tools.json
	Target string `gorm:"size:200;not null"`
	// Detail 是改了什麼(JSON)
	Detail string `gorm:"type:text;not null"`
}

func (courseChangeRow) TableName() string { return "course_changes" }

// CourseChange 是給 API 回傳的修改紀錄。
type CourseChange struct {
	At     time.Time       `json:"at"`
	User   string          `json:"user"`
	Action string          `json:"action"`
	Target string          `json:"target"`
	Detail json.RawMessage `json:"detail"`
}

// ErrInvalidCourseData 是修改內容不合規則(狀態、存取方式、時間、腳本格式…)時回傳的錯誤,訊息寫明原因。
var ErrInvalidCourseData = errors.New("課程資料不合規則")

func invalid(format string, args ...any) error {
	return fmt.Errorf("%w:%s", ErrInvalidCourseData, fmt.Sprintf(format, args...))
}

func (s *Store) recordChange(tx *gorm.DB, user, action, target string, detail any) error {
	b, err := json.Marshal(detail)
	if err != nil {
		return err
	}
	return tx.Create(&courseChangeRow{At: now(), UserEmail: user, Action: action, Target: target, Detail: string(b)}).Error
}

// CourseChanges 回傳最近的修改紀錄(新的在前)。
func (s *Store) CourseChanges(ctx context.Context, limit int) ([]CourseChange, error) {
	var rows []courseChangeRow
	if err := s.db.WithContext(ctx).Order("id DESC").Limit(limit).Find(&rows).Error; err != nil {
		return nil, err
	}
	out := make([]CourseChange, len(rows))
	for i, r := range rows {
		out[i] = CourseChange{At: r.At, User: r.UserEmail, Action: r.Action, Target: r.Target, Detail: json.RawMessage(r.Detail)}
	}
	return out, nil
}

// CourseSummary 是課程清單的一列:存取方式與各狀態的課數。
type CourseSummary struct {
	ID      string `json:"id"`
	Title   string `json:"title"`
	Access  string `json:"access"`
	Open    int    `json:"open"`
	Draft   int    `json:"draft"`
	Planned int    `json:"planned"`
}

// AdminCourses 回傳所有課程與各狀態的課數(依建立順序)。
func (s *Store) AdminCourses(ctx context.Context) ([]CourseSummary, error) {
	var out []CourseSummary
	err := s.db.WithContext(ctx).Raw(`SELECT c.id, c.title, c.access,
		COUNT(CASE WHEN l.status = 'open' THEN 1 END) AS open,
		COUNT(CASE WHEN l.status = 'draft' THEN 1 END) AS draft,
		COUNT(CASE WHEN l.status = 'planned' THEN 1 END) AS planned
		FROM courses c LEFT JOIN lessons l ON l.course_id = c.id
		GROUP BY c.id, c.title, c.access, c.created_at ORDER BY c.created_at, c.id`).Scan(&out).Error
	return out, err
}

// CoursePatch 是一門課要改的欄位;nil 代表不改。
type CoursePatch struct {
	Access *string `json:"access,omitempty"`
	Title  *string `json:"title,omitempty"`
	// 課程資訊(見 courseRow):簡介、說明段落、搜尋結果的標題與描述、插圖樣式;給空字串(About 給空陣列)代表清掉
	Summary     *string   `json:"summary,omitempty"`
	About       *[]string `json:"about,omitempty"`
	SEOTitle    *string   `json:"seoTitle,omitempty"`
	Description *string   `json:"description,omitempty"`
	Art         *string   `json:"art,omitempty"`
	IntroScript *string   `json:"introScript,omitempty"`
	// 所屬主題(topics 表的 id,見 courseRow;給空字串清掉,該課就不列在全部課程)與有沒有課程總覽頁
	TopicID  *string `json:"topicId,omitempty"`
	Overview *bool   `json:"overview,omitempty"`
}

// UpdateCourse 改一門課自己的存取方式或課名並記一筆修改紀錄(course.update);課程不存在時回 ErrCourseNotFound。
// 沒有自己寫 access 的課照這門課的(見 effectiveAccess),所以改了課程的 access,那些課也跟著變。
func (s *Store) UpdateCourse(ctx context.Context, user, courseID string, p CoursePatch) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var c courseRow
		err := tx.First(&c, "id = ?", courseID).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return ErrCourseNotFound
		}
		if err != nil {
			return err
		}
		if p.Access != nil {
			c.Access = strings.TrimSpace(*p.Access)
		}
		if p.Title != nil {
			c.Title = strings.TrimSpace(*p.Title)
		}
		about := splitAbout(c.About)
		if p.Summary != nil {
			c.Summary = strings.TrimSpace(*p.Summary)
		}
		if p.About != nil {
			about = make([]string, len(*p.About))
			for i, para := range *p.About {
				about[i] = strings.TrimSpace(para)
			}
		}
		if p.SEOTitle != nil {
			c.SEOTitle = strings.TrimSpace(*p.SEOTitle)
		}
		if p.Description != nil {
			c.Description = strings.TrimSpace(*p.Description)
		}
		if p.Art != nil {
			c.Art = strings.TrimSpace(*p.Art)
		}
		oldIntro := c.IntroScript
		if p.IntroScript != nil {
			c.IntroScript = strings.TrimSpace(*p.IntroScript)
		}
		if p.TopicID != nil {
			c.TopicID = strings.TrimSpace(*p.TopicID)
		}
		if p.Overview != nil {
			c.Overview = *p.Overview
		}
		if err := validateCourseTopicID(tx, c.TopicID); err != nil {
			return err
		}
		if err := validateCourseInfo(c.Art, c.Summary, c.Description, c.SEOTitle, c.IntroScript, about); err != nil {
			return err
		}
		c.About = joinAbout(about)
		// 換掉或拿掉簡介影片:舊檔(含旁白、音軌清單)移回研發基地,免得卡在這門課上誰都讀不到
		if oldIntro != "" && oldIntro != c.IntroScript {
			if err := moveFilesToStudio(tx, "course_id = ? AND lesson_id = '' AND path IN ?", courseID, introFiles(oldIntro)); err != nil {
				return err
			}
		}
		if p.IntroScript != nil && c.IntroScript != "" {
			for _, path := range introFiles(c.IntroScript) {
				if err := attachIntroScript(tx, courseID, path); err != nil {
					return err
				}
			}
		}
		switch Access(c.Access) {
		case AccessFree, AccessLoginFree:
		default:
			return invalid("不認得的 access %q(課程要是 free 或 login-free)", c.Access)
		}
		if c.Title == "" {
			return invalid("title 不能是空的")
		}
		if err := tx.Model(&courseRow{}).Where("id = ?", courseID).
			Select("access", "title", "summary", "about", "seo_title", "description", "art", "intro_script", "topic_id", "overview", "updated_at").
			Updates(&courseRow{Access: c.Access, Title: c.Title, Summary: c.Summary, About: c.About, SEOTitle: c.SEOTitle, Description: c.Description, Art: c.Art, IntroScript: c.IntroScript, TopicID: c.TopicID, Overview: c.Overview, UpdatedAt: now()}).Error; err != nil {
			return err
		}
		if err := syncI18nSources(tx); err != nil {
			return err
		}
		return s.recordChange(tx, user, "course.update", courseID, p)
	})
}

// introFiles 是一支簡介影片用到的檔:主腳本與同名的旁白、音軌清單。
func introFiles(script string) []string {
	base := strings.TrimSuffix(script, ".json")
	return []string{script, base + ".voice.json", base + ".mix.json"}
}

// introOwner 回傳把 path 當簡介影片檔(主腳本、旁白或音軌清單)的課程 id;沒有回空字串。
func introOwner(tx *gorm.DB, path string) (string, error) {
	var courses []courseRow
	if err := tx.Select("id", "intro_script").Where("intro_script <> ''").Find(&courses).Error; err != nil {
		return "", err
	}
	for _, c := range courses {
		if slices.Contains(introFiles(c.IntroScript), path) {
			return c.ID, nil
		}
	}
	return "", nil
}

// attachIntroScript 把研發基地的腳本改掛成這門課的簡介影片(課號是空的);已經掛在別的課底下回錯誤,資料庫沒有這個檔就不處理。
func attachIntroScript(tx *gorm.DB, courseID, path string) error {
	var f lessonFileRow
	err := tx.First(&f, "path = ?", path).Error
	if err == nil {
		if f.CourseID != courseID || f.LessonID != "" {
			return invalid("%s 已經屬於課程 %s 的 %s,一個檔只能屬於一處", path, f.CourseID, f.LessonID)
		}
		return nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return err
	}
	var studio studioFileRow
	if err := tx.First(&studio, "path = ?", path).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil
		}
		return err
	}
	if err := tx.Create(&lessonFileRow{Path: path, CourseID: courseID, Content: studio.Content, ScriptID: studio.ScriptID}).Error; err != nil {
		return err
	}
	return tx.Where("path = ?", path).Delete(&studioFileRow{}).Error
}

// LessonPatch 是要改的欄位;nil 代表不改。Access 給空字串代表照這門課的。
type LessonPatch struct {
	Status  *string `json:"status,omitempty"`
	Access  *string `json:"access,omitempty"`
	Minutes *int    `json:"minutes,omitempty"`
	Title   *string `json:"title,omitempty"`
	Summary *string `json:"summary,omitempty"`
	Script  *string `json:"script,omitempty"`
	// Unit 把這一課搬到同一門課的另一個單元;位置排在新單元裡課號比它大的第一課前面(沒有就排最後)
	Unit *string `json:"unit,omitempty"`
}

// lessonIDLess 依課號的數字比大小("2.9" < "2.10"),不是數字的退回字串比較
func lessonIDLess(a, b string) bool {
	pa, pb := strings.Split(a, "."), strings.Split(b, ".")
	for i := 0; i < len(pa) && i < len(pb); i++ {
		x, ex := strconv.Atoi(pa[i])
		y, ey := strconv.Atoi(pb[i])
		if ex != nil || ey != nil {
			if pa[i] != pb[i] {
				return pa[i] < pb[i]
			}
			continue
		}
		if x != y {
			return x < y
		}
	}
	return len(pa) < len(pb)
}

// moveLessonUnit 把一課換到另一個單元並排進去(後面的課位置順延一格)
func moveLessonUnit(tx *gorm.DB, l *lessonRow, unit string) error {
	var u unitRow
	if err := tx.First(&u, "course_id = ? AND id = ?", l.CourseID, unit).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return invalid("找不到單元 %s", unit)
		}
		return err
	}
	var peers []lessonRow
	if err := tx.Order("position").Find(&peers, "course_id = ? AND unit_id = ? AND id <> ?", l.CourseID, unit, l.ID).Error; err != nil {
		return err
	}
	var at int
	if n := len(peers); n > 0 {
		at = peers[n-1].Position + 1
	} else {
		var last lessonRow
		if err := tx.Order("position desc").First(&last, "course_id = ?", l.CourseID).Error; err == nil {
			at = last.Position + 1
		}
	}
	// 課號比它大的課裡最小的那一課前面(手動排過順序時,位置順序和課號順序可能不同)
	var next *lessonRow
	for i := range peers {
		if lessonIDLess(l.ID, peers[i].ID) && (next == nil || lessonIDLess(peers[i].ID, next.ID)) {
			next = &peers[i]
		}
	}
	if next != nil {
		at = next.Position
	}
	if err := tx.Model(&lessonRow{}).Where("course_id = ? AND position >= ? AND id <> ?", l.CourseID, at, l.ID).
		UpdateColumn("position", gorm.Expr("position + 1")).Error; err != nil {
		return err
	}
	l.UnitID, l.Position = unit, at
	return nil
}

// UpdateLesson 改一課的欄位並記一筆修改紀錄;改完的課照 lessons.go 的規則檢查(狀態、存取方式、規劃中的課不能有腳本)。
func (s *Store) UpdateLesson(ctx context.Context, user, courseID, lessonID string, p LessonPatch) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var l lessonRow
		err := tx.First(&l, "course_id = ? AND id = ?", courseID, lessonID).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return ErrNotFound
		}
		if err != nil {
			return err
		}
		set := func(dst *string, v *string) {
			if v != nil {
				*dst = strings.TrimSpace(*v)
			}
		}
		set(&l.Status, p.Status)
		set(&l.Access, p.Access)
		set(&l.Title, p.Title)
		set(&l.Summary, p.Summary)
		set(&l.Script, p.Script)
		if p.Minutes != nil {
			l.Minutes = *p.Minutes
		}
		if p.Unit != nil && strings.TrimSpace(*p.Unit) == "" {
			return invalid("unit 不能是空的")
		}
		if p.Unit != nil && strings.TrimSpace(*p.Unit) != l.UnitID {
			if err := moveLessonUnit(tx, &l, strings.TrimSpace(*p.Unit)); err != nil {
				return err
			}
		}
		if err := validateLesson(l.Status, l.Access, l.Script != ""); err != nil {
			return invalid("%s", err)
		}
		// 腳本要已經上傳、而且屬於某一課(evoleap script push -course -lesson),否則課程頁會載不到;可以和別一課共用同一份(例如軟體課 3.3 直接用 launch 1.1 的),
		// 這時照擁有它的那一課的狀態與權限把關
		if p.Script != nil && l.Script != "" {
			var f lessonFileRow
			err := tx.First(&f, "path = ?", l.Script).Error
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return invalid("找不到腳本 %s,請先用 evoleap script push 上傳", l.Script)
			}
			if err != nil {
				return err
			}
			if f.LessonID == "" {
				return invalid("%s 不屬於任何一課(是課程簡介影片或研發基地的檔)", l.Script)
			}
		}
		if l.Minutes < 0 {
			return invalid("minutes 不能是負的")
		}
		if l.Title == "" {
			return invalid("title 不能是空的")
		}
		// 第一次變成 open 就記下開放時間;已經有的不改(改回草稿再開也一樣)
		if l.Status == LessonOpen && l.OpenedAt == nil {
			t := now()
			l.OpenedAt = &t
		}
		if err := tx.Model(&lessonRow{}).Where("course_id = ? AND id = ?", courseID, lessonID).
			Select("status", "access", "minutes", "title", "summary", "script", "opened_at", "unit_id", "position").Updates(&l).Error; err != nil {
			return err
		}
		if err := syncI18nSources(tx); err != nil {
			return err
		}
		return s.recordChange(tx, user, "lesson.update", courseID+" "+lessonID, p)
	})
}

// PutScript 寫入一個腳本檔(新增或取代內容)並記一筆修改紀錄。
// 給 courseID、lessonID 時掛在那一課底下(那一課要存在;同一個檔不能屬於別的課);
// 沒給時:已經是某一課的檔就只換內容,否則當成研發基地的檔。內容必須是 JSON。
func (s *Store) PutScript(ctx context.Context, user, path, courseID, lessonID string, content []byte) error {
	if err := validateScript(path, content); err != nil {
		return err
	}
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		return s.putScript(tx, user, "script.put", path, courseID, lessonID, content)
	})
}

// scriptRef 是 lesson_files 或 studio_files 裡的一份腳本檔(同一個路徑可以兩邊各有一份,用 script_id 區分)。
type scriptRef struct {
	Source   string
	Path     string
	ScriptID string
	CourseID string
	LessonID string
}

func (r scriptRef) describe() string {
	if r.Source == ScriptSourceStudio {
		return fmt.Sprintf("研發基地的(scriptId %s)", r.ScriptID)
	}
	return fmt.Sprintf("課程 %s 的 %s(scriptId %s)", r.CourseID, lessonLabel(r.LessonID), r.ScriptID)
}

func scriptRefs(tx *gorm.DB, col, val string) ([]scriptRef, error) {
	var lf []lessonFileRow
	if err := tx.Where(col+" = ?", val).Find(&lf).Error; err != nil {
		return nil, err
	}
	var sf []studioFileRow
	if err := tx.Where(col+" = ?", val).Find(&sf).Error; err != nil {
		return nil, err
	}
	var out []scriptRef
	for _, r := range lf {
		out = append(out, scriptRef{ScriptSourceLesson, r.Path, r.ScriptID, r.CourseID, r.LessonID})
	}
	for _, r := range sf {
		out = append(out, scriptRef{Source: ScriptSourceStudio, Path: r.Path, ScriptID: r.ScriptID})
	}
	return out, nil
}

// DeleteScript 依路徑刪除一個已發布的腳本檔:同一路徑課程與研發基地各有一份時拒絕並列出兩份的 script id(改用 DeleteScriptByID);
// 只有一份就刪那一份。規則同 DeleteScriptByID。
func (s *Store) DeleteScript(ctx context.Context, user, path string, force bool) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		refs, err := scriptRefs(tx, "path", path)
		if err != nil {
			return err
		}
		switch len(refs) {
		case 0:
			return ErrLessonFileNotFound
		case 1:
			return s.deleteScriptRef(tx, user, refs[0], force)
		}
		return invalid("%s 同時有兩份:%s、%s;請用 script id 指定要刪哪一份", path, refs[0].describe(), refs[1].describe())
	})
}

// DeleteScriptByID 依 script id 精確刪除那一份腳本檔並記一筆修改紀錄;草稿另外用 DropScriptDraft。
// 還有課的 script 指到它的路徑、或課程簡介影片在用時拒絕;刪的是課程擁有的 .voice.json/.mix.json、
// 而它的主腳本還是那一課的 script 時也拒絕,除非 force。
func (s *Store) DeleteScriptByID(ctx context.Context, user, id string, force bool) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		refs, err := scriptRefs(tx, "script_id", id)
		if err != nil {
			return err
		}
		if len(refs) == 0 {
			return ErrLessonFileNotFound
		}
		return s.deleteScriptRef(tx, user, refs[0], force)
	})
}

func (s *Store) deleteScriptRef(tx *gorm.DB, user string, ref scriptRef, force bool) error {
	var used int64
	if err := tx.Model(&lessonRow{}).Where("script = ?", ref.Path).Count(&used).Error; err != nil {
		return err
	}
	intro, err := introOwner(tx, ref.Path)
	if err != nil {
		return err
	}
	if used > 0 || intro != "" {
		return invalid("%s 還有課或課程簡介影片在用,先改掉指向再刪", ref.Path)
	}
	if ref.Source == ScriptSourceLesson && !force {
		for ext, name := range map[string]string{".voice.json": "旁白清單", ".mix.json": "音軌清單"} {
			if !strings.HasSuffix(ref.Path, ext) {
				continue
			}
			base := strings.TrimSuffix(ref.Path, ext) + ".json"
			var users []lessonRow
			if err := tx.Where("script = ?", base).Limit(1).Find(&users).Error; err != nil {
				return err
			}
			if len(users) > 0 {
				return invalid("%s 的主腳本 %s 還被課程 %s 的 %s 在用,刪了這份%s播放會缺檔;確定要刪請加 force", ref.Path, base, users[0].CourseID, lessonLabel(users[0].ID), name)
			}
		}
	}
	var m any = &studioFileRow{}
	if ref.Source == ScriptSourceLesson {
		m = &lessonFileRow{}
	}
	if err := tx.Where("script_id = ?", ref.ScriptID).Delete(m).Error; err != nil {
		return err
	}
	return s.recordChange(tx, user, "script.delete", ref.Path, map[string]any{"source": ref.Source, "scriptId": ref.ScriptID})
}

func lessonLabel(id string) string {
	if id == "" {
		return "(課程底下)"
	}
	return id
}

// validateScript 檢查腳本的路徑與內容(直接寫入與草稿共用)。
func validateScript(path string, content []byte) error {
	if !strings.HasSuffix(path, ".json") || strings.Contains(path, "..") || strings.HasPrefix(path, "/") {
		return invalid("path 要是腳本的相對路徑,以 .json 結尾")
	}
	if !json.Valid(content) {
		return invalid("內容不是有效的 JSON")
	}
	return nil
}

// checkScriptTarget 檢查腳本能不能掛到這一課:那一課要存在,而且這個檔不屬於別的課。
func checkScriptTarget(tx *gorm.DB, path, courseID, lessonID string) error {
	var l lessonRow
	if err := tx.First(&l, "course_id = ? AND id = ?", courseID, lessonID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return invalid("找不到課程 %s 的 %s", courseID, lessonID)
		}
		return err
	}
	if err := validateLesson(l.Status, l.Access, true); err != nil {
		return invalid("課程 %s 的 %s:%s", courseID, lessonID, err)
	}
	var owned []lessonFileRow
	if err := tx.Where("path = ?", path).Find(&owned).Error; err != nil {
		return err
	}
	if len(owned) > 0 && (owned[0].CourseID != courseID || owned[0].LessonID != lessonID) {
		return invalid("%s 已經屬於課程 %s 的 %s,一個檔只能屬於一課", path, owned[0].CourseID, owned[0].LessonID)
	}
	return nil
}

// studioScriptID 回傳研發基地裡這個路徑現有那份的 script id;沒有回空字串(新建時再發)。
func studioScriptID(tx *gorm.DB, path string) (string, error) {
	var ids []string
	if err := tx.Model(&studioFileRow{}).Where("path = ?", path).Limit(1).Pluck("script_id", &ids).Error; err != nil {
		return "", err
	}
	if len(ids) == 0 {
		return "", nil
	}
	return ids[0], nil
}

// putScript 在呼叫端的交易裡寫入已發布版本並記一筆修改紀錄(action:script.put 或 script.publish)。
func (s *Store) putScript(tx *gorm.DB, user, action, path, courseID, lessonID string, content []byte) error {
	var owned lessonFileRow
	err := tx.First(&owned, "path = ?", path).Error
	exists := err == nil
	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		return err
	}
	switch {
	case courseID != "" || lessonID != "":
		if err := checkScriptTarget(tx, path, courseID, lessonID); err != nil {
			return err
		}
		row := lessonFileRow{Path: path, CourseID: courseID, LessonID: lessonID, Content: string(content)}
		if exists {
			row.ScriptID = owned.ScriptID
		} else if row.ScriptID, err = studioScriptID(tx, path); err != nil {
			return err
		}
		if err := tx.Clauses(clause.OnConflict{Columns: []clause.Column{{Name: "path"}}, DoUpdates: clause.AssignmentColumns([]string{"content"})}).Create(&row).Error; err != nil {
			return err
		}
		// 從研發基地搬到某一課底下的檔,研發基地那份就不要了
		if err := tx.Where("path = ?", path).Delete(&studioFileRow{}).Error; err != nil {
			return err
		}
	case exists:
		if err := tx.Model(&lessonFileRow{}).Where("path = ?", path).Update("content", string(content)).Error; err != nil {
			return err
		}
	default:
		// 簡介影片的檔(例如課程設好之後才傳的旁白清單)直接掛到那門課
		owner, err := introOwner(tx, path)
		if err != nil {
			return err
		}
		if owner != "" {
			sid, err := studioScriptID(tx, path)
			if err != nil {
				return err
			}
			if err := tx.Create(&lessonFileRow{Path: path, CourseID: owner, Content: string(content), ScriptID: sid}).Error; err != nil {
				return err
			}
			if err := tx.Where("path = ?", path).Delete(&studioFileRow{}).Error; err != nil {
				return err
			}
			break
		}
		row := studioFileRow{Path: path, Content: string(content)}
		if err := tx.Clauses(clause.OnConflict{Columns: []clause.Column{{Name: "path"}}, DoUpdates: clause.AssignmentColumns([]string{"content"})}).Create(&row).Error; err != nil {
			return err
		}
	}
	return s.recordChange(tx, user, action, path, map[string]any{"course": courseID, "lesson": lessonID, "bytes": len(content)})
}
