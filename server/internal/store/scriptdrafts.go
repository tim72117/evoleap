package store

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"slices"
	"sort"
	"strings"
	"time"

	"gorm.io/gorm"
)

// 腳本草稿:改腳本時先存成草稿版本(script_versions 的 draft 版本,見 scriptbackend.go),管理員用 ?draft=1 預覽,確認後發布才成為已發布版本。
// 一個路徑最多一份草稿。BaseHash 記著建立草稿時已發布版本的指紋,發布時已發布版本被別人改過就拒絕。

// scriptDraftRow 是一份草稿(不是資料表,由 sb.getDrafts 從草稿版本組出來)。
type scriptDraftRow struct {
	// ScriptID、Title 由 getDrafts 帶出(旁白、音軌清單帶主腳本的 id);寫入時不用給
	ScriptID string
	Title    string
	Path     string
	// CourseID、LessonID 是發布時要掛到哪一課;空的照發布當下的歸屬(沒有歸屬的是未歸屬腳本)
	CourseID string
	LessonID string
	Content  string
	// BaseHash 是建立草稿時已發布內容的 SHA-256;當時還沒有已發布版本的是空字串
	BaseHash  string
	UpdatedBy string
	UpdatedAt time.Time
}

var (
	// ErrDraftNotFound 是這個路徑沒有草稿。
	ErrDraftNotFound = errors.New("script draft not found")
	// ErrDraftConflict 是建立草稿之後,已發布版本被改過了。
	ErrDraftConflict = errors.New("已發布版本在草稿之後改過了")
)

// ScriptDraft 是給 API 回傳的草稿資訊(不含內容)。
type ScriptDraft struct {
	// ScriptID 是腳本檔的 script id(對外的主要識別);Path 只是它的名字
	ScriptID  string    `json:"scriptId"`
	Title     string    `json:"title,omitempty"`
	Path      string    `json:"path"`
	CourseID  string    `json:"courseId,omitempty"`
	LessonID  string    `json:"lessonId,omitempty"`
	Bytes     int       `json:"bytes"`
	UpdatedBy string    `json:"updatedBy"`
	UpdatedAt time.Time `json:"updatedAt"`
	// New:還沒有已發布版本
	New bool `json:"new"`
	// Stale:建立草稿之後已發布版本改過了,發布時要加 force
	Stale bool `json:"stale"`
}

func contentHash(content string) string {
	sum := sha256.Sum256([]byte(content))
	return hex.EncodeToString(sum[:])
}

// publishedHash 回傳這個路徑已發布內容的指紋;還沒有已發布版本回空字串。
func publishedHash(tx *gorm.DB, path string) (string, error) {
	files, err := sb.getFiles(tx, fileFilter{Path: path})
	if err != nil {
		return "", err
	}
	if len(files) > 0 {
		return contentHash(files[0].Content), nil
	}
	return "", nil
}

// PutScriptDraft 新增或取代一個草稿,不動已發布版本。檢查規則和 PutScript 一樣。
// 已經有草稿時保留原本的 BaseHash;沒給 courseID、lessonID 時保留草稿原本指定的課。
func (s *Store) PutScriptDraft(ctx context.Context, user, path, courseID, lessonID string, content []byte) (ScriptDraft, error) {
	if err := validateScript(path, content); err != nil {
		return ScriptDraft{}, err
	}
	var out ScriptDraft
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var row scriptDraftRow
		found, err := sb.getDrafts(tx, []string{path})
		if err != nil {
			return err
		}
		if len(found) == 0 {
			hash, err := publishedHash(tx, path)
			if err != nil {
				return err
			}
			row = scriptDraftRow{Path: path, BaseHash: hash}
		} else {
			row = found[0]
		}
		if courseID != "" || lessonID != "" {
			row.CourseID, row.LessonID = courseID, lessonID
		}
		if row.CourseID != "" || row.LessonID != "" {
			if err := checkScriptTarget(tx, path, row.CourseID, row.LessonID); err != nil {
				return err
			}
		}
		row.Content, row.UpdatedBy, row.UpdatedAt = string(content), user, now()
		if err := sb.putDraft(tx, row); err != nil {
			return err
		}
		// 重新讀一次,帶出 script id(新草稿到這裡才有)
		if saved, err := sb.getDrafts(tx, []string{path}); err != nil {
			return err
		} else if len(saved) > 0 {
			row = saved[0]
		}
		out, err = draftInfo(tx, row)
		return err
	})
	return out, err
}

