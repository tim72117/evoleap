package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"flag"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"github.com/tim72117/evoleap/internal/store"
)

// backupFile 是 backup export 寫進 index.json 的一筆:一個腳本檔的來源目錄、路徑、所屬課與內容的雜湊。
// Source 是 lesson(掛在某門課底下,檔放 lesson/)或 unowned(未歸屬,檔放 unowned/;舊備份的 studio 目錄同樣照讀)。
type backupFile struct {
	Source   string `json:"source"`
	Path     string `json:"path"`
	CourseID string `json:"courseId,omitempty"`
	LessonID string `json:"lessonId,omitempty"`
	ScriptID string `json:"scriptId,omitempty"`
	Bytes    int    `json:"bytes"`
	SHA256   string `json:"sha256"`
}

// cmdBackupExport 唯讀地把正式資料庫裡全部腳本檔的內容匯到本機目錄:
// <out>/lesson/<路徑>(有歸屬的)、<out>/unowned/<路徑>(未歸屬的)(內容與資料庫逐位元組相同),另外 <out>/index.json 列出每個檔的來源、課別、位元組數與 sha256。
// 只打 GET /api/admin/script-export,不寫伺服器。上傳到 GCS 由 server/backup/gcs.mjs 做。
func cmdBackupExport(c *client, args []string) {
	fs := flag.NewFlagSet("backup export", flag.ExitOnError)
	out := fs.String("out", "", "匯出到這個目錄(會建立 lesson/、unowned/ 與 index.json)")
	parse(fs, args, "out")
	var index []backupFile
	var res struct {
		Files []struct {
			Path, CourseID, LessonID, ScriptID, Content string
		}
	}
	mustDo(c.do("GET", "/api/admin/script-export", nil, &res))
	for _, f := range res.Files {
		if f.Path == "" || strings.Contains(f.Path, "..") || strings.HasPrefix(f.Path, "/") {
			fatal("伺服器回了不合法的檔案:%q", f.Path)
		}
		source := "lesson"
		if f.CourseID == "" {
			source = "unowned"
		}
		dst := filepath.Join(*out, source, filepath.FromSlash(f.Path))
		mustDo(os.MkdirAll(filepath.Dir(dst), 0o755))
		mustDo(os.WriteFile(dst, []byte(f.Content), 0o644))
		sum := sha256.Sum256([]byte(f.Content))
		index = append(index, backupFile{Source: source, Path: f.Path, CourseID: f.CourseID, LessonID: f.LessonID, ScriptID: f.ScriptID, Bytes: len(f.Content), SHA256: hex.EncodeToString(sum[:])})
	}
	sort.Slice(index, func(i, j int) bool {
		if index[i].Source != index[j].Source {
			return index[i].Source < index[j].Source
		}
		return index[i].Path < index[j].Path
	})
	var catalog json.RawMessage
	mustDo(c.do("GET", "/api/admin/catalog-export", nil, &catalog))
	mustDo(os.WriteFile(filepath.Join(*out, "catalog.json"), catalog, 0o644))
	// 場景組(全部版本,含會員私人組)寫成 scenery.json
	scenery := []store.ScenerySetExport{}
	hasScenery := eachSceneryPage(c, func(sets []store.ScenerySetExport) {
		for _, x := range sets {
			x.Mine = false
			scenery = append(scenery, x)
		}
	})
	// 舊版伺服器沒有端點時不寫檔:不能用空清單蓋掉之前的備份
	if hasScenery {
		sceneryJSON, err := json.Marshal(map[string]any{"sets": scenery})
		mustDo(err)
		mustDo(os.WriteFile(filepath.Join(*out, "scenery.json"), sceneryJSON, 0o600))
	}
	// index.json 用 printJSON 同樣的格式(縮排 2 格、不跳脫 HTML)寫檔
	f, err := os.Create(filepath.Join(*out, "index.json"))
	mustDo(err)
	defer f.Close()
	stdout := os.Stdout
	os.Stdout = f
	printJSON(map[string]any{"files": index})
	os.Stdout = stdout
	total := 0
	for _, b := range index {
		total += b.Bytes
	}
	printJSON(map[string]any{"out": *out, "files": len(index), "bytes": total, "sceneryVersions": len(scenery)})
}
