package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"
)

// pickBackupFiles 同一個路徑在 index.json 有不只一筆時(舊格式備份的 lesson/ 與 studio/ 各一筆)只留一筆:
// 有歸屬(courseId 不是空的)的優先,同樣有歸屬或同樣沒有時留先出現的,不讓後面的覆蓋;維持原本順序。
func pickBackupFiles(in []backupFile) []backupFile {
	idx := map[string]int{}
	var out []backupFile
	for _, f := range in {
		i, ok := idx[f.Path]
		if !ok {
			idx[f.Path] = len(out)
			out = append(out, f)
		} else if out[i].CourseID == "" && f.CourseID != "" {
			out[i] = f
		}
	}
	return out
}

// warnImport 把伺服器回報的略過(找不到主腳本的旁白、音軌)與重複路徑印到 stderr,讓使用者看得到
func warnImport(res map[string]any) {
	for _, k := range []struct{ key, msg string }{{"skipped", "略過沒有主腳本的旁白/音軌檔"}, {"duplicates", "同一路徑有多筆,只寫了一筆(有歸屬的優先)"}} {
		if list, ok := res[k.key].([]any); ok && len(list) > 0 {
			fmt.Fprintf(os.Stderr, "evoleap: %s(%d 個):\n", k.msg, len(list))
			for _, p := range list {
				fmt.Fprintf(os.Stderr, "  %v\n", p)
			}
		}
	}
}

// cmdInit 把 -dir 目錄(格式同 backup export 的輸出)的課程資訊與腳本寫進空資料庫。
func cmdInit(c *client, args []string) {
	fs := flag.NewFlagSet("catalog init", flag.ExitOnError)
	dir := fs.String("dir", "", "含 catalog.json、index.json、lesson/、unowned/ 的目錄")
	parse(fs, args, "dir")
	body := map[string]any{}
	readJSON := func(name string, v any) {
		b, err := os.ReadFile(filepath.Join(*dir, name))
		mustDo(err)
		mustDo(json.Unmarshal(b, v))
	}
	readJSON("catalog.json", &body)
	var index struct {
		Files []backupFile `json:"files"`
	}
	readJSON("index.json", &index)
	files := []map[string]string{}
	for _, f := range pickBackupFiles(index.Files) {
		rel := filepath.Join(f.Source, filepath.FromSlash(f.Path))
		if !filepath.IsLocal(rel) {
			fatal("不合法的路徑:%q", rel)
		}
		b, err := os.ReadFile(filepath.Join(*dir, rel))
		mustDo(err)
		files = append(files, map[string]string{"path": f.Path, "courseId": f.CourseID, "lessonId": f.LessonID, "scriptId": f.ScriptID, "content": string(b)})
	}
	body["files"] = files
	var res map[string]any
	mustDo(c.do("POST", "/api/admin/init", body, &res))
	warnImport(res)
	printJSON(res)
}
