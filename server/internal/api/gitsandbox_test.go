package api

import (
	"bufio"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
)

// openGitPage 模擬這個帳號切到 Git 練習場頁(連上 SSE);回傳的函式是離開。
func openGitPage(t *testing.T, env adminEnv, who *http.Cookie, query ...string) func() {
	t.Helper()
	srv := httptest.NewServer(env.h)
	req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/git-sandbox/events"+strings.Join(query, ""), nil)
	req.AddCookie(who)
	res, err := http.DefaultClient.Do(req)
	if err != nil || res.StatusCode != http.StatusOK {
		t.Fatalf("開頁面: %v", err)
	}
	if line, err := bufio.NewReader(res.Body).ReadString('\n'); err != nil || line != "event: state\n" {
		t.Fatalf("第一個事件: %q %v", line, err)
	}
	var once sync.Once
	leave := func() {
		once.Do(func() {
			res.Body.Close()
			srv.Close()
		})
	}
	t.Cleanup(leave)
	return leave
}

// 雜湊要和演員 fc2-git 的 hashOf 一樣(期望值由那段 JS 算出)
func TestGitHash(t *testing.T) {
	for _, c := range []struct {
		i         int
		msg, want string
	}{{0, "建立首頁", "a241e4b"}, {3, "加上 🎉 about", "2cc893a"}} {
		if got := gitHash(c.i, c.msg); got != c.want {
			t.Errorf("gitHash(%d, %q) = %s, want %s", c.i, c.msg, got, c.want)
		}
	}
}

func TestGitSandboxAccess(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	amy := registerCookie(t, env.h, "amy@example.com")
	paths := []struct{ method, path, body string }{
		{http.MethodGet, "/api/git-sandbox", ""},
		{http.MethodPost, "/api/git-sandbox/ops", `{"op":"reset"}`},
		{http.MethodGet, "/api/git-sandbox/events", ""},
	}
	for _, p := range paths {
		if rec := call(env.h, p.method, p.path, p.body, nil); rec.Code != http.StatusUnauthorized {
			t.Errorf("訪客 %s %s: %d, want 401", p.method, p.path, rec.Code)
		}
	}
	closed := func(when string) {
		t.Helper()
		for _, p := range paths[:2] {
			if rec := call(env.h, p.method, p.path, p.body, boss); rec.Code != http.StatusConflict || !strings.Contains(rec.Body.String(), "page_not_open") {
				t.Errorf("%s %s %s: %d %s", when, p.method, p.path, rec.Code, rec.Body)
			}
		}
	}
	closed("沒開頁面")
	// 開著即時腳本頁不算
	leaveLive := openPage(t, env, boss)
	closed("只開即時腳本頁")
	leaveLive()

	leave := openGitPage(t, env, boss)
	bearer := map[string]string{"Authorization": "Bearer " + cliToken(t, env, boss), "Content-Type": "application/json"}
	if rec := callHeader(env.h, http.MethodPost, "/api/git-sandbox/ops", `{"op":"create","path":"a.txt"}`, bearer); rec.Code != http.StatusOK {
		t.Fatalf("CLI token 操作: %d %s", rec.Code, rec.Body)
	}
	if rec := call(env.h, http.MethodGet, "/api/git-sandbox", "", boss); !strings.Contains(rec.Body.String(), "a.txt") {
		t.Errorf("網站和 CLI 是同一份: %s", rec.Body)
	}
	leave()
	closed("離開後")

	// 一般會員用自己的練習場,和別人隔開;對方開著頁面不算自己的
	defer openGitPage(t, env, boss)()
	if rec := call(env.h, http.MethodGet, "/api/git-sandbox", "", amy); rec.Code != http.StatusConflict || !strings.Contains(rec.Body.String(), "/practice/git") {
		t.Errorf("自己沒開頁面: %d %s", rec.Code, rec.Body)
	}
	defer openGitPage(t, env, amy)()
	if rec := call(env.h, http.MethodGet, "/api/git-sandbox", "", amy); rec.Code != http.StatusOK || strings.Contains(rec.Body.String(), "a.txt") {
		t.Errorf("amy 看到的是自己的: %d %s", rec.Code, rec.Body)
	}
}

