// Package gittools 是 Git 練習場的 MCP 工具定義。兩種 MCP 共用同一份,工具名稱、說明、參數與回給 AI 的文字才會一致:
//   - 遠端 MCP(伺服器的 /mcp,internal/api/mcp.go),一般會員用 OAuth 授權後使用
//   - evoleap mcp(stdio,cmd/evoleap/mcpgit.go),透過 HTTP API 操作
//
// 這裡只描述「工具對應到哪個操作」;規則與狀態在 internal/api/gitsandbox.go。
package gittools

import (
	"fmt"
	"strings"
)

// Instructions 是 initialize 回給 AI 的說明。
const Instructions = "Git 練習場:git_status、git_create_file、git_add、git_commit 等工具是「模擬」的 git,只改伺服器記憶體裡的練習場," +
	"不會動到使用者電腦上的任何檔案或真的 repository。使用者要在練習場操作時用這些工具,不要用終端機的 git 代替。" +
	"使用者要用同一個帳號登入網站、打開並切在 /practice/git,或課程 /courses/launch/0-3 開頭的 Git 互動區,才能用;" +
	"工具作用在使用者目前連著的那一個(課程練習場的狀態第一行會寫明);先 git_status 看現況。\n" +
	"瀏覽器練習場:使用者停在課程 /courses/software/2-5 時,改用 browser_console、browser_elements、browser_network、browser_styles、browser_eval、browser_fix、browser_reload " +
	"檢查網頁上的開發者工具(模擬的網頁,不會執行真的 JavaScript);先 browser_console 看錯誤。"

// Tool 是一個工具。
type Tool struct {
	Name        string         `json:"name"`
	Description string         `json:"description"`
	InputSchema map[string]any `json:"inputSchema"`
	// Op 是送給練習場的操作;空字串代表只讀目前狀態(git_status)
	Op string `json:"-"`
	// Params 是必填的字串參數,參數名就是練習場 API 的欄位
	Params []string `json:"-"`
	// Optional 是選填的字串參數(有寫才送)
	Optional []string `json:"-"`
	// Browser 是瀏覽器練習場(2.5)的工具:回給 AI 的文字就是 output(狀態已經寫在裡面)
	Browser bool `json:"-"`
}

// Body 檢查參數並組出練習場 API 的請求(op 加參數);Op 是空字串的工具回 nil。
func (t Tool) Body(args map[string]any) (map[string]string, error) {
	if t.Op == "" {
		return nil, nil
	}
	body := map[string]string{"op": t.Op}
	for _, p := range t.Params {
		v, ok := args[p].(string)
		if !ok || strings.TrimSpace(v) == "" {
			return nil, fmt.Errorf("要寫 %s", p)
		}
		body[p] = v
	}
	for _, p := range t.Optional {
		if v, ok := args[p].(string); ok && strings.TrimSpace(v) != "" {
			body[p] = v
		}
	}
	return body, nil
}

// Text 是回給 AI 的文字:output 是這次操作的結果,status 是像 git status 的狀態。
func (t Tool) Text(output, status string) string {
	if t.Browser {
		return output
	}
	switch t.Op {
	case "":
		return status
	case "log":
		return output
	}
	return output + "\n\n" + status
}

// DescriptionPrefix 是每個工具說明開頭的提醒。
const DescriptionPrefix = "(Git 練習場,模擬,不碰真的檔案)"

// BrowserDescriptionPrefix 是瀏覽器練習場工具說明開頭的提醒。
const BrowserDescriptionPrefix = "(2.5 瀏覽器練習場,模擬,不執行真的 JS、不碰真的檔案)"

