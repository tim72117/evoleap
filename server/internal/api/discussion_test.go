package api

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/tim72117/evoleap/internal/auth"
	"github.com/tim72117/evoleap/internal/store"
)

// discussionServer 是最近一次 newDiscussionServer 建的伺服器(直接塞資料、重置限流用)
var discussionServer *Server

// newDiscussionServer 建一個有一課開了專頁與討論區的伺服器,回傳那一課的固定 key(board)。
func newDiscussionServer(t *testing.T) (http.Handler, string) {
	t.Helper()
	st := openTestStore(t)
	ctx := context.Background()
	m, err := st.CourseMapOf(ctx, "launch", true)
	if err != nil {
		t.Fatal(err)
	}
	lesson := m.Units[0].Lessons[0]
	script := `{"title":"t","page":{"title":"專頁","intro":"i","discussion":true},"cast":{},"steps":[]}`
	if err := st.PutScript(ctx, "test", lesson.Script, "launch", lesson.ID, []byte(script)); err != nil {
		t.Fatal(err)
	}
	discussionServer = New(Config{Store: st, Signer: auth.NewSigner("test-secret", time.Hour)})
	return discussionServer.Routes(), lesson.Key
}

func TestLessonPage(t *testing.T) {
	h, board := newDiscussionServer(t)
	var m struct {
		Units []struct {
			Lessons []struct{ ID, Key string }
		}
	}
	if err := json.Unmarshal(call(h, http.MethodGet, "/api/courses/launch/map", "", nil).Body.Bytes(), &m); err != nil {
		t.Fatal(err)
	}
	var all []struct{ ID, Key string }
	for _, u := range m.Units {
		all = append(all, u.Lessons...)
	}
	first, second := all[0], all[1]
	rec := call(h, http.MethodGet, "/api/lesson-page/launch/"+first.ID, "", nil)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), "專頁") || !strings.Contains(rec.Body.String(), board) || strings.Contains(rec.Body.String(), `"steps"`) {
		t.Fatalf("page: %d %s", rec.Code, rec.Body)
	}
	// 沒寫 page 的課:沒有專頁,也沒有討論區
	for _, path := range []string{"/api/lesson-page/launch/" + second.ID, "/api/discussion/" + second.Key, "/api/discussion/video-editor"} {
		if rec := call(h, http.MethodGet, path, "", nil); rec.Code != http.StatusNotFound {
			t.Fatalf("%s: %d %s", path, rec.Code, rec.Body)
		}
	}
}

func TestCourseMapMarksLessonPage(t *testing.T) {
	h, _ := newDiscussionServer(t)
	var m store.CourseMap
	if err := json.Unmarshal(call(h, http.MethodGet, "/api/courses/launch/map", "", nil).Body.Bytes(), &m); err != nil {
		t.Fatal(err)
	}
	for i, l := range m.Units[0].Lessons {
		if l.Page != (i == 0) {
			t.Fatalf("lesson %s page=%v", l.ID, l.Page)
		}
	}
}

func TestDiscussion(t *testing.T) {
	h, board := newDiscussionServer(t)
	base := "/api/discussion/" + board
	register := func(email, name string) *http.Cookie {
		rec := call(h, http.MethodPost, "/api/auth/register", `{"email":"`+email+`","password":"secret123","name":"`+name+`"}`, nil)
		if rec.Code != http.StatusOK {
			t.Fatalf("register: %d %s", rec.Code, rec.Body)
		}
		return sessionFrom(t, rec)
	}
	amy := register("amy@example.com", "Amy")
	bob := register("bobsecret@example.com", "") // 沒填名稱:預設是 Email 前半段,不可公開

	post := func(c *http.Cookie, body string, want int) string {
		rec := call(h, http.MethodPost, base, body, c)
		if rec.Code != want {
			t.Fatalf("post %s: %d %s", body, rec.Code, rec.Body)
		}
		var v struct{ ID string }
		json.Unmarshal(rec.Body.Bytes(), &v)
		return v.ID
	}
	list := func(c *http.Cookie) string { return call(h, http.MethodGet, base, "", c).Body.String() }

	post(nil, `{"body":"hi"}`, http.StatusUnauthorized)
	post(amy, `{"body":"   "}`, http.StatusBadRequest)
	post(amy, `{"body":"`+strings.Repeat("字", 1001)+`"}`, http.StatusBadRequest)
	post(amy, `{"body":"a‮b"}`, http.StatusBadRequest)
	top := post(amy, `{"body":"<b>方向</b>"}`, http.StatusOK)
	reply := post(bob, `{"body":"同意","parentId":"`+top+`"}`, http.StatusOK)
	post(amy, `{"body":"第二層","parentId":"`+reply+`"}`, http.StatusNotFound)

	got := list(nil)
	for _, bad := range []string{"@example.com", "bobsecret", "userId"} {
		if strings.Contains(got, bad) {
			t.Fatalf("list leaks %q: %s", bad, got)
		}
	}
	if !strings.Contains(got, `"canPost":false`) || !strings.Contains(got, `"name":"學員"`) || strings.Contains(got, `"canDelete":true`) {
		t.Fatalf("guest list: %s", got)
	}
	if rec := call(h, http.MethodGet, "/api/discussion/other", "", nil); rec.Code != http.StatusNotFound {
		t.Fatalf("unknown board: %d", rec.Code)
	}

	if rec := call(h, http.MethodDelete, base+"/"+top, "", bob); rec.Code != http.StatusNotFound {
		t.Fatalf("delete others: %d %s", rec.Code, rec.Body)
	}
	// 主文有回覆:作者刪除只清內容,回覆留著
	if rec := call(h, http.MethodDelete, base+"/"+top, "", amy); rec.Code != http.StatusNoContent {
		t.Fatalf("delete own: %d %s", rec.Code, rec.Body)
	}
	if got := list(nil); strings.Contains(got, "方向") || !strings.Contains(got, `"deleted":true`) || !strings.Contains(got, "同意") {
		t.Fatalf("after delete: %s", got)
	}
	// 最後一則回覆刪掉,空殼一起消失
	if rec := call(h, http.MethodDelete, base+"/"+reply, "", bob); rec.Code != http.StatusNoContent {
		t.Fatalf("delete reply: %d %s", rec.Code, rec.Body)
	}
	if got := list(nil); !strings.Contains(got, `"posts":[]`) {
		t.Fatalf("not empty: %s", got)
	}
	// amy 已用 1 次成功加 1 次失敗(回覆的回覆),再 3 次後被限流
	for range 3 {
		post(amy, `{"body":"x"}`, http.StatusOK)
	}
	post(amy, `{"body":"x"}`, http.StatusTooManyRequests)
}

