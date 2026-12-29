package api

import (
	"encoding/json"
	"net/http"
	"reflect"
	"strings"
	"testing"
)

// 瀏覽器練習場(2.5):起始狀態、工具輸出、修好後重新整理、step、頁面沒開、場景隔離、遠端 MCP 的工具清單
func TestBrowserSandbox(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	scene := "?scene=" + browserScene
	post := func(query, body string) (int, gitSnapshot, string) {
		rec := call(env.h, http.MethodPost, "/api/git-sandbox/ops"+query, body, boss)
		var s gitSnapshot
		_ = json.Unmarshal(rec.Body.Bytes(), &s)
		return rec.Code, s, rec.Body.String()
	}
	op := func(body string) gitSnapshot {
		t.Helper()
		code, s, raw := post("", body)
		if code != http.StatusOK {
			t.Fatalf("%s: %d %s", body, code, raw)
		}
		return s
	}

	// 頁面沒開:要告訴使用者去開 /courses/software/2-5
	if code, _, raw := post("", `{"op":"console"}`); code != http.StatusConflict || !strings.Contains(raw, "/courses/software/2-5") {
		t.Errorf("頁面沒開: %d %s", code, raw)
	}
	if code, _, _ := post(scene, `{"op":"console"}`); code != http.StatusConflict {
		t.Errorf("指定場景但沒連著: %d", code)
	}

	leave := openGitPage(t, env, boss, scene)
	_ = leave
	var first gitSnapshot
	if rec := call(env.h, http.MethodGet, "/api/git-sandbox", "", boss); rec.Code != 200 || json.Unmarshal(rec.Body.Bytes(), &first) != nil {
		t.Fatalf("GET: %d %s", rec.Code, rec.Body)
	}
	wantProps := `{"console":[{"level":"error","src":"app.js:14","text":"Uncaught TypeError: Cannot read properties of null (reading 'addEventListener')"}]}`
	if b, _ := json.Marshal(first.Props); string(b) != wantProps || first.Scene != browserScene || len(first.Steps) != 0 {
		t.Errorf("起始: %s %v", b, first)
	}
	if !strings.Contains(first.Status, "2.5 瀏覽器練習場") || !strings.Contains(first.Status, "還沒修好") {
		t.Errorf("起始狀態: %s", first.Status)
	}

	// console:先打開開發者工具,再切到 Console
	s := op(`{"op":"console"}`)
	if !strings.HasPrefix(s.Output, "【目前是2.5 瀏覽器練習場") || !strings.Contains(s.Output, "[error] Uncaught TypeError") || !strings.Contains(s.Output, "app.js:14") {
		t.Errorf("console: %s", s.Output)
	}
	if want := []gitStep{{"open": true}, {"tab": "console"}}; !reflect.DeepEqual(s.Steps, want) {
		t.Errorf("console steps: %v", s.Steps)
	}
	// elements:讓 AI 看得到按鈕 id
	s = op(`{"op":"elements"}`)
	if !strings.Contains(s.Output, `<button class="buy" id="cartBtn">加入購物車</button>`) || !strings.Contains(s.Output, "#cartBtn(button)") || !strings.Contains(s.Output, `<h1 class="title">本週新品</h1>`) {
		t.Errorf("elements: %s", s.Output)
	}
	if got := s.Steps[len(s.Steps)-1]; !reflect.DeepEqual(got, gitStep{"tab": "elements"}) {
		t.Errorf("elements step: %v", got)
	}
	// network:沒記錄過,會重新整理一次
	s = op(`{"op":"network"}`)
	for _, w := range []string{"app.js | 200 | script | 32100 B", "mug.jpg | 200 | jpeg | 248300 B", "products | 200 | fetch | 1620 B", "shop.example | 200 | document | 8240 B"} {
		if !strings.Contains(s.Output, w) {
			t.Errorf("network 少了 %q: %s", w, s.Output)
		}
	}
	if n := len(s.Steps); n < 2 || !reflect.DeepEqual(s.Steps[n-2:], []gitStep{{"tab": "network"}, {"reload": true}}) {
		t.Errorf("network steps: %v", s.Steps)
	}
	// 再看一次:已經有紀錄,不再重新整理
	n := len(s.Steps)
	if s = op(`{"op":"network"}`); len(s.Steps) != n || strings.Contains(s.Output, "重新整理了一次") {
		t.Errorf("network 第二次: %v %s", s.Steps, s.Output)
	}

	// eval
	s = op(`{"op":"eval","expression":"document.querySelector('#cart-btn')"}`)
	if !strings.Contains(s.Output, "< null") || !strings.Contains(s.Output, "沒有元素符合") {
		t.Errorf("eval 錯的 id: %s", s.Output)
	}
	s = op(`{"op":"eval","expression":"document.querySelector('#cartBtn')"}`)
	if !strings.Contains(s.Output, `< <button class="buy" id="cartBtn">`) {
		t.Errorf("eval 對的 id: %s", s.Output)
	}
	if got := s.Steps[len(s.Steps)-1]; !reflect.DeepEqual(got, gitStep{"run": "document.querySelector('#cartBtn')"}) {
		t.Errorf("eval step: %v", got)
	}
	if s = op(`{"op":"eval","expression":"document.querySelector('.title').textContent"}`); !strings.Contains(s.Output, "< '本週新品'") {
		t.Errorf("textContent: %s", s.Output)
	}
	stepsBefore := len(s.Steps)
	for _, ex := range []string{"alert(1)", "document.querySelector('.title').textContent = 'x'"} {
		b, _ := json.Marshal(map[string]string{"op": "eval", "expression": ex})
		if s = op(string(b)); len(s.Steps) != stepsBefore || !strings.Contains(s.Output, "不") {
			t.Errorf("不認得的指令 %q 不該送步驟: %v %s", ex, len(s.Steps), s.Output)
		}
	}

	// reload 前:錯誤還在;fix 後 console 還沒變,reload 才清空
	s = op(`{"op":"reload"}`)
	if !strings.Contains(s.Output, "[error]") || strings.Contains(s.Output, "< ") {
		t.Errorf("reload(沒修好): %s", s.Output)
	}
	s = op(`{"op":"fix"}`)
	if !strings.Contains(s.Output, "#cartBtn") {
		t.Errorf("fix: %s", s.Output)
	}
	if got := s.Steps[len(s.Steps)-1]; !reflect.DeepEqual(got, gitStep{"fix": true}) {
		t.Errorf("fix step: %v", got)
	}
	if s = op(`{"op":"console"}`); !strings.Contains(s.Output, "[error]") {
		t.Errorf("修好還沒重新整理: %s", s.Output)
	}
	n = len(s.Steps)
	if s = op(`{"op":"fix"}`); !strings.Contains(s.Output, "已經修好") || len(s.Steps) != n {
		t.Errorf("重複 fix: %s", s.Output)
	}
	s = op(`{"op":"reload"}`)
	if !strings.Contains(s.Output, "Console 是空的") || strings.Contains(s.Output, "[error]") {
		t.Errorf("fix 後 reload: %s", s.Output)
	}
	if !strings.Contains(s.Status, "已修好") || !strings.Contains(s.Status, "0 則 error") {
		t.Errorf("狀態: %s", s.Status)
	}
	// 頁面重播 steps 要得到同一個狀態:用一個新的 browserPage 照步驟走一遍
	replay := newBrowserPage()
	for i, st := range s.Steps {
		if err := replay.apply(st); err != nil {
			t.Fatalf("重播第 %d 步 %v: %v", i+1, st, err)
		}
	}
	if replay.status() != strings.TrimPrefix(s.Status, gitScenes[browserScene].header()) {
		t.Errorf("重播後的狀態不同:\n%s\n---\n%s", replay.status(), s.Status)
	}

	// 學員在頁面上的點按
	for _, c := range []struct {
		body string
		ok   bool
	}{
		{`{"op":"step","step":{"tab":"network"}}`, true},
		{`{"op":"step","step":{"request":"app.js"}}`, true},
		{`{"op":"step","step":{"request":"nope.js"}}`, false},
		{`{"op":"step","step":{"open":true}}`, false}, // 已經開著
		{`{"op":"step","step":{"open":"buy"}}`, true},
		{`{"op":"step","step":{"open":"meta"}}`, false}, // 在 <head> 裡
		{`{"op":"step","step":{"tab":"bogus"}}`, false},
		{`{"op":"step","step":{"explode":1}}`, false},
		{`{"op":"step","step":{"tab":"console","extra":1}}`, false},
		{`{"op":"step"}`, false},
		{`{"op":"git_add"}`, false},
	} {
		code, _, raw := post(scene, c.body)
		if (code == http.StatusOK) != c.ok {
			t.Errorf("%s: %d %s", c.body, code, raw)
		}
	}

	// reset:重來,頁面要從頭演(run 加一)
	run := first.Run
	s = op(`{"op":"reset"}`)
	if s.Run != run+1 || len(s.Steps) != 0 || !strings.Contains(s.Status, "還沒修好") {
		t.Errorf("reset: %+v", s)
	}
	if s = op(`{"op":"console"}`); !strings.Contains(s.Output, "[error]") {
		t.Errorf("reset 後: %s", s.Output)
	}
}

