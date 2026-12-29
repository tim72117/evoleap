package api

import (
	"fmt"
	"maps"
	"net/http"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf16"
	"unicode/utf8"

	"github.com/tim72117/evoleap/internal/store"
)

// Git 練習場(原型):使用者在自己的 AI 工具裡透過 MCP「模擬」操作 git,網站的 /practice/git
// 用舞台演員 fc2-git(web/src/live/actors/fc2-git/actor.ts)即時演出。完全是記憶體裡的模擬,不碰任何檔案、不執行 git。
// 登入的會員都能用,每個帳號的每個場景(gitScenes:/practice/git 的練習場、課程 0.3 的練習場)各一份、互相隔離;
// 這個帳號要正切在頁面上(SSE 連著)才能讀、操作。兩種頁面同時連著時,不指定場景的操作(MCP)作用在
// 「最後開啟、切回或在上面點按」的那一個。
// MCP 有兩種:遠端的 /mcp(mcp.go,OAuth)與 evoleap mcp(stdio,走下面的 HTTP API),工具定義共用 internal/gittools。
//
// 狀態分兩層:gitRepo.apply 逐字照抄演員的 apply(頁面重播 steps 一定得到同樣的畫面);各個操作(gitRepo.do)
// 在送步驟前做比演員更嚴格的檢查(例如檔案存不存在),只送演得出來、也符合 git 語意的步驟。改演員的 apply 時這裡要跟著改。
// 只記「哪些檔案存在」,不記內容,所以合併不會有衝突。
//
// 網頁用 ?scene= 指定場景(不寫的 events 是練習頁);不寫 scene 的讀取與操作作用在目前使用中的場景。
//
//   GET  /api/git-sandbox         目前的狀態:給舞台的 props、steps,以及像 git status 的文字
//   POST /api/git-sandbox/ops     {"op": "add", "path": "…"},op 與參數見 gitRepo.do;op=reset 重置、log 看紀錄
//   GET  /api/git-sandbox/events  SSE:連上時先送目前狀態,之後每次操作送一次(event: state)

const (
	gitMaxFiles    = 24
	gitMaxCommits  = 16
	gitMaxBranches = 4
	gitMaxRules    = 16
	gitMaxSteps    = 300
	gitMaxName     = 40
	gitMaxMessage  = 60
)

type gitFile struct{ Name, St string } // St:M 修改、U 新檔、D 刪除(同演員)

type gitCommit struct {
	ID, Msg, Branch string
	Parents         []string
	Tree            map[string]bool // 這個 commit 裡有哪些檔案
	Files           []gitFile       // commit 時暫存區的檔案(撤銷時放回暫存區)
	PrevRules       []string        // commit 前最後一次 commit 進去的規則(撤銷時退回)
}

type gitRepo struct {
	work, stage    []gitFile
	ignored, rules []string
	savedRules     []string // 最後一次 commit 進去的 .gitignore 規則(同演員的 savedRules)
	commits        []gitCommit
	gone           int               // 撤銷掉的 commit 數:演員留著它們(標成 gone),所以新 commit 的編號要把它們算進去,id 才會和演員一樣
	branches       map[string]string // 分支 → 最後一個 commit 的 id
	order          []string
	head           string
}

// gitStep 是演員 fc2-git 的一步,例如 {"add": "."}。
type gitStep = map[string]any

const gitInitialMessage = "建立首頁"

var gitInitialFiles = []string{"index.html", "style.css"}

func newGitRepo() *gitRepo {
	r := &gitRepo{branches: map[string]string{}, order: []string{"main"}, head: "main"}
	tree := map[string]bool{}
	for _, f := range gitInitialFiles {
		tree[f] = true
	}
	r.addCommit(gitInitialMessage, tree)
	return r
}

// 課程「從做好到上線」0.3 開場的起始狀態:一個 commit「建立專案」、13 個還沒存的新檔。
// 要和資料庫腳本 launch/0.3.json 裡演員 play 的 props 相同(網頁會比對,不一樣就不連線)。
const gitCourseMessage = "建立專案"

var gitCourseFiles = []string{
	"index.html", "style.css", "app.js", "README.md", "package.json", ".env",
	"secret-key.pem", "data/app.db", "node_modules/react/index.js", "dist/bundle.js", "bin/app", "debug.log", ".DS_Store",
}

func newCourseGitRepo() *gitRepo {
	r := &gitRepo{branches: map[string]string{}, order: []string{"main"}, head: "main"}
	r.addCommit(gitCourseMessage, map[string]bool{})
	for _, name := range gitCourseFiles {
		r.work = append(r.work, gitFile{name, "U"})
	}
	return r
}

// gitScene 是一種練習場:對應的網頁與起始狀態。
type gitScene struct {
	page  string
	place mcpPlace              // 這一頁在 MCP 眼中的位置(mcplocation.go)
	label string                // 加在回給 AI 的狀態最前面;空字串不加
	repo  func() *gitRepo       // Git 練習場;瀏覽器練習場是 nil
	props func() map[string]any // 演員的起始 props(Git 練習場是 fc2-git,瀏覽器練習場是 browser 演員的 devtools 區域)
	// browser 不是 nil 的是瀏覽器練習場(browsersandbox.go):browser 演員的 devtools 區域(region:"devtools"),工具是 browser_*
	browser func() *browserPage
}

const gitCourseScene = "launch-0.3"

