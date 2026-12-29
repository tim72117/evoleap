package api

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func chapterFixture() string {
	sc := func(id string, extra string) string {
		return fmt.Sprintf(`{"id":%q,"title":%q%s,"content":[{"id":"%s-a","segment":%q,"say":"%s 旁白","ms":1000,"do":[]}]}`, id, id, extra, id, id, id)
	}
	return `{"title":"課","cast":{"b":{"actor":"browser","props":{"site":"x"}}},"chapters":[
	{"id":"v05","title":"五","scenes":[` + sc("fifth", "") + `,` + sc("export", "") + `]},
	{"id":"v06","title":"六","scenes":[` + sc("sixth", "") + `,` + sc("safe", `,"interact":true,"initial":[{"on":"b","site":"y"}]`) + `,` + sc("fail", "") + `]}]}`
}

func TestLiveChapterOps(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	openPage(t, env, boss)
	do := func(method, path, body string) *httptest.ResponseRecorder { return call(env.h, method, path, body, boss) }
	ok := func(method, path, body string) {
		t.Helper()
		if rec := do(method, path, body); rec.Code != http.StatusOK {
			t.Fatalf("%s %s: %d %s", method, path, rec.Code, rec.Body)
		}
	}
	reset := func() {
		t.Helper()
		ok("PUT", "/api/live-script?skip_check=true", `{"script":`+chapterFixture()+`}`)
	}
	shape := func() string {
		t.Helper()
		var v struct {
			Script struct {
				Steps    []any `json:"steps"`
				Chapters []struct {
					ID     string           `json:"id"`
					Scenes []map[string]any `json:"scenes"`
				} `json:"chapters"`
			} `json:"script"`
		}
		if err := json.Unmarshal(do("GET", "/api/live-script", "").Body.Bytes(), &v); err != nil {
			t.Fatal(err)
		}
		if v.Script.Steps != nil {
			t.Fatal("不該出現 steps")
		}
		out := []string{}
		for _, c := range v.Script.Chapters {
			ids := []string{}
			for _, s := range c.Scenes {
				ids = append(ids, s["id"].(string))
				if s["id"] == "safe" && (s["interact"] != true || s["initial"] == nil) {
					t.Fatalf("safe 的互動設定不見了: %v", s)
				}
			}
			out = append(out, c.ID+":"+strings.Join(ids, ","))
		}
		return strings.Join(out, " ")
	}
	const q = "?skip_check=true"
	check := func(want string) {
		t.Helper()
		if got := shape(); got != want {
			t.Fatalf("got  %s\nwant %s", got, want)
		}
	}
	reset()
	// 重現案例 1:跨章節搬移,章節分界不能跑掉
	ok("POST", "/api/live-script/scenes/by-id/safe/move"+q, `{"before":"export"}`)
	check("v05:fifth,safe,export v06:sixth,fail")
	reset()
	ok("POST", "/api/live-script/scenes/by-id/safe/move"+q, `{"chapter":"v05"}`)
	check("v05:fifth,export,safe v06:sixth,fail")
	// 重現案例 2:接在指定場景後面新增
	reset()
	ok("POST", "/api/live-script/scenes"+q, `{"id":"n1","after":"fifth"}`)
	check("v05:fifth,n1,export v06:sixth,safe,fail")
	ok("POST", "/api/live-script/scenes"+q, `{"id":"n2","chapter":"v06","index":0,"content":[{"id":"n2a","say":"新","ms":500}]}`)
	check("v05:fifth,n1,export v06:n2,sixth,safe,fail")
	if rec := do("POST", "/api/live-script/scenes"+q, `{"id":"n1"}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("重複 id: %d", rec.Code)
	}
	// 章節操作
	reset()
	ok("POST", "/api/live-script/chapters"+q, `{"id":"new","title":"新章","after":"v05"}`)
	check("v05:fifth,export new:new-1 v06:sixth,safe,fail")
	ok("PUT", "/api/live-script/chapters/new"+q, `{"title":"改名"}`)
	ok("POST", "/api/live-script/chapters/new/move"+q, `{"index":0}`)
	check("new:new-1 v05:fifth,export v06:sixth,safe,fail")
	ok("DELETE", "/api/live-script/chapters/new"+q, "")
	check("v05:fifth,export v06:sixth,safe,fail")
	ok("DELETE", "/api/live-script/scenes/fail"+q+"&demo=true", "")
	check("v05:fifth,export v06:sixth,safe")
	ok("DELETE", "/api/live-script/scenes/export"+q, "") // 內容併進前一個場景
	check("v05:fifth v06:sixth,safe")
	// 搬走唯一場景:原章節移除;第一項自動補 segment 後仍可載入
	ok("POST", "/api/live-script/scenes/by-id/fifth/move"+q, `{"after":"safe"}`)
	check("v06:sixth,safe,fifth")
	if rec := do("DELETE", "/api/live-script/chapters/v06"+q, ""); rec.Code != http.StatusBadRequest {
		t.Fatalf("最後一章不能刪: %d %s", rec.Code, rec.Body)
	}
}

func TestLiveChapterLinesEdit(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	openPage(t, env, boss)
	do := func(method, path, body string) string {
		t.Helper()
		rec := call(env.h, method, path, body, boss)
		if rec.Code != http.StatusOK {
			t.Fatalf("%s %s: %d %s", method, path, rec.Code, rec.Body)
		}
		return rec.Body.String()
	}
	do("PUT", "/api/live-script?skip_check=true", `{"script":{"title":"課","cast":{"as":{"actor":"ai-assistant","props":{}}},
	"speakers":{"narrator":{"via":"narration","voice":true},"user":{"via":"send","to":"as"}},
	"chapters":[{"id":"c","scenes":[{"id":"dev","interact":true,"content":[{"id":"i1","segment":"s","ms":1000,"lines":[{"who":"user","text":"舊的話","key":"k"}]}]}]}]}}`)
	do("PUT", "/api/live-script/demo?skip_check=true", `{"id":"i1","set":{"lines":[{"who":"narrator","text":"旁白"},{"who":"user","text":"改過的話","key":"k"},{"who":"as","text":"好","ms":500}]}}`)
	do("PUT", "/api/live-script/demo?skip_check=true", `{"id":"i1","set":{"ms":9000}}`)
	got := do("GET", "/api/live-script", "")
	for _, want := range []string{"改過的話", `"who":"narrator"`, `"lines"`} {
		if !strings.Contains(got, want) {
			t.Errorf("缺 %s: %s", want, got)
		}
	}
	for _, bad := range []string{"舊的話", `"asks"`, "asksOn", "_line", `"do"`} {
		if strings.Contains(got, bad) {
			t.Errorf("不該有 %s: %s", bad, got)
		}
	}
}
