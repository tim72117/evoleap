package api

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"github.com/tim72117/evoleap/internal/store"
)

// 課程編制文件(管理員):教案、任務單、課程企劃等 Markdown 文件,AI 透過 MCP 的 docs / doc_save 讀寫。
// 移植自 omixor 的文件功能(最小版:編號、標題、內文、標籤、版本;局部編輯、大綱、grep)。

const (
	docBodyMax      = store.CourseDocBodyMax
	docOutlineAbove = 6000 // 超過這個字數,只回大綱與開頭(full=1 才回全文)
	docHeadLines    = 40
	docPickMaxRunes = 8000 // 單次回傳的文字上限(head、行範圍、grep 每筆)
	docGrepMaxCtx   = 20
)

type docOutlineItem struct {
	ID    string `json:"id"`
	Title string `json:"title"`
	From  int    `json:"from"` // 起始行(1 起算)
	To    int    `json:"to"`
	Chars int    `json:"chars"`
}

// docOutline 以 Markdown 標題行(# …)切段(程式碼框裡的不算);標題前的內容算 s0,標題依出現順序編成 s1、s2…。
func docOutline(body string) []docOutlineItem {
	lines := strings.Split(body, "\n")
	var out []docOutlineItem
	add := func(id, title string, from, to int) {
		out = append(out, docOutlineItem{ID: id, Title: title, From: from, To: to, Chars: len([]rune(strings.Join(lines[from-1:to], "\n")))})
	}
	inFence := false
	start, title, n := 1, "", 0
	flush := func(end int) {
		if n == 0 { // 第一個標題之前
			if strings.TrimSpace(strings.Join(lines[start-1:end], "\n")) != "" {
				add("s0", "", start, end)
			}
			return
		}
		add("s"+strconv.Itoa(n), title, start, end)
	}
	for i, l := range lines {
		if strings.HasPrefix(l, "```") {
			inFence = !inFence
			continue
		}
		if inFence || !strings.HasPrefix(l, "#") {
			continue
		}
		if t := strings.TrimLeft(l, "#"); strings.HasPrefix(t, " ") {
			if i+1 > start {
				flush(i)
			}
			n++
			start, title = i+1, strings.TrimSpace(t)
		}
	}
	flush(len(lines))
	return out
}

// docApplyEdits 依序做字串取代;old 要在全文剛好出現一次(all=true 則全部取代);任何一筆失敗整批不動。
func docApplyEdits(body string, edits []docEdit) (string, error) {
	for i, e := range edits {
		if e.Old == "" {
			return "", fmt.Errorf("edits[%d].old 不能是空的", i)
		}
		n := strings.Count(body, e.Old)
		switch {
		case n == 0:
			return "", fmt.Errorf("edits[%d]:找不到要取代的文字", i)
		case n > 1 && !e.All:
			return "", fmt.Errorf("edits[%d]:要取代的文字出現 %d 次,請多帶一點前後文,或設 all=true", i, n)
		}
		body = strings.ReplaceAll(body, e.Old, e.New)
	}
	return body, nil
}

type docEdit struct {
	Old string `json:"old"`
	New string `json:"new"`
	All bool   `json:"all"`
}

type docSaveReq struct {
	Title       *string   `json:"title"`
	Body        *string   `json:"body"`
	Tags        *[]string `json:"tags"`
	BaseVersion string    `json:"base_version"`
	Edits       []docEdit `json:"edits"`
	AppendBody  string    `json:"append_body"`
}

func (s *Server) docsStore(w http.ResponseWriter) *store.Store {
	if s.cfg.Store == nil {
		writeError(w, http.StatusServiceUnavailable, "no_store", "沒有設定資料庫")
	}
	return s.cfg.Store
}

// handleDocList:GET /api/admin/docs?query=&limit=
func (s *Server) handleDocList(w http.ResponseWriter, r *http.Request, _ store.User) {
	st := s.docsStore(w)
	if st == nil {
		return
	}
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	docs, err := st.CourseDocList(r.Context(), r.URL.Query().Get("query"), limit)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal", "讀取失敗")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"docs": docs})
}

// handleDocGet:GET /api/admin/docs/{id}。參數:outline=1 只回大綱;part=<大綱 id 或標題>;from、to 讀行範圍;grep=關鍵字(context 前後行數);full=1 長文也回全文。
func (s *Server) handleDocGet(w http.ResponseWriter, r *http.Request, _ store.User) {
	st := s.docsStore(w)
	if st == nil {
		return
	}
	doc, err := st.CourseDocGet(r.Context(), r.PathValue("id"))
	if errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not_found", "找不到這份文件")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal", "讀取失敗")
		return
	}
	q := r.URL.Query()
	lines := strings.Split(doc.Body, "\n")
	out := map[string]any{"id": doc.ID, "title": doc.Title, "tags": doc.Tags, "version": doc.Version, "chars": doc.Chars, "lines": len(lines), "updatedBy": doc.UpdatedBy, "updatedAt": doc.UpdatedAt}
	outline := docOutline(doc.Body)
	pick := func(from, to int) string {
		from, to = max(from, 1), min(to, len(lines))
		if from > to {
			return ""
		}
		text := strings.Join(lines[from-1:to], "\n")
		if r := []rune(text); len(r) > docPickMaxRunes {
			return string(r[:docPickMaxRunes]) + "\n…(太長,已截斷,請縮小行範圍)"
		}
		return text
	}
	switch {
	case docFlag(q.Get("outline")):
		out["outline"] = outline
	case q.Get("part") != "":
		want := strings.TrimSpace(q.Get("part"))
		for _, p := range outline {
			if p.ID == want || p.Title == want {
				out["part"], out["from"], out["to"] = pick(p.From, p.To), p.From, p.To
				writeJSON(w, http.StatusOK, out)
				return
			}
		}
		writeError(w, http.StatusNotFound, "no_part", "找不到這一段,先用 outline 看段落")
		return
	case q.Get("from") != "" || q.Get("to") != "":
		from, _ := strconv.Atoi(q.Get("from"))
		to, err := strconv.Atoi(q.Get("to"))
		if err != nil {
			to = len(lines)
		}
		out["text"], out["from"], out["to"] = pick(from, to), max(from, 1), min(to, len(lines))
	case q.Get("grep") != "":
		ctx, err := strconv.Atoi(q.Get("context"))
		if err != nil || ctx < 0 {
			ctx = 2
		}
		ctx = min(ctx, docGrepMaxCtx)
		var hits []map[string]any
		for i, l := range lines {
			if strings.Contains(l, q.Get("grep")) && len(hits) < 50 {
				hits = append(hits, map[string]any{"line": i + 1, "from": max(i+1-ctx, 1), "text": pick(i+1-ctx, i+1+ctx)})
			}
		}
		out["matches"] = hits
	case doc.Chars > docOutlineAbove && !docFlag(q.Get("full")):
		out["outline"] = outline
		out["head"] = pick(1, docHeadLines)
		out["note"] = "文件很長,只回大綱與開頭;用 part、from/to、grep 讀局部,或加 full=1 讀全文"
	default:
		out["body"] = doc.Body
	}
	writeJSON(w, http.StatusOK, out)
}

