package api

import (
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"testing"
)

const draftScriptV1 = `{"title":"範例腳本","cast":{"b":{"actor":"browser"}},"steps":[{"show":"b","demo":[{"id":"d1"},{"id":"d2"}]}],"scenes":[{"id":"s1","from":"d1","to":"d2"}]}`

type draftListResp struct {
	ID    string `json:"id"`
	Items []struct {
		ID     string      `json:"id"`
		Name   string      `json:"name"`
		Source *liveSource `json:"source"`
	} `json:"items"`
	Source *liveSource `json:"source"`
}

func decodeDraftList(t *testing.T, code int, body string, want int) draftListResp {
	t.Helper()
	var l draftListResp
	if code != want || json.Unmarshal([]byte(body), &l) != nil {
		t.Fatalf("要 %d,得到 %d %s", want, code, body)
	}
	return l
}

func TestLiveDraftLoadAndSave(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	amy := registerCookie(t, env.h, "amy@example.com")
	do := func(method, url, body string, c *http.Cookie) (int, string) {
		rec := call(env.h, method, url, body, c)
		return rec.Code, rec.Body.String()
	}

	defer openPage(t, env, boss)()
	// 非管理員不能用
	if code, _ := do("POST", "/api/live-projects/from-draft", `{"path":"lab/a.json"}`, amy); code != 403 {
		t.Fatalf("非管理員要 403,得到 %d", code)
	}
	// 已發布版本 + 沒有草稿 → 退回已發布版本
	if code, b := do("PUT", "/api/admin/scripts/lab/a.json", draftScriptV1, boss); code != 200 {
		t.Fatalf("發布: %d %s", code, b)
	}
	if code, _ := do("POST", "/api/live-projects/from-draft", `{}`, boss); code != 400 {
		t.Fatalf("沒給 path/id 要 400,得到 %d", code)
	}
	if code, _ := do("POST", "/api/live-projects/from-draft", `{"path":"lab/none.json"}`, boss); code != 404 {
		t.Fatalf("不存在要 404,得到 %d", code)
	}
	code, b := do("POST", "/api/live-projects/from-draft", `{"path":"lab/a.json"}`, boss)
	l := decodeDraftList(t, code, b, 200)
	if l.Source == nil || l.Source.Kind != "published" || l.Source.Path != "lab/a.json" || l.Source.BaseHash == "" || l.Source.ScriptID == "" {
		t.Fatalf("來源不對: %+v", l.Source)
	}
	if got := l.Items[len(l.Items)-1]; got.ID != l.ID || got.Name != "範例腳本" || got.Source == nil || got.Source.Kind != "published" {
		t.Fatalf("新專案的 id、名稱是標題、清單帶 source: %+v", got)
	}
	proj := l.ID
	// 載入的腳本頂層 scenes 保持頂層
	code, b = do("GET", "/api/live-projects/"+proj, "", boss)
	var snap liveSnapshot
	if code != 200 || json.Unmarshal([]byte(b), &snap) != nil {
		t.Fatalf("讀專案: %d %s", code, b)
	}
	if _, ok := snap.Script["scenes"]; !ok {
		t.Fatalf("頂層 scenes 不見了: %v", snap.Script)
	}

	// 寫回草稿:不動已發布版本
	code, b = do("POST", "/api/live-projects/"+proj+"/save-draft", `{}`, boss)
	var saved struct {
		Path  string
		Draft struct{ ScriptID string }
		Hash  string
	}
	if code != 200 || json.Unmarshal([]byte(b), &saved) != nil || saved.Path != "lab/a.json" || saved.Hash == "" {
		t.Fatalf("寫回: %d %s", code, b)
	}
	if code, b = do("GET", "/api/scripts/lab/a.json", "", boss); code != 200 || !strings.Contains(b, `"scenes"`) || strings.Contains(b, "ignored") {
		t.Fatalf("已發布版本應不變: %d %s", code, b)
	}
	code, b = do("GET", "/api/admin/script-drafts/lab/a.json", "", boss)
	if code != 200 || !strings.Contains(b, `"scenes"`) || !strings.Contains(b, `"id": "s1"`) {
		t.Fatalf("草稿要有頂層 scenes: %d %s", code, b)
	}
	// 專案的來源更新成 draft + 新 baseHash
	code, b = do("GET", "/api/live-projects", "", boss)
	l = decodeDraftList(t, code, b, 200)
	var src *liveSource
	for _, it := range l.Items {
		if it.ID == proj {
			src = it.Source
		}
	}
	if src == nil || src.Kind != "draft" || src.BaseHash != saved.Hash {
		t.Fatalf("寫回後來源要更新: %+v", src)
	}

	// 改專案腳本,再寫回:成功(草稿沒被動過)
	do("PUT", "/api/live-script?skip_check=true&project="+proj, `{"script":`+strings.Replace(draftScriptV1, `"範例腳本"`, `"範例腳本 v2"`, 1)+`}`, boss)
	code, b = do("POST", "/api/live-projects/"+proj+"/save-draft", `{}`, boss)
	if code != 200 {
		t.Fatalf("第二次寫回: %d %s", code, b)
	}
	var second struct{ Hash string }
	_ = json.Unmarshal([]byte(b), &second)
	if second.Hash == saved.Hash {
		t.Fatalf("內容變了雜湊要變")
	}

	// 草稿在別處被改 → 409;force 可覆寫
	if code, b = do("PUT", "/api/admin/script-drafts/lab/a.json", `{"title":"別人改的","cast":{"b":{"actor":"browser"}},"steps":[]}`, boss); code != 200 {
		t.Fatalf("別人改草稿: %d %s", code, b)
	}
	code, b = do("POST", "/api/live-projects/"+proj+"/save-draft", `{}`, boss)
	if code != 409 || !strings.Contains(b, "draft_conflict") {
		t.Fatalf("要 409 draft_conflict: %d %s", code, b)
	}
	if code, b = do("GET", "/api/admin/script-drafts/lab/a.json", "", boss); !strings.Contains(b, "別人改的") {
		t.Fatalf("衝突時不能寫入: %s", b)
	}
	if code, b = do("POST", "/api/live-projects/"+proj+"/save-draft", `{"force":true}`, boss); code != 200 {
		t.Fatalf("force: %d %s", code, b)
	}
	if _, b = do("GET", "/api/admin/script-drafts/lab/a.json", "", boss); !strings.Contains(b, "範例腳本 v2") {
		t.Fatalf("force 要覆寫: %s", b)
	}

	// 有草稿時 source=draft 載入的是草稿;source=published 載入已發布版本
	code, b = do("POST", "/api/live-projects/from-draft", `{"path":"lab/a.json","name":"草稿版"}`, boss)
	l = decodeDraftList(t, code, b, 200)
	if l.Source.Kind != "draft" || l.Items[len(l.Items)-1].Name != "草稿版" {
		t.Fatalf("要載入草稿: %+v", l.Source)
	}
	code, b = do("POST", "/api/live-projects/from-draft", `{"path":"lab/a.json","source":"published"}`, boss)
	l = decodeDraftList(t, code, b, 200)
	if l.Source.Kind != "published" {
		t.Fatalf("source=published: %+v", l.Source)
	}
	// 用 script id 載入
	code, b = do("POST", "/api/live-projects/from-draft", `{"id":"`+saved.Draft.ScriptID+`"}`, boss)
	if l = decodeDraftList(t, code, b, 200); l.Source.Path != "lab/a.json" {
		t.Fatalf("by id: %+v", l.Source)
	}
	// 已發布版本始終沒被動過
	if _, b = do("GET", "/api/scripts/lab/a.json", "", boss); strings.Contains(b, "v2") || strings.Contains(b, "別人改的") {
		t.Fatalf("已發布版本被動到了: %s", b)
	}
}

