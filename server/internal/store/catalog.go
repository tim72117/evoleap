package store

import (
	"context"
	"errors"
	"sort"
	"strings"
	"time"

	"gorm.io/gorm"
)

// 課程資訊(主題、課程、單元、課)的匯出與手動初始化:匯出的內容備份到 GCS(見 server/backup/README.md),
// 空資料庫由管理員手動寫回(POST /api/admin/init)。格式同種子檔,腳本檔另外帶(同 ExportScripts)。

// Catalog 是一整份課程資訊。
type Catalog struct {
	Topics  []topicSeedRow  `json:"topics"`
	Courses []courseSeedRow `json:"courses"`
	// Translations 是全部譯文(不含修改歷史)
	Translations []CatalogTranslation `json:"translations,omitempty"`
}

// CatalogTranslation 是一個欄位的譯文;SourceHash 是翻譯當時中文原文的 sha256,和現在的原文不同就是過時。
type CatalogTranslation struct {
	Kind       string `json:"kind"`
	Ref        string `json:"ref"`
	Path       string `json:"path"`
	Lang       string `json:"lang"`
	Value      string `json:"value"`
	Status     string `json:"status"`
	SourceHash string `json:"sourceHash"`
	Origin     string `json:"origin"`
	Model      string `json:"model,omitempty"`
}

// ErrCoursesExist 表示資料庫已經有課程,不能再初始化。
var ErrCoursesExist = errors.New("資料庫已經有課程,只有空資料庫能初始化")

// ExportCatalog 讀出資料庫現在的課程資訊。
func (s *Store) ExportCatalog(ctx context.Context) (Catalog, error) {
	var out Catalog
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		topics, err := loadTopics(tx, "")
		if err != nil {
			return err
		}
		for _, t := range topics {
			row := topicSeedRow{ID: t.ID, Name: t.Name, Slogan: t.Slogan, Path: t.Path, SEOTitle: t.SEOTitle, Description: t.Description, Content: t.Content, Draft: t.Draft}
			if t.parts != nil {
				for _, it := range t.parts.items {
					if row.ItemIDs == nil {
						row.ItemIDs = map[string][]string{}
					}
					row.ItemIDs[it.Kind] = append(row.ItemIDs[it.Kind], it.ID)
				}
			}
			if row.Sections, err = loadTopicPage(tx, t.ID); err != nil {
				return err
			}
			if len(row.Sections) == 0 {
				row.Sections = nil
			}
			out.Topics = append(out.Topics, row)
		}
		var courses []courseRow
		if err := tx.Order("position, id").Find(&courses).Error; err != nil {
			return err
		}
		var units []unitRow
		if err := tx.Order("position, id").Find(&units).Error; err != nil {
			return err
		}
		var lessons []lessonRow
		if err := tx.Order("position, id").Find(&lessons).Error; err != nil {
			return err
		}
		for _, c := range courses {
			overview := c.Overview
			row := courseSeedRow{ID: c.ID, Title: c.Title, Access: c.Access, Summary: c.Summary, About: splitAbout(c.About), SEOTitle: c.SEOTitle, Description: c.Description, Art: c.Art, IntroScript: c.IntroScript, TopicID: c.TopicID, Overview: &overview}
			for _, u := range units {
				if u.CourseID != c.ID {
					continue
				}
				unit := unitSeed{ID: u.ID, Title: u.Title, Subtitle: u.Subtitle, Label: u.Label, Hidden: u.Hidden, Lessons: []lessonSeed{}}
				for _, l := range lessons {
					if l.CourseID == c.ID && l.UnitID == u.ID {
						unit.Lessons = append(unit.Lessons, lessonSeed{ID: l.ID, Title: l.Title, SEOTitle: l.SEOTitle, Summary: l.Summary, Access: l.Access, Status: l.Status, Script: l.Script, Minutes: l.Minutes, Key: l.Key, OpenedAt: openedAtString(l)})
					}
				}
				row.Units = append(row.Units, unit)
			}
			out.Courses = append(out.Courses, row)
		}
		var trs []i18nTranslationRow
		if err := tx.Order("lang, kind, ref, path").Find(&trs).Error; err != nil {
			return err
		}
		for _, r := range trs {
			out.Translations = append(out.Translations, CatalogTranslation{Kind: r.Kind, Ref: r.Ref, Path: r.Path, Lang: r.Lang, Value: r.Value, Status: r.Status, SourceHash: r.SourceHash, Origin: r.Origin, Model: r.Model})
		}
		return nil
	})
	return out, err
}

// CatalogWriteReport 是整批匯入(init、db pull)沒有照原樣寫入的檔:呼叫端要顯示給使用者,不默默略過。
type CatalogWriteReport struct {
	// Skipped:略過的旁白、音軌檔(整批裡找不到它的主腳本,不允許孤兒旁白)
	Skipped []string `json:"skipped"`
	// Duplicates:同一個路徑出現不只一筆(例如舊格式備份的 lesson/ 與 studio/ 各一筆),只寫了一筆(有歸屬的優先)的路徑
	Duplicates []string `json:"duplicates"`
}

// InitCatalog 把課程資訊與腳本檔寫進還沒有任何課程的資料庫;全部在一個交易裡,失敗整批不寫。
func (s *Store) InitCatalog(ctx context.Context, cat Catalog, files []ScriptExportFile) error {
	_, err := s.InitCatalogReport(ctx, cat, files)
	return err
}

