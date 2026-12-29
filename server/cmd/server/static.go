package main

import (
	"bytes"
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"errors"
	"io/fs"
	"log"
	"net/http"
	"net/url"
	"os"
	"path"
	"strings"
	"time"

	"github.com/tim72117/evoleap/internal/api"
)

// web/dist 由 Dockerfile 把 web/ 的 Vite build 產物複製進來;版控裡只有
// placeholder index.html,本機 go run 時看到 "build not found" 屬正常。
//
//go:embed web/dist
var webDist embed.FS

// noindexMarker 是 web/scripts/seo.mjs 為內部頁(/base、/docs、/materials、/record…)
// 產生的 robots meta;有這個標籤的頁面同時加上 X-Robots-Tag 標頭,兩者以 HTML 為唯一來源。
const noindexMarker = `<meta name="robots" content="noindex`

// internalPrefixes 是只有管理員能看的路徑:研發基地的頁面,以及它們的打包內容
// (vite.config.ts 把內部內容輸出到 assets/internal/)。比對的是 path.Clean 之後的路徑。
var internalPrefixes = []string{"/base", "/docs", "/materials", "/record", "/assets/internal"}

func isInternalPath(name string) bool {
	for _, p := range internalPrefixes {
		if name == p || strings.HasPrefix(name, p+"/") {
			return true
		}
	}
	return false
}

// accessFunc 判斷請求對內部頁的權限;正式環境是 api.Server.InternalAccess。
type accessFunc func(*http.Request) api.Access

// openAccess 不檢查權限,只給 -open-studio(本機與 E2E)使用。
func openAccess(*http.Request) api.Access { return api.AccessAllowed }

// page 是 build 時預先產生的一個路由的 HTML(dist/<路由>/index.html)。
type page struct {
	body     []byte
	etag     string
	gz       []byte // body 的 gzip 壓縮版(太小時是 nil)
	noindex  bool
	internal bool
}

func newPage(body []byte, internal bool) *page { return newPageWith(body, internal, gzipBytes) }

// newPageWith 同 newPage,compress 決定壓縮版怎麼產生(請求當下才產生的頁面用較快的等級)。
func newPageWith(body []byte, internal bool, compress func([]byte) []byte) *page {
	sum := sha256.Sum256(body)
	return &page{
		body:     body,
		etag:     `"` + hex.EncodeToString(sum[:8]) + `"`,
		gz:       compress(body),
		noindex:  bytes.Contains(body, []byte(noindexMarker)),
		internal: internal,
	}
}

// distFS 是前端 build 的檔案系統:內嵌的 build;distDir 非空時改從磁碟目錄讀取
// (本機與 E2E 測試直接用 web/dist,不必複製進 embed 目錄)。
func distFS(distDir string) fs.FS {
	if distDir != "" {
		return os.DirFS(distDir)
	}
	sub, err := fs.Sub(webDist, "web/dist")
	if err != nil {
		panic(err)
	}
	return sub
}

// newStaticHandler 提供前端 build 產物:
//   - 內部路徑(internalPrefixes)先檢查權限:未登入的頁面請求導向登入頁,
//     其他沒有權限的情況一律回 404,不透露內部頁存在與否。
//   - 無副檔名的路徑是頁面:回傳該路由預先產生的 HTML(含各頁 SEO 標籤),
//     沒有對應的頁面就以 404 狀態回傳 404.html(前端 router 會顯示「找不到頁面」);
//     研發基地(/base/…)例外:回研發基地首頁的 HTML,由前端路由決定。
//     結尾多了斜線(/docs/)以 301 導向不帶斜線的網址,與 canonical 一致。
//   - 有副檔名的路徑是靜態檔:/assets/*(檔名含 hash)長期快取,其他短期快取;
//     找不到回 404,不回 HTML——否則瀏覽器會把 HTML 當成 JS/CSS 解析,錯誤更難查。
func newStaticHandler(dist fs.FS, access accessFunc) http.Handler {
	return newStaticHandlerWithCourses(dist, access, nil)
}

