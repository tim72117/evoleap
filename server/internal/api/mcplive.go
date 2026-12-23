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
	return s.cfg.LiveTools && s.isAdmin(user)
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
		var e struct{ Message string }
		_ = json.Unmarshal(data, &e)
		switch {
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
