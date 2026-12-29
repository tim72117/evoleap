package api

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/tim72117/evoleap/internal/gittools"
	"github.com/tim72117/evoleap/internal/store"
)

// 使用者目前在哪一課:遠端 MCP 依它決定列哪些工具(mcp.go)。
//
//	GET  /api/mcp/presence  {mcp, track}:這個站有沒有遠端 MCP、這個帳號要不要回報位置(有有效的授權才要)
//	POST /api/mcp/presence  {page, course, lesson, active, gone}:課頁回報位置;沒有授權的帳號不記
//
// 只記課程與課號(練習頁兩者都是空字串),只放記憶體;離開、藏起分頁(gone)或超過 presenceTTL 沒回報就清掉。
// 網頁回報的位置和練習場的 SSE 連線(gitsandbox.go)合起來看,取「最後開啟、切回或點按」的那一個。

const (
	presenceTTL       = 45 * time.Second // 網頁每 15 秒回報一次
	presenceMaxPages  = 16               // 一個帳號同時記的分頁數
	presenceMaxUsers  = 1000
	currentLessonTool = "practice_current_lesson"
)

// mcpPlace 是一個位置;course、lesson 都是空字串代表 Git 練習頁。
type mcpPlace struct{ course, lesson string }

type presence struct {
	place   mcpPlace
	seq     uint64
	expires time.Time
}

// report 記下一個分頁的位置;active(剛開啟、切回、點按)或換了位置時排到最前面。
func (g *gitSandboxes) report(userID, page string, place mcpPlace, active bool) {
	g.mu.Lock()
	defer g.mu.Unlock()
	now := time.Now()
	pages := g.pages[userID]
	if pages == nil {
		if len(g.pages) >= presenceMaxUsers {
			g.prunePresence(now)
			if len(g.pages) >= presenceMaxUsers {
				return
			}
		}
		pages = map[string]*presence{}
		g.pages[userID] = pages
	}
	p := pages[page]
	if p == nil {
		oldest := ""
		for id, x := range pages {
			if oldest == "" || x.expires.Before(pages[oldest].expires) {
				oldest = id
			}
		}
		if len(pages) >= presenceMaxPages {
			delete(pages, oldest)
		}
		p = &presence{}
		pages[page] = p
	}
	if active || p.seq == 0 || p.place != place {
		g.seq++
		p.seq = g.seq
	}
	p.place, p.expires = place, now.Add(presenceTTL)
}

// leave 清掉一個分頁;page 是空字串時清掉這個帳號全部。
func (g *gitSandboxes) leave(userID, page string) {
	g.mu.Lock()
	defer g.mu.Unlock()
	delete(g.pages[userID], page)
	if page == "" || len(g.pages[userID]) == 0 {
		delete(g.pages, userID)
	}
}

// prunePresence 清掉逾時的分頁;呼叫端要拿著鎖。
func (g *gitSandboxes) prunePresence(now time.Time) {
	for user, pages := range g.pages {
		for id, p := range pages {
			if now.After(p.expires) {
				delete(pages, id)
			}
		}
		if len(pages) == 0 {
			delete(g.pages, user)
		}
	}
}

// mcpLocation 是這個帳號目前的位置。
type mcpLocation struct {
	found bool
	place mcpPlace
	// scene 是這個位置可以操作的練習場;interactive 代表它的互動區正連著
	scene       string
	interactive bool
}

func sceneAt(place mcpPlace) (string, bool) {
	for id, c := range gitScenes {
		if c.place == place {
			return id, true
		}
	}
	return "", false
}

// location 取最後開啟、切回或點按的位置:課頁的回報,加上正連著的練習場。
func (g *gitSandboxes) location(userID string) mcpLocation {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.prunePresence(time.Now())
	var loc mcpLocation
	var best uint64
	see := func(place mcpPlace, seq uint64) {
		if !loc.found || seq > best {
			loc.found, loc.place, best = true, place, seq
		}
	}
	for _, p := range g.pages[userID] {
		see(p.place, p.seq)
	}
	for key, d := range g.docs {
		if key.user == userID && len(d.subs) > 0 {
			see(gitScenes[key.scene].place, d.seen)
		}
	}
	if loc.found {
		if scene, ok := sceneAt(loc.place); ok {
			d := g.docs[gitKey{userID, scene}]
			loc.scene, loc.interactive = scene, d != nil && len(d.subs) > 0
		}
	}
	return loc
}

