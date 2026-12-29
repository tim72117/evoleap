package api

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"slices"
	"strings"

	"github.com/tim72117/evoleap/internal/gittools"
	"github.com/tim72117/evoleap/internal/livetools"
	"github.com/tim72117/evoleap/internal/store"
)

// 遠端 MCP:Streamable HTTP 端點 /mcp。工具清單依使用者目前在哪一課而定(mcplocation.go):practice_current_lesson 永遠在,
// Git 練習場的工具(定義與 stdio 版共用 internal/gittools)只在 Git 互動區才列。
// 每個請求都要帶 OAuth access token(oauth.go);使用者由權杖決定,工具只碰他自己的練習場。
// 只認 OAuth access token:evoleap login 的 CLI 權杖不能打 /mcp(401 invalid_token)。
// initialize 發 Mcp-Session-Id,只用來對應軟體名稱(mcpclient.go),不認得的 id 照常服務;每個 POST 回一個 JSON。GET 開 SSE,只用來送工具清單改變的通知(mcpstream.go)。

const (
	mcpMaxBody = 640 << 10 // 即時腳本整份送出可到 512KB(再加 JSON 包裝)
	// 每分鐘:每個來源 IP(含還沒驗權杖的)、每位使用者
	mcpIPLimit   = 240
	mcpUserLimit = 120
)

// mcpVersions 是支援的協定版本,新的在前。
var mcpVersions = []string{"2025-11-25", "2025-06-18", "2025-03-26"}

type mcpRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params"`
}

func mcpReply(w http.ResponseWriter, status int, id json.RawMessage, result any, code int, message string) {
	body := map[string]any{"jsonrpc": "2.0", "id": id}
	if message != "" {
		body["error"] = map[string]any{"code": code, "message": message}
	} else {
		body["result"] = result
	}
	writeJSON(w, status, body)
}

