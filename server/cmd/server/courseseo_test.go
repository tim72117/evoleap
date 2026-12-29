package main

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"testing/fstest"
	"time"

	"github.com/tim72117/evoleap/internal/store"
	"github.com/tim72117/evoleap/internal/store/storetest"
)

const testManifest = `{"site":"evoleap","origin":"https://evoleap.io","courseList":{"name":"全部課程","path":"/"}}`

// courseDist 是只有首頁、404 與課程頁樣板的 dist:課程頁有哪些完全看資料庫
func courseDist() fstest.MapFS {
	shell := &fstest.MapFile{Data: []byte(`<head><title>%SEO_TITLE%</title><meta name="description" content="%SEO_DESCRIPTION%" data-seo><!--seo:robots--><link rel="canonical" href="https://evoleap.io%SEO_PATH%" data-seo>
    <link rel="alternate" hreflang="en" href="https://evoleap.io/en%SEO_PATH%" data-seo><meta property="og:type" content="%SEO_OGTYPE%" data-seo><!--seo:jsonld--></head>`)}
	dist := fstest.MapFS{
		"index.html":    {Data: []byte(`<title>home</title>`)},
		"404.html":      {Data: []byte(`<title>not found</title>`)},
		coursePagesFile: {Data: []byte(testManifest)},
	}
	for _, kind := range courseShellKinds {
		dist[courseShellDir+"/"+kind+".html"] = shell
	}
	return dist
}