// sceneTools 是某個練習場可以用的工具:Git 練習場是 git 工具,瀏覽器練習場是 browser_ 工具加重置。
func sceneTools(scene string) []gittools.Tool {
	if isBrowserScene(scene) {
		return append(gittools.BrowserTools(), gittools.ResetTool())
	}
	return gittools.Tools()
}

// toolsAt 是這個位置的工具清單:practice_current_lesson 永遠在;練習場的工具只在互動區。
func toolsAt(loc mcpLocation) []gittools.Tool {
	out := []gittools.Tool{{
		Name: currentLessonTool,
		Description: "回傳使用者目前停在 evoleap 網站的哪一課或哪一頁、是不是在可操作的互動區,以及這裡可以用哪些工具。" +
			"其他工具會依位置出現或消失:操作前、或找不到工具時先呼叫它。",
		InputSchema: map[string]any{"type": "object", "properties": map[string]any{}},
	}}
	if loc.interactive {
		out = append(out, sceneTools(loc.scene)...)
	}
	return out
}

// howToEnter 說明怎麼走到有工具的地方。
func howToEnter(base string) string {
	return fmt.Sprintf("要用練習場的工具,請使用者用同一個帳號登入,打開下面其中一頁並讓分頁看得到:\n- %s%s:停在課程「從做好到上線」0.3 開頭的 Git 互動區(看過去了就把影片拉回開頭)\n- %s%s:Git 練習頁\n- %s%s:課程「軟體課」2.5 的瀏覽器練習場(browser_ 的工具,檢查開發者工具裡的錯誤)",
		base, gitScenes[gitCourseScene].page, base, gitScenes[""].page, base, gitScenes[browserScene].page)
}

// describePlace 用一段文字說明位置;課名讀資料庫,讀不到只寫代號。
func (s *Server) describePlace(ctx context.Context, user store.User, loc mcpLocation, base string) (string, error) {
	if !loc.found {
		return "目前位置:沒有停在任何課程頁或練習頁(沒開、分頁被蓋住,或用的是別的帳號)。", nil
	}
	if loc.place == (mcpPlace{}) {
		return fmt.Sprintf("目前位置:Git 練習頁(%s%s),不屬於任何一課。\n在可操作的互動區:%s", base, gitScenes[""].page, yesNo(loc.interactive)), nil
	}
	courseName, lessonName := "", ""
	m, err := s.cfg.Store.CourseMapOf(ctx, loc.place.course, s.cfg.OpenAdmin || s.isAdmin(user))
	if err != nil && !errors.Is(err, store.ErrCourseNotFound) {
		return "", err
	}
	courseName = m.Title
	for _, u := range m.Units {
		for _, l := range u.Lessons {
			if l.ID == loc.place.lesson {
				lessonName = l.Title
			}
		}
	}
	return fmt.Sprintf("目前位置:課程「%s」(id:%s)第 %s 課「%s」\n在可操作的互動區:%s",
		courseName, loc.place.course, loc.place.lesson, lessonName, yesNo(loc.interactive)), nil
}

func yesNo(b bool) string {
	if b {
		return "是"
	}
	return "否"
}

