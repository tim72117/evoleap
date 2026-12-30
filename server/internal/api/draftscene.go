package api

import (
	"bytes"
	"encoding/json"
	"errors"
	"net/http"
	"sync"

	"github.com/tim72117/evoleap/internal/scriptcheck"
	"github.com/tim72117/evoleap/internal/scriptscene"
	"github.com/tim72117/evoleap/internal/store"
)

// 課程腳本「草稿」的單一場景讀寫:多個代理各寫不同場景,不必整份上傳互相覆蓋。
//
// 路徑設計:草稿路徑本身含「/」(例如 launch/1.1-ai.json),放進 URL 路徑會和 {scene} 撞名,
// 所以草稿用 query 指定:?path=草稿路徑(或 ?id=script id),場景放路徑末段:
//
//	GET  /api/admin/script-draft-scenes?path=…                         場景大綱(頂層與舊格式)
//	POST /api/admin/script-draft-scenes?path=…                         新增場景(body 同即時腳本 addReq,預設頂層)
//	GET  /api/admin/script-draft-scenes/{scene}?path=…[&checkpoint=…]  讀單一場景(設定 + 範圍內 demo + hash)
//	PUT  /api/admin/script-draft-scenes/{scene}?path=…[&checkpoint=…]  改單一場景({"scene":{…},"demo":[…],"hash":"…"})
//
// 只動草稿(PutScriptDraft),草稿不存在回 404,不會從已發布版本自動建立。
// 寫入後跑腳本檢查(只看 error),有 error 仍寫入,回 checkErrors,不擋寫入。
//
// 並行:同一份草稿的「讀-改-寫」以草稿路徑為 key 的行程內互斥鎖序列化(store 的草稿沒有版本欄位可做樂觀鎖)。
// 限制:鎖只在單一伺服器行程內有效,多實例部署時不跨實例;同場景的衝突仍靠 hash(409 scene_conflict)。

var draftSceneLocks sync.Map // 草稿路徑 -> *sync.Mutex

func lockDraftScene(path string) func() {
	m, _ := draftSceneLocks.LoadOrStore(path, &sync.Mutex{})
	mu := m.(*sync.Mutex)
	mu.Lock()
	return mu.Unlock
}

// draftSceneTarget 由 query 的 path 或 id 決定草稿路徑。
func (s *Server) draftSceneTarget(w http.ResponseWriter, r *http.Request) (string, bool) {
	q := r.URL.Query()
	if id := q.Get("id"); id != "" && q.Get("path") == "" {
		path, err := s.cfg.Store.DraftPathByID(r.Context(), id)
		if err != nil {
			writeDraftError(w, err)
			return "", false
		}
		return path, true
	}
	if q.Get("path") == "" {
		writeError(w, http.StatusBadRequest, "bad_request", "要用 query 帶 path(草稿路徑)或 id(script id)")
		return "", false
	}
	return q.Get("path"), true
}

// parseDraftScript 把草稿內容解成 map(數字保留原樣,不轉 float64)。
func parseDraftScript(content string) (map[string]any, error) {
	dec := json.NewDecoder(bytes.NewReader([]byte(content)))
	dec.UseNumber()
	var script map[string]any
	if err := dec.Decode(&script); err != nil || script == nil {
		return nil, badLive("草稿不是 JSON 物件,不能做場景局部讀寫")
	}
	return script, nil
}

func marshalDraftScript(script map[string]any) ([]byte, error) {
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	enc.SetIndent("", "  ")
	if err := enc.Encode(script); err != nil {
		return nil, err
	}
	return bytes.TrimRight(buf.Bytes(), "\n"), nil
}

