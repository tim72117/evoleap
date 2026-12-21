package api

import (
	"fmt"
	"regexp"
	"slices"
	"strings"
	"unicode/utf8"
)

// 瀏覽器練習場(課程「軟體課」2.5 的互動區,場景 browserScene):學員自己的 AI 透過 MCP 的 browser_ 工具檢查
// 課程頁上的 browser 演員的 devtools 區域(region:"devtools",web/src/live/actors/browser/devtools/actor.ts)裡一個有錯的網頁。
// 和 Git 練習場共用同一套連線與場景機制(gitsandbox.go):SSE 推 {version, run, props, steps, history, operator},
// 後端把操作變成演員的步驟,頁面照順序重播;學員在頁面上的點按以 {"op":"step","step":{…}} 送來。
// 完全是記憶體裡的模擬,不執行任何 JS、不碰檔案。
//
// browserPage 逐項照抄演員 apply 裡會影響結果的部分(開著嗎、哪個分頁、有沒有記錄過請求、修好了嗎、Console 的訊息),
// 所以頁面重播 steps 一定得到同樣的畫面。起始狀態假設演員 props 沒有寫 open、tab(開發者工具關著,分頁在 elements);
// 要改起始狀態時這裡的 newBrowserPage 要跟著改。

const browserScene = "software-2.5"

// browserMaxCode 是一行指令的字數上限:指令會留在步驟與 Console 裡(最多 gitMaxSteps 步),不限長度會把記憶體用完
const browserMaxCode = 500

func errBrowserCode() error { return badGit("指令太長(上限 %d 個字)", browserMaxCode) }

const (
	browserErrText = "Uncaught TypeError: Cannot read properties of null (reading 'addEventListener')"
	browserErrSrc  = "app.js:14"
)

// browserProps 是 browser 演員 devtools 區域(region:"devtools")的起始 props(子集:只有 console;前端比對這一欄)。
func browserProps() map[string]any {
	return map[string]any{"console": []map[string]any{{"level": "error", "text": browserErrText, "src": browserErrSrc}}}
}

type browserMsg struct{ Level, Text, Src string } // Level:log warn error in(打的指令) out(指令的結果)

type browserReq struct {
	Name, Type, Mime string
	Status, Size, Ms int
}

var browserReqs = []browserReq{
	{"shop.example", "document", "text/html", 200, 8240, 120},
	{"style.css", "stylesheet", "text/css", 200, 14520, 70},
	{"app.js", "script", "text/javascript", 200, 32100, 110},
	{"mug.jpg", "jpeg", "image/jpeg", 200, 248300, 420},
	{"products", "fetch", "application/json", 200, 1620, 180},
	{"favicon.ico", "x-icon", "image/x-icon", 200, 4210, 40},
}

type domNode struct {
	id, tag string
	attrs   [][2]string
	text    string
	kids    []domNode
	head    bool // 在 <head> 裡,網頁上看不到
}

var browserDOM = domNode{id: "html", tag: "html", attrs: [][2]string{{"lang", "zh-Hant"}}, kids: []domNode{
	{id: "head", tag: "head", head: true, kids: []domNode{
		{id: "meta", tag: "meta", head: true, attrs: [][2]string{{"charset", "utf-8"}}},
		{id: "doctitle", tag: "title", head: true, text: "小森選物"},
		{id: "link", tag: "link", head: true, attrs: [][2]string{{"rel", "stylesheet"}, {"href", "style.css"}}},
		{id: "script", tag: "script", head: true, attrs: [][2]string{{"src", "app.js"}, {"defer", ""}}},
	}},
	{id: "body", tag: "body", kids: []domNode{
		{id: "header", tag: "header", attrs: [][2]string{{"class", "top"}}, kids: []domNode{
			{id: "logo", tag: "a", attrs: [][2]string{{"class", "logo"}, {"href", "/"}}, text: "小森選物"},
			{id: "nav", tag: "nav", kids: []domNode{
				{id: "navNew", tag: "a", attrs: [][2]string{{"href", "/new"}}, text: "新品"},
				{id: "navAll", tag: "a", attrs: [][2]string{{"href", "/shop"}}, text: "全部商品"},
				{id: "cart", tag: "a", attrs: [][2]string{{"href", "/cart"}}, text: "購物車"},
			}},
		}},
		{id: "main", tag: "main", kids: []domNode{
			{id: "title", tag: "h1", attrs: [][2]string{{"class", "title"}}, text: "本週新品"},
			{id: "card", tag: "div", attrs: [][2]string{{"class", "card"}}, kids: []domNode{
				{id: "img", tag: "img", attrs: [][2]string{{"class", "photo"}, {"src", "mug.jpg"}, {"alt", "手作馬克杯"}}},
				{id: "name", tag: "h2", attrs: [][2]string{{"class", "name"}}, text: "手作馬克杯"},
				{id: "price", tag: "p", attrs: [][2]string{{"class", "price"}}, text: "NT$ 680"},
				{id: "buy", tag: "button", attrs: [][2]string{{"class", "buy"}, {"id", "cartBtn"}}, text: "加入購物車"},
			}},
		}},
		{id: "footer", tag: "footer", text: "© 2026 小森選物"},
	}},
}}

