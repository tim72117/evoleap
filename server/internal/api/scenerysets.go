package api

import (
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"strconv"
	"strings"

	"github.com/tim72117/evoleap/internal/store"
)

// 場景組的端點。引用是 "id@版本"(裸名固定指第 1 版的規則在前端,這裡一律要寫版本)。
var scenerySetRef = regexp.MustCompile(`^([A-Za-z0-9_-]{1,64})@([1-9][0-9]{0,8})$`)

func (s *Server) sceneryViewer(r *http.Request) string {
	if u, ok := s.currentUser(r); ok {
		return u.ID
	}
	return ""
}

// registerScenerySetRoutes:讀取不用登入;寫入要登入(網站 cookie、CLI token、遠端 MCP 都算),兒童模式中不行。
// 權限與配額在 store/scenerywrite.go。
func (s *Server) registerScenerySetRoutes(mux *http.ServeMux) {
	write := func(h func(http.ResponseWriter, *http.Request, store.SceneryActor)) http.HandlerFunc {
		return s.requireUser(s.parentOnly(func(w http.ResponseWriter, r *http.Request, u store.User) {
			if !s.sceneryWrite.allow(u.ID) {
				writeRateLimited(w)
				return
			}
			h(w, r, store.SceneryActor{ID: u.ID, Admin: s.cfg.OpenAdmin || s.isAdmin(u)})
		}))
	}
	mux.HandleFunc("GET /api/scenery-sets", s.handleScenerySetList)
	mux.HandleFunc("GET /api/scenery-sets/{ref}", s.handleScenerySet)
	mux.HandleFunc("POST /api/scenery-sets", write(s.handleScenerySetCreate))
	mux.HandleFunc("POST /api/scenery-sets/{id}/versions", write(s.handleScenerySetUpdate))
	mux.HandleFunc("PATCH /api/scenery-sets/{id}", write(s.handleScenerySetMeta))
}

// sceneryBody 讀寫入的請求,上限 1 MB(內容本身的上限在 store 檢查)。
func sceneryBody(w http.ResponseWriter, r *http.Request, v any) bool { return jsonBody(w, r, 1<<20, v) }

func hasJSONType(r *http.Request) bool {
	return strings.HasPrefix(r.Header.Get("Content-Type"), "application/json")
}

// sceneryWriteLimit 是每個使用者每分鐘可以寫場景組幾次(網站、CLI、MCP 合計;驗證內容要花 CPU)。
const sceneryWriteLimit = 30

func writeSceneryError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, store.ErrNotFound):
		writeError(w, http.StatusNotFound, "scenery_set_not_found", "找不到這個場景組")
	case errors.Is(err, store.ErrSceneryForbidden):
		writeError(w, http.StatusForbidden, "forbidden", err.Error())
	case errors.Is(err, store.ErrSceneryConflict):
		writeError(w, http.StatusConflict, "version_conflict", err.Error())
	case errors.Is(err, store.ErrSceneryQuota):
		writeError(w, http.StatusConflict, "scenery_quota", err.Error())
	case errors.Is(err, store.ErrInvalidScenery):
		writeError(w, http.StatusBadRequest, "invalid_scenery_set", err.Error())
	default:
		internalError(w, err)
	}
}

// POST /api/scenery-sets:{title, description?, visibility?, content}
func (s *Server) handleScenerySetCreate(w http.ResponseWriter, r *http.Request, actor store.SceneryActor) {
	var req struct {
		Title       string          `json:"title"`
		Description string          `json:"description"`
		Visibility  string          `json:"visibility"`
		Content     json.RawMessage `json:"content"`
	}
	if !sceneryBody(w, r, &req) {
		return
	}
	v, err := s.cfg.Store.CreateScenerySet(r.Context(), actor, store.SceneryNew{Title: req.Title, Description: req.Description, Visibility: req.Visibility, Content: req.Content})
	if err != nil {
		writeSceneryError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, v)
}

// POST /api/scenery-sets/{id}/versions:{baseVersion, content} 或 {baseVersion, patch}
func (s *Server) handleScenerySetUpdate(w http.ResponseWriter, r *http.Request, actor store.SceneryActor) {
	var req struct {
		BaseVersion int             `json:"baseVersion"`
		Content     json.RawMessage `json:"content"`
		Patch       json.RawMessage `json:"patch"`
	}
	if !sceneryBody(w, r, &req) {
		return
	}
	v, err := s.cfg.Store.UpdateScenerySet(r.Context(), actor, r.PathValue("id"), req.BaseVersion, req.Content, req.Patch)
	if err != nil {
		writeSceneryError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, v)
}

// PATCH /api/scenery-sets/{id}:{title?, description?, visibility?, archived?}
func (s *Server) handleScenerySetMeta(w http.ResponseWriter, r *http.Request, actor store.SceneryActor) {
	var req struct {
		Title       *string `json:"title"`
		Description *string `json:"description"`
		Visibility  *string `json:"visibility"`
		Archived    *bool   `json:"archived"`
	}
	if !sceneryBody(w, r, &req) {
		return
	}
	set, err := s.cfg.Store.SetScenerySetMeta(r.Context(), actor, r.PathValue("id"), store.SceneryMeta(req))
	if err != nil {
		writeSceneryError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, set)
}

// GET /api/scenery-sets:官方的,加上自己的(不帶內容)。
func (s *Server) handleScenerySetList(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Store == nil {
		writeError(w, http.StatusServiceUnavailable, "no_database", "課程資料還沒連上資料庫")
		return
	}
	sets, err := s.cfg.Store.ScenerySets(r.Context(), s.sceneryViewer(r))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal", "讀取場景組失敗")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"sets": sets})
}

// GET /api/scenery-sets/{id@版本}:版本內容不會改,官方的讓瀏覽器永久快取;私人的只給擁有者、不快取。
func (s *Server) handleScenerySet(w http.ResponseWriter, r *http.Request) {
	notFound := func() {
		writeError(w, http.StatusNotFound, "scenery_set_not_found", "找不到這個場景組")
	}
	m := scenerySetRef.FindStringSubmatch(r.PathValue("ref"))
	if m == nil {
		notFound()
		return
	}
	if s.cfg.Store == nil {
		writeError(w, http.StatusServiceUnavailable, "no_database", "課程資料還沒連上資料庫")
		return
	}
	version, _ := strconv.Atoi(m[2])
	v, err := s.cfg.Store.ScenerySetVersionOf(r.Context(), m[1], version, s.sceneryViewer(r))
	if errors.Is(err, store.ErrNotFound) {
		notFound()
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal", "讀取場景組失敗")
		return
	}
	if v.Visibility == store.ScenerySetOfficial {
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	} else {
		w.Header().Set("Cache-Control", "private, no-store")
	}
	writeJSON(w, http.StatusOK, v)
}
