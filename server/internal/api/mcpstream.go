package api

import (
	"context"
	"fmt"
	"net/http"
	"time"

	"github.com/tim72117/evoleap/internal/store"
)

// GET /mcp 的 SSE(Streamable HTTP):唯一會送的是 notifications/tools/list_changed(工具清單隨使用者位置改變,mcplocation.go)。
// 認證、Origin、限流和 POST 相同(都在 handleMCP);只看權杖所屬帳號的位置;權杖過期或授權撤銷就關掉。

const mcpMaxStreams = 4 // 一個帳號同時開著的串流

// 變數是為了讓測試跑快一點
var (
	mcpStreamPoll    = time.Second      // 多久看一次工具清單有沒有變
	mcpStreamPing    = 15 * time.Second // 沒有事情時的心跳
	mcpStreamRecheck = 30 * time.Second // 多久重新驗一次權杖
)

func (g *gitSandboxes) openStream(userID string) (close func(), ok bool) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if g.streams[userID] >= mcpMaxStreams {
		return nil, false
	}
	g.streams[userID]++
	return func() {
		g.mu.Lock()
		defer g.mu.Unlock()
		if g.streams[userID]--; g.streams[userID] <= 0 {
			delete(g.streams, userID)
		}
	}, true
}

func (s *Server) serveMCPStream(w http.ResponseWriter, r *http.Request, user store.User, valid func(context.Context) bool) {
	flusher, ok := w.(http.Flusher)
	if !ok {
		writeError(w, http.StatusInternalServerError, "internal", "不支援即時推播")
		return
	}
	done, ok := s.git.openStream(user.ID)
	if !ok {
		writeError(w, http.StatusTooManyRequests, "too_many_streams", "同時開著的連線太多")
		return
	}
	defer done()
	w.Header().Set("Content-Type", "text/event-stream; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Accel-Buffering", "no")
	w.WriteHeader(http.StatusOK)
	send := func(text string) bool {
		if _, err := fmt.Fprint(w, text); err != nil {
			return false
		}
		flusher.Flush()
		return true
	}
	const changed = "event: message\ndata: {\"jsonrpc\":\"2.0\",\"method\":\"notifications/tools/list_changed\"}\n\n"
	listed := func() int { return len(toolsAt(s.git.location(user.ID))) + len(s.liveToolsFor(user)) }
	last := listed()
	// 開著串流之前清單可能已經變了:一連上先請用戶端重抓一次
	if !send(changed) {
		return
	}
	poll := time.NewTicker(mcpStreamPoll)
	defer poll.Stop()
	pinged, checked := time.Now(), time.Now()
	for {
		select {
		case <-r.Context().Done():
			return
		case now := <-poll.C:
			if now.Sub(checked) >= mcpStreamRecheck {
				if !valid(r.Context()) {
					return
				}
				checked = now
			}
			if n := listed(); n != last {
				if !valid(r.Context()) || !send(changed) {
					return
				}
				last, pinged, checked = n, now, now
			} else if now.Sub(pinged) >= mcpStreamPing {
				if !send(": ping\n\n") {
					return
				}
				pinged = now
			}
		}
	}
}