func TestGitSandboxOps(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	openGitPage(t, env, boss)
	var last gitSnapshot
	post := func(op, arg string) *httptest.ResponseRecorder {
		key := map[string]string{"commit": "message", "branch": "branch", "switch": "branch", "merge": "branch"}[op]
		if key == "" {
			key = "path"
		}
		body, _ := json.Marshal(map[string]string{"op": op, key: arg})
		return call(env.h, http.MethodPost, "/api/git-sandbox/ops", string(body), boss)
	}
	// ok 執行成功的操作,want 是這次新增的步驟
	ok := func(op, arg, want string) {
		t.Helper()
		before := len(last.Steps)
		if op == "reset" {
			before = 0
		}
		rec := post(op, arg)
		var s gitSnapshot
		if rec.Code != http.StatusOK || json.Unmarshal(rec.Body.Bytes(), &s) != nil {
			t.Fatalf("%s %s: %d %s", op, arg, rec.Code, rec.Body)
		}
		var added []string
		for _, st := range s.Steps[before:] {
			for k, v := range st {
				added = append(added, fmt.Sprintf("%s %v", k, v))
			}
		}
		if got := strings.Join(added, ", "); got != want {
			t.Errorf("%s %s 的步驟 = %q, want %q", op, arg, got, want)
		}
		last = s
	}
	bad := func(op, arg, want string) {
		t.Helper()
		rec := post(op, arg)
		if rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), want) {
			t.Errorf("%s %s: %d %s, want 400 含 %q", op, arg, rec.Code, rec.Body, want)
		}
	}
	has := func(wants ...string) {
		t.Helper()
		for _, w := range wants {
			if !strings.Contains(last.Status, w) {
				t.Errorf("狀態缺 %q:\n%s", w, last.Status)
			}
		}
	}

	bad("commit", "x", "暫存區是空的")
	bad("add", ".", "沒有變更")
	bad("add", "index.html", "沒有變更")
	bad("add", "nope", "沒有「nope」")
	bad("edit", "nope", "沒有「nope」")
	bad("create", "index.html", "已經存在")
	bad("create", "../x", "不是可用的檔名")
	bad("create", "", "要寫檔名")
	bad("unstage", "index.html", "暫存區沒有")
	bad("restore", "index.html", "沒有「index.html」的修改")
	bad("switch", "dev", "沒有「dev」")
	bad("switch", "main", "已經在")
	bad("merge", "main", "不能合併自己")
	bad("push", "", "不認得的操作")

	// 新檔:add 後再改、再 add,仍然是新檔
	ok("create", "about.html", "create about.html")
	has("Untracked files", "about.html")
	bad("restore", "about.html", "是新檔")
	bad("delete", "about.html", "還沒 commit 過")
	ok("add", "about.html", "add about.html")
	bad("add", "about.html", "已經在暫存區")
	ok("edit", "about.html", "change about.html")
	ok("add", ".", "create about.html, add .")
	has("new file:  about.html")
	ok("unstage", "about.html", "unstage about.html")
	has("Untracked files")
	ok("add", ".", "add .")
	bad("commit", "  ", "要寫")
	ok("commit", "加上自我介紹", "commit 加上自我介紹")
	has("working tree clean")

	// 修改、restore、刪掉又建回來、unstage 保留較新的狀態
	ok("edit", "index.html", "change index.html")
	ok("restore", "index.html", "restore index.html")
	ok("delete", "style.css", "remove style.css")
	ok("add", "style.css", "add style.css")
	has("deleted:   style.css")
	ok("create", "style.css", "change style.css")
	ok("unstage", "style.css", "unstage style.css, change style.css")
	has("modified:  style.css")
	ok("restore", "style.css", "restore style.css")

	// .gitignore
	ok("create", ".env", "create .env")
	ok("ignore", ".env", "ignore .env, create .gitignore")
	has("被 .gitignore 忽略", "Untracked files", "    .gitignore", ".gitignore 規則:.env")
	bad("add", ".env", "忽略")
	bad("ignore", ".env", "已經有")
	bad("ignore", "a*b", "只支援三種")
	ok("edit", ".env", "")                // 被忽略的檔案改了 git 看不到
	ok("ignore", "*.log", "ignore *.log") // 還沒進版控時 .gitignore 仍是新檔
	ok("create", "debug.log", "create debug.log")
	ok("ignore", "index.html", "ignore index.html")
	if !strings.Contains(last.Output, "沒有作用") {
		t.Errorf("忽略已追蹤的檔案要提醒: %s", last.Output)
	}
	bad("edit", "index.html", "已經在版控裡")
	bad("switch", "dev", "沒有「dev」")

	// 分支
	ok("branch", "feature/contact", "branch feature/contact")
	bad("branch", "feature/contact", "已經有")
	bad("merge", "main", "Already up to date")
	bad("switch", "main", "還有變更")
	ok("add", ".", "add .")
	ok("commit", "加上忽略規則", "commit 加上忽略規則")
	ok("create", "contact.html", "create contact.html")
	ok("add", ".", "add .")
	ok("commit", "加上聯絡頁", "commit 加上聯絡頁")
	ok("switch", "main", "switch main")
	if strings.Contains(last.Status, "contact.html") {
		t.Errorf("main 還沒有 contact.html:\n%s", last.Status)
	}
	bad("merge", "nope", "沒有「nope」")
	ok("merge", "feature/contact", "merge feature/contact")
	has("contact.html", "合併 feature/contact")
	bad("merge", "feature/contact", "Already up to date")

	rec := post("log", "")
	var logged gitSnapshot
	if json.Unmarshal(rec.Body.Bytes(), &logged) != nil || !strings.Contains(logged.Output, "加上聯絡頁 (feature/contact)") || !strings.Contains(logged.Output, gitHash(0, gitInitialMessage)) {
		t.Errorf("log: %s", rec.Body)
	}
	if logged.Version != last.Version {
		t.Error("log 不改版本")
	}

	ok("reset", "", "")
	if last.Run != 1 || len(last.Steps) != 0 || len(last.History) != 0 {
		t.Errorf("重置: %+v", last)
	}
	has("On branch main", "目前的檔案:index.html, style.css")
}

