package api

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"slices"

	"github.com/tim72117/evoleap/internal/store"
)

// 腳本草稿與發布的管理 API(見 store/scriptdrafts.go)。

func writeDraftError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, store.ErrDraftNotFound):
		writeError(w, http.StatusNotFound, "not_found", "找不到草稿")
	case errors.Is(err, store.ErrDraftConflict):
		writeError(w, http.StatusConflict, "draft_conflict", err.Error())
	default:
		writeCourseDataError(w, err)
	}
}

func (s *Server) handleScriptDrafts(w http.ResponseWriter, r *http.Request, _ store.User) {
	drafts, err := s.cfg.Store.ScriptDrafts(r.Context())
	if err != nil {
		internalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"drafts": drafts})
}

func (s *Server) handleScriptDraftGet(w http.ResponseWriter, r *http.Request, _ store.User) {
	content, err := s.cfg.Store.ScriptDraftContent(r.Context(), r.PathValue("path"))
	if err != nil {
		writeDraftError(w, err)
		return
	}
	w.Header().Set("Cache-Control", "private, no-store")
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	_, _ = w.Write([]byte(content))
}

// by-id 版:先把 script id 換成草稿路徑,其餘照路徑版處理。
func (s *Server) draftPathFromID(w http.ResponseWriter, r *http.Request) (string, bool) {
	path, err := s.cfg.Store.DraftPathByID(r.Context(), r.PathValue("scriptId"))
	if err != nil {
		writeDraftError(w, err)
		return "", false
	}
	return path, true
}

func (s *Server) handleScriptDraftGetByID(w http.ResponseWriter, r *http.Request, u store.User) {
	path, ok := s.draftPathFromID(w, r)
	if !ok {
		return
	}
	r.SetPathValue("path", path)
	s.handleScriptDraftGet(w, r, u)
}

func (s *Server) handleScriptDraftDropByID(w http.ResponseWriter, r *http.Request, _ store.User) {
	id := r.PathValue("scriptId")
	path, err := s.cfg.Store.DropScriptDraftByID(r.Context(), id)
	if err != nil {
		writeDraftError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"dropped": path, "scriptId": id})
}

func (s *Server) handleScriptDraftPut(w http.ResponseWriter, r *http.Request, user store.User) {
	body, err := io.ReadAll(io.LimitReader(r.Body, maxScriptBytes+1))
	if err != nil {
		writeError(w, http.StatusBadRequest, "bad_request", "讀不到內容")
		return
	}
	if len(body) > maxScriptBytes {
		writeError(w, http.StatusRequestEntityTooLarge, "too_large", "腳本超過 2MB")
		return
	}
	q := r.URL.Query()
	draft, err := s.cfg.Store.PutScriptDraft(r.Context(), user.Email, r.PathValue("path"), q.Get("course"), q.Get("lesson"), body)
	if err != nil {
		writeDraftError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, draft)
}

func (s *Server) handleScriptDraftDrop(w http.ResponseWriter, r *http.Request, _ store.User) {
	path := r.PathValue("path")
	if err := s.cfg.Store.DropScriptDraft(r.Context(), path); err != nil {
		writeDraftError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"dropped": path})
}

func (s *Server) handleScriptPublish(w http.ResponseWriter, r *http.Request, user store.User) {
	var req struct {
		Paths []string `json:"paths"`
		IDs   []string `json:"ids"`
		Force bool     `json:"force"`
	}
	if json.NewDecoder(r.Body).Decode(&req) != nil || len(req.Paths)+len(req.IDs) == 0 {
		writeError(w, http.StatusBadRequest, "bad_request", "要給 ids(script id)或 paths")
		return
	}
	if len(req.IDs) > 0 {
		byID, err := s.cfg.Store.DraftPathsByIDs(r.Context(), req.IDs)
		if err != nil {
			writeDraftError(w, err)
			return
		}
		for _, p := range byID {
			if !slices.Contains(req.Paths, p) {
				req.Paths = append(req.Paths, p)
			}
		}
	}
	published, err := s.cfg.Store.PublishScriptDrafts(r.Context(), user.Email, req.Paths, req.Force)
	if err != nil {
		writeDraftError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"published": published})
}

func (s *Server) handleAdminScriptDelete(w http.ResponseWriter, r *http.Request, user store.User) {
	force := r.URL.Query().Get("force") == "1" || r.URL.Query().Get("force") == "true"
	var err error
	deleted := map[string]any{}
	if id := r.PathValue("scriptId"); id != "" {
		err = s.cfg.Store.DeleteScriptByID(r.Context(), user.Email, id, force)
		deleted["deleted"] = id
	} else {
		path := r.PathValue("path")
		err = s.cfg.Store.DeleteScript(r.Context(), user.Email, path, force)
		deleted["deleted"] = path
	}
	switch {
	case errors.Is(err, store.ErrScriptFileNotFound):
		writeError(w, http.StatusNotFound, "not_found", "找不到這個腳本")
	case err != nil:
		writeCourseDataError(w, err)
	default:
		writeJSON(w, http.StatusOK, deleted)
	}
}
