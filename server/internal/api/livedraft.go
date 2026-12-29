package api

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/tim72117/evoleap/internal/scriptscene"
	"github.com/tim72117/evoleap/internal/store"
)

// 課程腳本草稿 ⇄ 即時腳本專案(只有管理員)。
//
//	POST /api/live-projects/from-draft        {"path"|"id", "source"?:"draft"|"published", "name"?} 把腳本載入成新的即時專案(不切換;回 {"id","items","source"},建立者自動授權)。
//	                                          預設 source=draft,該路徑沒有草稿就退回已發布版本(複本,不影響正式版本)。回 liveDocList 加 source。
//	POST /api/live-projects/{id}/save-draft   {"path"?,"force"?,"course"?,"lesson"?} 把專案腳本寫回「草稿」(絕不寫正式版本)。回 {path, draft, hash}。
//
// 專案記住來源 {path, scriptId, kind, baseHash}(存在專案設定的 _source 欄位,重啟後仍在)。
// baseHash 是載入(或上次寫回)當下內容的 SHA-256;寫回時草稿(沒有草稿則已發布版本)的現況雜湊不同就回 409 draft_conflict,除非 force。

const liveSourceKey = "_source"

// liveSource 是專案載入自哪份課程腳本。
type liveSource struct {
	Path     string `json:"path"`
	ScriptID string `json:"scriptId,omitempty"`
	Kind     string `json:"kind"` // draft | published
	BaseHash string `json:"baseHash"`
}

func (s *liveSource) clone() *liveSource {
	if s == nil {
		return nil
	}
	c := *s
	return &c
}

// takeLiveSource 把設定檔裡的 _source 拿出來(並從設定檔移除);沒有或格式不對回 nil。
func takeLiveSource(project map[string]any) *liveSource {
	raw, ok := project[liveSourceKey]
	if !ok {
		return nil
	}
	delete(project, liveSourceKey)
	b, _ := json.Marshal(raw)
	var src liveSource
	if json.Unmarshal(b, &src) != nil || src.Path == "" {
		return nil
	}
	return &src
}

func hashContent(b []byte) string {
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])
}

// marshalScript 轉成寫進草稿的 JSON:不跳脫 < > &,頂層 scenes 保持原樣。
func marshalScript(script map[string]any) ([]byte, error) {
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	enc.SetIndent("", "  ")
	if err := enc.Encode(script); err != nil {
		return nil, err
	}
	return bytes.TrimRight(buf.Bytes(), "\n"), nil
}

func liveDraftError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, store.ErrDraftNotFound), errors.Is(err, store.ErrScriptFileNotFound):
		writeError(w, http.StatusNotFound, "not_found", "找不到這份腳本(草稿與已發布版本都沒有)")
	default:
		writeDraftError(w, err)
	}
}

type liveFromDraftList struct {
	liveDocCreated
	Source *liveSource `json:"source"`
}

func (s *Server) handleLiveFromDraft(w http.ResponseWriter, r *http.Request, user store.User) {
	var body struct {
		Path   string `json:"path"`
		ID     string `json:"id"`
		Source string `json:"source"`
		Name   string `json:"name"`
	}
	if err := readLiveDocsBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	body.Path, body.ID = strings.TrimSpace(body.Path), strings.TrimSpace(body.ID)
	if (body.Path == "") == (body.ID == "") {
		writeError(w, http.StatusBadRequest, "bad_request", "要寫 path(腳本路徑)或 id(腳本 id),二選一")
		return
	}
	if body.Source == "" {
		body.Source = "draft"
	}
	if body.Source != "draft" && body.Source != "published" {
		writeError(w, http.StatusBadRequest, "bad_request", "source 只能是 draft 或 published")
		return
	}
	st := s.cfg.Store
	ctx := r.Context()
	path := body.Path
	if body.ID != "" {
		var err error
		if body.Source == "published" {
			path, err = st.PublishedPathByID(ctx, body.ID)
		} else {
			path, err = st.ScriptPathByID(ctx, body.ID)
		}
		if err != nil {
			liveDraftError(w, err)
			return
		}
	}
	var got store.ScriptRead
	kind := "draft"
	var err error
	if body.Source == "draft" {
		got, err = st.ScriptDraftRead(ctx, path)
		if errors.Is(err, store.ErrDraftNotFound) {
			got, err = st.PublishedScriptRead(ctx, path)
			kind = "published"
		}
	} else {
		got, err = st.PublishedScriptRead(ctx, path)
		kind = "published"
	}
	if err != nil {
		liveDraftError(w, err)
		return
	}
	if len(got.Content) > liveScriptMaxBytes {
		writeError(w, http.StatusRequestEntityTooLarge, "too_large", "腳本超過即時腳本的大小上限("+itoaKB(liveScriptMaxBytes)+" KB),不能載入成即時專案")
		return
	}
	var script map[string]any
	if json.Unmarshal([]byte(got.Content), &script) != nil || script == nil {
		writeError(w, http.StatusBadRequest, "invalid_script", "這份腳本不是合法的腳本 JSON(要是物件)")
		return
	}
	if err := checkLiveScript(script); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	src := &liveSource{Path: path, ScriptID: got.ScriptID, Kind: kind, BaseHash: hashContent([]byte(got.Content))}
	name := strings.TrimSpace(body.Name)
	if name == "" {
		name, _ = script["title"].(string)
		name = strings.TrimSpace(name)
	}
	if name == "" {
		name = path
	}
	list, err := s.live.createDocFromScript(user.ID, name, script, src)
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	writeJSON(w, http.StatusOK, liveFromDraftList{liveDocCreated: list, Source: src.clone()})
}

