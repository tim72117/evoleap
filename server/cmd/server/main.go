// Command server 啟動 Shuttle 教學網站的 HTTP 服務(API + 內嵌前端)。
package main

import (
	"context"
	"errors"
	"flag"
	"log"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"path/filepath"
	"slices"
	"strings"
	"syscall"
	"time"

	"github.com/tim72117/evoleap/internal/api"
	"github.com/tim72117/evoleap/internal/auth"
	"github.com/tim72117/evoleap/internal/store"
	"github.com/tim72117/evoleap/internal/store/storetest/fixture"
)

// authRateLimitPerIP 是正式環境每個來源 IP 每分鐘可嘗試登入、註冊的次數。
const authRateLimitPerIP = 30

func main() {
	// 預設只綁 127.0.0.1:本機開發不對外部網路開放,Windows 防火牆不會跳出詢問框。
	// 雲端(Cloud Run)需要監聽所有介面時,由下方 PORT 環境變數覆寫。
	addr := flag.String("addr", "127.0.0.1:8190", "HTTP 監聽位址(本機預設 8190,避開其他專案常用的 8080-8082)")
	dbPath := flag.String("db", "", "只給測試:DATABASE_URL 未設定時改用這個 SQLite 檔案;沒指定就不啟動(本機開發用 Postgres)")
	distDir := flag.String("dist", "", "從磁碟目錄提供前端 build(例如 ../web/dist);留空使用內嵌的 build")
	openMe := flag.Bool("open-me", false, "搭配 -open-studio:沒登入時 /api/me 也回本機管理員,前端才會顯示草稿與未公開的課;E2E 要測訪客與登入流程,不加這個旗標")
	openStudio := flag.Bool("open-studio", false, "不檢查內部頁(研發基地)與管理後台的權限,只給本機與 E2E 測試用;Cloud Run 上會拒絕啟動")
	mcpURL := flag.String("mcp-public-url", "", "遠端 MCP 另外接受的對外 https 網址(例如 tailscale serve 給的),不能和 -open-studio 一起用")
	seed := flag.String("seed", "", "只給測試:含範例腳本 live/ 的目錄,啟動時用內建的測試假資料初始化資料庫(正式與本機開發用 gcs.mjs init)")
	envFile := flag.String("env", ".env", "本機開發時從這個檔案補上還沒設定的環境變數(Google 登入、管理員等);空字串不讀。Cloud Run 上不讀")
	backupDir := flag.String("backup-dir", "local-backups", "本機:evoleap db pull 覆蓋前的資料庫備份放哪裡")
	pgContainer := flag.String("pg-container", "evoleap-local-pg", "本機:PATH 上沒有 pg_dump 時,用這個 Docker 容器備份")
	flag.Parse()

	// 本機:先讀 .env,下面的 os.Getenv 才拿得到(不用每次手動 source);E2E 傳 -env= 不讀,和 CI 一樣
	if *envFile != "" && os.Getenv("K_SERVICE") == "" {
		n, err := loadDotEnv(*envFile)
		if err != nil {
			log.Fatalf("讀取 %s 失敗:%v", *envFile, err)
		}
		if n > 0 {
			log.Printf("從 %s 載入 %d 個環境變數", *envFile, n)
		}
	}

	// PORT 由平台注入(Cloud Run 預設 8080),覆寫監聽位址。
	if p := os.Getenv("PORT"); p != "" {
		*addr = ":" + p
	}

	// 資料庫決定登入功能是否啟用:
	//   - 有 DATABASE_URL:用它(正式環境為 Cloud SQL Postgres,postgresql://…?host=/cloudsql/…)。
	//   - Cloud Run 上沒設定:不開資料庫,登入功能停用;課程資料與腳本只讀資料庫,所以課程地圖與課程腳本也都不提供、課程相關頁面回 503(沒有種子備援),其餘靜態頁照常
	//     (Cloud Run 的檔案系統不保存資料,不能退回 SQLite)。
	//   - 本機沒設定:直接結束,不自動退回 SQLite(避免不知不覺讀寫到另一份資料);測試要用 SQLite 就明確帶 -db。
	onCloudRun := os.Getenv("K_SERVICE") != ""
	if onCloudRun && *openStudio {
		log.Fatal("正式環境不能使用 -open-studio")
	}
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" && !onCloudRun {
		if *dbPath == "" {
			log.Fatal("未設定 DATABASE_URL:本機開發用 Postgres,請寫在 server/.env(見 README);測試要用 SQLite 請帶 -db 檔案路徑")
		}
		dsn = *dbPath
	}
	cfg := api.Config{
		GoogleClientID: os.Getenv("GOOGLE_OAUTH_CLIENT_ID"),
		SecureCookie:   onCloudRun,
		AdminEmails:    os.Getenv("ADMIN_BOOTSTRAP_EMAIL"),
		// -open-studio 時管理後台也不檢查權限(研發基地與 /admin 一起開放,只給本機開發用)
		OpenAdmin: *openStudio,
		// 只有 -open-studio 同時加 -open-me 才讓 /api/me 在未登入時回本機管理員
		OpenMe: *openStudio && *openMe,
		// 遠端 MCP(/mcp + OAuth):本機預設開;Cloud Run 上要設 EVOLEAP_MCP_PUBLIC_URL 才開(見下面)
		MCP:      !onCloudRun,
		CloudRun: onCloudRun,
		// 管理員用遠端 MCP 操作即時腳本編輯器:本機預設開、Cloud Run 預設關;EVOLEAP_LIVE_TOOLS=1/0 可覆蓋
		LiveTools: liveToolsEnabled(onCloudRun),
	}
	// 明確指定的對外網址:-mcp-public-url,或環境變數 EVOLEAP_MCP_PUBLIC_URL(旗標優先);都沒給就只認本機位址
	publicURL := *mcpURL
	if publicURL == "" {
		publicURL = strings.TrimSpace(os.Getenv("EVOLEAP_MCP_PUBLIC_URL"))
	}
	if publicURL != "" {
		// 開放給別的裝置連:一定要 https、一定要登入檢查
		u, err := url.Parse(publicURL)
		if err != nil || u.Scheme != "https" || u.Host == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" || (u.Path != "" && u.Path != "/") || *openStudio {
			log.Fatal("-mcp-public-url / EVOLEAP_MCP_PUBLIC_URL 要是 https://主機[:埠](不含路徑),而且不能和 -open-studio 一起用")
		}
		cfg.MCPPublicURL = "https://" + u.Host
		cfg.SecureCookie = true
		// 正式機:設了對外網址才開遠端 MCP,而且只認這個網址(不接受 localhost 類 Host)
		if onCloudRun {
			cfg.MCP = true
		}
	} else if onCloudRun {
		log.Print("Cloud Run 上沒有設定 EVOLEAP_MCP_PUBLIC_URL:不開遠端 MCP(/mcp、/oauth/、/.well-known/ 回 404)")
	}
	if cfg.LiveTools && !cfg.MCP {
		cfg.LiveTools = false
	}
	// 設定寫錯就讓啟動失敗(不默默放寬或略過)
	allow, allowErr := store.ParseCliAuthRedirectAllowlist(os.Getenv("CLI_AUTH_REDIRECT_ALLOWLIST"))
	if allowErr != nil {
		log.Fatal(allowErr)
	}
	cfg.CliAuthRedirectAllowlist = allow
	if dsn == "" {
		log.Print("未設定 DATABASE_URL:登入功能停用,課程地圖與課程腳本也不提供、課程頁回 503(只讀資料庫,沒有種子備援)")
	} else {
		// Cloud Run 上只讀:課程資料由部署時的同步工作寫入(cmd/sync)。本機每次啟動同步一次(同 cmd/sync):
		// 課程資料以資料庫為準;啟動不寫主題與課程,空資料庫用 node server/backup/gcs.mjs init 初始化
		st, err := store.Connect(dsn)
		if err == nil && !onCloudRun {
			if *seed != "" {
				var warnings []string
				warnings, err = initFromDir(st, *seed)
				for _, w := range warnings {
					log.Printf("警告:%s", w)
				}
			} else {
				err = st.SyncCourses(context.Background())
			}
		}
		if err != nil {
			log.Fatal(err)
		}
		// 正式環境必須設定 JWT_SECRET,不能用開發預設值。
		secret := auth.ResolveSecretFromEnv()
		if onCloudRun && secret == auth.DefaultDevJWTSecret {
			log.Fatal("已設定 DATABASE_URL 但 JWT_SECRET 未設定")
		}
		cfg.Store = st
		cfg.Signer = auth.NewSigner(secret, 30*24*time.Hour)
		// 同意頁 CSRF 金鑰由 JWT_SECRET 導出:正式機各實例共用同一把(本機沒設 JWT_SECRET 時是開發預設值,等於每次相同,只在本機)
		if onCloudRun {
			cfg.CSRFSecret = secret
		}
		// 匯入端點(evoleap db pull)只在本機、而且資料庫也在本機時開放
		if !onCloudRun {
			if local, err := store.NewLocalDB(dsn, *backupDir, *pgContainer); err != nil {
				log.Printf("不開放 db pull 的匯入端點:%v", err)
			} else {
				cfg.LocalImport = local
			}
		}
	}
	if onCloudRun {
		cfg.AuthRateLimit = authRateLimitPerIP
	}
	apiServer := api.New(cfg)

	mux := http.NewServeMux()
	mux.Handle("/api/", apiServer.Routes())
	// 遠端 MCP 與它的 OAuth(本機預設啟用;Cloud Run 要設 EVOLEAP_MCP_PUBLIC_URL 才啟用;沒啟用時回 404)
	mcpRoutes := apiServer.MCPRoutes()
	for _, p := range []string{"/mcp", "/oauth/", "/.well-known/"} {
		mux.Handle(p, mcpRoutes)
	}
	access := accessFunc(apiServer.InternalAccess)
	if *openStudio {
		access = openAccess
	}
	dist := distFS(*distDir)
	var open openLessons    // 沒接資料庫時為 nil:sitemap 只列非課頁
	var load courseLoader   // 沒接資料庫時為 nil:課程相關頁面回 503
	var english openLessons // 有英文版的課程;沒接資料庫時為 nil:sitemap 不列英文課程頁
	if st := cfg.Store; st != nil {
		open = cachedOpenLessons(st.OpenLessonKeys, time.Minute)
		// 只讀公開的內容(草稿當成規劃中)
		load = st.CourseMapWithEnglish
		english = cachedOpenLessons(st.EnglishCourseIDs, time.Minute)
	}
	var draftPaths openLessons // 未發佈主題的網址;沒接資料庫時為 nil
	var catalog openLessons    // 資料庫裡有哪些主題頁與課程總覽(sitemap 列出);沒接資料庫時為 nil
	if st := cfg.Store; st != nil {
		draftPaths = cachedOpenLessons(st.DraftPaths, time.Minute)
		catalog = cachedOpenLessons(func(ctx context.Context) (map[string]bool, error) { return sitemapCatalog(ctx, st) }, time.Minute)
	}
	courses := newCourseSEO(dist, load)
	if st := cfg.Store; st != nil && courses != nil {
		courses.loadTopic = st.TopicOf
		courses.loadTopicCourses = func(ctx context.Context, topicID string) ([]store.ListedCourse, error) {
			all, err := st.ListCourses(ctx)
			if err != nil {
				return nil, err
			}
			return slices.DeleteFunc(all, func(c store.ListedCourse) bool { return c.TopicID != topicID }), nil
		}
		courses.history = st.LessonURLRedirect
		courses.historySince = st.LessonURLMovedSince
	}
	mux.Handle("GET /api/seo/page", courses.apiHandler())
	if h := sitemapHandlerWithCatalog(dist, open, english, draftPaths, catalog); h != nil {
		mux.Handle("GET /sitemap.xml", h)
	}
	mux.Handle("/", newStaticHandlerWithCourses(dist, access, courses))

	log.Printf("listening on %s", *addr)
	// 不設 WriteTimeout/ReadTimeout:MCP SSE 等串流回應會長時間開著,不能被逾時切斷
	srv := &http.Server{
		Addr:              *addr,
		Handler:           secureMiddleware(mux),
		ReadHeaderTimeout: 10 * time.Second,
		IdleTimeout:       120 * time.Second,
		MaxHeaderBytes:    1 << 20,
	}
	// Cloud Run 換版時送 SIGTERM,10 秒後強制結束:先停止收新連線、等進行中的請求,最多 8 秒
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, os.Interrupt)
	defer stop()
	errc := make(chan error, 1)
	go func() { errc <- srv.ListenAndServe() }()
	select {
	case err := <-errc:
		log.Fatal(err)
	case <-ctx.Done():
		stop()
		log.Printf("收到終止訊號,優雅關閉")
		// 先寫:SSE 等串流會讓 Shutdown 等滿 8 秒,放到最後 Cloud Run 的 10 秒寬限就剩不到 2 秒
		apiServer.FlushLive()
		sctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
		defer cancel()
		if err := srv.Shutdown(sctx); err != nil && !errors.Is(err, context.DeadlineExceeded) {
			log.Printf("關閉: %v", err)
		}
		// 逾時仍未結束的串流連線直接關掉
		_ = srv.Close()
		// 關閉期間又有的改動再寫一次
		apiServer.FlushLive()
	}
}

// initFromDir 用內建的測試假資料(internal/store/storetest/fixture)與 dir 的 live/(範例腳本)初始化資料庫(-seed,測試用)。
func initFromDir(st *store.Store, dir string) ([]string, error) {
	return st.InitFromSeed(context.Background(), fixture.Topics, fixture.Courses, fixture.I18nEN, filepath.Join(dir, "live"))
}

// liveToolsEnabled 決定遠端 MCP 是否提供即時腳本工具:環境變數 EVOLEAP_LIVE_TOOLS 是 1/true 開、0/false 關,沒設就看是不是在 Cloud Run。
func liveToolsEnabled(onCloudRun bool) bool {
	switch strings.ToLower(os.Getenv("EVOLEAP_LIVE_TOOLS")) {
	case "1", "true", "on":
		return true
	case "0", "false", "off":
		return false
	}
	return !onCloudRun
}
