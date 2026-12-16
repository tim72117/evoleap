package api

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	"github.com/tim72117/evoleap/internal/store"
)

// 未發佈的主題:公開的讀取路徑只有管理員看得到;發佈後恢復
func TestDraftTopicGating(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	amy := registerCookie(t, env.h, "amy@example.com")
	boss := env.googleCookie(t, "boss@example.com")

	var m store.CourseMap
	if err := json.Unmarshal(call(env.h, http.MethodGet, "/api/courses/web/map", "", nil).Body.Bytes(), &m); err != nil {
		t.Fatal(err)
	}
	script, lesson := "", ""
	for _, u := range m.Units {
		for _, l := range u.Lessons {
			if script == "" && l.Status == store.LessonOpen && l.Access == store.AccessFree {
				script, lesson = l.Script, l.ID
			}
		}
	}
	if script == "" || m.TopicID == "" {
		t.Fatalf("測試資料的 web 要有主題與一課免費開放的課: %+v", m)
	}
	if err := env.st.PutScript(context.Background(), "a", script, "web", lesson, []byte(`{"v":1}`)); err != nil {
		t.Fatal(err)
	}
	publish := func(draft string) {
		t.Helper()
		rec := call(env.h, http.MethodPatch, "/api/admin/topics/"+m.TopicID, `{"draft":`+draft+`}`, boss)
		if rec.Code != http.StatusOK {
			t.Fatalf("patch: %d %s", rec.Code, rec.Body)
		}
	}
	publish("true")

	for _, path := range []string{"/api/courses/web/map", "/api/topics/" + m.TopicID + "/page", "/api/scripts/" + script} {
		for name, c := range map[string]*http.Cookie{"訪客": nil, "會員": amy} {
			if rec := call(env.h, http.MethodGet, path, "", c); rec.Code != http.StatusNotFound {
				t.Errorf("%s %s: %d", name, path, rec.Code)
			}
		}
		rec := call(env.h, http.MethodGet, path, "", boss)
		if rec.Code != http.StatusOK || rec.Header().Get("Cache-Control") != "private, no-store" {
			t.Errorf("管理員 %s: %d %q", path, rec.Code, rec.Header().Get("Cache-Control"))
		}
	}
	topicMark, courseMark := `"id":"`+m.TopicID+`"`, `"id":"web"`
	for path, mark := range map[string]string{"/api/topics": topicMark, "/api/courses": courseMark} {
		rec := call(env.h, http.MethodGet, path, "", amy)
		if strings.Contains(rec.Body.String(), mark) || strings.Contains(rec.Body.String(), `"draft"`) || !strings.HasPrefix(rec.Header().Get("Cache-Control"), "public, max-age=") || rec.Header().Get("Vary") != "Cookie" {
			t.Errorf("會員 %s: %q %s", path, rec.Header().Get("Cache-Control"), rec.Body)
		}
		rec = call(env.h, http.MethodGet, path, "", boss)
		if !strings.Contains(rec.Body.String(), mark) || !strings.Contains(rec.Body.String(), `"draft":true`) || rec.Header().Get("Cache-Control") != "private, no-store" {
			t.Errorf("管理員 %s: %q %s", path, rec.Header().Get("Cache-Control"), rec.Body)
		}
	}
	views := call(env.h, http.MethodGet, "/api/topics/views", "", nil)
	if body := views.Body.String(); strings.Contains(body, `"`+m.TopicID+`"`) || strings.Contains(body, `"web/`) {
		t.Errorf("views: %s", body)
	}
	if cc := views.Header().Get("Cache-Control"); cc != "public, max-age=300" || views.Header().Get("Vary") != "Cookie" {
		t.Errorf("views 快取: %q %q", cc, views.Header().Get("Vary"))
	}
	if cc := call(env.h, http.MethodGet, "/api/topics/views", "", boss).Header().Get("Cache-Control"); cc != "private, no-store" {
		t.Errorf("管理員 views 快取: %q", cc)
	}
	// -open-studio:訪客也看得到未發佈的內容,不能共用快取
	open := New(Config{Store: env.st, OpenAdmin: true}).Routes()
	for _, path := range []string{"/api/topics", "/api/courses", "/api/topics/views"} {
		if cc := call(open, http.MethodGet, path, "", nil).Header().Get("Cache-Control"); cc != "private, no-store" {
			t.Errorf("open-studio %s: %q", path, cc)
		}
	}

	publish("false")
	for _, path := range []string{"/api/courses/web/map", "/api/topics/" + m.TopicID + "/page", "/api/scripts/" + script} {
		if rec := call(env.h, http.MethodGet, path, "", nil); rec.Code != http.StatusOK {
			t.Errorf("發佈後 %s: %d", path, rec.Code)
		}
	}
}

