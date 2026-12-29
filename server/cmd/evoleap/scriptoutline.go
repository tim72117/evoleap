package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"strings"
	"unicode/utf8"

	"github.com/tim72117/evoleap/internal/scriptscene"
)

// script outline:唯讀的腳本大綱,一步一行(索引、id、動作、旁白前幾個字),
// 改腳本前先看結構用,不必整份下載再自己解析。設計見 ISS-38。

// outlineMeta 是步驟裡「不算動作」的欄位:單獨列出或不列。
// options、skip、interact 另外用「含 N 步」顯示(見 nestedSummary)。
var outlineMeta = map[string]bool{"narration": true, "id": true, "ms": true, "on": true, "demo": true, "scenes": true, "options": true, "skip": true, "interact": true}

type outlineLine struct {
	Index     string        `json:"index"`
	ID        string        `json:"id,omitempty"`
	Action    string        `json:"action"`
	Narration string        `json:"narration,omitempty"`
	Ms        any           `json:"ms,omitempty"`
	Demo      []outlineLine `json:"demo,omitempty"`
}

// outlineScene 是一個場景(舊格式步驟底下的、頂層的都列;Step 是它所屬步驟的索引,-1 = 頂層場景無法分配)。
type outlineScene struct {
	Step     int    `json:"step"`
	ID       string `json:"id"`
	Title    string `json:"title,omitempty"`
	From     string `json:"from,omitempty"`
	To       string `json:"to,omitempty"`
	Interact bool   `json:"interact,omitempty"`
	Top      bool   `json:"top,omitempty"` // 寫在腳本頂層
	Error    string `json:"error,omitempty"`
}

type scriptOutline struct {
	Title  string         `json:"title,omitempty"`
	Lesson string         `json:"lesson,omitempty"`
	Stage  string         `json:"stage,omitempty"`
	Cast   []string       `json:"cast"`
	Phases []string       `json:"phases,omitempty"`
	Steps  []outlineLine  `json:"steps"`
	Scenes []outlineScene `json:"scenes,omitempty"`
}

func clip(s string, n int) string {
	s = strings.Join(strings.Fields(s), " ")
	if n <= 0 || utf8.RuneCountInString(s) <= n {
		return s
	}
	r := []rune(s)
	return string(r[:n]) + "…"
}

// orderedKeys 依 JSON 裡出現的順序回傳物件的頂層鍵(map 會丟掉順序)。
func orderedKeys(raw json.RawMessage) []string {
	dec := json.NewDecoder(bytes.NewReader(raw))
	if t, err := dec.Token(); err != nil || t != json.Delim('{') {
		return nil
	}
	var keys []string
	for dec.More() {
		t, err := dec.Token()
		if err != nil {
			break
		}
		keys = append(keys, t.(string))
		var skip json.RawMessage
		if err := dec.Decode(&skip); err != nil {
			break
		}
	}
	return keys
}

func scalarText(raw json.RawMessage) (string, bool) {
	var v any
	if json.Unmarshal(raw, &v) != nil {
		return "", false
	}
	switch x := v.(type) {
	case string:
		return clip(x, 24), true
	case float64, bool:
		return fmt.Sprint(x), true
	}
	return "", false
}

func actionText(fields map[string]json.RawMessage, keys []string, skipKey string) string {
	var parts []string
	for _, k := range keys {
		if outlineMeta[k] || k == skipKey {
			continue
		}
		if s, ok := scalarText(fields[k]); ok {
			parts = append(parts, k+"="+s)
		} else {
			if bytes.HasPrefix(bytes.TrimSpace(fields[k]), []byte("[")) {
				parts = append(parts, k+"[…]")
			} else {
				parts = append(parts, k+"{…}")
			}
		}
	}
	if on, ok := scalarText(fields["on"]); ok {
		parts = append([]string{"@" + on}, parts...)
	}
	return strings.Join(parts, " ")
}

// nestedSummary 說明步驟裡包著的子步驟:options[選項數](共 N 步)、skip(N 步)、interact(spots 數,N 步)。
// 只數第一層分支裡的 steps,不再往下展開。
func nestedSummary(fields map[string]json.RawMessage) string {
	count := func(raw json.RawMessage) int {
		var wrap struct {
			Steps []json.RawMessage `json:"steps"`
		}
		_ = json.Unmarshal(raw, &wrap)
		return len(wrap.Steps)
	}
	var parts []string
	if raw, ok := fields["options"]; ok {
		var opts []json.RawMessage
		if json.Unmarshal(raw, &opts) == nil {
			total := 0
			for _, o := range opts {
				total += count(o)
			}
			parts = append(parts, fmt.Sprintf("options[%d](共 %d 步)", len(opts), total))
		}
	}
	if raw, ok := fields["skip"]; ok {
		if scalar, isScalar := scalarText(raw); isScalar {
			parts = append(parts, "skip="+scalar)
		} else {
			parts = append(parts, fmt.Sprintf("skip(%d 步)", count(raw)))
		}
	}
	if raw, ok := fields["interact"]; ok {
		var in struct {
			Spots []json.RawMessage `json:"spots"`
		}
		if json.Unmarshal(raw, &in) == nil {
			total := 0
			for _, sp := range in.Spots {
				total += count(sp)
			}
			parts = append(parts, fmt.Sprintf("interact(spots %d,共 %d 步)", len(in.Spots), total))
		}
	}
	return strings.Join(parts, " ")
}