// newStaticHandlerWithCourses 同 newStaticHandler;courses 管課程相關頁面(courseseo.go):它們的 HTML 是留好空位的殼,
// 回傳時用資料庫的資料填入,讀不到回 503、資料庫沒有回 404。nil 表示這份 build 沒有課程頁清單。
func newStaticHandlerWithCourses(dist fs.FS, access accessFunc, courses *courseSEO) http.Handler {
	pages := map[string]*page{}
	err := fs.WalkDir(dist, ".", func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || path.Base(p) != "index.html" {
			return err
		}
		body, err := fs.ReadFile(dist, p)
		if err != nil {
			return err
		}
		route := path.Clean("/" + path.Dir(p))
		pages[route] = newPage(body, isInternalPath(route))
		return nil
	})
	if err != nil {
		panic(err)
	}
	if pages["/"] == nil {
		panic("web/dist/index.html not found")
	}
	var notFound *page
	if body, err := fs.ReadFile(dist, "404.html"); err == nil {
		notFound = newPage(body, false)
	}
	redirects := loadRedirects(dist)
	fileServer := http.FileServer(http.FS(dist))
	gzFiles := gzipAssets(dist)

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		name := path.Clean("/" + r.URL.Path)
		internal := isInternalPath(name)
		// MCP 的同意頁與撤銷頁不能被別的網頁放進 iframe(點擊劫持)
		if name == "/connect/mcp" || name == "/practice/git" {
			w.Header().Set("X-Frame-Options", "DENY")
			w.Header().Set("Content-Security-Policy", "frame-ancestors 'none'")
			w.Header().Set("Referrer-Policy", "no-referrer")
		}

		if internal {
			if a := access(r); a != api.AccessAllowed {
				denyInternal(w, r, name, a, notFound)
				return
			}
		}

		if path.Ext(name) == "" {
			// 舊網址(轉址表、改課號與刪課的紀錄):redirects.go
			if serveRedirect(w, r, redirects, courses, name, notFound) {
				return
			}
			// route 是實際提供內容的路由(沒有英文版的 /en/... 頁是對應的中文頁)
			route := name
			// 固定網址的頁是 build 產生的檔案;課程相關網址(主題頁、課程總覽、單課…)用各種頁面共用的樣板,
			// 這個頁面存不存在下面看資料庫(courseseo.go)
			lookup := func(p string) *page {
				if pg := pages[p]; pg != nil {
					return pg
				}
				return courses.shell(p)
			}
			// 結尾斜線等:導到標準網址;課程相關網址要資料庫有這一頁才導(不存在的直接 404)
			canonical := func(route string) {
				if pages[route] == nil {
					if _, _, err := courses.meta(r.Context(), route); errors.Is(err, errNoSuchPage) {
						serveNotFound(w, r, notFound)
						return
					}
				}
				redirect(w, r, name)
			}
			pg := lookup(name)
			// 課程專頁 /courses/<課>/<單課>/project:沒有自己的 HTML,用單課頁的(canonical 指向單課頁,不進 sitemap),
			// 有沒有專頁由前端照 /api/lesson-page 判斷
			if base, ok := projectBase(name); pg == nil && ok && lookup(base) != nil {
				if name != r.URL.Path {
					redirect(w, r, name)
					return
				}
				pg, route = lookup(base), base
			}
			if pg != nil && name != r.URL.Path {
				canonical(name)
				return
			}
			// 英文網址 /en/...:有預先產生的英文頁(例如 /en/courses)就用它;沒有的(登入、單課、還沒翻譯的頁)
			// 回對應的中文頁,畫面在瀏覽器端換成英文介面,但標 noindex,不讓搜尋引擎收錄內容還是中文的重複頁面
			if pg == nil && (name == "/en" || strings.HasPrefix(name, "/en/")) {
				zh := path.Clean("/" + strings.TrimPrefix(name, "/en"))
				if base := lookup(zh); base != nil && !base.internal {
					if name != r.URL.Path {
						canonical(zh) // 結尾斜線、大小寫:導到標準網址,不留重複網址
						return
					}
					pg, route = base, zh
					w.Header().Set("X-Robots-Tag", "noindex, nofollow")
				}
			}
			if pg == nil && strings.HasPrefix(name, "/base/") {
				// 管理員開沒有預先產生 HTML 的研發基地網址時回研發基地首頁的 HTML,由前端路由處理(不認得就顯示找不到頁面)
				pg = pages["/base"]
			}
			if pg == nil {
				serveNotFound(w, r, notFound)
				return
			}
			if courses.has(route) {
				out, err := courses.render(r.Context(), route, pg)
				// 這門課沒有英文版:和其他沒有英文版的頁一樣,回中文頁並 noindex
				if errors.Is(err, errNoEnglish) {
					zh := strings.TrimPrefix(route, "/en")
					if base := lookup(zh); base != nil {
						w.Header().Set("X-Robots-Tag", "noindex, nofollow")
						out, err = courses.render(r.Context(), zh, base)
					} else {
						err = errNoSuchPage
					}
				}
				if errors.Is(err, errNoSuchPage) {
					serveNotFound(w, r, notFound)
					return
				}
				if err != nil {
					if !errors.Is(err, errUnavailable) {
						log.Printf("課程頁 %s 組頁失敗:%v", route, err)
					}
					serveUnavailable(w, r)
					return
				}
				pg = out
			}
			servePage(w, r, pg)
			return
		}

		// /courses/tools/index.html 之類的實際檔名 → 導向頁面網址,避免重複內容。
		if path.Base(name) == "index.html" {
			dir := path.Dir(name)
			if serveRedirect(w, r, redirects, courses, dir, notFound) {
				return
			}
			if pages[dir] != nil || courses.shell(dir) != nil {
				redirect(w, r, dir)
				return
			}
		}
		// 建置產物裡只給 server 讀的清單與樣板(sitemap、課程頁):不公開
		if name == "/"+sitemapPagesFile || name == "/"+coursePagesFile || name == "/"+redirectsFile || strings.HasPrefix(name, "/"+courseShellDir+"/") {
			http.NotFound(w, r)
			return
		}
		info, err := fs.Stat(dist, name[1:])
		if err != nil || info.IsDir() {
			http.NotFound(w, r)
			return
		}
		if internal {
			// 只留在管理員自己的瀏覽器,不讓中間的快取存下來給別人。
			w.Header().Set("Cache-Control", "private, max-age=31536000, immutable")
		} else if strings.HasPrefix(name, "/assets/") {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		} else {
			w.Header().Set("Cache-Control", "public, max-age=3600")
		}
		if useGzip(w, r, gzFiles[name]) {
			w.Header().Set("Content-Type", contentTypes[path.Ext(name)])
			http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(gzFiles[name]))
			return
		}
		fileServer.ServeHTTP(w, r)
	})
}

