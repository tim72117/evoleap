package main

import (
	"bufio"
	"encoding/json"
	"io"
	"os"

	"github.com/tim72117/evoleap/internal/livetools"
)

// evoleap mcp:把 CLI 變成 MCP server(stdio,一行一則 JSON-RPC 2.0),讓 Claude Code 等 AI 工具操作「即時腳本」
// 和「Git 練習場」(mcpgit.go;一般會員改用伺服器的遠端 MCP /mcp,見 internal/api/mcp.go)。即時腳本:
// 改後端的臨時腳本(/api/live-script,見 server/internal/api/livescript.go),研發基地的 /studio/live-script 同時照著演。
// 登入沿用 evoleap login 存的 token(依 -api 的主機分開),所以要先以管理員登入。
//
// 加進 Claude Code(本機開發):
//
//	claude mcp add evoleap -- evoleap -api http://localhost:8190 mcp
//
// stdout 只能放 JSON-RPC 的訊息,其他訊息一律寫 stderr。

const mcpProtocolVersion = "2025-06-18"

type rpcRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params,omitempty"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type rpcResponse struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Result  any             `json:"result,omitempty"`
	Error   *rpcError       `json:"error,omitempty"`
}

// runMCP 讀 stdin 的 JSON-RPC,一則一則回應到 stdout,直到 stdin 結束。
func runMCP(c *client, in io.Reader, out io.Writer) error {
	tools := append(livetools.Tools(), gitTools()...)
	byName := map[string]livetools.Tool{}
	for _, t := range tools {
		byName[t.Name] = t
	}
	enc := json.NewEncoder(out)
	sc := bufio.NewScanner(in)
	sc.Buffer(make([]byte, 1<<20), 8<<20)
	for sc.Scan() {
		line := sc.Bytes()
		if len(line) == 0 {
			continue
		}
		var req rpcRequest
		if err := json.Unmarshal(line, &req); err != nil {
			_ = enc.Encode(rpcResponse{JSONRPC: "2.0", ID: json.RawMessage("null"), Error: &rpcError{Code: -32700, Message: "parse error"}})
			continue
		}
		if len(req.ID) == 0 { // 通知(例如 notifications/initialized)不用回應
			continue
		}
		res := rpcResponse{JSONRPC: "2.0", ID: req.ID}
		switch req.Method {
		case "initialize":
			var p struct {
				ProtocolVersion string `json:"protocolVersion"`
			}
			_ = json.Unmarshal(req.Params, &p)
			pv := p.ProtocolVersion
			if pv == "" {
				pv = mcpProtocolVersion
			}
			res.Result = map[string]any{
				"protocolVersion": pv,
				"capabilities":    map[string]any{"tools": map[string]any{}},
				"serverInfo":      map[string]any{"name": "evoleap", "version": version},
				"instructions":    gitInstructions + "\n\n" + livetools.Instructions,
			}
		case "ping":
			res.Result = map[string]any{}
		case "tools/list":
			res.Result = map[string]any{"tools": tools}
		case "tools/call":
			var p struct {
				Name      string         `json:"name"`
				Arguments map[string]any `json:"arguments"`
			}
			if err := json.Unmarshal(req.Params, &p); err != nil {
				res.Error = &rpcError{Code: -32602, Message: "invalid params"}
				break
			}
			t, ok := byName[p.Name]
			if !ok {
				res.Error = &rpcError{Code: -32602, Message: "沒有這個工具:" + p.Name}
				break
			}
			if p.Arguments == nil {
				p.Arguments = map[string]any{}
			}
			text, err := t.Run(c, p.Arguments)
			if err != nil {
				// 工具執行失敗回 isError,讓 AI 看到訊息自己修正(不是協定錯誤)
				res.Result = map[string]any{"content": []map[string]any{{"type": "text", "text": err.Error()}}, "isError": true}
				break
			}
			content := livetools.Content(t, text)
			res.Result = map[string]any{"content": content}
		default:
			res.Error = &rpcError{Code: -32601, Message: "method not found: " + req.Method}
		}
		if err := enc.Encode(res); err != nil {
			return err
		}
	}
	return sc.Err()
}

func cmdMCP(api string) {
	if err := runMCP(newClient(api), os.Stdin, os.Stdout); err != nil {
		fatal("mcp:%v", err)
	}
}
