package api

import (
	"net/http"
	"strconv"
	"strings"
	"testing"
)

func registerCookie(t *testing.T, h http.Handler, email string) *http.Cookie {
	t.Helper()
	rec := call(h, http.MethodPost, "/api/auth/register", `{"email":"`+email+`","password":"secret123","name":"Amy"}`, nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("register: %d %s", rec.Code, rec.Body)
	}
	return sessionFrom(t, rec)
}

func TestProgressRequiresLogin(t *testing.T) {
	h := newTestServer(t)
	if rec := call(h, http.MethodGet, "/api/progress?lesson=l0/0.0-tools.json", "", nil); rec.Code != http.StatusUnauthorized {
		t.Errorf("guest GET: %d %s", rec.Code, rec.Body)
	}
	body := `{"lesson":"l0/0.0-tools.json","positionMs":60000,"durationMs":300000}`
	if rec := call(h, http.MethodPut, "/api/progress", body, nil); rec.Code != http.StatusUnauthorized {
		t.Errorf("guest PUT: %d %s", rec.Code, rec.Body)
	}
}

func TestProgressSaveAndRead(t *testing.T) {
	h := newTestServer(t)
	amy := registerCookie(t, h, "amy@example.com")
	bob := registerCookie(t, h, "bob@example.com")

	if rec := call(h, http.MethodGet, "/api/progress?lesson=l0/0.0-tools.json", "", amy); rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"progress":null`) {
		t.Fatalf("no record yet: %d %s", rec.Code, rec.Body)
	}

	put := func(c *http.Cookie, lesson string, pos int) {
		t.Helper()
		body := `{"lesson":"` + lesson + `","positionMs":` + strconv.Itoa(pos) + `,"durationMs":300000}`
		if rec := call(h, http.MethodPut, "/api/progress", body, c); rec.Code != http.StatusNoContent {
			t.Fatalf("PUT: %d %s", rec.Code, rec.Body)
		}
	}
	put(amy, "l0/0.0-tools.json", 60000)
	put(amy, "l0/0.0-tools.json", 90000) // 同一課再存是覆蓋
	put(amy, "l0/0.1-project.json", 5000)
	put(bob, "l0/0.0-tools.json", 1000)

	rec := call(h, http.MethodGet, "/api/progress?lesson=l0/0.0-tools.json", "", amy)
	if !strings.Contains(rec.Body.String(), `"positionMs":90000`) {
		t.Errorf("single: %s", rec.Body)
	}
	rec = call(h, http.MethodGet, "/api/progress", "", amy)
	if strings.Count(rec.Body.String(), `"lesson"`) != 2 || strings.Contains(rec.Body.String(), `"positionMs":1000`) {
		t.Errorf("list should have only amy's two lessons: %s", rec.Body)
	}
}

func TestProgressValidation(t *testing.T) {
	h := newTestServer(t)
	c := registerCookie(t, h, "amy@example.com")
	for _, body := range []string{
		`{"lesson":"","positionMs":1,"durationMs":2}`,
		`{"lesson":"x","positionMs":-1,"durationMs":2}`,
		`{"lesson":"x","positionMs":1,"durationMs":999999999999}`,
		`{"lesson":"x","positionMs":5000,"durationMs":1000}`, // 位置大於總長
		`{"lesson":"x","positionMs":86400000,"durationMs":0}`,
		`{"lesson":"` + strings.Repeat("a", 201) + `","positionMs":1,"durationMs":2}`,
	} {
		if rec := call(h, http.MethodPut, "/api/progress", body, c); rec.Code != http.StatusBadRequest {
			t.Errorf("%.40s: want 400, got %d", body, rec.Code)
		}
	}
}

// 同一課的中文版、英文版共用同一個 key,進度分語言記:沒帶語言是中文,不認得的語言被擋
func TestProgressLang(t *testing.T) {
	h := newTestServer(t)
	amy := registerCookie(t, h, "amy@example.com")
	put := func(lang string, pos int) int {
		body := `{"lesson":"live:l0/0.0-tools.json","positionMs":` + strconv.Itoa(pos) + `,"durationMs":300000`
		if lang != "" {
			body += `,"lang":"` + lang + `"`
		}
		return call(h, http.MethodPut, "/api/progress", body+`}`, amy).Code
	}
	if put("", 10000) != http.StatusNoContent || put("en", 200000) != http.StatusNoContent {
		t.Fatal("PUT 該成功")
	}
	if code := put("fr", 1); code != http.StatusBadRequest {
		t.Errorf("不認得的語言: %d", code)
	}
	get := func(q string) string {
		return call(h, http.MethodGet, "/api/progress?lesson=live:l0/0.0-tools.json"+q, "", amy).Body.String()
	}
	if b := get(""); !strings.Contains(b, `"positionMs":10000`) || !strings.Contains(b, `"lang":"zh-Hant"`) {
		t.Errorf("沒帶語言是中文版: %s", b)
	}
	if b := get("&lang=en"); !strings.Contains(b, `"positionMs":200000`) || !strings.Contains(b, `"lang":"en"`) {
		t.Errorf("英文版: %s", b)
	}
	list := call(h, http.MethodGet, "/api/progress", "", amy).Body.String()
	if strings.Count(list, `"lang"`) != 2 || strings.Count(list, `"lesson":"lesson:ls`) != 2 {
		t.Errorf("兩個語言版各一筆,課都是 lesson:<key>: %s", list)
	}
}

