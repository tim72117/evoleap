// Package api 定義 /api/* 底下的 HTTP 端點。
package api

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/json"
	"log"
	"net/http"
	"sync"
	"time"

	"github.com/tim72117/evoleap/internal/auth"
	"github.com/tim72117/evoleap/internal/scriptcheck"
	"github.com/tim72117/evoleap/internal/store"
)

type Config struct {
	// Store 與 Signer 為 nil 時登入功能停用(未設定資料庫),其餘端點照常運作。
	Store  *store.Store
	Signer *auth.Signer
	// GoogleClientID 是 Google 登入(GSI)的 OAuth 用戶端 ID;空字串代表未啟用 Google 登入。
	GoogleClientID string
	// SecureCookie 為 true 時登入 cookie 加上 Secure(正式環境 HTTPS)。
	SecureCookie bool
	// AdminEmails 是管理員 Email 白名單(逗號分隔,環境變數 ADMIN_BOOTSTRAP_EMAIL);空字串代表沒有管理員。
	AdminEmails string
	// CliAuthRedirectAllowlist 是 /api/cli-auth/start 除了本機網址之外還接受的回呼網址(完整網址逐字比對,環境變數 CLI_AUTH_REDIRECT_ALLOWLIST,逗號分隔);
	// 空代表只收本機網址。只由部署設定,start 的請求者不能增加。
	CliAuthRedirectAllowlist []string
	// AuthRateLimit 是每個來源 IP 每分鐘可嘗試登入、註冊的次數;0 代表不限流(本機開發與 E2E 用)。
	AuthRateLimit int
	// OpenAdmin 為 true 時管理後台 API(/api/admin/*)不檢查登入與白名單(-open-studio,只給本機開發用;Cloud Run 上 main 會拒絕啟動)。
	OpenAdmin bool
	// OpenMe 為 true 時(-open-studio -open-me)未登入的 /api/me 回一個本機管理員,前端才會顯示草稿;沒有建立登入 cookie。E2E 不開,才測得到訪客狀態。
	OpenMe bool
	// MCP 啟用遠端 MCP(/mcp)與它的 OAuth(oauth.go、mcp.go)。本機預設開;Cloud Run 上只有設了 MCPPublicURL 才開(見 cmd/server/main.go)。
	MCP bool
	// CloudRun 為 true 時基底網址只認 MCPPublicURL(不再接受 localhost 類 Host:正式機前面是 Google 前端,
	// 本機位址的 Host 只可能是偽造的);必須同時設 MCPPublicURL,否則每個 MCP 端點都回 403。
	CloudRun bool
	// CSRFSecret 是同意頁 CSRF token 的金鑰來源(正式機用 JWT_SECRET,各實例共用,才不會跨實例失效);
	// 空字串時每次啟動隨機產生(本機與測試)。實際用的 key 由它加上用途標籤做 HMAC 導出,不直接使用原值。
	CSRFSecret string
	// LiveTools 讓管理員透過遠端 MCP(/mcp)用即時腳本編輯器的工具(mcplive.go);只有管理員看得到、呼叫得到。
	// 本機預設開,Cloud Run 預設關(main.go 的 EVOLEAP_LIVE_TOOLS=1/0 可覆蓋);關的時候 /mcp 不列這些工具、呼叫也當作沒有。
	LiveTools bool
	// LocalImport 不是 nil 時開放 /api/admin/local-import(整份換掉課程資料,見 localimport.go);
	// 只有本機資料庫才建得出來,Cloud Run 上 main 不設定,端點不存在。
	LocalImport *store.LocalDB
	// MCPPublicURL 是對外的 https 網址(本機:Tailscale 給的 https://電腦名.tailnet.ts.net:8443;正式機:https://evoleap.io),
	// 由 -mcp-public-url 或環境變數 EVOLEAP_MCP_PUBLIC_URL 設定;空字串(預設)只認本機位址。
	// Host 完全相符才用它組 metadata / issuer / resource 網址;Host 不符就拒絕(403),本機版另外接受本機位址,CloudRun 時不接受。
	MCPPublicURL string
	// VerifyGoogle 驗證 Google 登入憑證;nil 時用 auth.VerifyGoogleToken。測試可替換。
	VerifyGoogle func(ctx context.Context, credential, clientID string) (auth.GoogleIdentity, error)
}

