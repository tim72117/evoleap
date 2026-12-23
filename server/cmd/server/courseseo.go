package main

// 課程相關頁面(課程總覽、單課、規劃中章節、主題頁、全部課程)的 <title>、description、noindex 與結構化資料:請求時讀資料庫組出來,
// 組法只寫在這裡(瀏覽器端換頁讀 GET /api/seo/page 拿同一份)。前端 build(web/src/seo/build.ts)
// 只輸出站名與網址(dist/course-pages.json)和每種頁面一份留好空位的 HTML(dist/course-shells/),沒有課程或主題清單,也沒有備援。
// 有哪些頁完全由資料庫決定:/topics/<主題>、/courses/<課程>、/en/courses/<課程>、/courses/<課程>/<課號> 都是請求時才問資料庫,
// 新增一門課或一個主題只要寫資料庫,不用改程式、不用重新 build 或部署(讀資料庫的結果在程序內記 courseSEOTTL)。
//   - 資料庫讀不到(或沒接資料庫):503 + Retry-After
//   - 資料庫沒有這個主題、這門課或這一課(含未發布主題的課、沒有主題的課):404
// 英文版只有課程總覽(/en/courses/<課程>):課名有已發布的英文譯文才有;沒有的回中文頁並 noindex(static.go),中文頁也不放 hreflang。
// 沒翻的個別欄位保留中文(和 ?lang=en 的 API、瀏覽器畫面一致)。譯文只從資料庫讀,讀不到同樣回 503。
// 只用公開的課程地圖(草稿當成規劃中),和 GET /api/courses/{id}/map 給訪客的內容相同。
// 每門課的課程地圖在程序內記 courseSEOTTL;過期後讀不到,短期(staleMax)內沿用舊結果並記 log(爬蟲遇到 503 比看到幾分鐘前的資料傷害大,和 openset.go 一致),完全沒有舊結果才回 503。

import (
	"context"
	"encoding/json"
	"errors"
	"io/fs"
	"log"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf16"

	"golang.org/x/sync/singleflight"

	"github.com/tim72117/evoleap/internal/store"
)

const (
	// coursePagesFile 是前端 build 輸出的站名與網址(只給 server 讀,不對外提供)
	coursePagesFile = "course-pages.json"
	courseSEOTTL    = time.Minute
	// courseLoadTimeout:資料庫卡住時不讓頁面一直等,當作讀不到
	courseLoadTimeout = 5 * time.Second
	retryAfterSeconds = "30"
)

// 頁面 HTML 裡的空位,和 web/src/seo/build.ts 一致
const (
	titleSlot       = "%SEO_TITLE%"
	descriptionSlot = "%SEO_DESCRIPTION%"
	robotsSlot      = "<!--seo:robots-->"
	jsonLDSlot      = "<!--seo:jsonld-->"
	pathSlot        = "%SEO_PATH%"   // canonical、og:url、hreflang 的網址(中文網址;英文總覽的 /en 前綴已寫在樣板裡)
	ogTypeSlot      = "%SEO_OGTYPE%" // og:type
)

// courseShellDir 是課程相關頁面的 HTML 樣板在 dist 裡的資料夾(只給 server 用,不直接對外提供):每種頁面一份
const courseShellDir = "course-shells"

// 樣板種類(檔名 <種類>.html,和 web/src/seo/build.ts 的 COURSE_SHELLS 一致)
var courseShellKinds = []string{"topic", "overview", "overview-en", "lesson"}

// courseTraits 是少數課程的例外設定(資料庫沒有對應欄位);沒列的課是預設:單課頁版型 topic、sitemap 不給優先度。
// 新增一般的課不用改這裡。
type courseTraits struct {
	style string // 單課頁版型(標題、描述、麵包屑的組法):staged 分階段的軟體課、kids 兒童課、launch 從做好到上線;預設 topic
	// sitemap 的 <priority>;0 不輸出
	overviewPriority, lessonPriority float64
}

var courseTraitsByID = map[string]courseTraits{
	"software":    {style: "staged"},
	"web":         {overviewPriority: 0.8},
	"launch":      {style: "launch", overviewPriority: 0.3, lessonPriority: 0.2},
	"claude-code": {overviewPriority: 0.9},
	"kids":        {style: "kids", overviewPriority: 0.8},
}

// topicPagePriority 是所有主題頁(/topics/<主題>)在 sitemap 的優先度
const topicPagePriority = 0.9

// chapterSlugPrefix 是規劃中章節頁(還沒有單課的單元)的網址前綴:/courses/<課程>/topic-<單元 id>
const chapterSlugPrefix = "topic-"

// 不收錄的頁面沒有 hreflang(和 web/src/seo/pages.ts 的 headTags 一致)
var alternateLink = regexp.MustCompile(`\s*<link rel="alternate" hreflang="[^"]*" href="[^"]*" data-seo>`)

var (
	errNoSuchPage  = errors.New("no such course page")
	errNoEnglish   = errors.New("course page has no english version")
	errUnavailable = errors.New("course database unavailable")
)

