package api

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"slices"
	"sync"
	"time"

	"github.com/tim72117/evoleap/internal/livetools"
	"github.com/tim72117/evoleap/internal/store"
)

// 遠端 MCP(/mcp)上的即時腳本工具。工具的定義與執行在 internal/livetools(stdio 版也用同一份);
// 這裡提供它需要的管道(liveRPC):把工具要打的 /api/live-script 等請求,在行程內直接交給同一批處理函式,
// 使用者由 /mcp 驗過的權杖決定(放進 context,見 auth.go 的 currentUser),處理函式照常檢查管理權限。
// 開關:Config.LiveTools;只有管理員看得到、呼叫得到。

// mcpUserKey 是 context 裡「已驗證的 MCP 使用者」的 key(只有 liveRPC 放得進去)。
type mcpUserKey struct{}

var liveToolList = livetools.Tools()

// liveToolsAllowed 回報這位使用者能不能用即時腳本工具。
func (s *Server) liveToolsAllowed(user store.User) bool {
	return s.cfg.LiveTools
}

// liveToolAdminOnly:讀寫站內腳本草稿的工具(整站課程內容)與設定場景組能見度只有管理員能用;其餘即時腳本工具所有登入會員都能用(只碰自己的專案庫)。
func liveToolAdminOnly(name string) bool {
	return name == "live_load_draft_script" || name == "live_save_draft_script" || name == "scenery_set_visibility"
}

// liveToolUsable 回報這位使用者能不能用這個即時腳本工具。
func (s *Server) liveToolUsable(user store.User, name string) bool {
	return s.liveToolsAllowed(user) && (!liveToolAdminOnly(name) || s.isAdmin(user))
}

func liveToolByName(name string) (livetools.Tool, bool) {
	i := slices.IndexFunc(liveToolList, func(t livetools.Tool) bool { return t.Name == name })
	if i < 0 {
		return livetools.Tool{}, false
	}
	return liveToolList[i], true
}

func (s *Server) liveToolRoutes() *http.ServeMux {
	s.liveToolMuxOnce.Do(func() {
		s.liveToolMux = http.NewServeMux()
		s.registerLiveToolRoutes(s.liveToolMux)
	})
	return s.liveToolMux
}

// liveRPC 是 livetools.Client 的行程內版本。
type liveRPC struct {
	s       *Server
	ctx     context.Context
	user    store.User
	timeout time.Duration
}

func (s *Server) newLiveRPC(ctx context.Context, user store.User) *liveRPC {
	return &liveRPC{s: s, ctx: ctx, user: user}
}

func (c *liveRPC) WithTimeout(d time.Duration) livetools.Client {
	cc := *c
	cc.timeout = d
	return &cc
}

func (c *liveRPC) Do(method, path string, body any, out any) error {
	var rdr io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return err
		}
		rdr = bytes.NewReader(b)
	}
	ctx := context.WithValue(c.ctx, mcpUserKey{}, c.user)
	if c.timeout > 0 {
		var cancel context.CancelFunc
		ctx, cancel = context.WithTimeout(ctx, c.timeout)
		defer cancel()
	}
	req, err := http.NewRequestWithContext(ctx, method, path, rdr)
	if err != nil {
		return err
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	rec := httptest.NewRecorder()
	c.s.liveToolRoutes().ServeHTTP(rec, req)
	data := rec.Body.Bytes()
	if rec.Code >= 300 {
		var e struct{ Error, Message string }
		_ = json.Unmarshal(data, &e)
		switch {
		case liveToolCodes[e.Error]:
			return liveRPCError{code: e.Error, msg: fmt.Sprintf("%s:%s(HTTP %d)", e.Error, e.Message, rec.Code)}
		case rec.Code == http.StatusUnauthorized:
			return fmt.Errorf("沒有登入或授權已過期,請重新授權")
		case rec.Code == http.StatusForbidden && e.Message != "":
			return fmt.Errorf("沒有權限:%s", e.Message)
		case e.Message != "":
			return fmt.Errorf("%s(HTTP %d)", e.Message, rec.Code)
		}
		return fmt.Errorf("HTTP %d", rec.Code)
	}
	if out == nil || len(data) == 0 {
		return nil
	}
	return json.Unmarshal(data, out)
}

// liveToolCodes 是要讓工具端認得的錯誤代碼(見 livetools 的處理建議)。
var liveToolCodes = map[string]bool{"page_not_open": true, "not_authorized": true, "project_not_displayed": true, "project_required": true, "project_not_found": true}

// liveRPCError 帶後端錯誤代碼(實作 ErrorCode),訊息文字也含代碼。
type liveRPCError struct{ code, msg string }

func (e liveRPCError) Error() string     { return e.msg }
func (e liveRPCError) ErrorCode() string { return e.code }

// callLiveTool 執行一個即時腳本工具,回 MCP 的 content。
func (s *Server) callLiveTool(ctx context.Context, user store.User, t livetools.Tool, args map[string]any) ([]map[string]any, error) {
	if args == nil {
		args = map[string]any{}
	}
	text, err := t.Run(s.newLiveRPC(ctx, user), args)
	if err != nil {
		return nil, err
	}
	return livetools.Content(t, text), nil
}

// 延遲載入(livetools/lazy.go):tools/list 平時只列入口工具;這位使用者在這次連線呼叫過 live_list_projects、
// live_create_project 或 live_load_draft_script 之後,才列其餘編輯工具,並由 SSE 串流推 list_changed(mcpstream.go)。
// 狀態綁在「權杖所屬的使用者」(和位置 location、串流同一把鑰匙),只放記憶體,不進資料庫;
// initialize(新連線)時清掉,所以每次新連線從精簡清單開始。使用者之間互不影響。
type liveExpansion struct {
	mu   sync.Mutex
	open map[string]bool
}

func (e *liveExpansion) expanded(userID string) bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.open[userID]
}

func (e *liveExpansion) expand(userID string) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.open == nil {
		e.open = map[string]bool{}
	}
	e.open[userID] = true
}

func (e *liveExpansion) reset(userID string) {
	e.mu.Lock()
	defer e.mu.Unlock()
	delete(e.open, userID)
}

// liveToolsFor 是這位使用者現在該列的即時腳本工具:沒展開只有入口。
func (s *Server) liveToolsFor(user store.User) []livetools.Tool {
	if !s.liveToolsAllowed(user) {
		return nil
	}
	list := liveToolList
	if !s.liveExp.expanded(user.ID) {
		list = livetools.Entry(liveToolList)
	}
	if s.isAdmin(user) {
		return list
	}
	out := make([]livetools.Tool, 0, len(list))
	for _, t := range list {
		if !liveToolAdminOnly(t.Name) {
			out = append(out, t)
		}
	}
	return out
}
