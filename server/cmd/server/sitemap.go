package main

import (
	"context"
	"encoding/json"
	"encoding/xml"
	"io/fs"
	"log"
	"net/http"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"sync"

	"github.com/tim72117/evoleap/internal/store"
)

// sitemap.xml 由資料庫決定哪些頁要收錄:前端 build 只輸出靜態頁的清單(dist/sitemap-pages.json,見 web/scripts/seo.mjs),
// 主題頁、課程總覽(含英文版)與單課頁都由資料庫產生(catalogPages):單課只列已開放(open)的,
// 草稿、規劃中與先不公開單元的不列。
// 英文版課程總覽同樣看資料庫:沒有英文版的課不列英文網址,中文網址也不放 hreflang。
// 沒有種子備援:沒接資料庫時只列非課頁(也沒有英文課程頁)。

// sitemapPagesFile 是前端 build 輸出的頁面清單(只給 server 讀,不對外提供)
const sitemapPagesFile = "sitemap-pages.json"

// sitemapPage 是 sitemap-pages.json 的一筆
type sitemapPage struct {
	Loc      string   `json:"loc"`
	Priority *float64 `json:"priority,omitempty"`
	// Alternates 是這一頁的各語言版本(含自己),輸出成 xhtml:link hreflang,讓搜尋引擎知道哪些網址是同一頁的不同語言
	Alternates []struct {
		Lang string `json:"lang"`
		Loc  string `json:"loc"`
	} `json:"alternates,omitempty"`
	Lesson *struct {
		Course string `json:"course"`
		ID     string `json:"id"`
	} `json:"lesson,omitempty"`
	// English:這一頁的英文版取決於這門課有沒有英文譯文;EnglishOnly 表示這一筆本身就是英文頁(沒有譯文就整筆不列),
	// 否則只拿掉 Alternates
	English     string `json:"english,omitempty"`
	EnglishOnly bool   `json:"englishOnly,omitempty"`
	// LessonsOf:這一筆不是一頁,Loc 是課程網址,展開成這門課每個已開放的課;Staged 是軟體課的網址規則(lessonSlug)
	LessonsOf *struct {
		Course string `json:"course"`
		Staged bool   `json:"staged,omitempty"`
	} `json:"lessonsOf,omitempty"`
}

// locsOf 回傳清單的一筆實際要輸出的網址
func locsOf(p sitemapPage, opened map[string]bool) []string {
	if p.Lesson != nil && !opened[p.Lesson.Course+"/"+p.Lesson.ID] {
		return nil
	}
	if p.LessonsOf == nil {
		return []string{p.Loc}
	}
	var out []string
	for key := range opened {
		if id, ok := strings.CutPrefix(key, p.LessonsOf.Course+"/"); ok {
			out = append(out, p.Loc+"/"+store.LessonSlug(p.LessonsOf.Staged, id))
		}
	}
	slices.Sort(out)
	return slices.Compact(out)
}

// openLessons 回傳已開放的課(「課程 id/課號」為 key);沒接資料庫時為 nil
type openLessons func(context.Context) (map[string]bool, error)

// isDraftURL:這個網址屬於未發佈的主題嗎。hidden 是主題頁與課程總覽的路徑(store.DraftPaths),課程底下的網址、英文版也算。
func isDraftURL(loc string, hidden map[string]bool) bool {
	u, err := url.Parse(loc)
	if err != nil || len(hidden) == 0 {
		return false
	}
	p := strings.TrimPrefix(u.Path, "/en")
	if rest, ok := strings.CutPrefix(p, "/courses/"); ok {
		id, _, _ := strings.Cut(rest, "/")
		if hidden["/courses/"+id] {
			return true
		}
	}
	return hidden[p]
}

// 課程相關頁面(主題頁、課程總覽與英文版、單課)不在 sitemap-pages.json:有哪些由資料庫決定(catalog,見 sitemapCatalog),
// 新增一門課或一個主題不用改程式或重新 build。catalog 的 key:"topic:<主題頁網址>"、"course:<課程 id>"(有自己總覽頁的課)。
const (
	catalogTopicPrefix  = "topic:"
	catalogCoursePrefix = "course:"
)