func (s *Server) handleMCP(w http.ResponseWriter, r *http.Request, base string) {
	// 瀏覽器發的請求一定帶 Origin:只收同源(擋別的網頁、DNS rebinding);一般用戶端不帶
	if o := r.Header.Get("Origin"); o != "" && o != base {
		writeError(w, http.StatusForbidden, "bad_origin", "Origin not allowed")
		return
	}
	challenge := func(extra string) {
		w.Header().Set("WWW-Authenticate", fmt.Sprintf(`Bearer resource_metadata="%s/.well-known/oauth-protected-resource/mcp", scope="%s"%s`, base, oauthScope, extra))
		writeError(w, http.StatusUnauthorized, "unauthorized", "需要授權")
	}
	token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	if token = strings.TrimSpace(token); !ok || token == "" {
		challenge("")
		return
	}
	user, err := s.mcpAuth(r.Context(), token, base)
	if errors.Is(err, store.ErrNotFound) {
		challenge(`, error="invalid_token"`)
		return
	}
	if err != nil {
		internalError(w, err)
		return
	}
	stream := r.Method == http.MethodGet && strings.Contains(r.Header.Get("Accept"), "text/event-stream")
	if r.Method != http.MethodPost && !stream {
		w.Header().Set("Allow", "GET, POST")
		writeError(w, http.StatusMethodNotAllowed, "method_not_allowed", "只支援 POST,或 GET 開 SSE")
		return
	}
	if !s.mcpUser.allow(user.ID) {
		writeRateLimited(w)
		return
	}
	if v := r.Header.Get("Mcp-Protocol-Version"); v != "" && !slices.Contains(mcpVersions, v) {
		writeError(w, http.StatusBadRequest, "bad_protocol_version", "不支援的 MCP-Protocol-Version")
		return
	}
	if stream {
		s.serveMCPStream(w, r, user, func(ctx context.Context) bool {
			u, err := s.mcpAuth(ctx, token, base)
			return err == nil && u.ID == user.ID
		})
		return
	}
	if !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
		writeError(w, http.StatusUnsupportedMediaType, "json_required", "請以 JSON 送出")
		return
	}
	raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, mcpMaxBody))
	if err != nil {
		writeError(w, http.StatusRequestEntityTooLarge, "too_large", "請求太大")
		return
	}
	var req mcpRequest
	if raw = bytes.TrimSpace(raw); len(raw) == 0 || raw[0] != '{' || json.Unmarshal(raw, &req) != nil || req.JSONRPC != "2.0" {
		mcpReply(w, http.StatusBadRequest, json.RawMessage("null"), nil, -32700, "parse error")
		return
	}
	// 通知與用戶端的回應不用回內容
	if len(req.ID) == 0 || req.Method == "" {
		w.WriteHeader(http.StatusAccepted)
		return
	}
	reply := func(result any) { mcpReply(w, http.StatusOK, req.ID, result, 0, "") }
	fail := func(code int, message string) { mcpReply(w, http.StatusOK, req.ID, nil, code, message) }
	switch req.Method {
	case "initialize":
		var p struct {
			ProtocolVersion string `json:"protocolVersion"`
			ClientInfo      struct {
				Name    string `json:"name"`
				Title   string `json:"title"`
				Version string `json:"version"`
			} `json:"clientInfo"`
		}
		_ = json.Unmarshal(req.Params, &p)
		s.liveExp.reset(user.ID)
		w.Header().Set("Mcp-Session-Id", s.mcpClients.start(user.ID, p.ClientInfo.Name, p.ClientInfo.Title, p.ClientInfo.Version))
		version := mcpVersions[0]
		if slices.Contains(mcpVersions, p.ProtocolVersion) {
			version = p.ProtocolVersion
		}
		instructions := "工具清單依使用者目前在 evoleap 網站的哪一課而定:先呼叫 practice_current_lesson 看位置和可用的工具。\n" +
			gittools.Instructions + "\n使用者的練習頁:" + base + gitScenes[""].page + "\n課程「從做好到上線」0.3 開頭的互動區:" + base + gitScenes[gitCourseScene].page +
			"\n課程「軟體課」2.5 的瀏覽器練習場:" + base + gitScenes[browserScene].page
		if s.liveToolsAllowed(user) {
			instructions += "\n\n" + livetools.LazyNotice + "\n" + livetools.Instructions
		}
		reply(map[string]any{
			"protocolVersion": version,
			"capabilities":    map[string]any{"tools": map[string]any{"listChanged": true}},
			"serverInfo":      map[string]any{"name": "evoleap", "title": "evoleap", "version": "1"},
			"instructions":    instructions,
		})
	case "ping":
		reply(map[string]any{})
	case "tools/list":
		tools := []any{}
		for _, t := range toolsAt(s.git.location(user.ID)) {
			tools = append(tools, t)
		}
		for _, t := range s.liveToolsFor(user) {
			tools = append(tools, t)
		}
		reply(map[string]any{"tools": tools})
	case "tools/call":
		var p struct {
			Name      string         `json:"name"`
			Arguments map[string]any `json:"arguments"`
		}
		if err := json.Unmarshal(req.Params, &p); err != nil {
			fail(-32602, "invalid params")
			return
		}
		if lt, ok := liveToolByName(p.Name); ok && s.liveToolUsable(user, lt.Name) {
			// 展開組工具即使清單還沒列也照常放行(用戶端可能快取著舊清單),並順便展開
			if livetools.Expands(lt.Name) || !livetools.IsEntry(lt.Name) {
				s.liveExp.expand(user.ID)
			}
			content, err := s.callLiveTool(r.Context(), user, lt, p.Arguments)
			if err != nil {
				// 工具執行失敗回 isError,讓 AI 看到訊息自己修正(不是協定錯誤)
				reply(map[string]any{"content": []map[string]any{{"type": "text", "text": err.Error()}}, "isError": true})
				return
			}
			reply(map[string]any{"content": content})
			return
		}
		registered, err := s.cfg.Store.OAuthClientName(r.Context(), token)
		if err != nil {
			internalError(w, err)
			return
		}
		if registered = cleanLabel(registered, mcpNameMax); registered == cleanClientName("") {
			registered = ""
		}
		caller := mcpCaller{s.mcpClients.info(user.ID, r.Header.Get("Mcp-Session-Id")), registered}
		var text string
		tools := append(gittools.Tools(), gittools.BrowserTools()...)
		i := slices.IndexFunc(tools, func(t gittools.Tool) bool { return t.Name == p.Name })
		switch {
		case p.Name == currentLessonTool:
			text, err = s.currentLesson(r.Context(), user, base, caller)
		case i < 0:
			fail(-32602, "沒有這個工具:"+p.Name)
			return
		default:
			text, err = s.callGitTool(r.Context(), user, tools[i], p.Arguments, base, caller)
		}
		result := map[string]any{"content": []map[string]any{{"type": "text", "text": text}}}
		if err != nil {
			// 工具執行失敗回 isError,讓 AI 看到訊息自己修正(不是協定錯誤)
			result = map[string]any{"content": []map[string]any{{"type": "text", "text": err.Error()}}, "isError": true}
		}
		reply(result)
	default:
		fail(-32601, "method not found: "+req.Method)
	}
}