var gitScenes = map[string]gitScene{
	"": {
		page:  gitPagePath,
		repo:  newGitRepo,
		props: func() map[string]any { return map[string]any{"commits": []string{gitInitialMessage}} },
	},
	gitCourseScene: {
		page:  "/courses/launch/0-3",
		place: mcpPlace{"launch", "0.3"},
		label: "「從做好到上線」0.3 的課程練習場",
		repo:  newCourseGitRepo,
		props: func() map[string]any {
			work := map[string]string{}
			for _, name := range gitCourseFiles {
				work[name] = "U"
			}
			return map[string]any{"commits": []string{gitCourseMessage}, "work": work, "ignore": []string{}}
		},
	},
	browserScene: {
		page:    "/courses/software/2-5",
		place:   mcpPlace{"software", "2.5"},
		label:   "2.5 瀏覽器練習場",
		browser: newBrowserPage,
		props:   browserProps,
	},
}

func (c gitScene) labelOr(dflt string) string {
	if c.label == "" {
		return dflt
	}
	return c.label
}

// header 是回給 AI 的第一行,讓它知道現在操作的是哪一個練習場。
func (c gitScene) header() string {
	if c.label == "" {
		return ""
	}
	if c.browser != nil {
		return fmt.Sprintf("【目前是%s(%s):模擬的網頁「小森選物」和它的開發者工具,不會執行真的 JavaScript,也不碰任何檔案】\n", c.label, c.page)
	}
	return fmt.Sprintf("【目前操作的是%s(%s),和 %s 的練習場分開保存】\n", c.label, c.page, gitPagePath)
}

// gitHash 和演員的 hashOf 算出一樣的短雜湊,Claude 看到的和畫面上的相同。
func gitHash(i int, msg string) string {
	h := uint32(2166136261) ^ uint32(i*7919)
	for _, ch := range msg {
		u := uint32(ch)
		if ch > 0xFFFF {
			hi, _ := utf16.EncodeRune(ch)
			u = uint32(hi)
		}
		h = (h ^ u) * 16777619
	}
	return fmt.Sprintf("%08x", h)[:7]
}

func (r *gitRepo) addCommit(msg string, tree map[string]bool, extraParent ...string) gitCommit {
	var parents []string
	if tip := r.branches[r.head]; tip != "" {
		parents = append(parents, tip)
	}
	parents = append(parents, extraParent...)
	c := gitCommit{ID: gitHash(len(r.commits)+r.gone, msg), Msg: msg, Branch: r.head, Parents: parents, Tree: tree}
	r.commits = append(r.commits, c)
	r.branches[r.head] = c.ID
	return c
}

func (r *gitRepo) commit(id string) gitCommit {
	i := slices.IndexFunc(r.commits, func(c gitCommit) bool { return c.ID == id })
	if i < 0 {
		return gitCommit{}
	}
	return r.commits[i]
}

func (r *gitRepo) tree() map[string]bool { return r.commit(r.branches[r.head]).Tree }

// ancestors 是從 id 往回走得到的所有 commit(含自己)。
func (r *gitRepo) ancestors(id string) map[string]bool {
	seen := map[string]bool{}
	queue := []string{id}
	for len(queue) > 0 {
		x := queue[0]
		queue = queue[1:]
		if x == "" || seen[x] {
			continue
		}
		seen[x] = true
		queue = append(queue, r.commit(x).Parents...)
	}
	return seen
}

func gitFind(list []gitFile, name string) (gitFile, bool) {
	i := slices.IndexFunc(list, func(f gitFile) bool { return f.Name == name })
	if i < 0 {
		return gitFile{}, false
	}
	return list[i], true
}

func gitWithout(list []gitFile, name string) []gitFile {
	return slices.DeleteFunc(slices.Clone(list), func(f gitFile) bool { return f.Name == name })
}

func gitMatches(rule, name string) bool {
	if strings.HasSuffix(rule, "/") {
		return strings.HasPrefix(name, rule) || name == strings.TrimSuffix(rule, "/")
	}
	if strings.HasPrefix(rule, "*.") {
		return strings.HasSuffix(name, rule[1:])
	}
	return name == rule || strings.HasSuffix(name, "/"+rule)
}

func (r *gitRepo) isIgnoredBy(name string) bool {
	return slices.ContainsFunc(r.rules, func(rule string) bool { return gitMatches(rule, name) })
}

// putWork 同演員的 putWork。
func (r *gitRepo) putWork(name, st string) {
	if r.isIgnoredBy(name) {
		if !slices.Contains(r.ignored, name) {
			r.ignored = append(r.ignored, name)
		}
		return
	}
	for i, f := range r.work {
		if f.Name == name {
			if f.St != "U" {
				r.work[i].St = st
			}
			return
		}
	}
	r.work = append(r.work, gitFile{name, st})
}

