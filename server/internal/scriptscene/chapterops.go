// chapterops.go:章節格式的結構操作(章節與場景的新增、刪除、搬移、改名)。
// 直接改 chapters[],不經展開再收回,場景歸哪一章不用猜。前端對應 web/src/member/editor/chaptersModel.ts。
package scriptscene

import (
	"fmt"
	"strings"
)

// SceneSpec 是新場景的內容;Extra 是其他場景設定(initial、entry、trigger…)。
type SceneSpec struct {
	ID       string
	Title    string
	Interact bool
	Content  []any
	Extra    map[string]any
}

// Pos 指定插入位置:After/Before 是同類項目的 id,Index 從 0 算起;全空代表最後。
type Pos struct {
	After  string
	Before string
	Index  *int
}

func (p Pos) count() int {
	n := 0
	for _, b := range []bool{p.After != "", p.Before != "", p.Index != nil} {
		if b {
			n++
		}
	}
	return n
}

func objs(v any) []map[string]any {
	list, _ := v.([]any)
	out := make([]map[string]any, 0, len(list))
	for _, x := range list {
		if m, ok := x.(map[string]any); ok {
			out = append(out, m)
		}
	}
	return out
}

func anys(list []map[string]any) []any {
	out := make([]any, len(list))
	for i, m := range list {
		out[i] = m
	}
	return out
}

func idOf(m map[string]any) string { s, _ := m["id"].(string); return s }

func indexOf(list []map[string]any, id string) int {
	for i, m := range list {
		if idOf(m) == id {
			return i
		}
	}
	return -1
}

func insertAt(list []map[string]any, i int, m map[string]any) []map[string]any {
	out := append([]map[string]any{}, list[:i]...)
	out = append(out, m)
	return append(out, list[i:]...)
}

func removeAt(list []map[string]any, i int) []map[string]any {
	return append(append([]map[string]any{}, list[:i]...), list[i+1:]...)
}

func sceneIDs(chapters []map[string]any) []string {
	out := []string{}
	for _, c := range chapters {
		for _, s := range objs(c["scenes"]) {
			out = append(out, idOf(s))
		}
	}
	return out
}

func findScene(chapters []map[string]any, id string) (int, int) {
	for ci, c := range chapters {
		if si := indexOf(objs(c["scenes"]), id); si >= 0 {
			return ci, si
		}
	}
	return -1, -1
}

func chapterList(script map[string]any) ([]map[string]any, error) {
	if _, err := Expand(script); err != nil {
		return nil, err
	}
	return objs(script["chapters"]), nil
}

func chapterIndex(chapters []map[string]any, id string) (int, error) {
	i := indexOf(chapters, id)
	if i < 0 {
		ids := []string{}
		for _, c := range chapters {
			ids = append(ids, idOf(c))
		}
		return -1, fmt.Errorf("找不到章節「%s」(章節:%s)", id, strings.Join(ids, "、"))
	}
	return i, nil
}

// commit 寫回 chapters、補整支第一項的 segment(播放端要求),再檢查結構。
func commit(script map[string]any, chapters []map[string]any) error {
	script["chapters"] = anys(chapters)
	if len(chapters) > 0 {
		if scenes := objs(chapters[0]["scenes"]); len(scenes) > 0 {
			if items := objs(scenes[0]["content"]); len(items) > 0 {
				if _, has := items[0]["segment"]; !has {
					items[0]["segment"] = freeSegment(chapters, scenes[0])
				}
			}
		}
	}
	seen := map[string]bool{}
	for _, c := range chapters {
		if seen[idOf(c)] {
			return fmt.Errorf("章節 id「%s」重複", idOf(c))
		}
		seen[idOf(c)] = true
	}
	_, err := Expand(script)
	return err
}

func freeSegment(chapters []map[string]any, scene map[string]any) string {
	used := map[string]bool{}
	for _, c := range chapters {
		for _, s := range objs(c["scenes"]) {
			for _, it := range objs(s["content"]) {
				if v, ok := it["segment"].(string); ok {
					used[v] = true
				}
			}
		}
	}
	base, _ := scene["title"].(string)
	if base == "" {
		base = idOf(scene)
	}
	name := base
	for n := 2; used[name]; n++ {
		name = fmt.Sprintf("%s %d", base, n)
	}
	return name
}

// place 回插入位置(list 是不含自己的清單)。
func place(list []map[string]any, p Pos, kind string) (int, error) {
	switch {
	case p.After != "":
		if i := indexOf(list, p.After); i >= 0 {
			return i + 1, nil
		}
		return 0, fmt.Errorf("找不到%s「%s」", kind, p.After)
	case p.Before != "":
		if i := indexOf(list, p.Before); i >= 0 {
			return i, nil
		}
		return 0, fmt.Errorf("找不到%s「%s」", kind, p.Before)
	case p.Index != nil:
		if *p.Index < 0 || *p.Index > len(list) {
			return 0, fmt.Errorf("index 要在 0 到 %d 之間", len(list))
		}
		return *p.Index, nil
	}
	return len(list), nil
}

