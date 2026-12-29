package scriptcheck

import (
	"fmt"
	"strings"
)

// 課程專頁(page 欄位)的格式:前端照這個形狀畫,寫錯會整頁畫不出來。
//
//	{ "title": …, "intro": …, "note"?: …, "discussion"?: bool,
//	  "stages"?: [{ "v", "title", "text", "changes"?: [], "prompts"?: [], "promptNote"?, "trial"? }],
//	  "upcoming"?: [字串], "videos"?: [{ "title", "url"?: https 網址 }] }
func init() {
	Register(Rule{ID: "lesson-page", Doc: "page(課程專頁)欄位要有 title、intro,清單的形狀要對,影片與下載網址要是 https", Tags: []string{"structure"}, Severity: SeverityError, Check: checkLessonPage})
}

func checkLessonPage(s *Script) []Issue {
	var out []Issue
	bad := func(path, format string, args ...any) {
		out = append(out, Issue{Path: path, Message: fmt.Sprintf(format, args...), Fix: "格式見 server/internal/scriptcheck/rule_lesson_page.go"})
	}
	https := func(v any) bool { u, ok := v.(string); return ok && strings.HasPrefix(u, "https://") }
	if d, ok := s.Raw["download"]; ok {
		m, _ := d.(map[string]any)
		if m == nil || !isText(m["label"]) || !https(m["url"]) {
			bad("download", "download 要有 label 與 https 的 url")
		}
	}
	v, ok := s.Raw["page"]
	if !ok {
		return out
	}
	page, ok := v.(map[string]any)
	if !ok {
		bad("page", "page 要是物件")
		return out
	}
	for _, k := range []string{"title", "intro"} {
		if !isText(page[k]) {
			bad("page."+k, "缺 %s", k)
		}
	}
	list := func(k string, each func(path string, v any)) {
		v, ok := page[k]
		if !ok {
			return
		}
		items, ok := v.([]any)
		if !ok {
			bad("page."+k, "%s 要是陣列", k)
			return
		}
		for i, item := range items {
			each(fmt.Sprintf("page.%s[%d]", k, i), item)
		}
	}
	list("stages", func(path string, v any) {
		m, _ := v.(map[string]any)
		if m == nil || !isText(m["v"]) || !isText(m["title"]) || !isText(m["text"]) {
			bad(path, "版本要有 v、title、text")
			return
		}
		for _, k := range []string{"changes", "prompts"} {
			if x, ok := m[k]; ok {
				items, isList := x.([]any)
				for _, item := range items {
					isList = isList && isText(item)
				}
				if !isList {
					bad(path+"."+k, "%s 要是字串陣列", k)
				}
			}
		}
	})
	list("upcoming", func(path string, v any) {
		if !isText(v) {
			bad(path, "upcoming 的項目要是字串")
		}
	})
	list("videos", func(path string, v any) {
		m, _ := v.(map[string]any)
		if m == nil || !isText(m["title"]) {
			bad(path, "影片要有 title")
		} else if u, ok := m["url"]; ok && !https(u) {
			bad(path+".url", "影片網址要是 https")
		}
	})
	return out
}

func isText(v any) bool { s, ok := v.(string); return ok && strings.TrimSpace(s) != "" }
