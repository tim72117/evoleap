package main

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"net/http"
	"net/url"
	"os"

	"github.com/tim72117/evoleap/internal/store"
)

// cmdSceneryGet 把一個版本的場景組原樣印出(GET /api/scenery-sets/{id@版本} 的回應)。record-live 用它讓錄影的佈景跟著 -api 走。
func cmdSceneryGet(c *client, args []string) {
	fs := flag.NewFlagSet("scenery get", flag.ExitOnError)
	ref := fs.String("ref", "", "場景組引用 id@版本")
	parse(fs, args, "ref")
	body, err := c.raw("GET", "/api/scenery-sets/"+url.PathEscape(*ref), nil)
	mustDo(err)
	os.Stdout.Write(body)
}

// eachSceneryPage 把 -api 的全部場景組(含各版本與會員私人組,管理員端點)一頁一頁交給 fn。
// 舊版伺服器沒有這個端點(404):印提醒、當作沒有,備份與 db pull 照常做其他的。
func eachSceneryPage(c *client, fn func([]store.ScenerySetExport)) (supported bool) {
	after := ""
	for {
		var page struct {
			Sets []store.ScenerySetExport `json:"sets"`
			Next string                   `json:"next"`
		}
		err := c.do("GET", "/api/admin/scenery-export?after="+url.QueryEscape(after), nil, &page)
		var he *httpError
		if after == "" && errors.As(err, &he) && he.Status == http.StatusNotFound {
			fmt.Fprintf(os.Stderr, "evoleap: %s 還沒有場景組匯出端點,這次不含場景組\n", c.api)
			return false
		}
		mustDo(err)
		if len(page.Sets) > 0 {
			fn(page.Sets)
		}
		if page.Next == "" {
			return true
		}
		after = page.Next
	}
}

// postScenery 把一批版本送給匯入端點。
func postScenery(c *client, path string, sets []store.ScenerySetExport) {
	body, err := json.Marshal(map[string]any{"sets": sets})
	mustDo(err)
	mustDo(c.doBody("POST", path, body, nil))
}