// callGitTool 在 user 目前所在的 Git 互動區執行工具;不在互動區時說明原因和怎麼進去。
func (s *Server) callGitTool(ctx context.Context, user store.User, t gittools.Tool, args map[string]any, base string, caller mcpCaller) (string, error) {
	loc := s.git.location(user.ID)
	if !loc.interactive {
		where, err := s.describePlace(ctx, user, loc, base)
		if err != nil {
			return "", err
		}
		return "", fmt.Errorf("%s 現在不能用 %s:使用者沒有停在 Git 互動區。\n%s\n%s\n停好之後用 %s 確認,再試一次。",
			user.Email, t.Name, where, howToEnter(base), currentLessonTool)
	}
	if !slices.ContainsFunc(sceneTools(loc.scene), func(x gittools.Tool) bool { return x.Name == t.Name }) {
		return "", fmt.Errorf("%s 現在不能用 %s:使用者停在「%s」(%s),這個工具是另一種練習場的。先用 %s 看這裡可以用哪些工具。",
			user.Email, t.Name, gitScenes[loc.scene].labelOr("Git 練習場"), gitScenes[loc.scene].page, currentLessonTool)
	}
	s.git.operate(user.ID, loc.scene, caller.label()) // 網頁顯示「由某某操作中」
	body, err := t.Body(args)
	if err != nil {
		return "", err
	}
	if body == nil {
		snap := s.git.get(user.ID, loc.scene)
		return t.Text(snap.Output, snap.Status), nil
	}
	snap, err := s.git.do(user.ID, loc.scene, gitOp{Op: body["op"], Path: body["path"], Message: body["message"], Branch: body["branch"], Expression: body["expression"], Selector: body["selector"], Target: body["target"]}, false)
	if err != nil {
		return "", err
	}
	return t.Text(snap.Output, snap.Status), nil
}

// mcpAuth 由權杖找出使用者:/mcp 只認 OAuth access token(發給 base+"/mcp" 這個 resource 的)。
// evoleap login 的 CLI 權杖(evc_…)不收:它沒有同意畫面、用戶端資料、資源綁定與個別撤銷,卻等同整個帳號;
// 它只用在 /api 的 REST 路徑(evoleap mcp 的 stdio 版走那裡),格式對不上 OAuth 權杖,查不到就回 ErrNotFound(401 invalid_token)。
func (s *Server) mcpAuth(ctx context.Context, token, base string) (store.User, error) {
	return s.cfg.Store.UserByOAuthAccess(ctx, token, base+"/mcp")
}
