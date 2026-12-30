package api

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"

	"github.com/tim72117/evoleap/internal/scriptcheck"
	"github.com/tim72117/evoleap/internal/store"
)

// 腳本靜態檢查(internal/scriptcheck;僅管理員):
//
//	GET  /api/admin/script-check/rules  列出規則與標籤
//	POST /api/admin/script-check        檢查一份腳本;body:{script | path, draft?, tags?, skipTags?, rules?, severity?}
//
// 只讀腳本,不改任何資料。

func (s *Server) handleScriptCheckRules(w http.ResponseWriter, _ *http.Request, _ store.User) {
	type ruleInfo struct {
		ID       string               `json:"id"`
		Doc      string               `json:"doc"`
		Tags     []string             `json:"tags"`
		Severity scriptcheck.Severity `json:"severity"`
	}
	rules := []ruleInfo{}
	for _, r := range scriptcheck.Rules() {
		rules = append(rules, ruleInfo{r.ID, r.Doc, r.Tags, r.Severity})
	}
	writeJSON(w, http.StatusOK, map[string]any{"rules": rules, "tags": scriptcheck.Tags()})
}

func (s *Server) handleScriptCheck(w http.ResponseWriter, r *http.Request, _ store.User) {
	body, err := io.ReadAll(io.LimitReader(r.Body, maxScriptBytes+1<<16))
	if err != nil || len(body) > maxScriptBytes+1<<16 {
		writeError(w, http.StatusBadRequest, "bad_request", "讀不到內容或太大")
		return
	}
	var req struct {
		Script   json.RawMessage `json:"script"`
		Path     string          `json:"path"`
		Draft    bool            `json:"draft"`
		Tags     []string        `json:"tags"`
		SkipTags []string        `json:"skipTags"`
		Rules    []string        `json:"rules"`
		Severity string          `json:"severity"`
	}
	if json.Unmarshal(body, &req) != nil || (len(req.Script) == 0) == (req.Path == "") {
		writeError(w, http.StatusBadRequest, "bad_request", "要給 script(腳本內容)或 path(腳本路徑)其中一個")
		return
	}
	if req.Severity != "" && req.Severity != "warn" && req.Severity != "error" {
		writeError(w, http.StatusBadRequest, "bad_request", "severity 要是 error 或 warn")
		return
	}
	data := []byte(req.Script)
	if req.Path != "" {
		if s.cfg.Store == nil {
			writeError(w, http.StatusServiceUnavailable, "no_database", "課程資料還沒連上資料庫")
			return
		}
		if req.Draft {
			var content string
			if content, err = s.cfg.Store.ScriptDraftContent(r.Context(), req.Path); err != nil {
				writeDraftError(w, err)
				return
			}
			data = []byte(content)
		} else {
			f, ferr := s.cfg.Store.ScriptFileOf(r.Context(), req.Path)
			switch {
			case ferr == nil:
				data = []byte(f.Content)
			case errors.Is(ferr, store.ErrScriptFileNotFound):
				// 不屬於任何一課的未歸屬腳本(管理員才會走到這裡)
				content, uerr := s.cfg.Store.UnownedScriptOf(r.Context(), req.Path)
				if errors.Is(uerr, store.ErrScriptFileNotFound) {
					writeError(w, http.StatusNotFound, "not_found", "找不到這個腳本")
					return
				} else if uerr != nil {
					internalError(w, uerr)
					return
				}
				data = []byte(content)
			default:
				internalError(w, ferr)
				return
			}
		}
	}
	opts := scriptcheck.Options{Tags: req.Tags, SkipTags: req.SkipTags, RuleIDs: req.Rules, MinSeverity: scriptcheck.Severity(req.Severity)}
	if _, err := scriptcheck.Select(opts); err != nil {
		writeError(w, http.StatusBadRequest, "bad_request", err.Error())
		return
	}
	if s.cfg.Store != nil {
		opts.Sets = s.cfg.Store.SceneryResolver(r.Context(), s.sceneryViewer(r))
	}
	issues, err := scriptcheck.Run(data, opts)
	if err != nil {
		writeError(w, http.StatusBadRequest, "bad_script", err.Error())
		return
	}
	errs := 0
	for _, i := range issues {
		if i.Severity == scriptcheck.SeverityError {
			errs++
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"issues": issues, "errors": errs, "warns": len(issues) - errs, "ok": errs == 0})
}
