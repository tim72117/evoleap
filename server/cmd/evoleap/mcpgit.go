package main

import (
	"github.com/tim72117/evoleap/internal/gittools"
	"github.com/tim72117/evoleap/internal/livetools"
)

// Git 練習場的 MCP 工具(stdio 版):模擬 git,改的是伺服器記憶體裡的練習場(server/internal/api/gitsandbox.go),
// 網站的 /practice/git 同時演出。不碰這台電腦的任何檔案,也不執行 git。
// 工具定義與遠端 MCP(伺服器的 /mcp)共用,見 internal/gittools。

const gitInstructions = gittools.Instructions

type gitReply struct {
	Output string `json:"output"`
	Status string `json:"status"`
}

func gitTools() []livetools.Tool {
	var out []livetools.Tool
	for _, t := range append(gittools.Tools(), gittools.BrowserTools()...) {
		out = append(out, livetools.Tool{
			Name:        t.Name,
			Description: t.Description,
			InputSchema: t.InputSchema,
			Run: func(c livetools.Client, args map[string]any) (string, error) {
				body, err := t.Body(args)
				if err != nil {
					return "", err
				}
				var r gitReply
				if body == nil {
					err = c.Do("GET", "/api/git-sandbox", nil, &r)
				} else {
					err = c.Do("POST", "/api/git-sandbox/ops", body, &r)
				}
				if err != nil {
					return "", err
				}
				return t.Text(r.Output, r.Status), nil
			},
		})
	}
	return out
}
