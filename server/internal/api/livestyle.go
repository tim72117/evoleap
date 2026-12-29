package api

import (
	"net/http"
	"regexp"
	"strconv"
	"time"
	"unicode/utf8"

	"github.com/tim72117/evoleap/internal/store"
)

// 風格選擇:MCP 請編輯器頁面開啟風格選擇畫面(control op=styles),使用者挑完頁面回報,MCP 再讀。
// 風格目錄在前端,後端只存使用者的選擇、不認識風格內容。

const (
	liveStyleMaxIDs   = 20
	liveStyleMaxGuide = 2000
	liveStyleMaxBody  = 8 << 10
	liveStyleMaxWait  = 60
)

var liveStyleID = regexp.MustCompile(`^[A-Za-z0-9_-]{1,40}$`)

// liveStyleChoice 是使用者挑的風格。
type liveStyleChoice struct {
	ID    string    `json:"id"`
	Name  string    `json:"name"`
	Guide string    `json:"guide"`
	At    time.Time `json:"at"`
}

// checkStyleIDs 驗證風格代碼清單:最多 20 個、每個 1~40 字、只允許英數與 _ -。
func checkStyleIDs(ids []string) error {
	if len(ids) > liveStyleMaxIDs {
		return badLive("ids 最多 %d 個", liveStyleMaxIDs)
	}
	for _, id := range ids {
		if !liveStyleID.MatchString(id) {
			return badLive("ids 的每個代碼要 1~40 字,只能用英數與 _ -")
		}
	}
	return nil
}

// setStyleChoice 先把風格寫進專案檔 project.style(驗證失敗就整個不記),再記下選擇並喚醒等待中的 GET。
func (l *liveScripts) setStyleChoice(userID, pid string, c liveStyleChoice, palette []any) error {
	style := map[string]any{"id": c.ID}
	if c.Name != "" {
		style["name"] = c.Name
	}
	if c.Guide != "" {
		style["guide"] = c.Guide
	}
	if palette != nil {
		style["palette"] = palette
	}
	if err := checkProjectStyle(style); err != nil {
		return err
	}
	defer l.lockUser(userID)()
	d, err := l.docOf(userID, pid)
	if err != nil {
		return err
	}
	next := d.projectSnapshot()
	next["style"] = style
	if err := d.commitProject(next); err != nil {
		return err
	}
	c.At = time.Now()
	d.styleChoice = &c
	d.markDirty(false)
	if d.styleWake != nil {
		close(d.styleWake)
		d.styleWake = nil
	}
	return nil
}

// styleChoiceOrWait 回目前的選擇;沒有就回一個會在有新選擇時關閉的 channel(不持鎖等待)。
func (l *liveScripts) styleChoiceOrWait(userID, pid string) (*liveStyleChoice, <-chan struct{}, error) {
	defer l.lockUser(userID)()
	d, err := l.docOf(userID, pid)
	if err != nil {
		return nil, nil, err
	}
	if d.styleChoice != nil {
		c := *d.styleChoice
		return &c, nil, nil
	}
	if d.styleWake == nil {
		d.styleWake = make(chan struct{})
	}
	return nil, d.styleWake, nil
}

// handleLiveStyleChoicePost:頁面回報使用者挑的風格(POST /api/live-script/style-choice {"id","name"?,"guide"?})。
func (s *Server) handleLiveStyleChoicePost(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	var body struct {
		ID    string `json:"id"`
		Name  string `json:"name"`
		Guide string `json:"guide"`
		// Palette 選填:色票(#rgb / #rrggbb,最多 8 個),一併寫進專案檔
		Palette []any `json:"palette"`
	}
	if err := readLiveBodyMax(w, r, &body, liveStyleMaxBody); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	if !liveStyleID.MatchString(body.ID) {
		writeLive(w, liveSnapshot{}, badLive("id 要 1~40 字,只能用英數與 _ -"))
		return
	}
	if utf8.RuneCountInString(body.Guide) > liveStyleMaxGuide {
		writeLive(w, liveSnapshot{}, badLive("guide 最多 %d 字", liveStyleMaxGuide))
		return
	}
	if err := s.live.setStyleChoice(user.ID, pid, liveStyleChoice{ID: body.ID, Name: body.Name, Guide: body.Guide}, body.Palette); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// handleLiveStyleChoiceGet:MCP 讀使用者的選擇(GET /api/live-script/style-choice?wait=秒);沒選擇就等到有或逾時,逾時回 {"choice":null}。
func (s *Server) handleLiveStyleChoiceGet(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, false, false)
	if !ok {
		return
	}
	wait := 0
	if v := r.URL.Query().Get("wait"); v != "" {
		n, err := strconv.Atoi(v)
		if err != nil || n < 0 || n > liveStyleMaxWait {
			writeLive(w, liveSnapshot{}, badLive("wait 要是 0 到 %d 的整數(秒)", liveStyleMaxWait))
			return
		}
		wait = n
	}
	timer := time.NewTimer(time.Duration(wait) * time.Second)
	defer timer.Stop()
	for {
		choice, ch, err := s.live.styleChoiceOrWait(user.ID, pid)
		if err != nil {
			writeLive(w, liveSnapshot{}, err)
			return
		}
		if choice != nil {
			writeJSON(w, http.StatusOK, map[string]any{"choice": choice})
			return
		}
		if wait == 0 {
			writeJSON(w, http.StatusOK, map[string]any{"choice": nil})
			return
		}
		select {
		case <-ch:
		case <-timer.C:
			writeJSON(w, http.StatusOK, map[string]any{"choice": nil})
			return
		case <-r.Context().Done():
			return
		}
	}
}
