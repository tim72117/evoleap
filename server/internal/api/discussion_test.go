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

func TestDiscussion(t *testing.T) {
	h := newTestServer(t)
	const base = "/api/discussion/video-editor"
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
	s := New(Config{Store: openTestStore(t), Signer: auth.NewSigner("test-secret", time.Hour)})
	h := s.Routes()
	const base = "/api/discussion/video-editor"
	rec := call(h, http.MethodPost, "/api/auth/register", `{"email":"cat@example.com","password":"secret123","name":"Cat"}`, nil)
	cat := sessionFrom(t, rec)
	ctx := context.Background()
	top, err := s.cfg.Store.CreateDiscussionPost(ctx, "video-editor", "", "other", "top")
	if err != nil {
		t.Fatal(err)
	}
	for range store.MaxDiscussionReplies {
		if _, err := s.cfg.Store.CreateDiscussionPost(ctx, "video-editor", top, "other", "r"); err != nil {
			t.Fatal(err)
		}
	}
	if rec := call(h, http.MethodPost, base, `{"body":"x","parentId":"`+top+`"}`, cat); rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), "thread_full") {
		t.Fatalf("full thread: %d %s", rec.Code, rec.Body)
	}
	for range store.DiscussionPageSize {
		s.cfg.Store.CreateDiscussionPost(ctx, "video-editor", "", "other", "more")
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
