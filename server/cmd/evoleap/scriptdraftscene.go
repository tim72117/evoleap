package main

import (
	"flag"
	"io"
	"net/url"
	"os"
)

// 課程腳本草稿的單一場景讀寫:evoleap script scene list|get|set|add。
// 對應 /api/admin/script-draft-scenes(草稿以 query 的 path 或 id 指定),只動草稿。

func sceneQuery(id, path, checkpoint string) url.Values {
	if (id == "") == (path == "") {
		fatal("要給 -path(草稿路徑)或 -id(script id)其中一個")
	}
	q := url.Values{}
	if path != "" {
		q.Set("path", path)
	} else {
		q.Set("id", id)
	}
	if checkpoint != "" {
		q.Set("checkpoint", checkpoint)
	}
	return q
}

// readSceneBody 讀 -file 指定的 JSON 檔;沒給 -file 或給 "-" 就讀 stdin。
func readSceneBody(file string) []byte {
	var b []byte
	var err error
	if file == "" || file == "-" {
		b, err = io.ReadAll(os.Stdin)
	} else {
		b, err = os.ReadFile(file)
	}
	mustDo(err)
	if len(b) == 0 {
		fatal("沒有 JSON 內容(用 -file 檔案,或從 stdin 傳入)")
	}
	return b
}

func cmdScriptScene(c *client, args []string) {
	if len(args) == 0 {
		fatal("用法:evoleap script scene list|get|set|add -path 路徑 …(見 evoleap 說明)")
	}
	sub, rest := args[0], args[1:]
	fs := flag.NewFlagSet("script scene "+sub, flag.ExitOnError)
	path := fs.String("path", "", "草稿路徑,例如 launch/1.1-ai.json")
	id := fs.String("id", "", "草稿的 script id(和 -path 擇一)")
	checkpoint := fs.String("checkpoint", "", "互動點 id 或步驟編號(舊格式場景 id 重複時才需要)")
	scene := fs.String("scene", "", "場景 id(get、set 必填)")
	file := fs.String("file", "", "set/add 的 JSON 檔;沒給或 - 就讀 stdin")
	switch sub {
	case "list":
		parse(fs, rest)
		var out any
		mustDo(c.do("GET", "/api/admin/script-draft-scenes?"+sceneQuery(*id, *path, "").Encode(), nil, &out))
		printJSON(out)
	case "get":
		parse(fs, rest, "scene")
		var out any
		mustDo(c.do("GET", "/api/admin/script-draft-scenes/"+url.PathEscape(*scene)+"?"+sceneQuery(*id, *path, *checkpoint).Encode(), nil, &out))
		printJSON(out)
	case "set":
		parse(fs, rest, "scene")
		body := readSceneBody(*file)
		var out any
		mustDo(c.doBody("PUT", "/api/admin/script-draft-scenes/"+url.PathEscape(*scene)+"?"+sceneQuery(*id, *path, *checkpoint).Encode(), body, &out))
		printJSON(out)
	case "add":
		parse(fs, rest)
		body := readSceneBody(*file)
		var out any
		mustDo(c.doBody("POST", "/api/admin/script-draft-scenes?"+sceneQuery(*id, *path, *checkpoint).Encode(), body, &out))
		printJSON(out)
	default:
		fatal("script scene 只有 list、get、set、add")
	}
}
