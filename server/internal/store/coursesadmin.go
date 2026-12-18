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
	return s.recordChangeAt(tx, now(), user, action, target, detail)
}

// recordChangeAt 同 recordChange,時間由呼叫的人給(要和同一次改動寫的其他紀錄一致時)。
func (s *Store) recordChangeAt(tx *gorm.DB, at time.Time, user, action, target string, detail any) error {
	b, err := json.Marshal(detail)
	if err != nil {
		return err
	}
	return tx.Create(&courseChangeRow{At: at, UserEmail: user, Action: action, Target: target, Detail: string(b)}).Error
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
		// 換掉或拿掉簡介影片:舊檔(含旁白、音軌清單)解除歸屬(變成未歸屬腳本),免得卡在這門課上誰都讀不到
		if oldIntro != "" && oldIntro != c.IntroScript {
			if err := unownFiles(tx, fileFilter{CourseID: courseID, Lesson: new(string), Paths: introFiles(oldIntro)}); err != nil {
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

// attachIntroScript 把未歸屬的腳本改掛成這門課的簡介影片(課號是空的);已經掛在別的課底下回錯誤,資料庫沒有這個檔就不處理。
func attachIntroScript(tx *gorm.DB, courseID, path string) error {
	got, err := sb.getFiles(tx, fileFilter{Path: path})
	if err != nil || len(got) == 0 {
		return err
	}
	f := got[0]
	if f.CourseID == "" {
		return sb.setFileOwner(tx, path, courseID, "")
	}
	if f.CourseID != courseID || f.LessonID != "" {
		return invalid("%s 已經屬於課程 %s 的 %s,一個檔只能屬於一處", path, f.CourseID, f.LessonID)
	}
	return nil
}

// LessonPatch 是要改的欄位;nil 代表不改。Access 給空字串代表照這門課的。
type LessonPatch struct {
	Status  *string `json:"status,omitempty"`
	Access  *string `json:"access,omitempty"`
	Minutes *int    `json:"minutes,omitempty"`
	Title   *string `json:"title,omitempty"`
	// SEOTitle 給空字串代表拿掉
	SEOTitle *string `json:"seoTitle,omitempty"`
	Summary  *string `json:"summary,omitempty"`
	Script   *string `json:"script,omitempty"`
	// Unit 把這一課搬到同一門課的另一個單元;位置排在新單元裡課號比它大的第一課前面(沒有就排最後)
	Unit *string `json:"unit,omitempty"`
	// OpenedAt 重設「開放時間」("now" 或 RFC3339);首頁近 7 天開放的排序用它。只有 open 的課可以設
	OpenedAt *string `json:"openedAt,omitempty"`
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
		set(&l.SEOTitle, p.SEOTitle)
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
		// 這時照擁有它的那一課的狀態與權限把關。還沒發布、只有草稿的腳本,課不是 open(草稿或規劃中)時可以先掛上,課程頁用 ?draft=1 預覽;
		// 課要開放(open)時腳本一定要已經發布
		if (p.Script != nil || (p.Status != nil && l.Status == LessonOpen)) && l.Script != "" {
			owned, err := sb.getFiles(tx, fileFilter{Owned: true, Path: l.Script})
			if err != nil {
				return err
			}
			if len(owned) == 0 {
				drafts, err := sb.getDrafts(tx, []string{l.Script})
				if err != nil {
					return err
				}
				switch {
				case len(drafts) > 0 && l.Status == LessonOpen:
					return invalid("腳本 %s 還只有草稿,課要開放前請先發布腳本(evoleap script publish)", l.Script)
				case len(drafts) == 0 && p.Script != nil:
					return invalid("找不到腳本 %s,請先用 evoleap script push 或 draft-push 上傳", l.Script)
				}
				// 只是把課改成 open、腳本欄位沒動,而且找不到檔:維持原本行為,不擋
			} else if p.Script != nil && owned[0].LessonID == "" {
				return invalid("%s 不屬於任何一課(是課程簡介影片的檔)", l.Script)
			}
		}
		if l.Minutes < 0 {
			return invalid("minutes 不能是負的")
		}
		if l.Title == "" {
			return invalid("title 不能是空的")
		}
		if p.SEOTitle != nil {
			if err := validateLessonSEOTitle(l.SEOTitle); err != nil {
				return err
			}
		}
		if p.OpenedAt != nil {
			if l.Status != LessonOpen {
				return invalid("只有開放(open)的課可以設開放時間")
			}
			t := now()
			if v := strings.TrimSpace(*p.OpenedAt); v != "now" {
				parsed, err := time.Parse(time.RFC3339, v)
				if err != nil {
					return invalid("openedAt 要是 now 或 RFC3339 時間(例如 2026-12-18T12:00:00Z)")
				}
				t = parsed.UTC()
			}
			l.OpenedAt = &t
		}
		// 第一次變成 open 就記下開放時間;已經有的不改(改回草稿再開也一樣)
		if l.Status == LessonOpen && l.OpenedAt == nil {
			t := now()
			l.OpenedAt = &t
		}
		if err := tx.Model(&lessonRow{}).Where("course_id = ? AND id = ?", courseID, lessonID).
			Select("status", "access", "minutes", "title", "seo_title", "summary", "script", "opened_at", "unit_id", "position").Updates(&l).Error; err != nil {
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
// 沒給時:已經是某一課的檔就只換內容,否則當成未歸屬的腳本。內容必須是 JSON。
func (s *Store) PutScript(ctx context.Context, user, path, courseID, lessonID string, content []byte) error {
	if err := validateScript(path, content); err != nil {
		return err
	}
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		return s.putScript(tx, user, "script.put", path, courseID, lessonID, content)
	})
}

// scriptRef 是一份腳本檔的身分(路徑、script id 與歸屬)。
type scriptRef struct {
	Path     string
	ScriptID string
	CourseID string
	LessonID string
}

func scriptRefs(tx *gorm.DB, col, val string) ([]scriptRef, error) {
	f := fileFilter{Path: val}
	if col == "script_id" {
		f = fileFilter{ScriptID: val}
	}
	files, err := sb.getFiles(tx, f)
	if err != nil {
		return nil, err
	}
	var out []scriptRef
	for _, r := range files {
		out = append(out, scriptRef{Path: r.Path, ScriptID: r.ScriptID, CourseID: r.CourseID, LessonID: r.LessonID})
	}
	return out, nil
}

// DeleteScript 依路徑刪除一個已發布的腳本檔;規則同 DeleteScriptByID。
func (s *Store) DeleteScript(ctx context.Context, user, path string, force bool) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		refs, err := scriptRefs(tx, "path", path)
		if err != nil {
			return err
		}
		if len(refs) == 0 {
			return ErrScriptFileNotFound
		}
		return s.deleteScriptRef(tx, user, refs[0], force)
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
			return ErrScriptFileNotFound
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
	if ref.CourseID != "" && !force {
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
	if _, err := sb.deleteFiles(tx, fileFilter{ScriptID: ref.ScriptID}); err != nil {
		return err
	}
	return s.recordChange(tx, user, "script.delete", ref.Path, map[string]any{"scriptId": ref.ScriptID})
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
// 課號是空的(課程層級的簡介影片)時,檔要已經是這門課的簡介影片(已掛在這門課底下,或是課程目前指定的簡介影片及它的旁白、音軌)。
func checkScriptTarget(tx *gorm.DB, path, courseID, lessonID string) error {
	if lessonID == "" {
		owned, err := sb.getFiles(tx, fileFilter{Owned: true, Path: path})
		if err != nil {
			return err
		}
		if len(owned) > 0 {
			if owned[0].CourseID == courseID && owned[0].LessonID == "" {
				return nil
			}
			return invalid("%s 已經屬於課程 %s 的 %s,一個檔只能屬於一課", path, owned[0].CourseID, lessonLabel(owned[0].LessonID))
		}
		if intro, err := introOwner(tx, path); err != nil {
			return err
		} else if intro == courseID {
			return nil
		}
		return invalid("找不到課程 %s 的簡介影片 %s(課號是空的只能用在課程的簡介影片)", courseID, path)
	}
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
	owned, err := sb.getFiles(tx, fileFilter{Owned: true, Path: path})
	if err != nil {
		return err
	}
	if len(owned) > 0 && (owned[0].CourseID != courseID || owned[0].LessonID != lessonID) {
		return invalid("%s 已經屬於課程 %s 的 %s,一個檔只能屬於一課", path, owned[0].CourseID, owned[0].LessonID)
	}
	return nil
}

// checkCompanionOwner 旁白、音軌檔的歸屬就是主腳本的歸屬:帶了課程、課號時要和主腳本(已發布的)現在的歸屬一致,否則回錯誤;
// 主腳本還沒有已發布版本(只有草稿)或沒帶歸屬時不檢查。
func checkCompanionOwner(tx *gorm.DB, path, courseID, lessonID string) error {
	main, kind := splitCompanion(path)
	if kind == "" || (courseID == "" && lessonID == "") {
		return nil
	}
	mf, err := sb.getFiles(tx, fileFilter{Path: main})
	if err != nil || len(mf) == 0 {
		return err
	}
	if mf[0].CourseID != courseID || mf[0].LessonID != lessonID {
		if mf[0].CourseID == "" {
			return invalid("%s 的主腳本 %s 是未歸屬的,旁白、音軌的歸屬跟著主腳本,不能單獨指定課程 %s 的 %s", path, main, courseID, lessonLabel(lessonID))
		}
		return invalid("%s 的主腳本 %s 屬於課程 %s 的 %s,旁白、音軌的歸屬跟著主腳本,不能指定課程 %s 的 %s", path, main, mf[0].CourseID, lessonLabel(mf[0].LessonID), courseID, lessonLabel(lessonID))
	}
	return nil
}

// putScript 在呼叫端的交易裡寫入已發布版本並記一筆修改紀錄(action:script.put 或 script.publish)。
// 旁白、音軌檔(.voice.json、.mix.json)只換自己的內容,歸屬永遠跟著主腳本:不會因為它改掛整支腳本,帶的課和主腳本不一致時回錯誤。
func (s *Store) putScript(tx *gorm.DB, user, action, path, courseID, lessonID string, content []byte) error {
	cur, err := sb.getFiles(tx, fileFilter{Path: path})
	if err != nil {
		return err
	}
	exists := len(cur) > 0
	_, companion := splitCompanion(path)
	isCompanion := companion != ""
	switch {
	case courseID != "" || lessonID != "":
		if err := checkCompanionOwner(tx, path, courseID, lessonID); err != nil {
			return err
		}
		if err := checkScriptTarget(tx, path, courseID, lessonID); err != nil {
			return err
		}
		row := fileRow{Path: path, CourseID: courseID, LessonID: lessonID, Content: string(content)}
		if exists {
			row.ScriptID = cur[0].ScriptID
		}
		if _, err := sb.putFile(tx, row); err != nil {
			return err
		}
		// 已經有的檔(含未歸屬的)改掛到這一課
		if exists && !isCompanion && (cur[0].CourseID != courseID || cur[0].LessonID != lessonID) {
			if err := sb.setFileOwner(tx, path, courseID, lessonID); err != nil {
				return err
			}
		}
	case exists && cur[0].CourseID != "":
		o := cur[0]
		if _, err := sb.putFile(tx, fileRow{Path: path, CourseID: o.CourseID, LessonID: o.LessonID, Content: string(content), ScriptID: o.ScriptID}); err != nil {
			return err
		}
	default:
		// 簡介影片的檔(例如課程設好之後才傳的旁白清單)直接掛到那門課;否則是未歸屬的腳本
		owner, err := introOwner(tx, path)
		if err != nil {
			return err
		}
		row := fileRow{Path: path, CourseID: owner, Content: string(content)}
		if exists {
			row.ScriptID = cur[0].ScriptID
		}
		if _, err := sb.putFile(tx, row); err != nil {
			return err
		}
		// 旁白、音軌檔只有在主腳本還是未歸屬時才跟著掛到簡介影片的課程;主腳本已經有歸屬就不動(不為了旁白把整支腳本改掛)
		attach := exists && owner != ""
		if attach && isCompanion {
			main, _ := splitCompanion(path)
			mf, err := sb.getFiles(tx, fileFilter{Path: main})
			if err != nil {
				return err
			}
			attach = len(mf) > 0 && mf[0].CourseID == ""
		}
		if attach {
			if err := sb.setFileOwner(tx, path, owner, ""); err != nil {
				return err
			}
		}
	}
	return s.recordChange(tx, user, action, path, map[string]any{"course": courseID, "lesson": lessonID, "bytes": len(content)})
}