// currentLesson 是 practice_current_lesson 工具的回傳。
func (s *Server) currentLesson(ctx context.Context, user store.User, base string, caller mcpCaller) (string, error) {
	loc := s.git.location(user.ID)
	if loc.interactive {
		s.git.operate(user.ID, loc.scene, caller.label())
	}
	where, err := s.describePlace(ctx, user, loc, base)
	if err != nil {
		return "", err
	}
	var b strings.Builder
	fmt.Fprintf(&b, "帳號:%s\n%s\n%s\n\n這裡可以用的工具:\n", user.Email, where, caller.describe())
	tools := toolsAt(loc)
	for _, t := range tools {
		fmt.Fprintf(&b, "- %s:%s\n", t.Name, strings.TrimPrefix(strings.TrimPrefix(t.Description, gittools.DescriptionPrefix), gittools.BrowserDescriptionPrefix))
	}
	switch {
	case loc.interactive && isBrowserScene(loc.scene):
		b.WriteString("\n上面的 browser 工具是模擬的,只改伺服器上的練習場,不會執行真的 JavaScript。先用 browser_console 看錯誤。如果你的工具清單裡沒有它們(清單沒跟著更新)," +
			"請使用者在 AI 工具裡重新連線這個 MCP 伺服器(Claude Code:輸入 /mcp,選這個伺服器後 Reconnect),網頁保持開著。")
	case loc.interactive:
		b.WriteString("\n上面的 git 工具是模擬的,只改伺服器上的練習場。如果你的工具清單裡沒有它們(清單沒跟著更新)," +
			"請使用者在 AI 工具裡重新連線這個 MCP 伺服器(Claude Code:輸入 /mcp,選這個伺服器後 Reconnect),網頁保持開著。")
	case loc.found && loc.scene == "" && loc.place != (mcpPlace{}):
		b.WriteString("\n這一課沒有可以用工具操作的互動區。\n" + howToEnter(base))
	default:
		b.WriteString("\n" + howToEnter(base))
	}
	return b.String(), nil
}

// hasMCPGrant:這個帳號有沒有有效的遠端 MCP 授權。
func (s *Server) hasMCPGrant(ctx context.Context, userID string) (bool, error) {
	if !s.cfg.MCP {
		return false, nil
	}
	list, err := s.cfg.Store.OAuthConnections(ctx, userID)
	return len(list) > 0, err
}

// handleMCPStatus 回報這個站有沒有開遠端 MCP(Cloud Run 上沒開),不用登入、不含任何個人資料。
func (s *Server) handleMCPStatus(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]bool{"mcp": s.cfg.MCP})
}

func (s *Server) handlePresenceGet(w http.ResponseWriter, r *http.Request, user store.User) {
	track, err := s.hasMCPGrant(r.Context(), user.ID)
	if err != nil {
		internalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"mcp": s.cfg.MCP, "track": track})
}

func (s *Server) handlePresencePost(w http.ResponseWriter, r *http.Request, user store.User) {
	var in struct {
		Page   string `json:"page"`
		Course string `json:"course"`
		Lesson string `json:"lesson"`
		Active bool   `json:"active"`
		Gone   bool   `json:"gone"`
	}
	if !decode(w, r, &in) {
		return
	}
	if in.Page == "" || len(in.Page) > 64 || len(in.Course) > 64 || len(in.Lesson) > 32 {
		writeError(w, http.StatusBadRequest, "bad_request", "請求格式不正確")
		return
	}
	if in.Gone {
		s.git.leave(user.ID, in.Page)
		writeJSON(w, http.StatusOK, map[string]bool{"track": false})
		return
	}
	track, err := s.hasMCPGrant(r.Context(), user.ID)
	if err != nil {
		internalError(w, err)
		return
	}
	if !track {
		s.git.leave(user.ID, "") // 授權撤銷了:之前記的一起清掉
		writeJSON(w, http.StatusOK, map[string]bool{"track": false})
		return
	}
	place := mcpPlace{in.Course, in.Lesson}
	if place != (mcpPlace{}) {
		// 只收資料庫裡真的有的課,回給 AI 的文字不會夾帶任意內容
		m, err := s.cfg.Store.CourseMapOf(r.Context(), in.Course, s.cfg.OpenAdmin || s.isAdmin(user))
		if errors.Is(err, store.ErrCourseNotFound) {
			writeError(w, http.StatusBadRequest, "unknown_lesson", "沒有這一課")
			return
		}
		if err != nil {
			internalError(w, err)
			return
		}
		found := false
		for _, u := range m.Units {
			for _, l := range u.Lessons {
				found = found || l.ID == in.Lesson
			}
		}
		if !found {
			writeError(w, http.StatusBadRequest, "unknown_lesson", "沒有這一課")
			return
		}
	}
	s.git.report(user.ID, in.Page, place, in.Active)
	writeJSON(w, http.StatusOK, map[string]bool{"track": true})
}