// BrowserTools 是瀏覽器練習場(課程 2.5)的工具;重置用 Tools 裡的 git_reset_playground。
func BrowserTools() []Tool {
	tool := func(name, op, desc string, params ...string) Tool {
		props := map[string]any{}
		var required []string
		for i := 0; i+1 < len(params); i += 2 {
			props[params[i]] = map[string]any{"type": "string", "description": params[i+1]}
			required = append(required, params[i])
		}
		schema := map[string]any{"type": "object", "properties": props}
		if len(required) > 0 {
			schema["required"] = required
		}
		return Tool{Name: name, Description: BrowserDescriptionPrefix + desc, InputSchema: schema, Op: op, Params: required, Browser: true}
	}
	optional := func(t Tool, name, desc string) Tool {
		t.InputSchema["properties"].(map[string]any)[name] = map[string]any{"type": "string", "description": desc}
		t.Optional = append(t.Optional, name)
		return t
	}
	return []Tool{
		tool("browser_console", "console", "看網頁開發者工具 Console 目前的訊息(層級、文字、來源檔與行號);頁面會切到 Console 分頁。有錯誤先看這裡。"),
		tool("browser_elements", "elements", "看 Elements:網頁目前的 DOM 樹,和頁面上元素的 id、class;頁面會切到 Elements 分頁。"),
		tool("browser_network", "network", "看 Network 的請求表(名稱、狀態、類型、大小、時間);頁面會切到 Network 分頁。"),
		tool("browser_eval", "eval", "在 Console 打一行指令。只認得 document.querySelector('選擇器')(查不到回 null)與 .textContent 讀取,不會執行別的 JavaScript。", "expression", "一行指令,例如 document.querySelector('#cartBtn')"),
		optional(tool("browser_styles", "styles", "看某個元素套用的 CSS 規則(選擇器、來源檔:行、宣告、特異度);被蓋過的宣告會標出被誰蓋過。頁面會右鍵檢查那個元素。"),
			"selector", "元素,預設 .name(商品名稱 h2.name);也可以是 .title、.price、.buy"),
		optional(tool("browser_fix", "fix", "模擬修改程式碼:target=js(預設)把 app.js 第 14 行選擇器裡錯的 id 改對,修完要用 browser_reload 才看得到效果;target=css 把 style.css 第 12 行的 .name 改成 .card .name。"),
			"target", "js(預設,app.js 的錯誤)或 css(style.css 商品名稱的樣式被蓋過)"),
		tool("browser_reload", "reload", "重新整理網頁:Console 重來,修好之後錯誤就不會再出現。回傳重新整理後的 Console。"),
	}
}

// ResetTool 是重置用的工具(兩種練習場共用)。
func ResetTool() Tool {
	for _, t := range Tools() {
		if t.Op == "reset" {
			return t
		}
	}
	panic("gittools: no reset tool")
}

// Tools 是全部的 Git 工具。
func Tools() []Tool {
	// tool 做一個工具;params 是「參數名、說明」成對,全部必填
	tool := func(name, op, desc string, params ...string) Tool {
		props := map[string]any{}
		var required []string
		for i := 0; i+1 < len(params); i += 2 {
			props[params[i]] = map[string]any{"type": "string", "description": params[i+1]}
			required = append(required, params[i])
		}
		schema := map[string]any{"type": "object", "properties": props}
		if len(required) > 0 {
			schema["required"] = required
		}
		return Tool{Name: name, Description: DescriptionPrefix + desc, InputSchema: schema, Op: op, Params: required}
	}
	path := "檔名(相對路徑),例如 index.html、src/app.js"
	return []Tool{
		tool("git_status", "", "看目前的狀態:分支、暫存區、工作區、被忽略的檔案、有哪些檔案。操作前先看。"),
		tool("git_log", "log", "看目前分支的 commit 紀錄(新的在前)。"),
		tool("git_create_file", "create", "在練習場建立一個檔案(只有檔名,沒有內容)。", "path", path),
		tool("git_edit_file", "edit", "模擬修改一個已經存在的檔案。", "path", path),
		tool("git_delete_file", "delete", "刪掉一個已經 commit 過的檔案。", "path", path),
		tool("git_add", "add", "git add:把變更放進暫存區。", "path", "檔名;寫 . 代表工作區全部"),
		tool("git_unstage", "unstage", "git restore --staged:從暫存區拿回工作區。", "path", path),
		tool("git_restore", "restore", "git restore:丟掉工作區裡這個檔案的修改(新檔不行)。", "path", path),
		tool("git_commit", "commit", "git commit:把暫存區存成一個 commit。", "message", "commit 訊息(一行)"),
		tool("git_ignore_add", "ignore", "在 .gitignore 加一條規則。", "path", "規則:完整檔名(.env)、資料夾(node_modules/)或 *.副檔名(*.log)"),
		tool("git_ignore_remove", "unignore", "從 .gitignore 移除一條規則;只被它擋住的檔案會回到工作區。", "path", "要移除的規則,和 .gitignore 裡的寫法相同,例如 *.log"),
		tool("git_branch", "branch", "開新分支並切過去(等於 git switch -c)。", "branch", "新分支名稱,例如 feature/contact"),
		tool("git_switch", "switch", "切換到已經有的分支(工作區和暫存區要是乾淨的)。", "branch", "分支名稱"),
		tool("git_merge", "merge", "把指定的分支合併進目前分支。", "branch", "要合併進來的分支名稱"),
		tool("git_reset_playground", "reset", "把目前這個練習場重置成它一開始的樣子。目前的練習紀錄會清掉。"),
	}
}