// apply 同演員 fc2-git 的 apply(只含這裡會用到的動作);呼叫前要先檢查過,這裡不再擋。
func (r *gitRepo) apply(kind, v string) {
	switch kind {
	case "change":
		r.putWork(v, "M")
	case "create":
		r.putWork(v, "U")
	case "remove":
		r.putWork(v, "D")
	case "add":
		pick := r.work
		if v != "." {
			f, _ := gitFind(r.work, v)
			pick = []gitFile{f}
		}
		pick = slices.Clone(pick)
		for _, f := range pick {
			r.stage = gitWithout(r.stage, f.Name)
		}
		for _, f := range pick {
			r.work = gitWithout(r.work, f.Name)
		}
		r.stage = append(r.stage, pick...)
	case "unstage":
		f, _ := gitFind(r.stage, v)
		r.stage = gitWithout(r.stage, v)
		r.work = append(gitWithout(r.work, v), f)
	case "commit":
		tree := maps.Clone(r.tree())
		for _, f := range r.stage {
			if f.St == "D" {
				delete(tree, f.Name)
			} else {
				tree[f.Name] = true
			}
		}
		prev := slices.Clone(r.savedRules)
		r.addCommit(v, tree)
		r.commits[len(r.commits)-1].Files, r.commits[len(r.commits)-1].PrevRules = slices.Clone(r.stage), prev
		if _, ok := gitFind(r.stage, ".gitignore"); ok {
			r.savedRules = slices.Clone(r.rules)
		}
		r.stage = nil
	case "drop":
		// 撤銷最新的 commit,檔案放回暫存區(像 git reset --soft HEAD~1);v 是那個 commit 的 id
		tip := r.commit(v)
		parent := ""
		if len(tip.Parents) > 0 {
			parent = tip.Parents[0]
		}
		r.commits = slices.DeleteFunc(slices.Clone(r.commits), func(c gitCommit) bool { return c.ID == v })
		r.gone++
		r.branches[r.head] = parent
		for _, f := range tip.Files {
			if _, ok := gitFind(r.stage, f.Name); !ok {
				r.stage = append(r.stage, f)
			}
		}
		r.savedRules = slices.Clone(tip.PrevRules)
	case "restore":
		r.work = gitWithout(r.work, v)
	case "ignore":
		r.rules = append(r.rules, v)
		var moved []string
		for _, f := range r.work {
			if f.St == "U" && gitMatches(v, f.Name) {
				moved = append(moved, f.Name)
			}
		}
		for _, name := range moved {
			r.work = gitWithout(r.work, name)
		}
		r.ignored = append(r.ignored, moved...)
		r.putWork(".gitignore", "M")
	case "unignore":
		r.rules = slices.DeleteFunc(slices.Clone(r.rules), func(x string) bool { return x == v })
		var still, back []string
		for _, name := range r.ignored {
			if r.isIgnoredBy(name) {
				still = append(still, name)
			} else {
				back = append(back, name)
			}
		}
		r.ignored = still
		for _, name := range back {
			r.work = append(r.work, gitFile{name, "U"})
		}
		// 規則回到上次 commit 的樣子:.gitignore 沒有變更了
		if len(r.rules) == len(r.savedRules) && !slices.ContainsFunc(r.rules, func(x string) bool { return !slices.Contains(r.savedRules, x) }) {
			r.work, r.stage = gitWithout(r.work, ".gitignore"), gitWithout(r.stage, ".gitignore")
		} else {
			r.putWork(".gitignore", "M")
		}
	case "branch":
		r.branches[v] = r.branches[r.head]
		r.order = append(r.order, v)
		r.head = v
	case "switch":
		r.head = v
	case "merge":
		ours, theirs := r.branches[r.head], r.branches[v]
		mine, other := r.ancestors(ours), r.ancestors(theirs)
		// 共同祖先取最新的一個;對方在那之後新增、刪除的檔案套到我方
		var base map[string]bool
		for _, c := range r.commits {
			if mine[c.ID] && other[c.ID] {
				base = c.Tree
			}
		}
		tree, their := maps.Clone(r.tree()), r.commit(theirs).Tree
		for name := range their {
			if !base[name] {
				tree[name] = true
			}
		}
		for name := range base {
			if !their[name] {
				delete(tree, name)
			}
		}
		r.addCommit("合併 "+v, tree, theirs)
	}
}

// files 是目前資料夾裡看得到的檔案(含被忽略的),照名稱排。
func (r *gitRepo) files() []string {
	set := maps.Clone(r.tree())
	for _, list := range [][]gitFile{r.stage, r.work} { // 工作區的狀態蓋過暫存區
		for _, f := range list {
			set[f.Name] = f.St != "D"
		}
	}
	for _, name := range r.ignored {
		set[name] = true
	}
	var out []string
	for name, ok := range set {
		if ok {
			out = append(out, name)
		}
	}
	slices.Sort(out)
	return out
}

func (r *gitRepo) exists(name string) bool { return slices.Contains(r.files(), name) }

// known 是 git 認得這個檔案(commit 過,或已經在暫存區)。
func (r *gitRepo) known(name string) bool {
	if r.tree()[name] {
		return true
	}
	f, ok := gitFind(r.stage, name)
	return ok && f.St != "D"
}

func (r *gitRepo) dirty() bool { return len(r.work) > 0 || len(r.stage) > 0 }

// errGit 是操作不合規則(400);訊息給 AI 看,要能照著修正。
type errGit struct{ msg string }

func (e errGit) Error() string { return e.msg }

func badGit(format string, a ...any) error { return errGit{fmt.Sprintf(format, a...)} }

type gitOp struct {
	Op      string `json:"op"`
	Path    string `json:"path"`
	Message string `json:"message"`
	Branch  string `json:"branch"`
	// 瀏覽器練習場:eval 的程式碼;step 是網頁上學員點按的一步(browsersandbox.go)
	Expression string         `json:"expression"`
	Selector   string         `json:"selector"` // browser_styles 的元素,預設 .name
	Target     string         `json:"target"`   // browser_fix:js(預設)或 css
	Step       map[string]any `json:"step"`
}

