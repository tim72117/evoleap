package main

import (
	"context"
	"encoding/json"
	"errors"
	"io/fs"
	"net/http"
	"os"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"github.com/tim72117/evoleap/internal/api"
	"github.com/tim72117/evoleap/internal/store"
)

const contentDir = "../../../web/src/content/"

func redirectsFixture() *fstest.MapFile {
	body, err := os.ReadFile(contentDir + redirectsFile)
	if err != nil {
		panic(err)
	}
	return &fstest.MapFile{Data: body}
}

// 和 web/src/content/redirects.test.ts 同一份案例
func TestRedirectCases(t *testing.T) {
	body, err := os.ReadFile(contentDir + "redirects.cases.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct {
		URL      string
		Status   int
		Location string
	}
	if err := json.Unmarshal(body, &cases); err != nil {
		t.Fatal(err)
	}
	h := newStaticHandler(testDist(), openAccess)
	for _, c := range cases {
		for _, method := range []string{http.MethodGet, http.MethodHead} {
			rec := get(h, method, c.URL, nil)
			if rec.Code != c.Status || rec.Header().Get("Location") != c.Location {
				t.Errorf("%s %s: %d %q, want %d %q", method, c.URL, rec.Code, rec.Header().Get("Location"), c.Status, c.Location)
			}
			if got := rec.Header().Get("Cache-Control"); got != "public, max-age=86400" {
				t.Errorf("%s: Cache-Control = %q", c.URL, got)
			}
		}
	}
	// ai-agent 現在有課:課號網址不轉(只有課程總覽與舊路徑 unit-0 轉到主題頁)
	if rec := get(h, http.MethodGet, "/courses/ai-agent/1-1-ai", nil); rec.Header().Get("Location") != "" {
		t.Errorf("/courses/ai-agent/1-1-ai 不應轉址: %q", rec.Header().Get("Location"))
	}
	// 只有 GET、HEAD
	if rec := get(h, http.MethodPost, "/proposal", nil); rec.Code != 404 {
		t.Errorf("POST /proposal: %d", rec.Code)
	}
	if rec := get(h, http.MethodPost, "/courses/tools", nil); rec.Header().Get("Location") != "" {
		t.Errorf("POST /courses/tools 不應轉址: %q", rec.Header().Get("Location"))
	}
}

// 內部頁的轉址在權限檢查之後,/en 底下也不透露
func TestRedirectInternal(t *testing.T) {
	h := newStaticHandler(testDist(), func(*http.Request) api.Access { return api.AccessDenied })
	for _, p := range []string{"/base", "/base/git-sandbox", "/en/base", "/en/base/git-sandbox"} {
		rec := get(h, http.MethodGet, p, nil)
		if rec.Code != 404 || rec.Header().Get("Location") != "" {
			t.Errorf("%s: %d %q", p, rec.Code, rec.Header().Get("Location"))
		}
	}
	h = newStaticHandler(testDist(), openAccess)
	for p, want := range map[string]string{"/base/": "/base/docs", "/base/index.html": "/base/docs", "/base/git-sandbox": "/practice/git"} {
		if rec := get(h, http.MethodGet, p, nil); rec.Code != 301 || rec.Header().Get("Location") != want {
			t.Errorf("%s: %d %q, want %q", p, rec.Code, rec.Header().Get("Location"), want)
		}
	}
}

