package api

import (
	"errors"
	"net/http"
	"unicode/utf8"

	"github.com/tim72117/evoleap/internal/auth"
	"github.com/tim72117/evoleap/internal/store"
)

type passwordSetRequest struct {
	// Current 是目前的密碼:帳號已經有密碼時一定要填(只用 Google 登入、還沒設過密碼的帳號不用)。
	Current string `json:"currentPassword"`
	New     string `json:"newPassword"`
}

// handlePasswordSet 讓登入中的使用者設定或更換自己的密碼,Google 帳號也可以。
// 設完之後 Google 與 Email 加密碼兩種方式都能登入;其他裝置先前的登入 cookie 會失效,目前這個連線會換發新的 cookie。
func (s *Server) handlePasswordSet(w http.ResponseWriter, r *http.Request, user store.User) {
	var req passwordSetRequest
	if !decode(w, r, &req) {
		return
	}
	if utf8.RuneCountInString(req.New) < minPasswordLen {
		writeError(w, http.StatusBadRequest, "weak_password", "密碼至少需要 8 個字元")
		return
	}
	_, hash, err := s.cfg.Store.CredentialsByEmail(r.Context(), user.Email)
	if err != nil {
		internalError(w, err)
		return
	}
	if hash != "" && !s.allowLoginEmail("pwset:"+user.ID) {
		// 驗證目前密碼也算猜密碼:依帳號限流(與登入共用額度設定),不分來源 IP。
		writeRateLimited(w)
		return
	}
	if hash != "" && auth.VerifyPassword(req.Current, hash) != nil {
		writeError(w, http.StatusForbidden, "wrong_current_password", "目前的密碼不正確")
		return
	}
	newHash, err := auth.HashPassword(req.New)
	if err != nil {
		internalError(w, err)
		return
	}
	if err := s.cfg.Store.SetUserPassword(r.Context(), user.ID, newHash); err != nil {
		if errors.Is(err, store.ErrNotFound) {
			writeError(w, http.StatusUnauthorized, "unauthorized", "請重新登入")
			return
		}
		internalError(w, err)
		return
	}
	token, err := s.cfg.Signer.Sign(user.ID)
	if err != nil {
		internalError(w, err)
		return
	}
	http.SetCookie(w, s.cookie(token, int(s.cfg.Signer.TTL().Seconds())))
	w.WriteHeader(http.StatusNoContent)
}