func draftInfo(tx *gorm.DB, row scriptDraftRow) (ScriptDraft, error) {
	hash, err := publishedHash(tx, row.Path)
	if err != nil {
		return ScriptDraft{}, err
	}
	return draftInfoWithHash(row, hash), nil
}

func draftInfoWithHash(row scriptDraftRow, hash string) ScriptDraft {
	return ScriptDraft{
		ScriptID: row.ScriptID, Title: row.Title, Path: row.Path, CourseID: row.CourseID, LessonID: row.LessonID, Bytes: len(row.Content),
		UpdatedBy: row.UpdatedBy, UpdatedAt: row.UpdatedAt, New: hash == "", Stale: hash != row.BaseHash,
	}
}

// ScriptDrafts 列出所有草稿,依路徑排序。
func (s *Store) ScriptDrafts(ctx context.Context) ([]ScriptDraft, error) {
	db := s.db.WithContext(ctx)
	rows, err := sb.getDrafts(db, nil)
	if err != nil {
		return nil, err
	}
	// 已發布版本的雜湊一次撈完(不要每份草稿查一次)
	paths := make([]string, 0, len(rows))
	for _, r := range rows {
		paths = append(paths, r.Path)
	}
	hashes := map[string]string{}
	if len(paths) > 0 {
		files, err := sb.getFiles(db, fileFilter{Paths: paths})
		if err != nil {
			return nil, err
		}
		for _, f := range files {
			hashes[f.Path] = contentHash(f.Content)
		}
	}
	out := make([]ScriptDraft, 0, len(rows))
	for _, r := range rows {
		out = append(out, draftInfoWithHash(r, hashes[r.Path]))
	}
	return out, nil
}

// ScriptDraftContent 回傳一個草稿的內容。
func (s *Store) ScriptDraftContent(ctx context.Context, path string) (string, error) {
	rows, err := sb.getDrafts(s.db.WithContext(ctx), []string{path})
	if err != nil {
		return "", err
	}
	if len(rows) == 0 {
		return "", ErrDraftNotFound
	}
	return rows[0].Content, nil
}

// DropScriptDraft 丟掉一個草稿;已發布版本不受影響。
func (s *Store) DropScriptDraft(ctx context.Context, path string) error {
	n, err := sb.deleteDrafts(s.db.WithContext(ctx), []string{path})
	if err != nil {
		return err
	}
	if n == 0 {
		return ErrDraftNotFound
	}
	return nil
}

