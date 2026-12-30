package api

// 場景組的整批匯出與匯入:備份、還原、evoleap db pull 用。匯出包含會員的私人組,一律只給管理員。

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"

	"github.com/tim72117/evoleap/internal/store"
)

// maxSceneryImportBytes 是一批匯入的請求上限(匯出一頁約 4 MB,字串跳脫後更大)。
const maxSceneryImportBytes = 32 << 20

// GET /api/admin/scenery-export?after=:{"sets":[…],"next":"id@版本"}
func (s *Server) handleSceneryExport(w http.ResponseWriter, r *http.Request, user store.User) {
	if s.cfg.Store == nil {
		writeError(w, http.StatusServiceUnavailable, "no_database", "課程資料還沒連上資料庫")
		return
	}
	sets, next, err := s.cfg.Store.ExportScenerySets(r.Context(), user.ID, r.URL.Query().Get("after"))
	if errors.Is(err, store.ErrInvalidCourseData) {
		writeError(w, http.StatusBadRequest, "bad_request", err.Error())
		return
	}
	if err != nil {
		internalError(w, err)
		return
	}
	w.Header().Set("Cache-Control", "private, no-store")
	writeJSON(w, http.StatusOK, map[string]any{"sets": sets, "next": next})
}

// POST /api/admin/scenery-import:{"sets":[…]},只給空資料庫(還原時在 /api/admin/init 之前送)。
func (s *Server) handleSceneryImport(w http.ResponseWriter, r *http.Request, user store.User) {
	s.importScenery(w, r, user, true)
}

// POST /api/admin/local-import/scenery:本機 db pull,在整份換掉課程資料之前送。
func (s *Server) handleLocalSceneryImport(w http.ResponseWriter, r *http.Request, user store.User) {
	localImportMu.Lock()
	defer localImportMu.Unlock()
	if r.URL.Query().Get("backup") == "1" && s.cfg.Store != nil {
		if _, err := s.cfg.Store.Backup(r.Context(), s.cfg.LocalImport); err != nil {
			log.Printf("local scenery import: backup: %v", err)
			writeError(w, http.StatusInternalServerError, "backup_failed", "備份失敗,資料庫沒有變動:"+err.Error())
			return
		}
	}
	s.importScenery(w, r, user, false)
}

func (s *Server) importScenery(w http.ResponseWriter, r *http.Request, user store.User, restore bool) {
	if s.cfg.Store == nil {
		writeError(w, http.StatusServiceUnavailable, "no_database", "課程資料還沒連上資料庫")
		return
	}
	var in struct {
		Sets []store.ScenerySetExport `json:"sets"`
	}
	if !jsonBody(w, r, maxSceneryImportBytes, &in) {
		return
	}
	// db pull:匯出者自己的私人組,本機的使用者 id 不一樣,改掛在匯入的人名下;別人的照原本的 id(本機看不到)
	if !restore {
		for i := range in.Sets {
			if in.Sets[i].Mine && in.Sets[i].Visibility == store.ScenerySetPrivate {
				in.Sets[i].OwnerID = user.ID
			}
		}
	}
	err := s.cfg.Store.ImportScenerySets(r.Context(), in.Sets, restore)
	switch {
	case errors.Is(err, store.ErrCoursesExist):
		writeError(w, http.StatusConflict, "courses_exist", err.Error())
	case errors.Is(err, store.ErrInvalidCourseData):
		writeError(w, http.StatusBadRequest, "bad_request", err.Error())
	case err != nil:
		internalError(w, err)
	default:
		writeJSON(w, http.StatusOK, map[string]any{"versions": len(in.Sets)})
	}
}

// jsonBody 讀 JSON 請求(Content-Type 要對,擋跨站表單)。
func jsonBody(w http.ResponseWriter, r *http.Request, limit int64, v any) bool {
	if !hasJSONType(r) {
		writeError(w, http.StatusUnsupportedMediaType, "json_required", "請以 JSON 送出")
		return false
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, limit)).Decode(v); err != nil {
		writeError(w, http.StatusBadRequest, "bad_request", "請求格式不正確或太大")
		return false
	}
	return true
}
