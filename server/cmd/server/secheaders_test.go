package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestSecureMiddleware(t *testing.T) {
	inner := http.NewServeMux()
	inner.HandleFunc("/page", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html")
		w.Write([]byte("ok"))
	})
	inner.HandleFunc("/api/x", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte("{}"))
	})
	inner.HandleFunc("/connect/mcp", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Content-Security-Policy", "frame-ancestors 'none'")
		w.Header().Set("Referrer-Policy", "no-referrer")
	})
	h := secureMiddleware(inner)
	cases := []struct {
		name, target, proto string
		status              int
		hsts                bool
		xfo, csp, ref       string
	}{
		{"html", "/page", "", 200, false, "SAMEORIGIN", "frame-ancestors 'self'", "strict-origin-when-cross-origin"},
		{"json", "/api/x", "", 200, false, "SAMEORIGIN", "frame-ancestors 'self'", "strict-origin-when-cross-origin"},
		{"404", "/nope", "", 404, false, "SAMEORIGIN", "frame-ancestors 'self'", "strict-origin-when-cross-origin"},
		{"https", "/page", "https", 200, true, "SAMEORIGIN", "frame-ancestors 'self'", "strict-origin-when-cross-origin"},
		{"mcp", "/connect/mcp", "", 200, false, "DENY", "frame-ancestors 'none'", "no-referrer"},
		{"bad path", "/api/courses/%FF%FE/map", "", 400, false, "", "", ""},
		{"bad query", "/page?q=%FF", "", 400, false, "", "", ""},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			req := httptest.NewRequest("GET", c.target, nil)
			if c.proto != "" {
				req.Header.Set("X-Forwarded-Proto", c.proto)
			}
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, req)
			if rec.Code != c.status {
				t.Fatalf("status %d, want %d", rec.Code, c.status)
			}
			if got := rec.Header().Get("Strict-Transport-Security") != ""; got != c.hsts {
				t.Errorf("hsts=%v want %v", got, c.hsts)
			}
			if c.status == 400 {
				return
			}
			hd := rec.Header()
			if hd.Get("X-Content-Type-Options") != "nosniff" || hd.Get("Permissions-Policy") == "" {
				t.Errorf("missing nosniff/permissions-policy")
			}
			if hd.Get("X-Frame-Options") != c.xfo || hd.Get("Content-Security-Policy") != c.csp || hd.Get("Referrer-Policy") != c.ref {
				t.Errorf("headers %v", hd)
			}
		})
	}
}
