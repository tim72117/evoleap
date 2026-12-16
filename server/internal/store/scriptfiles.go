package store

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"gorm.io/gorm"
)

// 每一課的腳本檔(舞台腳本、子腳本、開場與試做),以及各自的旁白清單(.voice.json)與章節音軌清單(.mix.json)。
// 課的資料只記路徑:一課的 script 加上 files;檔案內容放在腳本資料表(scripts 等,見 scriptbackend.go,用 evoleap script push 修改)。
// 一個檔案記著屬於哪一門課的哪一課(lesson_scripts);沒有掛在任何一課底下的是未歸屬腳本。前端只透過 GET /api/scripts/{path} 取得,所以能依那一課的狀態與存取方式把關。

// newScriptID 產生一份腳本檔的 id(sc 加 10 個十六進位字元)
func newScriptID() string { return "sc" + newID()[:10] }

// ErrScriptFileNotFound 是查不到這個腳本檔時回傳的錯誤。
var ErrScriptFileNotFound = errors.New("lesson file not found")

// ScriptFile 是一個腳本檔,以及它所屬那一課的狀態與實際的存取方式(沒有例外時就是這門課的)。
type ScriptFile struct {
	CourseID string
	LessonID string
	Status   string
	Access   Access
	Content  string
}

// scriptFilePaths 回傳一課要讀進資料庫的檔案:script 與 files,每一個再加上存在的 .voice.json、.mix.json。
func scriptFilePaths(dir string, l lessonSeed) []string {
	var paths []string
	for _, p := range append([]string{l.Script}, l.Files...) {
		if p == "" {
			continue
		}
		paths = append(paths, p)
		for _, ext := range []string{".voice.json", ".mix.json"} {
			extra := strings.TrimSuffix(p, ".json") + ext
			if _, err := os.Stat(filepath.Join(dir, extra)); err == nil {
				paths = append(paths, extra)
			}
		}
	}
	return paths
}

// SyncScriptFilesJSON 依給定的課程資料(格式同固定測試資料 fixture.Courses)把每一課的腳本檔從 dir 讀進資料庫,其餘的 .json 讀成未歸屬的腳本(測試用)。
// 資料指定的檔,資料庫沒有就新增,已經有的只改掛到那一課、內容不動;不再指定的檔解除歸屬(留著、變成未歸屬)。指定的檔不存在,或一個檔寫在兩課底下時回傳錯誤。
func (s *Store) SyncScriptFilesJSON(ctx context.Context, seed []byte, dir string) error {
	seeds, err := parseCourseSeed(seed)
	if err != nil {
		return err
	}
	files, err := readScriptFiles(seeds, dir)
	if err != nil {
		return err
	}
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error { return syncScriptFiles(tx, seeds, files) })
}

// seedFiles 是從腳本目錄(只有測試的範例腳本,storetest/fixture/live)讀出來、要寫進資料庫的檔:種子指定給各課的(lessons)與其餘的 .json(others,未歸屬的候選)。
type seedFiles struct {
	lessons []fileRow
	others  []fileRow
}