func gitCheckText(s, what string, max int) error {
	switch {
	case s == "":
		return badGit("要寫%s", what)
	case utf8.RuneCountInString(s) > max:
		return badGit("%s太長(上限 %d 個字)", what, max)
	case strings.IndexFunc(s, unicode.IsControl) >= 0:
		return badGit("%s不能有換行或控制字元", what)
	}
	return nil
}

func gitCheckPath(p string) error {
	if err := gitCheckText(p, "檔名(path)", gitMaxName); err != nil {
		return err
	}
	if strings.IndexFunc(p, unicode.IsSpace) >= 0 || strings.ContainsAny(p, `\*?:`) || strings.HasPrefix(p, "/") || strings.HasPrefix(p, "-") ||
		slices.ContainsFunc(strings.Split(p, "/"), func(s string) bool { return s == "" || s == "." || s == ".." || s == ".git" }) {
		return badGit("「%s」不是可用的檔名:用相對路徑,例如 index.html、src/app.js,不能有空白或 * ? : \\", p)
	}
	return nil
}

// do 檢查並執行一個操作,回傳要給舞台演的步驟、模擬的指令與結果訊息。檢查沒過時狀態不變。
func (r *gitRepo) do(o gitOp) (steps []gitStep, command, output string, err error) {
	run := func(kind, v string) {
		r.apply(kind, v)
		steps = append(steps, gitStep{kind: v})
	}
	p := o.Path
	fail := func(format string, a ...any) ([]gitStep, string, string, error) {
		return nil, "", "", badGit(format, a...)
	}
	switch o.Op {
	case "create", "edit", "delete":
		if err := gitCheckPath(p); err != nil {
			return nil, "", "", err
		}
		command = map[string]string{"create": "建立檔案 ", "edit": "修改檔案 ", "delete": "刪除檔案 "}[o.Op] + p
		ignored := slices.Contains(r.ignored, p)
		if o.Op == "create" && r.exists(p) {
			return fail("「%s」已經存在,要改內容請用 git_edit_file", p)
		}
		if o.Op != "create" && !r.exists(p) {
			return fail("沒有「%s」這個檔案;目前的檔案:%s", p, strings.Join(r.files(), "、"))
		}
		if r.isIgnoredBy(p) && r.known(p) {
			return fail("「%s」已經在版控裡,.gitignore 對它沒有作用;練習場演不出這個情況,不支援再改它(用 git_reset_playground 重來,先加忽略規則再建立檔案)", p)
		}
		if o.Op == "create" && !r.tree()[p] && len(r.files()) >= gitMaxFiles {
			return fail("練習場最多 %d 個檔案;用 git_reset_playground 重來", gitMaxFiles)
		}
		switch o.Op {
		case "create":
			if r.tree()[p] { // 刪掉後又建回來:git 看到的是修改
				run("change", p)
			} else {
				run("create", p)
			}
			if r.isIgnoredBy(p) {
				return steps, command, "建立了 " + p + ";它符合 .gitignore 規則,git 會忽略它", nil
			}
		case "edit":
			if ignored {
				return nil, command, "改了 " + p + ";它被 .gitignore 忽略,git 看不到變更", nil
			}
			if r.known(p) {
				run("change", p)
			} else {
				run("create", p)
			}
		case "delete":
			if ignored {
				return fail("「%s」是被忽略的檔案,練習場不支援刪除它", p)
			}
			if !r.tree()[p] {
				return fail("「%s」還沒 commit 過,練習場不支援刪除新檔", p)
			}
			run("remove", p)
		}
		return steps, command, "完成:" + command, nil

	case "add":
		command = "git add " + p
		if p == "." {
			if len(r.work) == 0 {
				return fail("add:工作區沒有變更")
			}
		} else {
			if err := gitCheckPath(p); err != nil {
				return nil, "", "", err
			}
			if _, ok := gitFind(r.work, p); !ok {
				switch _, staged := gitFind(r.stage, p); {
				case slices.Contains(r.ignored, p):
					return fail("add:「%s」被 .gitignore 忽略", p)
				case staged:
					return fail("add:「%s」已經在暫存區,沒有新的變更", p)
				case r.exists(p):
					return fail("add:「%s」沒有變更", p)
				}
				return fail("add:沒有「%s」這個檔案", p)
			}
		}
		// 已經 add 過的新檔又改過:先標回新檔,進暫存區才會是「新檔」而不是「修改」
		for _, f := range slices.Clone(r.work) {
			if (p == "." || f.Name == p) && f.St == "M" && !r.tree()[f.Name] && !r.isIgnoredBy(f.Name) {
				run("create", f.Name)
			}
		}
		run("add", p)
		return steps, command, "已放進暫存區", nil

	case "unstage":
		command = "git restore --staged " + p
		staged, ok := gitFind(r.stage, p)
		if !ok {
			return fail("unstage:暫存區沒有「%s」", p)
		}
		want := staged.St
		if f, ok := gitFind(r.work, p); ok {
			want = f.St
		}
		if !r.tree()[p] {
			want = "U"
		}
		run("unstage", p)
		if f, _ := gitFind(r.work, p); f.St != want && !r.isIgnoredBy(p) {
			run(map[string]string{"M": "change", "U": "create", "D": "remove"}[want], p)
		}
		return steps, command, "已從暫存區拿回工作區", nil

	case "drop":
		command = "撤銷最新的 commit(像 git reset --soft HEAD~1)"
		tip := r.commit(r.branches[r.head])
		if tip.ID == "" {
			return fail("drop:目前分支沒有 commit")
		}
		if len(tip.Parents) > 1 {
			return fail("drop:最新的是合併 commit,這裡不能撤銷")
		}
		run("drop", tip.ID)
		return steps, command, fmt.Sprintf("已撤銷「%s」,檔案放回暫存區", tip.Msg), nil

	case "restore":
		command = "git restore " + p
		f, ok := gitFind(r.work, p)
		if !ok {
			return fail("restore:工作區沒有「%s」的修改", p)
		}
		if f.St == "U" || !r.known(p) {
			return fail("restore:「%s」是新檔,restore 救不回(還沒存進版控)", p)
		}
		run("restore", p)
		return steps, command, "已丟掉工作區的修改", nil

	case "commit":
		msg := strings.TrimSpace(o.Message)
		command = fmt.Sprintf("git commit -m %q", msg)
		if len(r.stage) == 0 {
			return fail("commit:暫存區是空的,先用 git_add")
		}
		if err := gitCheckText(msg, " commit 訊息(message)", gitMaxMessage); err != nil {
			return nil, "", "", err
		}
		if len(r.commits) >= gitMaxCommits {
			return fail("練習場最多 %d 個 commit;用 git_reset_playground 重來", gitMaxCommits)
		}
		n := len(r.stage)
		run("commit", msg)
		return steps, command, fmt.Sprintf("[%s %s] %s(%d 個檔案)", r.head, r.branches[r.head], msg, n), nil

	case "ignore":
		rule := strings.TrimSpace(p)
		command = "在 .gitignore 加上 " + rule
		plain := strings.TrimSuffix(strings.TrimPrefix(rule, "*."), "/")
		if err := gitCheckPath(plain); err != nil || (strings.HasPrefix(rule, "*.") && strings.HasSuffix(rule, "/")) {
			return fail("忽略規則只支援三種:完整檔名(.env)、以 / 結尾的資料夾(node_modules/)、*.副檔名(*.log)")
		}
		if slices.Contains(r.rules, rule) {
			return fail("ignore:.gitignore 已經有「%s」", rule)
		}
		if gitMatches(rule, ".gitignore") {
			return fail("ignore:練習場不支援忽略 .gitignore 本身")
		}
		if len(r.rules) >= gitMaxRules {
			return fail("練習場最多 %d 條忽略規則", gitMaxRules)
		}
		run("ignore", rule)
		if f, _ := gitFind(r.work, ".gitignore"); f.St == "M" && !r.known(".gitignore") {
			run("create", ".gitignore") // 第一次建立 .gitignore 是新檔
		}
		output = "已加進 .gitignore(.gitignore 本身有變更,記得 add、commit)"
		for _, name := range r.files() {
			if gitMatches(rule, name) && r.known(name) {
				output += ";注意:" + name + " 已經在版控裡,忽略規則對它沒有作用"
			}
		}
		return steps, command, output, nil

	case "unignore":
		rule := strings.TrimSpace(p)
		command = "從 .gitignore 移除 " + rule
		if !slices.Contains(r.rules, rule) {
			return fail("unignore:.gitignore 裡沒有「%s」;目前的規則:%s", rule, strings.Join(r.rules, "、"))
		}
		before := len(r.ignored)
		run("unignore", rule)
		return steps, command, fmt.Sprintf("已移除 %s,%d 個檔案不再被忽略", rule, before-len(r.ignored)), nil

	case "branch", "switch", "merge":
		name := o.Branch
		if o.Op == "branch" {
			command = "git switch -c " + name
		} else {
			command = "git " + o.Op + " " + name
		}
		if err := gitCheckPath(name); err != nil {
			return fail("要寫可用的分支名稱(branch),例如 feature/contact")
		}
		_, has := r.branches[name]
		switch o.Op {
		case "branch":
			if has {
				return fail("branch:已經有「%s」這個分支,要切過去請用 git_switch", name)
			}
			if len(r.order) >= gitMaxBranches {
				return fail("練習場最多 %d 個分支", gitMaxBranches)
			}
			run("branch", name)
			return steps, command, "開了分支 " + name + " 並切過去", nil
		case "switch":
			if !has {
				return fail("switch:沒有「%s」這個分支;現有分支:%s", name, strings.Join(r.order, "、"))
			}
			if name == r.head {
				return fail("switch:已經在「%s」", name)
			}
			if r.dirty() {
				return fail("switch:工作區或暫存區還有變更,先 commit 再切換")
			}
			run("switch", name)
			return steps, command, "切到分支 " + name, nil
		}
		if !has {
			return fail("merge:沒有「%s」這個分支;現有分支:%s", name, strings.Join(r.order, "、"))
		}
		if name == r.head {
			return fail("merge:不能合併自己(先 git_switch 到要接收變更的分支)")
		}
		if r.ancestors(r.branches[r.head])[r.branches[name]] {
			return fail("merge:Already up to date,「%s」沒有 %s 還沒有的 commit", name, r.head)
		}
		if r.dirty() {
			return fail("merge:工作區或暫存區還有變更,先 commit 再合併")
		}
		if len(r.commits) >= gitMaxCommits {
			return fail("練習場最多 %d 個 commit;用 git_reset_playground 重來", gitMaxCommits)
		}
		run("merge", name)
		return steps, command, fmt.Sprintf("把 %s 合併進 %s(多一個合併 commit %s)", name, r.head, r.branches[r.head]), nil
	}
	return fail("不認得的操作:%q", o.Op)
}