// sitemapCatalog 讀出資料庫裡有哪些公開的主題頁與課程總覽:已發布的主題(網址是 /topics/<主題>;主題頁就是課程總覽的不列),
// 與有自己總覽頁而且有主題的課(未發布主題的課另由 drafts 擋)。
func sitemapCatalog(ctx context.Context, st *store.Store) (map[string]bool, error) {
	topics, err := st.ListTopics(ctx)
	if err != nil {
		return nil, err
	}
	out := map[string]bool{}
	for _, t := range topics {
		if t.Draft {
			continue
		}
		if p := firstNonEmpty(t.Path, "/topics/"+t.ID); strings.HasPrefix(p, "/topics/") {
			out[catalogTopicPrefix+p] = true
		}
	}
	// 包含單元全部先不公開的課(它的總覽頁照常收錄,和先前一樣);沒有主題的課不是公開頁
	courses, err := st.ListCoursesFor(ctx, true, false)
	if err != nil {
		return nil, err
	}
	for _, c := range courses {
		if c.TopicID != "" && (c.Overview == nil || *c.Overview) {
			out[catalogCoursePrefix+c.ID] = true
		}
	}
	return out, nil
}

// catalogPages 把資料庫的主題與課展開成 sitemap 的頁面(和 sitemap-pages.json 的格式相同,後面照同一套規則處理:
// 英文版看譯文、單課只列已開放的、未發布主題的網址不列);origin 取自清單裡第一個網址
func catalogPages(catalog map[string]bool, pages []sitemapPage) []sitemapPage {
	if len(catalog) == 0 || len(pages) == 0 {
		return nil
	}
	u, err := url.Parse(pages[0].Loc)
	if err != nil || u.Host == "" {
		return nil
	}
	origin := u.Scheme + "://" + u.Host
	prio := func(v float64) *float64 {
		if v == 0 {
			return nil
		}
		return &v
	}
	keys := make([]string, 0, len(catalog))
	for k := range catalog {
		keys = append(keys, k)
	}
	slices.Sort(keys)
	var out []sitemapPage
	for _, k := range keys {
		if p, ok := strings.CutPrefix(k, catalogTopicPrefix); ok {
			out = append(out, sitemapPage{Loc: origin + p, Priority: prio(topicPagePriority)})
			continue
		}
		id, ok := strings.CutPrefix(k, catalogCoursePrefix)
		if !ok {
			continue
		}
		traits := courseTraitsByID[id]
		zh, en := origin+"/courses/"+id, origin+"/en/courses/"+id
		alternates := []struct {
			Lang string `json:"lang"`
			Loc  string `json:"loc"`
		}{{"zh-Hant", zh}, {"en", en}, {"x-default", zh}}
		out = append(out,
			sitemapPage{Loc: zh, Priority: prio(traits.overviewPriority), Alternates: alternates, English: id},
			sitemapPage{Loc: en, Priority: prio(0.8), Alternates: alternates, English: id, EnglishOnly: true},
			sitemapPage{Loc: zh, Priority: prio(traits.lessonPriority), LessonsOf: &struct {
				Course string `json:"course"`
				Staged bool   `json:"staged,omitempty"`
			}{Course: id, Staged: traits.style == "staged"}},
		)
	}
	return out
}

// sitemapHandler 回傳 /sitemap.xml 的處理(沒有資料庫裡的主題與課程清單,只列 sitemap-pages.json 的頁面)。
func sitemapHandler(dist fs.FS, open, english, drafts openLessons) http.Handler {
	return sitemapHandlerWithCatalog(dist, open, english, drafts, nil)
}

