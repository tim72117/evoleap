package api

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"net/mail"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/tim72117/evoleap/internal/auth"
	"github.com/tim72117/evoleap/internal/store"
)

// 登入狀態存在 HttpOnly cookie(內容是自家 JWT),前端 JS 讀不到 token;
// 前端與 API 同源,SameSite=Lax 擋掉跨站表單送出的請求。

const sessionCookie = "evoleap_session"

const minPasswordLen = 8

// sessionUser 是回給已登入使用者本人的資料:isAdmin 讓前端決定要不要顯示研發基地的入口,
// 真正的權限由伺服器每次請求判定(見 InternalAccess、requireAdmin)。
// google:這個帳號綁定了 Google 登入(會員空間顯示登入方式用)。
type sessionUser struct {
	store.User
	IsAdmin bool `json:"isAdmin"`
	Google  bool `json:"google"`
	// Password:帳號設了密碼(前端決定「設定密碼」要不要填目前密碼)
	Password bool `json:"password"`
}

type authResponse struct {
	User sessionUser `json:"user"`
}

func (s *Server) authBody(user store.User) authResponse {
	return authResponse{User: sessionUser{User: user, IsAdmin: s.isAdmin(user), Google: user.GoogleVerified, Password: user.HasPassword}}
}

// authEnabled 回報登入功能是否可用(有設定資料庫)。
func (s *Server) authEnabled() bool { return s.cfg.Store != nil && s.cfg.Signer != nil }

// requireAuth 在登入功能停用時回 503,避免對 nil Store 操作。
func (s *Server) requireAuth(h http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !s.authEnabled() {
			writeError(w, http.StatusServiceUnavailable, "auth_disabled", "登入功能尚未開放")
			return
		}
		h(w, r)
	}
}

func (s *Server) handleAuthConfig(w http.ResponseWriter, r *http.Request) {
	clientID := ""
	if s.authEnabled() {
		clientID = s.cfg.GoogleClientID
	}
	writeJSON(w, http.StatusOK, map[string]any{"enabled": s.authEnabled(), "googleClientId": clientID})
}

type registerRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
	Name     string `json:"name"`
}

func (s *Server) handleRegister(w http.ResponseWriter, r *http.Request) {
	var req registerRequest
	if !decode(w, r, &req) {
		return
	}
	email := store.NormalizeEmail(req.Email)
	if _, err := mail.ParseAddress(email); err != nil || strings.ContainsAny(email, " <>") || len(email) > store.MaxEmailLen {
		writeError(w, http.StatusBadRequest, "invalid_email", "Email 格式不正確")
		return
	}
	if utf8.RuneCountInString(req.Password) < minPasswordLen {
		writeError(w, http.StatusBadRequest, "weak_password", "密碼至少需要 8 個字元")
		return
	}
	name := strings.TrimSpace(req.Name)
	if name == "" {
		name = strings.SplitN(email, "@", 2)[0]
	}
	if msg := nameProblem(name); msg != "" {
		writeError(w, http.StatusBadRequest, "invalid_name", msg)
		return
	}
	hash, err := auth.HashPassword(req.Password)
	if err != nil {
		internalError(w, err)
		return
	}
	user, err := s.cfg.Store.CreatePasswordUser(r.Context(), email, name, hash)
	if errors.Is(err, store.ErrAlreadyExists) {
		writeError(w, http.StatusConflict, "email_taken", "這個 Email 已經註冊過，請直接登入")
		return
	}
	if err != nil {
		internalError(w, err)
		return
	}
	s.noteGuestLogin(r, store.LoginRegister)
	s.startSession(w, user)
}

