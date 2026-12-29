package api

import (
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/tim72117/evoleap/internal/store"
)

// 公開頁面的討論區:
// board 是課的固定 key;只有專頁開了討論區的課才有(lessonpage.go)。
//
//   GET    /api/discussion/{board}       任何人可讀;?offset=N 跳過前 N 則主文;回 {"posts", "canPost", "more"}
//   POST   /api/discussion/{board}       網站登入的會員發文或回覆,body {"body", "parentId"}
//   DELETE /api/discussion/{board}/{id}  作者刪自己的;管理員刪任何一則
// 回應只有顯示名稱,不帶 Email 與使用者編號。內容是純文字,前端不可當 HTML 插入。

const (
	maxDiscussionLen    = 1000
	discussionPostLimit = 5  // 每位會員每分鐘
	discussionDayLimit  = 30 // 每位會員每 24 小時(含回覆)
)

type discussionPost struct {
	ID        string    `json:"id"`
	ParentID  string    `json:"parentId"`
	Name      string    `json:"name"`
	Staff     bool      `json:"staff"`
	Body      string    `json:"body"`
	Deleted   bool      `json:"deleted"`
	CanDelete bool      `json:"canDelete"`
	CreatedAt time.Time `json:"createdAt"`
}

// publicName 是對外顯示的名稱。沒填名稱的帳號,名稱預設是 Email 的 @ 前半段,
// 所以像 Email 的名稱(含 @,或等於自己 Email 的前半段)一律改用「學員」。
func publicName(name, email string) string {
	local, _, _ := strings.Cut(email, "@")
	name = strings.TrimSpace(name)
	if name == "" || strings.ContainsAny(name, "@＠") || (local != "" && strings.EqualFold(name, local)) {
		return "學員"
	}
	return name
}

// cleanDiscussionBody 整理內容,不合格回傳給使用者看的訊息。
func cleanDiscussionBody(body string) (string, string) {
	body = strings.TrimSpace(strings.ReplaceAll(body, "\r\n", "\n"))
	if utf8.RuneCountInString(body) > maxDiscussionLen {
		return "", "內容最多 1000 個字"
	}
	visible := false
	for _, r := range body {
		// 控制字元(換行、tab 除外)與方向控制字元不收
		if (unicode.IsControl(r) && r != '\n' && r != '\t') || (r >= 0x202a && r <= 0x202e) || (r >= 0x2066 && r <= 0x2069) {
			return "", "內容不能包含看不見的特殊字元"
		}
		if !unicode.IsSpace(r) && !unicode.Is(unicode.Cf, r) {
			visible = true
		}
	}
	if !visible {
		return "", "請輸入內容"
	}
	return body, ""
}

// discussionBoard 檢查 board:要是某一課的固定 key,而且看的人看得到它開了討論區的專頁
// (未開放的課只有管理員看得到)。其他一律 404,免得被拿來塞任意資料。
func (s *Server) discussionBoard(w http.ResponseWriter, r *http.Request) (string, bool) {
	notFound := func() (string, bool) {
		writeError(w, http.StatusNotFound, "not_found", "找不到這個討論區")
		return "", false
	}
	if s.cfg.Store == nil {
		return notFound()
	}
	l, err := s.cfg.Store.LessonByKey(r.Context(), r.PathValue("board"))
	if errors.Is(err, store.ErrNotFound) {
		return notFound()
	}
	if err != nil {
		internalError(w, err)
		return "", false
	}
	// 管理員:草稿或已發布任一版開了就算(草稿階段也能試討論區)
	page, _, err := s.lessonPage(r, l, false)
	if err == nil && !page.discussion() && s.isAdminRequest(r) {
		page, _, err = s.lessonPage(r, l, true)
	}
	if errors.Is(err, store.ErrNotFound) || (err == nil && !page.discussion()) {
		return notFound()
	}
	if err != nil {
		internalError(w, err)
		return "", false
	}
	return l.Key, true
}