// 瀏覽器練習場和 Git 練習場互相隔離,而且操作不能對錯場景
func TestBrowserSandboxIsolation(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	post := func(query, body string) (int, string) {
		rec := call(env.h, http.MethodPost, "/api/git-sandbox/ops"+query, body, boss)
		return rec.Code, rec.Body.String()
	}
	openGitPage(t, env, boss, "?scene="+gitCourseScene)
	if code, out := post("", `{"op":"console"}`); code != http.StatusBadRequest || !strings.Contains(out, "2.5") {
		t.Errorf("git 場景用 browser 操作: %d %s", code, out)
	}
	openGitPage(t, env, boss, "?scene="+browserScene)
	if code, out := post("", `{"op":"add","path":"."}`); code != http.StatusBadRequest || !strings.Contains(out, "browser_console") {
		t.Errorf("瀏覽器場景用 git 操作: %d %s", code, out)
	}
	if code, out := post("?scene="+gitCourseScene, `{"op":"add","path":"."}`); code != http.StatusOK {
		t.Errorf("git 場景照常: %d %s", code, out)
	}
	if code, _ := post("?scene="+browserScene, `{"op":"fix"}`); code != http.StatusOK {
		t.Errorf("fix: %d", code)
	}
	// 另一個場景的狀態不受影響:瀏覽器場景修好了,git 場景的狀態裡沒有瀏覽器的東西
	var g gitSnapshot
	rec := call(env.h, http.MethodGet, "/api/git-sandbox?scene="+gitCourseScene, "", boss)
	_ = json.Unmarshal(rec.Body.Bytes(), &g)
	if strings.Contains(g.Status, "開發者工具") || len(g.Steps) != 1 {
		t.Errorf("git 場景: %+v", g)
	}
	// 另一個帳號看不到
	amy := registerCookie(t, env.h, "amy@example.com")
	if rec := call(env.h, http.MethodPost, "/api/git-sandbox/ops?scene="+browserScene, `{"op":"console"}`, amy); rec.Code != http.StatusConflict {
		t.Errorf("別的帳號: %d", rec.Code)
	}
}

