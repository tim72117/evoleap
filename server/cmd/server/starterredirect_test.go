package main

import (
	"context"
	"net/http"
	"testing"

	"github.com/tim72117/evoleap/internal/store"
)

func TestStarterRedirect(t *testing.T) {
	load := fixtureLoader(t)
	renamed := false
	dist := courseDist()
	dist[redirectsFile] = redirectsFixture()
	h := newStaticHandlerWithCourses(dist, openAccess, newCourseSEO(dist, func(ctx context.Context, id string) (store.CourseMap, *store.CourseMap, error) {
		zh, en, err := load(ctx, id)
		if renamed && id == "software" {
			next := map[string]string{"0.intro": "1.1", "0.0": "1.2", "0.1": "1.3", "0.2": "1.4", "0.3": "1.5"}
			units := append([]store.MapUnit(nil), zh.Units...)
			for i := range units {
				units[i].Lessons = append([]store.MapLesson(nil), units[i].Lessons...)
				for j, l := range units[i].Lessons {
					if n, ok := next[l.ID]; ok {
						units[i].Lessons[j].ID = n
					} else {
						units[i].Lessons[j].ID = "9" + l.ID
					}
				}
			}
			zh.Units = units
		}
		return zh, en, err
	}))
	// 改號之前:舊網址照常開
	if rec := get(h, http.MethodGet, "/courses/software/intro", nil); rec.Code != 200 {
		t.Fatalf("改號前: %d", rec.Code)
	}
	renamed = true
	h = newStaticHandlerWithCourses(dist, openAccess, newCourseSEO(dist, func(ctx context.Context, id string) (store.CourseMap, *store.CourseMap, error) {
		zh, en, err := load(ctx, id)
		if id == "software" {
			units := append([]store.MapUnit(nil), zh.Units...)
			units[0].Lessons = append([]store.MapLesson(nil), units[0].Lessons...)
			units[0].Lessons[0].ID = "1.1"
			zh.Units = units[:1]
			units[0].Lessons = units[0].Lessons[:1]
		}
		return zh, en, err
	}))
	rec := get(h, http.MethodGet, "/courses/software/intro?aspect=portrait", nil)
	if rec.Code != http.StatusMovedPermanently || rec.Header().Get("Location") != "/courses/software/1-1?aspect=portrait" {
		t.Fatalf("改號後: %d %q", rec.Code, rec.Header().Get("Location"))
	}
	// 表裡沒有的不存在課號照常 404
	if rec := get(h, http.MethodGet, "/courses/software/99", nil); rec.Code != 404 {
		t.Fatalf("不存在: %d", rec.Code)
	}
}