type courseManifest struct {
	Site       string `json:"site"`
	Origin     string `json:"origin"`
	CourseList struct {
		Name string `json:"name"`
		Path string `json:"path"`
	} `json:"courseList"`
}

// courseEntry 是一個課程相關網址的解析結果(網址形狀決定,存不存在要看資料庫)
type courseEntry struct {
	Path       string
	Course     string
	CoursePath string
	// Kind:overview(課程總覽,Lang 是 en 時為英文版)、chapter(規劃中章節:資料庫只有單元)、topic(主題頁)、lesson(單課頁)
	Kind string
	// Slug:單課網址的最後一段
	Slug  string
	Style string
	// ListLessons:總覽頁的結構化資料列出每一課(不分階段的課)
	ListLessons bool
	// Chapter:規劃中章節對到的單元(單元 id)與章節編號(「主題 1」),名稱讀資料庫
	Chapter *struct{ Unit, Label string }
	// Topic:主題頁讀哪一個主題(網址 /topics/<主題 id>)
	Topic string
	// Lang:英文版課程總覽(/en/courses/<課程>)是 "en",其餘空的
	Lang   string
	OgType string
}

// pageMeta 和前端的 PageMeta(web/src/seo/pages.ts)同一個形狀
type pageMeta struct {
	Path        string `json:"path"`
	Title       string `json:"title"`
	Description string `json:"description"`
	Noindex     bool   `json:"noindex,omitempty"`
	OgType      string `json:"ogType,omitempty"`
	JSONLD      []any  `json:"jsonLd,omitempty"`
	Lang        string `json:"lang,omitempty"`
	// NoEnglish:這門課沒有英文版,瀏覽器端不放 hreflang(和 server 的 HTML 一致)
	NoEnglish bool `json:"noEnglish,omitempty"`
}

// courseLoader 讀一門課的公開課程地圖與英文版(沒有英文版時 en 是 nil);課程不存在回 store.ErrCourseNotFound
type courseLoader func(ctx context.Context, id string) (zh store.CourseMap, en *store.CourseMap, err error)

// topicLoader 讀一個主題;不存在回 store.ErrTopicNotFound
type topicLoader func(ctx context.Context, id string) (store.Topic, error)

// topicCoursesLoader 讀一個主題底下公開的課(依順序);主題頁的結構化資料用
type topicCoursesLoader func(ctx context.Context, topicID string) ([]store.ListedCourse, error)

// courseSnapshot 是某一刻讀到的課程地圖(nil 代表資料庫沒有這門課);主題頁用 topic、courses、descs
type courseSnapshot struct {
	topic   *store.Topic         // nil:資料庫沒有這個主題(或還沒發布)
	courses []store.ListedCourse // 主題底下的課
	descs   map[string]string    // 沒有自己總覽頁的課 id → 描述(沒有描述用簡介)

	// enUnavailable:譯文這次讀不到(en 是 nil,但不代表沒有英文版)
	enUnavailable bool
	m             *store.CourseMap
	en            *store.CourseMap // nil:沒有英文版
	at            time.Time        // 快取判斷用(沿用舊結果時會往後挪,讓短時間內不再重讀)
	born          time.Time        // 實際讀到資料的時間,沿用舊結果的期限從這算
}

type renderedPage struct {
	from *courseSnapshot
	page *page
}

type courseSEO struct {
	manifest courseManifest
	shells   map[string]*page // 課程相關頁面的 HTML 樣板,key 是樣板種類(courseShellKinds)
	load     courseLoader     // nil:沒接資料庫
	// loadTopic:主題頁用;nil 時主題頁回 503
	loadTopic topicLoader
	// loadTopicCourses:主題頁列出主題底下的課;nil 時不列
	loadTopicCourses topicCoursesLoader
	// history 查單課網址的改號、刪課紀錄(store.LessonURLRedirect);nil 時不查
	history func(ctx context.Context, courseID, slug string) (newSlug string, gone bool, err error)
	// historySince 查 since 之後的紀錄,給轉址表的目的地用(store.LessonURLMovedSince);nil 時不查
	historySince func(ctx context.Context, courseID, slug string, since time.Time) (newSlug string, gone, moved bool, err error)
	ttl          time.Duration
	now          func() time.Time

	mu sync.Mutex
	// known:讀過資料庫的課程 id → 資料庫有沒有這門課(不過期;資料庫讀不到時,轉址表的舊網址靠它判斷要不要等資料庫,見 knownLesson)
	known    map[string]bool
	courses  map[string]*courseSnapshot
	negative map[string]*courseSnapshot // 資料庫沒有的課/主題(負面結果),上限與期限都比 courses 小
	flight   singleflight.Group         // 同一個 key 的資料庫讀取只做一次
	rendered map[string]renderedPage
}