// watchedDeltaMs:實際播放毫秒,跨次累加;沒帶當 0(舊前端);負數或超過單次上限(120000)回 400。
func TestProgressWatchedDelta(t *testing.T) {
	h := newTestServer(t)
	amy := registerCookie(t, h, "amy@example.com")
	put := func(extra string) int {
		return call(h, http.MethodPut, "/api/progress", `{"lesson":"l0/0.0-tools.json","positionMs":5000,"durationMs":300000`+extra+`}`, amy).Code
	}
	if c := put(`,"watchedDeltaMs":4000`); c != http.StatusNoContent {
		t.Fatalf("with delta: %d", c)
	}
	if c := put(``); c != http.StatusNoContent { // 舊前端不帶
		t.Fatalf("no delta: %d", c)
	}
	if c := put(`,"watchedDeltaMs":6000`); c != http.StatusNoContent {
		t.Fatalf("second delta: %d", c)
	}
	for _, bad := range []string{`,"watchedDeltaMs":-1`, `,"watchedDeltaMs":120001`} {
		if c := put(bad); c != http.StatusBadRequest {
			t.Errorf("%s: want 400, got %d", bad, c)
		}
	}
	for _, url := range []string{"/api/progress?lesson=l0/0.0-tools.json", "/api/progress"} {
		if rec := call(h, http.MethodGet, url, "", amy); !strings.Contains(rec.Body.String(), `"watchedMs":10000`) {
			t.Errorf("%s: %s", url, rec.Body)
		}
	}
}

// 會員每次造訪明細:POST 記一筆、PUT 回報;訪客端點遇會員仍不存;別人的紀錄動不了;管理員看得到。
func TestMemberViewsAPI(t *testing.T) {
	h := newTestServer(t)
	amy := registerCookie(t, h, "amy@example.com")
	bob := registerCookie(t, h, "bob@example.com")
	if rec := call(h, http.MethodPost, "/api/member/views", `{"lesson":"l0/0.0.json"}`, nil); rec.Code != http.StatusUnauthorized {
		t.Fatalf("未登入: %d", rec.Code)
	}
	if rec := call(h, http.MethodPost, "/api/member/views", `{"lesson":""}`, amy); rec.Code != http.StatusBadRequest {
		t.Fatalf("空課: %d", rec.Code)
	}
	rec := call(h, http.MethodPost, "/api/member/views", `{"lesson":"l0/0.0.json","from":"https://www.google.com/x"}`, amy)
	id := between(rec.Body.String(), `"id":"`, `"}`)
	if rec.Code != http.StatusOK || id == "" {
		t.Fatalf("open: %d %s", rec.Code, rec.Body)
	}
	if rec := call(h, http.MethodPut, "/api/member/views/"+id, `{"watchedMs":-1}`, amy); rec.Code != http.StatusBadRequest {
		t.Errorf("負數: %d", rec.Code)
	}
	if rec := call(h, http.MethodPut, "/api/member/views/"+id, `{"watchedMs":4000,"visibleMs":6000,"events":[{"t":10,"e":"play"}]}`, amy); rec.Code != http.StatusNoContent {
		t.Fatalf("report: %d %s", rec.Code, rec.Body)
	}
	if rec := call(h, http.MethodPut, "/api/member/views/"+id, `{"watchedMs":4000}`, bob); rec.Code != http.StatusNotFound {
		t.Errorf("他人: %d", rec.Code)
	}
	// 訪客端點遇會員仍 204 不存
	if rec := call(h, http.MethodPost, "/api/guest/views", `{"lesson":"l0/0.0.json"}`, amy); rec.Code != http.StatusNoContent {
		t.Errorf("guest 端點遇會員: %d", rec.Code)
	}
}