// 已發佈的課共用未發佈主題底下的腳本:照引用它的那一課把關
func TestDraftTopicSharedScript(t *testing.T) {
	ctx := context.Background()
	env := newAdminEnv(t, "boss@example.com")
	mapOf := func(id string) (m store.CourseMap) {
		t.Helper()
		if err := json.Unmarshal(call(env.h, http.MethodGet, "/api/courses/"+id+"/map", "", nil).Body.Bytes(), &m); err != nil {
			t.Fatal(err)
		}
		return m
	}
	web := mapOf("web")
	ownerLesson := web.Units[0].Lessons[0].ID
	var list struct{ Courses []struct{ ID string } }
	if err := json.Unmarshal(call(env.h, http.MethodGet, "/api/courses", "", nil).Body.Bytes(), &list); err != nil {
		t.Fatal(err)
	}
	other, lesson := "", ""
	for _, c := range list.Courses {
		if m := mapOf(c.ID); other == "" && m.TopicID != web.TopicID && c.ID != "kids" && len(m.Units) > 0 && len(m.Units[0].Lessons) > 0 {
			other, lesson = c.ID, m.Units[0].Lessons[0].ID
		}
	}
	if other == "" {
		t.Fatal("測試資料要有另一個主題的課")
	}
	for _, p := range []string{"shared/a.json", "shared/a.voice.json", "shared/a.mix.json", "shared/own.json"} {
		if err := env.st.PutScript(ctx, "a", p, "web", ownerLesson, []byte(`{"v":1}`)); err != nil {
			t.Fatal(err)
		}
	}
	script, status, access := "shared/a.json", store.LessonOpen, string(store.AccessFree)
	patch := store.LessonPatch{Script: &script, Status: &status, Access: &access}
	if err := env.st.UpdateLesson(ctx, "a", other, lesson, patch); err != nil {
		t.Fatal(err)
	}
	if rec := call(env.h, http.MethodPatch, "/api/admin/topics/"+web.TopicID, `{"draft":true}`, env.googleCookie(t, "boss@example.com")); rec.Code != http.StatusOK {
		t.Fatalf("patch: %d %s", rec.Code, rec.Body)
	}
	expect := func(path string, code int) {
		t.Helper()
		rec := call(env.h, http.MethodGet, "/api/scripts/"+path, "", nil)
		if rec.Code != code || (code == http.StatusOK && rec.Body.String() != `{"v":1}`) {
			t.Errorf("%s: %d %s, want %d", path, rec.Code, rec.Body, code)
		}
	}
	for _, p := range []string{"shared/a.json", "shared/a.voice.json", "shared/a.mix.json"} {
		expect(p, http.StatusOK)
	}
	expect("shared/own.json", http.StatusNotFound)

	// 共用的主腳本所屬那一課的其他檔(子腳本、開場、試做)跟著主腳本放行
	if err := env.st.UpdateLesson(ctx, "a", "web", ownerLesson, store.LessonPatch{Script: &script}); err != nil {
		t.Fatal(err)
	}
	expect("shared/own.json", http.StatusOK)

	access = string(store.AccessLoginFree)
	if err := env.st.UpdateLesson(ctx, "a", other, lesson, patch); err != nil {
		t.Fatal(err)
	}
	expect(script, http.StatusUnauthorized)
	status = store.LessonDraft
	if err := env.st.UpdateLesson(ctx, "a", other, lesson, patch); err != nil {
		t.Fatal(err)
	}
	expect(script, http.StatusNotFound)
}

// MCP 的位置說明:管理員看得到未發佈主題的課名
func TestDraftTopicDescribePlace(t *testing.T) {
	ctx := context.Background()
	env := newAdminEnv(t, "boss@example.com")
	m, err := env.st.CourseMapOf(ctx, "web", true)
	if err != nil {
		t.Fatal(err)
	}
	if rec := call(env.h, http.MethodPatch, "/api/admin/topics/"+m.TopicID, `{"draft":true}`, env.googleCookie(t, "boss@example.com")); rec.Code != http.StatusOK {
		t.Fatalf("patch: %d %s", rec.Code, rec.Body)
	}
	lesson := m.Units[0].Lessons[0]
	loc := mcpLocation{found: true, place: mcpPlace{"web", lesson.ID}}
	admin := store.User{Email: "boss@example.com", GoogleVerified: true}
	for name, c := range map[string]struct {
		cfg  Config
		user store.User
		want bool
	}{
		"管理員":          {Config{Store: env.st, AdminEmails: "boss@example.com"}, admin, true},
		"-open-studio": {Config{Store: env.st, OpenAdmin: true}, store.User{}, true},
		"會員":           {Config{Store: env.st, AdminEmails: "boss@example.com"}, store.User{Email: "amy@example.com"}, false},
	} {
		got, err := New(c.cfg).describePlace(ctx, c.user, loc, "http://x")
		if err != nil || strings.Contains(got, "「"+m.Title+"」") != c.want || strings.Contains(got, "「"+lesson.Title+"」") != c.want {
			t.Errorf("%s: %v %s", name, err, got)
		}
	}
}