// newCourseSEO 讀 dist 的站名網址與 HTML 樣板;沒有清單(例如只有佔位的 embed)時回 nil。
func newCourseSEO(dist fs.FS, load courseLoader) *courseSEO {
	body, err := fs.ReadFile(dist, coursePagesFile)
	if err != nil {
		return nil
	}
	c := &courseSEO{load: load, ttl: courseSEOTTL, now: time.Now, shells: map[string]*page{}, known: map[string]bool{}, courses: map[string]*courseSnapshot{}, rendered: map[string]renderedPage{}}
	if err := json.Unmarshal(body, &c.manifest); err != nil {
		panic(coursePagesFile + ": " + err.Error())
	}
	for _, kind := range courseShellKinds {
		shell, err := fs.ReadFile(dist, courseShellDir+"/"+kind+".html")
		if err != nil {
			panic(coursePagesFile + ": " + err.Error())
		}
		c.shells[kind] = newPage(shell, false)
	}
	return c
}

// lessonSlugPattern:網址裡的課程 id、課號(長度同 lesson_url_history.old_slug)
var lessonSlugPattern = regexp.MustCompile(`^[a-z0-9-]{1,32}$`)

// badLessonSlug 回報 p 是某門課底下的網址,但最後一段不可能是課號(固定網址的頁除外)
func (c *courseSEO) badLessonSlug(p string) bool {
	if c == nil {
		return false
	}
	rest, ok := strings.CutPrefix(p, "/courses/")
	if !ok {
		return false
	}
	course, slug, ok := strings.Cut(rest, "/")
	return ok && lessonSlugPattern.MatchString(course) && !lessonSlugPattern.MatchString(slug)
}

// entry 依網址的形狀回傳課程頁設定(哪一門課、主題頁、單課;存不存在要看資料庫,不在這裡判斷):
//
//	/topics/<主題>、/courses/<課程>、/en/courses/<課程>、/courses/<課程>/<課號>
//
// 不像課程 id、課號的(亂碼、過長)當成不是課程頁:一般 404,不會拿去查資料庫。
func (c *courseSEO) entry(p string) (courseEntry, bool) {
	if c == nil {
		return courseEntry{}, false
	}
	if id, ok := strings.CutPrefix(p, "/topics/"); ok {
		if !lessonSlugPattern.MatchString(id) {
			return courseEntry{}, false
		}
		return courseEntry{Path: p, Kind: "topic", Topic: id}, true
	}
	lang := ""
	rest, ok := strings.CutPrefix(p, "/courses/")
	if !ok {
		if rest, ok = strings.CutPrefix(p, "/en/courses/"); !ok {
			return courseEntry{}, false
		}
		lang = "en"
	}
	id, slug, hasSlug := strings.Cut(rest, "/")
	if !lessonSlugPattern.MatchString(id) {
		return courseEntry{}, false
	}
	traits := courseTraitsByID[id]
	style := firstNonEmpty(traits.style, "topic")
	e := courseEntry{Path: p, Course: id, CoursePath: "/courses/" + id, Style: style}
	if !hasSlug {
		e.Kind, e.Lang, e.ListLessons = "overview", lang, style != "staged"
		if lang == "en" {
			e.CoursePath = "/en/courses/" + id
		}
		return e, true
	}
	// 英文版只有總覽;英文的單課網址由 static.go 改用對應的中文頁
	if lang != "" || !lessonSlugPattern.MatchString(slug) {
		return courseEntry{}, false
	}
	if unit, ok := strings.CutPrefix(slug, chapterSlugPrefix); ok && unit != "" {
		e.Kind, e.Chapter, e.OgType = "chapter", &struct{ Unit, Label string }{unit, "主題 " + unit}, "article"
		return e, true
	}
	e.Kind, e.Slug = "lesson", slug
	if style == "staged" {
		e.OgType = "article"
	}
	return e, true
}

// has 回報這個路徑是不是課程相關頁面
func (c *courseSEO) has(path string) bool {
	_, ok := c.entry(path)
	return ok
}

// shell 回傳這個網址用的 HTML 樣板(還沒填資料);不是課程相關網址時回 nil。這個頁面存不存在要看資料庫。
func (c *courseSEO) shell(p string) *page {
	e, ok := c.entry(p)
	if !ok {
		return nil
	}
	switch {
	case e.Kind == "topic":
		return c.shells["topic"]
	case e.Kind == "overview" && e.Lang == "en":
		return c.shells["overview-en"]
	case e.Kind == "overview":
		return c.shells["overview"]
	}
	return c.shells["lesson"]
}

// lessonShell 回傳單課網址用的 HTML(還沒填資料);不是單課網址時回 nil
func (c *courseSEO) lessonShell(p string) *page {
	if e, ok := c.entry(p); ok && e.Kind == "lesson" {
		return c.shells["lesson"]
	}
	return nil
}