func (n domNode) attr(k string) string {
	for _, a := range n.attrs {
		if a[0] == k {
			return a[1]
		}
	}
	return ""
}

// open 是這個元素的開頭標籤文字,例如 <button class="buy" id="cartBtn">。
func (n domNode) open() string {
	var b strings.Builder
	b.WriteString("<" + n.tag)
	for _, a := range n.attrs {
		if a[1] == "" {
			b.WriteString(" " + a[0])
		} else {
			fmt.Fprintf(&b, ` %s="%s"`, a[0], a[1])
		}
	}
	b.WriteString(">")
	return b.String()
}

func (n domNode) matches(sel string) bool {
	switch {
	case strings.HasPrefix(sel, "#"):
		return n.attr("id") == sel[1:]
	case strings.HasPrefix(sel, "."):
		return slices.Contains(strings.Fields(n.attr("class")), sel[1:])
	}
	return n.tag == sel
}

// walk 依文件順序走過每個元素。
func (n domNode) walk(f func(domNode)) {
	f(n)
	for _, k := range n.kids {
		k.walk(f)
	}
}

// domIndex:id → 元素;pageIDs:網頁上看得到的(不在 <head> 裡)。
var domIndex = func() map[string]domNode {
	m := map[string]domNode{}
	browserDOM.walk(func(n domNode) { m[n.id] = n })
	return m
}()

func isVoidTag(tag string) bool { return tag == "img" || tag == "meta" || tag == "link" }

// tree 是 Elements 分頁的樹狀文字。
func (n domNode) tree(depth int, b *strings.Builder) {
	pad := strings.Repeat("  ", depth)
	switch {
	case isVoidTag(n.tag):
		b.WriteString(pad + n.open() + "\n")
	case len(n.kids) == 0:
		b.WriteString(pad + n.open() + n.text + "</" + n.tag + ">\n")
	default:
		b.WriteString(pad + n.open() + "\n")
		for _, k := range n.kids {
			k.tree(depth+1, b)
		}
		b.WriteString(pad + "</" + n.tag + ">\n")
	}
}

// browserPage 是一位使用者的瀏覽器練習場狀態,對應 browser 演員 devtools 區域(region:"devtools")的 open、tab、recorded、fixed、texts、console。
type browserPage struct {
	open     bool
	tab      string            // elements console network
	recorded bool              // 開著開發者工具重新整理過:Network 才有紀錄
	fixed    bool              // JS 的錯修好了
	cssFixed bool              // h2.name 的 CSS 修好了(檔案已改,重新整理不還原;reset 才還原)
	request  string            // Network 打開細節的那一列
	texts    map[string]string // 在 Console 改過的網頁文字(元素 id → 文字);重新整理就恢復
	console  []browserMsg
}

func newBrowserPage() *browserPage {
	return &browserPage{tab: "elements", texts: map[string]string{}, console: []browserMsg{{"error", browserErrText, browserErrSrc}}}
}

// isBrowserOp:這個 op 是不是瀏覽器練習場的操作(reset 兩邊都有)。
func isBrowserOp(op string) bool {
	switch op {
	case "console", "elements", "network", "eval", "fix", "reload", "step", "styles":
		return true
	}
	return false
}

var browserTabs = []string{"elements", "console", "network"}

