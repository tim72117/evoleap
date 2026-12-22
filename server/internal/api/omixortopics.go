package api

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"

	"github.com/tim72117/evoleap/internal/store"
)

// 研發基地「Omixor 題材時間軸」的資料:內容衍生自私人對話,不放進公開的程式碼庫,只存在資料庫(studio_blobs),僅管理員可讀寫。

const omixorTopicsBlob = "omixor-topics"

// handleOmixorTopicsGet 回傳整份題材 JSON;還沒上傳回 404 not_uploaded。
func (s *Server) handleOmixorTopicsGet(w http.ResponseWriter, r *http.Request, _ store.User) {
	if s.cfg.Store == nil {
		writeError(w, http.StatusServiceUnavailable, "no_store", "沒有設定資料庫")
		return
	}
	body, _, err := s.cfg.Store.StudioBlob(r.Context(), omixorTopicsBlob)
	if errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not_uploaded", "資料尚未上傳")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal", "讀取失敗")
		return
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	io.WriteString(w, body)
}

// handleOmixorTopicsPut 以請求內容(必須是合法 JSON,上限 store.StudioBlobMaxBytes)覆蓋整份題材。
func (s *Server) handleOmixorTopicsPut(w http.ResponseWriter, r *http.Request, _ store.User) {
	if s.cfg.Store == nil {
		writeError(w, http.StatusServiceUnavailable, "no_store", "沒有設定資料庫")
		return
	}
	data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, store.StudioBlobMaxBytes))
	if err != nil {
		writeError(w, http.StatusRequestEntityTooLarge, "too_large", "內容太大")
		return
	}
	if !json.Valid(data) {
		writeError(w, http.StatusBadRequest, "bad_json", "不是合法的 JSON")
		return
	}
	if err := s.cfg.Store.SetStudioBlob(r.Context(), omixorTopicsBlob, string(data)); err != nil {
		writeError(w, http.StatusInternalServerError, "internal", "寫入失敗")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "bytes": len(data)})
}