// readScriptFiles 讀出種子指定給各課的腳本檔與目錄裡其餘的 .json,並檢查一個檔只能屬於一課、種子寫到的檔要存在。
// 只讀檔案、不碰資料庫,讓 syncScriptFiles 的交易不用等讀檔。
func readScriptFiles(seeds []courseSeedRow, dir string) (seedFiles, error) {
	var out seedFiles
	owner := map[string]string{} // 路徑 → 哪一課(一個檔只能屬於一課)
	for _, c := range seeds {
		// 課程簡介影片:屬於這門課(課號是空的),和各課的檔一樣一個檔只能屬於一處
		if c.IntroScript != "" {
			for _, p := range scriptFilePaths(dir, lessonSeed{Script: c.IntroScript}) {
				if prev, ok := owner[p]; ok {
					return seedFiles{}, fmt.Errorf("腳本 %s 同時屬於 %s 與課程 %s 的簡介影片,一個檔只能屬於一處", p, prev, c.ID)
				}
				owner[p] = c.ID + " 簡介影片"
				b, err := os.ReadFile(filepath.Join(dir, filepath.FromSlash(p)))
				if err != nil {
					return seedFiles{}, fmt.Errorf("課程 %s 的簡介影片:讀不到腳本 %s:%w", c.ID, p, err)
				}
				out.lessons = append(out.lessons, fileRow{Path: p, CourseID: c.ID, LessonID: "", Content: string(b)})
			}
		}
		for _, u := range c.Units {
			for _, l := range u.Lessons {
				for _, p := range scriptFilePaths(dir, l) {
					who := c.ID + " " + l.ID
					if prev, ok := owner[p]; ok {
						if prev == who {
							continue // 同一課寫了兩次(例如 files 又寫了會自動加上的 .voice.json)
						}
						return seedFiles{}, fmt.Errorf("腳本 %s 同時寫在課程 %s 和 %s,一個檔只能屬於一課", p, prev, who)
					}
					owner[p] = who
					b, err := os.ReadFile(filepath.Join(dir, p))
					if err != nil {
						return seedFiles{}, fmt.Errorf("課程 %s 的 %s:讀不到腳本 %s:%w", c.ID, l.ID, p, err)
					}
					out.lessons = append(out.lessons, fileRow{Path: p, CourseID: c.ID, LessonID: l.ID, Content: string(b)})
				}
			}
		}
	}
	err := filepath.WalkDir(dir, func(p string, d os.DirEntry, err error) error {
		if err != nil || d.IsDir() || filepath.Ext(p) != ".json" {
			return err
		}
		rel, err := filepath.Rel(dir, p)
		if err != nil {
			return err
		}
		rel = filepath.ToSlash(rel)
		if _, ok := owner[rel]; ok {
			return nil
		}
		b, err := os.ReadFile(p)
		out.others = append(out.others, fileRow{Path: rel, Content: string(b)})
		return err
	})
	if err != nil {
		return seedFiles{}, fmt.Errorf("讀取未歸屬的腳本:%w", err)
	}
	return out, nil
}

// syncScriptFiles 把讀好的檔寫進資料庫(在呼叫端的交易裡),順序要緊:
//  1. 種子指定的檔:沒有的新增;已經有的(含未歸屬的)只改掛到種子寫的課(course_id、lesson_id),內容不動。
//  2. 種子裡的課程底下、種子已經不指定的檔解除歸屬(帶著內容留著,變成未歸屬)。
//  3. 目錄裡其餘的 .json 補成未歸屬的腳本(資料庫已經有的路徑不動,所以第 2 步留下的內容不會被檔案蓋掉);
//     還掛在某一課底下的(例如種子沒寫單元的課程,或種子以外的課程裡用 evoleap script push 掛上的)跳過。
func syncScriptFiles(tx *gorm.DB, seeds []courseSeedRow, files seedFiles) error {
	have := map[string]bool{}
	existing, err := sb.getFiles(tx, fileFilter{})
	if err != nil {
		return err
	}
	for _, r := range existing {
		have[r.Path] = true
	}
	if len(files.lessons) > 0 {
		sortMainFirst(files.lessons)
		for _, r := range files.lessons {
			if have[r.Path] {
				// 已經有的只改掛到種子寫的課,內容不動
				if err := sb.setFileOwner(tx, r.Path, r.CourseID, r.LessonID); err != nil {
					return err
				}
				continue
			}
			if err := putFileBatch(tx, r, nil); err != nil {
				return err
			}
			have[r.Path] = true
		}
	}
	var courses []string
	for _, c := range seeds {
		if c.Units != nil {
			courses = append(courses, c.ID)
		}
	}
	keep := map[string]bool{}
	for _, r := range files.lessons {
		keep[r.Path] = true
	}
	for _, c := range courses {
		rows, err := sb.getFiles(tx, fileFilter{CourseID: c})
		if err != nil {
			return err
		}
		for _, r := range rows {
			if !keep[r.Path] {
				if err := sb.setFileOwner(tx, r.Path, "", ""); err != nil {
					return err
				}
			}
		}
	}
	sortMainFirst(files.others)
	for _, f := range files.others {
		if have[f.Path] {
			continue
		}
		if err := putFileBatch(tx, f, nil); err != nil {
			return err
		}
		have[f.Path] = true
	}
	return nil
}