// nameProblem 檢查顯示名稱(註冊與會員空間改名),沒問題回傳空字串,否則回傳給使用者看的訊息:
//   - 長度上限 store.MaxNameLen。
//   - 不能有控制字元(換行、tab、NUL,Postgres 不接受 NUL)與格式字元(零寬、方向控制如 U+202E),
//     避免名稱看起來是空白,或在後台會員清單倒著顯示來偽裝。
//   - 至少要有一個看得見的字(不能全是空白)。
//
// 前端 web/src/member/name.ts 照同樣的規則先檢查一次。
func nameProblem(name string) string {
	if utf8.RuneCountInString(name) > store.MaxNameLen {
		return "名稱最多 50 個字"
	}
	visible := false
	for _, r := range name {
		if unicode.IsControl(r) || unicode.Is(unicode.Cf, r) {
			return "名稱不能包含換行或看不見的特殊字元"
		}
		if !unicode.IsSpace(r) && !unicode.Is(unicode.Z, r) {
			visible = true
		}
	}
	if !visible {
		return "請輸入名稱"
	}
	return ""
}

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (s *Server) handleLogin(w http.ResponseWriter, r *http.Request) {
	var req loginRequest
	if !decode(w, r, &req) {
		return
	}
	if !s.allowLoginEmail(store.NormalizeEmail(req.Email)) {
		writeRateLimited(w)
		return
	}
	user, hash, err := s.cfg.Store.CredentialsByEmail(r.Context(), req.Email)
	if err != nil && !errors.Is(err, store.ErrNotFound) {
		internalError(w, err)
		return
	}
	// 帳號不存在、只綁 Google 沒有密碼、密碼錯誤都回同一個訊息,不透露帳號是否存在。
	if err != nil || hash == "" || auth.VerifyPassword(req.Password, hash) != nil {
		writeError(w, http.StatusUnauthorized, "invalid_credentials", "Email 或密碼不正確")
		return
	}
	s.noteGuestLogin(r, store.LoginSignIn)
	s.startSession(w, user)
}

type googleRequest struct {
	Credential string `json:"credential"`
}

func (s *Server) handleGoogle(w http.ResponseWriter, r *http.Request) {
	if s.cfg.GoogleClientID == "" {
		writeError(w, http.StatusNotFound, "google_disabled", "目前未開放 Google 登入")
		return
	}
	var req googleRequest
	if !decode(w, r, &req) {
		return
	}
	verify := s.cfg.VerifyGoogle
	if verify == nil {
		verify = auth.VerifyGoogleToken
	}
	id, err := verify(r.Context(), req.Credential, s.cfg.GoogleClientID)
	if err != nil {
		writeError(w, http.StatusUnauthorized, "invalid_google_token", "Google 登入驗證失敗，請再試一次")
		return
	}
	user, err := s.cfg.Store.UpsertGoogleUser(r.Context(), id.Sub, id.Email, id.EmailVerified, id.Name)
	if errors.Is(err, store.ErrGoogleEmailUnverified) {
		writeError(w, http.StatusForbidden, "google_email_unverified", "這個 Google 帳號的 Email 尚未驗證，請先到 Google 完成驗證，或改用其他帳號")
		return
	}
	if errors.Is(err, store.ErrAlreadyExists) {
		writeError(w, http.StatusConflict, "google_retry", "登入時發生衝突，請再試一次")
		return
	}
	if errors.Is(err, store.ErrGoogleConflict) {
		writeError(w, http.StatusConflict, "google_conflict", "這個 Email 已經綁定另一個 Google 帳號")
		return
	}
	if err != nil {
		internalError(w, err)
		return
	}
	s.noteGuestLogin(r, store.LoginGoogle)
	s.startSession(w, user)
}

func (s *Server) handleLogout(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, s.cookie("", -1))
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleMe(w http.ResponseWriter, r *http.Request) {
	// 未登入不是錯誤(訪客瀏覽是常態),回 200 + user: null,避免瀏覽器主控台每頁都記一筆 401。
	user, ok := s.currentUser(r)
	if !ok {
		// 本機 -open-studio -open-me(Cloud Run 上 -open-studio 會拒絕啟動):沒登入也回一個本機管理員,前端才會顯示草稿與未公開的課。
		// 只影響這個回應的畫面旗標;沒有建立登入 cookie,其他 API 的權限判斷不變
		if s.cfg.OpenMe {
			writeJSON(w, http.StatusOK, authResponse{User: sessionUser{User: store.User{ID: "open-studio", Email: "open-studio@localhost", Name: "本機管理員"}, IsAdmin: true}})
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"user": nil})
		return
	}
	writeJSON(w, http.StatusOK, s.authBody(user))
}