// sitemapHandlerWithCatalog 回傳 /sitemap.xml 的處理;dist 裡沒有 sitemap-pages.json(例如只有佔位的 embed)時回 nil。
// catalog 是資料庫裡的主題與課程總覽(sitemapCatalog):課程相關頁面只列這裡有的;沒接資料庫時為 nil。
func sitemapHandlerWithCatalog(dist fs.FS, open, english, drafts, catalog openLessons) http.Handler {
	body, err := fs.ReadFile(dist, sitemapPagesFile)
	if err != nil {
		return nil
	}
	var pages []sitemapPage
	if err := json.Unmarshal(body, &pages); err != nil {
		panic("sitemap-pages.json: " + err.Error())
	}
	// 公開端點:已開放的課的查詢由呼叫端包快取(cachedOpenLessons);組好的 XML 依已開放的課(mapID)記著,沒變就不重組
	var mu sync.Mutex
	var cachedXML string
	var cachedID, cachedEnglishID, cachedDraftID, cachedCatalogID uintptr
	var haveXML bool
	render := func(ctx context.Context) (string, error) {
		var opened, translated map[string]bool
		var err error
		if open != nil {
			if opened, err = open(ctx); err != nil {
				return "", err
			}
		}
		if english != nil {
			// 譯文清單讀不到只是這次不列英文網址,不讓整份 sitemap 失敗
			if translated, err = english(ctx); err != nil {
				log.Printf("sitemap 讀不到英文課程清單:%v", err)
				translated = nil
			}
		}
		var hidden map[string]bool
		if drafts != nil {
			// 讀不到就整份失敗,不能把未發佈的網址列出去
			if hidden, err = drafts(ctx); err != nil {
				return "", err
			}
		}
		var listed map[string]bool
		if catalog != nil {
			// 讀不到就整份失敗:沒有主題與課的清單,課程頁會整批消失
			if listed, err = catalog(ctx); err != nil {
				return "", err
			}
		}
		id, englishID, draftID, catalogID := mapID(opened), mapID(translated), mapID(hidden), mapID(listed)
		mu.Lock()
		defer mu.Unlock()
		if !haveXML || cachedID != id || cachedEnglishID != englishID || cachedDraftID != draftID || cachedCatalogID != catalogID {
			all := append(slices.Clone(pages), catalogPages(listed, pages)...)
			cachedXML, cachedID, cachedEnglishID, cachedDraftID, cachedCatalogID, haveXML = sitemapXML(all, opened, translated, hidden), id, englishID, draftID, catalogID, true
		}
		return cachedXML, nil
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		xmlBody, err := render(r.Context())
		if err != nil {
			http.Error(w, "sitemap unavailable", http.StatusServiceUnavailable)
			return
		}
		w.Header().Set("Content-Type", "application/xml; charset=utf-8")
		w.Header().Set("Cache-Control", "public, max-age=300")
		if r.Method == http.MethodHead {
			return
		}
		_, _ = w.Write([]byte(xmlBody))
	})
}

func sitemapXML(pages []sitemapPage, opened, translated, hidden map[string]bool) string {
	var b strings.Builder
	b.WriteString("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\" xmlns:xhtml=\"http://www.w3.org/1999/xhtml\">\n")
	for _, p := range pages {
		if p.English != "" && !translated[p.English] {
			if p.EnglishOnly {
				continue
			}
			p.Alternates = nil
		}
		for _, u := range locsOf(p, opened) {
			if isDraftURL(u, hidden) {
				continue
			}
			var loc strings.Builder
			_ = xml.EscapeText(&loc, []byte(u))
			b.WriteString("  <url><loc>" + loc.String() + "</loc>")
			for _, a := range p.Alternates {
				var href, lang strings.Builder
				_ = xml.EscapeText(&href, []byte(a.Loc))
				_ = xml.EscapeText(&lang, []byte(a.Lang))
				b.WriteString("<xhtml:link rel=\"alternate\" hreflang=\"" + lang.String() + "\" href=\"" + href.String() + "\"/>")
			}
			if p.Priority != nil {
				b.WriteString("<priority>" + strconv.FormatFloat(*p.Priority, 'f', 1, 64) + "</priority>")
			}
			b.WriteString("</url>\n")
		}
	}
	b.WriteString("</urlset>\n")
	return b.String()
}