func outlineStep(raw json.RawMessage, index string, narrationLen int, withDemo bool) outlineLine {
	var fields map[string]json.RawMessage
	_ = json.Unmarshal(raw, &fields)
	keys := orderedKeys(raw)
	line := outlineLine{Index: index}
	// 旁白優先用 narration,沒有才用 say;旁白已經取自 say 時,動作裡不再重複列 say
	var say, skipKey string
	for _, k := range []string{"narration", "say"} {
		var text string
		if v, ok := fields[k]; ok && json.Unmarshal(v, &text) == nil && text != "" {
			say = text
			if k == "say" {
				skipKey = "say"
			}
			break
		}
	}
	if say != "" {
		line.Narration = clip(say, narrationLen)
	}
	line.Action = actionText(fields, keys, skipKey)
	if s, ok := scalarText(fields["id"]); ok {
		line.ID = s
	}
	if v, ok := fields["ms"]; ok {
		var ms any
		if json.Unmarshal(v, &ms) == nil {
			line.Ms = ms
		}
	}
	if sum := nestedSummary(fields); sum != "" {
		line.Action = strings.TrimSpace(line.Action + " " + sum)
	}
	if d, ok := fields["demo"]; ok && withDemo {
		var items []json.RawMessage
		if json.Unmarshal(d, &items) == nil {
			for i, it := range items {
				// demo 項目的動作欄位(do、segment、cue…)和步驟一樣處理;say 當作旁白
				line.Demo = append(line.Demo, outlineStep(it, fmt.Sprintf("%s.%d", index, i), narrationLen, false))
			}
		}
	}
	return line
}

// buildOutline 把整份腳本 JSON 變成大綱。
func buildOutline(data []byte, narrationLen int) (*scriptOutline, error) {
	var top map[string]json.RawMessage
	if err := json.Unmarshal(data, &top); err != nil {
		return nil, fmt.Errorf("腳本不是 JSON 物件:%w", err)
	}
	out := &scriptOutline{Cast: []string{}}
	str := func(k string) string {
		var s string
		_ = json.Unmarshal(top[k], &s)
		return s
	}
	out.Title, out.Lesson, out.Stage = str("title"), str("lesson"), str("stage")
	if raw, ok := top["cast"]; ok {
		var cast map[string]struct {
			Actor  string `json:"actor"`
			Hidden bool   `json:"hidden"`
		}
		if json.Unmarshal(raw, &cast) == nil {
			for _, k := range orderedKeys(raw) {
				e := k + "(" + cast[k].Actor
				if cast[k].Hidden {
					e += ",hidden"
				}
				out.Cast = append(out.Cast, e+")")
			}
		}
	}
	if raw, ok := top["phases"]; ok {
		var ph []struct{ Label, From string }
		if json.Unmarshal(raw, &ph) == nil {
			for _, p := range ph {
				out.Phases = append(out.Phases, p.Label+"→"+p.From)
			}
		}
	}
	// 章節格式:先展開成內部結構再列大綱
	if _, ok := top["chapters"]; ok {
		var raw map[string]any
		b, _ := json.Marshal(top)
		if err := json.Unmarshal(b, &raw); err != nil {
			return nil, err
		}
		flat, err := scriptscene.Expand(raw)
		if err != nil {
			return nil, err
		}
		b, _ = json.Marshal(flat)
		top = nil
		if err := json.Unmarshal(b, &top); err != nil {
			return nil, err
		}
	}
	var steps []json.RawMessage
	if raw, ok := top["steps"]; ok {
		if err := json.Unmarshal(raw, &steps); err != nil {
			return nil, fmt.Errorf("steps 不是陣列:%w", err)
		}
	}
	for i, s := range steps {
		out.Steps = append(out.Steps, outlineStep(s, fmt.Sprint(i), narrationLen, true))
	}
	out.Scenes = outlineScenes(top)
	return out, nil
}