// 管理員(白名單內且經 Google 驗證)才有整串刪除權;密碼註冊的白名單 Email 不算(isAdmin 的規則另有測試)。
func TestPublicName(t *testing.T) {
	for _, c := range [][3]string{
		{"Amy", "amy.lin@example.com", "Amy"},
		{"Amy.Lin", "amy.lin@example.com", "學員"},
		{"x@y.z", "amy@example.com", "學員"},
		{" ", "amy@example.com", "學員"},
	} {
		if got := publicName(c[0], c[1]); got != c[2] {
			t.Errorf("publicName(%q,%q)=%q", c[0], c[1], got)
		}
	}
}

// 回覆上限、每日上限、分頁、兒童模式不能刪。
func TestDiscussionLimits(t *testing.T) {
	_, board := newDiscussionServer(t)
	s := discussionServer
	h := s.Routes()
	base := "/api/discussion/" + board
	rec := call(h, http.MethodPost, "/api/auth/register", `{"email":"cat@example.com","password":"secret123","name":"Cat"}`, nil)
	cat := sessionFrom(t, rec)
	ctx := context.Background()
	top, err := s.cfg.Store.CreateDiscussionPost(ctx, board, "", "other", "top")
	if err != nil {
		t.Fatal(err)
	}
	for range store.MaxDiscussionReplies {
		if _, err := s.cfg.Store.CreateDiscussionPost(ctx, board, top, "other", "r"); err != nil {
			t.Fatal(err)
		}
	}
	if rec := call(h, http.MethodPost, base, `{"body":"x","parentId":"`+top+`"}`, cat); rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), "thread_full") {
		t.Fatalf("full thread: %d %s", rec.Code, rec.Body)
	}
	for range store.DiscussionPageSize {
		s.cfg.Store.CreateDiscussionPost(ctx, board, "", "other", "more")
	}
	if got := call(h, http.MethodGet, base, "", nil).Body.String(); !strings.Contains(got, `"more":true`) || strings.Contains(got, `"body":"top"`) {
		t.Fatalf("page 1: %s", got)
	}
	if got := call(h, http.MethodGet, base+"?offset=20", "", nil).Body.String(); !strings.Contains(got, `"more":false`) || !strings.Contains(got, `"body":"top"`) {
		t.Fatalf("page 2: %s", got)
	}

	var me struct{ ID string }
	s.discussion = newRateLimiter(1000, time.Minute)
	for i := range discussionDayLimit - 1 { // 上面「串已滿」那次也算了一次
		rec := call(h, http.MethodPost, base, `{"body":"d"}`, cat)
		if rec.Code != http.StatusOK {
			t.Fatalf("post %d: %d %s", i, rec.Code, rec.Body)
		}
		json.Unmarshal(rec.Body.Bytes(), &me)
	}
	// 刪掉一則也不能多發;記憶體計數重置(模擬另一個實例)後仍由資料庫擋
	call(h, http.MethodDelete, base+"/"+me.ID, "", cat)
	if rec := call(h, http.MethodPost, base, `{"body":"d"}`, cat); rec.Code != http.StatusTooManyRequests {
		t.Fatalf("day limit: %d %s", rec.Code, rec.Body)
	}

	// 兒童模式不能刪(自己家長帳號發的也一樣)
	rec = call(h, http.MethodPost, "/api/kids/children", `{"name":"Kid"}`, cat)
	var created struct{ Child struct{ ID string } }
	json.Unmarshal(rec.Body.Bytes(), &created)
	rec = call(h, http.MethodPost, "/api/kids/mode", `{"childId":"`+created.Child.ID+`"}`, cat)
	var kc *http.Cookie
	for _, c := range rec.Result().Cookies() {
		if c.Name == kidsCookie {
			kc = c
		}
	}
	if kc == nil {
		t.Fatalf("kids mode: %d %s", rec.Code, rec.Body)
	}
	req := httptest.NewRequest(http.MethodDelete, base+"/"+top, nil)
	req.AddCookie(cat)
	req.AddCookie(kc)
	res := httptest.NewRecorder()
	h.ServeHTTP(res, req)
	if res.Code != http.StatusForbidden {
		t.Fatalf("kids delete: %d %s", res.Code, res.Body)
	}
}
