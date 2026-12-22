package main

// 舊網址轉址:規則只寫在 web/src/content/redirects.json(前端同一份;scripts/seo.mjs 複製到 dist/redirects.json)。
// 順序:整理路徑(結尾斜線、/en)→ 轉址表 → 單課網址歷史(改課號、刪課),一次回最後的網址,不轉兩次。
// 表的目的地是單課網址時,表寫成(asOf)之後那個課號改過或刪過的話,跟著原本那一課走。
// 只處理 GET、HEAD;內部頁的權限檢查在這之前(static.go),沒有權限的人看不到任何轉址。

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io/fs"
	"log"
	"net/http"
	"strings"
	"time"
)

// redirectsFile 是前端 build 複製出來的轉址表(只給 server 讀,不對外提供)
const redirectsFile = "redirects.json"

const (
	staticRedirectMaxAge  = "max-age=86400"
	historyRedirectMaxAge = "max-age=3600"
	noStore               = "no-store"
)

// redirectRule 見 web/src/content/redirects.ts;hash 規則只有瀏覽器端用
type redirectRule struct {
	Kind     string `json:"kind"`
	From     string `json:"from"`
	To       string `json:"to"`
	ZhOnly   bool   `json:"zhOnly"`
	DropRest bool   `json:"dropRest"`
}

type redirectTable struct {
	exact    map[string]redirectRule
	prefixes []redirectRule
	gone     []string
	since    time.Time // asOf 隔天零時(UTC);零值:沒有 asOf,不查目的地在那之後的改號
}

// loadRedirects 讀 dist 的轉址表;沒有這個檔(只有佔位的 embed)時是空表。
// 其他讀取或格式錯誤 panic,不讓 server 帶著壞掉的轉址表啟動。
func loadRedirects(dist fs.FS) redirectTable {
	t := redirectTable{exact: map[string]redirectRule{}}
	body, err := fs.ReadFile(dist, redirectsFile)
	if errors.Is(err, fs.ErrNotExist) {
		if _, err := fs.Stat(dist, coursePagesFile); err == nil {
			log.Printf("警告:dist 有 %s 卻沒有 %s,所有舊網址都不會轉址;請確認前端 build", coursePagesFile, redirectsFile)
		} else {
			log.Printf("沒有 %s:不做舊網址轉址", redirectsFile)
		}
		return t
	}
	if err != nil {
		panic(redirectsFile + ": " + err.Error())
	}
	rules, asOf, err := parseRedirects(body)
	if err != nil {
		panic(redirectsFile + ": " + err.Error())
	}
	if asOf == "" {
		log.Printf("警告:%s 沒有 asOf,轉址目的地的課號之後被重用時無法察覺", redirectsFile)
	} else {
		day, err := time.Parse(time.DateOnly, asOf)
		if err != nil {
			panic(redirectsFile + ": asOf: " + err.Error())
		}
		// 只有日期:當天的改號視為寫表時已經反映
		t.since = day.AddDate(0, 0, 1)
	}
	for _, r := range rules {
		switch r.Kind {
		case "exact":
			t.exact[r.From] = r
		case "prefix":
			t.prefixes = append(t.prefixes, r)
		case "gone":
			t.gone = append(t.gone, r.From)
		case "hash":
		default:
			panic(redirectsFile + ": unknown kind " + r.Kind)
		}
	}
	return t
}

// parseRedirects 解析 {"asOf": "YYYY-MM-DD", "rules": [...]};只有規則陣列的寫法沒有 asOf。
func parseRedirects(body []byte) (rules []redirectRule, asOf string, err error) {
	if bytes.HasPrefix(bytes.TrimSpace(body), []byte("[")) {
		err = json.Unmarshal(body, &rules)
		return rules, "", err
	}
	var file struct {
		AsOf  string         `json:"asOf"`
		Rules []redirectRule `json:"rules"`
	}
	if err := json.Unmarshal(body, &file); err != nil {
		return nil, "", err
	}
	if len(file.Rules) == 0 {
		return nil, "", errors.New("沒有 rules")
	}
	return file.Rules, file.AsOf, nil
}

func (t redirectTable) isGone(p string) bool {
	for _, from := range t.gone {
		if p == from || strings.HasPrefix(p, from+"/") {
			return true
		}
	}
	return false
}

// lookup 回傳符合的 exact 或 prefix 規則;to 是套用後的網址(可帶 #錨點)
func (t redirectTable) lookup(p string) (rule redirectRule, to string, ok bool) {
	if r, ok := t.exact[p]; ok {
		return r, r.To, true
	}
	for _, r := range t.prefixes {
		if rest, ok := strings.CutPrefix(p, r.From+"/"); ok {
			if r.DropRest {
				return r, r.To, true
			}
			return r, r.To + "/" + rest, true
		}
	}
	return redirectRule{}, "", false
}

// redirectResult 是一個舊網址要怎麼回應:301、302(去 to)或 410
type redirectResult struct {
	status int
	to     string
	maxAge string
}