func docFlag(v string) bool { return v == "1" || strings.EqualFold(v, "true") }

func docUserName(u store.User) string {
	if u.Name != "" {
		return u.Name
	}
	return u.Email
}

// handleDocCreate:POST /api/admin/docs {title, body, tags}
func (s *Server) handleDocCreate(w http.ResponseWriter, r *http.Request, u store.User) {
	st := s.docsStore(w)
	if st == nil {
		return
	}
	var req docSaveReq
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, docBodyMax+4096)).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "bad_request", "內容格式不對或太大")
		return
	}
	if req.Title == nil || strings.TrimSpace(*req.Title) == "" {
		writeError(w, http.StatusBadRequest, "title_required", "新增文件要有標題(title)")
		return
	}
	if len(req.Edits) > 0 || req.AppendBody != "" {
		writeError(w, http.StatusBadRequest, "bad_request", "新增文件請用 body 給內文,不能用 edits、append_body")
		return
	}
	body := ""
	if req.Body != nil {
		body = *req.Body
	}
	if len(body) > docBodyMax {
		writeError(w, http.StatusRequestEntityTooLarge, "too_large", "文件太大")
		return
	}
	var tags []string
	if req.Tags != nil {
		tags = *req.Tags
	}
	doc, err := st.CourseDocCreate(r.Context(), *req.Title, body, tags, docUserName(u))
	if errors.Is(err, store.ErrDocInvalid) {
		writeError(w, http.StatusBadRequest, "doc_invalid", err.Error())
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal", "儲存失敗")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"id": doc.ID, "title": doc.Title, "version": doc.Version, "chars": doc.Chars})
}

// handleDocUpdate:PATCH /api/admin/docs/{id}。body 全文覆寫(帶 base_version 防蓋掉別人的修改);edits 局部取代;append_body 接在後面。
func (s *Server) handleDocUpdate(w http.ResponseWriter, r *http.Request, u store.User) {
	st := s.docsStore(w)
	if st == nil {
		return
	}
	var req docSaveReq
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, docBodyMax+4096)).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "bad_request", "內容格式不對或太大")
		return
	}
	if req.Body != nil && (len(req.Edits) > 0 || req.AppendBody != "") {
		writeError(w, http.StatusBadRequest, "bad_request", "body(全文覆寫)不能和 edits、append_body 一起用")
		return
	}
	if req.Body != nil && req.BaseVersion == "" {
		writeError(w, http.StatusBadRequest, "base_version_required", "全文覆寫(body)要帶 base_version(先用 docs 讀取取得 version),免得蓋掉別人的修改;只改一小段請用 edits")
		return
	}
	if req.Title != nil && strings.TrimSpace(*req.Title) == "" {
		writeError(w, http.StatusBadRequest, "title_required", "標題不能是空的")
		return
	}
	var mutate func(string) (string, error)
	base := req.BaseVersion
	if len(req.Edits) > 0 || req.AppendBody != "" {
		// 局部編輯:版本對不上時改在最新內文上重做,不算衝突
		mutate = func(cur string) (string, error) {
			next, err := docApplyEdits(cur, req.Edits)
			if err != nil {
				return "", err
			}
			return next + req.AppendBody, nil
		}
	}
	doc, err := st.CourseDocUpdate(r.Context(), r.PathValue("id"), req.Title, req.Body, req.Tags, base, mutate, docUserName(u))
	switch {
	case errors.Is(err, store.ErrNotFound):
		writeError(w, http.StatusNotFound, "not_found", "找不到這份文件")
	case errors.Is(err, store.ErrDocConflict):
		writeError(w, http.StatusConflict, "doc_conflict", "文件在你讀取之後被改過了,請重新讀取再改")
	case errors.Is(err, store.ErrDocInvalid):
		writeError(w, http.StatusBadRequest, "doc_invalid", err.Error())
	case err != nil && (strings.HasPrefix(err.Error(), "edits[")):
		writeError(w, http.StatusBadRequest, "edit_failed", err.Error())
	case err != nil:
		writeError(w, http.StatusInternalServerError, "internal", "儲存失敗")
	default:
		writeJSON(w, http.StatusOK, map[string]any{"id": doc.ID, "title": doc.Title, "version": doc.Version, "chars": doc.Chars})
	}
}