// 課程 0.3 的練習場:起始狀態、和練習頁分開、MCP/CLI 作用在最後開啟或點按的那一個
func TestGitSandboxCourseScene(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	if rec := call(env.h, http.MethodGet, "/api/git-sandbox/events?scene=nope", "", boss); rec.Code != http.StatusBadRequest {
		t.Errorf("不認得的場景: %d", rec.Code)
	}
	get := func(path string) gitSnapshot {
		t.Helper()
		var s gitSnapshot
		rec := call(env.h, http.MethodGet, path, "", boss)
		if rec.Code != http.StatusOK || json.Unmarshal(rec.Body.Bytes(), &s) != nil {
			t.Fatalf("%s: %d %s", path, rec.Code, rec.Body)
		}
		return s
	}
	post := func(query, body string) (int, string) {
		rec := call(env.h, http.MethodPost, "/api/git-sandbox/ops"+query, body, boss)
		return rec.Code, rec.Body.String()
	}
	course := "?scene=" + gitCourseScene
	leavePractice := openGitPage(t, env, boss)
	if code, _ := post(course, `{"op":"add","path":"."}`); code != http.StatusConflict {
		t.Errorf("只開練習頁不能點課程的: %d", code)
	}
	leaveCourse := openGitPage(t, env, boss, course)
	s := get("/api/git-sandbox") // 最後開的是課程
	if s.Scene != gitCourseScene || !strings.Contains(s.Status, "課程練習場") || !strings.Contains(s.Status, "secret-key.pem") || !strings.Contains(s.Status, "建立專案") {
		t.Fatalf("課程起始狀態: %s", s.Status)
	}
	// 面板會產生的忽略規則全部容得下,13 檔加上 .gitignore 之後還能建檔
	for _, rule := range []string{".env", "*.pem", "data/", "node_modules/", "dist/", "*.log", ".DS_Store", "app.js", "README.md"} {
		if code, body := post(course, `{"op":"ignore","path":"`+rule+`"}`); code != http.StatusOK {
			t.Fatalf("ignore %s: %d %s", rule, code, body)
		}
	}
	for _, body := range []string{`{"op":"create","path":"more.js"}`, `{"op":"add","path":"."}`, `{"op":"commit","message":"第一次"}`} {
		if code, out := post(course, body); code != http.StatusOK {
			t.Fatalf("%s: %d %s", body, code, out)
		}
	}
	if code, out := post(course, `{"op":"add","path":".env"}`); code != http.StatusBadRequest || !strings.Contains(out, "忽略") {
		t.Errorf("add 忽略的檔: %d %s", code, out)
	}
	// 在練習頁點按後,換它是使用中的;兩份互不影響
	if code, _ := post("?scene=", `{"op":"create","path":"a.txt"}`); code != http.StatusOK {
		t.Fatalf("練習頁操作: %d", code)
	}
	if s := get("/api/git-sandbox"); s.Scene != "" || strings.Contains(s.Status, "more.js") || strings.Contains(s.Status, "課程") {
		t.Errorf("練習頁: %s", s.Status)
	}
	if s := get("/api/git-sandbox" + course); !strings.Contains(s.Status, "working tree clean") || strings.Contains(s.Status, "a.txt") {
		t.Errorf("課程: %s", s.Status)
	}
	leavePractice()
	if code, out := post("", `{"op":"reset"}`); code != http.StatusOK || !strings.Contains(out, `"steps":[]`) {
		t.Errorf("重置課程: %d %s", code, out)
	}
	if s := get("/api/git-sandbox"); s.Scene != gitCourseScene || !strings.Contains(s.Status, "debug.log") {
		t.Errorf("重置後: %s", s.Status)
	}
	leaveCourse()
}