// PublishScriptDrafts 把指定路徑的草稿發布成正式版本,回傳發布了哪些路徑。
// 主腳本會連同它的旁白清單、章節音軌清單草稿一起發布(分開發布旁白會和字幕對不上)。
// 全部在同一個交易裡:任何一個失敗就都不發布。force 時略過「已發布版本改過了」的檢查。
func (s *Store) PublishScriptDrafts(ctx context.Context, user string, paths []string, force bool) ([]string, error) {
	var published []string
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		published = nil
		var rows []scriptDraftRow
		for _, p := range paths {
			mains, err := sb.getDrafts(tx, []string{p})
			if err != nil {
				return err
			}
			group := []scriptDraftRow{}
			if len(mains) > 0 {
				group = append(group, mains[0])
			}
			if !strings.HasSuffix(p, ".voice.json") && !strings.HasSuffix(p, ".mix.json") {
				base := strings.TrimSuffix(p, ".json")
				companions, err := sb.getDrafts(tx, []string{base + ".voice.json", base + ".mix.json"})
				if err != nil {
					return err
				}
				// 和原本一樣依路徑由大到小(.voice.json 在 .mix.json 前)
				sort.Slice(companions, func(i, j int) bool { return companions[i].Path > companions[j].Path })
				group = append(group, companions...)
			}
			if len(group) == 0 {
				return fmt.Errorf("%w:%s", ErrDraftNotFound, p)
			}
			for _, r := range group {
				if !slices.ContainsFunc(rows, func(x scriptDraftRow) bool { return x.Path == r.Path }) {
					rows = append(rows, r)
				}
			}
		}
		if !force {
			var stale []string
			for _, r := range rows {
				hash, err := publishedHash(tx, r.Path)
				if err != nil {
					return err
				}
				if hash != r.BaseHash {
					stale = append(stale, r.Path)
				}
			}
			if len(stale) > 0 {
				sort.Strings(stale)
				return fmt.Errorf("%w:%s", ErrDraftConflict, strings.Join(stale, "、"))
			}
		}
		for _, r := range rows {
			if err := s.putScript(tx, user, "script.publish", r.Path, r.CourseID, r.LessonID, []byte(r.Content)); err != nil {
				return err
			}
			if _, err := sb.deleteDrafts(tx, []string{r.Path}); err != nil {
				return err
			}
			published = append(published, r.Path)
		}
		return nil
	})
	if err != nil {
		// 同時發布/存草稿撞到版本號唯一鍵:對呼叫端是衝突(409),不是 500
		if isVersionNumberClash(err) {
			return nil, fmt.Errorf("%w:同時有人發布,請重試", ErrDraftConflict)
		}
		return nil, err
	}
	return published, nil
}

// draftMainPaths 讀一次草稿,回傳 script id → 主腳本路徑(旁白、音軌清單的草稿也算,只改旁白時一樣找得到)。
func (s *Store) draftMainPaths(ctx context.Context) (map[string]string, error) {
	rows, err := sb.getDrafts(s.db.WithContext(ctx), nil)
	if err != nil {
		return nil, err
	}
	out := map[string]string{}
	for _, r := range rows {
		if _, ok := out[r.ScriptID]; !ok && r.ScriptID != "" {
			main, _ := splitCompanion(r.Path)
			out[r.ScriptID] = main
		}
	}
	return out, nil
}

// DraftPathByID 由 script id 找到它的主腳本路徑;這個 id 沒有任何草稿(主腳本、旁白、音軌清單)回 ErrDraftNotFound。
func (s *Store) DraftPathByID(ctx context.Context, id string) (string, error) {
	paths, err := s.DraftPathsByIDs(ctx, []string{id})
	if err != nil {
		return "", err
	}
	return paths[0], nil
}

// DraftPathsByIDs 把多個 script id 換成主腳本路徑,順序不變、重複的只留一個;任一個沒有草稿就整批失敗。
func (s *Store) DraftPathsByIDs(ctx context.Context, ids []string) ([]string, error) {
	byID, err := s.draftMainPaths(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]string, 0, len(ids))
	for _, id := range ids {
		p, ok := byID[id]
		if !ok {
			return nil, fmt.Errorf("%w:%s", ErrDraftNotFound, id)
		}
		if !slices.Contains(out, p) {
			out = append(out, p)
		}
	}
	return out, nil
}

// DropScriptDraftByID 丟掉這個 script id 的所有草稿(主腳本連旁白、音軌清單);已發布版本不受影響。
func (s *Store) DropScriptDraftByID(ctx context.Context, id string) (string, error) {
	main, err := s.DraftPathByID(ctx, id)
	if err != nil {
		return "", err
	}
	base := strings.TrimSuffix(main, ".json")
	if _, err := sb.deleteDrafts(s.db.WithContext(ctx), []string{main, base + ".voice.json", base + ".mix.json"}); err != nil {
		return "", err
	}
	return main, nil
}

// isVersionNumberClash 判斷是不是撞到 script_versions 的版本號唯一鍵(Postgres 與 SQLite 的訊息不同)
func isVersionNumberClash(err error) bool {
	m := err.Error()
	return strings.Contains(m, "idx_script_versions_number") || strings.Contains(m, "UNIQUE constraint failed: script_versions.")
}