type Server struct {
	cfg Config
	// liveToolMux 是 MCP 工具行程內呼叫用的路由(只有即時腳本的操作端點,見 mcplive.go)
	liveToolMux     *http.ServeMux
	liveToolMuxOnce sync.Once
	// authIP、loginEmail、guestOpen 在 cfg.AuthRateLimit 為 0 時是 nil,代表不限流。
	authIP     *rateLimiter
	loginEmail *rateLimiter
	guestOpen  *rateLimiter
	memberOpen *rateLimiter
	// discussion 是討論區發文限流(一律限,不看 AuthRateLimit)
	discussion, discussionDay *rateLimiter
	// sceneryWrite 是場景組寫入限流(一律限,按使用者)
	sceneryWrite *rateLimiter
	prune        guestPruner
	// live 是管理員的即時腳本(livescript.go),記憶體為工作副本、專案存進資料庫(livepersist.go)
	live *liveScripts
	// git 是 Git 練習場(gitsandbox.go),只放記憶體
	git *gitSandboxes
	// mcpClients 是遠端 MCP 連進來的軟體自報的名稱(mcpclient.go),只供顯示
	mcpClients *mcpClients
	// liveExp 是遠端 MCP 各使用者的即時腳本工具展開狀態(mcplive.go)
	liveExp liveExpansion
	// 遠端 MCP 與 OAuth 的限流(一律限,不看 AuthRateLimit)與同意頁 CSRF token 的金鑰(正式機由 Config.CSRFSecret 導出,各實例一致;否則重啟就換)
	oauthRegisterIP, oauthTokenIP, oauthConsentIP, mcpIP, mcpUser *rateLimiter
	csrfKey                                                       []byte
}

// csrfKeyFor 導出同意頁 CSRF token 的 HMAC 金鑰:有 secret 就用 HMAC(secret, 用途標籤)(多實例一致、不洩漏 secret 原值),沒有就隨機。
func csrfKeyFor(secret string) []byte {
	if secret != "" {
		m := hmac.New(sha256.New, []byte(secret))
		m.Write([]byte("evoleap-oauth-consent-csrf-v1"))
		return m.Sum(nil)
	}
	k := make([]byte, 32)
	rand.Read(k)
	return k
}

// newServerHook 只給測試用(正式環境是 nil):讓測試輔助能在結束時停掉每個 Server 的背景寫回。
var newServerHook func(*Server)

func New(cfg Config) *Server {
	s := &Server{cfg: cfg, discussion: newRateLimiter(discussionPostLimit, time.Minute), discussionDay: newRateLimiter(discussionDayLimit, 24*time.Hour), sceneryWrite: newRateLimiter(sceneryWriteLimit, time.Minute), live: newLiveScripts(), git: newGitSandboxes(), mcpClients: newMCPClients(),
		oauthRegisterIP: newRateLimiter(oauthRegisterLimit, time.Minute), oauthTokenIP: newRateLimiter(oauthTokenLimit, time.Minute),
		oauthConsentIP: newRateLimiter(oauthConsentLimit, time.Minute), mcpIP: newRateLimiter(mcpIPLimit, time.Minute),
		mcpUser: newRateLimiter(mcpUserLimit, time.Minute), csrfKey: csrfKeyFor(cfg.CSRFSecret)}
	if cfg.Store != nil {
		s.live.persist = cfg.Store // 即時腳本的專案存進資料庫(見 livepersist.go)
		s.live.sets = func(userID string) scriptcheck.SetResolver {
			return cfg.Store.SceneryResolver(context.Background(), userID)
		}
		s.live.startSweeper() // 閒置的使用者專案庫從記憶體釋放(見 livepersist.go)
	}
	if newServerHook != nil {
		newServerHook(s)
	}
	if cfg.AuthRateLimit > 0 {
		s.authIP = newRateLimiter(cfg.AuthRateLimit, time.Minute)
		s.loginEmail = newRateLimiter(loginEmailLimit, time.Minute)
		s.guestOpen = newRateLimiter(guestOpenLimit, time.Minute)
		s.memberOpen = newRateLimiter(memberOpenLimit, time.Minute)
	}
	return s
}