// apply 檢查並套用演員的一步(照抄演員的 apply:不合的回錯誤,狀態不變)。
func (b *browserPage) apply(step gitStep) error {
	if len(step) != 1 {
		return badGit("step 只能有一個動作,例如 {\"tab\":\"network\"}")
	}
	for kind, v := range step {
		switch kind {
		case "open":
			if v == true {
				if b.open {
					return badGit("open:開發者工具已經打開了")
				}
				b.open = true
				return nil
			}
			id, _ := v.(string)
			if n, ok := domIndex[id]; !ok || n.head {
				return badGit("open:沒有叫「%v」的網頁元素", v)
			}
			b.open, b.tab = true, "elements"
		case "tab":
			t, _ := v.(string)
			if !slices.Contains(browserTabs, t) {
				return badGit("tab:沒有「%v」分頁(可用 elements、console、network)", v)
			}
			if !b.open {
				return badGit("tab:開發者工具還沒打開(先用 open)")
			}
			b.tab = t
		case "request":
			name := ""
			switch x := v.(type) {
			case string:
				name = x
			case float64:
				if i := int(x); float64(i) == x && i >= 1 && i <= len(browserReqs) {
					name = browserReqs[i-1].Name
				}
			case bool:
				if !x {
					if b.request == "" {
						return badGit("request:目前沒有打開請求的細節")
					}
					b.request = ""
					return nil
				}
			}
			if !slices.ContainsFunc(browserReqs, func(r browserReq) bool { return r.Name == name }) {
				return badGit("request:沒有「%v」這一列", v)
			}
			if !b.open || b.tab != "network" || !b.recorded {
				return badGit("request:要先打開開發者工具、切到 Network,並在開著時重新整理一次")
			}
			b.request = name
		case "reload":
			if v != true {
				return badGit("reload 要寫 true")
			}
			b.console, b.texts, b.recorded, b.request = nil, map[string]string{}, b.open, ""
			if !b.fixed {
				b.console = []browserMsg{{"error", browserErrText, browserErrSrc}}
			}
		case "fix":
			switch v {
			case true:
				if b.fixed {
					return badGit("fix:已經修好了")
				}
				b.fixed = true
			case "css":
				if b.cssFixed {
					return badGit("CSS 已經修好了")
				}
				b.cssFixed = true
			default:
				return badGit("fix 要寫 true(JS 的錯)或 \"css\"")
			}
		case "run":
			code, _ := v.(string)
			if utf8.RuneCountInString(code) > browserMaxCode {
				return errBrowserCode()
			}
			if strings.TrimSpace(code) == "" {
				return badGit("run 要寫一行指令")
			}
			msgs, texts := b.evaluate(code)
			b.open, b.tab, b.texts = true, "console", texts
			b.console = append(b.console, msgs...)
		default:
			return badGit("這個練習場不接受「%s」這個步驟(可用 open、tab、request、reload、run、fix)", kind)
		}
	}
	return nil
}

var (
	queryRe  = regexp.MustCompile(`^document\.querySelector\(\s*(?:'([^']+)'|"([^"]+)")\s*\)(?:(\.textContent)(?:\s*=\s*(?:'([^']*)'|"([^"]*)"))?)?\s*;?$`)
	quoteFix = strings.NewReplacer("‘", "'", "’", "'", "“", `"`, "”", `"`)
)

// parseQuery 認得 document.querySelector('選擇器')、它的 .textContent,以及把 .textContent 設成一段文字。
func parseQuery(code string) (line, sel string, reads, sets bool, value string, ok bool) {
	line = strings.TrimSpace(quoteFix.Replace(code))
	m := queryRe.FindStringSubmatch(line)
	if m == nil {
		return line, "", false, false, "", false
	}
	sel = m[1] + m[2]
	reads = m[3] != ""
	sets = reads && strings.Contains(line[strings.Index(line, ".textContent")+len(".textContent"):], "=")
	value = m[4] + m[5]
	return line, sel, reads, sets, value, true
}

// find 是第一個對上選擇器、網頁上看得到的元素。
func findElement(sel string) (domNode, bool) {
	var found domNode
	ok := false
	browserDOM.walk(func(n domNode) {
		if !ok && !n.head && n.id != "head" && n.matches(sel) {
			found, ok = n, true
		}
	})
	return found, ok
}

