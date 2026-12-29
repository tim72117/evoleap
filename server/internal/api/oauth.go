package api

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"log"
	"net"
	"net/http"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode"

	"github.com/tim72117/evoleap/internal/store"
)

// 遠端 MCP(mcp.go)的 OAuth 授權,依 MCP authorization 規格:資源與授權伺服器是同一台。
// 本機與正式機都可以開(Config.MCP;Cloud Run 上要設 MCPPublicURL 才開,main.go)。基底網址(issuer、resource、redirect/Origin 比對用)只有兩種來源:
//   - 預設:請求的 Host 是本機位址(localhost、127.0.0.1、::1)才接受,網址就是 http(s)://那個 Host;
//   - 明確設定 Config.MCPPublicURL(-mcp-public-url 或環境變數 EVOLEAP_MCP_PUBLIC_URL,一定是 https):
//     請求的 Host 與它完全相符就用它當基底網址,不相符時仍只接受本機位址,其餘一律 403。
//     Cloud Run(Config.CloudRun):只認這個設定值,連本機位址也 403。r.TLS、X-Forwarded-* 完全不看(TLS 在 Google 前端終止,
//     Host 以前端轉來的為準;基底網址永遠是設定值,不從請求推出),Origin 必須逐字等於基底網址。
//
// 授權碼與權杖都綁 resource = 基底網址 + "/mcp"(audience),不同基底網址發的權杖不能互用。
// /mcp 只認這裡發的 OAuth access token,不收 evoleap login 的 CLI 權杖。
//
//	GET  /.well-known/oauth-protected-resource[/mcp]   RFC 9728
//	GET  /.well-known/oauth-authorization-server       RFC 8414
//	POST /oauth/register                               RFC 7591 動態註冊(公開用戶端)
//	     /connect/mcp                                  同意頁(前端 web/src/auth/McpConnectPage.tsx),要網站登入
//	GET  /api/oauth/authorize                          同意頁讀要求內容與 CSRF token(不會發任何東西)
//	POST /api/oauth/authorize                          送出同意或拒絕,回傳要導回的網址
//	POST /oauth/token                                  authorization_code(PKCE S256)、refresh_token(輪替)
//	POST /oauth/revoke                                 RFC 7009
//	GET/DELETE /api/oauth/connections[/{id}]           使用者看、撤銷自己授權過的連線
//
// 發出的權杖只有 /mcp 認得(store.UserByOAuthAccess);currentUser 不讀它,所以打不了其他 API。
// 這裡沒有任何 CORS 標頭;權杖、授權碼、請求內容都不寫進 log。

const (
	oauthScope       = "git-sandbox"
	oauthConsentPath = "/connect/mcp"
	oauthCSRFTTL     = 10 * time.Minute
	oauthMaxBody     = 8 << 10
	// 一次最多註冊幾個 redirect_uri(Gemini 一次送 6 個 Google 中繼網址)
	maxRedirectURIs = 10
	// state 最長(Gemini 的 state 是一長串加密內容,超過 1000 字)
	maxStateLen = 4096

	// 每個來源 IP 每分鐘的次數(不看 AuthRateLimit,本機也限)
	oauthRegisterLimit = 10
	oauthTokenLimit    = 30
	oauthConsentLimit  = 60
)

// publicBase 回傳這個請求所用的本機網址(例如 http://localhost:8190)。Host 不是本機位址就回 false:
// 擋 DNS rebinding,也避免 metadata、redirect 被偽造的 Host 帶走。
func (s *Server) publicBase(r *http.Request) (string, bool) {
	// 啟動時指定的對外網址:代理(tailscale serve、Cloud Run 前端)在前面做 TLS,到這裡是 http,所以照設定值回,不看 r.TLS
	if u, err := url.Parse(s.cfg.MCPPublicURL); err == nil && u.Host != "" && strings.EqualFold(r.Host, u.Host) {
		return "https://" + u.Host, true
	}
	if s.cfg.CloudRun {
		return "", false
	}
	host := r.Host
	if h, _, err := net.SplitHostPort(host); err == nil {
		host = h
	}
	host = strings.Trim(host, "[]")
	if !isLoopbackHost(host) {
		return "", false
	}
	if r.TLS != nil {
		return "https://" + r.Host, true
	}
	return "http://" + r.Host, true
}

func isLoopbackHost(h string) bool { return h == "localhost" || h == "127.0.0.1" || h == "::1" }

