package livetools

import (
	"fmt"
	"net/url"
	"strconv"
	"strings"
)

// 課程編制文件的工具(後端見 internal/api/coursedocs.go):教案、任務單、課程企劃等 Markdown 文件,只有管理員能讀寫。
// 名稱與參數仿 omixor 的 docs / doc_save,不需要 project。
func docTools() []Tool {
	obj := func(props map[string]any, required ...string) map[string]any {
		s := map[string]any{"type": "object", "properties": props}
		if len(required) > 0 {
			s["required"] = required
		}
		return s
	}
	str := func(d string) map[string]any { return map[string]any{"type": "string", "description": d} }
	num := func(d string) map[string]any { return map[string]any{"type": "integer", "description": d} }
	return []Tool{
		{
			Name: "docs",
			Description: "課程編制文件。帶 id(例如 DOC-3)讀一份;不帶就列出文件(最多 50 筆,可用 query 搜標題、內文、標籤)。" +
				"讀長文件請分段:先 outline=true 看大綱(每段的 id、標題、行範圍、字數),再用 part 讀一段、from/to 讀行範圍、grep 找關鍵字;超過 6000 字的文件只帶 id 會只回大綱與開頭(full=true 才回全文)。" +
				"回傳的 version 可以帶回 doc_save 的 base_version。",
			InputSchema: obj(map[string]any{
				"id":      str("文件編號,例如 DOC-3"),
				"query":   str("列出時:標題、內文或標籤含這段文字"),
				"outline": map[string]any{"type": "boolean", "description": "帶 id 時只回大綱與版本"},
				"part":    str("帶 id 時只讀這一段:大綱的 id(如 s2)或標題"),
				"from":    num("帶 id 時從這一行讀起(從 1 算)"),
				"to":      num("帶 id 時讀到這一行(含)"),
				"grep":    str("帶 id 時只回含這段文字的行(附行號與前後文)"),
				"context": num("grep 前後各幾行,預設 2"),
				"full":    map[string]any{"type": "boolean", "description": "帶 id 時一律回全文(長文件也是)"},
			}),
			Run: func(c Client, args map[string]any) (string, error) {
				q := url.Values{}
				path := "/api/admin/docs"
				if id, _ := args["id"].(string); strings.TrimSpace(id) != "" {
					path += "/" + url.PathEscape(strings.TrimSpace(id))
					for _, k := range []string{"part", "grep"} {
						if v, _ := args[k].(string); v != "" {
							q.Set(k, v)
						}
					}
					for _, k := range []string{"from", "to", "context"} {
						if v, err := intArg(args, k); err == nil {
							q.Set(k, strconv.Itoa(v))
						}
					}
					for _, k := range []string{"outline", "full"} {
						if b, _ := args[k].(bool); b {
							q.Set(k, "1")
						}
					}
				} else if v, _ := args["query"].(string); v != "" {
					q.Set("query", v)
				}
				if len(q) > 0 {
					path += "?" + q.Encode()
				}
				return liveCall(c, "GET", path, nil)
			},
		},
		{
			Name: "doc_save",
			Description: "建立(不帶 id,要有 title)或修改(帶 id)課程編制文件。內容是 Markdown。" +
				"改長文件優先用局部編輯:edits(字串取代,old 必須在全文剛好出現一次,或設 all)或 append_body(接在後面),不用重送全文;回應只有 id、標題、新版本。" +
				"body 是全文覆寫,必須帶 base_version(用 docs 讀到的 version),沒帶回 400,版本對不上回 doc_conflict 且不寫入;局部編輯(edits、append_body)版本對不上時會在最新內文上重做。新增只能用 body。內文上限 512 KB,標題最多 300 字。每次成功都回新的 version。",
			InputSchema: obj(map[string]any{
				"id":           str("要修改的文件編號;不帶就是新增"),
				"title":        str("標題(新增時必填)"),
				"body":         str("全文(Markdown),覆寫整份"),
				"tags":         map[string]any{"type": "array", "items": map[string]any{"type": "string"}, "description": "標籤(整組取代)"},
				"base_version": str("你讀到的版本;全文覆寫時用來避免蓋掉別人的修改"),
				"append_body":  str("接在內文後面的文字"),
				"edits": map[string]any{"type": "array", "description": "局部編輯:依序做字串取代,任何一筆失敗就整批不動",
					"items": obj(map[string]any{
						"old": str("要取代的原文(帶足前後文使它唯一)"),
						"new": str("新文字"),
						"all": map[string]any{"type": "boolean", "description": "取代所有出現處"},
					}, "old", "new")},
			}),
			Run: func(c Client, args map[string]any) (string, error) {
				body := map[string]any{}
				for _, k := range []string{"title", "body", "tags", "base_version", "append_body", "edits"} {
					if v, ok := args[k]; ok {
						body[k] = v
					}
				}
				id, _ := args["id"].(string)
				if strings.TrimSpace(id) == "" {
					if t, _ := args["title"].(string); strings.TrimSpace(t) == "" {
						return "", fmt.Errorf("新增文件要有 title;要修改請帶 id")
					}
					return liveCall(c, "POST", "/api/admin/docs", body)
				}
				return liveCall(c, "PATCH", "/api/admin/docs/"+url.PathEscape(strings.TrimSpace(id)), body)
			},
		},
	}
}