var gitLabels = map[string]string{"M": "modified:  ", "U": "new file:  ", "D": "deleted:   "}

// status 是像 git status 的文字,另外附上練習場才需要的資訊(有哪些檔案、分支、忽略規則)。
func (r *gitRepo) status() string {
	var b strings.Builder
	fmt.Fprintf(&b, "On branch %s\n", r.head)
	section := func(title string, lines []string) {
		if len(lines) == 0 {
			return
		}
		fmt.Fprintf(&b, "\n%s\n", title)
		for _, l := range lines {
			fmt.Fprintf(&b, "    %s\n", l)
		}
	}
	var staged, changed, untracked []string
	for _, f := range r.stage {
		staged = append(staged, gitLabels[f.St]+f.Name)
	}
	for _, f := range r.work {
		if f.St == "U" {
			untracked = append(untracked, f.Name)
		} else {
			changed = append(changed, gitLabels[f.St]+f.Name)
		}
	}
	section("Changes to be committed(暫存區):", staged)
	section("Changes not staged for commit(工作區):", changed)
	section("Untracked files(工作區的新檔):", untracked)
	if !r.dirty() {
		b.WriteString("nothing to commit, working tree clean\n")
	}
	section("被 .gitignore 忽略:", r.ignored)
	fmt.Fprintf(&b, "\n目前的檔案:%s\n", strings.Join(r.files(), ", "))
	if len(r.rules) > 0 {
		fmt.Fprintf(&b, ".gitignore 規則:%s\n", strings.Join(r.rules, ", "))
	}
	var branches []string
	for _, name := range r.order {
		if name == r.head {
			name = "* " + name
		}
		branches = append(branches, name)
	}
	fmt.Fprintf(&b, "分支:%s\n最後一個 commit:%s %s\n", strings.Join(branches, ", "), r.branches[r.head], r.commit(r.branches[r.head]).Msg)
	return b.String()
}

