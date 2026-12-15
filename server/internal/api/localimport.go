package api

import (
	"encoding/json"
	"errors"
	"log"
	"mime"
	"net"
	"net/http"
	"sync"

	"github.com/tim72117/evoleap/internal/store"
)

// 本機專用的匯入端點:evoleap db pull 把正式機的內容送來,伺服器先備份整個資料庫,再在單一交易裡換掉課程資料。
// 只在 Config.LocalImport 有設定時註冊(見 Routes)。

// maxImportBytes 是匯入請求的大小上限(課程資訊、全部腳本與草稿)
const maxImportBytes = 256 << 20

// 一次只做一個匯入,備份與覆蓋不交錯
var localImportMu sync.Mutex

// localOnlyRequest 只讓這台電腦直接送來的請求通過:來源與 Host 都是本機(伺服器可能綁在所有介面),
// 而且不是瀏覽器跨頁送的(沒有 Origin;-open-studio 不檢查登入,不能讓任何網頁打得到)。
func localOnlyRequest(h http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		remote, _, err := net.SplitHostPort(r.RemoteAddr)
		ip := net.ParseIP(remote)
		host := r.Host
		if name, _, err := net.SplitHostPort(r.Host); err == nil {
			host = name
		}
		localHost := host == "localhost" || host == "127.0.0.1" || host == "::1" || host == "[::1]"
		if err != nil || ip == nil || !ip.IsLoopback() || !localHost || r.Header.Get("Origin") != "" || r.Header.Get("X-Forwarded-For") != "" {
			writeError(w, http.StatusForbidden, "forbidden", "只接受本機的 evoleap CLI")
			return
		}
		h(w, r)
	}
}

func (s *Server) handleLocalImportInfo(w http.ResponseWriter, _ *http.Request, _ store.User) {
	writeJSON(w, http.StatusOK, map[string]any{"db": s.cfg.LocalImport.Name()})
}

func (s *Server) handleLocalImport(w http.ResponseWriter, r *http.Request, user store.User) {
	if t, _, err := mime.ParseMediaType(r.Header.Get("Content-Type")); err != nil || t != "application/json" {
		writeError(w, http.StatusUnsupportedMediaType, "bad_request", "Content-Type 要是 application/json")
		return
	}
	var in struct {
		store.Catalog
		Files  []store.ScriptExportFile `json:"files"`
		Drafts []store.ImportDraft      `json:"drafts"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxImportBytes)).Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "bad_request", "請求格式錯誤:"+err.Error())
		return
	}
	if len(in.Courses) == 0 {
		writeError(w, http.StatusBadRequest, "bad_request", "courses 不能是空的")
		return
	}
	localImportMu.Lock()
	defer localImportMu.Unlock()
	ctx := r.Context()

	removed, err := s.localOnlyPaths(r, in.Files, in.Drafts)
	if err != nil {
		internalError(w, err)
		return
	}
	backup, err := s.cfg.Store.Backup(ctx, s.cfg.LocalImport)
	if err != nil {
		log.Printf("local import: backup: %v", err)
		writeError(w, http.StatusInternalServerError, "backup_failed", "備份失敗,資料庫沒有變動:"+err.Error())
		return
	}
	report, err := s.cfg.Store.ReplaceCatalogReport(ctx, in.Catalog, in.Files, in.Drafts)
	if err != nil {
		log.Printf("local import: %v", err)
		status := http.StatusInternalServerError
		if errors.Is(err, store.ErrInvalidCourseData) {
			status = http.StatusBadRequest
		}
		writeError(w, status, "import_failed", "寫入失敗(交易已退回,備份在 "+backup+"):"+err.Error())
		return
	}
	log.Printf("local import by %q: %d courses, %d files, %d drafts, backup %s", user.Email, len(in.Courses), len(in.Files), len(in.Drafts), backup)
	writeJSON(w, http.StatusOK, map[string]any{"db": s.cfg.LocalImport.Name(), "backup": backup, "localOnlyRemoved": removed, "skipped": report.Skipped, "duplicates": report.Duplicates})
}

// localOnlyPaths 列出本機有、送來的內容沒有(換掉之後只剩在備份裡)的腳本與草稿。
func (s *Server) localOnlyPaths(r *http.Request, files []store.ScriptExportFile, drafts []store.ImportDraft) (map[string][]string, error) {
	local, err := s.cfg.Store.ExportScripts(r.Context())
	if err != nil {
		return nil, err
	}
	localDrafts, err := s.cfg.Store.ScriptDrafts(r.Context())
	if err != nil {
		return nil, err
	}
	have, haveDraft := map[string]bool{}, map[string]bool{}
	for _, f := range files {
		have[f.Path] = true
	}
	for _, d := range drafts {
		haveDraft[d.Path] = true
	}
	out := map[string][]string{"scripts": {}, "drafts": {}}
	for _, f := range local {
		if !have[f.Path] {
			out["scripts"] = append(out["scripts"], f.Path)
		}
	}
	for _, d := range localDrafts {
		if !haveDraft[d.Path] {
			out["drafts"] = append(out["drafts"], d.Path)
		}
	}
	return out, nil
}