func fixtureLoader(t *testing.T) courseLoader {
	t.Helper()
	st, err := storetest.Open(filepath.Join(t.TempDir(), "seo.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	return st.CourseMapWithEnglish
}

func TestCoursePagesFromDatabase(t *testing.T) {
	dist := courseDist()
	h := newStaticHandlerWithCourses(dist, openAccess, newCourseSEO(dist, fixtureLoader(t)))

	body := func(path string) string {
		t.Helper()
		rec := get(h, http.MethodGet, path, nil)
		if rec.Code != 200 {
			t.Fatalf("%s: %d %s", path, rec.Code, rec.Body)
		}
		b := rec.Body.String()
		if strings.Contains(b, "%SEO_") || strings.Contains(b, "<!--seo:") {
			t.Errorf("%s: 空位沒填完: %s", path, b)
		}
		return b
	}
	has := func(b string, want ...string) {
		t.Helper()
		for _, w := range want {
			if !strings.Contains(b, w) {
				t.Errorf("缺少 %q: %s", w, b)
			}
		}
	}

	overview := body("/courses/software")
	has(overview, `"@type":"Course"`, `"@type":"BreadcrumbList"`, `rel="alternate"`, `href="https://evoleap.io/courses/software"`, `content="website"`)
	if strings.Contains(overview, "noindex") || strings.Contains(overview, `"@type":"ItemList"`) {
		t.Errorf("分階段的總覽頁收錄、不列課: %s", overview)
	}
	// 序章:標題是「課名｜課程名稱」,太短的一句話接上課程名稱與課名
	has(body("/courses/software/intro"), "｜測試課一 · evoleap</title>", "測試課一：", `href="https://evoleap.io/courses/software/intro"`, `content="article"`)
	// 先不公開的單元:noindex(標頭也要)、沒有 hreflang
	rec := get(h, http.MethodGet, "/courses/software/1-0", nil)
	if rec.Code != 200 || rec.Header().Get("X-Robots-Tag") != "noindex, nofollow" || !strings.Contains(rec.Body.String(), noindexMarker) || strings.Contains(rec.Body.String(), `rel="alternate"`) {
		t.Errorf("hidden 單元要 noindex: %d %v %s", rec.Code, rec.Header(), rec.Body)
	}
	// 清單只有開放而且有腳本的課附網址;草稿(web 1.3)不附
	list := body("/courses/web")
	has(list, `"@type":"ItemList"`, `"url":"https://evoleap.io/courses/web/0-1"`, `"name":"1.3 `)
	if strings.Contains(list, `"url":"https://evoleap.io/courses/web/1-3"`) || strings.Contains(list, ".json") {
		t.Errorf("草稿的課不附網址,也不露出腳本: %s", list)
	}
	has(body("/courses/web/1-3"), "｜測試課四 · evoleap</title>", `"name":"全部課程","item":"https://evoleap.io/"}`)
	// 沒有英文版的 /en/...:中文頁的資料,標頭 noindex
	if rec := get(h, http.MethodGet, "/en/courses/web/1-3", nil); rec.Code != 200 || rec.Header().Get("X-Robots-Tag") == "" || strings.Contains(rec.Body.String(), "%SEO_") {
		t.Errorf("/en 的單課頁: %d %v", rec.Code, rec.Header())
	}
	// 資料庫沒有這一課、這門課,或清單沒有的網址:404
	for _, p := range []string{"/courses/software/999", "/courses/gone", "/courses/gone/1", "/courses/nope", "/courses/nope/1", "/courses/software/0-intro", "/courses/web/0-1/x", "/courses/web/999/", "/en/courses/web/999"} {
		if rec := get(h, http.MethodGet, p, nil); rec.Code != 404 || !strings.Contains(rec.Body.String(), "not found") {
			t.Errorf("%s: %d %s", p, rec.Code, rec.Body)
		}
	}
	// ETag、結尾斜線、清單不對外
	etag := get(h, http.MethodGet, "/courses/web", nil).Header().Get("ETag")
	if rec := get(h, http.MethodGet, "/courses/web", map[string]string{"If-None-Match": etag}); etag == "" || rec.Code != 304 {
		t.Errorf("ETag: %q %d", etag, rec.Code)
	}
	if rec := get(h, http.MethodGet, "/courses/web/", nil); rec.Code != 301 {
		t.Errorf("結尾斜線: %d", rec.Code)
	}
	// 單課網址:結尾斜線與 /index.html 導到標準網址;樣板檔不對外
	for from, to := range map[string]string{"/courses/web/1-3/": "/courses/web/1-3", "/courses/web/1-3/index.html": "/courses/web/1-3"} {
		if rec := get(h, http.MethodGet, from, nil); rec.Code != 301 || rec.Header().Get("Location") != to {
			t.Errorf("%s: %d %q", from, rec.Code, rec.Header().Get("Location"))
		}
	}
	if rec := get(h, http.MethodGet, "/"+courseShellDir+"/lesson.html", nil); rec.Code != 404 {
		t.Errorf("樣板檔不對外提供: %d", rec.Code)
	}
	if rec := get(h, http.MethodGet, "/"+coursePagesFile, nil); rec.Code != 404 {
		t.Errorf("清單不對外提供: %d", rec.Code)
	}
}

// 沒接資料庫:課程頁 503 + Retry-After,其他頁照常
func TestCoursePagesWithoutDatabase(t *testing.T) {
	dist := courseDist()
	c := newCourseSEO(dist, nil)
	h := newStaticHandlerWithCourses(dist, openAccess, c)
	rec := get(h, http.MethodGet, "/courses/web", nil)
	if rec.Code != 503 || rec.Header().Get("Retry-After") == "" || strings.Contains(rec.Body.String(), "%SEO_") {
		t.Errorf("%d %v %s", rec.Code, rec.Header(), rec.Body)
	}
	if rec := get(h, http.MethodGet, "/", nil); rec.Code != 200 {
		t.Errorf("首頁: %d", rec.Code)
	}
	if rec := get(c.apiHandler(), http.MethodGet, "/api/seo/page?path=/courses/web", nil); rec.Code != 503 || rec.Header().Get("Retry-After") == "" {
		t.Errorf("api: %d", rec.Code)
	}
}

// 快取:期限內不查資料庫;過期後讀不到短期沿用舊資料、太舊才回 503;恢復後回 200 並用新資料
func TestCoursePagesCacheExpiry(t *testing.T) {
	dist := courseDist()
	calls := 0
	title := "舊名稱"
	var fail error
	c := newCourseSEO(dist, func(context.Context, string) (store.CourseMap, *store.CourseMap, error) {
		calls++
		return store.CourseMap{ID: "web", Title: title, Topic: "測試主題"}, nil, fail
	})
	now := time.Now()
	c.now = func() time.Time { return now }
	h := newStaticHandlerWithCourses(dist, openAccess, c)
	want := func(status, n int, text string) {
		t.Helper()
		rec := get(h, http.MethodGet, "/courses/web", nil)
		if rec.Code != status || calls != n || !strings.Contains(rec.Body.String(), text) {
			t.Errorf("status=%d calls=%d body=%s", rec.Code, calls, rec.Body)
		}
	}
	want(200, 1, "舊名稱")
	title = "新名稱"
	now = now.Add(courseSEOTTL - time.Second)
	want(200, 1, "舊名稱")
	now = now.Add(2 * time.Second)
	fail = errors.New("db down")
	want(200, 2, "舊名稱") // 讀失敗:沿用舊資料
	want(200, 2, "舊名稱") // 沿用後一小段時間不再打資料庫
	now = now.Add(staleRetry + time.Second)
	want(200, 3, "舊名稱")
	now = now.Add(staleMax) // 太舊:不再沿用
	want(503, 4, "暫時無法讀取")
	fail = nil
	want(200, 5, "新名稱")
	// 課被刪掉:過期後 404
	now = now.Add(courseSEOTTL)
	fail = store.ErrCourseNotFound
	want(404, 6, "not found")
}

// 瀏覽器端換頁讀的端點和 server HTML 是同一份資料
func TestSEOPageAPI(t *testing.T) {
	c := newCourseSEO(courseDist(), fixtureLoader(t))
	api := c.apiHandler()
	rec := get(api, http.MethodGet, "/api/seo/page?path=/courses/software/1-0", nil)
	var m pageMeta
	if err := json.Unmarshal(rec.Body.Bytes(), &m); err != nil || rec.Code != 200 {
		t.Fatalf("%d %v %s", rec.Code, err, rec.Body)
	}
	if m.Path != "/courses/software/1-0" || !m.Noindex || m.Title == "" || m.Description == "" || m.OgType != "article" || len(m.JSONLD) != 1 {
		t.Errorf("%+v", m)
	}
	for _, p := range []string{"/courses/software/999", "/courses/gone", "/", ""} {
		if rec := get(api, http.MethodGet, "/api/seo/page?path="+p, nil); rec.Code != 404 {
			t.Errorf("%q: %d", p, rec.Code)
		}
	}
	var none *courseSEO
	if rec := get(none.apiHandler(), http.MethodGet, "/api/seo/page?path=/courses/web", nil); rec.Code != 503 {
		t.Errorf("沒有清單: %d", rec.Code)
	}
}

// 單課有 seoTitle:<title> 只接站名,結構化資料的頁面名稱也用它;沒有的課不變
func TestLessonSEOTitlePage(t *testing.T) {
	st, err := storetest.Open(filepath.Join(t.TempDir(), "lessonseo.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	if err := st.ReplaceUnitsJSON("web", `[{"id":"a","title":"a","lessons":[{"id":"1","title":"甲課","seoTitle":"甲課搜尋標題","status":"open","script":"web/x.json"},{"id":"2","title":"乙課","status":"open","script":"web/y.json"}]}]`); err != nil {
		t.Fatal(err)
	}
	c := newCourseSEO(courseDist(), st.CourseMapWithEnglish)
	page := func(path string) (pageMeta, string) {
		t.Helper()
		m, _, err := c.meta(context.Background(), path)
		if err != nil {
			t.Fatal(err)
		}
		ld, err := json.Marshal(m.JSONLD)
		if err != nil {
			t.Fatal(err)
		}
		return m, string(ld)
	}
	m, ld := page("/courses/web/1")
	if m.Title != "甲課搜尋標題 · evoleap" || strings.Count(ld, `"name":"甲課搜尋標題"`) != 2 {
		t.Errorf("%q %s", m.Title, ld)
	}
	m, ld = page("/courses/web/2")
	if !strings.HasPrefix(m.Title, "乙課｜") || !strings.Contains(ld, `"name":"乙課"`) {
		t.Errorf("%q %s", m.Title, ld)
	}
}

// sitemap 用的清單:先不公開單元的課、還沒有腳本的課,就算開放了也不收錄
func TestOpenLessonKeysSkipsHiddenUnits(t *testing.T) {
	st, err := storetest.Open(filepath.Join(t.TempDir(), "open.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	if err := st.ReplaceUnitsJSON("web", `[{"id":"a","title":"a","lessons":[{"id":"1","title":"x","status":"open","script":"web/x.json"},{"id":"3","title":"z","status":"open"}]},{"id":"b","title":"b","hidden":true,"lessons":[{"id":"2","title":"y","status":"open","script":"web/y.json"}]}]`); err != nil {
		t.Fatal(err)
	}
	keys, err := st.OpenLessonKeys(context.Background())
	if err != nil || !keys["web/1"] || keys["web/2"] || keys["web/3"] {
		t.Errorf("%v %v", keys, err)
	}
}

// 英文課程總覽:請求時讀資料庫的譯文;沒有英文版回中文頁並 noindex、中文頁沒有 hreflang;讀不到 503,沒有舊資料或程式內備援
func TestEnglishCoursePages(t *testing.T) {
	st, err := storetest.Open(filepath.Join(t.TempDir(), "en.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	dist := courseDist()
	var fail error
	c := newCourseSEO(dist, func(ctx context.Context, id string) (store.CourseMap, *store.CourseMap, error) {
		if fail != nil {
			return store.CourseMap{}, nil, fail
		}
		return st.CourseMapWithEnglish(ctx, id)
	})
	now := time.Now()
	c.now = func() time.Time { return now }
	h := newStaticHandlerWithCourses(dist, openAccess, c)
	api := c.apiHandler()
	meta := func(p string) (m pageMeta) {
		t.Helper()
		rec := get(api, http.MethodGet, "/api/seo/page?path="+p, nil)
		if err := json.Unmarshal(rec.Body.Bytes(), &m); err != nil || rec.Code != 200 {
			t.Fatalf("%s: %d %v %s", p, rec.Code, err, rec.Body)
		}
		return m
	}

	rec := get(h, http.MethodGet, "/en/courses/web", nil)
	body := rec.Body.String()
	for _, w := range []string{"<title>Test Course Four: test search title · evoleap</title>", "Test description: web.", `"inLanguage":"en"`, `"name":"All Courses","item":"https://evoleap.io/en/courses"}`, "Test web lesson", `rel="alternate"`} {
		if !strings.Contains(body, w) {
			t.Errorf("缺少 %q: %s", w, body)
		}
	}
	if rec.Code != 200 || rec.Header().Get("X-Robots-Tag") != "" {
		t.Errorf("%d %v", rec.Code, rec.Header())
	}
	if m := meta("/en/courses/web"); m.Lang != "en" || m.Noindex || m.NoEnglish || m.Title != "Test Course Four: test search title · evoleap" {
		t.Errorf("%+v", m)
	}
	if rec := get(h, http.MethodGet, "/en/courses/gone", nil); rec.Code != 404 {
		t.Errorf("沒有這門課: %d", rec.Code)
	}

	// 課名的譯文退回草稿:沒有英文版
	if _, err := st.SetI18n(context.Background(), "a@x", store.I18nSet{Kind: store.I18nCourse, Ref: "web", Path: "title", Lang: store.LangEN, Value: "x", Status: store.I18nDraft}); err != nil {
		t.Fatal(err)
	}
	now = now.Add(courseSEOTTL)
	rec = get(h, http.MethodGet, "/en/courses/web", nil)
	body = rec.Body.String()
	if rec.Code != 200 || rec.Header().Get("X-Robots-Tag") != "noindex, nofollow" || strings.Contains(body, `rel="alternate"`) || strings.Contains(body, "Test Course Four") {
		t.Errorf("沒有英文版: %d %v %s", rec.Code, rec.Header(), body)
	}
	if zh := get(h, http.MethodGet, "/courses/web", nil); zh.Code != 200 || zh.Header().Get("X-Robots-Tag") != "" || strings.Contains(zh.Body.String(), `rel="alternate"`) {
		t.Errorf("中文頁收錄但沒有 hreflang: %d %s", zh.Code, zh.Body)
	}
	if m := meta("/en/courses/web"); m.Path != "/courses/web" || !m.Noindex || !m.NoEnglish || m.Lang != "" {
		t.Errorf("%+v", m)
	}

	fail = errors.New("db down")
	now = now.Add(courseSEOTTL + staleMax)
	if rec := get(h, http.MethodGet, "/en/courses/web", nil); rec.Code != 503 || rec.Header().Get("Retry-After") == "" {
		t.Errorf("讀不到: %d", rec.Code)
	}
	if rec := get(api, http.MethodGet, "/api/seo/page?path=/en/courses/web", nil); rec.Code != 503 {
		t.Errorf("api 讀不到: %d", rec.Code)
	}
}

// 主題頁、規劃中章節:名稱讀資料庫;讀不到 503、資料庫沒有 404,過期後不拿舊資料頂替
func TestTopicAndChapterPages(t *testing.T) {
	st, err := storetest.Open(filepath.Join(t.TempDir(), "topic.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	dist := courseDist()
	c := newCourseSEO(dist, st.CourseMapWithEnglish)
	var fail error
	c.loadTopic = func(ctx context.Context, id string) (store.Topic, error) {
		if fail != nil {
			return store.Topic{}, fail
		}
		return st.TopicOf(ctx, id)
	}
	c.loadTopicCourses = func(ctx context.Context, topicID string) ([]store.ListedCourse, error) {
		all, err := st.ListCourses(ctx)
		if err != nil {
			return nil, err
		}
		return slices.DeleteFunc(all, func(lc store.ListedCourse) bool { return lc.TopicID != topicID }), nil
	}
	now := time.Now()
	c.now = func() time.Time { return now }
	h := newStaticHandlerWithCourses(dist, openAccess, c)
	has := func(path string, want ...string) {
		t.Helper()
		rec := get(h, http.MethodGet, path, nil)
		b := rec.Body.String()
		if rec.Code != 200 || rec.Header().Get("X-Robots-Tag") != "" || strings.Contains(b, "%SEO_") || !strings.Contains(b, `rel="alternate"`) {
			t.Fatalf("%s: %d %s", path, rec.Code, b)
		}
		for _, w := range want {
			if !strings.Contains(b, w) {
				t.Errorf("%s 缺少 %q: %s", path, w, b)
			}
		}
	}
	topic, err := st.TopicOf(context.Background(), "ai-apps")
	if err != nil {
		t.Fatal(err)
	}
	// 資料庫沒有的課(gone)不列
	has("/topics/ai-apps", "<title>"+topic.SEOTitle+" · evoleap</title>", `"@type":"ItemList"`, `"name":"測試課二"`, `"url":"https://evoleap.io/courses/advanced"`, `"@type":"Course"`, `"description":"測試課二的簡介。"`)
	advanced, _, err := st.CourseMapWithEnglish(context.Background(), "advanced")
	if err != nil {
		t.Fatal(err)
	}
	rec := get(h, http.MethodGet, "/courses/advanced/topic-1", nil)
	if rec.Code != 200 || !strings.Contains(rec.Body.String(), "<title>主題 1 "+advanced.Units[0].Title+" · evoleap</title>") {
		t.Errorf("章節頁: %d %s", rec.Code, rec.Body)
	}
	for _, p := range []string{"/topics/gone", "/courses/advanced/topic-9"} {
		if rec := get(h, http.MethodGet, p, nil); rec.Code != 404 {
			t.Errorf("%s: %d", p, rec.Code)
		}
	}
	fail = errors.New("db down")
	now = now.Add(courseSEOTTL + staleMax)
	if rec := get(h, http.MethodGet, "/topics/ai-apps", nil); rec.Code != 503 || rec.Header().Get("Retry-After") == "" {
		t.Errorf("讀不到: %d", rec.Code)
	}
}

// 資料庫新增的主題、課(不在任何靜態清單裡)直接有頁面、進 sitemap;不用改程式也不用重新 build。
// 沒有主題的課、未發布主題的課與主題頁一律 404、不進 sitemap。
func TestDatabaseOnlyTopicAndCourse(t *testing.T) {
	st, err := storetest.Open(filepath.Join(t.TempDir(), "dbonly.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	ctx := context.Background()
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	must(st.CreateTopic(ctx, "a", "fresh", "全新主題", "新主題標語", "/topics/fresh"))
	must(st.CreateCourse(ctx, "a", store.NewCourse{ID: "fresh-course", Title: "全新的課", Access: string(store.AccessFree), TopicID: "fresh"}))
	must(st.CreateCourse(ctx, "a", store.NewCourse{ID: "orphan", Title: "沒有主題的課", Access: string(store.AccessFree)}))
	units := `[{"id":"1","title":"u","lessons":[{"id":"1.2","title":"第二課","status":"open","script":"fresh/x.json"}]}]`
	must(st.ReplaceUnitsJSON("fresh-course", units))
	must(st.ReplaceUnitsJSON("orphan", units))

	dist := courseDist()
	dist["sitemap-pages.json"] = &fstest.MapFile{Data: []byte(`[{"loc":"https://evoleap.io/"}]`)}
	c := newCourseSEO(dist, st.CourseMapWithEnglish)
	c.loadTopic = st.TopicOf
	c.loadTopicCourses = func(ctx context.Context, topicID string) ([]store.ListedCourse, error) {
		all, err := st.ListCourses(ctx)
		return slices.DeleteFunc(all, func(lc store.ListedCourse) bool { return lc.TopicID != topicID }), err
	}
	now := time.Now()
	c.now = func() time.Time { return now }
	h := newStaticHandlerWithCourses(dist, openAccess, c)
	sitemap := sitemapHandlerWithCatalog(dist, st.OpenLessonKeys, st.EnglishCourseIDs, st.DraftPaths, func(ctx context.Context) (map[string]bool, error) { return sitemapCatalog(ctx, st) })
	status := func(p string) int { return get(h, http.MethodGet, p, nil).Code }
	inSitemap := func(loc string) bool {
		return strings.Contains(get(sitemap, http.MethodGet, "/sitemap.xml", nil).Body.String(), "<loc>https://evoleap.io"+loc+"</loc>")
	}

	// 未發布:主題頁、這個主題的課都 404
	for _, p := range []string{"/topics/fresh", "/courses/fresh-course", "/courses/fresh-course/1-2", "/courses/orphan", "/courses/orphan/1-2"} {
		if got := status(p); got != 404 {
			t.Errorf("未發布 %s: %d", p, got)
		}
	}
	// 發布後直接有頁面,內容來自資料庫
	published := false
	must(st.UpdateTopic(ctx, "a", "fresh", store.TopicPatch{Draft: &published}))
	now = now.Add(courseSEOTTL)
	topic := get(h, http.MethodGet, "/topics/fresh", nil)
	if topic.Code != 200 || !strings.Contains(topic.Body.String(), "全新主題 · evoleap") || !strings.Contains(topic.Body.String(), `"name":"全新的課"`) || !strings.Contains(topic.Body.String(), `href="https://evoleap.io/topics/fresh"`) {
		t.Errorf("主題頁: %d %s", topic.Code, topic.Body)
	}
	if rec := get(h, http.MethodGet, "/courses/fresh-course", nil); rec.Code != 200 || !strings.Contains(rec.Body.String(), "全新的課") {
		t.Errorf("課程總覽: %d %s", rec.Code, rec.Body)
	}
	if rec := get(h, http.MethodGet, "/courses/fresh-course/1-2", nil); rec.Code != 200 || !strings.Contains(rec.Body.String(), "第二課｜全新的課 · evoleap") || !strings.Contains(rec.Body.String(), `href="https://evoleap.io/courses/fresh-course/1-2"`) {
		t.Errorf("單課頁: %d %s", rec.Code, rec.Body)
	}
	for _, p := range []string{"/courses/fresh-course/9-9", "/courses/orphan", "/courses/orphan/1-2", "/topics/orphan", "/topics/nope"} {
		if got := status(p); got != 404 {
			t.Errorf("%s: %d", p, got)
		}
	}
	// sitemap:主題頁、課程總覽(含英文)、開放的單課;沒有主題的課不列
	for loc, want := range map[string]bool{"/topics/fresh": true, "/courses/fresh-course": true, "/courses/fresh-course/1-2": true, "/courses/orphan": false, "/courses/orphan/1-2": false} {
		if inSitemap(loc) != want {
			t.Errorf("sitemap %s 應該收錄=%v", loc, want)
		}
	}
	// 收回成未發布:頁面與 sitemap 都拿掉
	draft := true
	must(st.UpdateTopic(ctx, "a", "fresh", store.TopicPatch{Draft: &draft}))
	now = now.Add(courseSEOTTL)
	for _, p := range []string{"/topics/fresh", "/courses/fresh-course", "/courses/fresh-course/1-2"} {
		if got := status(p); got != 404 {
			t.Errorf("收回後 %s: %d", p, got)
		}
	}
}

// 亂掃不存在的課程網址:程序內記的資料庫結果有上限
func TestCourseSnapshotsBounded(t *testing.T) {
	c := newCourseSEO(courseDist(), func(context.Context, string) (store.CourseMap, *store.CourseMap, error) {
		return store.CourseMap{}, nil, store.ErrCourseNotFound
	})
	for i := 0; i < maxSnapshots*2; i++ {
		_, _, _ = c.meta(context.Background(), "/courses/x"+strconv.Itoa(i))
	}
	if len(c.courses) > maxSnapshots || len(c.negative) > maxNegative || len(c.known) > maxSnapshots {
		t.Errorf("記太多了: %d %d", len(c.courses), len(c.known))
	}
}

// 亂掃不存在的課不會擠掉真課程的快取
func TestNegativeDoesNotEvictReal(t *testing.T) {
	var calls atomic.Int32
	c := newCourseSEO(courseDist(), func(_ context.Context, id string) (store.CourseMap, *store.CourseMap, error) {
		if id == "web" {
			calls.Add(1)
			return store.CourseMap{ID: "web", Title: "網頁"}, nil, nil
		}
		return store.CourseMap{}, nil, store.ErrCourseNotFound
	})
	if _, err := c.snapshot(context.Background(), "web"); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < maxSnapshots*2; i++ {
		_, _ = c.snapshot(context.Background(), "x"+strconv.Itoa(i))
	}
	if _, err := c.snapshot(context.Background(), "web"); err != nil || calls.Load() != 1 {
		t.Errorf("真課程被擠掉: err=%v calls=%d", err, calls.Load())
	}
	if len(c.negative) > maxNegative {
		t.Errorf("負面結果太多: %d", len(c.negative))
	}
}

// 快取過期瞬間的併發請求只查一次資料庫
func TestSnapshotSingleflight(t *testing.T) {
	var calls atomic.Int32
	release := make(chan struct{})
	c := newCourseSEO(courseDist(), func(context.Context, string) (store.CourseMap, *store.CourseMap, error) {
		calls.Add(1)
		<-release
		return store.CourseMap{ID: "web", Title: "網頁"}, nil, nil
	})
	var wg sync.WaitGroup
	for i := 0; i < 8; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, err := c.snapshot(context.Background(), "web"); err != nil {
				t.Error(err)
			}
		}()
	}
	time.Sleep(100 * time.Millisecond)
	close(release)
	wg.Wait()
	if calls.Load() != 1 {
		t.Errorf("查了 %d 次", calls.Load())
	}
}

// 主題頁:個別課讀不到時略過,整頁照樣出
func TestTopicPageSkipsFailedCourse(t *testing.T) {
	c := newCourseSEO(courseDist(), func(_ context.Context, id string) (store.CourseMap, *store.CourseMap, error) {
		if id == "bad" {
			return store.CourseMap{}, nil, errors.New("db down")
		}
		return store.CourseMap{ID: id, Title: id, Description: "描述 " + id}, nil, nil
	})
	no := false
	fresh := &courseSnapshot{at: c.now(), descs: map[string]string{}, courses: []store.ListedCourse{
		{ID: "ok", Overview: &no}, {ID: "bad", Overview: &no},
	}}
	fresh.born = fresh.at
	c.fillDescs(fresh)
	if fresh.descs["ok"] != "描述 ok" || fresh.descs["bad"] != "" {
		t.Errorf("%v", fresh.descs)
	}
	if !fresh.at.Before(c.now()) {
		t.Errorf("有略過的課應縮短快取: %v", fresh.at)
	}
}

// 課程專頁沒有自己的 HTML:回單課頁(canonical 指向單課);單課不存在就 404。
func TestLessonProjectPageShell(t *testing.T) {
	dist := courseDist()
	h := newStaticHandlerWithCourses(dist, openAccess, newCourseSEO(dist, fixtureLoader(t)))
	lesson := get(h, http.MethodGet, "/courses/software/intro", nil)
	page := get(h, http.MethodGet, "/courses/software/intro/project", nil)
	if page.Code != http.StatusOK || page.Body.String() != lesson.Body.String() {
		t.Fatalf("project: %d %s", page.Code, page.Body)
	}
	if rec := get(h, http.MethodGet, "/courses/software/nope/project", nil); rec.Code != http.StatusNotFound {
		t.Fatalf("unknown lesson: %d", rec.Code)
	}
}
