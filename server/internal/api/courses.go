package api

import (
	"errors"
	"net/http"
	"slices"
	"strings"

	"github.com/tim72117/evoleap/internal/store"
)

// handleCourseMap 回傳一門課的課程地圖(單元與每一堂課,資料來自 courses、course_units、lessons 表)。
// 公開資料,不用登入,登入功能沒開(沒設定 Google 登入)也照常回傳;只有沒接資料庫時回 503(前端改用內建的課程資料)。
// 每一堂的 access 已經套用過這門課的預設,前端照它標「免費預覽」「登入後學習」。
// 草稿(draft)的課只有管理員看得到狀態與腳本路徑(本機 -open-studio 也算),其他人看到的是規劃中。
// 未發佈主題底下的課,其他人一律 404。
func (s *Server) handleCourseMap(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Store == nil {
		writeError(w, http.StatusServiceUnavailable, "no_store", "課程資料庫尚未設定")
		return
	}
	admin := s.isAdminRequest(r)
	m, err := s.cfg.Store.CourseMapOf(r.Context(), r.PathValue("id"), admin)
	if errors.Is(err, store.ErrCourseNotFound) {
		writeError(w, http.StatusNotFound, "not_found", "找不到這門課")
		return
	}
	if err != nil {
		internalError(w, err)
		return
	}
	// 課程地圖只在部署或管理員用 CLI 修改時改變,短暫快取即可。有草稿的課時內容依看的人不同(管理員登入前後也不同),一律不快取
	if m.HasDrafts() {
		w.Header().Set("Cache-Control", "private, no-store")
	} else {
		w.Header().Set("Cache-Control", "public, max-age=60")
	}
	pack, err := s.cfg.Store.LangPack(r.Context(), langOf(r))
	if err != nil {
		internalError(w, err)
		return
	}
	m.Localize(pack)
	if err := s.cfg.Store.MarkLessonPages(r.Context(), &m, admin); err != nil {
		internalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, m)
}

// isAdminRequest:這個請求看得到草稿與未發佈的內容嗎(管理員,或本機 -open-studio)。
func (s *Server) isAdminRequest(r *http.Request) bool {
	if s.cfg.OpenAdmin {
		return true
	}
	user, ok := s.currentUser(r)
	return ok && s.isAdmin(user)
}

// cacheByViewer 設定清單類回應的快取:只有管理員才看得到的內容(private)不快取;
// 其他人拿到的都一樣,可以快取,但依 cookie 區分,管理員登入後不會拿到之前快取的公開版本。
func cacheByViewer(w http.ResponseWriter, private bool, public string) {
	if private {
		w.Header().Set("Cache-Control", "private, no-store")
		return
	}
	w.Header().Set("Cache-Control", public)
	w.Header().Set("Vary", "Cookie")
}

// langOf 回傳這個請求要的語言:只看網址的 ?lang=(不看 Accept-Language);不支援的語言回空字串(原文,繁體中文)。
// 網址帶 ?lang= 才會有英文版,快取以網址為準,所以回應不用 Vary。
func langOf(r *http.Request) string {
	return store.NormalizeLang(r.URL.Query().Get("lang"))
}

// handleCourseList 回傳公開的課程清單(全部課程頁用):依 position 排序,所有單元都先不公開的課不列(管理員例外,見下)。不用登入;沒接資料庫時 503(前端改用內建的課程資料)。
func (s *Server) handleCourseList(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Store == nil {
		writeError(w, http.StatusServiceUnavailable, "no_store", "課程資料庫尚未設定")
		return
	}
	// 登入的管理員多拿到整門課都先不公開、或沒有主題的課(例如研發素材),逐堂預覽草稿用;內容依人而不同,不快取。
	// 只看登入身分,不因為本機 -open-studio 就把所有訪客當管理員(否則訪客看到的清單會和正式站不同,e2e 也會多出卡片)
	admin := false
	if user, ok := s.currentUser(r); ok {
		admin = s.isAdmin(user)
	}
	// 未發佈主題的課:管理員(含 -open-studio)才列
	seeDraft := s.isAdminRequest(r)
	drafts, err := s.cfg.Store.DraftTopics(r.Context())
	if err != nil {
		internalError(w, err)
		return
	}
	courses, err := s.cfg.Store.ListCoursesFor(r.Context(), admin, seeDraft)
	if err != nil {
		internalError(w, err)
		return
	}
	pack, err := s.cfg.Store.LangPack(r.Context(), langOf(r))
	if err != nil {
		internalError(w, err)
		return
	}
	store.LocalizeCourses(courses, pack)
	cacheByViewer(w, admin || (drafts.Any() && seeDraft), "public, max-age=60")
	writeJSON(w, http.StatusOK, map[string]any{"courses": courses})
}

// handleTopicList 回傳所有主題(首頁卡片、主題頁、全部課程頁的分組標題),依 position 排序;content 是各主題整包的其餘內容(JSON 物件)。
// 公開資料,不用登入;沒接資料庫時 503(前端改用內建的內容)。
func (s *Server) handleTopicList(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Store == nil {
		writeError(w, http.StatusServiceUnavailable, "no_store", "課程資料庫尚未設定")
		return
	}
	topics, err := s.cfg.Store.ListTopics(r.Context())
	if err != nil {
		internalError(w, err)
		return
	}
	drafts := slices.ContainsFunc(topics, func(t store.Topic) bool { return t.Draft })
	seeDraft := drafts && s.isAdminRequest(r)
	if drafts && !seeDraft {
		topics = slices.DeleteFunc(topics, func(t store.Topic) bool { return t.Draft })
	}
	pack, err := s.cfg.Store.LangPack(r.Context(), langOf(r))
	if err != nil {
		internalError(w, err)
		return
	}
	store.LocalizeTopics(topics, pack)
	cacheByViewer(w, seeDraft, "public, max-age=60")
	writeJSON(w, http.StatusOK, map[string]any{"topics": topics})
}

// handleTopicViews 回傳每個主題的觀看次數 views,與開放時間 opened(主題 id → 底下已開放的課最近一次開放的時間,RFC3339;沒有紀錄的主題不出現)
// (GET /api/topics/views,首頁主題卡片顯示與排序);公開、不用登入,只有次數與時間,沒有任何個人資料。
func (s *Server) handleTopicViews(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Store == nil {
		writeError(w, http.StatusServiceUnavailable, "no_store", "課程資料庫尚未設定")
		return
	}
	views, err := s.cfg.Store.TopicViews(r.Context())
	if err != nil {
		internalError(w, err)
		return
	}
	opened, err := s.cfg.Store.TopicOpened(r.Context())
	if err != nil {
		internalError(w, err)
		return
	}
	lessons, err := s.cfg.Store.LessonViews(r.Context())
	if err != nil {
		internalError(w, err)
		return
	}
	drafts, err := s.cfg.Store.DraftTopics(r.Context())
	if err != nil {
		internalError(w, err)
		return
	}
	seeDraft := drafts.Any() && s.isAdminRequest(r)
	if drafts.Any() && !seeDraft {
		for id := range drafts.Topics {
			delete(views, id)
			delete(opened, id)
		}
		for key := range lessons {
			if course, _, _ := strings.Cut(key, "/"); drafts.Courses[course] {
				delete(lessons, key)
			}
		}
	}
	cacheByViewer(w, seeDraft, "public, max-age=300")
	writeJSON(w, http.StatusOK, map[string]any{"views": views, "opened": opened, "lessons": lessons})
}