// outlineScenes 依 scriptscene.Normalize 後的結果列出場景(頂層場景已分配回所屬步驟,標 Top);
// Normalize 失敗(如跨步驟)時,只列頂層場景並帶錯誤文字,詳細問題用 script check 看。
func outlineScenes(top map[string]json.RawMessage) []outlineScene {
	var raw map[string]any
	b, _ := json.Marshal(top)
	if json.Unmarshal(b, &raw) != nil {
		return nil
	}
	conv := func(m map[string]any, step int, isTop bool, errText string) outlineScene {
		sc := outlineScene{Step: step, Top: isTop, Error: errText}
		sc.ID, _ = m["id"].(string)
		sc.Title, _ = m["title"].(string)
		sc.From, _ = m["from"].(string)
		sc.To, _ = m["to"].(string)
		sc.Interact, _ = m["interact"].(bool)
		return sc
	}
	topIDs := map[string]bool{}
	topList, _ := raw["scenes"].([]any)
	for _, x := range topList {
		if m, ok := x.(map[string]any); ok {
			if id, _ := m["id"].(string); id != "" {
				topIDs[id] = true
			}
		}
	}
	norm, err := scriptscene.Normalize(raw)
	var res []outlineScene
	if err != nil {
		for _, x := range topList {
			if m, ok := x.(map[string]any); ok {
				res = append(res, conv(m, -1, true, err.Error()))
			}
		}
		// 舊格式場景照列
		norm = raw
	}
	steps, _ := norm["steps"].([]any)
	for i, st := range steps {
		sm, _ := st.(map[string]any)
		list, _ := sm["scenes"].([]any)
		for _, x := range list {
			if m, ok := x.(map[string]any); ok {
				id, _ := m["id"].(string)
				res = append(res, conv(m, i, err == nil && topIDs[id], ""))
			}
		}
	}
	return res
}

func (o *scriptOutline) text() string {
	var b strings.Builder
	head := []string{o.Title}
	if o.Lesson != "" {
		head = append(head, "lesson "+o.Lesson)
	}
	if o.Stage != "" {
		head = append(head, "stage="+o.Stage)
	}
	head = append(head, fmt.Sprintf("%d 步", len(o.Steps)))
	fmt.Fprintf(&b, "# %s\n", strings.Join(head, " | "))
	fmt.Fprintf(&b, "cast: %s\n", strings.Join(o.Cast, " "))
	if len(o.Phases) > 0 {
		fmt.Fprintf(&b, "phases: %s\n", strings.Join(o.Phases, " | "))
	}
	w := func(l outlineLine, indent string) {
		id := ""
		if l.ID != "" {
			id = " #" + l.ID
		}
		ms := ""
		if l.Ms != nil {
			ms = fmt.Sprintf(" %vms", l.Ms)
		}
		text := ""
		if l.Narration != "" {
			text = "  「" + l.Narration + "」"
		}
		fmt.Fprintf(&b, "%s%s%s  %s%s%s\n", indent, l.Index, id, l.Action, ms, text)
	}
	for _, s := range o.Steps {
		w(s, "")
		for _, d := range s.Demo {
			w(d, "    ")
		}
	}
	if len(o.Scenes) > 0 {
		fmt.Fprintf(&b, "scenes:\n")
		for _, sc := range o.Scenes {
			where := fmt.Sprintf("步驟 %d", sc.Step)
			if sc.Step < 0 {
				where = "頂層(未分配)"
			} else if sc.Top {
				where = fmt.Sprintf("頂層→步驟 %d", sc.Step)
			}
			extra := ""
			if sc.Interact {
				extra += " interact"
			}
			if sc.Title != "" {
				extra += "  「" + sc.Title + "」"
			}
			if sc.Error != "" {
				extra += "  ⚠ " + sc.Error
			}
			fmt.Fprintf(&b, "  #%s  %s→%s  [%s]%s\n", sc.ID, sc.From, sc.To, where, extra)
		}
	}
	return b.String()
}

func cmdScriptOutline(c *client, args []string) {
	fs := flag.NewFlagSet("script outline", flag.ExitOnError)
	path := fs.String("path", "", "腳本路徑,例如 launch/1.2.json")
	id := fs.String("id", "", "腳本的 script id(只有草稿能用 id,等於 -draft)")
	draft := fs.Bool("draft", false, "讀草稿(沒給就讀已發布版本)")
	file := fs.String("file", "", "改讀本機的腳本檔(不連後端)")
	n := fs.Int("n", 30, "旁白最多顯示幾個字(0 = 全部)")
	asJSON := fs.Bool("json", false, "輸出 JSON,不輸出文字")
	parse(fs, args)
	var body []byte
	var err error
	switch {
	case *file != "":
		body, err = os.ReadFile(*file)
	case *id != "" || *draft:
		body, err = c.raw("GET", draftTarget(*id, *path), nil)
	case *path != "":
		body, err = c.raw("GET", "/api/scripts/"+escapePath(*path), nil)
	default:
		fatal("要給 -path(已發布)、-path -draft 或 -id(草稿),或 -file 本機檔")
	}
	mustDo(err)
	o, err := buildOutline(body, *n)
	mustDo(err)
	if *asJSON {
		printJSON(o)
		return
	}
	fmt.Print(o.text())
}