// scenePlace 決定場景要放進哪一章的第幾個位置。chapter 有給時位置以該章為準;否則 after/before/index 以全部場景為準。
func scenePlace(chapters []map[string]any, chapter string, p Pos) (int, int, error) {
	if p.count() > 1 {
		return 0, 0, fmt.Errorf("after、before、index 只能寫一個")
	}
	if chapter != "" {
		ci, err := chapterIndex(chapters, chapter)
		if err != nil {
			return 0, 0, err
		}
		si, err := place(objs(chapters[ci]["scenes"]), p, "場景(在指定章節裡)")
		return ci, si, err
	}
	target, after := "", false
	all := sceneIDs(chapters)
	switch {
	case p.After != "":
		target, after = p.After, true
	case p.Before != "":
		target = p.Before
	case p.Index != nil && *p.Index >= 0 && *p.Index < len(all):
		target = all[*p.Index]
	case p.Index != nil && *p.Index != len(all):
		return 0, 0, fmt.Errorf("index 要在 0 到 %d 之間", len(all))
	default:
		last := len(chapters) - 1
		return last, len(objs(chapters[last]["scenes"])), nil
	}
	ci, si := findScene(chapters, target)
	if ci < 0 {
		return 0, 0, fmt.Errorf("找不到場景「%s」(場景順序:%s)", target, strings.Join(all, "、"))
	}
	if after {
		si++
	}
	return ci, si, nil
}

// MoveScene 把場景(連同內容與設定)搬到新位置;原章節搬空就一併移除。
func MoveScene(script map[string]any, id, chapter string, p Pos) (map[string]any, error) {
	chapters, err := chapterList(script)
	if err != nil {
		return nil, err
	}
	ci, si := findScene(chapters, id)
	if ci < 0 {
		return nil, fmt.Errorf("找不到場景「%s」", id)
	}
	if chapter == "" && p.count() == 0 {
		return nil, fmt.Errorf("要寫 after、before、index 或 chapter")
	}
	if p.After == id || p.Before == id {
		return nil, fmt.Errorf("不能相對於自己搬")
	}
	before := sceneIDs(chapters)
	from := chapters[ci]
	list := objs(from["scenes"])
	sc := list[si]
	from["scenes"] = anys(removeAt(list, si))
	// 目標章節暫時空著(只有自己一個場景)時仍保留,插回去後再清空章節
	to, at, err := scenePlace(chapters, chapter, p)
	if err != nil {
		return nil, err
	}
	target := chapters[to]
	target["scenes"] = anys(insertAt(objs(target["scenes"]), at, sc))
	changed := map[string]any{"from_chapter": idOf(from), "to_chapter": idOf(target), "order_before": before}
	if len(objs(from["scenes"])) == 0 {
		changed["removed_chapter"] = idOf(from)
		chapters = removeAt(chapters, indexOf(chapters, idOf(from)))
	}
	moved := []string{}
	for _, it := range objs(sc["content"]) {
		moved = append(moved, idOf(it))
	}
	changed["moved_demo"], changed["order_after"] = moved, sceneIDs(chapters)
	return changed, commit(script, chapters)
}

// newScene 組出場景物件;沒給內容就放一個兩秒的空項目。
func newScene(chapters []map[string]any, spec SceneSpec) (map[string]any, error) {
	if spec.ID == "" {
		return nil, fmt.Errorf("要寫新場景的 id")
	}
	if ci, _ := findScene(chapters, spec.ID); ci >= 0 {
		return nil, fmt.Errorf("場景 id「%s」已經有了", spec.ID)
	}
	content := spec.Content
	if len(content) == 0 {
		used := map[string]bool{}
		for _, c := range chapters {
			for _, s := range objs(c["scenes"]) {
				for _, it := range objs(s["content"]) {
					used[idOf(it)] = true
				}
			}
		}
		id := spec.ID + "-1"
		for n := 2; used[id]; n++ {
			id = fmt.Sprintf("%s-%d", spec.ID, n)
		}
		content = []any{map[string]any{"id": id, "ms": 2000, "lines": []any{}}}
	}
	sc := map[string]any{}
	for k, v := range spec.Extra {
		sc[k] = v
	}
	sc["id"], sc["content"] = spec.ID, content
	if spec.Title != "" {
		sc["title"] = spec.Title
	}
	if spec.Interact {
		sc["interact"] = true
	}
	return sc, nil
}

// AddScene 在指定位置新增場景。
func AddScene(script map[string]any, spec SceneSpec, chapter string, p Pos) error {
	chapters, err := chapterList(script)
	if err != nil {
		return err
	}
	sc, err := newScene(chapters, spec)
	if err != nil {
		return err
	}
	ci, si, err := scenePlace(chapters, chapter, p)
	if err != nil {
		return err
	}
	chapters[ci]["scenes"] = anys(insertAt(objs(chapters[ci]["scenes"]), si, sc))
	return commit(script, chapters)
}

