package main

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"time"

	"github.com/tim72117/evoleap/internal/store"
)

// cmdDBPull 讓本機以正式機為準:唯讀讀出 -api(預設 https://evoleap.io)的課程資訊、全部腳本與腳本草稿,
// 送給本機後端(-to)的 POST /api/admin/local-import 寫入。CLI 不直接連資料庫;備份與單一交易都在後端做
// (見 internal/api/localimport.go)。對來源只打 GET。
func cmdDBPull(c *client, args []string) {
	fs := flag.NewFlagSet("db pull", flag.ExitOnError)
	to := fs.String("to", "http://localhost:8190", "寫到哪個本機後端(只接受 localhost、127.0.0.1、[::1])")
	parse(fs, args)

	// 目的地先檢查,不合格或端點沒開就連正式機都不讀
	base, err := localAPI(*to)
	mustDo(err)
	dest := newClient(base)
	dest.http = &http.Client{
		Timeout: 10 * time.Minute,
		// 不跟轉址:POST 的內容不能被帶到別的主機
		CheckRedirect: func(*http.Request, []*http.Request) error { return errors.New("本機後端回了轉址,拒絕") },
	}
	var info struct {
		DB string `json:"db"`
	}
	if err := dest.do("GET", "/api/admin/local-import", nil, &info); err != nil {
		fatal("本機後端 %s 不能匯入:%v(404 代表後端是舊版,請重啟;要登入就執行 evoleap -api %s login -console http://localhost:5190)", base, err, base)
	}

	var cat store.Catalog
	mustDo(c.do("GET", "/api/admin/catalog-export", nil, &cat))
	fillOpenedAt(c, &cat)
	var res struct {
		Files []store.ScriptExportFile `json:"files"`
	}
	mustDo(c.do("GET", "/api/admin/script-export", nil, &res))
	if len(cat.Courses) == 0 {
		fatal("%s 沒有回傳課程,不換本機的資料庫", c.api)
	}
	drafts := fetchDrafts(c)
	// 場景組先寫(只增不改):腳本的發布閘要看得到它引用的版本
	sceneryVersions := 0
	eachSceneryPage(c, func(sets []store.ScenerySetExport) {
		// 第一批之前讓本機後端先備份(場景組比課程資料先寫)
		path := "/api/admin/local-import/scenery"
		if sceneryVersions == 0 {
			path += "?backup=1"
		}
		postScenery(dest, path, sets)
		sceneryVersions += len(sets)
	})

	body, err := json.Marshal(struct {
		store.Catalog
		Files  []store.ScriptExportFile `json:"files"`
		Drafts []store.ImportDraft      `json:"drafts"`
	}{cat, res.Files, drafts})
	mustDo(err)
	out := map[string]any{}
	mustDo(dest.doBody("POST", "/api/admin/local-import", body, &out))

	owned := 0
	for _, f := range res.Files {
		if f.CourseID != "" {
			owned++
		}
	}
	out["ok"] = true
	out["from"] = c.api
	out["to"] = base
	out["topics"] = len(cat.Topics)
	out["courses"] = len(cat.Courses)
	out["translations"] = len(cat.Translations)
	out["ownedFiles"] = owned
	out["unownedFiles"] = len(res.Files) - owned
	out["drafts"] = len(drafts)
	out["sceneryVersions"] = sceneryVersions
	warnImport(out)
	printJSON(out)
}

// localAPI 確認目的地是這台電腦,回傳沒有結尾斜線的網址。
func localAPI(raw string) (string, error) {
	u, err := url.Parse(strings.TrimRight(raw, "/"))
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.User != nil || u.Path != "" || u.RawQuery != "" || u.Fragment != "" ||
		!slices.Contains([]string{"localhost", "127.0.0.1", "::1"}, u.Hostname()) {
		return "", fmt.Errorf("-to 只接受本機後端,例如 http://localhost:8190(收到 %q)", raw)
	}
	return u.String(), nil
}

func fetchDrafts(c *client) []store.ImportDraft {
	var list struct {
		Drafts []store.ScriptDraft `json:"drafts"`
	}
	mustDo(c.do("GET", "/api/admin/script-drafts", nil, &list))
	out := make([]store.ImportDraft, 0, len(list.Drafts))
	for _, d := range list.Drafts {
		body, err := c.raw("GET", "/api/admin/script-drafts/"+escapePath(d.Path), nil)
		mustDo(err)
		out = append(out, store.ImportDraft{Path: d.Path, CourseID: d.CourseID, LessonID: d.LessonID, Content: string(body), UpdatedBy: d.UpdatedBy, UpdatedAt: d.UpdatedAt, Stale: d.Stale})
	}
	return out
}

// fillOpenedAt:舊版正式機的 catalog-export 不帶課的開放時間,從公開的課程地圖(GET /api/courses/{id}/map,每一課有 openedAt)補上;
// 匯出已經有的不蓋。讀不到的課略過(本機沿用自己原本的值)。
func fillOpenedAt(c *client, cat *store.Catalog) {
	for i := range cat.Courses {
		var m struct {
			Units []struct {
				Lessons []struct {
					ID       string `json:"id"`
					OpenedAt string `json:"openedAt"`
				} `json:"lessons"`
			} `json:"units"`
		}
		if err := c.do("GET", "/api/courses/"+url.PathEscape(cat.Courses[i].ID)+"/map", nil, &m); err != nil {
			continue
		}
		opened := map[string]string{}
		for _, u := range m.Units {
			for _, l := range u.Lessons {
				if l.OpenedAt != "" {
					opened[l.ID] = l.OpenedAt
				}
			}
		}
		for ui := range cat.Courses[i].Units {
			ls := cat.Courses[i].Units[ui].Lessons
			for li := range ls {
				if ls[li].OpenedAt == "" {
					ls[li].OpenedAt = opened[ls[li].ID]
				}
			}
		}
	}
}