func (s *Server) handleDiscussionList(w http.ResponseWriter, r *http.Request) {
	board, ok := s.discussionBoard(w, r)
	if !ok {
		return
	}
	// canPost 看的是真的登入 cookie(本機 -open-me 的假管理員不算);兒童模式不能發文
	user, signedIn := s.currentUser(r)
	_, cookieErr := r.Cookie(sessionCookie)
	_, kids := s.kidsChild(r, user, signedIn)
	canPost := signedIn && cookieErr == nil && !kids
	offset, _ := strconv.Atoi(r.URL.Query().Get("offset"))
	posts, more, err := s.cfg.Store.DiscussionPosts(r.Context(), board, max(offset, 0))
	if err != nil {
		internalError(w, err)
		return
	}
	admin := canPost && s.isAdmin(user)
	out := make([]discussionPost, 0, len(posts))
	for _, p := range posts {
		v := discussionPost{ID: p.ID, ParentID: p.ParentID, Deleted: p.Deleted, CreatedAt: p.CreatedAt,
			CanDelete: admin || (canPost && !p.Deleted && p.UserID == user.ID)}
		if !p.Deleted {
			v.Name, v.Body = publicName(p.AuthorName, p.AuthorEmail), p.Body
			v.Staff = s.isAdmin(store.User{Email: p.AuthorEmail, GoogleVerified: p.AuthorGoogleVerified})
		}
		out = append(out, v)
	}
	writeJSON(w, http.StatusOK, map[string]any{"posts": out, "canPost": canPost, "more": more})
}

func (s *Server) handleDiscussionPost(w http.ResponseWriter, r *http.Request, user store.User) {
	board, ok := s.discussionBoard(w, r)
	if !ok {
		return
	}
	if _, kids := s.kidsChild(r, user, true); kids {
		writeError(w, http.StatusForbidden, "forbidden", "兒童模式不能發文")
		return
	}
	var req struct {
		Body     string `json:"body"`
		ParentID string `json:"parentId"`
	}
	if !decode(w, r, &req) {
		return
	}
	body, problem := cleanDiscussionBody(req.Body)
	if problem != "" {
		writeError(w, http.StatusBadRequest, "invalid_post", problem)
		return
	}
	if !s.discussion.allow(user.ID) {
		writeRateLimited(w)
		return
	}
	// 資料庫計數擋重啟與多實例;記憶體計數擋「刪掉再發」
	today, err := s.cfg.Store.CountDiscussionPostsSince(r.Context(), user.ID, time.Now().Add(-24*time.Hour))
	if err != nil {
		internalError(w, err)
		return
	}
	if today >= discussionDayLimit || !s.discussionDay.allow(user.ID) {
		w.Header().Set("Retry-After", "3600")
		writeError(w, http.StatusTooManyRequests, "rate_limited", "今天的留言次數到上限了，明天再來")
		return
	}
	id, err := s.cfg.Store.CreateDiscussionPost(r.Context(), board, req.ParentID, user.ID, body)
	if errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not_found", "這則討論已經不在了")
		return
	}
	if errors.Is(err, store.ErrDiscussionFull) {
		writeError(w, http.StatusBadRequest, "thread_full", "這串回覆已滿，請另開一則")
		return
	}
	if err != nil {
		internalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"id": id})
}

func (s *Server) handleDiscussionDelete(w http.ResponseWriter, r *http.Request, user store.User) {
	board, ok := s.discussionBoard(w, r)
	if !ok {
		return
	}
	if _, kids := s.kidsChild(r, user, true); kids {
		writeError(w, http.StatusForbidden, "forbidden", "兒童模式不能刪除留言")
		return
	}
	err := s.cfg.Store.DeleteDiscussionPost(r.Context(), board, r.PathValue("id"), user.ID, s.isAdmin(user))
	if errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not_found", "找不到這則討論")
		return
	}
	if err != nil {
		internalError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
