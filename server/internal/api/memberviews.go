package api

import (
	"errors"
	"net/http"

	"github.com/tim72117/evoleap/internal/store"
)

// 會員每次造訪的明細(member_views,只給登入的會員;訪客端點見 guest.go,不和訪客代號產生關聯):
//   POST /api/member/views      打開一課時記一筆,回 {"id"};body 同 /api/guest/views(lesson、lang、from)
//   PUT  /api/member/views/{id} 回報累計播放時間、前景時間、載入時間或錯誤、足跡;body 同 /api/guest/views/{id},驗證與只增不減的規則共用
// 兒童模式(kids cookie)的造訪也記在這裡,user_id 是家長帳號、child_id 是孩子。
// 限流:每位會員每分鐘 memberOpenLimit 次「打開」(和訪客一樣只在有設定 AuthRateLimit 時啟用)。

const memberOpenLimit = 60

func (s *Server) handleMemberViewOpen(w http.ResponseWriter, r *http.Request, user store.User) {
	req, meta, ok := decodeViewOpen(w, r)
	if !ok {
		return
	}
	if s.memberOpen != nil && !s.memberOpen.allow(user.ID) {
		writeRateLimited(w)
		return
	}
	childID := ""
	if child, kids := s.kidsChild(r, user, true); kids {
		childID = child.ID
	}
	id, err := s.cfg.Store.OpenMemberView(r.Context(), user.ID, childID, req.Lesson, meta)
	if err != nil {
		internalError(w, err)
		return
	}
	s.pruneViews(r)
	writeJSON(w, http.StatusOK, map[string]any{"id": id})
}

func (s *Server) handleMemberViewWatch(w http.ResponseWriter, r *http.Request, user store.User) {
	rep, ok := decodeViewReport(w, r)
	if !ok {
		return
	}
	err := s.cfg.Store.ReportMemberView(r.Context(), user.ID, r.PathValue("id"), rep)
	if errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not_found", "找不到這筆紀錄")
		return
	}
	if err != nil {
		internalError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// handleAdminUserViews 回傳單一會員最近的造訪明細(最近打開的在前,最多 100 筆)。
func (s *Server) handleAdminUserViews(w http.ResponseWriter, r *http.Request, _ store.User) {
	id := r.PathValue("id")
	if _, err := s.cfg.Store.UserByID(r.Context(), id); errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not_found", "找不到這位使用者")
		return
	} else if err != nil {
		internalError(w, err)
		return
	}
	views, err := s.cfg.Store.MemberViews(r.Context(), id, 100)
	if err != nil {
		internalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"views": views})
}