// 遠端 MCP:停在 2.5 的互動區才有 browser_ 工具(加重置),git 工具不見;工具作用在瀏覽器練習場
func TestMCPBrowserTools(t *testing.T) {
	e := newOAuthEnv(t, Config{MCP: true})
	amy := e.member(t, "amy@example.com")
	_, access, _ := e.grant(t, amy)
	if text, isErr := e.tool(t, access, "browser_console", `{}`); !isErr || !strings.Contains(text, "/courses/software/2-5") {
		t.Errorf("頁面沒開: %v %s", isErr, text)
	}
	openGitPage(t, adminEnv{h: e.h}, amy, "?scene="+browserScene)
	got := e.toolNames(t, access)
	want := []string{"practice_current_lesson", "browser_console", "browser_elements", "browser_network", "browser_eval", "browser_styles", "browser_fix", "browser_reload", "git_reset_playground"}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("工具清單: %v", got)
	}
	text, isErr := e.tool(t, access, "browser_console", `{}`)
	if isErr || !strings.HasPrefix(text, "【目前是2.5 瀏覽器練習場") || !strings.Contains(text, "app.js:14") {
		t.Errorf("browser_console: %v %s", isErr, text)
	}
	if text, isErr = e.tool(t, access, "browser_eval", `{}`); !isErr || !strings.Contains(text, "expression") {
		t.Errorf("eval 缺參數: %s", text)
	}
	if text, _ = e.tool(t, access, "browser_eval", `{"expression":"document.querySelector('#cartBtn')"}`); !strings.Contains(text, "cartBtn") {
		t.Errorf("browser_eval: %s", text)
	}
	if text, isErr = e.tool(t, access, "git_status", `{}`); !isErr || !strings.Contains(text, "另一種練習場") {
		t.Errorf("git 工具在瀏覽器場景: %s", text)
	}
	e.tool(t, access, "browser_fix", `{}`)
	if text, _ = e.tool(t, access, "browser_reload", `{}`); !strings.Contains(text, "Console 是空的") {
		t.Errorf("browser_reload: %s", text)
	}
	if text, _ = e.tool(t, access, "git_reset_playground", `{}`); !strings.Contains(text, "練習場已重置") {
		t.Errorf("git_reset_playground: %s", text)
	}
	if text, _ = e.tool(t, access, "browser_console", `{}`); !strings.Contains(text, "[error]") {
		t.Errorf("重置後: %s", text)
	}
	if text, _ := e.tool(t, access, "practice_current_lesson", `{}`); !strings.Contains(text, "browser_fix") || !strings.Contains(text, "第 2.5 課") && !strings.Contains(text, "software") {
		t.Errorf("practice_current_lesson: %s", text)
	}
}