// 取消忽略:檔案回到工作區;規則回到上次 commit 的樣子時 .gitignore 沒有變更(和演員 fc2-git 的 unignore 一致)
func TestGitUnignore(t *testing.T) {
	r := newCourseGitRepo()
	do := func(op, arg string) string {
		t.Helper()
		_, _, out, err := r.do(gitOp{Op: op, Path: arg, Message: arg})
		if err != nil {
			t.Fatalf("%s %s: %v", op, arg, err)
		}
		return out
	}
	do("ignore", "*.log")
	if out := do("unignore", "*.log"); !strings.Contains(out, "1 個檔案") || len(r.ignored) != 0 || strings.Contains(r.status(), ".gitignore") {
		t.Errorf("移除唯一的規則: %s\n%s", out, r.status())
	}
	if _, _, _, err := r.do(gitOp{Op: "unignore", Path: "*.log"}); err == nil {
		t.Error("沒有的規則要擋下")
	}
	do("ignore", ".env")
	do("add", ".gitignore")
	do("commit", "忽略 .env")
	do("unignore", ".env")
	if f, ok := gitFind(r.work, ".gitignore"); !ok || f.St != "M" {
		t.Errorf("存過之後移除是修改:\n%s", r.status())
	}
	do("ignore", ".env")
	if _, ok := gitFind(r.work, ".gitignore"); !ok {
		t.Error("ignore 仍照原本的行為標成修改")
	}
}

// 撤銷最新的 commit:檔案放回暫存區、規則退回、再 commit 的 id 和演員一樣(演員留著 gone 的 commit)
func TestGitDrop(t *testing.T) {
	r := newCourseGitRepo()
	do := func(op, arg string) {
		t.Helper()
		if _, _, _, err := r.do(gitOp{Op: op, Path: arg, Message: arg}); err != nil {
			t.Fatalf("%s %s: %v", op, arg, err)
		}
	}
	before := len(r.commits)
	do("ignore", "*.log")
	do("add", ".gitignore")
	do("commit", "擋掉紀錄檔")
	tip := r.branches[r.head]
	do("drop", "")
	if len(r.commits) != before || r.branches[r.head] == tip {
		t.Errorf("commit 沒撤銷: %d 個, tip %s", len(r.commits), r.branches[r.head])
	}
	if _, ok := gitFind(r.stage, ".gitignore"); !ok {
		t.Errorf(".gitignore 應該回到暫存區: %v", r.stage)
	}
	if strings.Contains(strings.Join(r.savedRules, ","), "*.log") {
		t.Errorf("存進版控的規則要退回: %v", r.savedRules)
	}
	do("commit", "擋掉紀錄檔")
	if r.branches[r.head] == tip {
		t.Errorf("撤銷後再 commit,編號要接著算(跟演員一樣),不該和被撤銷的相同")
	}
}