// log 是目前分支走得到的 commit,新的在前。
func (r *gitRepo) log() string {
	reach := r.ancestors(r.branches[r.head])
	var lines []string
	for _, c := range slices.Backward(r.commits) {
		if !reach[c.ID] {
			continue
		}
		line := c.ID + " " + c.Msg
		var at []string
		for _, name := range r.order {
			if r.branches[name] == c.ID {
				at = append(at, name)
			}
		}
		if len(at) > 0 {
			line += " (" + strings.Join(at, ", ") + ")"
		}
		lines = append(lines, line)
	}
	return strings.Join(lines, "\n")
}

// gitSandbox 是一位使用者在一個場景的練習場。
type gitSandbox struct {
	scene   string
	seen    uint64       // 最後一次有頁面連上或在頁面上操作的順序;大的是目前使用中的
	repo    *gitRepo     // Git 練習場
	browser *browserPage // 瀏覽器練習場(和 repo 只有一個不是 nil)
	version int
	run     int // 重置次數:頁面據此知道要從頭演
	steps   []gitStep
	history []string
	subs    map[chan gitSnapshot]struct{}
	used    time.Time // 最後一次操作或頁面離開,清理閒置的用
	// 最後呼叫工具的 AI 軟體(自報名稱,只供顯示)
	operator   string
	operatedAt time.Time
}

// gitOperatorIdle 是 AI 軟體多久沒呼叫工具後,網頁回到一般狀態。
const gitOperatorIdle = 30 * time.Second

type gitOperator struct {
	Name     string `json:"name"` // 空字串代表不知道是哪個軟體
	RemainMs int64  `json:"remainMs"`
}

type gitSnapshot struct {
	Scene    string         `json:"scene"`
	Version  int            `json:"version"`
	Run      int            `json:"run"`
	Props    map[string]any `json:"props"`
	Steps    []gitStep      `json:"steps"`
	History  []string       `json:"history"`
	Status   string         `json:"status"`
	Operator *gitOperator   `json:"operator,omitempty"`
	// Output 只在 POST 的回應:這次操作的結果
	Output string `json:"output,omitempty"`
}

func (d *gitSandbox) snapshot() gitSnapshot {
	var op *gitOperator
	if remain := gitOperatorIdle - time.Since(d.operatedAt); !d.operatedAt.IsZero() && remain > 0 {
		op = &gitOperator{Name: d.operator, RemainMs: remain.Milliseconds()}
	}
	return gitSnapshot{
		Operator: op,
		Scene:    d.scene, Version: d.version, Run: d.run,
		Props:   gitScenes[d.scene].props(),
		Steps:   append([]gitStep{}, d.steps...),
		History: append([]string{}, d.history...), Status: gitScenes[d.scene].header() + d.status(),
	}
}

func (d *gitSandbox) status() string {
	if d.browser != nil {
		return d.browser.status()
	}
	return d.repo.status()
}

// reset 回到場景一開始的樣子。
func (d *gitSandbox) reset() {
	sc := gitScenes[d.scene]
	d.repo, d.browser, d.steps, d.history = nil, nil, nil, nil
	if sc.browser != nil {
		d.browser = sc.browser()
	} else {
		d.repo = sc.repo()
	}
	d.run++
}

