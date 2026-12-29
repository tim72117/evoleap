package api

import (
	"crypto/rand"
	"encoding/hex"
	"strings"
	"sync"
	"time"
	"unicode"
)

// 是哪個 AI 軟體連進來:initialize 的 clientInfo,加上 OAuth 註冊時的 client_name。
// 兩者都是軟體自己填的、可以造假:只拿來顯示(practice_current_lesson、練習場狀態列),絕不用於權限判斷。
//
// /mcp 沒有狀態,所以 initialize 時發一個 Mcp-Session-Id,之後的請求帶它回來就對得上 clientInfo(只放記憶體,
// 以帳號加 session id 為鍵)。共用同一個授權的兩個軟體各自 initialize,分得開;自報的名稱版本完全相同時分不出。
// 不認得的 session id(伺服器重啟、被擠掉)照常服務,只是剩下 client_name 可以顯示。

const (
	mcpSessionsPerUser = 20
	mcpSessionsMax     = 2000
	mcpNameMax         = 40
	mcpVersionMax      = 20
)

type mcpClientInfo struct{ name, title, version string }

type mcpSessionKey struct{ user, session string }

type mcpSession struct {
	info mcpClientInfo
	used time.Time
}

type mcpClients struct {
	mu       sync.Mutex
	sessions map[mcpSessionKey]*mcpSession
}

func newMCPClients() *mcpClients { return &mcpClients{sessions: map[mcpSessionKey]*mcpSession{}} }

// cleanLabel 清掉用戶端自填文字裡的控制、格式(雙向覆寫等)與換行字元,並限制長度。
func cleanLabel(s string, max int) string {
	s = strings.TrimSpace(strings.Map(func(r rune) rune {
		if !unicode.IsPrint(r) {
			return -1
		}
		return r
	}, s))
	if r := []rune(s); len(r) > max {
		s = strings.TrimSpace(string(r[:max]))
	}
	return s
}

// start 記下一次 initialize,回傳新的 session id。
func (c *mcpClients) start(userID, name, title, version string) string {
	b := make([]byte, 16)
	rand.Read(b)
	id := hex.EncodeToString(b)
	c.mu.Lock()
	defer c.mu.Unlock()
	var oldest, mine mcpSessionKey
	count := 0
	for k, s := range c.sessions {
		if oldest.user == "" || s.used.Before(c.sessions[oldest].used) {
			oldest = k
		}
		if k.user == userID {
			count++
			if mine.user == "" || s.used.Before(c.sessions[mine].used) {
				mine = k
			}
		}
	}
	if count >= mcpSessionsPerUser {
		delete(c.sessions, mine)
	} else if len(c.sessions) >= mcpSessionsMax {
		delete(c.sessions, oldest)
	}
	c.sessions[mcpSessionKey{userID, id}] = &mcpSession{
		info: mcpClientInfo{cleanLabel(name, mcpNameMax), cleanLabel(title, mcpNameMax), cleanLabel(version, mcpVersionMax)},
		used: time.Now(),
	}
	return id
}

func (c *mcpClients) info(userID, session string) mcpClientInfo {
	c.mu.Lock()
	defer c.mu.Unlock()
	s := c.sessions[mcpSessionKey{userID, session}]
	if s == nil {
		return mcpClientInfo{}
	}
	s.used = time.Now()
	return s.info
}

// mcpCaller 是這次呼叫的軟體:clientInfo 與 OAuth 的 client_name,沒有的欄位是空字串。
type mcpCaller struct {
	mcpClientInfo
	registered string
}

// label 是狀態列上的名稱;都沒有回空字串。
func (c mcpCaller) label() string {
	for _, s := range []string{c.title, c.name, c.registered} {
		if s != "" {
			return s
		}
	}
	return ""
}

// describe 是 practice_current_lesson 裡的那一行。
func (c mcpCaller) describe() string {
	var parts []string
	if name := c.title + c.name; name != "" {
		if c.title != "" {
			name = c.title
		}
		if c.title != "" && c.name != "" && c.name != c.title {
			name += "(" + c.name + ")"
		}
		if c.version != "" {
			name += " 版本 " + c.version
		}
		parts = append(parts, "連線時自報「"+name+"」")
	}
	if c.registered != "" {
		parts = append(parts, "授權時登記「"+c.registered+"」")
	}
	if len(parts) == 0 {
		return "連進來的 AI 軟體:不知道(沒有回報名稱)"
	}
	return "連進來的 AI 軟體:" + strings.Join(parts, ",") + "(軟體自己填的名稱,只供顯示)"
}