// RemoveScene 刪場景,回傳實際刪掉的內容項目。withContent=false 時內容併進同章前一個場景(沒有就後一個)。
func RemoveScene(script map[string]any, id string, withContent bool) ([]any, error) {
	chapters, err := chapterList(script)
	if err != nil {
		return nil, err
	}
	ci, si := findScene(chapters, id)
	if ci < 0 {
		return nil, fmt.Errorf("找不到場景「%s」", id)
	}
	if len(sceneIDs(chapters)) == 1 {
		return nil, fmt.Errorf("至少要留一個場景")
	}
	list := objs(chapters[ci]["scenes"])
	sc := list[si]
	removed, _ := sc["content"].([]any)
	if !withContent {
		if len(list) == 1 {
			return nil, fmt.Errorf("「%s」是這一章唯一的場景,內容沒有地方併;要連內容一起刪請寫 demo:true", id)
		}
		if si > 0 {
			prev := list[si-1]
			content, _ := prev["content"].([]any)
			prev["content"] = append(append([]any{}, content...), removed...)
		} else {
			next := list[si+1]
			content, _ := next["content"].([]any)
			next["content"] = append(append([]any{}, removed...), content...)
		}
		removed = []any{}
	}
	chapters[ci]["scenes"] = anys(removeAt(list, si))
	if len(list) == 1 {
		chapters = removeAt(chapters, ci)
	}
	return removed, commit(script, chapters)
}

// AddChapter 新增章節;章節至少要有一個場景(沒指定就用 <章節 id>-1)。
func AddChapter(script map[string]any, id, title string, spec SceneSpec, p Pos) error {
	chapters, err := chapterList(script)
	if err != nil {
		return err
	}
	if id == "" {
		return fmt.Errorf("要寫新章節的 id")
	}
	if indexOf(chapters, id) >= 0 {
		return fmt.Errorf("章節 id「%s」已經有了", id)
	}
	if p.count() > 1 {
		return fmt.Errorf("after、before、index 只能寫一個")
	}
	if spec.ID == "" {
		spec.ID = id + "-1"
		for n := 2; ; n++ {
			if ci, _ := findScene(chapters, spec.ID); ci < 0 {
				break
			}
			spec.ID = fmt.Sprintf("%s-%d", id, n)
		}
	}
	sc, err := newScene(chapters, spec)
	if err != nil {
		return err
	}
	at, err := place(chapters, p, "章節")
	if err != nil {
		return err
	}
	ch := map[string]any{"id": id, "scenes": []any{sc}}
	if title != "" {
		ch["title"] = title
	}
	return commit(script, insertAt(chapters, at, ch))
}

// RemoveChapter 刪整章(含場景與內容),回傳刪掉的場景 id 與內容項目。
func RemoveChapter(script map[string]any, id string) ([]string, []any, error) {
	chapters, err := chapterList(script)
	if err != nil {
		return nil, nil, err
	}
	ci, err := chapterIndex(chapters, id)
	if err != nil {
		return nil, nil, err
	}
	if len(chapters) == 1 {
		return nil, nil, fmt.Errorf("至少要留一個章節")
	}
	scenes, items := []string{}, []any{}
	for _, s := range objs(chapters[ci]["scenes"]) {
		scenes = append(scenes, idOf(s))
		content, _ := s["content"].([]any)
		items = append(items, content...)
	}
	return scenes, items, commit(script, removeAt(chapters, ci))
}

// RenameChapter 改章節名稱(空字串 = 拿掉)。
func RenameChapter(script map[string]any, id, title string) error {
	chapters, err := chapterList(script)
	if err != nil {
		return err
	}
	ci, err := chapterIndex(chapters, id)
	if err != nil {
		return err
	}
	if title == "" {
		delete(chapters[ci], "title")
	} else {
		chapters[ci]["title"] = title
	}
	return commit(script, chapters)
}

// MoveChapter 整章搬移。
func MoveChapter(script map[string]any, id string, p Pos) error {
	chapters, err := chapterList(script)
	if err != nil {
		return err
	}
	ci, err := chapterIndex(chapters, id)
	if err != nil {
		return err
	}
	if p.count() != 1 {
		return fmt.Errorf("要寫 after、before、index 其中一個")
	}
	if p.After == id || p.Before == id {
		return fmt.Errorf("不能相對於自己搬")
	}
	ch := chapters[ci]
	rest := removeAt(chapters, ci)
	at, err := place(rest, p, "章節")
	if err != nil {
		return err
	}
	return commit(script, insertAt(rest, at, ch))
}

// ChapterOutline 是章節大綱:[{id,title,scenes:[場景 id]}];不是章節格式回 nil。
func ChapterOutline(script map[string]any) []any {
	if !HasChapters(script) {
		return nil
	}
	out := []any{}
	for _, c := range objs(script["chapters"]) {
		ids := []string{}
		for _, s := range objs(c["scenes"]) {
			ids = append(ids, idOf(s))
		}
		title, _ := c["title"].(string)
		out = append(out, map[string]any{"id": idOf(c), "title": title, "scenes": ids})
	}
	return out
}