// isBrowserScene:這個場景是不是瀏覽器練習場。
func isBrowserScene(scene string) bool { return gitScenes[scene].browser != nil }

// gitSandboxes 只放記憶體,重啟就沒了(同即時腳本)。份數有上限,沒有頁面連著又太久沒用的會清掉。
type gitSandboxes struct {
	mu   sync.Mutex
	docs map[gitKey]*gitSandbox
	seq  uint64
	// 課頁回報的位置(mcplocation.go)與開著的 MCP 串流數(mcpstream.go)
	pages   map[string]map[string]*presence
	streams map[string]int
}

type gitKey struct{ user, scene string }

const (
	gitMaxSandboxes = 200
	gitMaxPages     = 8 // 同一帳號同時連著的頁面數(所有場景合計)
	gitIdleTTL      = 2 * time.Hour
	gitPagePath     = "/practice/git"
)

func newGitSandboxes() *gitSandboxes {
	return &gitSandboxes{docs: map[gitKey]*gitSandbox{}, pages: map[string]map[string]*presence{}, streams: map[string]int{}}
}

// doc 取得(沒有就建立)一位使用者在某個場景的練習場;呼叫端要拿著鎖。建立前清掉閒置的,
// 到上限時丟掉最久沒用、沒有頁面連著的;全部都有人在用時回 nil。
func (g *gitSandboxes) doc(userID, scene string) *gitSandbox {
	now := time.Now()
	key := gitKey{userID, scene}
	d := g.docs[key]
	if d == nil {
		var oldest gitKey
		for id, x := range g.docs {
			switch {
			case len(x.subs) > 0:
			case now.Sub(x.used) > gitIdleTTL:
				delete(g.docs, id)
			case g.docs[oldest] == nil || x.used.Before(g.docs[oldest].used):
				oldest = id
			}
		}
		if len(g.docs) >= gitMaxSandboxes {
			if g.docs[oldest] == nil {
				return nil
			}
			delete(g.docs, oldest)
		}
		d = &gitSandbox{scene: scene, subs: map[chan gitSnapshot]struct{}{}}
		if b := gitScenes[scene].browser; b != nil {
			d.browser = b()
		} else {
			d.repo = gitScenes[scene].repo()
		}
		g.docs[key] = d
	}
	d.used = now
	return d
}

var errGitFull = errGit{"練習場目前使用人數太多,請稍後再試"}

// do 執行一個操作;fromPage 是網頁上的點按(這個場景變成使用中)。
func (g *gitSandboxes) do(userID, scene string, o gitOp, fromPage bool) (gitSnapshot, error) {
	g.mu.Lock()
	defer g.mu.Unlock()
	d := g.doc(userID, scene)
	if d == nil {
		return gitSnapshot{}, errGitFull
	}
	if fromPage {
		g.seq++
		d.seen = g.seq
	}
	if isBrowserOp(o.Op) != (d.browser != nil) && o.Op != "reset" {
		if d.browser != nil {
			return gitSnapshot{}, badGit("目前連著的是%s,不能用 git 的操作。這裡的工具是 browser_console、browser_elements、browser_network、browser_styles、browser_eval、browser_fix、browser_reload", gitScenes[scene].label)
		}
		return gitSnapshot{}, badGit("目前連著的是 Git 練習場,不是「%s」(%s)。要用 browser_ 的工具,請使用者打開那一頁", gitScenes[browserScene].label, gitScenes[browserScene].page)
	}
	switch {
	case o.Op == "log":
		snap := d.snapshot()
		snap.Output = gitScenes[scene].header() + d.repo.log()
		return snap, nil
	case o.Op == "reset":
		d.reset()
	case d.browser != nil:
		if len(d.steps) >= gitMaxSteps {
			return gitSnapshot{}, badGit("練習場操作太多次了,用 git_reset_playground 重來")
		}
		steps, command, output, err := d.browser.do(o)
		if err != nil {
			return gitSnapshot{}, err
		}
		output = gitScenes[scene].header() + output
		if len(steps) == 0 && command == "" {
			snap := d.snapshot() // 沒有任何改變(例如看不懂的指令):不用推給頁面
			snap.Output = output
			return snap, nil
		}
		d.steps = append(d.steps, steps...)
		if command != "" {
			d.history = append(d.history, command)
			if len(d.history) > 30 {
				d.history = d.history[len(d.history)-30:]
			}
		}
		return g.publish(d, output), nil
	default:
		if len(d.steps) >= gitMaxSteps {
			return gitSnapshot{}, badGit("練習場操作太多次了,用 git_reset_playground 重來")
		}
		steps, command, output, err := d.repo.do(o)
		if err != nil {
			return gitSnapshot{}, err
		}
		d.steps = append(d.steps, steps...)
		d.history = append(d.history, command)
		if len(d.history) > 30 {
			d.history = d.history[len(d.history)-30:]
		}
		return g.publish(d, output), nil
	}
	return g.publish(d, "練習場已重置"), nil
}

// operate 記下剛呼叫工具的 AI 軟體並通知頁面。
func (g *gitSandboxes) operate(userID, scene, name string) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if d := g.docs[gitKey{userID, scene}]; d != nil {
		d.operator, d.operatedAt = name, time.Now()
		g.publish(d, "")
	}
}