// evaluate 照抄演員的 evaluate:回傳 Console 要加的訊息與新的網頁文字。
func (b *browserPage) evaluate(code string) ([]browserMsg, map[string]string) {
	line, sel, reads, sets, value, ok := parseQuery(code)
	echo := browserMsg{Level: "in", Text: line}
	out := func(level, text string, texts map[string]string) ([]browserMsg, map[string]string) {
		return []browserMsg{echo, {Level: level, Text: text}}, texts
	}
	if !ok {
		return out("warn", "這個練習頁只認得 document.querySelector('…')、它的 .textContent,以及把 .textContent 設成一段文字", b.texts)
	}
	n, found := findElement(sel)
	if !found {
		if reads {
			verb, ing := "read", "reading"
			if sets {
				verb, ing = "set", "setting"
			}
			return out("error", fmt.Sprintf("Uncaught TypeError: Cannot %s properties of null (%s 'textContent')", verb, ing), b.texts)
		}
		return out("out", "null", b.texts)
	}
	if sets {
		if len(n.kids) > 0 {
			return out("warn", "這個元素裡面還有其他元素,練習頁只讓你改單一段文字", b.texts)
		}
		texts := map[string]string{}
		for k, v := range b.texts {
			texts[k] = v
		}
		texts[n.id] = value
		return out("out", "'"+value+"'", texts)
	}
	if reads {
		text, ok := b.texts[n.id]
		if !ok {
			text = n.text
		}
		return out("out", "'"+text+"'", b.texts)
	}
	return out("out", n.open(), b.texts)
}

func (b *browserPage) consoleText() string {
	if len(b.console) == 0 {
		return "Console 是空的(沒有訊息)。"
	}
	var lines []string
	for _, m := range b.console {
		switch m.Level {
		case "in":
			lines = append(lines, "> "+m.Text)
		case "out":
			lines = append(lines, "< "+m.Text)
		default:
			line := "[" + m.Level + "] " + m.Text
			if m.Src != "" {
				line += "    " + m.Src
			}
			lines = append(lines, line)
		}
	}
	return fmt.Sprintf("Console(%d 則):\n%s", len(b.console), strings.Join(lines, "\n"))
}

func (b *browserPage) elementsText() string {
	var tree strings.Builder
	browserDOM.tree(0, &tree)
	var ids, classes []string
	browserDOM.walk(func(n domNode) {
		if id := n.attr("id"); id != "" {
			ids = append(ids, fmt.Sprintf("#%s(%s)", id, n.tag))
		}
		for _, c := range strings.Fields(n.attr("class")) {
			classes = append(classes, fmt.Sprintf(".%s(%s)", c, n.tag))
		}
	})
	return "Elements(目前的 DOM):\n" + tree.String() +
		"\n網頁上的 id:" + strings.Join(ids, "、") + "\n網頁上的 class:" + strings.Join(classes, "、") +
		"\n\n套用的顏色:h2.name 目前的 color 是 " + b.nameColor() + "(想知道為什麼用 browser_styles)"
}

func (b *browserPage) networkText() string {
	lines := []string{"名稱 | 狀態 | 類型 | 大小 | 時間"}
	for _, r := range browserReqs {
		lines = append(lines, fmt.Sprintf("%s | %d | %s | %d B | %d ms", r.Name, r.Status, r.Type, r.Size, r.Ms))
	}
	return fmt.Sprintf("Network(%d 個請求,全部成功):\n%s", len(browserReqs), strings.Join(lines, "\n"))
}

// status 是網頁上目前的狀態摘要(回給 AI 的狀態、GET 的 status)。
func (b *browserPage) status() string {
	errs := 0
	for _, m := range b.console {
		if m.Level == "error" {
			errs++
		}
	}
	tools := "關著"
	if b.open {
		tools = "開著,在 " + b.tab + " 分頁"
	}
	fix := "還沒修好(app.js 第 14 行有錯)"
	if b.fixed {
		fix = "已修好(重新整理後 Console 不再出現起始的錯誤)"
	}
	css := "還沒修好(h2.name 的 color 被 .card h2 蓋過)"
	if b.cssFixed {
		css = "已修好(style.css 第 12 行改成 .card .name)"
	}
	return fmt.Sprintf("開發者工具:%s\nConsole:%d 則訊息,其中 %d 則 error\n程式:%s\nCSS:%s", tools, len(b.console), errs, fix, css)
}

// show 讓開發者工具開著並停在某個分頁,回傳要演的步驟。
func (b *browserPage) show(tab string) (steps []gitStep) {
	if !b.open {
		steps = append(steps, gitStep{"open": true})
	}
	if !b.open || b.tab != tab {
		steps = append(steps, gitStep{"tab": tab})
	}
	for _, s := range steps {
		_ = b.apply(s)
	}
	return steps
}

func (b *browserPage) emit(steps []gitStep, s gitStep) []gitStep {
	_ = b.apply(s)
	return append(steps, s)
}