const (
	// maxSnapshots 是程序內最多記幾份讀資料庫的結果:網址可以是任何字串,不設上限會被亂掃網址撐大記憶體
	maxSnapshots = 512
	// 不存在的課(負面結果)另外記:上限小、期限短,滿了淘汰最舊的,亂掃網址佔不到真課程的位置
	maxNegative = 256
	negativeTTL = 10 * time.Second
	// staleMax:快取過期後資料庫讀失敗時,最多沿用多久以前讀到的結果(SEO 上回 503 對爬蟲傷害比短暫的舊資料大)
	staleMax = 10 * time.Minute
	// staleRetry:沿用舊結果後,這段時間內不再打資料庫
	staleRetry = 10 * time.Second
	// 主題頁讀各課時最多同時幾條(資料庫連線池很小)
	topicFanout = 3
)

// cached 回傳 key 還新鮮的快取(fresh),或過期但還能在讀取失敗時沿用的舊結果(stale)
func (c *courseSEO) cached(key string) (fresh, stale *courseSnapshot) {
	c.mu.Lock()
	defer c.mu.Unlock()
	now := c.now()
	if n := c.negative[key]; n != nil && now.Sub(n.at) < negativeTTL {
		return n, nil
	}
	s := c.courses[key]
	switch {
	case s == nil:
	case now.Sub(s.at) < c.ttl:
		return s, nil
	case now.Sub(s.born) < staleMax:
		return nil, s
	}
	return nil, nil
}

// load1 讀一份快取:新鮮的直接用;否則讀資料庫(同一個 key 同時只讀一次),失敗時沿用還不太舊的舊結果,都沒有才回 errUnavailable。
// 讀取用獨立的逾時,不受第一個請求取消的影響。
func (c *courseSEO) load1(key string, read func(ctx context.Context) (*courseSnapshot, error)) (*courseSnapshot, error) {
	if fresh, _ := c.cached(key); fresh != nil {
		return fresh, nil
	}
	v, err, _ := c.flight.Do(key, func() (any, error) {
		// 等鎖期間別人可能已經讀好
		fresh, stale := c.cached(key)
		if fresh != nil {
			return fresh, nil
		}
		ctx, cancel := context.WithTimeout(context.Background(), courseLoadTimeout)
		defer cancel()
		snap, err := read(ctx)
		if err == nil {
			c.remember(key, snap)
			return snap, nil
		}
		if stale != nil {
			log.Printf("讀取 %s 失敗,沿用 %s 前的舊結果:%v", key, c.now().Sub(stale.born).Round(time.Second), err)
			cp := *stale
			cp.at = c.now().Add(staleRetry - c.ttl)
			c.remember(key, &cp)
			return &cp, nil
		}
		return nil, err
	})
	if err != nil {
		return nil, err
	}
	return v.(*courseSnapshot), nil
}

func (c *courseSEO) snapshot(ctx context.Context, id string) (*courseSnapshot, error) {
	if c.load == nil {
		return nil, errUnavailable
	}
	return c.load1("c:"+id, func(ctx context.Context) (*courseSnapshot, error) {
		m, en, err := c.load(ctx, id)
		fresh := &courseSnapshot{at: c.now()}
		fresh.born = fresh.at
		switch {
		case err == nil:
			fresh.m, fresh.en = &m, en
		case errors.Is(err, store.ErrEnglishUnavailable):
			// 譯文讀不到不影響中文頁;這段快取期間不放英文版連結,英文頁回 503
			log.Printf("讀取課程 %s:%v", id, err)
			fresh.m, fresh.enUnavailable = &m, true
		case !errors.Is(err, store.ErrCourseNotFound):
			log.Printf("讀取課程 %s 失敗:%v", id, err)
			return nil, errUnavailable
		}
		c.markKnown(id, fresh.m != nil)
		return fresh, nil
	})
}

// markKnown 記下課程 id 資料庫有沒有;上限滿了先丟掉任意一筆(只是判斷要不要等資料庫的提示)
func (c *courseSEO) markKnown(id string, exists bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.known == nil {
		c.known = map[string]bool{}
	}
	if _, ok := c.known[id]; !ok && len(c.known) >= maxSnapshots {
		for k := range c.known {
			delete(c.known, k)
			break
		}
	}
	c.known[id] = exists
}

// knownLesson 回報 p 是不是單課網址,而且這門課讀過資料庫、確定存在。資料庫讀不到時,轉址表的舊網址只有這種才要等資料庫(回 503);
// 其他(已經沒有的課、還沒讀過的課)照表暫時轉過去,不因資料庫故障讓整批舊網址都 503。
func (c *courseSEO) knownLesson(p string) bool {
	e, ok := c.entry(p)
	if !ok || e.Kind != "lesson" {
		return false
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.known[e.Course]
}

// remember 記下讀到的結果。負面結果(沒有這門課/主題)進獨立的小表,滿了淘汰最舊;
// 一般結果滿了先丟掉太舊(連沿用都不行)的,還是滿的淘汰最舊的
func (c *courseSEO) remember(key string, snap *courseSnapshot) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.negative == nil {
		c.negative = map[string]*courseSnapshot{}
	}
	negative := snap.m == nil && snap.topic == nil
	if negative {
		delete(c.courses, key)
		if _, ok := c.negative[key]; !ok && len(c.negative) >= maxNegative {
			evictOldest(c.negative)
		}
		c.negative[key] = snap
		return
	}
	delete(c.negative, key)
	if _, ok := c.courses[key]; !ok && len(c.courses) >= maxSnapshots {
		for k, v := range c.courses {
			if c.now().Sub(v.born) >= staleMax {
				delete(c.courses, k)
			}
		}
		if len(c.courses) >= maxSnapshots {
			evictOldest(c.courses)
		}
	}
	c.courses[key] = snap
}

