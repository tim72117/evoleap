package main

import (
	"context"
	"errors"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/tim72117/evoleap/internal/store"
	"github.com/tim72117/evoleap/internal/store/storetest"
)

// 未發佈主題的主題頁、課程頁是 404(不洩漏標題),網址不進 sitemap
func TestDraftTopicSEOAndSitemap(t *testing.T) {
	st, err := storetest.Open(filepath.Join(t.TempDir(), "test.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	ctx := context.Background()
	m, err := st.CourseMapOf(ctx, "web", false)
	if err != nil {
		t.Fatal(err)
	}
	draft := true
	if err := st.UpdateTopic(ctx, "a", m.TopicID, store.TopicPatch{Draft: &draft}); err != nil {
		t.Fatal(err)
	}
	c := &courseSEO{load: st.CourseMapWithEnglish, loadTopic: st.TopicOf, now: time.Now, courses: map[string]*courseSnapshot{},
		entries: map[string]courseEntry{
			"/topics/x":    {Path: "/topics/x", Kind: "topic", Topic: m.TopicID},
			"/courses/web": {Path: "/courses/web", Kind: "overview", Course: "web", CoursePath: "/courses/web"},
		}}
	for p := range c.entries {
		if meta, _, err := c.meta(ctx, p); !errors.Is(err, errNoSuchPage) {
			t.Errorf("%s: %+v %v", p, meta, err)
		}
	}
	hidden, err := st.DraftPaths(ctx)
	if err != nil {
		t.Fatal(err)
	}
	pages := []sitemapPage{{Loc: "https://e.io/"}, {Loc: "https://e.io/courses/web"}, {Loc: "https://e.io/en/courses/web"}, {Loc: "https://e.io/courses/web/1-1"}}
	if m.TopicPath != "" {
		pages = append(pages, sitemapPage{Loc: "https://e.io" + m.TopicPath})
	}
	got := sitemapXML(pages, nil, nil, hidden)
	if strings.Count(got, "<url>") != 1 {
		t.Errorf("sitemap: %s", got)
	}
	open, err := st.OpenLessonKeys(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for k := range open {
		if strings.HasPrefix(k, "web/") {
			t.Errorf("未發佈的課不算開放: %s", k)
		}
	}
}