// 單課網址歷史:接在轉址表後面一次到位;有課在用的網址不查;資料庫讀不到回 503
func TestRedirectLessonHistory(t *testing.T) {
	load := fixtureLoader(t)
	dbDown := false
	dist := courseDist()
	dist[redirectsFile] = redirectsFixture()
	courses := newCourseSEO(dist, func(ctx context.Context, id string) (store.CourseMap, *store.CourseMap, error) {
		if dbDown {
			return store.CourseMap{}, nil, errors.New("down")
		}
		return load(ctx, id)
	})
	courses.history = func(_ context.Context, course, slug string) (string, bool, error) {
		switch course + "/" + slug {
		case "web/9-1":
			return "1-1", false, nil
		case "web/8-8":
			return "1-2", false, nil
		case "software/1-1":
			return "1-9", false, nil
		case "web/9-2":
			return "", true, nil
		case "web/9-3":
			return "", false, errors.New("down")
		}
		return "", false, nil
	}
	h := newStaticHandlerWithCourses(dist, openAccess, courses)
	for _, c := range []struct {
		path, location, cache string
		status                int
	}{
		{"/courses/web/9-1?x=1", "/courses/web/1-1?x=1", "public, max-age=3600", 301},
		{"/courses/web/9-1/", "/courses/web/1-1", "public, max-age=3600", 301},
		{"/en/courses/web/9-1", "/en/courses/web/1-1", "public, max-age=3600", 301},
		{"/topics/web/8-8", "/courses/web/1-2", "public, max-age=3600", 301},
		// 表的目標又改過號(假資料的軟體課沒有 1-1)
		{"/courses/tools/intro", "/courses/software/1-9", "public, max-age=3600", 301},
		{"/courses/web/9-2", "", "public, max-age=3600", 410},
		{"/courses/web/9-3", "", "no-store", 503},
		{"/courses/web/9-4", "", "no-cache", 404},
		// 表裡的舊網址現在有課(假資料的軟體課是改號前的):照常開
		{"/courses/software/intro", "", "no-cache", 200},
		{"/courses/software/1-0", "", "no-cache", 200},
	} {
		rec := get(h, http.MethodGet, c.path, nil)
		if rec.Code != c.status || rec.Header().Get("Location") != c.location || rec.Header().Get("Cache-Control") != c.cache {
			t.Errorf("%s: %d %q %q, want %d %q %q", c.path, rec.Code, rec.Header().Get("Location"), rec.Header().Get("Cache-Control"), c.status, c.location, c.cache)
		}
	}
	dbDown = true
	courses.courses = map[string]*courseSnapshot{}
	// 舊網址本身是單課網址、要查資料庫才知道的:503
	for _, p := range []string{"/courses/web/9-1", "/courses/software/intro"} {
		if rec := get(h, http.MethodGet, p, nil); rec.Code != 503 || rec.Header().Get("Location") != "" {
			t.Errorf("資料庫讀不到 %s: %d", p, rec.Code)
		}
	}
	// 其他的照表暫時轉
	for p, want := range map[string]string{
		"/topics/web/0-1":          "/courses/web/0-1",
		"/en/topics/web/0-1":       "/en/courses/web/0-1",
		"/courses/tools/intro?x=1": "/courses/software/1-1?x=1",
		"/courses/vibe-coding/4-3": "/courses/software/2-2",
	} {
		rec := get(h, http.MethodGet, p, nil)
		if rec.Code != 302 || rec.Header().Get("Location") != want || rec.Header().Get("Cache-Control") != "no-store" {
			t.Errorf("資料庫讀不到 %s: %d %q %q, want 302 %q", p, rec.Code, rec.Header().Get("Location"), rec.Header().Get("Cache-Control"), want)
		}
	}
}