// do 檢查並執行一個操作,回傳要給舞台演的步驟、記進紀錄的指令與結果訊息。檢查沒過時狀態不變。
func (b *browserPage) do(o gitOp) (steps []gitStep, command, output string, err error) {
	switch o.Op {
	case "console":
		steps = b.show("console")
		return steps, "browser_console", b.consoleText(), nil
	case "elements":
		steps = b.show("elements")
		return steps, "browser_elements", b.elementsText(), nil
	case "network":
		steps = b.show("network")
		note := ""
		if !b.recorded {
			// 開發者工具要開著重新整理,Network 才有紀錄(和真的瀏覽器一樣);Console 也會跟著重來
			steps = b.emit(steps, gitStep{"reload": true})
			note = "(Network 要在開發者工具開著時重新整理才有紀錄,所以剛剛重新整理了一次,Console 也跟著重來。)\n"
		}
		return steps, "browser_network", note + b.networkText(), nil
	case "eval":
		code := strings.TrimSpace(o.Expression)
		if code == "" || strings.ContainsAny(code, "\n\r") {
			return nil, "", "", badGit("expression 要寫一行指令")
		}
		// 要在 emit 之前擋:emit 不看 apply 的錯誤
		if utf8.RuneCountInString(code) > browserMaxCode {
			return nil, "", "", errBrowserCode()
		}
		line, _, _, sets, _, ok := parseQuery(code)
		switch {
		case !ok:
			return nil, "", "這個練習頁不會真的執行 JavaScript,只認得 document.querySelector('選擇器') 與它的 .textContent(讀取)。\n例如:document.querySelector('#cartBtn')、document.querySelector('.title').textContent", nil
		case sets:
			return nil, "", "browser_eval 只能讀取,不能改網頁文字(.textContent = …)。要改的是 app.js 的程式,用 browser_fix。", nil
		}
		before := len(b.console)
		steps = b.emit(nil, gitStep{"run": line})
		msgs := b.console[before:]
		var lines []string
		for _, m := range msgs {
			if m.Level == "in" {
				lines = append(lines, "> "+m.Text)
			} else if m.Level == "out" {
				lines = append(lines, "< "+m.Text)
			} else {
				lines = append(lines, "["+m.Level+"] "+m.Text)
			}
		}
		out := strings.Join(lines, "\n")
		if last := msgs[len(msgs)-1]; last.Level == "out" && last.Text == "null" {
			out += "\n(null:網頁上沒有元素符合這個選擇器)"
		}
		return steps, "browser_eval", out, nil
	case "styles":
		sel := strings.TrimSpace(o.Selector)
		if sel == "" {
			sel = ".name"
		}
		id, ok := styleTargets[strings.ToLower(sel)]
		if !ok {
			return nil, "", "", badGit("browser_styles 只認得這幾個元素:.name(h2.name)、.title、.price、.buy(也可以寫 #cartBtn)")
		}
		steps = b.show("elements")
		steps = b.emit(steps, gitStep{"open": id})
		return steps, "browser_styles " + sel, b.stylesText(id), nil
	case "fix":
		if o.Target == "css" {
			if b.cssFixed {
				return nil, "", "style.css 第 12 行已經修好了(.name 已改成 .card .name)。", nil
			}
			steps = b.emit(nil, gitStep{"fix": "css"})
			return steps, "browser_fix css", "已修改 style.css 第 12 行(模擬,不是真的檔案):\n-  .name {\n+  .card .name {\n   color: #2f8a4a;\n   font-size: 24px;\n  }\n新選擇器的特異度 (0,2,0) 比 .card h2 的 (0,1,1) 高,商品名稱現在會是綠色。用 browser_styles 看套用的規則。", nil
		}
		if o.Target != "" && o.Target != "js" {
			return nil, "", "", badGit("target 要是 js 或 css")
		}
		if b.fixed {
			return nil, "", "app.js 第 14 行已經修好了(#cart-btn 已改成 #cartBtn)。要看效果用 browser_reload。", nil
		}
		steps = b.emit(nil, gitStep{"fix": true})
		return steps, "browser_fix", "已修改 app.js 第 14 行(模擬,不是真的檔案):\n-  document.querySelector('#cart-btn').addEventListener(…)\n+  document.querySelector('#cartBtn').addEventListener(…)\n現在網頁上還是舊的畫面;用 browser_reload 重新整理,Console 的錯誤就會消失。", nil
	case "reload":
		steps = b.emit(nil, gitStep{"reload": true})
		return steps, "browser_reload", "已重新整理網頁。\n" + b.consoleText(), nil
	case "step":
		if o.Step == nil {
			return nil, "", "", badGit("要寫 step,例如 {\"op\":\"step\",\"step\":{\"tab\":\"network\"}}")
		}
		if err := b.apply(o.Step); err != nil {
			return nil, "", "", err
		}
		return []gitStep{o.Step}, "step", "", nil
	}
	return nil, "", "", badGit("不認得的操作:%s", o.Op)
}

