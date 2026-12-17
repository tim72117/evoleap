package main

import (
	"flag"
	"net/url"
	"os"
	"strings"
)

// 腳本草稿與發布:改完先 draft-push,網頁加 ?draft=1 預覽,確認後 publish。

// draftTarget 是草稿的 API 路徑:給 id 就用 id(建議),否則用路徑;兩個都給或都沒給就結束。
func draftTarget(id, path string) string {
	if (id == "") == (path == "") {
		fatal("要給 -id 或 -path 其中一個(建議 -id,script drafts 看得到)")
	}
	if id != "" {
		return "/api/admin/script-drafts/by-id/" + url.PathEscape(id)
	}
	return "/api/admin/script-drafts/" + escapePath(path)
}

func cmdScriptDrafts(c *client, args []string) {
	fs := flag.NewFlagSet("script drafts", flag.ExitOnError)
	parse(fs, args)
	var out any
	mustDo(c.do("GET", "/api/admin/script-drafts", nil, &out))
	printJSON(out)
}

func cmdScriptDraftPush(c *client, args []string) {
	fs := flag.NewFlagSet("script draft-push", flag.ExitOnError)
	file := fs.String("file", "", "本機的腳本檔")
	path := fs.String("path", "", "腳本路徑,例如 l0/0.0-tools.json")
	course := fs.String("course", "", "發布時掛在哪門課底下(和 -lesson 一起給)")
	lesson := fs.String("lesson", "", "發布時掛在哪一課底下")
	parse(fs, args, "file")
	if *path == "" {
		*path = livePath(*file)
	}
	if *path == "" {
		fatal("請用 -path 指定腳本路徑,例如 l0/0.0-tools.json")
	}
	if (*course == "") != (*lesson == "") {
		fatal("-course 和 -lesson 要一起給")
	}
	body, err := os.ReadFile(*file)
	mustDo(err)
	target := "/api/admin/script-drafts/" + escapePath(*path)
	if *course != "" {
		target += "?" + url.Values{"course": {*course}, "lesson": {*lesson}}.Encode()
	}
	var out any
	mustDo(c.doBody("PUT", target, body, &out))
	printJSON(out)
}

func cmdScriptDraftGet(c *client, args []string) {
	fs := flag.NewFlagSet("script draft-get", flag.ExitOnError)
	path := fs.String("path", "", "腳本路徑(舊用法,建議用 -id)")
	id := fs.String("id", "", "腳本的 script id(script drafts 看得到)")
	out := fs.String("out", "", "寫到這個檔案(沒給就輸出到 stdout)")
	parse(fs, args)
	target := draftTarget(*id, *path)
	body, err := c.raw("GET", target, nil)
	mustDo(err)
	if *out == "" {
		os.Stdout.Write(body)
		return
	}
	mustDo(os.WriteFile(*out, body, 0o644))
	printJSON(map[string]any{"id": *id, "path": *path, "out": *out, "bytes": len(body)})
}

func cmdScriptDraftDrop(c *client, args []string) {
	fs := flag.NewFlagSet("script draft-drop", flag.ExitOnError)
	path := fs.String("path", "", "腳本路徑(舊用法,建議用 -id)")
	id := fs.String("id", "", "腳本的 script id")
	parse(fs, args)
	var out any
	mustDo(c.do("DELETE", draftTarget(*id, *path), nil, &out))
	printJSON(out)
}

func cmdScriptPublish(c *client, args []string) {
	fs := flag.NewFlagSet("script publish", flag.ExitOnError)
	force := fs.Bool("force", false, "已發布版本在草稿之後改過了也照樣覆蓋")
	ids := fs.String("id", "", "要發布的 script id,多個用逗號分開(建議用法)")
	parse(fs, args)
	var idList []string
	for _, v := range strings.Split(*ids, ",") {
		if v = strings.TrimSpace(v); v != "" {
			idList = append(idList, v)
		}
	}
	if fs.NArg() == 0 && len(idList) == 0 {
		fatal("要給 -id(script id),或腳本路徑,例如 evoleap script publish -id sc9f827cfc77")
	}
	var out any
	mustDo(c.do("POST", "/api/admin/script-publish", map[string]any{"paths": fs.Args(), "ids": idList, "force": *force}, &out))
	printJSON(out)
}

func cmdScriptDelete(c *client, args []string) {
	fs := flag.NewFlagSet("script delete", flag.ExitOnError)
	id := fs.String("id", "", "腳本檔的 script id(script list -owners 看得到);精確刪那一份")
	path := fs.String("path", "", "腳本路徑,例如 launch/1.1-ai.json")
	force := fs.Bool("force", false, "略過「還在用的腳本的旁白/音軌清單」的保護")
	parse(fs, args)
	if (*id == "") == (*path == "") {
		fatal("要給 -id 或 -path 其中一個(建議 -id)")
	}
	target := "/api/admin/scripts/" + escapePath(*path)
	if *id != "" {
		target = "/api/admin/scripts/by-id/" + url.PathEscape(*id)
	}
	if *force {
		target += "?force=1"
	}
	var out any
	mustDo(c.do("DELETE", target, nil, &out))
	printJSON(out)
}