// local 包住遠端 MCP 的端點:沒啟用回 404,登入功能停用回 503,Host 不是本機回 403,超過限流回 429。
func (s *Server) local(limit *rateLimiter, h func(w http.ResponseWriter, r *http.Request, base string)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !s.cfg.MCP {
			http.NotFound(w, r)
			return
		}
		if !s.authEnabled() {
			writeError(w, http.StatusServiceUnavailable, "auth_disabled", "登入功能尚未開放")
			return
		}
		base, ok := s.publicBase(r)
		if !ok {
			writeError(w, http.StatusForbidden, "local_only", "這個網址不能使用遠端 MCP")
			return
		}
		if limit != nil && !limit.allow(clientIP(r)) {
			writeRateLimited(w)
			return
		}
		h(w, r, base)
	}
}

// MCPRoutes 是 /api 之外的路由:/mcp、/.well-known/、/oauth/。
func (s *Server) MCPRoutes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/mcp", s.local(s.mcpIP, s.handleMCP))
	mux.HandleFunc("GET /.well-known/oauth-protected-resource", s.local(nil, s.handleResourceMetadata))
	mux.HandleFunc("GET /.well-known/oauth-protected-resource/mcp", s.local(nil, s.handleResourceMetadata))
	mux.HandleFunc("GET /.well-known/oauth-authorization-server", s.local(nil, s.handleServerMetadata))
	mux.HandleFunc("POST /oauth/register", s.local(s.oauthRegisterIP, s.handleOAuthRegister))
	mux.HandleFunc("POST /oauth/token", s.local(s.oauthTokenIP, s.handleOAuthToken))
	mux.HandleFunc("POST /oauth/revoke", s.local(s.oauthTokenIP, s.handleOAuthRevoke))
	return mux
}

func (s *Server) handleResourceMetadata(w http.ResponseWriter, _ *http.Request, base string) {
	writeJSON(w, http.StatusOK, map[string]any{
		"resource":                 base + "/mcp",
		"resource_name":            "evoleap Git 練習場",
		"authorization_servers":    []string{base},
		"scopes_supported":         []string{oauthScope},
		"bearer_methods_supported": []string{"header"},
	})
}

func (s *Server) handleServerMetadata(w http.ResponseWriter, _ *http.Request, base string) {
	writeJSON(w, http.StatusOK, map[string]any{
		"issuer":                                         base,
		"authorization_endpoint":                         base + oauthConsentPath,
		"token_endpoint":                                 base + "/oauth/token",
		"registration_endpoint":                          base + "/oauth/register",
		"revocation_endpoint":                            base + "/oauth/revoke",
		"response_types_supported":                       []string{"code"},
		"response_modes_supported":                       []string{"query"},
		"grant_types_supported":                          []string{"authorization_code", "refresh_token"},
		"code_challenge_methods_supported":               []string{"S256"},
		"token_endpoint_auth_methods_supported":          []string{"none"},
		"revocation_endpoint_auth_methods_supported":     []string{"none"},
		"scopes_supported":                               []string{oauthScope},
		"authorization_response_iss_parameter_supported": true,
	})
}

func oauthError(w http.ResponseWriter, status int, code, description string) {
	writeJSON(w, status, map[string]string{"error": code, "error_description": description})
}

