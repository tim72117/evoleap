package main

import (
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