// publish 在鎖裡加版本並推給訂閱的頁面。
func (g *gitSandboxes) publish(d *gitSandbox, output string) gitSnapshot {
	d.version++
	snap := d.snapshot()
	for ch := range d.subs {
		select {
		case <-ch: // 頁面還沒收走舊版本:換成最新的
		default:
		}
		ch <- snap
	}
	snap.Output = output
	return snap
}

// subscribe 讓一個頁面接收推播,這個場景變成使用中;人數或這個帳號的頁面數到上限時 ok 是 false。
func (g *gitSandboxes) subscribe(userID, scene string) (ch chan gitSnapshot, first gitSnapshot, cancel func(), ok bool) {
	g.mu.Lock()
	defer g.mu.Unlock()
	pages := 0
	for key, d := range g.docs {
		if key.user == userID {
			pages += len(d.subs)
		}
	}
	if pages >= gitMaxPages {
		return nil, gitSnapshot{}, nil, false
	}
	d := g.doc(userID, scene)
	if d == nil {
		return nil, gitSnapshot{}, nil, false
	}
	g.seq++
	d.seen = g.seq
	ch = make(chan gitSnapshot, 1)
	d.subs[ch] = struct{}{}
	return ch, d.snapshot(), func() {
		g.mu.Lock()
		delete(d.subs, ch)
		d.used = time.Now()
		g.mu.Unlock()
	}, true
}

// active 是這個帳號有頁面連著的場景裡,最後開啟或點按的那一個;都沒連著回 false(不建立練習場)。
func (g *gitSandboxes) active(userID string) (string, bool) {
	g.mu.Lock()
	defer g.mu.Unlock()
	var best *gitSandbox
	for key, d := range g.docs {
		if key.user == userID && len(d.subs) > 0 && (best == nil || d.seen > best.seen) {
			best = d
		}
	}
	if best == nil {
		return "", false
	}
	return best.scene, true
}

// watching:這個帳號的這個場景有沒有頁面連著(不建立練習場)。
func (g *gitSandboxes) watching(userID, scene string) bool {
	g.mu.Lock()
	defer g.mu.Unlock()
	d := g.docs[gitKey{userID, scene}]
	return d != nil && len(d.subs) > 0
}

func (g *gitSandboxes) get(userID, scene string) gitSnapshot {
	g.mu.Lock()
	defer g.mu.Unlock()
	if d := g.doc(userID, scene); d != nil {
		return d.snapshot()
	}
	return gitSnapshot{}
}

// gitPageClosed 是頁面沒開時給 AI 看的訊息:要告訴使用者去開哪一頁。base 是網站網址(可以是空字串)。
func gitPageClosed(email, base string) string {
	return fmt.Sprintf("%s 現在沒有切在練習場:請使用者用這個帳號登入網站、打開下面其中一頁並停在那裡(課程頁要停在開頭的互動區),再試一次:\n- %s%s(Git 練習頁)\n- %s%s(課程「從做好到上線」0.3 的 Git 互動區)\n- %s%s(課程「軟體課」2.5 的瀏覽器練習場,用 browser_ 的工具)",
		email, base, gitScenes[""].page, base, gitScenes[gitCourseScene].page, base, gitScenes[browserScene].page)
}

// requireGitPage 讓練習場只在這個帳號切到對應頁面時可用,回傳要用的場景:
// 有 ?scene= 就是那一個(要正連著),沒有就是目前使用中的;fromPage 表示請求指定了場景(網頁的點按)。
func (s *Server) requireGitPage(w http.ResponseWriter, r *http.Request, user store.User) (scene string, fromPage, ok bool) {
	if fromPage = r.URL.Query().Has("scene"); fromPage {
		scene = r.URL.Query().Get("scene")
		ok = s.git.watching(user.ID, scene)
	} else {
		scene, ok = s.git.active(user.ID)
	}
	if !ok {
		writeError(w, http.StatusConflict, "page_not_open", gitPageClosed(user.Email, ""))
	}
	return scene, fromPage, ok
}

func (s *Server) handleGitGet(w http.ResponseWriter, r *http.Request, user store.User) {
	if scene, _, ok := s.requireGitPage(w, r, user); ok {
		writeJSON(w, http.StatusOK, s.git.get(user.ID, scene))
	}
}

func (s *Server) handleGitOp(w http.ResponseWriter, r *http.Request, user store.User) {
	scene, fromPage, ok := s.requireGitPage(w, r, user)
	if !ok {
		return
	}
	var op gitOp
	if !decode(w, r, &op) {
		return
	}
	snap, err := s.git.do(user.ID, scene, op, fromPage)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_git_op", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, snap)
}

func (s *Server) handleGitEvents(w http.ResponseWriter, r *http.Request, user store.User) {
	flusher, ok := w.(http.Flusher)
	if !ok {
		writeError(w, http.StatusInternalServerError, "internal", "不支援即時推播")
		return
	}
	scene := r.URL.Query().Get("scene")
	if _, known := gitScenes[scene]; !known {
		writeError(w, http.StatusBadRequest, "unknown_scene", "沒有這個練習場")
		return
	}
	ch, first, cancel, ok := s.git.subscribe(user.ID, scene)
	if !ok {
		writeError(w, http.StatusTooManyRequests, "too_many_pages", "同時開著的練習頁太多,請關掉一些再試")
		return
	}
	defer cancel()
	serveSSE(w, r, flusher, "state", first, ch)
}