func evictOldest(m map[string]*courseSnapshot) {
	var oldest string
	var at time.Time
	for k, v := range m {
		if oldest == "" || v.at.Before(at) {
			oldest, at = k, v.at
		}
	}
	delete(m, oldest)
}

// pageSnapshot 是主題頁要用的資料(主題與它底下各課的課名),一頁記一份;最舊的來源過期就整份重讀
func (c *courseSEO) pageSnapshot(ctx context.Context, e courseEntry) (*courseSnapshot, error) {
	if c.loadTopic == nil {
		return nil, errUnavailable
	}
	return c.load1("page:"+e.Path, func(rctx context.Context) (*courseSnapshot, error) {
		fresh := &courseSnapshot{at: c.now(), descs: map[string]string{}}
		fresh.born = fresh.at
		t, err := c.loadTopic(rctx, e.Topic)
		switch {
		case err == nil:
			// 未發佈的主題當成沒有這一頁(404,不透露標題與描述);主題的網址不是這個(例如主題頁就是課程總覽)也沒有這一頁
			if !t.Draft && (t.Path == "" || t.Path == e.Path) {
				fresh.topic = &t
			}
		case !errors.Is(err, store.ErrTopicNotFound):
			log.Printf("讀取主題 %s 失敗:%v", e.Topic, err)
			return nil, errUnavailable
		}
		if fresh.topic != nil && c.loadTopicCourses != nil {
			if fresh.courses, err = c.loadTopicCourses(rctx, t.ID); err != nil {
				log.Printf("讀取主題 %s 的課失敗:%v", e.Topic, err)
				return nil, errUnavailable
			}
			c.fillDescs(fresh)
		}
		return fresh, nil
	})
}

// fillDescs 讀沒有自己總覽頁的課(例如中階課)的課程地圖,描述併進主題頁的結構化資料。
// 各課並行讀(同時 topicFanout 條)、各自獨立逾時;讀不到的課略過並記 log,不拖垮整頁,
// 這時整份只快取很短的時間,盡快重讀。
func (c *courseSEO) fillDescs(fresh *courseSnapshot) {
	type result struct {
		id   string
		desc string
		at   time.Time
		ok   bool
	}
	var ids []string
	for _, lc := range fresh.courses {
		if lc.Overview != nil && !*lc.Overview {
			ids = append(ids, lc.ID)
		}
	}
	results := make([]result, len(ids))
	sem := make(chan struct{}, topicFanout)
	var wg sync.WaitGroup
	for i, id := range ids {
		wg.Add(1)
		sem <- struct{}{}
		go func() {
			defer wg.Done()
			defer func() { <-sem }()
			s, err := c.snapshot(context.Background(), id)
			if err != nil {
				log.Printf("主題頁略過課程 %s:%v", id, err)
				return
			}
			r := result{id: id, at: s.at, ok: true}
			if s.m != nil {
				r.desc = firstNonEmpty(s.m.Description, s.m.Summary)
			}
			results[i] = r
		}()
	}
	wg.Wait()
	failed := false
	for _, r := range results {
		if !r.ok {
			failed = true
			continue
		}
		if r.at.Before(fresh.at) {
			fresh.at = r.at
		}
		if r.desc != "" {
			fresh.descs[r.id] = r.desc
		}
	}
	if failed {
		// 有課略過:只快取一小段時間
		if short := c.now().Add(staleRetry - c.ttl); short.Before(fresh.at) {
			fresh.at = short
		}
	}
}

// composePage 組出主題頁的 SEO 資料;資料庫沒有這個主題時回 false。
func (c *courseSEO) composePage(e courseEntry, snap *courseSnapshot) (pageMeta, bool) {
	out := pageMeta{Path: e.Path, OgType: e.OgType}
	t := snap.topic
	if t == nil {
		return pageMeta{}, false
	}
	name, title, description := t.Name, firstNonEmpty(t.SEOTitle, t.Name), firstNonEmpty(t.Description, t.Slogan, t.Name)
	out.Title = title + " · " + c.manifest.Site
	out.Description = description
	var items []ldElement
	var courseLDs []any
	for _, lc := range snap.courses {
		itemPath := "/courses/" + lc.ID
		if lc.Overview != nil && !*lc.Overview {
			itemPath = e.Path
			courseLDs = append(courseLDs, c.courseLD(lc.Title, snap.descs[lc.ID], e.Path))
		}
		items = append(items, ldElement{Type: "ListItem", Position: len(items) + 1, Name: lc.Title, URL: c.manifest.Origin + itemPath})
	}
	out.JSONLD = []any{c.breadcrumb(crumb{name, e.Path})}
	if len(items) > 0 {
		out.JSONLD = append(out.JSONLD, ldList{Context: schemaOrg, Type: "ItemList", Name: name, Items: items})
	}
	out.JSONLD = append(out.JSONLD, courseLDs...)
	return out, true
}