func TestLiveDraftSceneErrorAndNoSource(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	defer openPage(t, env, boss)()
	do := func(method, url, body string) (int, string) {
		rec := call(env.h, method, url, body, boss)
		return rec.Code, rec.Body.String()
	}
	code, b := do("GET", "/api/live-projects", "")
	cur := decodeDraftList(t, code, b, 200).Items[0].ID
	// 沒有來源又沒給 path
	if code, b = do("POST", "/api/live-projects/"+cur+"/save-draft", `{}`); code != 400 {
		t.Fatalf("沒來源沒 path 要 400: %d %s", code, b)
	}
	// 頂層場景指到不存在的 demo → 400,不寫入
	bad := `{"cast":{"b":{"actor":"browser"}},"steps":[{"show":"b","demo":[{"id":"d1"}]}],"scenes":[{"id":"s1","from":"nope","to":"nope"}]}`
	if code, b = do("PUT", "/api/live-script?skip_check=true", `{"script":`+bad+`}`); code != 200 {
		t.Fatalf("PUT: %d %s", code, b)
	}
	code, b = do("POST", "/api/live-projects/"+cur+"/save-draft", `{"path":"lab/new.json"}`)
	if code != 400 || !strings.Contains(b, "場景") {
		t.Fatalf("場景錯誤要 400: %d %s", code, b)
	}
	if code, _ = do("GET", "/api/admin/script-drafts/lab/new.json", ""); code != 404 {
		t.Fatalf("不該寫入草稿: %d", code)
	}
	// 修好後可存成新路徑;再存一次不衝突(來源已更新)
	good := strings.Replace(bad, `"nope","to":"nope"`, `"d1","to":"d1"`, 1)
	do("PUT", "/api/live-script?skip_check=true&project="+cur, `{"script":`+good+`}`)
	if code, b = do("POST", "/api/live-projects/"+cur+"/save-draft", `{"path":"lab/new.json"}`); code != 200 {
		t.Fatalf("存新路徑: %d %s", code, b)
	}
	if code, b = do("POST", "/api/live-projects/"+cur+"/save-draft", `{}`); code != 200 {
		t.Fatalf("再存: %d %s", code, b)
	}
	// 另一個專案想存到同一路徑 → 已有別人的草稿,要 force
	if code, b = do("POST", "/api/live-projects", `{"name":"另一個"}`); code != 200 {
		t.Fatal(b)
	}
	other := decodeDraftList(t, code, b, 200).ID
	do("PUT", "/api/live-script?skip_check=true&project="+other, `{"script":`+good+`}`)
	if code, b = do("POST", "/api/live-projects/"+other+"/save-draft", `{"path":"lab/new.json"}`); code != 409 {
		t.Fatalf("不同專案存既有草稿要 409: %d %s", code, b)
	}
	if code, b = do("POST", "/api/live-projects/"+other+"/save-draft", `{"path":"lab/new.json","force":true}`); code != 200 {
		t.Fatalf("force: %d %s", code, b)
	}
}