// InitCatalogReport 同 InitCatalog,另外回報略過與重複的檔。
func (s *Store) InitCatalogReport(ctx context.Context, cat Catalog, files []ScriptExportFile) (CatalogWriteReport, error) {
	write, report, err := catalogWriter(cat, files)
	if err != nil {
		return CatalogWriteReport{}, err
	}
	if err := s.db.WithContext(ctx).Transaction(write); err != nil {
		return CatalogWriteReport{}, err
	}
	s.i18n.clear()
	return *report, nil
}

// dedupeFileRows 把同一路徑的多筆合成一筆(舊格式備份同一路徑可能在 lesson/ 與 studio/ 各有一筆):有歸屬(CourseID 不是空的)的優先,
// 同樣有歸屬或同樣沒有歸屬時留先出現的;回傳留下的列(維持原本順序)與有重複的路徑。
func dedupeFileRows(rows []fileRow) ([]fileRow, []string) {
	idx := map[string]int{}
	dup := map[string]bool{}
	var out []fileRow
	for _, r := range rows {
		i, ok := idx[r.Path]
		if !ok {
			idx[r.Path] = len(out)
			out = append(out, r)
			continue
		}
		dup[r.Path] = true
		if out[i].CourseID == "" && r.CourseID != "" {
			out[i] = r
		}
	}
	var dups []string
	for p := range dup {
		dups = append(dups, p)
	}
	sort.Strings(dups)
	return out, dups
}

// catalogWriter 先檢查內容,回傳在交易裡把課程資訊與腳本寫進空資料庫的動作(InitCatalog、ReplaceCatalog 共用)與動作做完後會填好的報告。
func catalogWriter(cat Catalog, files []ScriptExportFile) (func(tx *gorm.DB) error, *CatalogWriteReport, error) {
	report := &CatalogWriteReport{Skipped: []string{}, Duplicates: []string{}}
	if len(cat.Courses) == 0 {
		return nil, nil, invalid("courses 不能是空的")
	}
	known := map[string]bool{}
	for _, c := range cat.Courses {
		known[c.ID] = true
	}
	var rows []fileRow
	for _, f := range files {
		if !strings.HasSuffix(f.Path, ".json") || strings.Contains(f.Path, "..") || strings.HasPrefix(f.Path, "/") {
			return nil, nil, invalid("不合法的腳本路徑 %q", f.Path)
		}
		if f.CourseID != "" && !known[f.CourseID] {
			return nil, nil, invalid("腳本 %s 屬於清單沒有的課程 %q", f.Path, f.CourseID)
		}
		rows = append(rows, fileRow{Path: f.Path, CourseID: f.CourseID, LessonID: f.LessonID, Content: f.Content, ScriptID: f.ScriptID})
	}
	rows, report.Duplicates = dedupeFileRows(rows)
	if report.Duplicates == nil {
		report.Duplicates = []string{}
	}
	var trs []i18nTranslationRow
	for _, t := range cat.Translations {
		if !validI18nKind(t.Kind) || !validI18nStatus(t.Status) || t.Ref == "" || t.Path == "" || t.Lang == "" {
			return nil, nil, invalid("不合法的譯文 %s %s %s", t.Kind, t.Ref, t.Path)
		}
		trs = append(trs, i18nTranslationRow{Kind: t.Kind, Ref: t.Ref, Path: t.Path, Lang: t.Lang, Value: t.Value, Status: t.Status, SourceHash: t.SourceHash, Origin: t.Origin, Model: t.Model, UpdatedBy: "init", UpdatedAt: now()})
	}
	return func(tx *gorm.DB) error {
		report.Skipped = []string{}
		if empty, err := noCourses(tx); err != nil {
			return err
		} else if !empty {
			return ErrCoursesExist
		}
		if err := seedTopics(tx, cat.Topics); err != nil {
			return invalid("%s", err)
		}
		// seedTopics 不改既有主題的發佈狀態;匯入備份時,備份裡未發佈的主題即使資料庫已經有也要維持未發佈
		for _, t := range cat.Topics {
			if t.Draft {
				if err := tx.Model(&topicRow{}).Where("id = ?", t.ID).UpdateColumn("draft", true).Error; err != nil {
					return err
				}
			}
		}
		if err := seedCourses(tx, cat.Courses); err != nil {
			return invalid("%s", err)
		}
		itemIDs := map[string]map[string][]string{}
		for _, t := range cat.Topics {
			itemIDs[t.ID] = t.ItemIDs
		}
		if _, err := structureTopics(tx, itemIDs); err != nil {
			return err
		}
		// 初始化之前可能已經有腳本(例如管理員先上傳過):以備份為準整份蓋掉(連 script id 也用備份的),先刪同路徑的再寫,主腳本先寫
		if len(rows) > 0 {
			paths := make([]string, len(rows))
			for i, r := range rows {
				paths[i] = r.Path
			}
			if _, err := sb.deleteFiles(tx, fileFilter{Paths: paths}); err != nil {
				return err
			}
		}
		sortMainFirst(rows)
		for _, r := range rows {
			if err := putFileBatch(tx, r, &report.Skipped); err != nil {
				return err
			}
		}
		if len(trs) > 0 {
			if err := tx.CreateInBatches(trs, 50).Error; err != nil {
				return err
			}
		}
		return syncI18n(tx)
	}, report, nil
}

// openedAtString 是匯出用的開放時間(RFC3339);沒有紀錄或不是 open 就是空字串。
func openedAtString(l lessonRow) string {
	if l.Status != LessonOpen || l.OpenedAt == nil {
		return ""
	}
	return l.OpenedAt.UTC().Format(time.RFC3339)
}