// projectBase 把課程專頁的網址換回它的單課網址;不是專頁網址回 false。
func projectBase(name string) (string, bool) {
	base, ok := strings.CutSuffix(name, "/project")
	return base, ok && strings.HasPrefix(base, "/courses/") && strings.Count(base, "/") == 3
}

// denyInternal 回應沒有權限的內部路徑請求。
func denyInternal(w http.ResponseWriter, r *http.Request, name string, a api.Access, notFound *page) {
	isPage := path.Ext(name) == ""
	if a == api.AccessGuest && isPage {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Robots-Tag", "noindex, nofollow")
		http.Redirect(w, r, "/login?next="+url.QueryEscape(r.URL.RequestURI()), http.StatusFound)
		return
	}
	if isPage {
		serveNotFound(w, r, notFound)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	http.NotFound(w, r)
}

// redirect 以 301 導向 to,保留查詢字串;to 可帶 #fragment(查詢字串會插在 fragment 之前)。
func redirect(w http.ResponseWriter, r *http.Request, to string) {
	redirectWith(w, r, to, http.StatusMovedPermanently)
}

// redirectWith 轉到 to(可帶 #錨點),保留查詢字串。
func redirectWith(w http.ResponseWriter, r *http.Request, to string, status int) {
	frag := ""
	if i := strings.IndexByte(to, '#'); i >= 0 {
		to, frag = to[:i], to[i:]
	}
	if r.URL.RawQuery != "" {
		to += "?" + r.URL.RawQuery
	}
	to += frag
	http.Redirect(w, r, to, status)
}

func setPageHeaders(w http.ResponseWriter, pg *page) {
	h := w.Header()
	h.Set("Content-Type", "text/html; charset=utf-8")
	// HTML 參照的 /assets/* 檔名每次 build 都會變,HTML 本身每次都要向 server 確認(ETag)。
	h.Set("Cache-Control", "no-cache")
	if pg.internal {
		h.Set("Cache-Control", "private, no-cache")
	}
	if pg.noindex {
		h.Set("X-Robots-Tag", "noindex, nofollow")
	}
}

func servePage(w http.ResponseWriter, r *http.Request, pg *page) {
	setPageHeaders(w, pg)
	if useGzip(w, r, pg.gz) {
		w.Header().Set("ETag", gzipETag(pg.etag))
		http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(pg.gz))
		return
	}
	w.Header().Set("ETag", pg.etag)
	http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(pg.body))
}

func serveNotFound(w http.ResponseWriter, r *http.Request, pg *page) {
	serveErrorPage(w, r, pg, http.StatusNotFound, "")
}

// serveErrorPage 以 status 回 404.html(410 也用它);cache 非空時取代頁面預設的 Cache-Control。
func serveErrorPage(w http.ResponseWriter, r *http.Request, pg *page, status int, cache string) {
	if pg == nil { // placeholder build 沒有 404.html
		if cache != "" {
			w.Header().Set("Cache-Control", cache)
		}
		http.Error(w, http.StatusText(status), status)
		return
	}
	setPageHeaders(w, pg)
	if cache != "" {
		w.Header().Set("Cache-Control", cache)
	}
	body := pg.body
	if useGzip(w, r, pg.gz) {
		body = pg.gz
	}
	w.WriteHeader(status)
	if r.Method != http.MethodHead {
		w.Write(body)
	}
}