// Routes 回傳 /api/* 的路由。新增端點時在這裡註冊。
func (s *Server) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", s.handleHealth)
	mux.HandleFunc("GET /api/auth/config", s.handleAuthConfig)
	mux.HandleFunc("POST /api/auth/register", s.limitAuth(s.requireAuth(s.handleRegister)))
	mux.HandleFunc("POST /api/auth/login", s.limitAuth(s.requireAuth(s.handleLogin)))
	mux.HandleFunc("POST /api/auth/google", s.limitAuth(s.requireAuth(s.handleGoogle)))
	mux.HandleFunc("POST /api/auth/logout", s.handleLogout)
	mux.HandleFunc("GET /api/me", s.handleMe)
	mux.HandleFunc("PATCH /api/me", s.requireSiteUser(s.handleMeUpdate))
	mux.HandleFunc("PUT /api/me/password", s.limitAuth(s.requireSiteUser(s.handlePasswordSet)))
	mux.HandleFunc("GET /api/progress", s.requireUser(s.handleProgressGet))
	mux.HandleFunc("PUT /api/progress", s.requireUser(s.handleProgressPut))
	mux.HandleFunc("POST /api/member/views", s.requireUser(s.handleMemberViewOpen))
	mux.HandleFunc("PUT /api/member/views/{id}", s.requireUser(s.handleMemberViewWatch))
	mux.HandleFunc("GET /api/lesson-page/{course}/{lesson}", s.handleLessonPage)
	mux.HandleFunc("GET /api/discussion/{board}", s.handleDiscussionList)
	mux.HandleFunc("POST /api/discussion/{board}", s.requireSiteUser(s.handleDiscussionPost))
	mux.HandleFunc("DELETE /api/discussion/{board}/{id}", s.requireSiteUser(s.handleDiscussionDelete))
	mux.HandleFunc("GET /api/courses", s.handleCourseList)
	mux.HandleFunc("GET /api/topics/views", s.handleTopicViews)
	mux.HandleFunc("GET /api/topics", s.handleTopicList)
	mux.HandleFunc("GET /api/topics/{id}/page", s.handleTopicPage)
	mux.HandleFunc("GET /api/courses/{id}/map", s.handleCourseMap)
	mux.HandleFunc("GET /api/scripts/{path...}", s.handleScriptFile)
	mux.HandleFunc("GET /api/scripts", s.requireAdmin(s.handleScriptPaths))
	mux.HandleFunc("GET /api/admin/docs", s.requireAdmin(s.handleDocList))
	mux.HandleFunc("POST /api/admin/docs", s.requireAdmin(s.handleDocCreate))
	mux.HandleFunc("GET /api/admin/docs/{id}", s.requireAdmin(s.handleDocGet))
	mux.HandleFunc("PATCH /api/admin/docs/{id}", s.requireAdmin(s.handleDocUpdate))
	mux.HandleFunc("GET /api/studio/omixor-topics", s.requireAdmin(s.handleOmixorTopicsGet))
	mux.HandleFunc("PUT /api/studio/omixor-topics", s.requireAdmin(s.handleOmixorTopicsPut))
	// 兒童模式(kids.go)
	mux.HandleFunc("GET /api/kids/children", s.requireUser(s.handleChildren))
	mux.HandleFunc("POST /api/kids/children", s.requireUser(s.parentOnly(s.handleChildCreate)))
	mux.HandleFunc("PATCH /api/kids/children/{id}", s.requireUser(s.parentOnly(s.handleChildUpdate)))
	mux.HandleFunc("DELETE /api/kids/children/{id}", s.requireUser(s.parentOnly(s.handleChildDelete)))
	mux.HandleFunc("GET /api/kids/children/{id}/lessons", s.requireUser(s.handleChildLessons))
	mux.HandleFunc("GET /api/kids/mode", s.requireAuth(s.handleKidsModeGet))
	mux.HandleFunc("POST /api/kids/mode", s.requireUser(s.parentOnly(s.handleKidsModeStart)))
	mux.HandleFunc("DELETE /api/kids/mode", s.requireAuth(s.handleKidsModeStop))
	// evoleap CLI:瀏覽器核准登入(只有管理員能核准)與管理員改課程資料(見 cliauth.go、coursesadmin.go)
	mux.HandleFunc("POST /api/cli-auth/start", s.requireAuth(s.limitAuth(s.handleCliAuthStart)))
	mux.HandleFunc("POST /api/cli-auth/exchange", s.requireAuth(s.limitAuth(s.handleCliAuthExchange)))
	mux.HandleFunc("GET /api/cli-auth/{id}", s.requireAuth(s.handleCliAuthGet))
	mux.HandleFunc("POST /api/cli-auth/{id}/approve", s.requireAdmin(s.handleCliAuthApprove))
	mux.HandleFunc("POST /api/cli-auth/logout", s.requireAuth(s.handleCliLogout))
	mux.HandleFunc("GET /api/admin/cli-tokens", s.requireAdmin(s.handleCliTokens))
	mux.HandleFunc("DELETE /api/admin/cli-tokens/{id}", s.requireAdmin(s.handleCliTokenRevoke))
	mux.HandleFunc("GET /api/admin/courses", s.requireAdmin(s.handleAdminCourses))
	mux.HandleFunc("GET /api/admin/courses/{id}", s.requireAdmin(s.handleAdminCourse))
	mux.HandleFunc("PATCH /api/admin/courses/{id}", s.requireAdmin(s.handleAdminCourseUpdate))
	mux.HandleFunc("PATCH /api/admin/courses/{id}/lessons/{lesson}", s.requireAdmin(s.handleAdminLessonUpdate))
	// 課程結構的新增、刪除、排序(見 structureadmin.go)
	mux.HandleFunc("POST /api/admin/courses", s.requireAdmin(s.handleAdminCourseCreate))
	mux.HandleFunc("DELETE /api/admin/courses/{id}", s.requireAdmin(s.handleAdminCourseDelete))
	mux.HandleFunc("PUT /api/admin/course-order", s.requireAdmin(s.handleAdminCourseOrder))
	mux.HandleFunc("PUT /api/admin/courses/{id}/outline", s.requireAdmin(s.handleAdminOutline))
	mux.HandleFunc("POST /api/admin/courses/{id}/units", s.requireAdmin(s.handleAdminUnitCreate))
	mux.HandleFunc("PATCH /api/admin/courses/{id}/units/{unit}", s.requireAdmin(s.handleAdminUnitUpdate))
	mux.HandleFunc("DELETE /api/admin/courses/{id}/units/{unit}", s.requireAdmin(s.handleAdminUnitDelete))
	mux.HandleFunc("POST /api/admin/courses/{id}/lessons", s.requireAdmin(s.handleAdminLessonCreate))
	mux.HandleFunc("DELETE /api/admin/courses/{id}/lessons/{lesson}", s.requireAdmin(s.handleAdminLessonDelete))
	mux.HandleFunc("POST /api/admin/courses/{id}/lessons/{lesson}/rename", s.requireAdmin(s.handleAdminLessonRename))
	mux.HandleFunc("GET /api/admin/topics", s.requireAdmin(s.handleAdminTopics))
	mux.HandleFunc("PATCH /api/admin/topics/{id}", s.requireAdmin(s.handleAdminTopicUpdate))
	mux.HandleFunc("POST /api/admin/topics", s.requireAdmin(s.handleAdminTopicCreate))
	mux.HandleFunc("DELETE /api/admin/topics/{id}", s.requireAdmin(s.handleAdminTopicDelete))
	mux.HandleFunc("PUT /api/admin/topic-order", s.requireAdmin(s.handleAdminTopicOrder))
	mux.HandleFunc("POST /api/admin/topics/{id}/items", s.requireAdmin(s.handleAdminTopicItemAdd))
	mux.HandleFunc("PATCH /api/admin/topics/{id}/items/{item}", s.requireAdmin(s.handleAdminTopicItemSet))
	mux.HandleFunc("DELETE /api/admin/topics/{id}/items/{item}", s.requireAdmin(s.handleAdminTopicItemDelete))
	mux.HandleFunc("PUT /api/admin/topics/{id}/item-order", s.requireAdmin(s.handleAdminTopicItemOrder))
	mux.HandleFunc("POST /api/admin/topics/{id}/sections", s.requireAdmin(s.handleAdminSectionAdd))
	mux.HandleFunc("PATCH /api/admin/topics/{id}/sections/{section}", s.requireAdmin(s.handleAdminSectionSet))
	mux.HandleFunc("DELETE /api/admin/topics/{id}/sections/{section}", s.requireAdmin(s.handleAdminSectionDelete))
	mux.HandleFunc("PUT /api/admin/topics/{id}/section-order", s.requireAdmin(s.handleAdminSectionOrder))
	mux.HandleFunc("POST /api/admin/topics/{id}/blocks", s.requireAdmin(s.handleAdminBlockAdd))
	mux.HandleFunc("PATCH /api/admin/topics/{id}/blocks/{block}", s.requireAdmin(s.handleAdminBlockSet))
	mux.HandleFunc("DELETE /api/admin/topics/{id}/blocks/{block}", s.requireAdmin(s.handleAdminBlockDelete))
	mux.HandleFunc("PUT /api/admin/topics/{id}/block-order", s.requireAdmin(s.handleAdminBlockOrder))
	mux.HandleFunc("PUT /api/admin/scripts/{path...}", s.requireAdmin(s.handleAdminScriptPut))
	mux.HandleFunc("DELETE /api/admin/scripts/by-id/{scriptId}", s.requireAdmin(s.handleAdminScriptDelete))
	mux.HandleFunc("DELETE /api/admin/scripts/{path...}", s.requireAdmin(s.handleAdminScriptDelete))
	// 腳本草稿與發布(scriptdrafts.go)
	mux.HandleFunc("GET /api/admin/script-drafts", s.requireAdmin(s.handleScriptDrafts))
	mux.HandleFunc("GET /api/admin/script-drafts/by-id/{scriptId}", s.requireAdmin(s.handleScriptDraftGetByID))
	mux.HandleFunc("DELETE /api/admin/script-drafts/by-id/{scriptId}", s.requireAdmin(s.handleScriptDraftDropByID))
	mux.HandleFunc("GET /api/admin/script-draft-scenes", s.requireAdmin(s.handleDraftSceneList))
	mux.HandleFunc("POST /api/admin/script-draft-scenes", s.requireAdmin(s.handleDraftSceneAdd))
	mux.HandleFunc("GET /api/admin/script-draft-scenes/{scene}", s.requireAdmin(s.handleDraftSceneGet))
	mux.HandleFunc("PUT /api/admin/script-draft-scenes/{scene}", s.requireAdmin(s.handleDraftScenePut))
	mux.HandleFunc("GET /api/admin/script-drafts/{path...}", s.requireAdmin(s.handleScriptDraftGet))
	mux.HandleFunc("PUT /api/admin/script-drafts/{path...}", s.requireAdmin(s.handleScriptDraftPut))
	mux.HandleFunc("DELETE /api/admin/script-drafts/{path...}", s.requireAdmin(s.handleScriptDraftDrop))
	mux.HandleFunc("POST /api/admin/script-publish", s.requireAdmin(s.handleScriptPublish))
	// 腳本靜態檢查(scriptcheck.go;唯讀)
	mux.HandleFunc("GET /api/admin/script-check/rules", s.requireAdmin(s.handleScriptCheckRules))
	mux.HandleFunc("POST /api/admin/script-check", s.requireAdmin(s.handleScriptCheck))
	mux.HandleFunc("GET /api/admin/course-changes", s.requireAdmin(s.handleAdminCourseChanges))
	mux.HandleFunc("GET /api/admin/catalog-export", s.requireAdmin(s.handleCatalogExport))
	mux.HandleFunc("POST /api/admin/init", s.requireAdmin(s.handleInit))
	mux.HandleFunc("GET /api/admin/script-export", s.requireAdmin(s.handleScriptExport))
	mux.HandleFunc("GET /api/admin/scenery-export", s.requireAdmin(s.handleSceneryExport))
	mux.HandleFunc("POST /api/admin/scenery-import", s.requireAdmin(s.handleSceneryImport))
	mux.HandleFunc("GET /api/admin/schema-check", s.requireAdmin(s.handleSchemaCheck))
	mux.HandleFunc("GET /api/admin/i18n", s.requireAdmin(s.handleAdminI18nList))
	mux.HandleFunc("GET /api/admin/i18n/item", s.requireAdmin(s.handleAdminI18nGet))
	mux.HandleFunc("GET /api/admin/i18n/missing", s.requireAdmin(s.handleAdminI18nMissing))
	mux.HandleFunc("PUT /api/admin/i18n", s.requireAdmin(s.handleAdminI18nSet))
	// 即時腳本(MCP 改、研發基地的頁面即時演出,見 livescript.go)
	s.registerLiveToolRoutes(mux)
	mux.HandleFunc("POST /api/live-script/capture/{id}", s.requireLiveUser(s.handleLiveCaptureDeliver))
	mux.HandleFunc("GET /api/live-script/events", s.requireLiveUser(s.handleLiveEvents))
	mux.HandleFunc("POST /api/live-script/report", s.requireLiveUser(s.handleLiveReport))
	mux.HandleFunc("POST /api/live-script/auth", s.requireLiveUser(s.handleLiveAuth))
	// Git 練習場(MCP 模擬操作、/practice/git 即時演出,見 gitsandbox.go):登入會員各用自己的
	mux.HandleFunc("GET /api/git-sandbox", s.requireUser(s.handleGitGet))
	mux.HandleFunc("POST /api/git-sandbox/ops", s.requireUser(s.handleGitOp))
	mux.HandleFunc("GET /api/git-sandbox/events", s.requireUser(s.handleGitEvents))
	// 使用者目前在哪一課(遠端 MCP 依它列工具,見 mcplocation.go)
	// 這個站有沒有開遠端 MCP(不用登入:課程清單依它決定要不要標 MCP)
	mux.HandleFunc("GET /api/mcp/status", s.handleMCPStatus)
	mux.HandleFunc("GET /api/mcp/presence", s.requireUser(s.handlePresenceGet))
	mux.HandleFunc("POST /api/mcp/presence", s.requireUser(s.handlePresencePost))
	// 遠端 MCP 的同意頁與授權管理(oauth.go;/mcp、/oauth/ 在 MCPRoutes)
	mux.HandleFunc("GET /api/oauth/authorize", s.consentUser(s.handleAuthorizeGet))
	mux.HandleFunc("POST /api/oauth/authorize", s.consentUser(s.handleAuthorizePost))
	mux.HandleFunc("GET /api/oauth/connections", s.consentUser(s.handleOAuthConnections))
	mux.HandleFunc("DELETE /api/oauth/connections/{id}", s.consentUser(s.handleOAuthConnectionRevoke))
	mux.HandleFunc("POST /api/guest/views", s.requireAuth(s.handleGuestOpen))
	mux.HandleFunc("PUT /api/guest/views/{id}", s.requireAuth(s.handleGuestWatch))
	mux.HandleFunc("GET /api/admin/me", s.requireAdmin(s.handleAdminMe))
	mux.HandleFunc("GET /api/admin/overview", s.requireAdmin(s.handleAdminOverview))
	mux.HandleFunc("GET /api/admin/users", s.requireAdmin(s.handleAdminUsers))
	mux.HandleFunc("GET /api/admin/users/{id}/progress", s.requireAdmin(s.handleAdminUserProgress))
	mux.HandleFunc("GET /api/admin/users/{id}/views", s.requireAdmin(s.handleAdminUserViews))
	// 本機專用:整份換掉課程資料(evoleap db pull);沒開就不註冊(404)
	if s.cfg.LocalImport != nil && s.cfg.Store != nil {
		mux.HandleFunc("GET /api/admin/local-import", localOnlyRequest(s.requireAdmin(s.handleLocalImportInfo)))
		mux.HandleFunc("POST /api/admin/local-import", localOnlyRequest(s.requireAdmin(s.handleLocalImport)))
		mux.HandleFunc("POST /api/admin/local-import/scenery", localOnlyRequest(s.requireAdmin(s.handleLocalSceneryImport)))
	}
	return mux
}