// currentUser 從登入 cookie(網站登入的 JWT)取得目前使用者;沒有 cookie 時看 Authorization: Bearer,
// 只接受 evoleap CLI 的 token(資料庫裡的隨機字串,可撤銷,見 store/clitokens.go)。
// token 無效、已撤銷、過期或使用者已不存在時回傳 false。Bearer 只能由呼叫端自己帶上,別的網站無法讓瀏覽器代送,不會有 CSRF 的問題。
func (s *Server) currentUser(r *http.Request) (store.User, bool) {
	if !s.authEnabled() {
		return store.User{}, false
	}
	// 後端遠端 MCP 的行程內呼叫(mcplive.go)已經驗過權杖,把使用者放在 context 帶進來;這個 key 外面的請求放不進去
	if u, ok := r.Context().Value(mcpUserKey{}).(store.User); ok {
		return u, true
	}
	c, err := r.Cookie(sessionCookie)
	if err != nil {
		token := bearerCliToken(r)
		if token == "" {
			return store.User{}, false
		}
		user, err := s.cfg.Store.UserByCliToken(r.Context(), token)
		return user, err == nil
	}
	token := c.Value
	claims, err := s.cfg.Signer.Verify(token)
	if err != nil {
		return store.User{}, false
	}
	user, err := s.cfg.Store.UserByID(r.Context(), claims.Sub)
	if err != nil || claims.Iat < user.SessionsValidAfter {
		return store.User{}, false
	}
	return user, true
}

// bearerCliToken 回傳 Authorization: Bearer 帶的 evoleap CLI token;沒帶或不是 CLI token 時回空字串
func bearerCliToken(r *http.Request) string {
	token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	if token = strings.TrimSpace(token); !ok || !store.IsCliToken(token) {
		return ""
	}
	return token
}

func (s *Server) startSession(w http.ResponseWriter, user store.User) {
	token, err := s.cfg.Signer.Sign(user.ID)
	if err != nil {
		internalError(w, err)
		return
	}
	http.SetCookie(w, s.cookie(token, int(s.cfg.Signer.TTL().Seconds())))
	writeJSON(w, http.StatusOK, s.authBody(user))
}

func (s *Server) cookie(value string, maxAge int) *http.Cookie {
	return &http.Cookie{
		Name:     sessionCookie,
		Value:    value,
		Path:     "/",
		MaxAge:   maxAge,
		HttpOnly: true,
		Secure:   s.cfg.SecureCookie,
		SameSite: http.SameSiteLaxMode,
	}
}

// decode 讀取 JSON 請求本文(上限 64KB);失敗時已寫出 400。
func decode(w http.ResponseWriter, r *http.Request, v any) bool {
	if !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
		writeError(w, http.StatusUnsupportedMediaType, "json_required", "請以 JSON 送出")
		return false
	}
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	if err := json.NewDecoder(r.Body).Decode(v); err != nil {
		writeError(w, http.StatusBadRequest, "bad_request", "請求格式不正確")
		return false
	}
	return true
}

func internalError(w http.ResponseWriter, err error) {
	log.Printf("api: %v", err)
	writeError(w, http.StatusInternalServerError, "internal", "伺服器發生錯誤，請稍後再試")
}

// noteGuestLogin:這個瀏覽器之前以訪客身分打開過登入頁,就在那筆紀錄記下登入／註冊成功(訪客漏斗用,只記結果,不記帳號)。
// 登入後前端就不能再回報訪客紀錄,所以在這裡記;記不起來不影響登入。
func (s *Server) noteGuestLogin(r *http.Request, outcome string) {
	id := guestID(r)
	if id == "" || s.cfg.Store == nil {
		return
	}
	if err := s.cfg.Store.NoteGuestLogin(r.Context(), id, outcome); err != nil {
		log.Printf("guest login note: %v", err)
	}
}