// ---- Styles:選中元素套用的 CSS 規則 ----

type cssRule struct {
	sel, src string
	spec     [3]int // 特異度(id, class, tag)
	decls    [][2]string
}

// styleTargets:browser_styles 認得的寫法 → 元素 id
var styleTargets = map[string]string{
	".name": "name", "h2.name": "name", "name": "name",
	".title": "title", "h1.title": "title", "title": "title",
	".price": "price", "p.price": "price", "price": "price",
	".buy": "buy", "button.buy": "buy", "#cartbtn": "buy", "buy": "buy",
}

func (b *browserPage) rulesOf(id string) []cssRule {
	switch id {
	case "name":
		if b.cssFixed {
			return []cssRule{{".card .name", "style.css:12", [3]int{0, 2, 0}, [][2]string{{"color", "#2f8a4a"}, {"font-size", "24px"}}},
				{".card h2", "style.css:28", [3]int{0, 1, 1}, [][2]string{{"color", "#2b2118"}}}}
		}
		return []cssRule{{".card h2", "style.css:28", [3]int{0, 1, 1}, [][2]string{{"color", "#2b2118"}}},
			{".name", "style.css:12", [3]int{0, 1, 0}, [][2]string{{"color", "#2f8a4a"}, {"font-size", "24px"}}}}
	case "title":
		return []cssRule{{".title", "style.css:18", [3]int{0, 1, 0}, [][2]string{{"font-size", "32px"}, {"color", "#2b2118"}}}}
	case "price":
		return []cssRule{{".price", "style.css:16", [3]int{0, 1, 0}, [][2]string{{"color", "#c2410c"}, {"font-weight", "700"}}}}
	case "buy":
		return []cssRule{{".buy", "style.css:22", [3]int{0, 1, 0}, [][2]string{{"background", "#2f4a3a"}, {"color", "white"}}}}
	}
	return nil
}

func specText(s [3]int) string { return fmt.Sprintf("(%d,%d,%d)", s[0], s[1], s[2]) }

func specLess(a, b [3]int) bool {
	for i := range a {
		if a[i] != b[i] {
			return a[i] < b[i]
		}
	}
	return false
}

// winner 是某個屬性勝出的規則(特異度高的;一樣就取後面的)。
func winner(rules []cssRule, prop string) *cssRule {
	var w *cssRule
	for i, r := range rules {
		for _, d := range r.decls {
			if d[0] == prop && (w == nil || !specLess(r.spec, w.spec)) {
				w = &rules[i]
			}
		}
	}
	return w
}

func (b *browserPage) nameColor() string {
	w := winner(b.rulesOf("name"), "color")
	return fmt.Sprintf("%s(來自 %s,%s)", w.decls[0][1], w.sel, w.src)
}

func (b *browserPage) stylesText(id string) string {
	n := domIndex[id]
	rules := b.rulesOf(id)
	var lines []string
	overridden := false
	for _, r := range rules {
		lines = append(lines, fmt.Sprintf("%s { /* %s,特異度 %s */", r.sel, r.src, specText(r.spec)))
		for _, d := range r.decls {
			line := fmt.Sprintf("  %s: %s;", d[0], d[1])
			if w := winner(rules, d[0]); w != nil && w.sel != r.sel {
				overridden = true
				line += fmt.Sprintf(" (被蓋過:被 %s %s 蓋過,特異度 %s 比 %s 高)", w.sel, w.src, specText(w.spec), specText(r.spec))
			}
			lines = append(lines, line)
		}
		lines = append(lines, "}")
	}
	out := fmt.Sprintf("Styles:選中 %s(右鍵檢查),套用的規則(優先的在前面):\n%s", n.open(), strings.Join(lines, "\n"))
	if overridden {
		out += "\n\n有宣告被蓋過:選擇器特異度高的規則勝出,和寫在哪裡無關。要讓被蓋過的規則生效,把它的選擇器寫得更具體(例如 browser_fix target=css)。"
	}
	return out
}