// handleHealth 回報服務與資料庫是否正常;資料庫連不上時回 503。
func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Store == nil {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()
	if err := s.cfg.Store.Ping(ctx); err != nil {
		log.Printf("health: db ping: %v", err)
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "db_unavailable"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// writeJSON 預設不快取;handler 先設了 Cache-Control(例如課程地圖)就照它的。
func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	if w.Header().Get("Cache-Control") == "" {
		w.Header().Set("Cache-Control", "no-store")
	}
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

// writeError 回傳 {"error": code, "message": 給使用者看的訊息}。
// 前端依 code 顯示目前語言的訊息,message 是沒有對應翻譯時的備用(中文)。
func writeError(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, map[string]string{"error": code, "message": message})
}

// writeErrorWith 同 writeError,再附上前端組訊息要用的欄位(例如兒童模式下一堂的時段)。
func writeErrorWith(w http.ResponseWriter, status int, code, message string, extra map[string]any) {
	body := map[string]any{"error": code, "message": message}
	for k, v := range extra {
		body[k] = v
	}
	writeJSON(w, status, body)
}

// registerLiveToolRoutes 註冊即時腳本編輯器的操作端點(MCP 工具打的那些)。
// 一般路由與後端遠端 MCP 的行程內呼叫(mcplive.go)共用這一份,頁面專用的(events、report、截圖回傳)不在這裡。
func (s *Server) registerLiveToolRoutes(mux *http.ServeMux) {
	// 場景組(scenerysets.go):放這裡,遠端 MCP 的行程內呼叫之後也打得到
	s.registerScenerySetRoutes(mux)
	mux.HandleFunc("GET /api/live-script", s.requireLiveUser(s.handleLiveGet))
	mux.HandleFunc("PUT /api/live-script", s.requireLiveUser(s.handleLivePut))
	mux.HandleFunc("POST /api/live-script/steps", s.requireLiveUser(s.handleLiveStepAdd))
	mux.HandleFunc("PATCH /api/live-script/steps/{n}", s.requireLiveUser(s.handleLiveStepUpdate))
	mux.HandleFunc("DELETE /api/live-script/steps/{n}", s.requireLiveUser(s.handleLiveStepDelete))
	mux.HandleFunc("POST /api/live-script/steps/{n}/move", s.requireLiveUser(s.handleLiveStepMove))
	mux.HandleFunc("POST /api/live-script/steps/{n}/duplicate", s.requireLiveUser(s.handleLiveStepDuplicate))
	mux.HandleFunc("GET /api/live-script/scenes", s.requireLiveUser(s.handleLiveSceneList))
	mux.HandleFunc("POST /api/live-script/scenes", s.requireLiveUser(s.handleLiveSceneAdd))
	mux.HandleFunc("POST /api/live-script/scenes/{checkpoint}", s.requireLiveUser(s.handleLiveSceneAdd))
	mux.HandleFunc("GET /api/live-script/scenes/by-id/{scene}", s.requireLiveUser(s.handleLiveSceneGet))
	mux.HandleFunc("PUT /api/live-script/scenes/by-id/{scene}", s.requireLiveUser(s.handleLiveScenePut))
	mux.HandleFunc("GET /api/live-script/scenes/{checkpoint}/{scene}", s.requireLiveUser(s.handleLiveSceneGet))
	mux.HandleFunc("PUT /api/live-script/scenes/{checkpoint}/{scene}", s.requireLiveUser(s.handleLiveScenePut))
	mux.HandleFunc("DELETE /api/live-script/scenes/{scene}", s.requireLiveUser(s.handleLiveSceneRemove))
	mux.HandleFunc("DELETE /api/live-script/scenes/by-id/{scene}", s.requireLiveUser(s.handleLiveSceneRemove))
	mux.HandleFunc("DELETE /api/live-script/scenes/{checkpoint}/{scene}", s.requireLiveUser(s.handleLiveSceneRemove))
	mux.HandleFunc("POST /api/live-script/chapters", s.requireLiveUser(s.handleLiveChapterAdd))
	mux.HandleFunc("PUT /api/live-script/chapters/{chapter}", s.requireLiveUser(s.handleLiveChapterRename))
	mux.HandleFunc("DELETE /api/live-script/chapters/{chapter}", s.requireLiveUser(s.handleLiveChapterRemove))
	mux.HandleFunc("POST /api/live-script/chapters/{chapter}/move", s.requireLiveUser(s.handleLiveChapterMove))
	mux.HandleFunc("POST /api/live-script/scenes/by-id/{scene}/move", s.requireLiveUser(s.handleLiveSceneMove))
	mux.HandleFunc("GET /api/live-script/scenery", s.requireLiveUser(s.handleLiveSceneryGet))
	mux.HandleFunc("PUT /api/live-script/scenery", s.requireLiveUser(s.handleLiveSceneryPut))
	mux.HandleFunc("GET /api/live-script/cast", s.requireLiveUser(s.handleLiveCastGet))
	mux.HandleFunc("PUT /api/live-script/cast/{actor}", s.requireLiveUser(s.handleLiveCastPut))
	mux.HandleFunc("GET /api/live-script/asks", s.requireLiveUser(s.handleLiveAskGet))
	mux.HandleFunc("PUT /api/live-script/asks", s.requireLiveUser(s.handleLiveAskPut))
	mux.HandleFunc("GET /api/live-script/demo", s.requireLiveUser(s.handleLiveDemoGet))
	mux.HandleFunc("PUT /api/live-script/demo", s.requireLiveUser(s.handleLiveDemoPut))

	mux.HandleFunc("POST /api/live-script/control", s.requireLiveUser(s.handleLiveControl))
	mux.HandleFunc("POST /api/live-script/style-choice", s.requireLiveUser(s.handleLiveStyleChoicePost))
	mux.HandleFunc("GET /api/live-script/style-choice", s.requireLiveUser(s.handleLiveStyleChoiceGet))
	mux.HandleFunc("GET /api/live-script/timeline", s.requireLiveUser(s.handleLiveTimeline))
	mux.HandleFunc("POST /api/live-script/capture", s.requireLiveUser(s.handleLiveCapture))
	mux.HandleFunc("PUT /api/live-script/assets/{name}", s.requireLiveUser(s.handleLiveAssetPut))
	mux.HandleFunc("DELETE /api/live-script/assets/{name}", s.requireLiveUser(s.handleLiveAssetDelete))
	mux.HandleFunc("GET /api/live-projects", s.requireLiveUser(s.handleLiveDocsList))
	mux.HandleFunc("POST /api/live-projects", s.requireLiveUser(s.handleLiveDocsCreate))
	mux.HandleFunc("GET /api/live-projects/{id}", s.requireLiveUser(s.handleLiveDocsGet))
	mux.HandleFunc("POST /api/live-projects/from-draft", s.requireAdmin(s.handleLiveFromDraft))
	mux.HandleFunc("POST /api/live-projects/{id}/save-draft", s.requireAdmin(s.handleLiveSaveDraft))
	mux.HandleFunc("PATCH /api/live-projects/{id}", s.requireLiveUser(s.handleLiveDocsRename))
	mux.HandleFunc("DELETE /api/live-projects/{id}", s.requireLiveUser(s.handleLiveDocsDelete))
	mux.HandleFunc("GET /api/live-project", s.requireLiveUser(s.handleLiveProjectGet))
	mux.HandleFunc("PUT /api/live-project", s.requireLiveUser(s.handleLiveProjectPut))
	mux.HandleFunc("PATCH /api/live-project", s.requireLiveUser(s.handleLiveProjectPatch))
}
