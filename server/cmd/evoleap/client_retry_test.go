package main

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// MCP 工具(client.Do)遇到 409 page_not_open 會等頁面重連再試;其他錯誤不重試
func TestDoRetriesPageNotOpen(t *testing.T) {
	pageRetryWait, pageRetryEvery = 300*time.Millisecond, 10*time.Millisecond
	t.Cleanup(func() { pageRetryWait, pageRetryEvery = 8*time.Second, time.Second })

	var calls atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch {
		case strings.HasPrefix(r.URL.Path, "/reconnect"):
			if calls.Add(1) < 3 {
				w.WriteHeader(409)
				_, _ = w.Write([]byte(`{"error":"page_not_open","message":"現在沒有切在即時腳本頁"}`))
				return
			}
			_, _ = w.Write([]byte(`{"ok":true}`))
		case strings.HasPrefix(r.URL.Path, "/never"):
			calls.Add(1)
			w.WriteHeader(409)
			_, _ = w.Write([]byte(`{"error":"page_not_open","message":"現在沒有切在即時腳本頁"}`))
		default: // 別種 409(例如場景衝突)不重試
			calls.Add(1)
			w.WriteHeader(409)
			_, _ = w.Write([]byte(`{"error":"scene_conflict","message":"場景已被改過"}`))
		}
	}))
	defer srv.Close()
	c := newClient(srv.URL)

	var out struct{ OK bool }
	if err := c.Do("GET", "/reconnect", nil, &out); err != nil || !out.OK || calls.Load() != 3 {
		t.Fatalf("重連後應成功:err=%v ok=%v calls=%d", err, out.OK, calls.Load())
	}

	calls.Store(0)
	err := c.Do("GET", "/never", nil, nil)
	if err == nil || !strings.Contains(err.Error(), "已自動重試") || calls.Load() < 3 {
		t.Fatalf("一直連不上應回錯誤並註明重試:err=%v calls=%d", err, calls.Load())
	}

	calls.Store(0)
	if err := c.Do("PUT", "/conflict", map[string]int{"a": 1}, nil); err == nil || calls.Load() != 1 {
		t.Fatalf("scene_conflict 不該重試:err=%v calls=%d", err, calls.Load())
	}
}

// not_authorized(使用者拒絕或逾時)與 project_not_displayed 不重試;錯誤訊息要帶出 AI 看得懂的處理建議
func TestDoNoRetryNotAuthorized(t *testing.T) {
	pageRetryWait, pageRetryEvery = 300*time.Millisecond, 10*time.Millisecond
	t.Cleanup(func() { pageRetryWait, pageRetryEvery = 8*time.Second, time.Second })
	var calls atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/api/live-script/denied":
			w.WriteHeader(403)
			_, _ = w.Write([]byte(`{"error":"not_authorized"}`))
		case "/api/live-script/capture":
			w.WriteHeader(409)
			_, _ = w.Write([]byte(`{"error":"project_not_displayed","message":"沒有頁面顯示這個專案"}`))
		}
	}))
	defer srv.Close()
	c := newClient(srv.URL)
	err := c.Do("PUT", "/api/live-script/denied?project=p7", map[string]int{"a": 1}, nil)
	if err == nil || calls.Load() != 1 {
		t.Fatalf("not_authorized 不該重試:err=%v calls=%d", err, calls.Load())
	}
	var he *httpError
	if !errors.As(err, &he) || he.ErrorCode() != "not_authorized" {
		t.Fatalf("要帶出錯誤代碼: %v", err)
	}
	if err := c.Do("POST", "/api/live-script/capture", map[string]int{}, nil); err == nil || calls.Load() != 2 {
		t.Fatalf("project_not_displayed 不該重試:err=%v calls=%d", err, calls.Load())
	}
}

// 工具層:project 轉成 ?project=,not_authorized / project_not_displayed 的訊息帶處理建議
func TestToolErrorHintsOverHTTP(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("project") != "p7" {
			w.WriteHeader(400)
			_, _ = w.Write([]byte(`{"error":"project_required"}`))
			return
		}
		w.Header().Set("Content-Type", "application/json")
		switch r.Method {
		case "PUT":
			w.WriteHeader(403)
			_, _ = w.Write([]byte(`{"error":"not_authorized"}`))
		default:
			w.WriteHeader(409)
			_, _ = w.Write([]byte(`{"error":"project_not_displayed"}`))
		}
	}))
	defer srv.Close()
	c := &client{api: srv.URL, token: "evc_test", http: &http.Client{Timeout: 5 * time.Second}}
	text, isErr := callTool(t, c, "live_set_script", `{"project":"p7","script":{}}`)
	if !isErr || !strings.Contains(text, "按「允許」") || !strings.Contains(text, "p7") {
		t.Errorf("not_authorized: %q", text)
	}
	text, isErr = callTool(t, c, "live_get_timeline", `{"project":"p7"}`)
	if !isErr || !strings.Contains(text, "打開這個專案") {
		t.Errorf("project_not_displayed: %q", text)
	}
}