func writeDraftSceneErr(w http.ResponseWriter, err error) {
	var le errLiveScript
	if errors.As(err, &le) {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	writeDraftError(w, err)
}

func (s *Server) handleDraftSceneList(w http.ResponseWriter, r *http.Request, _ store.User) {
	path, ok := s.draftSceneTarget(w, r)
	if !ok {
		return
	}
	content, err := s.cfg.Store.ScriptDraftContent(r.Context(), path)
	if err != nil {
		writeDraftError(w, err)
		return
	}
	script, err := parseDraftScript(content)
	if err != nil {
		writeDraftSceneErr(w, err)
		return
	}
	topIDs := map[string]bool{}
	top, _ := script["scenes"].([]any)
	for _, x := range top {
		if m, ok := x.(map[string]any); ok {
			if id, _ := m["id"].(string); id != "" {
				topIDs[id] = true
			}
		}
	}
	norm, err := scriptscene.Normalize(script)
	if err != nil {
		writeDraftSceneErr(w, badLive("%v", err))
		return
	}
	steps, _ := norm["steps"].([]any)
	writeJSON(w, http.StatusOK, map[string]any{"path": path, "checkpoints": sceneOutline(steps, topIDs)})
}

func (s *Server) handleDraftSceneGet(w http.ResponseWriter, r *http.Request, _ store.User) {
	path, ok := s.draftSceneTarget(w, r)
	if !ok {
		return
	}
	content, err := s.cfg.Store.ScriptDraftContent(r.Context(), path)
	if err != nil {
		writeDraftError(w, err)
		return
	}
	script, err := parseDraftScript(content)
	if err != nil {
		writeDraftSceneErr(w, err)
		return
	}
	l, err := locateScene(stepsForm(script), r.URL.Query().Get("checkpoint"), r.PathValue("scene"))
	if err != nil {
		writeDraftSceneErr(w, err)
		return
	}
	view := sceneView(l)
	view["path"] = path
	writeJSON(w, http.StatusOK, view)
}

func (s *Server) handleDraftScenePut(w http.ResponseWriter, r *http.Request, user store.User) {
	path, ok := s.draftSceneTarget(w, r)
	if !ok {
		return
	}
	var body struct {
		Scene map[string]any `json:"scene"`
		Demo  *[]any         `json:"demo"`
		Hash  string         `json:"hash"`
	}
	if err := readLiveBody(w, r, &body); err != nil {
		writeDraftSceneErr(w, err)
		return
	}
	if len(body.Scene) == 0 && body.Demo == nil {
		writeDraftSceneErr(w, badLive("要寫 scene(場景設定的欄位)或 demo(這個場景的項目)至少一個"))
		return
	}
	ref, id := r.URL.Query().Get("checkpoint"), r.PathValue("scene")
	s.writeDraftScene(w, r, user, path, ref, id, func(script map[string]any) error {
		l, err := locateScene(script, ref, id)
		if err != nil {
			return err
		}
		var demo []any
		if body.Demo != nil {
			demo = *body.Demo
		}
		return setScene(script, l, body.Hash, body.Scene, demo, body.Demo != nil)
	})
}

func (s *Server) handleDraftSceneAdd(w http.ResponseWriter, r *http.Request, user store.User) {
	path, ok := s.draftSceneTarget(w, r)
	if !ok {
		return
	}
	var q addReq
	if err := readLiveBody(w, r, &q); err != nil {
		writeDraftSceneErr(w, err)
		return
	}
	if cp := r.URL.Query().Get("checkpoint"); cp != "" && q.Checkpoint == "" {
		q.Checkpoint = cp
	}
	s.writeDraftScene(w, r, user, path, q.Checkpoint, q.ID, func(script map[string]any) error {
		if scriptscene.HasChapters(script) {
			return addChapterScene(script, q)
		}
		return addScene(script, q)
	}, true)
}

// writeDraftScene 在鎖內「讀草稿 → 套用 change → 寫回草稿」,成功後回這個場景改完的樣子、新 hash 與檢查結果。
func (s *Server) writeDraftScene(w http.ResponseWriter, r *http.Request, user store.User, path, ref, sceneID string, change func(script map[string]any) error, native ...bool) {
	unlock := lockDraftScene(path)
	defer unlock()
	content, err := s.cfg.Store.ScriptDraftContent(r.Context(), path)
	if err != nil {
		writeDraftError(w, err) // 草稿不存在 → 404,不從已發布版本建立
		return
	}
	script, err := parseDraftScript(content)
	if err != nil {
		writeDraftSceneErr(w, err)
		return
	}
	if len(native) > 0 && native[0] && scriptscene.HasChapters(script) {
		err = change(script) // 章節格式的新增直接改 chapters
	} else {
		script, err = editAsSteps(script, func(m map[string]any) (map[string]any, error) { return m, change(m) })
	}
	if err != nil {
		writeDraftSceneErr(w, err)
		return
	}
	out, err := marshalDraftScript(script)
	if err != nil {
		internalError(w, err)
		return
	}
	// 空課程/課字串 = 保留草稿原本指定的課
	draft, err := s.cfg.Store.PutScriptDraft(r.Context(), user.Email, path, "", "", out)
	if err != nil {
		writeDraftError(w, err)
		return
	}
	l, err := locateScene(stepsForm(script), ref, sceneID)
	if err != nil {
		writeDraftSceneErr(w, err)
		return
	}
	view := sceneView(l)
	view["path"] = path
	view["draft"] = draft
	checkErrors := []scriptcheck.Issue{}
	if issues, cerr := scriptcheck.Run(out, scriptcheck.Options{MinSeverity: scriptcheck.SeverityError, Sets: s.cfg.Store.SceneryResolver(r.Context(), user.ID)}); cerr == nil {
		for _, i := range issues {
			if i.Severity == scriptcheck.SeverityError {
				checkErrors = append(checkErrors, i)
			}
		}
	}
	view["checkErrors"] = checkErrors
	view["warnings"] = checkErrors // 同內容的別名:有 error 仍已寫入
	writeJSON(w, http.StatusOK, view)
}