// asOf 之後目的地的課號改過或刪過:跟著原本那一課,即使課號被重用
func TestRedirectAsOf(t *testing.T) {
	dist := courseDist()
	dist[redirectsFile] = &fstest.MapFile{Data: []byte(`{"asOf":"2026-12-01","rules":[
		{"kind":"exact","from":"/old/moved","to":"/courses/web/1-1"},
		{"kind":"exact","from":"/old/deleted","to":"/courses/web/1-2"},
		{"kind":"exact","from":"/old/hidden","to":"/courses/web/1-3"},
		{"kind":"exact","from":"/old/same","to":"/courses/web/1-4"}]}`)}
	courses := newCourseSEO(dist, fixtureLoader(t))
	courses.historySince = func(_ context.Context, _, slug string, since time.Time) (string, bool, bool, error) {
		if want := time.Date(2026, 12, 2, 0, 0, 0, 0, time.UTC); !since.Equal(want) {
			t.Errorf("since = %v", since)
		}
		switch slug {
		case "1-1":
			return "5-5", false, true, nil
		case "1-2":
			return "", true, true, nil
		case "1-3":
			return "", false, true, nil
		}
		return "", false, false, nil
	}
	h := newStaticHandlerWithCourses(dist, openAccess, courses)
	for _, c := range []struct {
		path, location, cache string
		status                int
	}{
		{"/old/moved", "/courses/web/5-5", "public, max-age=3600", 301},
		{"/en/old/moved", "/en/courses/web/5-5", "public, max-age=3600", 301},
		{"/old/deleted", "/courses/web", "public, max-age=3600", 301},
		{"/old/hidden", "/courses/web", "no-store", 302},
		{"/old/same", "/courses/web/1-4", "public, max-age=86400", 301},
	} {
		rec := get(h, http.MethodGet, c.path, nil)
		if rec.Code != c.status || rec.Header().Get("Location") != c.location || rec.Header().Get("Cache-Control") != c.cache {
			t.Errorf("%s: %d %q %q, want %d %q %q", c.path, rec.Code, rec.Header().Get("Location"), rec.Header().Get("Cache-Control"), c.status, c.location, c.cache)
		}
	}
}

func TestRedirectBadSlug(t *testing.T) {
	dist := courseDist()
	dist[redirectsFile] = redirectsFixture()
	courses := newCourseSEO(dist, fixtureLoader(t))
	courses.history = func(_ context.Context, _, slug string) (string, bool, error) {
		t.Errorf("不該查歷史: %q", slug)
		return "", false, nil
	}
	courses.historySince = func(_ context.Context, _, slug string, _ time.Time) (string, bool, bool, error) {
		t.Errorf("不該查歷史: %q", slug)
		return "", false, false, nil
	}
	h := newStaticHandlerWithCourses(dist, openAccess, courses)
	for _, p := range []string{"/courses/web/%00", "/courses/web/%ff", "/courses/web/A-1", "/courses/web/" + strings.Repeat("1", 33), "/topics/web/%00", "/courses/tools/%ff"} {
		if rec := get(h, http.MethodGet, p, nil); rec.Code != 404 || rec.Header().Get("Location") != "" {
			t.Errorf("%s: %d %q", p, rec.Code, rec.Header().Get("Location"))
		}
	}
}

type brokenFS struct{ fstest.MapFS }

func (b brokenFS) ReadFile(name string) ([]byte, error) {
	if name == redirectsFile {
		return nil, fs.ErrPermission
	}
	return b.MapFS.ReadFile(name)
}

func TestRedirectLoad(t *testing.T) {
	if got := loadRedirects(fstest.MapFS{}); len(got.exact) != 0 {
		t.Errorf("沒有檔案應該是空表: %v", got.exact)
	}
	file := func(s string) fstest.MapFS { return fstest.MapFS{redirectsFile: {Data: []byte(s)}} }
	if got := loadRedirects(file(`[{"kind":"exact","from":"/a","to":"/b"}]`)); len(got.exact) != 1 || !got.since.IsZero() {
		t.Errorf("沒有 asOf: %v %v", got.exact, got.since)
	}
	for name, dist := range map[string]fs.FS{
		"讀取錯誤":     brokenFS{fstest.MapFS{}},
		"壞掉的 JSON": file(`[`),
		"沒有 rules": file(`{"asOf":"2026-12-01"}`),
		"壞掉的 asOf": file(`{"asOf":"12/1","rules":[{"kind":"gone","from":"/a"}]}`),
	} {
		func() {
			defer func() {
				if recover() == nil {
					t.Errorf("%s: 應該停止啟動", name)
				}
			}()
			loadRedirects(dist)
		}()
	}
}