// CSS 被蓋過:styles 標出被蓋過的宣告,fix css 之後反過來,重複 fix 回錯誤,reset 還原
func TestBrowserSandboxCSS(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	openGitPage(t, env, boss, "?scene="+browserScene)
	post := func(body string) (int, gitSnapshot, string) {
		rec := call(env.h, http.MethodPost, "/api/git-sandbox/ops", body, boss)
		var s gitSnapshot
		_ = json.Unmarshal(rec.Body.Bytes(), &s)
		return rec.Code, s, rec.Body.String()
	}
	op := func(body string) gitSnapshot {
		t.Helper()
		code, s, raw := post(body)
		if code != http.StatusOK {
			t.Fatalf("%s: %d %s", body, code, raw)
		}
		return s
	}
	s := op(`{"op":"styles"}`)
	for _, w := range []string{".card h2 { /* style.css:28", "(0,1,1)", "color: #2f8a4a; (被蓋過:被 .card h2 style.css:28 蓋過,特異度 (0,1,1) 比 (0,1,0) 高)", "font-size: 24px;\n"} {
		if !strings.Contains(s.Output, w) {
			t.Errorf("styles 少了 %q:\n%s", w, s.Output)
		}
	}
	if n := len(s.Steps); n < 3 || !reflect.DeepEqual(s.Steps[n-3:], []gitStep{{"open": true}, {"tab": "elements"}, {"open": "name"}}) {
		t.Errorf("styles steps: %v", s.Steps)
	}
	for _, sel := range []string{".title", ".price", ".buy", "#cartBtn"} {
		if s = op(`{"op":"styles","selector":"` + sel + `"}`); strings.Contains(s.Output, "被蓋過:") || !strings.Contains(s.Output, "style.css:") {
			t.Errorf("%s: %s", sel, s.Output)
		}
	}
	if code, _, _ := post(`{"op":"styles","selector":".nope"}`); code != http.StatusBadRequest {
		t.Errorf("不認得的元素: %d", code)
	}
	if s = op(`{"op":"elements"}`); !strings.Contains(s.Output, "color 是 #2b2118") || !strings.Contains(s.Status, "CSS:還沒修好") {
		t.Errorf("elements: %s / %s", s.Output, s.Status)
	}

	s = op(`{"op":"fix","target":"css"}`)
	if got := s.Steps[len(s.Steps)-1]; !reflect.DeepEqual(got, gitStep{"fix": "css"}) || !strings.Contains(s.Output, ".card .name") {
		t.Errorf("fix css: %v %s", got, s.Output)
	}
	s = op(`{"op":"styles"}`)
	if !strings.Contains(s.Output, ".card .name { /* style.css:12") || !strings.Contains(s.Output, "color: #2b2118; (被蓋過:被 .card .name style.css:12 蓋過,特異度 (0,2,0) 比 (0,1,1) 高)") {
		t.Errorf("修好後:\n%s", s.Output)
	}
	if s = op(`{"op":"elements"}`); !strings.Contains(s.Output, "color 是 #2f8a4a") || !strings.Contains(s.Status, "CSS:已修好") {
		t.Errorf("修好後 elements: %s / %s", s.Output, s.Status)
	}
	// reload 不還原;重複 fix 與頁面送的 fix 都是錯誤或說明
	if s = op(`{"op":"reload"}`); !strings.Contains(s.Status, "CSS:已修好") {
		t.Errorf("reload 後: %s", s.Status)
	}
	n := len(s.Steps)
	if s = op(`{"op":"fix","target":"css"}`); len(s.Steps) != n || !strings.Contains(s.Output, "已經修好") {
		t.Errorf("重複 fix css: %s", s.Output)
	}
	if code, _, raw := post(`{"op":"step","step":{"fix":"css"}}`); code != http.StatusBadRequest || !strings.Contains(raw, "CSS 已經修好了") {
		t.Errorf("重複 step: %d %s", code, raw)
	}
	if code, _, _ := post(`{"op":"fix","target":"x"}`); code != http.StatusBadRequest {
		t.Errorf("bad target: %d", code)
	}
	// 指令有長度上限(會留在步驟與 Console 裡)
	long := "document.querySelector('" + strings.Repeat("a", browserMaxCode) + "')"
	for _, body := range []string{`{"op":"eval","expression":"` + long + `"}`, `{"op":"step","step":{"run":"` + long + `"}}`} {
		if code, _, raw := post(body); code != http.StatusBadRequest || !strings.Contains(raw, "指令太長") {
			t.Errorf("太長的指令: %d %.200s", code, raw)
		}
	}
	// js 的修好與 css 互不影響
	if s = op(`{"op":"fix"}`); !strings.Contains(s.Output, "#cartBtn") {
		t.Errorf("js fix: %s", s.Output)
	}
	s = op(`{"op":"reset"}`)
	if !strings.Contains(s.Status, "CSS:還沒修好") {
		t.Errorf("reset: %s", s.Status)
	}
	if code, _, raw := post(`{"op":"step","step":{"fix":"css"}}`); code != http.StatusOK {
		t.Errorf("reset 後頁面可再 fix css: %d %s", code, raw)
	}
}