func TestLiveDraftSourcePersistRoundtrip(t *testing.T) {
	lib := &liveLib{items: map[string]*liveDoc{}}
	d := lib.add("x", false)
	d.source = &liveSource{Path: "a/b.json", ScriptID: "s1", Kind: "draft", BaseHash: "h"}
	d.project = map[string]any{"style": map[string]any{"name": "n"}}
	back := fromStore(lib, d.toStore(0))
	if back.source == nil || *back.source != *d.source {
		t.Fatalf("來源沒存住: %+v", back.source)
	}
	if _, leaked := back.project[liveSourceKey]; leaked || back.project["style"] == nil {
		t.Fatalf("設定檔不該帶 _source、且要保留其他欄位: %v", back.project)
	}
}

// save-draft 與草稿單場景寫入同時進行:不能靜默丟掉單場景的修改(要嘛兩者都在,要嘛 save-draft 得 409)
func TestLiveDraftSaveVsSceneWrite(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	defer openPage(t, env, boss)()
	if rec := call(env.h, http.MethodPut, "/api/admin/script-drafts/lab/race.json", draftScriptV1, boss); rec.Code != http.StatusOK {
		t.Fatalf("草稿: %d %s", rec.Code, rec.Body)
	}
	for round := 0; round < 15; round++ {
		rec := call(env.h, http.MethodPost, "/api/live-projects/from-draft", `{"path":"lab/race.json"}`, boss)
		l := decodeDraftList(t, rec.Code, rec.Body.String(), 200)
		proj := l.ID
		title := "race-" + strings.Repeat("x", round+1)
		var wg sync.WaitGroup
		var saveCode, sceneCode int
		wg.Add(2)
		go func() {
			defer wg.Done()
			saveCode = call(env.h, http.MethodPost, "/api/live-projects/"+proj+"/save-draft", `{}`, boss).Code
		}()
		go func() {
			defer wg.Done()
			sceneCode = call(env.h, http.MethodPut, "/api/admin/script-draft-scenes/s1?path=lab/race.json", `{"scene":{"title":"`+title+`"}}`, boss).Code
		}()
		wg.Wait()
		if sceneCode != http.StatusOK {
			t.Fatalf("第 %d 輪單場景寫入: %d", round, sceneCode)
		}
		if saveCode != http.StatusOK && saveCode != http.StatusConflict {
			t.Fatalf("第 %d 輪 save-draft 只能 200 或 409: %d", round, saveCode)
		}
		got := call(env.h, http.MethodGet, "/api/admin/script-drafts/lab/race.json", "", boss).Body.String()
		if !strings.Contains(got, title) {
			t.Fatalf("第 %d 輪單場景修改被靜默蓋掉(save=%d): %s", round, saveCode, got)
		}
	}
}