// validRedirectURI:只收 https,或本機位址的 http;不能有 fragment、帳號密碼、空白或控制字元。
func validRedirectURI(raw string) bool {
	if raw == "" || len(raw) > 500 || strings.Contains(raw, "#") || strings.Contains(raw, `\`) ||
		strings.IndexFunc(raw, func(r rune) bool { return r <= ' ' || r >= 0x7f }) >= 0 {
		return false
	}
	u, err := url.Parse(raw)
	if err != nil || u.Opaque != "" || u.User != nil || u.Hostname() == "" {
		return false
	}
	return u.Scheme == "https" || (u.Scheme == "http" && isLoopbackHost(u.Hostname()))
}

// cleanClientName:用戶端自己報的名稱,拿掉控制與格式字元、限長度。
func cleanClientName(name string) string {
	name = strings.TrimSpace(strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || unicode.Is(unicode.Cf, r) {
			return -1
		}
		return r
	}, name))
	if r := []rune(name); len(r) > 60 {
		name = string(r[:60])
	}
	if name == "" {
		return "未命名的工具"
	}
	return name
}

func (s *Server) handleOAuthRegister(w http.ResponseWriter, r *http.Request, _ string) {
	// 只收 JSON:其他網站的網頁要送 JSON 得先過 preflight,而這裡沒開 CORS
	if !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
		oauthError(w, http.StatusUnsupportedMediaType, "invalid_client_metadata", "Content-Type must be application/json")
		return
	}
	var req struct {
		ClientName   string   `json:"client_name"`
		RedirectURIs []string `json:"redirect_uris"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, oauthMaxBody)).Decode(&req); err != nil {
		log.Printf("oauth register 400 invalid JSON: %v (ua=%q ct=%q len=%d)", err, r.UserAgent(), r.Header.Get("Content-Type"), r.ContentLength)
		oauthError(w, http.StatusBadRequest, "invalid_client_metadata", "invalid JSON")
		return
	}
	if len(req.RedirectURIs) == 0 || len(req.RedirectURIs) > maxRedirectURIs || slices.ContainsFunc(req.RedirectURIs, func(u string) bool { return !validRedirectURI(u) }) {
		log.Printf("oauth register 400 invalid redirect_uris: n=%d uris=%q (ua=%q)", len(req.RedirectURIs), req.RedirectURIs, r.UserAgent())
		oauthError(w, http.StatusBadRequest, "invalid_redirect_uri", "1-10 redirect_uris; https, or http on localhost / 127.0.0.1 / [::1]; no fragment")
		return
	}
	c, err := s.cfg.Store.CreateOAuthClient(r.Context(), cleanClientName(req.ClientName), req.RedirectURIs)
	if errors.Is(err, store.ErrOAuthClientLimit) {
		oauthError(w, http.StatusTooManyRequests, "temporarily_unavailable", "too many registered clients")
		return
	}
	if err != nil {
		internalError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{
		"client_id":                  c.ID,
		"client_id_issued_at":        c.CreatedAt.Unix(),
		"client_name":                c.Name,
		"redirect_uris":              c.RedirectURIs,
		"grant_types":                []string{"authorization_code", "refresh_token"},
		"response_types":             []string{"code"},
		"token_endpoint_auth_method": "none",
		"scope":                      oauthScope,
	})
}

// authorizeParams 是授權要求(同意頁網址上的參數)。
type authorizeParams struct {
	ResponseType        string `json:"response_type"`
	ClientID            string `json:"client_id"`
	RedirectURI         string `json:"redirect_uri"`
	CodeChallenge       string `json:"code_challenge"`
	CodeChallengeMethod string `json:"code_challenge_method"`
	State               string `json:"state"`
	Resource            string `json:"resource"`
}