// meta 回傳一個課程頁的 SEO 資料;英文頁但這門課沒有英文版時回 errNoEnglish
func (c *courseSEO) meta(ctx context.Context, path string) (pageMeta, *courseSnapshot, error) {
	e, ok := c.entry(path)
	if !ok {
		return pageMeta{}, nil, errNoSuchPage
	}
	if e.Kind == "topic" {
		snap, err := c.pageSnapshot(ctx, e)
		if err != nil {
			return pageMeta{}, nil, err
		}
		// 主題頁沒有「這門課有沒有英文版」的問題,NoEnglish 不設
		m, ok := c.composePage(e, snap)
		if !ok {
			return pageMeta{}, nil, errNoSuchPage
		}
		return m, snap, nil
	}
	snap, err := c.snapshot(ctx, e.Course)
	if err != nil {
		return pageMeta{}, nil, err
	}
	// 沒有主題的課(例如研發素材)不是公開頁;沒有自己總覽頁的課(中階課)的總覽、章節網址也沒有頁面
	if snap.m == nil || snap.m.Topic == "" || (e.Kind != "lesson" && snap.m.Overview != nil && !*snap.m.Overview) {
		return pageMeta{}, nil, errNoSuchPage
	}
	course := snap.m
	if e.Lang == "en" {
		if snap.enUnavailable {
			return pageMeta{}, nil, errUnavailable
		}
		if course = snap.en; course == nil {
			return pageMeta{}, nil, errNoEnglish
		}
	}
	m, ok := c.compose(e, course)
	if !ok {
		return pageMeta{}, nil, errNoSuchPage
	}
	m.NoEnglish = snap.en == nil
	return m, snap, nil
}

// 結構化資料(JSON-LD)
type ldCrumbs struct {
	Context string      `json:"@context"`
	Type    string      `json:"@type"`
	Items   []ldElement `json:"itemListElement"`
}

type ldList struct {
	Context string      `json:"@context"`
	Type    string      `json:"@type"`
	Name    string      `json:"name"`
	Items   []ldElement `json:"itemListElement"`
}

type ldElement struct {
	Type     string `json:"@type"`
	Position int    `json:"position"`
	Name     string `json:"name"`
	Item     string `json:"item,omitempty"`
	URL      string `json:"url,omitempty"`
}

type ldCourse struct {
	Context     string     `json:"@context"`
	Type        string     `json:"@type"`
	Name        string     `json:"name"`
	Description string     `json:"description"`
	URL         string     `json:"url"`
	InLanguage  string     `json:"inLanguage"`
	Provider    ldProvider `json:"provider"`
}

type ldProvider struct {
	Type string `json:"@type"`
	Name string `json:"name"`
	URL  string `json:"url"`
}

const schemaOrg = "https://schema.org"

type crumb struct{ name, path string }

func (c *courseSEO) breadcrumb(items ...crumb) ldCrumbs {
	return c.breadcrumbFrom("首頁", items...)
}

func (c *courseSEO) breadcrumbFrom(home string, items ...crumb) ldCrumbs {
	out := ldCrumbs{Context: schemaOrg, Type: "BreadcrumbList"}
	for i, it := range append([]crumb{{home, "/"}}, items...) {
		out.Items = append(out.Items, ldElement{Type: "ListItem", Position: i + 1, Name: it.name, Item: c.manifest.Origin + it.path})
	}
	return out
}

func (c *courseSEO) courseLD(name, description, path string) ldCourse {
	return ldCourse{Context: schemaOrg, Type: "Course", Name: name, Description: description, URL: c.manifest.Origin + path, InLanguage: "zh-Hant",
		Provider: ldProvider{Type: "Organization", Name: c.manifest.Site, URL: c.manifest.Origin + "/"}}
}

// longEnough:課程地圖上的一句話有些太短(例如序章),描述要接上課程名稱與課名。長度照前端的算法(UTF-16)
func longEnough(s string) bool { return len(utf16.Encode([]rune(s))) >= 20 }

func firstNonEmpty(xs ...string) string {
	for _, x := range xs {
		if x != "" {
			return x
		}
	}
	return ""
}

