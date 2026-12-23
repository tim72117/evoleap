package main

import (
	"net/http"
	"strings"
	"unicode/utf8"
)

// secureMiddleware 為所有回應加上共通安全標頭,並把含非法 UTF-8 的路徑/查詢參數擋成 400。
// 標頭只是預設值:/connect/mcp、/practice/git 在 handler 內自行 Set 的標頭會覆蓋這裡。
// 刻意不加完整 CSP(script-src):browser 演員需要 unsafe-eval。
func secureMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !utf8.ValidString(r.URL.Path) || !validQuery(r) {
			http.Error(w, "bad request", http.StatusBadRequest)
			return
		}
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "strict-origin-when-cross-origin")
		h.Set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		h.Set("X-Frame-Options", "SAMEORIGIN")
		h.Set("Content-Security-Policy", "frame-ancestors 'self'")
		if r.TLS != nil || strings.EqualFold(r.Header.Get("X-Forwarded-Proto"), "https") {
			h.Set("Strict-Transport-Security", "max-age=31536000")
		}
		next.ServeHTTP(w, r)
	})
}

// validQuery 檢查解碼後的查詢參數都是合法 UTF-8。
func validQuery(r *http.Request) bool {
	for k, vs := range r.URL.Query() {
		if !utf8.ValidString(k) {
			return false
		}
		for _, v := range vs {
			if !utf8.ValidString(v) {
				return false
			}
		}
	}
	return true
}
