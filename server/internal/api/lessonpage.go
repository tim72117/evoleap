package api

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"github.com/tim72117/evoleap/internal/scriptscene"
	"github.com/tim72117/evoleap/internal/store"
)

// 課程專頁:單課腳本寫了 page 欄位才有。
//
//	GET /api/lesson-page/{course}/{lesson}   任何人可讀已開放課的專頁;?draft=1 管理員看草稿
//
// 只回專頁要用的欄位(title、page、download),不回腳本本體,所以需要登入的課也能公開介紹。
// 未開放的課、未發布主題的課只給管理員;兒童課沒有專頁。

type lessonPageScript struct {
	Title    string          `json:"title"`
	Page     json.RawMessage `json:"page"`
	Download json.RawMessage `json:"download,omitempty"`
}

// hasPage:腳本有沒有 page 物件
func (p lessonPageScript) hasPage() bool { return len(p.Page) > 0 && p.Page[0] == '{' }

// discussion:專頁有沒有開討論區
func (p lessonPageScript) discussion() bool {
	var v struct {
		Discussion bool `json:"discussion"`
	}
	return p.hasPage() && json.Unmarshal(p.Page, &v) == nil && v.Discussion
}

// lessonPage 依看的人挑出這一課的專頁內容;看不到或沒有專頁回 store.ErrNotFound。
// 管理員在 draft 為 true 或沒有已發布版本時讀草稿。
func (s *Server) lessonPage(r *http.Request, l store.LessonRef, draft bool) (page lessonPageScript, isDraft bool, err error) {
	ctx := r.Context()
	admin := s.isAdminRequest(r)
	if l.CourseID == "kids" {
		return page, false, store.ErrNotFound
	}
	if !admin {
		drafts, err := s.cfg.Store.DraftTopics(ctx)
		if err != nil {
			return page, false, err
		}
		if l.Status != store.LessonOpen || drafts.Courses[l.CourseID] {
			return page, false, store.ErrNotFound
		}
	}
	var published string
	if l.Script != "" {
		f, err := s.cfg.Store.ScriptFileOf(ctx, l.Script)
		if err != nil && !errors.Is(err, store.ErrScriptFileNotFound) {
			return page, false, err
		}
		published = f.Content
	}
	content := published
	if admin && (draft || published == "") {
		path := l.Script
		if path == "" {
			// 只有草稿的新課:地圖上還沒有腳本路徑,照草稿記的歸屬找
			all, err := s.cfg.Store.ScriptDrafts(ctx)
			if err != nil {
				return page, false, err
			}
			for _, d := range all {
				if d.New && d.CourseID == l.CourseID && d.LessonID == l.ID && !isCompanion(d.Path) {
					path = d.Path
					break
				}
			}
		}
		if path != "" {
			c, err := s.cfg.Store.ScriptDraftContent(ctx, path)
			if err != nil && !errors.Is(err, store.ErrDraftNotFound) {
				return page, false, err
			}
			if err == nil {
				content, isDraft = c, true
			}
		}
	}
	content = expandedContent(content)
	if content == "" || json.Unmarshal([]byte(content), &page) != nil || !page.hasPage() {
		return lessonPageScript{}, false, store.ErrNotFound
	}
	return page, isDraft, nil
}

func (s *Server) handleLessonPage(w http.ResponseWriter, r *http.Request) {
	notFound := func() { writeError(w, http.StatusNotFound, "not_found", "這一課沒有專頁") }
	if s.cfg.Store == nil {
		notFound()
		return
	}
	l, err := s.cfg.Store.LessonByID(r.Context(), r.PathValue("course"), r.PathValue("lesson"))
	if errors.Is(err, store.ErrNotFound) {
		notFound()
		return
	}
	if err != nil {
		internalError(w, err)
		return
	}
	page, isDraft, err := s.lessonPage(r, l, r.URL.Query().Get("draft") == "1")
	if errors.Is(err, store.ErrNotFound) {
		notFound()
		return
	}
	if err != nil {
		internalError(w, err)
		return
	}
	w.Header().Set("Cache-Control", "private, no-store")
	writeJSON(w, http.StatusOK, map[string]any{
		"key": l.Key, "lessonTitle": l.Title, "title": page.Title, "page": page.Page, "download": page.Download, "draft": isDraft,
	})
}

// isCompanion:旁白、音軌清單(跟著主腳本的檔)
// expandedContent:章節格式的提示詞寫在場景台詞裡,專頁要用展開後的結果;其他腳本原樣回傳。
func expandedContent(content string) string {
	var m map[string]any
	if json.Unmarshal([]byte(content), &m) != nil || !scriptscene.HasChapters(m) {
		return content
	}
	flat, err := scriptscene.Expand(m)
	if err != nil {
		return content
	}
	b, err := json.Marshal(flat)
	if err != nil {
		return content
	}
	return string(b)
}

func isCompanion(path string) bool {
	return strings.HasSuffix(path, ".voice.json") || strings.HasSuffix(path, ".mix.json")
}