// compose 組出一頁的 SEO 資料;資料庫沒有這一課時回 false。
func (c *courseSEO) compose(e courseEntry, m *store.CourseMap) (pageMeta, bool) {
	title := func(name string) string { return name + " · " + c.manifest.Site }
	list := crumb{c.manifest.CourseList.Name, c.manifest.CourseList.Path}
	overview := crumb{m.Title, e.CoursePath}
	// 麵包屑的上一層是所屬主題;主題就是這門課自己(網頁怎麼運作等)時接全部課程,不連回自己
	topic := crumb{m.Topic, m.TopicPath}
	parent := topic
	if topic.name == "" || topic.path == "" || topic.path == e.CoursePath {
		parent = list
	}
	// 主題名稱用在兒童課、網頁怎麼運作等單課頁;沒有主題就用課程名稱
	if topic.name == "" || topic.path == "" {
		topic = overview
	}
	description := firstNonEmpty(m.Description, m.Summary, m.Title)
	out := pageMeta{Path: e.Path, OgType: e.OgType, Lang: e.Lang}
	// 英文版(只有總覽):麵包屑接英文的課程清單(主題頁沒有英文版);課頁沒有英文版,清單不附網址
	english := e.Lang == "en"

	switch e.Kind {
	case "overview":
		out.Title = title(firstNonEmpty(m.SEOTitle, m.Title))
		out.Description = description
		ld := c.courseLD(m.Title, description, e.Path)
		crumbs := c.breadcrumb(parent, overview)
		if english {
			ld.InLanguage = "en"
			crumbs = c.breadcrumbFrom("Home", crumb{"All Courses", "/en/courses"}, overview)
		}
		out.JSONLD = []any{ld, crumbs}
		if e.ListLessons {
			var items []ldElement
			for _, u := range m.Units {
				if u.Hidden {
					continue // 先不公開的單元不列
				}
				for _, l := range u.Lessons {
					item := ldElement{Type: "ListItem", Position: len(items) + 1, Name: l.ID + " " + l.Title}
					// 開放而且有課程頁(腳本)的課才附網址
					if !english && l.Status == store.LessonOpen && l.Script != "" {
						item.URL = c.manifest.Origin + e.Path + "/" + store.LessonSlug(false, l.ID)
					}
					items = append(items, item)
				}
			}
			if len(items) > 0 {
				out.JSONLD = append(out.JSONLD, ldList{Context: schemaOrg, Type: "ItemList", Name: m.Title, Items: items})
			}
		}
		return out, true

	case "chapter":
		if e.Chapter == nil {
			return pageMeta{}, false
		}
		for _, u := range m.Units {
			// 單元已經有單課就不是規劃中章節(課在 /courses/<課程>/<課號>)
			if u.ID != e.Chapter.Unit || len(u.Lessons) > 0 {
				continue
			}
			name := e.Chapter.Label + " " + u.Title
			out.Noindex = out.Noindex || u.Hidden // 先不公開的單元:打得開但不收錄
			out.Title = title(name)
			out.Description = m.Title + "的規劃主題之一：" + u.Title + "。詳細內容規劃中。"
			out.JSONLD = []any{c.breadcrumb(parent, overview, crumb{name, e.Path})}
			return out, true
		}
		return pageMeta{}, false
	}

	var lesson *store.MapLesson
units:
	for _, u := range m.Units {
		for i := range u.Lessons {
			if store.LessonSlug(e.Style == "staged", u.Lessons[i].ID) == e.Slug {
				lesson = &u.Lessons[i]
				// 先不公開的單元:網址打得開但不收錄
				out.Noindex = out.Noindex || u.Hidden
				break units
			}
		}
	}
	if lesson == nil {
		return pageMeta{}, false
	}
	// 還沒開放或還沒有腳本的課頁只顯示「還沒開放」:打得開但不收錄(和 sitemap 的條件一致)
	out.Noindex = out.Noindex || lesson.Status != store.LessonOpen || lesson.Script == ""
	name, summary := lesson.Title, lesson.Summary
	// 單課頁的 document.title 是「課名｜課程名稱 · 站名」(web/src/content/lessonDisplay.ts)
	out.Title = title(name + "｜" + m.Title)
	// 有設定單課的 seoTitle:標題只接站名,結構化資料裡代表這一頁的名稱也用它;描述裡的課名不變
	seo := lesson.SEOTitle
	if seo != "" {
		out.Title = title(seo)
	}

	if e.Style == "staged" {
		// 分階段的軟體課:標籤是「序章」「第 N 課」(起步階段 0.N 顯示為 N);規劃中的課是章節頁(「課號 課名」)
		var label string
		switch {
		case lesson.Status == store.LessonPlanned:
			label = lesson.ID + " " + name
			out.Title = title(firstNonEmpty(seo, label))
		case lesson.ID == "0.intro":
			label = "序章 " + name
		default:
			label = "第 " + strings.TrimPrefix(lesson.ID, "0.") + " 課 " + name
		}
		switch {
		case summary == "":
			out.Description = description
		case longEnough(summary):
			out.Description = summary
		default:
			out.Description = summary + m.Title + "：" + name + "。"
		}
		out.JSONLD = []any{c.breadcrumb(parent, overview, crumb{firstNonEmpty(seo, label), e.Path})}
		return out, true
	}

	full := topic.name + "：" + name
	crumbs := c.breadcrumb(list, topic, crumb{firstNonEmpty(seo, name), e.Path})
	switch e.Style {
	case "launch":
		out.Description = summary + full + "。"
		out.JSONLD = []any{crumbs}
		return out, true
	case "kids":
		if summary != "" && !longEnough(summary) {
			summary += full + "。"
		}
	}
	out.Description = firstNonEmpty(summary, description)
	out.JSONLD = []any{crumbs, c.courseLD(firstNonEmpty(seo, full), out.Description, e.Path)}
	return out, true
}