// validPKCE:code_verifier 是 43–128 個 unreserved 字元;S256 的 challenge 固定 43 個。
func validPKCE(s string, min, max int) bool {
	return len(s) >= min && len(s) <= max && strings.IndexFunc(s, func(r rune) bool {
		return !(r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z' || r >= '0' && r <= '9' || strings.ContainsRune("-._~", r))
	}) < 0
}

func sameResource(got, base string) bool { return strings.TrimSuffix(got, "/") == base+"/mcp" }

// checkAuthorize 檢查授權要求;失敗時已寫出錯誤(不導向任何地方,訊息顯示在同意頁)。
func (s *Server) checkAuthorize(w http.ResponseWriter, r *http.Request, base string, p authorizeParams) (store.OAuthClient, bool) {
	fail := func(message string) (store.OAuthClient, bool) {
		writeError(w, http.StatusBadRequest, "invalid_authorize", message)
		return store.OAuthClient{}, false
	}
	c, err := s.cfg.Store.OAuthClientByID(r.Context(), p.ClientID)
	if errors.Is(err, store.ErrNotFound) {
		return fail("這個連線要求的用戶端沒有註冊過。請回到你的 AI 工具重新連線。")
	}
	if err != nil {
		internalError(w, err)
		return store.OAuthClient{}, false
	}
	switch {
	case !slices.Contains(c.RedirectURIs, p.RedirectURI) || !validRedirectURI(p.RedirectURI):
		return fail("回呼網址和註冊的不一樣,已拒絕。")
	case p.ResponseType != "code":
		return fail("只支援 authorization code 流程。")
	case p.CodeChallengeMethod != "S256" || !validPKCE(p.CodeChallenge, 43, 43):
		return fail("這個工具沒有使用 PKCE(S256),已拒絕。")
	case len(p.State) > maxStateLen:
		return fail("state 太長。")
	case p.Resource != "" && !sameResource(p.Resource, base):
		return fail("要求授權的資源不是這個網站的練習場。請確認 AI 工具填的網址和目前網站的位址一致。")
	}
	return c, true
}

// consentUser 只認網站的登入 cookie(CLI token、OAuth 權杖、-open-studio 的匿名身分都不行);兒童模式中不能授權或撤銷。
func (s *Server) consentUser(h func(http.ResponseWriter, *http.Request, string, store.User)) http.HandlerFunc {
	return s.local(s.oauthConsentIP, func(w http.ResponseWriter, r *http.Request, base string) {
		s.requireSiteUser(s.parentOnly(func(w http.ResponseWriter, r *http.Request, user store.User) {
			h(w, r, base, user)
		}))(w, r)
	})
}

// sameOrigin:瀏覽器送來的 Origin 要是這個網站自己(localhost 的其他埠也算跨站)。
func sameOrigin(r *http.Request, base string) bool { return r.Header.Get("Origin") == base }

// csrfToken 綁這次登入、使用者與整個授權要求,只有同源的同意頁讀得到。
func (s *Server) csrfToken(r *http.Request, user store.User, p authorizeParams, expires int64) string {
	session := ""
	if c, err := r.Cookie(sessionCookie); err == nil {
		session = c.Value
	}
	body, _ := json.Marshal([]any{session, user.ID, p, expires})
	mac := hmac.New(sha256.New, s.csrfKey)
	mac.Write(body)
	return strconv.FormatInt(expires, 10) + "." + base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func (s *Server) handleAuthorizeGet(w http.ResponseWriter, r *http.Request, base string, user store.User) {
	q := r.URL.Query()
	p := authorizeParams{
		ResponseType: q.Get("response_type"), ClientID: q.Get("client_id"), RedirectURI: q.Get("redirect_uri"),
		CodeChallenge: q.Get("code_challenge"), CodeChallengeMethod: q.Get("code_challenge_method"),
		State: q.Get("state"), Resource: q.Get("resource"),
	}
	c, ok := s.checkAuthorize(w, r, base, p)
	if !ok {
		return
	}
	u, _ := url.Parse(p.RedirectURI)
	writeJSON(w, http.StatusOK, map[string]any{
		"clientName": c.Name, "redirectHost": u.Host, "email": user.Email, "name": user.Name,
		// 用戶端是自行註冊、沒有驗證過;loopback 轉址標為本機應用程式;管理員要多一道確認
		"verified": false, "local": isLoopbackHost(u.Hostname()), "isAdmin": s.isAdmin(user),
		"csrf": s.csrfToken(r, user, p, time.Now().Add(oauthCSRFTTL).Unix()),
	})
}

func (s *Server) handleAuthorizePost(w http.ResponseWriter, r *http.Request, base string, user store.User) {
	if !sameOrigin(r, base) {
		writeError(w, http.StatusForbidden, "bad_origin", "只能從這個網站的同意頁送出")
		return
	}
	var req struct {
		authorizeParams
		CSRF    string `json:"csrf"`
		Approve bool   `json:"approve"`
		// AdminConfirm:管理員同意時必須明確確認信任這個應用程式與轉址網域
		AdminConfirm bool `json:"admin_confirm"`
	}
	if !decode(w, r, &req) {
		return
	}
	p := req.authorizeParams
	exp, _, _ := strings.Cut(req.CSRF, ".")
	expires, err := strconv.ParseInt(exp, 10, 64)
	if err != nil || time.Now().Unix() > expires || !hmac.Equal([]byte(req.CSRF), []byte(s.csrfToken(r, user, p, expires))) {
		writeError(w, http.StatusForbidden, "bad_csrf", "同意頁已過期,請重新整理後再按一次")
		return
	}
	if _, ok := s.checkAuthorize(w, r, base, p); !ok {
		return
	}
	if req.Approve && s.isAdmin(user) && !req.AdminConfirm {
		writeError(w, http.StatusBadRequest, "admin_confirm_required", "管理員授權前,請先勾選確認這個應用程式與網域是你信任的")
		return
	}
	target, err := url.Parse(p.RedirectURI)
	if err != nil {
		internalError(w, err)
		return
	}
	q := target.Query()
	if req.Approve {
		code, err := s.cfg.Store.CreateOAuthCode(r.Context(), store.OAuthCodeRequest{
			ClientID: p.ClientID, UserID: user.ID, RedirectURI: p.RedirectURI, Challenge: p.CodeChallenge, Resource: base + "/mcp",
		})
		if err != nil {
			internalError(w, err)
			return
		}
		q.Set("code", code)
	} else {
		q.Set("error", "access_denied")
	}
	if p.State != "" {
		q.Set("state", p.State)
	}
	q.Set("iss", base)
	target.RawQuery = q.Encode()
	writeJSON(w, http.StatusOK, map[string]string{"redirect": target.String()})
}

// oauthForm 讀 application/x-www-form-urlencoded 的本文(只看本文,不看網址參數)。
func oauthForm(w http.ResponseWriter, r *http.Request) (url.Values, bool) {
	if !strings.HasPrefix(r.Header.Get("Content-Type"), "application/x-www-form-urlencoded") {
		oauthError(w, http.StatusUnsupportedMediaType, "invalid_request", "Content-Type must be application/x-www-form-urlencoded")
		return nil, false
	}
	r.Body = http.MaxBytesReader(w, r.Body, oauthMaxBody)
	if err := r.ParseForm(); err != nil {
		oauthError(w, http.StatusBadRequest, "invalid_request", "invalid form")
		return nil, false
	}
	return r.PostForm, true
}

func (s *Server) handleOAuthToken(w http.ResponseWriter, r *http.Request, base string) {
	w.Header().Set("Pragma", "no-cache")
	form, ok := oauthForm(w, r)
	if !ok {
		return
	}
	clientID, resource := form.Get("client_id"), form.Get("resource")
	if _, err := s.cfg.Store.OAuthClientByID(r.Context(), clientID); errors.Is(err, store.ErrNotFound) {
		oauthError(w, http.StatusUnauthorized, "invalid_client", "unknown client_id")
		return
	} else if err != nil {
		internalError(w, err)
		return
	}
	if resource != "" {
		if !sameResource(resource, base) {
			oauthError(w, http.StatusBadRequest, "invalid_target", "unknown resource")
			return
		}
		resource = base + "/mcp"
	}
	var tokens store.OAuthTokens
	var err error
	switch form.Get("grant_type") {
	case "authorization_code":
		code, verifier := form.Get("code"), form.Get("code_verifier")
		if code == "" || !validPKCE(verifier, 43, 128) {
			oauthError(w, http.StatusBadRequest, "invalid_request", "code and code_verifier required")
			return
		}
		tokens, err = s.cfg.Store.ExchangeOAuthCode(r.Context(), code, clientID, form.Get("redirect_uri"), verifier, resource)
	case "refresh_token":
		tokens, err = s.cfg.Store.RefreshOAuthTokens(r.Context(), form.Get("refresh_token"), clientID, resource)
	default:
		oauthError(w, http.StatusBadRequest, "unsupported_grant_type", "authorization_code or refresh_token")
		return
	}
	if errors.Is(err, store.ErrOAuthGrant) {
		oauthError(w, http.StatusBadRequest, "invalid_grant", "the code or refresh token is invalid, expired or already used")
		return
	}
	if err != nil {
		internalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"access_token": tokens.Access, "token_type": "Bearer", "expires_in": int(tokens.ExpiresIn.Seconds()),
		"refresh_token": tokens.Refresh, "scope": oauthScope,
	})
}

func (s *Server) handleOAuthRevoke(w http.ResponseWriter, r *http.Request, _ string) {
	form, ok := oauthForm(w, r)
	if !ok {
		return
	}
	if err := s.cfg.Store.RevokeOAuthToken(r.Context(), form.Get("token"), form.Get("client_id")); err != nil {
		internalError(w, err)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(http.StatusOK)
}

func (s *Server) handleOAuthConnections(w http.ResponseWriter, r *http.Request, _ string, user store.User) {
	list, err := s.cfg.Store.OAuthConnections(r.Context(), user.ID)
	if err != nil {
		internalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"connections": list})
}

func (s *Server) handleOAuthConnectionRevoke(w http.ResponseWriter, r *http.Request, base string, user store.User) {
	if o := r.Header.Get("Origin"); o != "" && o != base {
		writeError(w, http.StatusForbidden, "bad_origin", "只能從這個網站撤銷")
		return
	}
	err := s.cfg.Store.RevokeOAuthConnection(r.Context(), user.ID, r.PathValue("id"))
	if errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not_found", "找不到這個連線")
		return
	}
	if err != nil {
		internalError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