// ScriptFileOf 回傳一個腳本檔與它那一課的狀態、存取方式;沒有這個檔回 ErrScriptFileNotFound。
func (s *Store) ScriptFileOf(ctx context.Context, path string) (ScriptFile, error) {
	db := s.db.WithContext(ctx)
	got, err := sb.getFiles(db, fileFilter{Owned: true, Path: path})
	if err != nil {
		return ScriptFile{}, err
	}
	if len(got) == 0 {
		return ScriptFile{}, ErrScriptFileNotFound
	}
	f := got[0]
	// 檔案所屬的課或課程已經不在(例如部署交替時另一版的種子拿掉了這一課):當作沒有這個檔
	var l lessonRow
	var c courseRow
	if err := db.First(&c, "id = ?", f.CourseID).Error; err != nil {
		return ScriptFile{}, notFoundAs(err)
	}
	// 課號是空的:課程簡介影片(課程層級的檔),公開給所有訪客,狀態視為 open、免費;檔案要還是這門課現在指定的簡介影片(或它的旁白、音軌)
	if f.LessonID == "" {
		base := strings.TrimSuffix(strings.TrimSuffix(path, ".voice.json"), ".mix.json")
		if base == path {
			base = strings.TrimSuffix(path, ".json")
		}
		if strings.TrimSuffix(c.IntroScript, ".json") != base {
			return ScriptFile{}, ErrScriptFileNotFound
		}
		return ScriptFile{CourseID: f.CourseID, LessonID: "", Status: LessonOpen, Access: AccessFree, Content: f.Content}, nil
	}
	if err := db.First(&l, "course_id = ? AND id = ?", f.CourseID, f.LessonID).Error; err != nil {
		return ScriptFile{}, notFoundAs(err)
	}
	return ScriptFile{CourseID: f.CourseID, LessonID: f.LessonID, Status: l.Status, Access: effectiveAccess(l.Access, c.Access), Content: f.Content}, nil
}

func notFoundAs(err error) error {
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return ErrScriptFileNotFound
	}
	return err
}

// 一課的存取方式沒寫就照這門課的
func effectiveAccess(lesson, course string) Access {
	if lesson == "" {
		return Access(course)
	}
	return Access(lesson)
}

// UnownedScriptOf 回傳未歸屬(沒有掛在任何一課底下)的腳本檔內容;沒有這個檔回 ErrScriptFileNotFound。
func (s *Store) UnownedScriptOf(ctx context.Context, path string) (string, error) {
	got, err := sb.getFiles(s.db.WithContext(ctx), fileFilter{Unowned: true, Path: path})
	if err != nil {
		return "", err
	}
	if len(got) == 0 {
		return "", ErrScriptFileNotFound
	}
	return got[0].Content, nil
}

// ScriptPaths 回傳所有腳本檔的路徑(有歸屬的與未歸屬的),依路徑排序;管理員的腳本清單用。
func (s *Store) ScriptPaths(ctx context.Context) ([]string, error) {
	rows, err := sb.getFiles(s.db.WithContext(ctx), fileFilter{Light: true})
	if err != nil {
		return nil, err
	}
	seen := map[string]bool{}
	paths := []string{}
	for _, r := range rows {
		if !seen[r.Path] {
			seen[r.Path] = true
			paths = append(paths, r.Path)
		}
	}
	sort.Strings(paths)
	return paths, nil
}