func itoaKB(n int) string {
	b, _ := json.Marshal(n >> 10)
	return string(b)
}

// createDocFromScript 建立專案、放入腳本與來源(不切換任何頁面;建立者自動授權)。
func (l *liveScripts) createDocFromScript(userID, name string, script map[string]any, src *liveSource) (liveDocCreated, error) {
	name = truncRunes(strings.TrimSpace(name), liveProjectMaxName)
	defer l.lockUser(userID)()
	lib := l.libOf(userID)
	if len(lib.order) >= liveDocMax {
		return liveDocCreated{}, badLive("專案最多 %d 個,先刪掉不用的", liveDocMax)
	}
	d := lib.add(lib.uniqueName(name, ""), false)
	d.script = script
	d.version = 1
	d.source = src
	d.updatedAt = time.Now()
	d.markDirty(true)
	return l.createdLocked(userID, d), nil
}

// currentDraftHash 回這個路徑「現在」的內容雜湊:有草稿用草稿,否則用已發布版本;都沒有回 "", false。
func (s *Server) currentDraftHash(ctx context.Context, path string) (string, bool, error) {
	c, err := s.cfg.Store.ScriptDraftContent(ctx, path)
	if err == nil {
		return hashContent([]byte(c)), true, nil
	}
	if !errors.Is(err, store.ErrDraftNotFound) {
		return "", false, err
	}
	p, err := s.cfg.Store.PublishedScriptRead(ctx, path)
	if err == nil {
		return hashContent([]byte(p.Content)), true, nil
	}
	if errors.Is(err, store.ErrScriptFileNotFound) {
		return "", false, nil
	}
	return "", false, err
}

func (s *Server) handleLiveSaveDraft(w http.ResponseWriter, r *http.Request, user store.User) {
	var body struct {
		Path   string `json:"path"`
		Force  bool   `json:"force"`
		Course string `json:"course"`
		Lesson string `json:"lesson"`
	}
	if err := readLiveDocsBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	id := r.PathValue("id")
	if err := s.liveAuthorize(r, user.ID, id); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	unlock := s.live.lockUser(user.ID)
	d, err := s.live.findDoc(user.ID, id)
	if err != nil {
		unlock()
		writeLive(w, liveSnapshot{}, err)
		return
	}
	script := cloneJSON(d.script)
	src := d.source.clone()
	unlock()

	path := strings.TrimSpace(body.Path)
	if path == "" {
		if src == nil {
			writeError(w, http.StatusBadRequest, "bad_request", "這個專案不是從課程腳本載入的,要寫 path(要寫回哪個腳本路徑)")
			return
		}
		path = src.Path
	}
	// (a) 頂層場景檢查(只檢查,寫入的仍是頂層 scenes 的原樣)
	if _, err := scriptscene.Normalize(script); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_script", "場景設定有誤,未寫入:"+err.Error())
		return
	}
	content, err := marshalScript(script)
	if err != nil {
		internalError(w, err)
		return
	}
	if len(content) > maxScriptBytes {
		writeError(w, http.StatusRequestEntityTooLarge, "too_large", "腳本超過 2MB")
		return
	}
	// (b)(c) 從讀草稿比對 baseHash 到寫入完成,整段取草稿單場景寫入用的同一把鎖,
	// 否則與單場景讀-改-寫交錯時會靜默丟掉其中一方。以下呼叫的 store 函式與 currentDraftHash 都不會再取這把鎖。
	unlockDraft := lockDraftScene(path)
	locked := true
	releaseDraft := func() {
		if locked {
			locked = false
			unlockDraft()
		}
	}
	defer releaseDraft()
	// (b) 衝突檢查
	if !body.Force {
		cur, exists, err := s.currentDraftHash(r.Context(), path)
		if err != nil {
			internalError(w, err)
			return
		}
		same := src != nil && src.Path == path
		switch {
		case same && cur != src.BaseHash:
			writeError(w, http.StatusConflict, "draft_conflict", "草稿在載入之後被改過(或已發布/刪除),直接寫回會蓋掉那些改動:請重新載入,或用 force 強制覆寫")
			return
		case !same && exists:
			if _, derr := s.cfg.Store.ScriptDraftContent(r.Context(), path); derr == nil {
				writeError(w, http.StatusConflict, "draft_conflict", "「"+path+"」已經有另一份草稿,寫入會蓋掉它:改用原路徑,或用 force 強制覆寫")
				return
			}
		}
	}
	// (c) 只寫草稿
	draft, err := s.cfg.Store.PutScriptDraft(r.Context(), user.Email, path, body.Course, body.Lesson, content)
	releaseDraft()
	if err != nil {
		writeDraftError(w, err)
		return
	}
	hash := hashContent(content)
	unlock = s.live.lockUser(user.ID)
	if d, err := s.live.findDoc(user.ID, id); err == nil {
		d.source = &liveSource{Path: path, ScriptID: draft.ScriptID, Kind: "draft", BaseHash: hash}
		d.markDirty(true)
	}
	unlock()
	writeJSON(w, http.StatusOK, map[string]any{"path": path, "draft": draft, "hash": hash})
}