var htmlEscaper = strings.NewReplacer("&", "&amp;", "<", "&lt;", ">", "&gt;", `"`, "&quot;")

// fillShell 把一頁的資料填進 build 產生的 HTML 空位
func fillShell(shell []byte, e courseEntry, m pageMeta) ([]byte, error) {
	html := string(shell)
	robots := ""
	if m.Noindex || m.NoEnglish {
		html = alternateLink.ReplaceAllString(html, "")
	}
	if m.Noindex {
		robots = noindexMarker + `, nofollow" data-seo>`
	}
	// 樣板的網址空位是中文網址(英文總覽的 /en 已寫在樣板裡)
	zhPath := strings.TrimPrefix(e.Path, "/en")
	ogType := firstNonEmpty(m.OgType, "website")
	var ld strings.Builder
	for _, data := range m.JSONLD {
		// json.Marshal 預設把 < > & 跳脫成 < 等,不會提早結束 script 元素
		b, err := json.Marshal(data)
		if err != nil {
			return nil, err
		}
		ld.WriteString(`<script type="application/ld+json" data-seo>`)
		ld.Write(b)
		ld.WriteString(`</script>`)
	}
	// 一次換完:資料裡就算出現空位的字樣也不會再被換掉
	return []byte(strings.NewReplacer(
		titleSlot, htmlEscaper.Replace(m.Title),
		descriptionSlot, htmlEscaper.Replace(m.Description),
		robotsSlot, robots,
		jsonLDSlot, ld.String(),
		pathSlot, htmlEscaper.Replace(zhPath),
		ogTypeSlot, ogType,
	).Replace(html)), nil
}

// render 回傳填好資料的頁面;課程資料沒重新讀過就沿用上一次的結果
func (c *courseSEO) render(ctx context.Context, path string, shell *page) (*page, error) {
	m, snap, err := c.meta(ctx, path)
	if err != nil {
		return nil, err
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if r, ok := c.rendered[path]; ok && r.from == snap {
		return r.page, nil
	}
	e, _ := c.entry(path)
	body, err := fillShell(shell.body, e, m)
	if err != nil {
		return nil, err
	}
	out := newPageWith(body, false, gzipFast)
	c.rendered[path] = renderedPage{from: snap, page: out}
	return out, nil
}

// serveUnavailable:課程資料讀不到時的回應,請爬蟲與瀏覽器晚點再來
func serveUnavailable(w http.ResponseWriter, r *http.Request) {
	h := w.Header()
	h.Set("Content-Type", "text/html; charset=utf-8")
	h.Set("Cache-Control", "no-store")
	h.Set("Retry-After", retryAfterSeconds)
	w.WriteHeader(http.StatusServiceUnavailable)
	if r.Method != http.MethodHead {
		_, _ = w.Write([]byte(`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>暫時無法讀取課程</title><p>暫時無法讀取課程資料,請稍後重新整理。</p></html>`))
	}
}

// apiHandler 是 GET /api/seo/page?path=/courses/...:瀏覽器端換頁時拿和 server HTML 同一份的 SEO 資料。
// c 為 nil(這份 build 沒有課程頁清單)時回 503。
func (c *courseSEO) apiHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Header().Set("Cache-Control", "no-cache")
		fail := func(status int, code string) {
			if status == http.StatusServiceUnavailable {
				w.Header().Set("Retry-After", retryAfterSeconds)
			}
			w.WriteHeader(status)
			_, _ = w.Write([]byte(`{"error":{"code":` + strconv.Quote(code) + `}}`))
		}
		if c == nil {
			fail(http.StatusServiceUnavailable, "unavailable")
			return
		}
		p := r.URL.Query().Get("path")
		m, _, err := c.meta(r.Context(), p)
		// 沒有英文版:和 server 回的 HTML 一樣,給中文頁的資料並 noindex
		if errors.Is(err, errNoEnglish) {
			m, _, err = c.meta(r.Context(), strings.TrimPrefix(p, "/en"))
			m.Noindex = true
		}
		switch {
		case errors.Is(err, errNoSuchPage):
			fail(http.StatusNotFound, "not_found")
		case err != nil:
			fail(http.StatusServiceUnavailable, "unavailable")
		default:
			_ = json.NewEncoder(w).Encode(m)
		}
	})
}