// resolveRedirect 查 name(已 path.Clean)要不要轉址;不用時 ok 是 false。
// err 非 nil 表示需要查單課網址但資料庫讀不到(呼叫端回 503,不能當成沒有)。
func resolveRedirect(ctx context.Context, t redirectTable, courses *courseSEO, name string) (res redirectResult, ok bool, err error) {
	base, en := name, false
	if rest, found := strings.CutPrefix(name, "/en/"); found {
		base, en = "/"+rest, true
	}
	if t.isGone(base) {
		return redirectResult{status: http.StatusGone, maxAge: staticRedirectMaxAge}, true, nil
	}
	rule, to, matched := t.lookup(base)
	// /en 不套用內部頁的規則:權限檢查只看中文的內部路徑,轉了等於告訴沒有權限的人這一頁存在
	if matched && en && (rule.ZhOnly || isInternalPath(base)) {
		return res, false, nil
	}
	// 表裡的舊單課網址現在有課(改號前的資料庫、課號重用)時照常開那一課
	if matched && rule.Kind == "exact" && courses.lessonShell(base) != nil {
		switch _, _, err := courses.meta(ctx, base); {
		case err == nil:
			return res, false, nil
		case !errors.Is(err, errNoSuchPage):
			// 資料庫讀不到:確定有這門課的才等資料庫;其他的往下照表處理
			if courses.knownLesson(base) {
				return res, false, err
			}
		}
	}
	target, frag := base, ""
	if matched {
		target, frag, _ = strings.Cut(to, "#")
		// 接上舊網址剩下的部分後不像課號:一般 404
		if courses.badLessonSlug(target) {
			return res, false, nil
		}
	}
	// 加 /en 前綴;內部頁沒有英文版
	localize := func(path, url string) string {
		if en && !isInternalPath(path) {
			return "/en" + url
		}
		return url
	}
	var (
		moved       string
		gone, since bool
	)
	if matched {
		moved, gone, since, err = courses.lessonMovedSince(ctx, target, t.since)
	}
	if err == nil && !since {
		moved, gone, err = courses.lessonHistory(ctx, target)
	}
	switch {
	case err != nil:
		// 舊網址本身不是單課網址:先照表暫時轉過去,不必等資料庫
		if matched && !courses.knownLesson(base) {
			log.Printf("查舊網址 %s 失敗,暫時照轉址表:%v", name, err)
			return redirectResult{status: http.StatusFound, to: localize(target, to), maxAge: noStore}, true, nil
		}
		return res, false, err
	case since && moved == "":
		// 表指的那一課在 asOf 之後不在原網址了,又沒有公開的新網址:回課程頁,不能開重用課號的那一課。
		// 沒公開的之後可能公開,只暫時轉。
		e, _ := courses.entry(target)
		res = redirectResult{status: http.StatusFound, to: localize(e.CoursePath, e.CoursePath), maxAge: noStore}
		if gone {
			res.status, res.maxAge = http.StatusMovedPermanently, historyRedirectMaxAge
		}
		return res, true, nil
	case gone:
		return redirectResult{status: http.StatusGone, maxAge: historyRedirectMaxAge}, true, nil
	case !matched && moved == "":
		return res, false, nil
	}
	res = redirectResult{status: http.StatusMovedPermanently, to: to, maxAge: staticRedirectMaxAge}
	if moved != "" {
		target, res.to, res.maxAge = moved, moved, historyRedirectMaxAge
		if frag != "" {
			res.to += "#" + frag
		}
	}
	res.to = localize(target, res.to)
	return res, true, nil
}

// lessonMovedSince:p 是單課網址且 since 之後改過號或刪過時 found 是 true;moved 是那一課現在的網址
// (空的:刪掉了看 gone,否則是沒有公開)。
func (c *courseSEO) lessonMovedSince(ctx context.Context, p string, since time.Time) (moved string, gone, found bool, err error) {
	e, ok := c.entry(p)
	if !ok || e.Kind != "lesson" || c.historySince == nil || since.IsZero() {
		return "", false, false, nil
	}
	ctx, cancel := context.WithTimeout(ctx, courseLoadTimeout)
	defer cancel()
	slug, gone, found, err := c.historySince(ctx, e.Course, e.Slug, since)
	if err != nil || slug == "" {
		return "", gone, found, err
	}
	return e.CoursePath + "/" + slug, false, found, nil
}

// lessonHistory:p 是沒有課在用的單課網址時,查改課號、刪課的紀錄;moved 是那一課現在的網址。
func (c *courseSEO) lessonHistory(ctx context.Context, p string) (moved string, gone bool, err error) {
	e, ok := c.entry(p)
	if !ok || e.Kind != "lesson" || c.history == nil {
		return "", false, nil
	}
	if _, _, err := c.meta(ctx, p); err == nil {
		return "", false, nil
	} else if !errors.Is(err, errNoSuchPage) {
		return "", false, err
	}
	ctx, cancel := context.WithTimeout(ctx, courseLoadTimeout)
	defer cancel()
	slug, gone, err := c.history(ctx, e.Course, e.Slug)
	if err != nil || gone || slug == "" {
		return "", gone, err
	}
	return e.CoursePath + "/" + slug, false, nil
}

// serveRedirect 照轉址表與單課網址歷史回應 name;不是舊網址時回 false,什麼都沒寫。
func serveRedirect(w http.ResponseWriter, r *http.Request, t redirectTable, courses *courseSEO, name string, notFound *page) bool {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		return false
	}
	res, ok, err := resolveRedirect(r.Context(), t, courses, name)
	if err != nil {
		log.Printf("查舊網址 %s 失敗:%v", name, err)
		serveUnavailable(w, r)
		return true
	}
	if !ok {
		return false
	}
	cache := "public, " + res.maxAge
	if isInternalPath(name) {
		cache = "private, " + res.maxAge // 只留在管理員自己的瀏覽器
	}
	if res.maxAge == noStore {
		cache = noStore
	}
	if res.status == http.StatusGone {
		serveErrorPage(w, r, notFound, http.StatusGone, cache)
		return true
	}
	w.Header().Set("Cache-Control", cache)
	redirectWith(w, r, res.to, res.status)
	return true
}
